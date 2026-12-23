//go:build !windows

package main

import "log"

func askRetry(m string) bool      { log.Println(m); return false }
func openWindow(u string)         { log.Println("open", u) }
func kept() bool                  { return false }
func keep(on bool) error          { return nil }
func oldDesks(do string) []string { return nil }
func swapExe(b []byte) error      { return nil }
func installed() bool             { return false }
func runInstaller(b []byte) error { return nil }
func runTray()                    { <-quit }
