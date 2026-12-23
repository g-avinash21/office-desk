package main

import (
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"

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
	}
	return ""
}

func openWindow(u string) {
	if b := browser(); b != "" {
		if exec.Command(b, "--app="+u, "--start-maximized").Start() == nil {
			return
		}
	}
	v, _ := windows.UTF16PtrFromString("open")
	p, _ := windows.UTF16PtrFromString(u)
	windows.ShellExecute(0, v, p, nil, nil, windows.SW_SHOWNORMAL)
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

// installed: put on this PC by Desk.msi
func installed() bool {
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

func kept() bool {
	k, err := registry.OpenKey(registry.CURRENT_USER, runKey, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	_, _, err = k.GetStringValue("Desk")
	return err == nil
}

func folder(id *windows.KNOWNFOLDERID) string {
	p, _ := windows.KnownFolderPath(id, 0)
	return p
}

// keep: for this Windows user only. Copies Desk.exe to its own folder, puts an icon on the Desktop and starts it with Windows.
func keep(on bool) error {
	icon := filepath.Join(folder(windows.FOLDERID_Desktop), "Desk.lnk")
	k, _, err := registry.CreateKey(registry.CURRENT_USER, runKey, registry.SET_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	if !on {
		k.DeleteValue("Desk")
		os.Remove(icon)
		return nil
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
	if err = k.SetStringValue("Desk", `"`+to+`" --background`); err != nil {
		return err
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
