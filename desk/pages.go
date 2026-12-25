package main

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

//go:embed web pages
var files embed.FS

const site = "https://g-avinash21.github.io/"

type desk struct {
	Slug, Name, What, File string // File: page on the website
	Must                   string // words that must be in a page before it is used
}

var desks = []desk{
	{"office-desk", "Office Desk", "Tally, GST, bank, letters and reports for the office", "office-desk/Office_Desk.html", "Concept by Avinash G"},
	{"itc-desk", "ITC Desk", "ITC reversal under Rules 42, 43 and 37", "ITC-Desk/index.html", "Concept by Avinash G"},
	{"gstr-9-desk", "GSTR-9 Desk", "Annual return GSTR-9 and reconciliation GSTR-9C", "GSTR-9-Desk/index.html", "Concept by Avinash G"},
	{"fin-desk", "Fin Desk", "Financial statements, CMA data and project reports", "FinDesk/FinDesk.html", "Concept by Avinash G"},
}

func deskBy(slug string) *desk {
	for i := range desks {
		if desks[i].Slug == slug {
			return &desks[i]
		}
	}
	return nil
}

var (
	pageMu  sync.Mutex
	state   = map[string]string{} // slug -> Last-Modified of the page kept on this PC; "ready:" and "stamp:" what was prepared from it
	stampRe = regexp.MustCompile(`(?:Updated on|Last updated|updated|BUILD = ')[^0-9<]{0,12}(\d{1,2}[- ][0-9A-Za-z]{2,9}[- ]\d{4}(?:[ ,·]{1,3}\d{2}:\d{2})?)`)
)

func dataDir() string {
	d := os.Getenv("DESK_DIR")
	if d == "" {
		b := os.Getenv("LOCALAPPDATA")
		if b == "" {
			b, _ = os.UserCacheDir()
		}
		d = filepath.Join(b, "Desk")
	}
	os.MkdirAll(d, 0o755)
	return d
}

func stateFile() string { return filepath.Join(dataDir(), "pages.json") }

func gunzip(b []byte) ([]byte, error) {
	r, err := gzip.NewReader(bytes.NewReader(b))
	if err != nil {
		return nil, err
	}
	return io.ReadAll(r)
}
func gz(b []byte) []byte {
	var w bytes.Buffer
	z, _ := gzip.NewWriterLevel(&w, 5)
	z.Write(b)
	z.Close()
	return w.Bytes()
}

// rawPage: the newer page kept on this PC when there is one, else the page inside Desk.exe.
func rawPage(d *desk) ([]byte, error) {
	if b, err := os.ReadFile(filepath.Join(dataDir(), d.Slug+".html.gz")); err == nil {
		if p, err := gunzip(b); err == nil && goodPage(d, p) {
			return p, nil
		}
	}
	b, err := files.ReadFile("pages/" + d.Slug + ".html.gz")
	if err != nil {
		return nil, err
	}
	return gunzip(b)
}

func goodPage(d *desk, p []byte) bool {
	return len(p) > 1_000_000 && bytes.Contains(p, []byte(d.Must)) && bytes.Contains(p[len(p)-4096:], []byte("</html>"))
}

// fit makes a page work from Desk: ITC Desk talks to the link inside Desk, and every page gets the small "Desks" tab.
func fit(d *desk, p []byte) []byte {
	if d.Slug == "itc-desk" {
		p = bytes.Replace(p, []byte("const LINK = 'http://127.0.0.1:9800'"), []byte("const LINK = location.origin + '/itc-link'"), 1)
	}
	tab, _ := files.ReadFile("web/tab.js")
	i := bytes.LastIndex(p, []byte("</body>"))
	if i < 0 {
		i = len(p)
	}
	out := make([]byte, 0, len(p)+len(tab)+64)
	out = append(out, p[:i]...)
	out = append(out, "<script data-desk=\""+d.Slug+"\">"...)
	out = append(out, tab...)
	out = append(out, "</script>"...)
	return append(out, p[i:]...)
}

