package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode/utf16"
)

var putAway []string // old .bat files moved to the Recycle Bin by "Keep it"

var (
	version   = "dev"
	buildTime = "2026-12-23T00:00:00Z"
	latest    atomic.Value
	addr      = "127.0.0.1:9190"
	quit      = make(chan struct{})
	quitOnce  sync.Once
	tallyBase = "http://127.0.0.1:" // tests change it
	portRe    = regexp.MustCompile(`^90\d\d$`)
)

const siteOrigin = "https://g-avinash21.github.io"

func own() string { return "http://" + addr }

func stop() { quitOnce.Do(func() { close(quit) }) }

// ---------- Tally: see engine.go ----------
var tallyWeb = &http.Client{Transport: &http.Transport{Proxy: nil, DisableKeepAlives: true}}

// text: Tally's answer the way Tally wrote it (UTF-16 by its mark or charset, else UTF-8)
func text(b []byte, ct string) []byte {
	le := len(b) >= 2 && b[0] == 0xFF && b[1] == 0xFE
	if le {
		b = b[2:]
	} else if len(b) >= 3 && b[0] == 0xEF && b[1] == 0xBB && b[2] == 0xBF {
		return b[3:]
	} else if m, _ := regexp.MatchString(`(?i)charset\s*=\s*"?utf-?16`, ct); !m {
		return b
	}
	u := make([]uint16, len(b)/2)
	for i := range u {
		u[i] = uint16(b[2*i]) | uint16(b[2*i+1])<<8
	}
	return []byte(string(utf16.Decode(u)))
}

const askCompany = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Function</TYPE><ID>$$String</ID></HEADER><BODY><DESC><FUNCPARAMLIST><PARAM>##SVCurrentCompany</PARAM></FUNCPARAMLIST></DESC></BODY></ENVELOPE>`

var resultRe = regexp.MustCompile(`(?s)<RESULT[^>]*>(.*?)</RESULT>`)

func company(port string, wait time.Duration) (string, error) {
	b, ct, err := askTally(port, []byte(askCompany), wait)
	if err != nil {
		return "", err
	}
	if m := resultRe.FindSubmatch(text(b, ct)); m != nil {
		c := html.UnescapeString(string(m[1]))
		l := lineOf(port)
		l.mu.Lock()
		l.name = c
		l.mu.Unlock()
		return c, nil
	}
	return "", nil
}

// ---------- answers ----------
func sendJSON(w http.ResponseWriter, code int, o any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(o)
}
func no(w http.ResponseWriter, why string) { sendJSON(w, 403, map[string]any{"error": why}) }

func token() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}

// saved data handed over from the website, kept in memory until the page on this PC has taken it
var (
	handMu  sync.Mutex
	handKey string
	handDoc []byte
	handAt  time.Time
)

func handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/", front)
	mux.HandleFunc("/api/", api)
	mux.HandleFunc("/itc-link/", itcLink)
	mux.HandleFunc("/desk/", home)
	mux.HandleFunc("/desk/here", here)
	mux.HandleFunc("/desk/carry", carry)
	mux.HandleFunc("/desk/window", inWindow)
	mux.HandleFunc("/desk/open", openHere)
	mux.HandleFunc("/desk/files/", deskFiles)
	mux.HandleFunc("/lib/", lib)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// only pages of this PC and the tool's own website; the address asked for must be this one (no borrowed names)
		if h := r.Host; h != addr && h != strings.Replace(addr, "127.0.0.1", "localhost", 1) {
			no(w, "unknown address")
			return
		}
		o := r.Header.Get("Origin")
		if o != "" && o != own() && o != strings.Replace(own(), "127.0.0.1", "localhost", 1) && o != siteOrigin {
			no(w, "origin not allowed")
			return
		}
		if o == "" && r.Method != "GET" && r.Method != "HEAD" && r.Header.Get("Sec-Fetch-Site") != "" {
			no(w, "origin not given")
			return
		}
		if o != "" {
			h := w.Header()
			h.Set("Access-Control-Allow-Origin", o)
			h.Set("Vary", "Origin")
			h.Set("Access-Control-Allow-Headers", "Content-Type, X-Tally-Port")
			h.Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			h.Set("Access-Control-Allow-Private-Network", "true")
		}
		used()
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "SAMEORIGIN")
		if r.Method == "OPTIONS" {
			w.WriteHeader(204)
			return
		}
		mux.ServeHTTP(w, r)
	})
}

