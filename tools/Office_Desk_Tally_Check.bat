@echo off
title Office Desk - Tally Check
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f='%~f0'; iex ((Get-Content -LiteralPath $f -Raw) -split '#PS#',3)[2]"
echo.
pause
exit /b
#PS#
# Office Desk - Tally Check (read-only). Sends TallyPrime the same requests the Abstract sends and shows what comes back.
# Nothing is changed in Tally. GSTINs and PANs are masked in the saved report.
$ErrorActionPreference = 'Stop'
function Ask($q, $def) { $a = Read-Host "$q [$def]"; if ([string]::IsNullOrWhiteSpace($a)) { $def } else { $a.Trim() } }
function Esc($s) { [System.Security.SecurityElement]::Escape($s) }
$script:log = New-Object System.Text.StringBuilder
function Say($t, $c = 'Gray') { Write-Host $t -ForegroundColor $c; [void]$script:log.AppendLine($t) }
function Mask($t) { $t -replace '\b(\d{2})[A-Z]{5}\d{4}[A-Z]([0-9A-Z])Z([0-9A-Z])\b', '$1XXXXX0000X$2Z$3' -replace '\b[A-Z]{5}\d{4}[A-Z]\b', 'XXXXX0000X' }
function Tally($xml) {
  $wc = New-Object System.Net.WebClient; $wc.Headers.Add('Content-Type', 'text/xml')
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $b = $wc.UploadData("http://localhost:$script:port", 'POST', [Text.Encoding]::UTF8.GetBytes($xml)); $sw.Stop()
  $txt = if ($b.Length -ge 2 -and $b[0] -eq 0xFF -and $b[1] -eq 0xFE) { [Text.Encoding]::Unicode.GetString($b) } else { [Text.Encoding]::UTF8.GetString($b) }
  $script:ms = $sw.ElapsedMilliseconds
  ($txt -replace '&#([0-8]|1[0-9]|2[0-9]|3[01]);', '')
}
function Co($xml) { if ($script:co) { $xml -replace '<STATICVARIABLES>', ('<STATICVARIABLES><SVCURRENTCOMPANY>' + (Esc $script:co) + '</SVCURRENTCOMPANY>') } else { $xml } }
function Num($s) { $v = 0.0; if ([double]::TryParse(($s -replace ',', ''), [ref]$v)) { $v } else { 0.0 } }

Write-Host ''
Write-Host '  OFFICE DESK - TALLY CHECK  (read-only, nothing is changed in Tally)' -ForegroundColor Cyan
Write-Host ''
$cosXml = '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>TDCos</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="TDCos" ISMODIFY="No"><TYPE>Company</TYPE><FETCH>Name</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>'
$r = $null
foreach ($p in '9000', '9001', '9002', '9003') { $script:port = $p; Write-Host "  Looking for TallyPrime on port $p ..."; try { $r = Tally $cosXml; break } catch { } }
if (-not $r) { Say 'TallyPrime is not answering. Open TallyPrime with the company, then F1 Help > Settings > Connectivity: TallyPrime acts as Both, port 9000. Run this again.' 'Red'; return }
$cos = @([regex]::Matches($r, '<COMPANY NAME="([^"]+)"') | ForEach-Object { [System.Net.WebUtility]::HtmlDecode($_.Groups[1].Value) })
if (-not $cos.Count) { Say 'TallyPrime answered but no company is open. Open the company in Tally and run this again.' 'Red'; return }
if ($cos.Count -eq 1) { $script:co = $cos[0] } else {
  Write-Host ''; for ($i = 0; $i -lt $cos.Count; $i++) { Write-Host ("  {0}. {1}" -f ($i + 1), $cos[$i]) }
  $n = [int](Ask 'Type the number of the company and press Enter' '1'); $script:co = $cos[[Math]::Max(0, [Math]::Min($cos.Count - 1, $n - 1))] }
