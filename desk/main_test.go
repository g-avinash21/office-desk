package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"
)

const jv = `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC><REQUESTDATA><TALLYMESSAGE><VOUCHER VCHTYPE="Journal" ACTION="Create"><VOUCHERTYPENAME>Journal</VOUCHERTYPENAME></VOUCHER></TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`
const rd = `<ENVELOPE><HEADER><TALLYREQUEST>Export</TALLYREQUEST></HEADER></ENVELOPE>`

func TestFilters(t *testing.T) {
	if w := pushWhy(jv); w != "" {
		t.Fatal(w)
	}
	for _, x := range []string{rd, strings.Replace(jv, "Create", "Delete", 1), strings.Replace(jv, "Create", "Alter", 1), strings.Replace(jv, `"Journal"`, `"Payment"`, 1), strings.Replace(jv, ">Journal<", ">Payment<", 1),
		strings.Replace(jv, "<TALLYMESSAGE>", "<TALLYMESSAGE><LEDGER NAME=\"x\"/>", 1), strings.Replace(jv, "</VOUCHER>", "</VOUCHER><VOUCHER VCHTYPE=\"Journal\" ACTION=\"Create\"></VOUCHER>", 1), strings.Replace(jv, "<BODY>", "<BODY><!-- -->", 1)} {
		if pushWhy(x) == "" {
			t.Fatal("let through: " + x)
		}
	}
	if !readOK(rd) || readOK(jv) || readOK(strings.Replace(rd, "</HEADER>", "</HEADER><FUNCTION NAME=\"x\"/>", 1)) || readOK(rd+rd) {
		t.Fatal("read rule")
	}
}

func serve(t *testing.T) (*httptest.Server, func(m, p, origin, body string) (int, []byte)) {
	os.Setenv("DESK_DIR", t.TempDir())
	s := httptest.NewServer(handler())
	addr = strings.TrimPrefix(s.URL, "http://")
	t.Cleanup(s.Close)
	return s, func(m, p, o, b string) (int, []byte) {
		r, _ := http.NewRequest(m, s.URL+p, strings.NewReader(b))
		if o != "" {
			r.Header.Set("Origin", o)
		}
		x, err := (&http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}).Do(r)
		if err != nil {
			t.Fatal(err)
		}
		defer x.Body.Close()
		d, _ := io.ReadAll(x.Body)
		return x.StatusCode, d
	}
}

func TestPages(t *testing.T) {
	_, q := serve(t)
	for _, d := range desks {
		c, b := q("GET", "/"+d.Slug+"/", "", "")
		if c != 200 || len(b) < 100_000 || len(b) > 7_000_000 || !bytes.Contains(b, []byte(`data-desk="`+d.Slug)) {
			t.Fatal(d.Slug, c, len(b))
		}
		if d.Slug == "itc-desk" && !itcJoined(b) {
			t.Fatal("ITC Desk still points at its own link")
		}
	}
	if c, _ := q("GET", "/itc-desk/ITC-Desk-Manual.pdf", "", ""); c != 302 {
		t.Fatal(c)
	}
	if c, _ := q("GET", "/../main.go", "", ""); c == 200 {
		t.Fatal("outside file")
	}
}

// itcJoined: ITC Desk talks to the link inside Desk
func itcJoined(b []byte) bool {
	for _, m := range regexp.MustCompile(`/lib/([0-9a-f]+\.js)`).FindAllSubmatch(b, -1) {
		x, _ := os.ReadFile(filepath.Join(libDir(), string(m[1])+".gz"))
		x, _ = gunzip(x)
		if bytes.Contains(x, []byte("const LINK = 'http")) {
			return false
		}
		if bytes.Contains(x, []byte("location.origin + '/itc-link'")) {
			return true
		}
	}
	return false
}

func TestGuards(t *testing.T) {
	s, q := serve(t)
	for _, p := range []string{"/api/tally", "/itc-link/push", "/desk/keep?on=1", "/desk/self", "/api/quit", "/api/handover"} {
		if c, _ := q("POST", p, "https://evil.example", jv); c != 403 {
			t.Fatal(p, c)
		}
		if c, _ := q("POST", p, "null", jv); c != 403 {
			t.Fatal("null", p, c)
		}
	}
	for _, p := range []string{"/desk/keep?on=1", "/api/quit", "/desk/status"} {
		if c, _ := q("POST", p, siteOrigin, ""); c != 403 {
			t.Fatal("website", p, c)
		}
	}
	r, _ := http.NewRequest("GET", s.URL+"/api/ping", nil)
	r.Host = "evil.example"
	if x, _ := http.DefaultClient.Do(r); x.StatusCode != 403 {
		t.Fatal("borrowed name")
	}
	if c, b := q("GET", "/desk/status", own(), ""); c != 200 || !bytes.Contains(b, []byte("Office Desk")) {
		t.Fatal(c)
	}
}

