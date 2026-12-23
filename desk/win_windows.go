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
	// Desk replaces the background "Office Desk Auto": two of them must not start together
	os.Remove(filepath.Join(folder(windows.FOLDERID_Startup), "Office Desk Auto.lnk"))
	c := exec.Command("powershell.exe", "-NoProfile", "-Command", "$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:DESK_LNK); $s.TargetPath=$env:DESK_EXE; $s.WorkingDirectory=Split-Path $env:DESK_EXE; $s.Description='Desk'; $s.Save()")
	c.Env = append(os.Environ(), "DESK_LNK="+icon, "DESK_EXE="+to)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	return c.Run()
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
