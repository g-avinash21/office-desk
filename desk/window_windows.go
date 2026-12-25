package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"time"
	"unsafe"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"github.com/wailsapp/go-webview2/webviewloader"
	"golang.org/x/sys/windows"
)

// Desk's own window: no browser around the page and no title bar. The buttons to minimise, maximise and close stand in the banner of each desk
// (web/tab.js). The page is shown by WebView2, which is part of Windows, through go-webview2 (github.com/wailsapp/go-webview2, MIT).
// The window is a process of its own ("Desk.exe --window"): whatever happens to it, the link to Tally goes on.

const winClass = "DeskWindow"

var (
	dwm          = windows.NewLazySystemDLL("dwmapi.dll")
	gdi32        = windows.NewLazySystemDLL("gdi32.dll")
	regClass     = user32.NewProc("RegisterClassExW")
	createWin    = user32.NewProc("CreateWindowExW")
	defProc      = user32.NewProc("DefWindowProcW")
	showWin      = user32.NewProc("ShowWindow")
	destroyWin   = user32.NewProc("DestroyWindow")
	postQuit     = user32.NewProc("PostQuitMessage")
	postMsg      = user32.NewProc("PostMessageW")
	getMsg       = user32.NewProc("GetMessageW")
	transMsg     = user32.NewProc("TranslateMessage")
	dispMsg      = user32.NewProc("DispatchMessageW")
	setPos       = user32.NewProc("SetWindowPos")
	isZoomed     = user32.NewProc("IsZoomed")
	isIconic     = user32.NewProc("IsIconic")
	findWin      = user32.NewProc("FindWindowW")
	setFront     = user32.NewProc("SetForegroundWindow")
	allowFront   = user32.NewProc("AllowSetForegroundWindow")
	relCapture   = user32.NewProc("ReleaseCapture")
	metricsFor   = user32.NewProc("GetSystemMetricsForDpi")
	clientRect   = user32.NewProc("GetClientRect")
	getPlace     = user32.NewProc("GetWindowPlacement")
	setPlace     = user32.NewProc("SetWindowPlacement")
	setText      = user32.NewProc("SetWindowTextW")
	workArea     = user32.NewProc("SystemParametersInfoW")
	loadCur      = user32.NewProc("LoadCursorW")
	dpiForSys    = user32.NewProc("GetDpiForSystem")
	monFrom      = user32.NewProc("MonitorFromRect")
	solidBrush   = gdi32.NewProc("CreateSolidBrush")
	setAttr      = dwm.NewProc("DwmSetWindowAttribute")
	regMsg       = user32.NewProc("RegisterWindowMessageW")
	winAgain     atomic.Int32
	winNoGood    atomic.Bool // this PC cannot show the window: the browser is used
	winHwnd      uintptr
	winPage      *edge.Chromium
	winView      *edge.ICoreWebView2 // used by itself, so that a refusal by Windows does not end the window
	winReady     bool
	winGoto      uintptr
	winStartedAt = time.Now()
	winDrag      time.Time
)

// the edges by which the page lets the window be pulled larger or smaller
var winEdge = map[string]uintptr{"w": 10, "e": 11, "n": 12, "nw": 13, "ne": 14, "s": 15, "sw": 16, "se": 17}

type rect struct{ L, T, R, B int32 }
type place struct {
	Len, Flags, Show       uint32
	MinX, MinY, MaxX, MaxY int32
	L, T, R, B             int32
}

func utf(s string) uintptr { p, _ := windows.UTF16PtrFromString(s); return uintptr(unsafe.Pointer(p)) }

// at: the address Windows gave with a message
func at(l uintptr) unsafe.Pointer { return *(*unsafe.Pointer)(unsafe.Pointer(&l)) }

func winFile() string { return filepath.Join(dataDir(), "window.json") }
func winData() string { return filepath.Join(dataDir(), "window") }
func carried() string { return filepath.Join(dataDir(), "window.moved") }

// canWindow: WebView2 is on this PC
func canWindow() bool {
	if winNoGood.Load() || os.Getenv("DESK_BROWSER") != "" {
		return false
	}
	v, err := webviewloader.GetAvailableCoreWebView2BrowserVersionString("")
	if err != nil || v == "" {
		trace("no WebView2 on this PC:", err)
		return false
	}
	return true
}