func TestHandover(t *testing.T) {
	_, q := serve(t)
	c, b := q("POST", "/api/handover", siteOrigin, `{"ls":{"a":"₹"}}`)
	var m map[string]string
	if json.Unmarshal(b, &m); c != 200 || len(m["t"]) != 32 {
		t.Fatal(c, string(b))
	}
	if c, _ := q("POST", "/api/take?t="+m["t"], siteOrigin, ""); c != 403 {
		t.Fatal("website may not take")
	}
	if c, _ := q("POST", "/api/take?t=x", own(), ""); c != 403 {
		t.Fatal("wrong word")
	}
	if c, b := q("POST", "/api/take?t="+m["t"], own(), ""); c != 200 || !bytes.Contains(b, []byte("₹")) {
		t.Fatal(c)
	}
	q("POST", "/api/taken", own(), "")
	if c, _ := q("POST", "/api/take?t="+m["t"], own(), ""); c != 403 {
		t.Fatal("taken twice")
	}
}

func TestTally(t *testing.T) {
	_, q := serve(t)
	f := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		if bytes.Contains(b, []byte("SVCurrentCompany")) {
			w.Header().Set("Content-Type", "text/xml; charset=utf-16")
			w.Write([]byte{0xFF, 0xFE})
			for _, c := range `<RESULT TYPE="String">A &amp; B ₹</RESULT>` {
				w.Write([]byte{byte(c), byte(c >> 8)})
			}
			return
		}
		w.Write(b)
	}))
	defer f.Close()
	old := tallyBase
	tallyBase = f.URL + "/"
	defer func() { tallyBase = old }()
	if c, b := q("GET", "/api/status", own(), ""); c != 200 || !bytes.Contains(b, []byte(`A \u0026 B ₹`)) {
		t.Fatal(string(b))
	}
	if c, b := q("POST", "/api/tally", own(), rd); c != 200 || string(b) != rd {
		t.Fatal(c)
	}
	if c, _ := q("POST", "/itc-link/tally", own(), jv); c != 403 {
		t.Fatal("write through the reader")
	}
	if c, b := q("POST", "/itc-link/push", own(), jv); c != 200 || string(b) != jv {
		t.Fatal(c)
	}
}

func TestFingerprint(t *testing.T) {
	b := append([]byte("MZ"), make([]byte, 2<<20)...)
	h := sha256.Sum256(b)
	s := hex.EncodeToString(h[:]) + " *Desk.exe"
	if !matches(b, "MZ", s) || matches(append(b, 1), "MZ", s) || matches(b[:len(b)-1], "MZ", s) || matches(b, "PK", s) || matches(b, "MZ", "") {
		t.Fatal("a changed file must not pass")
	}
}

func TestDates(t *testing.T) {
	for a, b := range map[string]string{"23 Dec 2026": "23-12-2026", "23-12-2026 19:26": "23-12-2026", "4 December 2026": "04-12-2026"} {
		if indian(a) != b {
			t.Fatal(a, indian(a))
		}
	}
	os.Setenv("DESK_DIR", t.TempDir())
	for i := range desks {
		if s := stamp(&desks[i]); len(s) != 10 {
			t.Fatal(desks[i].Name, s)
		}
	}
}