# year from the company name ("... 2025-26"), else last financial year; month April
$ym = [regex]::Match($script:co, '(20\d\d)\s*-\s*\d\d')
$fy = if ($ym.Success) { [int]$ym.Groups[1].Value } else { $d = Get-Date; if ($d.Month -ge 4) { $d.Year - 1 } else { $d.Year - 2 } }
$mm = 4
$y = if ($mm -ge 4) { $fy } else { $fy + 1 }
$from = '{0}{1:D2}01' -f $y, $mm; $to = '{0}{1:D2}{2:D2}' -f $y, $mm, [DateTime]::DaysInMonth($y, $mm)
Say ''; Say "Company: $script:co   Period: $from to $to   Port: $script:port" 'Cyan'

# 1. Profit & Loss (what the Abstract reads for the books)
Say ''; Say '1. PROFIT & LOSS - sales / purchase ledgers and the rate in their names' 'Yellow'
try {
  $pl = Tally (Co "<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>Profit and Loss</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>`$`$SysName:XML</SVEXPORTFORMAT><SVFROMDATE>$from</SVFROMDATE><SVTODATE>$to</SVTODATE><EXPLODEFLAG>Yes</EXPLODEFLAG></STATICVARIABLES></DESC></BODY></ENVELOPE>")
  Say ("   Tally answered in {0} ms, {1} characters" -f $script:ms, $pl.Length)
  $grp = ''; $ce = 0.0; $ice = 0.0; $nl = 0
  foreach ($m in [regex]::Matches($pl, '<DSPACCNAME>\s*<DSPDISPNAME>([^<]*)</DSPDISPNAME>|<BSNAME>\s*<DSPDISPNAME>([^<]*)</DSPDISPNAME>\s*</BSNAME>\s*<BSAMT>\s*<BSSUBAMT>([^<]*)</BSSUBAMT>\s*<BSMAINAMT>([^<]*)</BSMAINAMT>|<BSNAME>\s*<DSPDISPNAME>([^<]*)</DSPDISPNAME>\s*</BSNAME>\s*<BSAMT>\s*<BSSUBAMT>([^<]*)</BSSUBAMT>')) {
    if ($m.Groups[1].Success) { $grp = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value); continue }
    $nm = [System.Net.WebUtility]::HtmlDecode(($m.Groups[2].Value + $m.Groups[5].Value)); $v = Num ($m.Groups[3].Value + $m.Groups[6].Value); if (-not $v) { $v = Num $m.Groups[4].Value }
    if ($grp -notmatch 'sales|purchase') { continue }; $nl++
    $c = [regex]::Match($nm, 'cess\s*@?\s*(\d+(?:\.\d+)?)\s*%', 'IgnoreCase'); $note = ''
    if ($c.Success) { $amt = [math]::Abs($v) * [double]$c.Groups[1].Value / 100; if ($grp -match 'sales') { $ce += $amt } else { $ice += $amt }; $note = ("  <- cess {0}% = {1:N2}" -f $c.Groups[1].Value, $amt) }
    Say ("   [{0}] {1} = {2:N2}{3}" -f $grp, $nm, $v, $note) $(if ($c.Success) { 'Green' } else { 'Gray' })
  }
  if (-not $nl) { Say '   !! No sales / purchase ledger lines in the Profit & Loss answer - Office Desk cannot read the books this way.' 'Red'; Say ('   First 1500 characters of the answer: ' + (Mask $pl.Substring(0, [Math]::Min(1500, $pl.Length)))) }
  Say ("   Cess worked out from ledger names: output {0:N2}, input {1:N2}" -f $ce, $ice) 'Cyan'
} catch { Say ('   !! Profit & Loss failed: ' + $_.Exception.Message) 'Red' }

