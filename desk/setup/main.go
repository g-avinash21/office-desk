//go:build windows

// Desk Setup: our own window around Desk.msi. The page is setup.html; Windows Installer does the work without showing itself.
package main

import (
	"embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"runtime/debug"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"

	"github.com/jchv/go-webview2/pkg/edge"
	"github.com/jchv/go-webview2/webviewloader"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

//go:embed setup.html assets
var files embed.FS

var version = "0.0.0"

const own = "http://127.0.0.1:9190"

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	call     = func(n string, a ...uintptr) uintptr { r, _, _ := user32.NewProc(n).Call(a...); return r }
	hwnd     uintptr
	page     *edge.Chromium
	busy     bool
	mu       sync.Mutex
	todo     []func()
	web      = &http.Client{Timeout: 100 * time.Second, Transport: &http.Transport{Proxy: nil}}
	msiFile  = filepath.Join(os.TempDir(), "Desk Setup "+version+".msi")
	logFile  = filepath.Join(os.TempDir(), "Desk Setup.log")
	deskFile = filepath.Join(os.Getenv("LOCALAPPDATA"), "Desk", "Desk.exe")
)

var heard func(string) // used by the test only

const wmTodo = 0x8000 + 1

// ui runs f on the thread of the window
func ui(f func()) {
	mu.Lock()
	todo = append(todo, f)
	mu.Unlock()
	call("PostMessageW", hwnd, wmTodo, 0, 0)
}

func tell(o map[string]any) {
	b, _ := json.Marshal(o)
	ui(func() { page.Eval("on(" + string(b) + ")") })
}

func have() string {
	k, err := registry.OpenKey(registry.CURRENT_USER, `Software\Desk`, registry.QUERY_VALUE)
	if err != nil {
		return ""
	}
	defer k.Close()
	v, _, _ := k.GetStringValue("msi")
	if _, err := os.Stat(deskFile); err != nil {
		return ""
	}
	return v
}

func num(v string) (n int) {
	for _, x := range strings.SplitN(v, ".", 3) {
		k, _ := strconv.Atoi(x)
		n = n*1000 + k
	}
	return
}

func state() map[string]any {
	h, s := have(), "install"
	switch {
	case h == "":
	case num(h) < num(version):
		s = "update"
	case num(h) == num(version):
		s = "same"
	default:
		s = "newer"
	}
	return map[string]any{"show": s, "version": version, "have": h}
}

func desk(path string, v any) error {
	r, err := http.NewRequest("POST", own+path, nil)
	if err != nil {
		return err
	}
	r.Header.Set("Origin", own)
	a, err := web.Do(r)
	if err != nil {
		return err
	}
	defer a.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(a.Body, 1<<20))
	if a.StatusCode != 200 {
		return fmt.Errorf("Desk answered %d", a.StatusCode)
	}
	return json.Unmarshal(b, v)
}

func up() bool {
	for i := 0; i < 80; i++ {
		c := http.Client{Timeout: 2 * time.Second, Transport: &http.Transport{Proxy: nil}}
		if r, err := c.Get(own + "/api/ping"); err == nil {
			var p struct{ Desk string }
			json.NewDecoder(r.Body).Decode(&p)
			r.Body.Close()
			if p.Desk == version {
				return true
			}
		}
		time.Sleep(250 * time.Millisecond)
	}
	return false
}

func why(code int) string {
	switch code {
	case 1602:
		return "it was cancelled."
	case 1618:
		return "Windows is installing another program. Wait until it has finished."
	case 1625, 1643, 1644, 1260:
		return "the settings of this PC do not allow new programs. Ask whoever looks after the PC."
	case 1638:
		return "a newer Desk is already on this PC."
	case 112, 1601:
		return "Windows Installer could not start, or the disk is full."
	}
	return fmt.Sprintf("Windows Installer stopped with number %d. Its notes are in %s", code, logFile)
}