func TestOldFiles(t *testing.T) {
	d := t.TempDir()
	w := func(p, s string) string {
		p = filepath.Join(d, p)
		os.MkdirAll(filepath.Dir(p), 0o755)
		os.WriteFile(p, []byte(s), 0o644)
		return p
	}
	a := w("a/b/c/d/Office Desk Auto (3).bat", "title Office Desk")
	b := w("x/Fin.Desk.Auto.bat", "set FSHOME=FinDesk")
	g := w("x/GSTR-9 Desk Auto.bat", "title GSTR-9 Desk Auto")
	mine := []string{w("x/ITC Desk.bat", "rem my own file"), w("backup.bat", "Office Desk"), w("Windows/Office Desk Auto.bat", "Office Desk")}
	src := w("git/ITC Desk.bat", "rem ITC Desk launcher")
	w("git/.git/HEAD", "x")
	l, whole := findOld(context.Background(), []string{d})
	k := map[string]string{}
	for _, o := range l {
		k[o.Path] = o.Keep
	}
	if !whole || len(l) != 4 || k[a] != "" || k[b] != "" || k[g] == "" || k[src] == "" {
		t.Fatal(whole, l)
	}
	gone, left := removeOld(append([]string{a, b}, mine...))
	if len(gone) != 2 || len(left) != 0 {
		t.Fatal(gone, left)
	}
	for _, p := range append(mine, g, src) {
		if _, err := os.Stat(p); err != nil {
			t.Fatal("touched", p)
		}
	}
}

func TestRest(t *testing.T) {
	used()
	n := time.Now()
	if resting(n) || !resting(n.Add(restAfter+time.Minute)) {
		t.Fatal("rest")
	}
	openPages.Add(1)
	if resting(n.Add(9 * time.Hour)) {
		t.Fatal("closed with a window open")
	}
	openPages.Add(-1)
}

// every page, light and put together again, must be the page itself
func TestLight(t *testing.T) {
	t.Setenv("DESK_DIR", t.TempDir())
	src, part := regexp.MustCompile(`<script src="/lib/([0-9a-f]+\.js)">`), regexp.MustCompile(` data-part="([0-9a-f]+\.txt)">`)
	for i := range desks {
		d := &desks[i]
		p, err := rawPage(d)
		if err != nil {
			t.Fatal(err)
		}
		p = fit(d, p)
		out, libs, err := lighten(p)
		if err != nil || len(libs) == 0 {
			t.Fatal(d.Name, err, len(libs))
		}
		get := func(n []byte) []byte {
			b, _ := os.ReadFile(filepath.Join(libDir(), string(n)+".gz"))
			b, _ = gunzip(b)
			return b
		}
		b := bytes.Replace(out, []byte(lazyJS), nil, 1)
		b = src.ReplaceAllFunc(b, func(m []byte) []byte { return append([]byte("<script>"), get(src.FindSubmatch(m)[1])...) })
		b = part.ReplaceAllFunc(b, func(m []byte) []byte { return append([]byte(">"), get(part.FindSubmatch(m)[1])...) })
		lf := func(x []byte) []byte { return bytes.ReplaceAll(x, []byte("\r\n"), []byte("\n")) } // a browser reads both the same
		if !bytes.Equal(lf(b), lf(p)) {
			t.Fatal(d.Name, "is not the same page", len(b), len(p))
		}
		t.Log(d.Name, len(p), "->", len(out), len(libs), "parts")
	}
}

type answers func(*http.Request) (*http.Response, error)

func (f answers) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestNoFalseUpdate(t *testing.T) {
	t.Setenv("DESK_DIR", t.TempDir())
	keepT, keepB := web.Transport, buildTime
	defer func() { web.Transport, buildTime = keepT, keepB }()
	buildTime = "2026-12-24T06:00:00Z"
	pageMu.Lock()
	state = map[string]string{}
	pageMu.Unlock()
	when, page := "Thu, 24 Dec 2026 09:00:00 GMT", map[string][]byte{}
	for i := range desks {
		p, err := rawPage(&desks[i])
		if err != nil {
			t.Skip("pages are not here")
		}
		page[desks[i].File] = p
	}
	web.Transport = answers(func(r *http.Request) (*http.Response, error) {
		h, b, code := http.Header{}, []byte{}, 200
		if r.URL.Host == "github.com" {
			code = 302
			h.Set("Location", "https://github.com/g-avinash21/office-desk/releases/tag/desk-v1.2.3")
		} else {
			h.Set("Last-Modified", when)
			if r.Method == "GET" {
				b = page[strings.TrimPrefix(r.URL.String(), site)]
			}
		}
		return &http.Response{StatusCode: code, Header: h, Body: io.NopCloser(bytes.NewReader(b)), Request: r}, nil
	})
	if n, err := updatePages(); n != 0 || err != nil {
		t.Fatalf("the same pages were counted as new: %d %v", n, err)
	}
	if v, _ := latest.Load().(string); v != "1.2.3" {
		t.Fatalf("the released version was not read: %q", v)
	}
	d := &desks[0]
	changed := append([]byte(nil), page[d.File]...)
	page[d.File] = bytes.Replace(changed, []byte("</html>"), []byte(" </html>"), 1)
	when = "Thu, 24 Dec 2026 09:30:00 GMT"
	if n, _ := updatePages(); n != 1 {
		t.Fatalf("a changed page was not taken: %d", n)
	}
	buildTime = "2026-12-24T10:00:00Z"
	dropOld()
	if _, err := os.Stat(filepath.Join(dataDir(), d.Slug+".html.gz")); err == nil {
		t.Fatal("a page older than this Desk was kept")
	}
}

