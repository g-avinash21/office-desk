//go:build !windows

package main

import (
	"log"
	"os"
)

func askRetry(m string) bool      { log.Println(m); return false }
func openWindow(u string)         { log.Println("open", u) }
func startWindow(u string)        { log.Println("window", u) }
func runWindow(u string)          {}
func letFront()                   {}
func windowOpen() bool            { return false }
func canWindow() bool             { return os.Getenv("DESK_WIN") != "" }
func carried() string             { return dataDir() + "/window.moved" }
func winData() string             { return dataDir() + "/window" }
func openPath(p string)           { log.Println("open", p) }
func downloads() string           { return os.Getenv("DESK_DIR") + "/Downloads" }
func kept() bool                  { return false }
func keep(on bool) error          { return nil }
func oldDesks(do string) []string { return nil }
func swapExe(b []byte) error      { return nil }
func installed() bool             { return false }
func runInstaller(b []byte) error { return nil }
func tallyRuns() bool             { return false }
func store() bool                 { return false }
func atStart() bool               { return false }
func setStart(on bool) error      { return nil }
func oldStart()                   {}
func disks() []string             { return []string{os.Getenv("DESK_LOOK")} }
func recycle(l []string) {
	for _, p := range l {
		os.Remove(p)
	}
}
func keepSharp() {}
func runTray()   { <-quit }
