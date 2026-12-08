@echo off
title Office Desk - Client Scan
powershell -NoProfile -ExecutionPolicy Bypass -Command "$f='%~f0'; iex ((Get-Content -LiteralPath $f -Raw) -split '#PS#',3)[2]"
echo.
pause
exit /b
#PS#
# Office Desk - Client Scan (read-only). For one company and one financial year it reads, month by month, what the
# Abstract reads (Profit & Loss ledgers, Tally's own GSTR-3B report) and compares Office Desk's way of working out the
# books (tax from the rate in each ledger name) with Tally's own GSTR-3B. Every mismatch is listed so it can be fixed.
# Nothing is changed in Tally. Party names are not read; GSTINs and PANs are masked.
$ErrorActionPreference = 'Stop'
function Ask($q, $def) { $a = Read-Host "$q [$def]"; if ([string]::IsNullOrWhiteSpace($a)) { $def } else { $a.Trim() } }
function Esc($s) { [System.Security.SecurityElement]::Escape($s) }
function Dec($s) { [System.Net.WebUtility]::HtmlDecode($s) }
$script:log = New-Object System.Text.StringBuilder
function Say($t, $c = 'Gray') { Write-Host $t -ForegroundColor $c; [void]$script:log.AppendLine($t) }
function Mask($t) { $t -replace '\b(\d{2})[A-Z]{5}\d{4}[A-Z]([0-9A-Z])Z([0-9A-Z])\b', '$1XXXXX0000X$2Z$3' -replace '\b[A-Z]{5}\d{4}[A-Z]\b', 'XXXXX0000X' }
function Tally($xml) {
  $wc = New-Object System.Net.WebClient; $wc.Headers.Add('Content-Type', 'text/xml'); $sw = [Diagnostics.Stopwatch]::StartNew()
  $b = $wc.UploadData("http://localhost:$script:port", 'POST', [Text.Encoding]::UTF8.GetBytes($xml)); $sw.Stop(); $script:ms = $sw.ElapsedMilliseconds
  $txt = if ($b.Length -ge 2 -and $b[0] -eq 0xFF -and $b[1] -eq 0xFE) { [Text.Encoding]::Unicode.GetString($b) } else { [Text.Encoding]::UTF8.GetString($b) }
  ($txt -replace '&#([0-8]|1[0-9]|2[0-9]|3[01]);', '')
}
function Co($xml) { $xml -replace '<STATICVARIABLES>', ('<STATICVARIABLES><SVCURRENTCOMPANY>' + (Esc $script:co) + '</SVCURRENTCOMPANY>') }
function Num($s) { $v = 0.0; if ([double]::TryParse((($s -replace ',', '') -replace '\s', ''), [ref]$v)) { $v } else { 0.0 } }
function R2($v) { [Math]::Round([double]$v, 2) }
$RATES = @(0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40)
function RateOf($n) { $m = [regex]::Match(($n -replace '(?i)cess\s*@?\s*\d+(?:\.\d+)?\s*%', ' '), '(\d+(?:\.\d+)?)\s*%'); if ($m.Success -and $RATES -contains [double]$m.Groups[1].Value) { [double]$m.Groups[1].Value } else { $null } }
function CessOf($n) { $m = [regex]::Match($n, '(?i)cess\s*@?\s*(\d+(?:\.\d+)?)\s*%'); if ($m.Success) { [double]$m.Groups[1].Value } else { 0 } }
function IsEx($n) { $n -match '(?i)exempt|nil|non[\s-]?gst|without gst' }
function IsInter($n) { $n -match '(?i)\bigst\b|inter\s*-?state' }
# Profit & Loss: group headings and ledger lines (ledger name may sit inside DSPACCNAME)
function ParsePL($t) { $g = ''; $out = @()
  foreach ($m in [regex]::Matches($t, '<BSNAME>\s*(?:<DSPACCNAME>\s*)?<DSPDISPNAME>([^<]*)</DSPDISPNAME>\s*(?:</DSPACCNAME>\s*)?</BSNAME>\s*<BSAMT>\s*<BSSUBAMT>([^<]*)</BSSUBAMT>\s*(?:<BSMAINAMT>([^<]*)</BSMAINAMT>)?|<DSPACCNAME>\s*<DSPDISPNAME>([^<]*)</DSPDISPNAME>')) {
    if ($m.Groups[4].Success) { $g = Dec $m.Groups[4].Value; continue }
    $v = Num $m.Groups[2].Value; if (-not $v) { $v = Num $m.Groups[3].Value }
    $out += [pscustomobject]@{ grp = $g; name = (Dec $m.Groups[1].Value); v = $v } }
  ,$out }
