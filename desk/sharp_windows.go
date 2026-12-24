package main

import (
	"path/filepath"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32       = windows.NewLazySystemDLL("user32.dll")
	getDpi       = user32.NewProc("GetDpiForWindow")
	sendTimeout  = user32.NewProc("SendMessageTimeoutW")
	makeIcon     = user32.NewProc("CreateIconFromResourceEx")
	getTitle     = user32.NewProc("GetWindowTextW")
	sharpMade    = map[string]uintptr{}
	sharpBrowser = map[uint32]bool{}
)

func sharpIcon(desk string, want int) uintptr {
	b, _ := files.ReadFile("web/" + desk + ".ico")
	img, s := iconImage(b, want)
	k := desk + string(rune(s))
	if h, ok := sharpMade[k]; ok || img == nil {
		return h
	}
	h, _, _ := makeIcon.Call(uintptr(unsafe.Pointer(&img[0])), uintptr(len(img)), 1, 0x30000, uintptr(s), uintptr(s), 0)
	sharpMade[k] = h
	return h
}

func ofBrowser(w windows.HWND) bool {
	var id uint32
	windows.GetWindowThreadProcessId(w, &id)
	if v, ok := sharpBrowser[id]; ok {
		return v
	}
	v := false
	if p, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, id); err == nil {
		b := make([]uint16, 1024)
		n := uint32(len(b))
		if windows.QueryFullProcessImageName(p, 0, &b[0], &n) == nil {
			e := strings.ToLower(filepath.Base(windows.UTF16ToString(b[:n])))
			v = e == "chrome.exe" || e == "msedge.exe"
		}
		windows.CloseHandle(p)
	}
	if len(sharpBrowser) > 200 {
		clear(sharpBrowser)
	}
	sharpBrowser[id] = v
	return v
}

func message(w windows.HWND, m, a, b uintptr) (r uintptr) { // never waits for a window that hangs
	sendTimeout.Call(uintptr(w), m, a, b, 2, 200, uintptr(unsafe.Pointer(&r)))
	return
}

var sharpOne = windows.NewCallback(func(w windows.HWND, _ uintptr) uintptr {
	c := make([]uint16, 64)
	if n, _ := windows.GetClassName(w, &c[0], int32(len(c))); n == 0 || windows.UTF16ToString(c) != "Chrome_WidgetWin_1" || !windows.IsWindowVisible(w) {
		return 1
	}
	t := make([]uint16, 256)
	getTitle.Call(uintptr(w), uintptr(unsafe.Pointer(&t[0])), uintptr(len(t)))
	d := deskOfTitle(windows.UTF16ToString(t))
	if d == "" || !ofBrowser(w) {
		return 1
	}
	dpi := 96
	if getDpi.Find() == nil {
		if r, _, _ := getDpi.Call(uintptr(w)); r > 0 {
			dpi = int(r)
		}
	}
	for kind, size := range [2]int{sharpSmall, sharpBig} { // 0 = title bar, 1 = taskbar and Alt+Tab
		if h := sharpIcon(d, size*dpi/96); h != 0 && message(w, 0x7F, uintptr(kind), 0) != h {
			message(w, 0x80, uintptr(kind), h)
		}
	}
	return 1
})

// keepSharp looks once a second, and only while a page of Desk is open: the browser puts its own icon back when a page loads
func keepSharp() {
	for range time.Tick(time.Second) {
		if openPages.Load() > 0 {
			windows.EnumWindows(sharpOne, nil)
		}
	}
}
