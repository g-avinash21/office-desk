@echo off
setlocal
title Office Desk Auto
cd /d "%~dp0"
set "TALLY=C:\Program Files\TallyPrime\tally.exe"
set "TPORT=9000"
set "BPORT=9190"
echo.
echo  Office Desk Auto - connects Office Desk (the HTML file) to TallyPrime on this PC only (127.0.0.1).
echo  One file, nothing to install (the bridge is built into this .bat). Concept by Avinash G.
echo.
if /i "%~1"=="doctor" goto doctor
if /i "%~1"=="uninstall" goto uninstall
set "DEST=%LOCALAPPDATA%\Office Desk"
if /i "%~1"=="install" goto install
rem ---- Once only: offer to make it permanent ----
if exist "%DEST%\bridge.ps1" goto run
echo  Make Office Desk permanent on this PC?
echo    Y = it starts by itself with Windows, hidden: no black window, no .bat to click, no question from Chrome.
echo        You get an "Office Desk" icon on the Desktop. To remove it later: "Remove Office Desk.bat" in the same folder.
echo    N = run it only now, in this window, as before.
choice /c YN /n /m "  Press Y or N: "
if errorlevel 2 goto run
goto install
:run

rem ---- 1. TallyPrime: start it if it is not running ----
tasklist /fi "imagename eq tally.exe" | find /i "tally.exe" >nul
if errorlevel 1 (
  if exist "%TALLY%" (
    echo  Starting TallyPrime...
    start "" "%TALLY%"
  ) else (
    echo  TallyPrime not found at %TALLY% - start it yourself.
  )
) else (
  echo  TallyPrime is running.
)
rem ---- 1b. Latest version: when online, fetch Office_Desk.html from the website into this folder (the copy in use is kept as Office_Desk_old.html) ----
powershell -NoProfile -Command "try{ $u='https://g-avinash21.github.io/office-desk/Office_Desk.html'; $d='%~dp0Office_Desk.html'; $t=Join-Path $env:TEMP 'od_latest.html'; [Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest -UseBasicParsing -TimeoutSec 25 -Uri $u -OutFile $t; if((Get-Item $t).Length -gt 1000000 -and (Select-String -Path $t -Pattern 'Concept by Avinash G' -SimpleMatch -Quiet)){ if(!(Test-Path $d) -or (Get-FileHash $t).Hash -ne (Get-FileHash $d).Hash){ if(Test-Path $d){ Copy-Item $d '%~dp0Office_Desk_old.html' -Force }; Move-Item $t $d -Force; Write-Host '  Office Desk updated to the latest version.' } else { Remove-Item $t -Force; Write-Host '  Office Desk is up to date.' } } else { Remove-Item $t -Force -ErrorAction SilentlyContinue; Write-Host '  Download looked wrong: opening the copy in this folder.' } } catch { Write-Host '  Offline or website not reachable: opening the copy in this folder.' }"
rem ---- 2. Find Office Desk next to this file or one folder up; the bridge below opens it at http://127.0.0.1:%BPORT%/ ----
rem    (opened as a file, Chrome asks to "Allow" the connection every time and forgets the answer; from this address it never asks)
rem    the newest copy, so an older download (Office_Desk (1).html, a test copy) never opens instead
for /f "usebackq delims=" %%F in (`powershell -NoProfile -Command "Get-ChildItem -Path '%~dp0*Office_Desk*.html','%~dp0..\*Office_Desk*.html' -File -ErrorAction SilentlyContinue | Sort-Object {$_.Name -match 'test|mock|review|backup|old'}, {-$_.LastWriteTime.Ticks} | Select-Object -First 1 -ExpandProperty FullName"`) do ( set "ODHTML=%%F" & goto bridge )
for %%F in ("%~dp0*Tally_Desk*.html" "%~dp0..\*Tally_Desk*.html") do if exist "%%~F" ( set "ODHTML=%%~F" & goto bridge )
:bridge
set "ODOPEN=1"
echo.
echo  Keep this window open while you use Office Desk. It reconnects by itself; Ctrl+C to stop.
echo  TallyPrime setting (once): F1 Help ^> Settings ^> Connectivity ^> Client/Server: TallyPrime acts as Both or Server, port %TPORT%.
echo.
:loop
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText('%~f0'); iex $t.Substring($t.LastIndexOf('#'+'##BRIDGE###'))"
if errorlevel 5 goto :eof
set "ODOPEN="
echo  Bridge stopped - restarting in 3 seconds (close this window to quit)...
timeout /t 3 >nul
goto loop

