package main

import (
	"archive/zip"
	"context"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Old .bat files of these tools, found on the whole PC. Known by name AND by what is written in them; no other file is looked into.
type oldFile struct {
	Path string `json:"path"`
	Keep string `json:"keep"` // why it may still be needed; empty: Desk does its work now
}

type oldKind struct{ must, keep string }

var oldKinds = map[string]oldKind{
	"office desk auto":        {"Office Desk", ""},
	"tally desk auto":         {"Desk", ""},
	"fin desk auto":           {"FinDesk", ""},
	"itc desk":                {"ITC Desk launcher", ""},
	"remove office desk":      {"Office Desk", ""},
	"remove fin desk auto":    {"Desk", ""},
	"desk cleanup":            {"Desk cleanup", ""},
	"itc desk data fetch":     {"ITC Desk data fetch", ""},
	"itc desk study":          {"ITC Desk study", ""},
	"office desk client scan": {"Office Desk - Client Scan", ""},
	"office desk tally check": {"Office Desk - Tally Check", ""},
	"itc assistant":           {"ITC Desk assistant", "Needed only for the assistant in ITC Desk"},
	"gstr 9 desk auto":        {"GSTR-9 Desk Auto", "Still needed to fetch from the GST portal in GSTR-9 Desk"},
	"run hsn feeder":          {"double-click this file", "Needed only for the HSN Feeder"},
}

var (
	copyNo  = regexp.MustCompile(` ?\(\d+\)$`)
	wordGap = regexp.MustCompile(`[\s._-]+`)
	skipDir = map[string]bool{"windows": true, "program files": true, "program files (x86)": true, "programdata": true, "$recycle.bin": true, "system volume information": true, "node_modules": true, "windows.old": true, "recovery": true, "packages": true, "winsxs": true}
	foundMu sync.Mutex
	found   = map[string]bool{} // only what Desk itself listed may be put away
)

func plainName(p string) string {
	n := strings.TrimSuffix(filepath.Base(p), filepath.Ext(p))
	return strings.ToLower(strings.TrimSpace(wordGap.ReplaceAllString(copyNo.ReplaceAllString(n, ""), " ")))
}

// oldOne: is this file one of the old launchers (or the zip one came in)?
func oldOne(p string) (o oldFile, ok bool) {
	k, known := oldKinds[plainName(p)]
	if !known {
		return
	}
	switch strings.ToLower(filepath.Ext(p)) {
	case ".bat":
		if i, err := os.Lstat(p); err != nil || !i.Mode().IsRegular() || i.Size() > 3<<20 {
			return
		}
		b, err := os.ReadFile(p)
		if err != nil || !strings.Contains(string(b), k.must) {
			return
		}
	case ".zip":
		if k.keep != "" {
			return
		}
		z, err := zip.OpenReader(p)
		if err != nil {
			return
		}
		defer z.Close()
		in := false
		for _, f := range z.File {
			in = in || strings.EqualFold(filepath.Ext(f.Name), ".bat") && oldKinds[plainName(f.Name)].must != ""
		}
		if !in {
			return
		}
	default:
		return
	}
	for d, i := filepath.Dir(p), 0; i < 5; d, i = filepath.Dir(d), i+1 {
		if _, err := os.Stat(filepath.Join(d, ".git")); err == nil {
			k.keep = "Part of a copy of the source code (GitHub folder)"
			break
		}
	}
	return oldFile{p, k.keep}, true
}

// findOld walks the disks inside this PC, never network drives. whole is false when the time ran out.
func findOld(ctx context.Context, roots []string) (l []oldFile, whole bool) {
	n := 0
	for _, r := range roots {
		filepath.WalkDir(r, func(p string, e fs.DirEntry, err error) error {
			if ctx.Err() != nil {
				return fs.SkipAll
			}
			if err != nil {
				if e != nil && e.IsDir() {
					return fs.SkipDir
				}
				return nil
			}
			if e.IsDir() {
				if p != r && skipDir[strings.ToLower(e.Name())] {
					return fs.SkipDir
				}
				if n++; n%40 == 0 { // leave the disk to others in between
					time.Sleep(2 * time.Millisecond)
				}
				return nil
			}
			if x := strings.ToLower(filepath.Ext(p)); x == ".bat" || x == ".zip" {
				if o, ok := oldOne(p); ok {
					l = append(l, o)
				}
			}
			return nil
		})
	}
	foundMu.Lock()
	found = map[string]bool{}
	for _, o := range l {
		found[o.Path] = true
	}
	foundMu.Unlock()
	return l, ctx.Err() == nil
}

// removeOld puts the chosen ones into the Recycle Bin. Each is checked again first.
func removeOld(paths []string) (gone, left []string) {
	var ok []string
	foundMu.Lock()
	for _, p := range paths {
		if _, yes := oldOne(p); yes && found[p] {
			ok = append(ok, p)
		}
	}
	foundMu.Unlock()
	if len(ok) == 0 {
		return
	}
	oldDesks("tidy") // closes them first, with their start entries
	var still []string
	for _, p := range ok {
		if _, err := os.Stat(p); err == nil {
			still = append(still, p)
		}
	}
	for len(still) > 0 {
		k := min(40, len(still))
		recycle(still[:k])
		still = still[k:]
	}
	for _, p := range ok {
		if _, err := os.Stat(p); err == nil {
			left = append(left, p)
		} else {
			gone = append(gone, p)
		}
	}
	return
}