func openWindow(u string) {
	if !canWindow() {
		openBrowser(u)
		return
	}
	if h, _, _ := findWin.Call(utf(winClass), 0); h != 0 { // one window
		bringUp(h)
		if strings.Contains(u, "#") || !strings.HasSuffix(u, "9190/") {
			os.WriteFile(filepath.Join(dataDir(), "window.goto"), []byte(u), 0o644)
			m, _, _ := regMsg.Call(utf("DeskGoto"))
			postMsg.Call(h, m, 0, 0)
		}
		return
	}
	if _, err := os.Stat(carried()); err != nil { // the first time: what is saved in the browser comes along
		if b, prof := oldHome(); b != "" {
			startCarry(b, prof)
			return
		}
		os.WriteFile(carried(), []byte("new"), 0o644)
	}
	startWindow(u)
}

// oldHome: the browser, and its profile, in which the desks were used on this PC. The page's own storage folder there shows it.
func oldHome() (exe, profile string) {
	var last time.Time
	for n, d := range map[string]string{"chrome.exe": `Google\Chrome`, "msedge.exe": `Microsoft\Edge`} {
		l, _ := filepath.Glob(filepath.Join(os.Getenv("LOCALAPPDATA"), d, "User Data", "*", "IndexedDB", "http_127.0.0.1_9190.indexeddb.leveldb"))
		for _, f := range l {
			b := browserAt(n)
			if i, err := os.Stat(f); err == nil && b != "" && i.ModTime().After(last) {
				last, exe, profile = i.ModTime(), b, filepath.Base(filepath.Dir(filepath.Dir(f)))
			}
		}
	}
	return
}

func startWindow(u string) {
	me, err := os.Executable()
	if err != nil {
		openBrowser(u)
		return
	}
	allowFront.Call(^uintptr(0))
	c := exec.Command(me, "--window", u)
	if err = c.Start(); err != nil {
		winNoGood.Store(true)
		openBrowser(u)
		return
	}
	t := time.Now()
	go func() {
		err := c.Wait()
		if err == nil {
			return
		}
		if up := time.Since(t); up > 4*time.Second && winAgain.Add(1) <= 5 { // it was on the screen and broke: the window comes back, never the browser
			trace("the window broke after", up.Round(time.Second), "and is opened again:", err)
			startWindow(own() + "/")
			return
		} else if up > 4*time.Second {
			return
		}
		trace("the window ended at once:", err) // it could not show itself
		winNoGood.Store(true)
		openBrowser(u)
	}()
}

// letFront: the Desk that runs already may put its window in front
func letFront() { allowFront.Call(^uintptr(0)) }

// windowOpen: Desk's own window is on the screen
func windowOpen() bool { h, _, _ := findWin.Call(utf(winClass), 0); return h != 0 }

func bringUp(h uintptr) {
	if r, _, _ := isIconic.Call(h); r != 0 {
		showWin.Call(h, 9)
	}
	setFront.Call(h)
}

func say(s string) {
	if winView != nil && winReady {
		winView.ExecuteScript(s, nil)
	}
}

// keys: the typing goes to the page. Windows refuses this while the window is minimised or hidden ("The parameter is
// incorrect"). The library ends the whole process on any refusal, so its own Focus, Resize, Eval and Navigate are not used
// once the window is up: a refusal here does no harm.
func keys(h uintptr) {
	if r, _, _ := isIconic.Call(h); r != 0 || winPage == nil || winPage.GetController() == nil {
		return
	}
	winPage.GetController().MoveFocus(edge.COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC)
}

func fitPage(h uintptr) {
	if r, _, _ := isIconic.Call(h); r != 0 || winPage == nil || winPage.GetController() == nil {
		return
	}
	var c rect
	clientRect.Call(h, uintptr(unsafe.Pointer(&c)))
	if c.R > c.L && c.B > c.T {
		winPage.GetController().PutBounds(edge.Rect{Left: c.L, Top: c.T, Right: c.R, Bottom: c.B})
	}
}

func goTo(u string) {
	if winView != nil {
		winView.Navigate(u)
	}
}

func dpiOf(h uintptr) uint32 {
	if getDpi.Find() == nil {
		if r, _, _ := getDpi.Call(h); r > 0 {
			return uint32(r)
		}
	}
	return 96
}

func zoomed(h uintptr) bool { r, _, _ := isZoomed.Call(h); return r != 0 }

// scale: Windows itself tells the page how large this screen draws (125%, 150%). The library's own way of setting it hands over a wrong number.
func scale() {
	if winPage == nil || winPage.GetController() == nil {
		return
	}
	if c := winPage.GetController().GetICoreWebView2Controller3(); c != nil {
		c.PutShouldDetectMonitorScaleChanges(true)
	}
}