:doctor
echo  Checks:
if exist "%TALLY%" (echo   [ok] TallyPrime found: %TALLY%) else (echo   [!!] TallyPrime not at %TALLY% - edit TALLY= in this .bat)
tasklist /fi "imagename eq tally.exe" | find /i "tally.exe" >nul && (echo   [ok] TallyPrime is running) || (echo   [!!] TallyPrime is not running)
powershell -NoProfile -Command "try{$r=Invoke-WebRequest -UseBasicParsing -TimeoutSec 4 -Method Post -Uri http://127.0.0.1:%TPORT% -Body '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Function</TYPE><ID>$$String</ID></HEADER><BODY><DESC><FUNCPARAMLIST><PARAM>##SVCurrentCompany</PARAM></FUNCPARAMLIST></DESC></BODY></ENVELOPE>'; Write-Host ('   [ok] Tally answers on port %TPORT%: ' + ([regex]::Match($r.Content,'<RESULT[^>]*>(.*?)</RESULT>').Groups[1].Value))}catch{Write-Host '   [!!] Tally does not answer on port %TPORT% - set F1 > Settings > Connectivity > Client/Server: Both, port %TPORT%'}"
powershell -NoProfile -Command "try{Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://127.0.0.1:%BPORT%/api/ping | Out-Null; Write-Host '   [ok] Bridge already running on %BPORT%'}catch{Write-Host '   [--] Bridge not running (double-click this .bat to start it)'}"
pause
goto :eof

:install
set "SELF=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ODDO='install'; $t=[IO.File]::ReadAllText('%~f0'); $a=$t.LastIndexOf('#'+'##SETUP###'); $b=$t.LastIndexOf('#'+'##BRIDGE###'); iex $t.Substring($a,$b-$a)"
if errorlevel 1 pause
timeout /t 10 >nul
goto :eof

:uninstall
set "SELF=%~f0"
set "DEST=%LOCALAPPDATA%\Office Desk"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ODDO='remove'; $t=[IO.File]::ReadAllText('%~f0'); $a=$t.LastIndexOf('#'+'##SETUP###'); $b=$t.LastIndexOf('#'+'##BRIDGE###'); iex $t.Substring($a,$b-$a)"
pause
goto :eof

###SETUP###
# Permanent install for this Windows user only: files in %LOCALAPPDATA%\Office Desk, a start-up shortcut and a Desktop icon. No administrator needed.
$dest = $env:DEST; $port = $env:BPORT; $here = Split-Path -Parent $env:SELF
$startLnk = Join-Path ([Environment]::GetFolderPath('Startup')) 'Office Desk Auto.lnk'; $deskUrl = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk.url'
if ($ODDO -eq 'remove') {
  try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 4 -Method Post "http://127.0.0.1:$port/api/quit" | Out-Null } catch {}
  foreach ($f in @($startLnk, $deskUrl, (Join-Path $dest 'bridge.ps1'), (Join-Path $dest 'start.ps1'))) { if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force } }
  Write-Host '  Removed: Office Desk no longer starts with Windows.' }
