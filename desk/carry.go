package main

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"sync"
	"time"
)

// Desk was shown in the browser until version 1.5; what the desks saved is kept there. The first time the own window opens, the browser opens once
// more on a small page that hands everything over (web/carry.html), and the window takes it (web/move.html). The browser keeps its copy.
var (
	carryMu  sync.Mutex
	carryKey string
)

func startCarry(browser, profile string) {
	k := token()
	carryMu.Lock()
	carryKey = k
	carryMu.Unlock()
	if exec.Command(browser, "--profile-directory="+profile, "--app="+own()+"/carry#"+k, "--window-size=520,300").Start() != nil {
		startWindow(own() + "/")
		return
	}
	time.AfterFunc(45*time.Second, func() { // no answer from the browser: the window opens all the same, and this is tried again the next time
		if endCarry(k) {
			startWindow(own() + "/")
		}
	})
}

func endCarry(k string) bool {
	carryMu.Lock()
	defer carryMu.Unlock()
	if k == "" || carryKey != k {
		return false
	}
	carryKey = ""
	return true
}

// carry: the browser's page gives what it holds
func carry(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" || r.Header.Get("Origin") != own() {
		no(w, "not allowed")
		return
	}
	b, err := io.ReadAll(io.LimitReader(r.Body, 300<<20))
	if !endCarry(r.URL.Query().Get("k")) {
		no(w, "not allowed")
		return
	}
	u := own() + "/"
	if len(b) == 0 { // nothing was saved
		os.WriteFile(carried(), []byte("nothing"), 0o644)
	} else if err == nil && json.Valid(b) {
		handMu.Lock()
		handKey, handDoc, handAt = token(), b, time.Now()
		u += "move#" + handKey
		handMu.Unlock()
	}
	sendJSON(w, 200, map[string]any{"ok": true})
	startWindow(u)
}

// inWindow: the website handed its data to the browser's page, but it belongs in the window
func inWindow(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" || r.Header.Get("Origin") != own() || !canWindow() {
		no(w, "not allowed")
		return
	}
	handMu.Lock()
	k := handKey
	handMu.Unlock()
	if k == "" || r.URL.Query().Get("t") != k {
		no(w, "not allowed")
		return
	}
	os.WriteFile(carried(), []byte("website"), 0o644)
	sendJSON(w, 200, map[string]any{"ok": true})
	openWindow(own() + "/move#" + k)
}
