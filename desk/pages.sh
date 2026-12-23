#!/bin/sh
# The four pages that go into Desk.exe, as published. In GitHub Actions they come from the website; "local" uses the copies on this PC.
set -e
cd "$(dirname "$0")"; mkdir -p pages
S=https://g-avinash21.github.io
get() { curl -fsSL --retry 3 "$S/$1" -o pages/x.html; tail -c 4096 pages/x.html | grep -q '</html>'; grep -q 'Concept by Avinash G' pages/x.html; gzip -9 -c pages/x.html > "pages/$2.html.gz"; rm pages/x.html; }
get ITC-Desk/index.html itc-desk
get GSTR-9-Desk/index.html gstr-9-desk
get FinDesk/FinDesk.html fin-desk
gzip -9 -c ../Office_Desk.html > pages/office-desk.html.gz
ls -l pages
