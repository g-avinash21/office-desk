// Desk: Office Desk, ITC Desk, GSTR-9 Desk and Fin Desk in one program for Windows.
// It serves the pages to this PC only (127.0.0.1) and passes their requests to TallyPrime. Concept by Avinash G.
package main

import (
	"encoding/json"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime/debug"
	"strconv"
	"strings"
	"time"
)

type pong struct {
	OK   bool   `json:"ok"`
	Page bool   `json:"page"`
	Desk string `json:"desk"`
}

var short = &http.Client{Timeout: 4 * time.Second, Transport: &http.Transport{Proxy: nil}}

func ping() (p pong, ok bool) {
	r, err := short.Get(own() + "/api/ping")
	if err != nil {
		return
	}
	defer r.Body.Close()
	return p, json.NewDecoder(r.Body).Decode(&p) == nil && p.OK
}

func num(v string) (n int) {
	for _, x := range strings.SplitN(v, ".", 3) {
		k, _ := strconv.Atoi(x)
		n = n*1000 + k
	}
	return
}

// listen takes the address. An older Desk or the background "Office Desk Auto" gives way; the old black window has to be closed by hand.
func listen() net.Listener {
	closed := false
	for try := 0; ; try++ {
		l, err := net.Listen("tcp", addr)
		if err == nil {
			return l
		}
		p, ok := ping()
		if ok && p.Desk != "" && num(p.Desk) >= num(version) {
			return nil // already running
		}
		if ok && p.Page {
			if r, e := short.Post(own()+"/api/quit", "", nil); e == nil {
				r.Body.Close()
			}
			if try < 20 {
				time.Sleep(500 * time.Millisecond)
				continue
			}
		}
		if ok && !closed { // the old .bat launchers, with or without a window
			closed, try = true, 0
			oldDesks("stop")
		}
		if closed && try < 16 {
			time.Sleep(500 * time.Millisecond)
			continue
		}
		m := "Another program is using the address Desk needs (" + addr + ").\n\nClose it, then press OK."
		if ok {
			m = "The old Office Desk window (black) is still open.\n\nClose it, then press OK."
		}
		if !askRetry(m) {
			os.Exit(1)
		}
		try, closed = 0, false
	}
}

func main() {
	debug.SetGCPercent(40)                            // small in memory
	if len(os.Args) > 2 && os.Args[1] == "--window" { // only the window; the Desk that opened it does the work
		runWindow(os.Args[2])
		return
	}
	background, fresh := false, false
	for _, a := range os.Args[1:] {
		if a == "--removed" { // Desk.msi is taking Desk off this PC
			setStart(false)
			os.RemoveAll(libDir())
			os.RemoveAll(engDir())
			os.RemoveAll(winData())
			return
		}
		background = background || a == "--background"
		fresh = fresh || a == "--installed" // just put on this PC by Desk.msi
	}
	if me, err := os.Executable(); err == nil {
		os.Remove(me + ".old")
	}
	oldStart()
	l := listen()
	if l == nil {
		if !background { // the Desk that runs already opens its window: it holds the hand-over of the saved data
			letFront()
			if r, err := short.Post(own()+"/desk/open", "", nil); err == nil {
				r.Body.Close()
				if r.StatusCode == 200 {
					return
				}
			}
			openWindow(own() + "/")
		}
		return
	}
	dropOld()
	srv := &http.Server{Handler: handler(), ReadHeaderTimeout: 10 * time.Second}
	go func() {
		if err := srv.Serve(l); err != nil && err != http.ErrServerClosed {
			log.Println(err)
			stop()
		}
	}()
	go func() { // newer pages from the website, when online: soon after the start, then every 6 hours
		time.Sleep(20 * time.Second)
		for {
			updatePages()
			trimKept()
			giveBack()
			time.Sleep(6 * time.Hour)
		}
	}()
	used()
	go watchIdle()
	go keepSharp()
	if again := filepath.Join(dataDir(), "window.again"); !background {
		openWindow(own() + "/")
	} else if _, err := os.Stat(again); err == nil { // the window was open when Desk was updated
		os.Remove(again)
		openWindow(own() + "/")
	}
	go func() { // at every start: the old .bat launchers and their start entries go to the Recycle Bin, so that none comes back
		if !fresh {
			time.Sleep(3 * time.Second) // the window first
		}
		if l := oldDesks("tidy"); len(l) > 0 {
			putAway = l
		}
	}()
	runTray() // until Close
	srv.Close()
}
