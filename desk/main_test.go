package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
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
		if c != 200 || len(b) < 1_000_000 || !bytes.Contains(b, []byte(`data-desk="`+d.Slug)) {
			t.Fatal(d.Slug, c, len(b))
		}
		if d.Slug == "itc-desk" && (!bytes.Contains(b, []byte("location.origin + '/itc-link'")) || bytes.Contains(b, []byte("const LINK = 'http"))) {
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