func winProc(h, m, w, l uintptr) uintptr {
	switch m {
	case 0x0083: // WM_NCCALCSIZE: no title bar and no frame, the page is the whole window
		if w != 0 {
			if zoomed(h) { // Windows makes a maximised window larger than the screen by its frame
				r, d := (*rect)(at(l)), uintptr(dpiOf(h))
				a, _, _ := metricsFor.Call(33, d)
				b, _, _ := metricsFor.Call(92, d)
				n := int32(a + b)
				r.L, r.T, r.R, r.B = r.L+n, r.T+n, r.R-n, r.B-n
			}
			return 0
		}
	case 0x0005: // WM_SIZE
		if winPage != nil && winReady && w != 1 {
			fitPage(h)
			say(fmt.Sprintf("window.deskSize&&deskSize(%t)", w == 2))
		}
	case 0x0003: // WM_MOVE
		if winPage != nil && winReady {
			winPage.NotifyParentWindowPositionChanged()
		}
	case 0x0006, 0x0007: // active again: the keys go to the page
		if winPage != nil && winReady && w&0xFFFF != 0 {
			keys(h)
		}
	case 0x0024: // WM_GETMINMAXINFO
		d := int32(dpiOf(h))
		p := (*[10]int32)(at(l))
		var a rect
		workArea.Call(0x30, 0, uintptr(unsafe.Pointer(&a)), 0)
		p[6], p[7] = min(1280*d/96, a.R-a.L), min(620*d/96, a.B-a.T)
		return 0
	case 0x02E0: // WM_DPICHANGED
		r := (*rect)(at(l))
		setPos.Call(h, 0, uintptr(r.L), uintptr(r.T), uintptr(r.R-r.L), uintptr(r.B-r.T), 0x14)
		return 0
	case 0x0010: // WM_CLOSE
		var p place
		p.Len = uint32(unsafe.Sizeof(p))
		if r, _, _ := getPlace.Call(h, uintptr(unsafe.Pointer(&p))); r != 0 {
			b, _ := json.Marshal(p)
			os.WriteFile(winFile(), b, 0o644)
		}
		if winPage != nil {
			winPage.ShuttingDown()
		}
		destroyWin.Call(h)
		return 0
	case 0x0002: // WM_DESTROY
		postQuit.Call(0)
		return 0
	}
	if winGoto != 0 && m == winGoto && winPage != nil {
		f := filepath.Join(dataDir(), "window.goto")
		if b, err := os.ReadFile(f); err == nil && ours(string(b)) {
			goTo(string(b))
		}
		os.Remove(f)
		return 0
	}
	r, _, _ := defProc.Call(h, m, w, l)
	return r
}

func ours(u string) bool { return strings.HasPrefix(u, own()+"/") }

// asked: the words of the page. Only these few are known.
func asked(s string) {
	h := winHwnd
	switch {
	case s == "min":
		showWin.Call(h, 6)
	case s == "max":
		if zoomed(h) {
			showWin.Call(h, 9)
		} else {
			showWin.Call(h, 3)
		}
	case s == "close":
		postMsg.Call(h, 0x10, 0, 0)
	case s == "drag", winEdge[s] != 0:
		hit := uintptr(2)
		if e := winEdge[s]; e != 0 {
			hit = e
		} else if now := time.Now(); now.Sub(winDrag) < 400*time.Millisecond { // pressed twice
			winDrag = time.Time{}
			asked("max")
			return
		} else {
			winDrag = now
		}
		relCapture.Call()
		postMsg.Call(h, 0xA1, hit, 0)
	case s == "size":
		say(fmt.Sprintf("window.deskSize&&deskSize(%t)", zoomed(h)))
	case strings.HasPrefix(s, "title:"):
		t := []rune(s[6:])
		if len(t) > 120 {
			t = t[:120]
		}
		setText.Call(h, utf(strings.ReplaceAll(string(t), "\x00", "")))
	case strings.HasPrefix(s, "go:https://"): // another website: in the browser
		openPath(s[3:])
	}
}