# 2. Tally's own GSTR-3B report (the names Office Desk tries)
Say ''; Say "2. TALLY'S GSTR-3B REPORT - which report name answers" 'Yellow'
$ok = $false
foreach ($id in 'GSTR3B Returns', 'GSTR-3B', 'GSTR3B', 'GSTR 3B', 'GSTR3B Report', 'GSTR-3B Report', 'GSTR3BReport', 'GST GSTR3B', 'GSTR3B Return', 'VAT Form GSTR3B', 'GST R3B') {
  try { $t = Tally (Co "<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>$id</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>`$`$SysName:XML</SVEXPORTFORMAT><SVFROMDATE>$from</SVFROMDATE><SVTODATE>$to</SVTODATE><EXPLODEFLAG>Yes</EXPLODEFLAG></STATICVARIABLES></DESC></BODY></ENVELOPE>")
    $has = $t -match 'GSTRRETVIEWPARTICULARS'
    Say ("   '{0}': {1} ({2} ms, {3} chars)" -f $id, $(if ($has) { 'ANSWERS' } else { 'no GSTR-3B in the answer' }), $script:ms, $t.Length) $(if ($has) { 'Green' } else { 'Gray' })
    if ($has) { $ok = $true
      foreach ($k in '3.1a', 'A. Input Tax Credit Available') { $m = [regex]::Match($t, [regex]::Escape($k) + '[^<]*</GSTRRETVIEWPARTICULARS>[\s\S]*?<GSTRCESSAMOUNT>([^<]*)</GSTRCESSAMOUNT>'); Say ("      {0}: cess = {1}" -f $k, $(if ($m.Success -and $m.Groups[1].Value) { $m.Groups[1].Value } else { 'nil' })) 'Cyan' }
      break }
    elseif ($id -eq 'GSTR3B Returns') { Say ('      answer starts: ' + (Mask $t.Substring(0, [Math]::Min(400, $t.Length))) -replace '\s+', ' ') }
  } catch { Say ("   '{0}': error {1}" -f $id, $_.Exception.Message) 'DarkGray' }
}
if (-not $ok) { Say '   None of the names gives the GSTR-3B report - Office Desk falls back to the ledger names and cess ledgers.' 'Red' }

# 3. Cess ledgers
Say ''; Say '3. LEDGERS WITH CESS (by name or GST tax type)' 'Yellow'
try { $l = Tally (Co '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>TDL</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="TDL" ISMODIFY="No"><TYPE>Ledger</TYPE><FETCH>Name,Parent,GSTDutyHead</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>')
  $cl = @(); foreach ($m in [regex]::Matches($l, '<LEDGER NAME="([^"]+)"[\s\S]*?</LEDGER>')) { $nm = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value); $h = ([regex]::Match($m.Value, '<GSTDUTYHEAD>([^<]*)')).Groups[1].Value; $p = ([regex]::Match($m.Value, '<PARENT>([^<]*)')).Groups[1].Value
    if ($nm -match 'cess' -or $h -match 'cess') { $cl += $nm; Say ("   {0}   (group: {1}, GST type: {2})" -f $nm, [System.Net.WebUtility]::HtmlDecode($p), $(if ($h) { $h } else { '-' })) 'Green' } }
  if (-not $cl.Count) { Say '   No ledger named cess and none with GST type Cess.' }
  else {
    $tb = Tally (Co "<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>TDB</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>`$`$SysName:XML</SVEXPORTFORMAT><SVFROMDATE>$from</SVFROMDATE><SVTODATE>$to</SVTODATE></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME=`"TDB`" ISMODIFY=`"No`"><TYPE>Ledger</TYPE><FETCH>Name,TBalDebits,TBalCredits</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>")
    foreach ($m in [regex]::Matches($tb, '<LEDGER NAME="([^"]+)"[\s\S]*?</LEDGER>')) { $nm = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value); if ($cl -notcontains $nm) { continue }
      Say ("   {0}: debits {1}, credits {2} in the month" -f $nm, ([regex]::Match($m.Value, '<TBALDEBITS>([^<]*)')).Groups[1].Value, ([regex]::Match($m.Value, '<TBALCREDITS>([^<]*)')).Groups[1].Value) 'Cyan' } }
} catch { Say ('   !! Ledger list failed: ' + $_.Exception.Message) 'Red' }

$out = Join-Path ([Environment]::GetFolderPath('Desktop')) ('Office_Desk_Tally_Check_{0}.txt' -f (Get-Date -Format 'yyyyMMdd_HHmm'))
[IO.File]::WriteAllText($out, (Mask $script:log.ToString()), [Text.Encoding]::UTF8)
Say ''; Say "Saved: $out  (GSTIN / PAN masked) - send this file to fix the issue." 'Cyan'