func page(d *desk) ([]byte, error) {
	p, err := rawPage(d)
	if err != nil {
		return nil, err
	}
	return gz(fit(d, p)), nil
}

func loadState() { // with pageMu held
	if b, e := os.ReadFile(stateFile()); e == nil {
		json.Unmarshal(b, &state)
	}
}

func saveState() {
	b, _ := json.Marshal(state)
	os.WriteFile(stateFile(), b, 0o644)
}

// ready: the page as this Desk serves it, prepared once and kept on the disk. "" when it could not be written.
func ready(d *desk) string {
	pageMu.Lock()
	defer pageMu.Unlock()
	loadState()
	f, want := filepath.Join(dataDir(), d.Slug+".ready.html.gz"), pageID(d)
	if _, err := os.Stat(f); err == nil && state["ready:"+d.Slug] == want && haveLibs(d) {
		return f
	}
	defer giveBack()
	p, err := rawPage(d)
	if err != nil {
		return ""
	}
	p, libs, err := lighten(fit(d, p))
	if err != nil {
		return ""
	}
	b := gz(p)
	if os.WriteFile(f+".new", b, 0o644) != nil || os.Rename(f+".new", f) != nil {
		return ""
	}
	state["ready:"+d.Slug], state["libs:"+d.Slug] = want, strings.Join(libs, " ")
	saveState()
	tidyLibs()
	return f
}

func haveLibs(d *desk) bool {
	for _, n := range strings.Fields(state["libs:"+d.Slug]) {
		if _, err := os.Stat(filepath.Join(libDir(), n+".gz")); err != nil {
			return false
		}
	}
	return true
}

func pageID(d *desk) string { return version + " " + buildTime + " " + state[d.Slug] }

func stamp(d *desk) string {
	p, err := rawPage(d)
	if err != nil {
		return ""
	}
	last := ""
	for _, w := range []string{"pdated", "BUILD = '"} { // look only near these words: a page has up to 18 million letters
		for i := 0; ; {
			k := bytes.Index(p[i:], []byte(w))
			if k < 0 {
				break
			}
			i += k
			if m := stampRe.FindSubmatch(p[max(0, i-6):min(len(p), i+70)]); m != nil {
				last = string(m[1])
			}
			i += len(w)
		}
		if last != "" {
			break
		}
	}
	return indian(last)
}

// indian: "23 Dec 2026" as 23-12-2026; the time, when given, is left off
func indian(s string) string {
	f := regexp.MustCompile(`^(\d{1,2})[- ]([0-9A-Za-z]+)[- ](\d{4})`).FindStringSubmatch(s)
	if f == nil {
		return s
	}
	for _, l := range []string{"2-1-2006", "2-Jan-2006", "2-January-2006"} {
		if t, err := time.Parse(l, f[1]+"-"+f[2]+"-"+f[3]); err == nil {
			return t.Format("02-01-2006")
		}
	}
	return f[0]
}

// stampOf: worked out once for each page, then remembered on this PC
func stampOf(d *desk) string {
	pageMu.Lock()
	defer pageMu.Unlock()
	loadState()
	id := pageID(d) + "|"
	if v := state["stamp:"+d.Slug]; strings.HasPrefix(v, id) {
		return v[len(id):]
	}
	defer giveBack()
	s := stamp(d)
	state["stamp:"+d.Slug] = id + s
	saveState()
	return s
}

var web = &http.Client{Timeout: 90 * time.Second}