# Tally's GSTR-3B report: section -> {tx, ig, cg, sg, ce}
function Parse3B($t) { $R = @{}; $cur = $null
  foreach ($m in [regex]::Matches($t, '<(GSTRRETVIEWPARTICULARS|GSTRTAXABLEAMOUNT|GSTRIGSTAMOUNT|GSTRCGSTAMOUNT|GSTRSGSTAMOUNT|GSTRCESSAMOUNT)>([^<]*)<')) {
    $tag = $m.Groups[1].Value; $val = $m.Groups[2].Value
    if ($tag -eq 'GSTRRETVIEWPARTICULARS') { $k = ([regex]::Match($val, '^(\d\.\d[a-e]?)\.?\s')).Groups[1].Value
      if ($val -match '^A\. Input Tax Credit Available') { $k = '4A' } elseif ($val -match '^C\. Net Input Tax Credit') { $k = '4C' }
      if ($k) { $cur = @{ tx = 0.0; ig = 0.0; cg = 0.0; sg = 0.0; ce = 0.0 }; $R[$k] = $cur } else { $cur = $null } }
    elseif ($cur) { $f = @{ GSTRTAXABLEAMOUNT = 'tx'; GSTRIGSTAMOUNT = 'ig'; GSTRCGSTAMOUNT = 'cg'; GSTRSGSTAMOUNT = 'sg'; GSTRCESSAMOUNT = 'ce' }[$tag]; $cur[$f] = [Math]::Abs((Num $val)) } }
  $R }

Write-Host ''; Write-Host '  OFFICE DESK - CLIENT SCAN  (read-only, nothing is changed in Tally)' -ForegroundColor Cyan; Write-Host ''
$cosXml = '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>TDCos</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="TDCos" ISMODIFY="No"><TYPE>Company</TYPE><FETCH>Name</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>'
$r = $null; foreach ($p in '9000', '9001', '9002', '9003') { $script:port = $p; Write-Host "  Looking for TallyPrime on port $p ..."; try { $r = Tally $cosXml; break } catch { } }
if (-not $r) { Say 'TallyPrime is not answering. Open TallyPrime with the company (F1 Help > Settings > Connectivity: Both, port 9000) and run this again.' 'Red'; return }
$cos = @([regex]::Matches($r, '<COMPANY NAME="([^"]+)"') | ForEach-Object { Dec $_.Groups[1].Value })
if (-not $cos.Count) { Say 'TallyPrime answered but no company is open.' 'Red'; return }
if ($cos.Count -eq 1) { $script:co = $cos[0] } else { Write-Host ''; for ($i = 0; $i -lt $cos.Count; $i++) { Write-Host ("  {0}. {1}" -f ($i + 1), $cos[$i]) }
  $n = [int](Ask 'Type the number of the company and press Enter' '1'); $script:co = $cos[[Math]::Max(0, [Math]::Min($cos.Count - 1, $n - 1))] }
$ym = [regex]::Match($script:co, '(20\d\d)\s*-\s*\d\d'); $fy = if ($ym.Success) { [int]$ym.Groups[1].Value } else { $d = Get-Date; if ($d.Month -ge 4) { $d.Year - 1 } else { $d.Year - 2 } }
$MON = 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'
Say ''; Say ("Company: {0}   FY {1}-{2:D2}   Port {3}   Scanned {4}" -f $script:co, $fy, (($fy + 1) % 100), $script:port, (Get-Date -Format 'dd-MM-yyyy HH:mm')) 'Cyan'