// runWindow is the whole life of the window process.
func runWindow(u string) {
	runtime.LockOSThread()
	defer func() {
		if x := recover(); x != nil {
			trace("the window broke:", x)
			os.Exit(4)
		}
	}()
	trace("window: start")
	if !ours(u) {
		u = own() + "/"
	}
	if h, _, _ := findWin.Call(utf(winClass), 0); h != 0 {
		bringUp(h)
		return
	}
	windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED)
	winGoto, _, _ = regMsg.Call(utf("DeskGoto"))
	icon := func(s int) uintptr { return sharpIcon("desk", s) }
	brush, _, _ := solidBrush.Call(0x00362F2A)
	cur, _, _ := loadCur.Call(0, 32512)
	type class struct {
		Size, Style                        uint32
		Proc                               uintptr
		A, B                               int32
		Inst, Icon, Cursor, Back, Menu, Nm uintptr
		Small                              uintptr
	}
	c := class{Style: 3, Proc: windows.NewCallback(winProc), Icon: icon(sharpBig), Cursor: cur, Back: brush, Nm: utf(winClass), Small: icon(sharpSmall)}
	c.Size = uint32(unsafe.Sizeof(c))
	regClass.Call(uintptr(unsafe.Pointer(&c)))
	var a rect
	workArea.Call(0x30, 0, uintptr(unsafe.Pointer(&a)), 0)
	w, t := max((a.R-a.L)*9/10, min(1280, a.R-a.L)), (a.B-a.T)*9/10
	h, _, werr := createWin.Call(0, utf(winClass), utf("Desk"), 0x00CF0000, uintptr(a.L+(a.R-a.L-w)/2), uintptr(a.T+(a.B-a.T-t)/2), uintptr(w), uintptr(t), 0, 0, 0, 0)
	if h == 0 {
		trace("Windows made no window:", werr)
		os.Exit(3)
	}
	winHwnd = h
	one := uint32(1)
	setAttr.Call(h, 20, uintptr(unsafe.Pointer(&one)), 4) // dark edge, like the banner
	show := uintptr(5)
	if b, err := os.ReadFile(winFile()); err == nil { // where it was, if that screen is still there
		var p place
		if json.Unmarshal(b, &p) == nil && p.R-p.L > 400 && p.B-p.T > 300 {
			if m, _, _ := monFrom.Call(uintptr(unsafe.Pointer(&rect{p.L, p.T, p.R, p.B})), 0); m != 0 {
				if p.Show != 3 {
					p.Show = 1
				}
				p.Len, p.Flags = uint32(unsafe.Sizeof(p)), 0
				setPlace.Call(h, uintptr(unsafe.Pointer(&p)))
				show = 0
			}
		}
	}
	line := [4]int32{1, 1, 1, 1} // the shadow and round corners stay
	dwm.NewProc("DwmExtendFrameIntoClientArea").Call(h, uintptr(unsafe.Pointer(&line)))
	setPos.Call(h, 0, 0, 0, 0, 0, 0x27) // the frame is worked out again, without the title bar
	if show != 0 {
		showWin.Call(h, show)
	}
	setFront.Call(h)

	p := edge.NewChromium()
	p.DataPath = winData()
	p.AdditionalBrowserArgs = []string{"--disable-features=msSmartScreenProtection,msEdgeSidebarV2"}
	p.SetErrorCallback(func(err error) { // the library ends the process after this
		trace("the window failed:", err)
		log.Println(err)
	})
	p.MessageCallback = func(s string, _ *edge.ICoreWebView2, _ *edge.ICoreWebView2WebMessageReceivedEventArgs) { asked(s) }
	p.ProcessFailedCallback = func(_ *edge.ICoreWebView2, _ *edge.ICoreWebView2ProcessFailedEventArgs) {
		if time.Since(winStartedAt) > 20*time.Second {
			winStartedAt = time.Now()
			goTo(own() + "/")
		}
	}
	if !p.Embed(h) {
		os.Exit(3)
	}
	winPage, winReady = p, true
	winView, _ = p.GetController().GetCoreWebView2()
	trace("window: open")
	p.SetPermission(edge.CoreWebView2PermissionKindClipboardRead, edge.CoreWebView2PermissionStateAllow)
	p.SetBackgroundColour(255, 255, 255, 255)
	if s, err := p.GetSettings(); err == nil {
		s.PutIsStatusBarEnabled(false)
		s.PutAreDevToolsEnabled(os.Getenv("DESK_TOOLS") != "")
		s.PutAreBrowserAcceleratorKeysEnabled(false)
		s.PutIsZoomControlEnabled(true)
	}
	p.PutIsPasswordAutosaveEnabled(false)
	p.PutIsSwipeNavigationEnabled(false)
	p.Init("window.deskWindow=true;try{const w=window.chrome&&chrome.webview;if(w){const p=w.postMessage.bind(w);w.postMessage=m=>{if(typeof m==='string')p(m)}}}catch(e){}")
	scale()
	fitPage(h)
	p.Show()
	goTo(u)
	keys(h)
	var m [6]uintptr
	for {
		r, _, _ := getMsg.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(r) <= 0 {
			return
		}
		transMsg.Call(uintptr(unsafe.Pointer(&m)))
		dispMsg.Call(uintptr(unsafe.Pointer(&m)))
	}
}