// updatePages fetches a page only when the website has a newer one than the page in use. Nothing is sent.
func updatePages() (n int, err error) {
	pageMu.Lock()
	loadState()
	pageMu.Unlock()
	built, _ := time.Parse(time.RFC3339, buildTime)
	for i := range desks {
		d := &desks[i]
		h, e := web.Head(site + d.File)
		if e != nil {
			err = e
			continue
		}
		h.Body.Close()
		lm := h.Header.Get("Last-Modified")
		when, e := http.ParseTime(lm)
		if h.StatusCode != 200 || e != nil {
			err = fmt.Errorf("%s: the website did not answer as expected", d.Name)
			continue
		}
		pageMu.Lock()
		have, _ := http.ParseTime(state[d.Slug])
		pageMu.Unlock()
		if have.IsZero() {
			have = built
		}
		if !when.After(have) {
			continue
		}
		r, e := web.Get(site + d.File)
		if e != nil {
			err = e
			continue
		}
		p, e := io.ReadAll(io.LimitReader(r.Body, 80<<20))
		r.Body.Close()
		if e != nil || r.StatusCode != 200 || !goodPage(d, p) {
			err = fmt.Errorf("%s: the new page did not come through whole; the present one stays", d.Name)
			continue
		}
		if now, e := rawPage(d); e == nil && bytes.Equal(now, p) { // the website was published again with the same page: nothing is new
			pageMu.Lock()
			state[d.Slug] = lm
			saveState()
			pageMu.Unlock()
			continue
		}
		f := filepath.Join(dataDir(), d.Slug+".html.gz")
		if e = os.WriteFile(f+".new", gz(p), 0o644); e == nil {
			e = os.Rename(f+".new", f)
		}
		if e != nil {
			err = e
			continue
		}
		pageMu.Lock()
		state[d.Slug] = lm
		saveState()
		pageMu.Unlock()
		n++
	}
	if v := released(); v != "" {
		latest.Store(v)
	}
	return n, err
}

var tagRe = regexp.MustCompile(`/releases/tag/desk-v(\d+\.\d+\.\d+)$`)

// released: the version whose files are really there to download. The number in the source is raised some minutes before that.
func released() string {
	c := *web
	c.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	r, err := c.Get("https://github.com/g-avinash21/office-desk/releases/latest")
	if err != nil {
		return ""
	}
	r.Body.Close()
	if m := tagRe.FindStringSubmatch(r.Header.Get("Location")); m != nil {
		return m[1]
	}
	return ""
}

// dropOld: a page kept from an earlier Desk gives way to the newer one that came inside this Desk.
func dropOld() {
	built, err := time.Parse(time.RFC3339, buildTime)
	if err != nil {
		return
	}
	pageMu.Lock()
	defer pageMu.Unlock()
	loadState()
	for i := range desks {
		s := desks[i].Slug
		if t, e := http.ParseTime(state[s]); e == nil && t.Before(built) {
			os.Remove(filepath.Join(dataDir(), s+".html.gz"))
			delete(state, s)
		}
	}
	saveState()
}

const release = "https://github.com/g-avinash21/office-desk/releases/latest/download/"

func fetch(u string, max int64) ([]byte, error) {
	r, err := (&http.Client{Timeout: 5 * time.Minute}).Get(u)
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return nil, fmt.Errorf("the website answered %d", r.StatusCode)
	}
	return io.ReadAll(io.LimitReader(r.Body, max))
}

// updateSelf: one press on "Update Desk". The file must match the fingerprint published beside it by the GitHub build.
func updateSelf() error {
	name, start, put := "Desk.exe", "MZ", swapExe
	if store() {
		return errors.New("the Microsoft Store updates this Desk")
	}
	if installed() {
		name, start, put = "Desk.msi", "\xD0\xCF\x11\xE0", runInstaller
	}
	sum, err := fetch(release+name+".sha256", 200)
	if err != nil {
		return err
	}
	b, err := fetch(release+name, 200<<20)
	if err != nil {
		return err
	}
	if !matches(b, start, string(sum)) {
		return errors.New("the new Desk did not come through whole. The present one stays; try again")
	}
	again := filepath.Join(dataDir(), "window.again")
	if windowOpen() {
		os.WriteFile(again, nil, 0o644)
	}
	if err = put(b); err != nil {
		os.Remove(again)
	}
	return err
}

func matches(b []byte, start, sum string) bool {
	h := sha256.Sum256(b)
	f := strings.Fields(sum)
	return len(f) > 0 && len(b) > 1<<20 && strings.HasPrefix(string(b[:8]), start) && strings.EqualFold(f[0], hex.EncodeToString(h[:]))
}
