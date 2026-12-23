package main

import (
	"crypto/sha1"
	"encoding/base64"
	"net/http"
	"runtime/debug"
	"sync/atomic"
	"time"
)

// Desk rests: no work while nothing is asked, and it closes by itself when its windows have been closed for a while.
const restAfter = 30 * time.Minute

var (
	openPages atomic.Int32
	lastUse   atomic.Int64
)

func used() { lastUse.Store(time.Now().Unix()) }

func resting(now time.Time) bool {
	return openPages.Load() == 0 && now.Sub(time.Unix(lastUse.Load(), 0)) >= restAfter
}

func watchIdle() {
	for range time.Tick(time.Minute) {
		if resting(time.Now()) && !atStart() {
			stop()
			return
		}
	}
}

// here: each open page of Desk holds one silent line, so Desk knows that it is in use. Nothing is sent over it.
func here(w http.ResponseWriter, r *http.Request) {
	k := r.Header.Get("Sec-WebSocket-Key")
	h, ok := w.(http.Hijacker)
	if k == "" || !ok || r.Header.Get("Origin") != own() {
		http.Error(w, "not allowed", 403)
		return
	}
	c, b, err := h.Hijack()
	if err != nil {
		return
	}
	defer c.Close()
	c.SetDeadline(time.Time{})
	s := sha1.Sum([]byte(k + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"))
	b.WriteString("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + base64.StdEncoding.EncodeToString(s[:]) + "\r\n\r\n")
	if b.Flush() != nil {
		return
	}
	openPages.Add(1)
	defer func() { openPages.Add(-1); used() }()
	x := make([]byte, 64)
	for {
		n, err := b.Read(x)
		if err != nil || n > 0 && x[0]&0x0F == 8 { // closed
			return
		}
	}
}

// giveBack: memory of a finished heavy step goes back to Windows at once
func giveBack() { debug.FreeOSMemory() }