func front(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.Host, "localhost") { // one address only, so saved data is always found
		http.Redirect(w, r, own()+r.URL.RequestURI(), 302)
		return
	}
	p := strings.Trim(r.URL.Path, "/")
	if p == "" || p == "move" || p == "carry" {
		f := "web/home.html"
		if p != "" {
			f = "web/" + p + ".html"
		}
		b, _ := files.ReadFile(f)
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-cache")
		w.Write(b)
		return
	}
	slug, rest, _ := strings.Cut(p, "/")
	if slug == "web" && regexp.MustCompile(`^[a-z0-9-]+\.(svg|ico|woff2|css|js)$`).MatchString(rest) {
		if b, err := files.ReadFile("web/" + rest); err == nil {
			w.Header().Set("Content-Type", map[string]string{"svg": "image/svg+xml", "ico": "image/x-icon", "woff2": "font/woff2", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8"}[rest[strings.LastIndex(rest, ".")+1:]])
			w.Header().Set("Cache-Control", "no-cache")
			w.Write(b)
			return
		}
	}
	d := deskBy(slug)
	if d == nil {
		http.NotFound(w, r)
		return
	}
	if rest != "" { // manuals and other files beside the page: from the website
		http.Redirect(w, r, site+d.File[:strings.Index(d.File, "/")+1]+(&url.URL{Path: rest}).EscapedPath(), 302)
		return
	}
	if !strings.HasSuffix(r.URL.Path, "/") {
		http.Redirect(w, r, "/"+slug+"/", 302)
		return
	}
	// a page that fetches itself wants its whole self, to save a copy
	if f := ready(d); f != "" && r.Header.Get("Sec-Fetch-Dest") != "empty" && strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
		if x, err := os.Open(f); err == nil { // straight from the disk, nothing kept in memory
			defer x.Close()
			if i, err := x.Stat(); err == nil {
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				w.Header().Set("Cache-Control", "no-cache")
				tag := `"` + strconv.FormatInt(i.ModTime().UnixNano(), 36) + `"`
				w.Header().Set("ETag", tag)
				if r.Header.Get("If-None-Match") == tag {
					w.WriteHeader(304)
					return
				}
				w.Header().Set("Content-Encoding", "gzip")
				w.Header().Set("Content-Length", strconv.FormatInt(i.Size(), 10))
				io.Copy(w, x)
				return
			}
		}
	}
	b, err := page(d)
	if err != nil {
		http.Error(w, d.Name+" could not be opened: "+err.Error(), 500)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
		w.Header().Set("Content-Encoding", "gzip")
		w.Header().Set("Content-Length", strconv.Itoa(len(b)))
		w.Write(b)
		return
	}
	u, _ := gunzip(b)
	w.Write(u)
}

func tport(r *http.Request) string {
	if p := r.Header.Get("X-Tally-Port"); portRe.MatchString(p) {
		return p
	}
	return "9000"
}