type wish struct {
	Do    string `json:"do"`
	Start bool   `json:"start"`
	Tidy  bool   `json:"tidy"`
	Fresh bool   `json:"fresh"`
	Text  string `json:"text"`
}

func install(w wish) {
	defer ui(func() { busy = false })
	began := time.Now()
	fail := func(t string) { tell(map[string]any{"show": "wrong", "reason": t}) }
	b, err := files.ReadFile("assets/Desk.msi")
	if err == nil {
		err = os.WriteFile(msiFile, b, 0o600)
	}
	if err != nil {
		fail("the installer could not be written to " + os.TempDir() + ". The disk may be full.")
		return
	}
	defer os.Remove(msiFile)
	run := func(more ...string) error {
		c := exec.Command("msiexec.exe", append([]string{"/i", msiFile, "/qn", "/norestart", "DESKUPDATE=1", "/l*v", logFile}, more...)...)
		c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
		return c.Run()
	}
	if have() == version { // the same one once more: put every file back
		err = run("REINSTALL=ALL", "REINSTALLMODE=amus")
	} else {
		err = run()
	}
	if err != nil {
		if x, ok := err.(*exec.ExitError); ok && x.ExitCode() != 3010 {
			fail(why(x.ExitCode()))
			return
		} else if !ok {
			fail("Windows Installer did not start.")
			return
		}
	}
	moved := 0
	if up() {
		var a struct{ Away int }
		if w.Fresh && w.Start {
			desk("/desk/start?on=1", &struct{}{})
		}
		if w.Tidy {
			desk("/desk/tidy", &a)
		}
		moved = a.Away
	}
	if d := 2600*time.Millisecond - time.Since(began); d > 0 {
		time.Sleep(d)
	}
	tell(map[string]any{"show": "ready", "moved": moved})
}

func message(t string) {
	var w wish
	if json.Unmarshal([]byte(t), &w) != nil {
		return
	}
	log.Println("asked:", w.Do)
	switch w.Do {
	case "hello":
		tell(state())
		call("ShowWindow", hwnd, 5)
		call("SetForegroundWindow", hwnd)
		page.Hide() // the page was made while the window was hidden: this makes it draw at once
		page.Show()
		page.Resize()
		page.NotifyParentWindowPositionChanged()
		page.Focus()
	case "drag":
		call("ReleaseCapture")
		call("PostMessageW", hwnd, 0x00A1, 2, 0)
	case "small":
		call("ShowWindow", hwnd, 6)
	case "close":
		if !busy {
			call("PostQuitMessage", 0)
		}
	case "install":
		if !busy {
			busy = true
			go install(w)
		}
	case "heard":
		if heard != nil {
			heard(w.Text)
		}
	case "open":
		exec.Command(deskFile).Start()
		call("PostQuitMessage", 0)
	}
}

func proc(h, m, w, l uintptr) uintptr {
	switch m {
	case wmTodo:
		mu.Lock()
		t := todo
		todo = nil
		mu.Unlock()
		for _, f := range t {
			f()
		}
		return 0
	case 0x0005: // size
		if page != nil && w != 1 {
			page.Resize()
		}
	case 0x0003:
		if page != nil {
			page.NotifyParentWindowPositionChanged()
		}
	case 0x0010: // close
		if !busy {
			call("PostQuitMessage", 0)
		}
		return 0
	}
	return call("DefWindowProcW", h, m, w, l)
}

type class struct {
	size, style               uint32
	proc                      uintptr
	x, y                      int32
	inst, icon, cursor, brush uintptr
	menu, name                *uint16
	small                     uintptr
}