$issues = New-Object System.Collections.ArrayList
function Issue($t) { [void]$issues.Add($t) }
$ledYear = @{}; $t3ok = 0; $rows = @(); $plFail = 0
$today = Get-Date
for ($k = 0; $k -lt 12; $k++) {
  $mm = (($k + 3) % 12) + 1; $y = if ($mm -ge 4) { $fy } else { $fy + 1 }; $s = Get-Date -Year $y -Month $mm -Day 1; if ($s -gt $today) { break }
  $from = $s.ToString('yyyyMMdd'); $to = $s.AddMonths(1).AddDays(-1).ToString('yyyyMMdd')
  Write-Host ("  Reading {0} {1} ..." -f $MON[$k], $y)
  $o = [ordered]@{ m = $MON[$k]; sales = 0.0; ex = 0.0; noRate = 0.0; cg = 0.0; ig = 0.0; ce = 0.0; itc = 0.0; ice = 0.0; t3 = $null; plMs = 0; t3Ms = 0 }
  try { $pl = ParsePL (Tally (Co "<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>Profit and Loss</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>`$`$SysName:XML</SVEXPORTFORMAT><SVFROMDATE>$from</SVFROMDATE><SVTODATE>$to</SVTODATE><EXPLODEFLAG>Yes</EXPLODEFLAG></STATICVARIABLES></DESC></BODY></ENVELOPE>")); $o.plMs = $script:ms
    if (-not $pl.Count) { $plFail++ }
    foreach ($l in $pl) { $isS = $l.grp -match '(?i)sales'; $isP = $l.grp -match '(?i)purchase'; if (-not ($isS -or $isP)) { continue }
      $v = if ($isS) { $l.v } else { - $l.v }; $key = ($(if ($isS) { 'S' } else { 'P' }) + '|' + $l.name); if (-not $ledYear.ContainsKey($key)) { $ledYear[$key] = 0.0 }; $ledYear[$key] += $v
      $rt = RateOf $l.name; $cr = CessOf $l.name
      if ($isS) { $o.sales += $v; if ((IsEx $l.name) -or $rt -eq 0) { $o.ex += $v } elseif ($null -eq $rt) { $o.noRate += $v } else { $tax = $v * $rt / 100; if (IsInter $l.name) { $o.ig += $tax } else { $o.cg += $tax / 2 } } ; $o.ce += $v * $cr / 100 }
      else { if (-not (IsEx $l.name) -and $rt) { $o.itc += $v * $rt / 100 }; $o.ice += $v * $cr / 100 } }
  } catch { Issue ("{0}: Profit & Loss request failed - {1}" -f $MON[$k], $_.Exception.Message) }
  try { $t = Tally (Co "<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>GSTR3B Returns</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>`$`$SysName:XML</SVEXPORTFORMAT><SVFROMDATE>$from</SVFROMDATE><SVTODATE>$to</SVTODATE><EXPLODEFLAG>Yes</EXPLODEFLAG></STATICVARIABLES></DESC></BODY></ENVELOPE>"); $o.t3Ms = $script:ms
    if ($t -match 'GSTRRETVIEWPARTICULARS') { $o.t3 = Parse3B $t; $t3ok++ } } catch { }
  $rows += [pscustomobject]$o; Start-Sleep -Milliseconds 300
}