func TestFiles(t *testing.T) {
	_, q := serve(t)
	d, opened, a, b := filepath.Join(t.TempDir(), "Downloads"), 0, downDir, openIt
	downDir, openIt = func() string { return d }, func(string) { opened++ }
	t.Cleanup(func() { downDir, openIt = a, b })
	put := func(client, name, b string) (int, string) {
		c, x := q("POST", "/desk/files/save?size="+strconv.Itoa(len(b))+"&client="+url.QueryEscape(client)+"&name="+url.QueryEscape(name), own(), b)
		var r struct{ Rel string }
		json.Unmarshal(x, &r)
		return c, r.Rel
	}
	if c, r := put("Alpha Traders 2025-26", "GST: A/B.xlsx", "one"); c != 200 || r != "Alpha Traders 2025-26/GST A B.xlsx" {
		t.Fatal(c, r)
	}
	if c, r := put("Alpha Traders 2025-26", "GST: A/B.xlsx", "two"); c != 200 || r != "Alpha Traders 2025-26/GST A B (2).xlsx" {
		t.Fatal(c, r)
	}
	if b, _ := os.ReadFile(filepath.Join(saveRoot(), "Alpha Traders 2025-26", "GST A B.xlsx")); string(b) != "one" {
		t.Fatal("written over")
	}
	if c, r := put("..", "../../x.pdf", "p"); c != 200 || r != ".. .. x.pdf" {
		t.Fatal(c, r)
	}
	for _, n := range []string{"a.exe", "a.bat", "a.lnk", "", "a.pdf.cmd"} {
		if c, _ := put("", n, "x"); c == 200 {
			t.Fatal("saved " + n)
		}
	}
	if c, _ := q("POST", "/desk/files/save?size=9&name=a.pdf", own(), "short"); c != 400 {
		t.Fatal("cut file", c)
	}
	os.WriteFile(filepath.Join(downDir(), "secret.pdf"), []byte("x"), 0o600)
	for r, want := range map[string]int{"": 200, "Alpha Traders 2025-26/GST A B.xlsx": 200, "../secret.pdf": 404, "/etc/passwd": 404, "gone.pdf": 404} {
		if c, _ := q("POST", "/desk/files/open?rel="+url.QueryEscape(r), own(), ""); c != want {
			t.Fatal(r, c)
		}
	}
	if opened != 2 {
		t.Fatal("opened", opened)
	}
	for _, o := range []string{"", siteOrigin, "https://evil.example"} {
		if c, _ := q("POST", "/desk/files/save?size=1&name=a.pdf", o, "x"); c != 403 {
			t.Fatal("origin " + o)
		}
	}
}

func TestIcons(t *testing.T) {
	for a, b := range map[string]string{"Desk": "desk", "Office Desk": "office-desk", "Example data: Office Desk": "office-desk", "ITC Desk Alpha FY 2025-26": "itc-desk", "GSTR-9 Desk": "gstr-9-desk", "Fin Desk": "fin-desk",
		"Office Desk - Google Chrome": "", "Fin Desk and 2 more pages - Personal - Microsoft Edge": "", "Desk lamp": "", "My Office Desk": "", "": ""} {
		if deskOfTitle(a) != b {
			t.Fatal(a, deskOfTitle(a))
		}
	}
	for _, d := range []string{"desk", "office-desk", "itc-desk", "gstr-9-desk", "fin-desk"} {
		b, err := files.ReadFile("web/" + d + ".ico")
		if err != nil {
			t.Fatal(err)
		}
		for _, s := range []int{16, 20, 24, 28, 30, 32, 36, 48, 60, 72, 96, 256} { // 100 to 200 %
			if img, n := iconImage(b, s); n != s || len(img) < 100 {
				t.Fatal(d, s, n)
			}
		}
		if _, n := iconImage(b, 84); n != 96 {
			t.Fatal("next larger", n)
		}
	}
}
