package main

import (
	"encoding/binary"
	"strings"
)

// Chrome and Edge give the taskbar only the 16-pixel icon of the page, stretched. Desk puts its own icon on its windows, in the
// size Windows shows. Only windows of Chrome or Edge that carry the name of a desk and no browser name are touched.
const sharpBig, sharpSmall = 48, 16 // at 100 %; the taskbar halves 48 to 24, and the icons are drawn for that

// deskOfTitle: which icon a window with this title gets, or ""
func deskOfTitle(t string) string {
	if strings.Contains(t, "Google Chrome") || strings.Contains(t, "Edge") {
		return ""
	}
	t = strings.TrimPrefix(t, "Example data: ")
	if t == "Desk" {
		return "desk"
	}
	for n, f := range map[string]string{"Office Desk": "office-desk", "ITC Desk": "itc-desk", "GSTR-9 Desk": "gstr-9-desk", "Fin Desk": "fin-desk"} {
		if t == n || strings.HasPrefix(t, n+" ") {
			return f
		}
	}
	return ""
}

// iconImage: the picture of an .ico file that is as large as asked, or the next larger one
func iconImage(b []byte, want int) (img []byte, size int) {
	if len(b) < 6 {
		return nil, 0
	}
	for i := 0; i < int(binary.LittleEndian.Uint16(b[4:])); i++ {
		e := b[6+16*i:]
		s := int(e[0])
		if s == 0 {
			s = 256
		}
		if better := img == nil || (size < want && s > size) || (s >= want && s < size); better {
			n, o := binary.LittleEndian.Uint32(e[8:]), binary.LittleEndian.Uint32(e[12:])
			img, size = b[o:o+n], s
		}
	}
	return
}