# --- month table: Office Desk (from ledger names) vs Tally's own GSTR-3B report ---
Say ''; Say 'MONTH BY MONTH - Office Desk (tax from ledger names)  vs  Tally GSTR-3B report' 'Yellow'
Say ('{0,-4} {1,14} {2,13} {3,12} {4,12} {5,9} {6,9} {7,12} {8,12} {9,9} {10,9}' -f 'Mon', 'Sales (P&L)', 'No-rate sales', 'OD CGST', 'T3B CGST', 'OD cess', 'T3B cess', 'OD ITC', 'T3B ITC', 'OD i-cess', 'T3B i-cess')
foreach ($o in $rows) { $a = if ($o.t3) { $o.t3['3.1a'] } else { $null }; $i4 = if ($o.t3) { $o.t3['4A'] } else { $null }
  $tc = if ($a) { $a.cg } else { $null }; $tce = if ($a) { $a.ce } else { $null }; $ti = if ($i4) { $i4.ig + $i4.cg + $i4.sg } else { $null }; $tice = if ($i4) { $i4.ce } else { $null }
  $rc = if ($o.t3 -and $o.t3['3.1d']) { $o.t3['3.1d'].ig + $o.t3['3.1d'].cg + $o.t3['3.1d'].sg } else { 0 }
  $odItc = $o.itc + $rc
  Say ('{0,-4} {1,14:N2} {2,13:N2} {3,12:N2} {4,12} {5,9:N2} {6,9} {7,12:N2} {8,12} {9,9:N2} {10,9}' -f $o.m, $o.sales, $o.noRate, $o.cg, $(if ($null -ne $tc) { '{0:N2}' -f $tc } else { '-' }), $o.ce, $(if ($null -ne $tce) { '{0:N2}' -f $tce } else { '-' }), $odItc, $(if ($null -ne $ti) { '{0:N2}' -f $ti } else { '-' }), $o.ice, $(if ($null -ne $tice) { '{0:N2}' -f $tice } else { '-' }))
  if ($o.sales -and $o.noRate / [Math]::Max(1, $o.sales) -gt 0.2) { Issue ("{0}: {1:N2} of sales ({2:P0}) is in sales ledgers with no GST rate in the name - Office Desk reads the bills for this client." -f $o.m, $o.noRate, ($o.noRate / $o.sales)) }
  if ($null -ne $tc -and [Math]::Abs($o.cg - $tc) -gt [Math]::Max(10, $tc * 0.002)) { Issue ("{0}: CGST from ledger names {1:N2} vs Tally GSTR-3B {2:N2} (diff {3:N2})" -f $o.m, $o.cg, $tc, ($o.cg - $tc)) }
  if ($null -ne $tce -and $tce -gt 0 -and [Math]::Abs($o.ce - $tce) -gt 1) { Issue ("{0}: output cess from ledger names {1:N2} vs Tally GSTR-3B {2:N2}" -f $o.m, $o.ce, $tce) }
  if ($null -ne $tice -and $tice -gt 0 -and [Math]::Abs($o.ice - $tice) -gt 1) { Issue ("{0}: input cess from ledger names {1:N2} vs Tally GSTR-3B {2:N2}" -f $o.m, $o.ice, $tice) }
  if ($null -ne $ti -and [Math]::Abs($odItc - $ti) -gt [Math]::Max(10, $ti * 0.002)) { Issue ("{0}: ITC from purchase ledger names (+RCM) {1:N2} vs Tally GSTR-3B 4A {2:N2} (diff {3:N2})" -f $o.m, $odItc, $ti, ($odItc - $ti)) }
}
if ($plFail) { Issue ("Profit & Loss gave no ledger lines in {0} month(s) - Office Desk falls back to reading vouchers." -f $plFail) }
Say ("Tally's GSTR-3B report answered for {0} of {1} months. Reply times: P&L up to {2} ms, GSTR-3B up to {3} ms." -f $t3ok, $rows.Count, (($rows | Measure-Object plMs -Maximum).Maximum), (($rows | Measure-Object t3Ms -Maximum).Maximum))
$sigs = @($rows | Where-Object { $_.t3 } | ForEach-Object { ($_.t3.GetEnumerator() | Sort-Object Name | ForEach-Object { '{0}:{1}:{2}:{3}:{4}:{5}' -f $_.Name, $_.Value.tx, $_.Value.ig, $_.Value.cg, $_.Value.sg, $_.Value.ce }) -join '|' })
if ($sigs.Count -ge 2 -and (@($sigs | Select-Object -Unique)).Count -eq 1) { Issue "Tally's GSTR-3B report gives the SAME figures for every month (it does not follow the month asked) - Office Desk must not use it; RCM is read from the RCM tax ledgers instead." }
if ($t3ok -eq 0) { Issue 'Tally GSTR-3B report did not answer in any month - Office Desk uses ledger names only (RCM from RCM-named expense ledgers).' }