else {
  [void](New-Item -ItemType Directory -Force -Path $dest); $html = Join-Path $dest 'Office_Desk.html'
  $src = @((Join-Path $here 'Office_Desk.html'), (Join-Path (Split-Path -Parent $here) 'Office_Desk.html')) | Where-Object { Test-Path -LiteralPath $_ } | Sort-Object { - (Get-Item -LiteralPath $_).LastWriteTime.Ticks } | Select-Object -First 1
  if ($src -and ($src -ne $html)) { Copy-Item -LiteralPath $src $html -Force }
  if (-not (Test-Path -LiteralPath $html)) { try { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; Invoke-WebRequest -UseBasicParsing -TimeoutSec 90 -Uri 'https://g-avinash21.github.io/office-desk/Office_Desk.html' -OutFile $html } catch {} }
  if (-not (Test-Path -LiteralPath $html)) { Write-Host '  Office_Desk.html was not found and could not be downloaded. Nothing was changed.' -ForegroundColor Yellow; exit 1 }
  $bom = New-Object Text.UTF8Encoding $true
  [IO.File]::WriteAllText((Join-Path $dest 'bridge.ps1'), $t.Substring($b), $bom)
  if ($env:SELF -ne (Join-Path $dest 'Office Desk Auto.bat')) { Copy-Item -LiteralPath $env:SELF (Join-Path $dest 'Office Desk Auto.bat') -Force }
  $start = @'
param([string]$open = '')
$env:BPORT = 'ODBPORT'; $env:TPORT = 'ODTPORT'; $env:ODHTML = Join-Path $PSScriptRoot 'Office_Desk.html'; $env:ODOPEN = $open; $env:ODFRESH = '1'
while ($true) { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'bridge.ps1'); if ($LASTEXITCODE -eq 5) { exit }; $env:ODOPEN = if ($LASTEXITCODE -eq 1) { $open } else { '' }; Start-Sleep -Seconds 3 }
'@
  $sp = Join-Path $dest 'start.ps1'; [IO.File]::WriteAllText($sp, $start.Replace('ODBPORT', $port).Replace('ODTPORT', $env:TPORT), $bom)
  $arg = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $sp + '"'
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($startLnk); $s.TargetPath = 'powershell.exe'; $s.Arguments = $arg; $s.WorkingDirectory = $dest; $s.WindowStyle = 7; $s.Save()
  [IO.File]::WriteAllText($deskUrl, "[InternetShortcut]`r`nURL=http://127.0.0.1:$port/`r`n")
  [IO.File]::WriteAllText((Join-Path $dest 'Remove Office Desk.bat'), "@call `"%~dp0Office Desk Auto.bat`" uninstall`r`n")
  Start-Process powershell.exe -WindowStyle Hidden -ArgumentList ($arg + ' -open 1')
  Write-Host ''; Write-Host '  Done. Office Desk opens in a few seconds. From now on use the "Office Desk" icon on the Desktop.' -ForegroundColor Green
  Write-Host '  If another black Office Desk window is open, close it now.' -ForegroundColor Yellow }

###BRIDGE###
# Office Desk local bridge - Concept by Avinash G
# Forwards browser requests to TallyPrime's HTTP port with CORS headers. Listens on 127.0.0.1 only.
$Port=[int]$env:BPORT; $TallyPort=[int]$env:TPORT; $ImportFile=""
$tally = "http://127.0.0.1:$TallyPort"
function Send-Tally([string]$body, [int]$tp = $TallyPort) {
  $bytes = [Text.Encoding]::UTF8.GetBytes($body)
  $r = Invoke-WebRequest -Uri "http://127.0.0.1:$tp" -Method Post -Body $bytes -ContentType 'text/xml; charset=utf-8' -UseBasicParsing -TimeoutSec 180
  # read Tally's answer the way Tally wrote it: UTF-16 by its byte mark or charset, else UTF-8 (never Latin-1, which spoils the rupee sign and non-English names)
  $raw = $r.RawContentStream.ToArray(); $ct = [string]$r.Headers['Content-Type']
  if ($raw.Length -ge 2 -and $raw[0] -eq 0xFF -and $raw[1] -eq 0xFE) { return [Text.Encoding]::Unicode.GetString($raw, 2, $raw.Length - 2) }
  if ($raw.Length -ge 3 -and $raw[0] -eq 0xEF -and $raw[1] -eq 0xBB -and $raw[2] -eq 0xBF) { return [Text.Encoding]::UTF8.GetString($raw, 3, $raw.Length - 3) }
  if ($ct -match 'charset\s*=\s*"?utf-?16') { return [Text.Encoding]::Unicode.GetString($raw) }
  return [Text.Encoding]::UTF8.GetString($raw)
}
if ($ImportFile) {
  $xml = Get-Content -Raw -Encoding UTF8 $ImportFile
  $resp = Send-Tally $xml
  Write-Host $resp
  exit
}
# Clicking inside this window must never pause the bridge (Windows "Select" / QuickEdit mode freezes it)
try { Add-Type -Namespace TD -Name Con -MemberDefinition '[DllImport("kernel32.dll")] public static extern IntPtr GetStdHandle(int h); [DllImport("kernel32.dll")] public static extern bool GetConsoleMode(IntPtr h, out uint m); [DllImport("kernel32.dll")] public static extern bool SetConsoleMode(IntPtr h, uint m);'
      $h = [TD.Con]::GetStdHandle(-10); $m = 0; [void][TD.Con]::GetConsoleMode($h, [ref]$m); [void][TD.Con]::SetConsoleMode($h, (($m -band (-bnot 0x40)) -bor 0x80)) } catch {}
$Page = [string]$env:ODHTML; $base = "http://127.0.0.1:$Port"
$markDir = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'Office Desk'; $mark = Join-Path $markDir 'moved.txt'; $token = [Guid]::NewGuid().ToString('N')
# The first time only: Office Desk's saved settings (rules, letter log, ITC choices) were kept by the browser for the FILE.
# A small page opened as a file reads them and hands them to the new address on this same PC. Nothing leaves the computer.
$sendPage = @'
<!DOCTYPE html><meta charset="utf-8"><title>Office Desk</title><body style="font:16px Segoe UI,Arial;padding:40px">Moving your saved Office Desk settings to the new address...<script>
(async () => { const base = 'ODBASE', go = h => location.replace(base + h);
  try { const o = {}, re = /^(od_|td_|tallydesk|opentally_)/; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (re.test(k)) o[k] = localStorage.getItem(k); }
    if (!Object.keys(o).length) return go('/move#ODTOKEN');
    const pack = async x => { const b = new Uint8Array(await new Response(new Blob([JSON.stringify(x)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_'); };
    let z = await pack(o); while (z.length > 1900000) { const big = Object.keys(o).sort((a, b) => o[b].length - o[a].length)[0]; delete o[big]; z = await pack(o); }
    go('/move#ODTOKEN.' + z); } catch (e) { go('/move#ODTOKEN'); } })();
</script>
'@
$takePage = @'
<!DOCTYPE html><meta charset="utf-8"><title>Office Desk</title><body style="font:16px Segoe UI,Arial;padding:40px">Opening Office Desk...<script>
(async () => { try { const [t, z] = location.hash.slice(1).split('.'); history.replaceState(null, '', '/move');
    const r = await fetch('/api/moved?t=' + encodeURIComponent(t || ''), { method: 'POST' });
    if (r.ok && z) { const b = Uint8Array.from(atob(z.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), o = JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
      Object.keys(o).forEach(k => { if (localStorage.getItem(k) === null) { try { localStorage.setItem(k, o[k]); } catch (e) {} } }); } } catch (e) {} location.replace('/'); })();
</script>
'@
function Open-Desk { if (-not $Page -or -not (Test-Path -LiteralPath $Page)) { return }
  if (Test-Path -LiteralPath $mark) { Start-Process "$base/"; return }
  $m = Join-Path $env:TEMP 'Office_Desk_move.html'; [IO.File]::WriteAllText($m, $sendPage.Replace('ODBASE', $base).Replace('ODTOKEN', $token), (New-Object Text.UTF8Encoding $false)); Start-Process $m }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
try { $listener.Start() } catch {
  $up = ''; try { $up = (Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "$base/api/ping").Content } catch {}
  if ($up -match '"page":true') { Write-Host "Office Desk Auto is already running: opening Office Desk. This extra window closes by itself." -ForegroundColor Green; Start-Process "$base/"; Start-Sleep -Seconds 3; exit 5 }
  Write-Host "Office Desk Auto is already running in another window (port $Port is taken). Close the OTHER window; this one then takes over by itself." -ForegroundColor Yellow
  Start-Sleep -Seconds 15; exit 1 }
Write-Host "Office Desk bridge running on http://127.0.0.1:$Port  ->  TallyPrime $tally   (Ctrl+C to stop)" -ForegroundColor Green
if ($env:ODOPEN) { Write-Host "Office Desk opens at $base/  (bookmark this address; it works while this window is open)" -ForegroundColor Green; try { Open-Desk } catch { Write-Host "Open $base/ in Chrome." -ForegroundColor Yellow } }
$looked = [DateTime]::MinValue; $quit = $false
while ($listener.IsListening) {
  $ctx = $listener.GetContext(); $req = $ctx.Request; $res = $ctx.Response
  # Only this file (Origin: null) or localhost pages may use the bridge: websites cannot write to your Tally
  $origin = $req.Headers['Origin']
  $allowed = (-not $origin) -or ($origin -eq 'null') -or ($origin -match '^https?://(localhost|127\.0\.0\.1)(:\d+)?$') -or ($origin -eq 'https://g-avinash21.github.io')
  if ($origin -and $allowed) { $res.Headers.Add('Access-Control-Allow-Origin', $origin); $res.Headers.Add('Vary', 'Origin') }
  $res.Headers.Add('Access-Control-Allow-Headers', 'Content-Type, X-Tally-Port')
  $res.Headers.Add('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if ($allowed) { $res.Headers.Add('Access-Control-Allow-Private-Network', 'true') }
  $code = 200; $ctype = 'application/json'; $out = ''; $raw = $null
  try {
    $path = $req.Url.AbsolutePath
    if (-not $allowed) { $code = 403; $out = '{"error":"origin not allowed"}' }
    elseif ($req.HttpMethod -eq 'OPTIONS') { $out = '' }
    elseif ($path -eq '/api/tally' -and $req.HttpMethod -eq 'POST') {
      $reader = New-Object System.IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)
      # several TallyPrime instances: the page names the port (9000-9099 on this PC only)
      $tp = $TallyPort; $hp = $req.Headers['X-Tally-Port']; if ($hp -match '^90\d\d$') { $tp = [int]$hp }
      $sw = [Diagnostics.Stopwatch]::StartNew(); $out = Send-Tally ($reader.ReadToEnd()) $tp; $ctype = 'text/xml; charset=utf-8'
      Write-Host ("[{0}] Forwarded voucher XML to Tally" -f (Get-Date -Format 'HH:mm:ss'))
      if ($sw.Elapsed.TotalSeconds -gt 10) { Write-Host ("  Tally took {0:N0} s to answer: it was busy, not stuck." -f $sw.Elapsed.TotalSeconds) -ForegroundColor Yellow }
    }
    elseif ($path -eq '/api/ping') { $out = if ($Page -and (Test-Path -LiteralPath $Page)) { '{"ok":true,"page":true}' } else { '{"ok":true}' } }
    elseif (($path -eq '/' -or $path -eq '/index.html' -or $path -eq '/Office_Desk.html') -and $req.HttpMethod -eq 'GET') {
      if ($Page -and (Test-Path -LiteralPath $Page)) { $raw = [IO.File]::ReadAllBytes($Page); $ctype = 'text/html; charset=utf-8'; $res.Headers.Add('Cache-Control', 'no-cache') }
      else { $code = 404; $ctype = 'text/html; charset=utf-8'; $out = 'Office_Desk.html was not found next to Office Desk Auto.bat.' } }
    elseif ($path -eq '/api/token' -and $req.HttpMethod -eq 'POST') { if ($origin -eq 'https://g-avinash21.github.io') { $token = [Guid]::NewGuid().ToString('N'); $out = '{"t":"' + $token + '"}' } else { $code = 403; $out = '{"error":"not allowed"}' } }
    elseif ($path -eq '/api/quit' -and $req.HttpMethod -eq 'POST') { if ($origin) { $code = 403; $out = '{"error":"not allowed"}' } else { $out = '{"ok":true}'; $quit = $true } } # only a program on this PC, never a page
    elseif ($path -eq '/move' -and $req.HttpMethod -eq 'GET') { $out = $takePage; $ctype = 'text/html; charset=utf-8' }
    elseif ($path -eq '/api/moved' -and $req.HttpMethod -eq 'POST') {
      # only the page this window opened knows the one-time word: no website can put settings into Office Desk
      if ($token -and $req.QueryString['t'] -eq $token) { $token = ''; [void](New-Item -ItemType Directory -Force -Path $markDir); [IO.File]::WriteAllText($mark, (Get-Date -Format 's')); $out = '{"ok":true}' } else { $code = 403; $out = '{"error":"not allowed"}' } }
    elseif ($path -eq '/api/status') {
      # same Tally port as /api/tally (the page names it when several TallyPrime instances run)
      $tp = $TallyPort; $hp = $req.Headers['X-Tally-Port']; if ($hp -match '^90\d\d$') { $tp = [int]$hp }
      try { $c = Send-Tally '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Function</TYPE><ID>$$String</ID></HEADER><BODY><DESC><FUNCPARAMLIST><PARAM>##SVCurrentCompany</PARAM></FUNCPARAMLIST></DESC></BODY></ENVELOPE>' $tp
            $name = [System.Net.WebUtility]::HtmlDecode(([regex]::Match($c, '<RESULT[^>]*>(.*?)</RESULT>')).Groups[1].Value)
            $out = (@{ ok = $true; tally = $true; company = $name; port = $tp } | ConvertTo-Json -Compress) }
      catch { $out = (@{ ok = $true; tally = $false; port = $tp } | ConvertTo-Json -Compress) }
    }
    elseif ($path -eq '/api/drafts') { $out = '{"drafts":[]}' }
    else { $code = 404; $out = '{"error":"not found"}' }
  } catch {
    $code = 502; $out = (@{ error = [string]$_.Exception.Message } | ConvertTo-Json -Compress)
  }
  if ($raw) { $buf = $raw } else { $buf = [Text.Encoding]::UTF8.GetBytes($out) }
  $res.StatusCode = $code; $res.ContentType = $ctype; $res.ContentLength64 = $buf.Length
  # the page may have given up (timeout / closed tab): never let that stop the bridge
  try { $res.OutputStream.Write($buf, 0, $buf.Length); $res.Close() } catch { try { $res.Abort() } catch {} }
  if ($quit) { $listener.Stop(); exit 5 }
  # installed copy: after giving the page, look (at most every 4 hours) for a newer version; the next opening shows it
  if ($env:ODFRESH -and $raw -and ((Get-Date) - $looked).TotalHours -ge 4) { $looked = Get-Date
    try { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; $site = 'https://g-avinash21.github.io/office-desk/'; $vf = Join-Path (Split-Path -Parent $Page) 'version.txt'
      $new = ([string](Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 -Uri ($site + 'VERSION.txt')).Content).Trim(); $old = if (Test-Path -LiteralPath $vf) { [IO.File]::ReadAllText($vf).Trim() } else { '' }
      if ($new -and $new -ne $old) { $tmp = $Page + '.new'; Invoke-WebRequest -UseBasicParsing -TimeoutSec 40 -Uri ($site + 'Office_Desk.html') -OutFile $tmp
        if ((Get-Item -LiteralPath $tmp).Length -gt 1000000 -and [IO.File]::ReadAllText($tmp).Contains('Concept by Avinash G')) { Move-Item -LiteralPath $tmp $Page -Force; [IO.File]::WriteAllText($vf, $new) } else { Remove-Item -LiteralPath $tmp -Force } } } catch {} }
}
