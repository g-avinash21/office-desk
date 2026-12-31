package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// A desk's page is one big file, so that it also works from the website and by double-click. Desk serves the same page light:
// each big script becomes a file of its own (the browser keeps it, already prepared, for the next opening), and each packed part
// (scan reader, HSN list and the like) stays beside the page until the page reads it for the first time. Not one letter of a
// script is changed, and scripts run in the same order as before.
const heavy = 60_000

// lazyJS: reading a packed part brings it from Desk at that moment. The pages read them with textContent.
const lazyJS = `<script>(() => { const P = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'), seen = new Map();
Object.defineProperty(HTMLScriptElement.prototype, 'textContent', { configurable: true, enumerable: true, set(v) { P.set.call(this, v); }, get() { const u = this.getAttribute('data-part'); if (!u) return P.get.call(this); if (seen.has(u)) return seen.get(u);
const x = new XMLHttpRequest(); x.open('GET', '/lib/' + u, false); x.send(); if (x.status !== 200) throw new Error('Desk is closed. Open it again from its icon.'); if (x.responseText.length < 300000) seen.set(u, x.responseText); return x.responseText; } }); })();</script>`

func libDir() string { return filepath.Join(dataDir(), "lib") }

var libName = regexp.MustCompile(`^[0-9a-f]{32}\.(js|txt)$`)

func putLib(b []byte, ext string) (string, error) {
	h := sha256.Sum256(b)
	n := hex.EncodeToString(h[:16]) + ext
	f := filepath.Join(libDir(), n+".gz")
	if _, err := os.Stat(f); err == nil {
		return n, nil // the same part in two desks is kept once
	}
	if err := os.MkdirAll(libDir(), 0o755); err != nil {
		return "", err
	}
	if err := os.WriteFile(f+".new", gz(b), 0o644); err != nil {
		return "", err
	}
	return n, os.Rename(f+".new", f)
}

// lighten returns the page without its heavy parts, and the names of the files they went to.
func lighten(p []byte) (out []byte, libs []string, err error) {
	low := bytes.ToLower // only for short pieces
	out = make([]byte, 0, len(p)/3)
	lazy := false
	for i := 0; ; {
		k := bytes.Index(p[i:], []byte("<script"))
		if k < 0 {
			out = append(out, p[i:]...)
			break
		}
		k += i
		g := bytes.IndexByte(p[k:], '>')
		if g < 0 {
			out = append(out, p[i:]...)
			break
		}
		g += k + 1
		e := bytes.Index(p[g:], []byte("</script>"))
		if e < 0 {
			out = append(out, p[i:]...)
			break
		}
		e += g
		attr, body := string(low(p[k+7:g-1])), p[g:e]
		out = append(out, p[i:k]...)
		data := strings.Contains(attr, `type="text/plain"`) || strings.Contains(attr, `type="application/octet-stream"`) || strings.Contains(attr, `type="application/json"`)
		switch {
		case len(body) < heavy && !strings.Contains(attr, `id="hbi-`) || // handbook pictures: small one by one, about 190 of them together
			bytes.Contains(body, []byte("<!--")) && bytes.Contains(body, []byte("<script")):
			out = append(out, p[k:e]...)
		case strings.TrimSpace(attr) == "":
			n, x := putLib(body, ".js")
			if x != nil {
				return nil, nil, x
			}
			libs = append(libs, n)
			out = append(out, `<script src="/lib/`+n+`">`...)
		case data && strings.Contains(attr, `id="`):
			n, x := putLib(bytes.ReplaceAll(body, []byte("\r\n"), []byte("\n")), ".txt")
			if x != nil {
				return nil, nil, x
			}
			libs = append(libs, n)
			if !lazy {
				lazy = true
				out = append(out, lazyJS...)
			}
			out = append(out, p[k:g-1]...)
			out = append(out, ` data-part="`+n+`">`...)
		default:
			out = append(out, p[k:e]...)
		}
		out = append(out, "</script>"...)
		i = e + 9
	}
	return out, libs, nil
}

// tidyLibs removes parts that no prepared page uses any more (with pageMu held).
func tidyLibs() {
	use := map[string]bool{}
	for i := range desks {
		l, ok := state["libs:"+desks[i].Slug]
		if !ok {
			return
		}
		for _, n := range strings.Fields(l) {
			use[n+".gz"] = true
		}
	}
	d, _ := os.ReadDir(libDir())
	for _, f := range d {
		if !use[f.Name()] {
			os.Remove(filepath.Join(libDir(), f.Name()))
		}
	}
}

func lib(w http.ResponseWriter, r *http.Request) {
	n := strings.TrimPrefix(r.URL.Path, "/lib/")
	if !libName.MatchString(n) {
		http.NotFound(w, r)
		return
	}
	b, err := os.ReadFile(filepath.Join(libDir(), n+".gz"))
	if err != nil {
		http.NotFound(w, r)
		return
	}
	t := "text/javascript; charset=utf-8"
	if strings.HasSuffix(n, ".txt") {
		t = "text/plain; charset=utf-8"
	}
	w.Header().Set("Content-Type", t)
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable") // the name changes with the content
	w.Header().Set("Content-Encoding", "gzip")
	w.Write(b)
}