// the interface of "Office Desk Auto", used by Office Desk and Fin Desk
func api(w http.ResponseWriter, r *http.Request) {
	o := r.Header.Get("Origin")
	switch r.URL.Path {
	case "/api/ping":
		sendJSON(w, 200, map[string]any{"ok": true, "page": true, "desk": version})
	case "/api/status":
		c, err := company(tport(r), 30*time.Second)
		p, _ := strconv.Atoi(tport(r))
		if err != nil {
			sendJSON(w, 200, map[string]any{"ok": true, "tally": false, "port": p})
			return
		}
		sendJSON(w, 200, map[string]any{"ok": true, "tally": true, "company": c, "port": p})
	case "/api/drafts":
		sendJSON(w, 200, map[string]any{"drafts": []int{}})
	case "/api/tally":
		if r.Method != "POST" {
			http.NotFound(w, r)
			return
		}
		b, err := io.ReadAll(io.LimitReader(r.Body, 100<<20))
		if err == nil {
			var ct string
			if b, ct, err = askFor(r.Context(), tport(r), b, 180*time.Second); err == nil {
				w.Header().Set("Content-Type", "text/xml; charset=utf-8")
				w.Write(text(b, ct))
				return
			}
		}
		sendJSON(w, 502, map[string]any{"error": err.Error()})
	case "/api/handover": // from the website only: the saved settings, letter logs and clients of all desks
		if r.Method != "POST" || o != siteOrigin {
			no(w, "not allowed")
			return
		}
		b, err := io.ReadAll(io.LimitReader(r.Body, 300<<20))
		if err != nil || !json.Valid(b) {
			sendJSON(w, 400, map[string]any{"error": "the data did not come through whole"})
			return
		}
		handMu.Lock()
		handKey, handDoc, handAt = token(), b, time.Now()
		k := handKey
		handMu.Unlock()
		sendJSON(w, 200, map[string]any{"t": k})
	case "/api/take":
		handMu.Lock()
		defer handMu.Unlock()
		if r.Method != "POST" || o == siteOrigin || o == "" || handKey == "" || r.URL.Query().Get("t") != handKey || time.Since(handAt) > 10*time.Minute {
			no(w, "not allowed")
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(handDoc)
	case "/api/taken":
		handMu.Lock()
		if r.Method == "POST" && o != siteOrigin && o != "" {
			handKey, handDoc = "", nil
			if canWindow() {
				os.WriteFile(carried(), []byte("taken"), 0o644)
			}
		}
		handMu.Unlock()
		sendJSON(w, 200, map[string]any{"ok": true})
	case "/api/quit": // a program on this PC, or Desk's own button; never the website
		if r.Method != "POST" || o == siteOrigin {
			no(w, "not allowed")
			return
		}
		sendJSON(w, 200, map[string]any{"ok": true})
		time.AfterFunc(300*time.Millisecond, stop)
	default:
		sendJSON(w, 404, map[string]any{"error": "not found"})
	}
}

// the interface of the ITC Desk link
func itcLink(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	port := q.Get("port")
	if port == "" {
		port = "9000"
	}
	if n, err := strconv.Atoi(port); err != nil || n < 1024 || n > 65535 {
		sendJSON(w, 400, map[string]any{"error": "bad port"})
		return
	}
	switch strings.TrimPrefix(r.URL.Path, "/itc-link") {
	case "/ping":
		sendJSON(w, 200, map[string]any{"ok": true, "name": "ITC Tally link", "version": 3, "push": true, "key": true})
	case "/quit": // Desk keeps running for the other desks
		sendJSON(w, 200, map[string]any{"ok": true, "stopped": true})
	case "/scan":
		a, _ := strconv.Atoi(q.Get("from"))
		z, _ := strconv.Atoi(q.Get("to"))
		if a < 1024 {
			a = 9000
		}
		if z < a {
			z = a + 10
		}
		if z > a+40 {
			z = a + 40
		}
		found := []map[string]any{}
		for p := a; p <= z; p++ {
			if strconv.Itoa(p) == addr[strings.LastIndex(addr, ":")+1:] {
				continue
			}
			c, err := net.DialTimeout("tcp", "127.0.0.1:"+strconv.Itoa(p), 250*time.Millisecond)
			if err != nil {
				continue
			}
			c.Close()
			hc := *tallyWeb
			hc.Timeout = 3 * time.Second
			t := ""
			if rs, err := hc.Get(fmt.Sprintf("http://127.0.0.1:%d/", p)); err == nil {
				b, _ := io.ReadAll(io.LimitReader(rs.Body, 200))
				rs.Body.Close()
				t = string(b)
			}
			found = append(found, map[string]any{"port": p, "reply": t})
		}
		sendJSON(w, 200, map[string]any{"ports": found})
	case "/tally", "/push":
		if r.Method != "POST" {
			http.NotFound(w, r)
			return
		}
		push := strings.HasSuffix(r.URL.Path, "/push")
		b, err := io.ReadAll(io.LimitReader(r.Body, 50<<20))
		if err != nil {
			sendJSON(w, 400, map[string]any{"error": err.Error()})
			return
		}
		wait := 300 * time.Second
		if push {
			wait = 120 * time.Second
			if r.Header.Get("Origin") == "" {
				no(w, "Refused: a push must come from ITC Desk.")
				return
			}
			if why := pushWhy(string(b)); why != "" {
				no(w, "Refused: "+why+".")
				return
			}
		} else {
			if !readOK(string(b)) {
				no(w, "Refused: ITC Tally link only reads from Tally.")
				return
			}
			if t, _ := strconv.Atoi(q.Get("t")); t >= 1000 && t < 300000 {
				wait = time.Duration(t) * time.Millisecond
			}
		}
		out, _, err := askTally(port, b, wait)
		if err != nil {
			sendJSON(w, 502, map[string]any{"error": "Tally on port " + port + " did not answer: " + err.Error()})
			return
		}
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Write(out)
	default:
		sendJSON(w, 404, map[string]any{"error": "Not found"})
	}
}

// Desk's own screen
func home(w http.ResponseWriter, r *http.Request) {
	if o := r.Header.Get("Origin"); o == siteOrigin || (r.Method == "POST" && o == "") {
		no(w, "not allowed")
		return
	}
	switch r.URL.Path {
	case "/desk/status":
		l := []map[string]any{}
		for i := range desks {
			d := &desks[i]
			l = append(l, map[string]any{"slug": d.Slug, "name": d.Name, "what": d.What, "stamp": stampOf(d)})
		}
		v, _ := latest.Load().(string)
		if store() {
			v = ""
		}
		sendJSON(w, 200, map[string]any{"version": version, "latest": v, "desks": l, "kept": kept(), "msi": installed(), "start": atStart(), "store": store(), "window": canWindow(), "away": putAway})
	case "/desk/tally":
		if l := lineOf("9000"); len(l.turn) > 0 { // a reading is going on: no extra question, the name last seen is shown
			l.mu.Lock()
			c := l.name
			l.mu.Unlock()
			if c != "" {
				sendJSON(w, 200, map[string]any{"on": true, "company": c})
				return
			}
		}
		c, err := company("9000", 8*time.Second)
		m := map[string]any{"on": err == nil, "company": c}
		if err != nil && (late(err) || errors.Is(err, errBusy)) {
			m["why"] = "busy"
		} else if err != nil && tallyRuns() {
			m["why"] = "port"
		}
		sendJSON(w, 200, m)
	case "/desk/engine":
		engineState(w)
	case "/desk/update":
		if r.Method != "POST" {
			http.NotFound(w, r)
			return
		}
		n, err := updatePages()
		m := map[string]any{"n": n}
		if err != nil {
			m["error"] = err.Error()
		}
		sendJSON(w, 200, m)
	case "/desk/keep":
		if r.Method != "POST" {
			http.NotFound(w, r)
			return
		}
		if err := keep(r.URL.Query().Get("on") == "1"); err != nil {
			sendJSON(w, 500, map[string]any{"error": err.Error()})
			return
		}
		sendJSON(w, 200, map[string]any{"kept": kept(), "away": putAway})
		putAway = nil
	case "/desk/start":
		if r.Method != "POST" {
			http.NotFound(w, r)
			return
		}
		if err := setStart(r.URL.Query().Get("on") == "1"); err != nil {
			sendJSON(w, 500, map[string]any{"error": err.Error()})
			return
		}
		sendJSON(w, 200, map[string]any{"start": atStart(), "kept": kept()})
	case "/desk/tidy": // Desk Setup: the old launchers in the usual places go to the Recycle Bin
		if r.Method != "POST" {
			http.NotFound(w, r)
			return
		}
		l := oldDesks("tidy")
		sendJSON(w, 200, map[string]any{"away": len(l)})
	case "/desk/old": // look for old .bat files on this PC
		if r.Method != "POST" {
			http.NotFound(w, r)
			return
		}
		ctx, end := context.WithTimeout(r.Context(), 5*time.Minute)
		defer end()
		l, whole := findOld(ctx, disks())
		if l == nil {
			l = []oldFile{}
		}
		sendJSON(w, 200, map[string]any{"files": l, "whole": whole})
	case "/desk/old/remove":
		var ask struct{ Paths []string }
		if r.Method != "POST" || json.NewDecoder(io.LimitReader(r.Body, 4<<20)).Decode(&ask) != nil {
			http.NotFound(w, r)
			return
		}
		gone, left := removeOld(ask.Paths)
		sendJSON(w, 200, map[string]any{"gone": len(gone), "left": left})
	case "/desk/self":
		if r.Method != "POST" {
			http.NotFound(w, r)
			return
		}
		if err := updateSelf(); err != nil {
			sendJSON(w, 500, map[string]any{"error": err.Error()})
			return
		}
		sendJSON(w, 200, map[string]any{"ok": true})
	default:
		http.NotFound(w, r)
	}
}
