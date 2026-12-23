//go:build !windows

package main

import "log"

func askRetry(m string) bool { log.Println(m); return false }
func openWindow(u string)    { log.Println("open", u) }
func kept() bool             { return false }
func keep(on bool) error     { return nil }
func runTray()               { <-quit }
