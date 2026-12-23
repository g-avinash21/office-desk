//go:build windows && hook

// Only for the test on GitHub (built with -tags hook, never published): lets the test press buttons and read the page.
package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

func init() {
	answer := make(chan string, 1)
	heard = func(t string) { answer <- t }
	go http.ListenAndServe("127.0.0.1:9333", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if page == nil {
			http.Error(w, "not yet", 503)
			return
		}
		e, _ := json.Marshal(r.URL.Query().Get("js"))
		ui(func() {
			page.Eval("(() => { let r; try { r = eval(" + string(e) + "); } catch (x) { r = 'ERR ' + x; } send({ do: 'heard', text: String(r) }); })()")
		})
		select {
		case t := <-answer:
			fmt.Fprint(w, t)
		case <-time.After(10 * time.Second):
			http.Error(w, "no answer", 504)
		}
	}))
}
