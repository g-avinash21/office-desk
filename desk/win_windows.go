package main

import (
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"unsafe"

	"fyne.io/systray"
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

const runKey = `Software\Microsoft\Windows\CurrentVersion\Run`

func askRetry(m string) bool {
	t, _ := windows.UTF16PtrFromString("Desk")
	p, _ := windows.UTF16PtrFromString(m)
	r, _ := windows.MessageBox(0, p, t, windows.MB_OKCANCEL|windows.MB_ICONINFORMATION|windows.MB_SETFOREGROUND)
	return r == 1
}

// browser: Chrome first (the saved data of the desks is there), then Edge
func browser() string {
	for _, n := range []string{"chrome.exe", "msedge.exe"} {
		if p := browserAt(n); p != "" {
			return p
		}
	}
	return ""
}

func browserAt(n string) string {
	for _, root := range []registry.Key{registry.CURRENT_USER, registry.LOCAL_MACHINE} {
		k, err := registry.OpenKey(root, `Software\Microsoft\Windows\CurrentVersion\App Paths\`+n, registry.QUERY_VALUE)
		if err != nil {
			continue
		}
		p, _, err := k.GetStringValue("")
		k.Close()
		p = strings.Trim(p, `"`)
		if _, e := os.Stat(p); err == nil && e == nil {
			return p
		}
	}
	return ""
}

// openBrowser: the way before Desk had its own window, and still the way on a PC without WebView2
func openBrowser(u string) {
	if b := browser(); b != "" {
		if exec.Command(b, "--app="+u, "--start-maximized").Start() == nil {
			return
		}
	}
	v, _ := windows.UTF16PtrFromString("open")
	p, _ := windows.UTF16PtrFromString(u)
	windows.ShellExecute(0, v, p, nil, nil, windows.SW_SHOWNORMAL)
}

// openPath: a file with its own program, a folder in Explorer
func openPath(p string) {
	v, _ := windows.UTF16PtrFromString("open")
	f, _ := windows.UTF16PtrFromString(p)
	windows.ShellExecute(0, v, f, nil, nil, windows.SW_SHOWNORMAL)
}

func downloads() string {
	if p := folder(windows.FOLDERID_Downloads); p != "" {
		return p
	}
	h, _ := os.UserHomeDir()
	return filepath.Join(h, "Downloads")
}

// oldDesks closes the old .bat launchers ("stop"), or also puts them away ("tidy"). It returns the files moved to the Recycle Bin.
func oldDesks(do string) (moved []string) {
	b, _ := files.ReadFile("web/old.ps1")
	c := exec.Command("powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", "Invoke-Expression $env:DESK_PS")
	c.Env = append(os.Environ(), "DESK_PS="+string(b), "DESK_DO="+do)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	out, _ := c.Output()
	for _, l := range strings.Split(string(out), "\n") {
		if l = strings.TrimSpace(l); l != "" {
			moved = append(moved, l)
		}
	}
	return
}

// tallyRuns: is tally.exe open on this PC (for this Windows user or another)?
func tallyRuns() bool {
	h, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return false
	}
	defer windows.CloseHandle(h)
	e := windows.ProcessEntry32{Size: uint32(unsafe.Sizeof(windows.ProcessEntry32{}))}
	for err = windows.Process32First(h, &e); err == nil; err = windows.Process32Next(h, &e) {
		if strings.EqualFold(windows.UTF16ToString(e.ExeFile[:]), "tally.exe") {
			return true
		}
	}
	return false
}

// store: this Desk came from the Microsoft Store. The Store installs, updates and removes it.
var store = sync.OnceValue(func() bool {
	var n uint32
	r, _, _ := windows.NewLazySystemDLL("kernel32.dll").NewProc("GetCurrentPackageFullName").Call(uintptr(unsafe.Pointer(&n)), 0)
	return r == 122 // a name is there; without a package Windows answers 15700
})

// installed: put on this PC by Desk.msi or by the Store
func installed() bool {
	if store() {
		return true
	}
	k, err := registry.OpenKey(registry.CURRENT_USER, `Software\Desk`, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	_, _, err = k.GetStringValue("msi")
	me, e := os.Executable()
	return err == nil && e == nil && strings.EqualFold(me, home0())
}

// runInstaller: Windows puts the new Desk.msi over this one, closes this one and starts the new one.
func runInstaller(b []byte) error {
	f := filepath.Join(os.TempDir(), "Desk.msi")
	if err := os.WriteFile(f, b, 0o644); err != nil {
		return err
	}
	return exec.Command("msiexec.exe", "/i", f, "/passive", "DESKUPDATE=1").Start()
}

// swapExe puts a new Desk.exe in the place of the running one and starts it; the running one closes.
func swapExe(b []byte) error {
	me, err := os.Executable()
	if err != nil {
		return err
	}
	if err = os.WriteFile(me+".new", b, 0o755); err != nil {
		return err
	}
	os.Remove(me + ".old")
	if err = os.Rename(me, me+".old"); err != nil { // Windows lets a running program be renamed, not overwritten
		return err
	}
	if err = os.Rename(me+".new", me); err != nil {
		os.Rename(me+".old", me)
		return err
	}
	if to := home0(); !strings.EqualFold(me, to) && kept() {
		os.Remove(to + ".old")
		os.Rename(to, to+".old")
		copyFile(me, to)
	}
	return exec.Command(me, "--background").Start()
}

func home0() string { return filepath.Join(dataDir(), "Desk.exe") }

func iconFile() string { return filepath.Join(folder(windows.FOLDERID_Desktop), "Desk.lnk") }

// kept: Desk has its own copy on this PC and an icon on the Desktop
func kept() bool {
	if installed() {
		return true
	}
	_, a := os.Stat(iconFile())
	_, b := os.Stat(home0())
	return a == nil && b == nil
}

func regText(path, name string) string {
	k, err := registry.OpenKey(registry.CURRENT_USER, path, registry.QUERY_VALUE)
	if err != nil {
		return ""
	}
	defer k.Close()
	v, _, _ := k.GetStringValue(name)
	return v
}

// atStart: starts with Windows. Off unless the user turns it on.
func atStart() bool { return regText(runKey, "Desk") != "" }

func setStart(on bool) error {
	if store() {
		return nil
	}
	k, _, err := registry.CreateKey(registry.CURRENT_USER, runKey, registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	m, _, err := registry.CreateKey(registry.CURRENT_USER, `Software\Desk`, registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer m.Close()
	if !on {
		k.DeleteValue("Desk")
		m.DeleteValue("start")
		return nil
	}
	if !kept() {
		if err = keep(true); err != nil {
			return err
		}
	}
	if err = k.SetStringValue("Desk", `"`+home0()+`" --background`); err != nil {
		return err
	}
	return m.SetStringValue("start", "on")
}

// oldStart: Desk 1.1.0 turned "starts with Windows" on by itself. It is turned off once; only the user's own choice stays.
func oldStart() {
	if atStart() && regText(`Software\Desk`, "start") == "" {
		setStart(false)
	}
}

// disks inside this PC; network and removable drives are left out
func disks() (l []string) {
	m, _ := windows.GetLogicalDrives()
	for i := 0; i < 26; i++ {
		if m&(1<<i) == 0 {
			continue
		}
		d := string(rune('A'+i)) + `:\`
		p, _ := windows.UTF16PtrFromString(d)
		if windows.GetDriveType(p) == windows.DRIVE_FIXED {
			l = append(l, d)
		}
	}
	return
}

func recycle(l []string) {
	c := exec.Command("powershell.exe", "-NoProfile", "-Command", "Add-Type -AssemblyName Microsoft.VisualBasic; $env:DESK_FILES -split \"`n\" | ForEach-Object { try { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($_, 'OnlyErrorDialogs', 'SendToRecycleBin') } catch {} }")
	c.Env = append(os.Environ(), "DESK_FILES="+strings.Join(l, "\n"))
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	c.Run()
}

func folder(id *windows.KNOWNFOLDERID) string {
	p, _ := windows.KnownFolderPath(id, 0)
	return p
}

// keep: for this Windows user only. Copies Desk.exe to its own folder and puts an icon on the Desktop.
func keep(on bool) error {
	icon := iconFile()
	if !on {
		os.Remove(icon)
		return setStart(false)
	}
	me, err := os.Executable()
	if err != nil {
		return err
	}
	to := home0()
	if !strings.EqualFold(me, to) {
		if err = copyFile(me, to); err != nil {
			return err
		}
	}
	c := exec.Command("powershell.exe", "-NoProfile", "-Command", "$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:DESK_LNK); $s.TargetPath=$env:DESK_EXE; $s.WorkingDirectory=Split-Path $env:DESK_EXE; $s.Description='Desk'; $s.Save()")
	c.Env = append(os.Environ(), "DESK_LNK="+icon, "DESK_EXE="+to)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if err = c.Run(); err != nil {
		return err
	}
	putAway = oldDesks("tidy")
	return nil
}

func copyFile(a, b string) error {
	r, err := os.Open(a)
	if err != nil {
		return err
	}
	defer r.Close()
	w, err := os.Create(b + ".new")
	if err != nil {
		return err
	}
	if _, err = io.Copy(w, r); err == nil {
		err = w.Close()
	} else {
		w.Close()
	}
	if err != nil {
		return err
	}
	return os.Rename(b+".new", b)
}

func runTray() {
	go func() { <-quit; systray.Quit() }()
	systray.Run(func() {
		b, _ := files.ReadFile("web/desk.ico")
		systray.SetIcon(b)
		systray.SetTooltip("Desk: running")
		systray.SetOnTapped(func() { openWindow(own() + "/") })
		o := systray.AddMenuItem("Open Desk", "")
		systray.AddSeparator()
		q := systray.AddMenuItem("Close Desk", "")
		go func() {
			for {
				select {
				case <-o.ClickedCh:
					openWindow(own() + "/")
				case <-q.ClickedCh:
					stop()
				}
			}
		}()
	}, stop)
}