# --- ledgers as Office Desk reads them ---
Say ''; Say 'SALES / PURCHASE LEDGERS FOR THE YEAR - how Office Desk reads each name' 'Yellow'
foreach ($e in ($ledYear.GetEnumerator() | Sort-Object Name)) { $sd, $nm = $e.Name -split '\|', 2; $rt = RateOf $nm; $cr = CessOf $nm
  $how = if (IsEx $nm) { 'exempt / nil' } elseif ($null -ne $rt) { "$rt%" + $(if (IsInter $nm) { ' IGST' } else { '' }) + $(if ($cr) { " + cess $cr%" } else { '' }) } else { 'NO RATE in name' }
  Say ('  {0}  {1,-48} {2,16:N2}  -> {3}' -f $(if ($sd -eq 'S') { 'Sale' } else { 'Purc' }), $nm, $e.Value, $how) $(if ($how -eq 'NO RATE in name' -and [Math]::Abs($e.Value) -gt 0) { 'DarkYellow' } else { 'Gray' }) }

# --- duty ledgers and voucher types ---
Say ''; Say 'DUTIES & TAXES LEDGERS (GST type as set in Tally)' 'Yellow'
try { $l = Tally (Co '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>TDL</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="TDL" ISMODIFY="No"><TYPE>Ledger</TYPE><FETCH>Name,Parent,GSTDutyHead,TaxType</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>')
  foreach ($m in [regex]::Matches($l, '<LEDGER NAME="([^"]+)"[\s\S]*?</LEDGER>')) { $p = Dec ([regex]::Match($m.Value, '<PARENT[^>]*>([^<]*)')).Groups[1].Value; $nm = Dec $m.Groups[1].Value
    if ($p -notmatch '(?i)duties|tax' -and $nm -notmatch '(?i)gst|cess|tds|tcs') { continue }
    Say ('  {0,-48} group: {1,-22} GST type: {2}' -f $nm, $p, $(([regex]::Match($m.Value, '<GSTDUTYHEAD[^>]*>([^<]*)')).Groups[1].Value + ' ' + ([regex]::Match($m.Value, '<TAXTYPE[^>]*>([^<]*)')).Groups[1].Value).Trim()) }
} catch { Say ('  ledger list failed: ' + $_.Exception.Message) 'Red' }
try { $v = Tally (Co '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>TDV</ID></HEADER><BODY><DESC><STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="TDV" ISMODIFY="No"><TYPE>VoucherType</TYPE><FETCH>Name,Parent</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>')
  $vt = @([regex]::Matches($v, '<VOUCHERTYPE NAME="([^"]+)"[\s\S]*?<PARENT[^>]*>([^<]*)') | ForEach-Object { '{0} ({1})' -f (Dec $_.Groups[1].Value), (Dec $_.Groups[2].Value) })
  Say ''; Say ('VOUCHER TYPES: ' + ($vt -join ', ')) } catch { }

Say ''; if ($issues.Count) { Say ("THINGS TO CHECK ({0})" -f $issues.Count) 'Red'; $issues | ForEach-Object { Say ('  - ' + $_) 'DarkYellow' } } else { Say 'No mismatch found - Office Desk reads this client the same way Tally does.' 'Green' }
$safe = ($script:co -replace '[^\w]+', '_'); if ($safe.Length -gt 40) { $safe = $safe.Substring(0, 40) }
$out = Join-Path ([Environment]::GetFolderPath('Desktop')) ('Office_Desk_Scan_{0}_{1}.txt' -f $safe, (Get-Date -Format 'yyyyMMdd_HHmm'))
[IO.File]::WriteAllText($out, (Mask $script:log.ToString()), [Text.Encoding]::UTF8)
Say ''; Say "Saved: $out  (GSTIN / PAN masked, no party names) - send this file." 'Cyan'
