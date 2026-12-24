package main

import (
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"
)

// Files made on a page of this PC are saved in Downloads\Office Desk, one folder for each client. Browsers do not let a page
// write into Downloads itself; Desk makes the folder and writes there, and nowhere else. A file is never written over.
const saveName = "Office Desk"

var downDir, openIt = downloads, openPath // tests change them

var (
	badName  = regexp.MustCompile(`[\\/:*?"<>|\x00-\x1f\x7f]+`)
	reserved = regexp.MustCompile(`(?i)^(con|prn|aux|nul|com\d|lpt\d)(\.|$)`)
	saveKind = regexp.MustCompile(`(?i)\.(xlsx?|csv|pdf|xml|zip|json|txt|docx?|png|jpe?g|webp|html?|tdpack)$`)
	openKind = regexp.MustCompile(`(?i)\.(xlsx?|csv|pdf|xml|zip|txt|docx?|png|jpe?g|webp)$`)
	spaces   = regexp.MustCompile(`\s+`)
)

func cleanName(s string) string {
	s = strings.TrimSpace(spaces.ReplaceAllString(badName.ReplaceAllString(strings.ToValidUTF8(s, ""), " "), " "))
	s = strings.TrimRight(s, ". ")
	if reserved.MatchString(s) {
		s = "_" + s
	}
	if e := filepath.Ext(s); utf8.RuneCountInString(s) > 120 && len(e) < 10 {
		r := []rune(strings.TrimSuffix(s, e))
		s = strings.TrimSpace(string(r[:110])) + e
	}
	return s
}

func saveRoot() string { return filepath.Join(downDir(), saveName) }

// saveFile writes b under a free name: "x.xlsx", "x (2).xlsx", ...
func saveFile(client, name string, b []byte) (string, error) {
	if name = cleanName(name); name == "" || !saveKind.MatchString(name) {
		return "", errors.New("this kind of file is not saved here")
	}
	dir := filepath.Join(saveRoot(), cleanName(client))
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", err
	}
	e := filepath.Ext(name)
	base := strings.TrimSuffix(name, e)
	for i := 1; i < 1000; i++ {
		n := name
		if i > 1 {
			n = base + " (" + strconv.Itoa(i) + ")" + e
		}
		p := filepath.Join(dir, n)
		f, err := os.OpenFile(p, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o644)
		if errors.Is(err, os.ErrExist) {
			continue
		}
		if err != nil {
			return "", err
		}
		_, err = f.Write(b)
		if x := f.Close(); err == nil {
			err = x
		}
		if err != nil {
			os.Remove(p)
			return "", err
		}
		return p, nil
	}
	return "", errors.New("too many files with this name")
}

// inside: the full path of something in the folder, or "" (no way out of it, also not through a link)
func inside(rel string) string {
	root, err := filepath.EvalSymlinks(saveRoot())
	if err != nil || !filepath.IsLocal(rel) {
		return ""
	}
	p, err := filepath.EvalSymlinks(filepath.Join(root, rel))
	if err != nil {
		return ""
	}
	if r, err := filepath.Rel(root, p); err != nil || !filepath.IsLocal(r) {
		return ""
	}
	return p
}

// for the pages of this PC only, never the website
func deskFiles(w http.ResponseWriter, r *http.Request) {
	o := r.Header.Get("Origin")
	if r.Method != "POST" || o == "" || o == siteOrigin {
		no(w, "not allowed")
		return
	}
	q := r.URL.Query()
	switch strings.TrimPrefix(r.URL.Path, "/desk/files/") {
	case "where":
		sendJSON(w, 200, map[string]any{"ok": true, "folder": filepath.Base(downDir()) + ` \ ` + saveName})
	case "save":
		b, err := io.ReadAll(io.LimitReader(r.Body, 300<<20+1))
		if n, e := strconv.Atoi(q.Get("size")); err != nil || e != nil || n != len(b) {
			sendJSON(w, 400, map[string]any{"error": "the file did not come through whole"})
			return
		}
		p, err := saveFile(q.Get("client"), q.Get("name"), b)
		if err != nil {
			sendJSON(w, 500, map[string]any{"error": err.Error()})
			return
		}
		rel, _ := filepath.Rel(saveRoot(), p)
		sendJSON(w, 200, map[string]any{"ok": true, "name": filepath.Base(p), "rel": filepath.ToSlash(rel)})
	case "open": // with the program Windows uses for it (Excel, the PDF reader), or the folder
		rel := q.Get("rel")
		if rel == "" {
			rel = "."
			os.MkdirAll(saveRoot(), 0o755)
		}
		p := inside(filepath.FromSlash(rel))
		i, err := os.Stat(p)
		if p == "" || err != nil {
			sendJSON(w, 404, map[string]any{"error": "it is not in the folder any more"})
			return
		}
		if !i.IsDir() && !openKind.MatchString(p) {
			no(w, "this kind of file is not opened from here")
			return
		}
		openIt(p)
		sendJSON(w, 200, map[string]any{"ok": true})
	default:
		http.NotFound(w, r)
	}
}