func html() string {
	b, _ := files.ReadFile("setup.html")
	s := string(b)
	for _, n := range []string{"manrope-500.woff2", "manrope-600.woff2", "manrope-700.woff2"} {
		f, _ := files.ReadFile("assets/" + n)
		s = strings.Replace(s, "/web/"+n, "data:font/woff2;base64,"+base64.StdEncoding.EncodeToString(f), 1)
	}
	for _, n := range []string{"office-desk", "itc-desk", "gstr-9-desk", "fin-desk"} {
		f, _ := files.ReadFile("assets/" + n + ".svg")
		s = strings.Replace(s, "/web/"+n+".svg", "data:image/svg+xml;base64,"+base64.StdEncoding.EncodeToString(f), 1)
	}
	t, _ := files.ReadFile("assets/EULA.txt")
	e, _ := json.Marshal(string(t))
	return strings.Replace(s, `"EULA"`, string(e), 1) // json.Marshal writes < and > as codes, so the text cannot end the script
}

// plain: a PC without WebView2 gets the ordinary windows of Desk.msi
func plain() {
	b, err := files.ReadFile("assets/Desk.msi")
	if err == nil && os.WriteFile(msiFile, b, 0o600) == nil {
		exec.Command("msiexec.exe", "/i", msiFile).Run()
		os.Remove(msiFile)
	}
}

func main() {
	runtime.LockOSThread()
	if f, err := os.Create(filepath.Join(os.TempDir(), "Desk Setup window.log")); err == nil { // what went wrong, should the window fail
		log.SetOutput(f)
		debug.SetCrashOutput(f, debug.CrashOptions{})
	}
	v, err := webviewloader.GetInstalledVersion()
	log.Println("WebView2", v, err)
	if err != nil || v == "" {
		plain()
		return
	}
	var inst windows.Handle
	windows.GetModuleHandleEx(0, nil, &inst)
	u := func(s string) *uint16 { p, _ := windows.UTF16PtrFromString(s); return p }
	icon := call("LoadImageW", uintptr(inst), uintptr(unsafe.Pointer(u("APP"))), 1, 0, 0, 0x40)
	c := class{style: 0x20000, proc: windows.NewCallback(proc), inst: uintptr(inst), icon: icon, small: icon, cursor: call("LoadCursorW", 0, 32512), brush: 6, name: u("DeskSetup")}
	c.size = uint32(unsafe.Sizeof(c))
	call("RegisterClassExW", uintptr(unsafe.Pointer(&c)))
	dpi := call("GetDpiForSystem")
	if dpi == 0 {
		dpi = 96
	}
	w, h := 760*dpi/96, 520*dpi/96
	x, y := (call("GetSystemMetrics", 0)-w)/2, (call("GetSystemMetrics", 1)-h)/2
	hwnd = call("CreateWindowExW", 0x40000, uintptr(unsafe.Pointer(c.name)), uintptr(unsafe.Pointer(u("Desk Setup"))), 0x80000000|0x20000|0x80000|0x2000000, x, y, w, h, 0, 0, uintptr(inst), 0)
	round := uint32(2)
	windows.NewLazySystemDLL("dwmapi.dll").NewProc("DwmSetWindowAttribute").Call(hwnd, 33, uintptr(unsafe.Pointer(&round)), 4)
	data := filepath.Join(os.TempDir(), "Desk Setup window")
	p := edge.NewChromium()
	p.DataPath = data
	p.MessageCallback = message
	if !p.Embed(hwnd) {
		plain()
		return
	}
	log.Println("window ready")
	page = p
	if s, err := p.GetSettings(); err == nil {
		s.PutAreDefaultContextMenusEnabled(false)
		s.PutAreDevToolsEnabled(false)
		s.PutIsStatusBarEnabled(false)
		s.PutIsZoomControlEnabled(false)
	}
	page.Resize()
	page.NavigateToString(html())
	var m struct {
		hwnd    uintptr
		message uint32
		w, l    uintptr
		time    uint32
		x, y    int32
		private uint32
	}
	for {
		if r := int32(call("GetMessageW", uintptr(unsafe.Pointer(&m)), 0, 0, 0)); r <= 0 {
			break
		}
		call("TranslateMessage", uintptr(unsafe.Pointer(&m)))
		call("DispatchMessageW", uintptr(unsafe.Pointer(&m)))
	}
}
