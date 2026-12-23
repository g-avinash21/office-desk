# Clicks through Desk Setup as a user would: first install, open, once more, and looks at each screen.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $V = $args[0]
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9333'
$script:s = $null; $script:n = 0
function Connect { $script:s = $null; for ($i = 0; $i -lt 60; $i++) { try { $l = Invoke-RestMethod 'http://127.0.0.1:9333/json' -TimeoutSec 5; $t = $l | Where-Object { $_.type -eq 'page' } | Select-Object -First 1; if ($t) { $w = New-Object Net.WebSockets.ClientWebSocket; [void]$w.ConnectAsync([Uri]$t.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait(5000); $script:s = $w; return } } catch { $script:err = "$_" }; Start-Sleep -Milliseconds 500 }; Write-Host "     last: $script:err | $($l | ConvertTo-Json -Compress)"; Get-Content (Join-Path $env:TEMP 'Desk Setup window.log') -ErrorAction SilentlyContinue | Select-Object -First 60 | ForEach-Object { Write-Host "     log: $_" }; Get-Process | Where-Object { $_.ProcessName -match 'Desk|webview' } | ForEach-Object { Write-Host "     process: $($_.ProcessName) $($_.MainWindowTitle)" }; throw 'the setup window did not open' }
function Cdp($method, $params) { $script:n++; $j = @{ id = $script:n; method = $method; params = $params } | ConvertTo-Json -Compress -Depth 5; $x = [Text.Encoding]::UTF8.GetBytes($j); $c = [Threading.CancellationToken]::None
  [void]$script:s.SendAsync((New-Object ArraySegment[byte] (, $x)), 'Text', $true, $c).Wait(5000)
  while ($true) { $m = New-Object IO.MemoryStream; do { $buf = New-Object byte[] 65536; $r = $script:s.ReceiveAsync((New-Object ArraySegment[byte] (, $buf)), $c); if (-not $r.Wait(15000)) { throw 'no answer' }; $m.Write($buf, 0, $r.Result.Count) } until ($r.Result.EndOfMessage); $o = [Text.Encoding]::UTF8.GetString($m.ToArray()) | ConvertFrom-Json; if ($o.id -eq $script:n) { return $o.result } } }
function Js($e) { (Cdp 'Runtime.evaluate' @{ expression = $e; returnByValue = $true }).result.value }
function Screen { Js "(document.querySelector('section:not([hidden])')||{}).id" }
function Until($id, $sec) { for ($i = 0; $i -lt $sec * 4; $i++) { $x = Screen; if ($x -eq $id) { return $true }; if ($x -eq 'wrong' -and $id -ne 'wrong') { Write-Host ('     ' + (Js "document.getElementById('why').textContent")); Get-Content (Join-Path $env:TEMP 'Desk Setup.log') -Tail 40 -ErrorAction SilentlyContinue | Write-Host; return $false }; Start-Sleep -Milliseconds 250 }; $false }
function Shot($n) { $t = (Cdp 'Page.captureScreenshot' @{ format = 'png' }).data; for ($i = 0; $i -lt $t.Length; $i += 3000) { Write-Host "PNG:${n}:$($t.Substring($i, [Math]::Min(3000, $t.Length - $i)))" } }
Copy-Item "$PSScriptRoot\..\Office Desk Auto.bat" (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')
$p = Start-Process "$PSScriptRoot\Desk-Setup.exe" -PassThru; Connect
Ok 'the setup window opens' (Until 'install' 20); Shot 'setup1'
$h = (Get-Process -Id $p.Id).MainWindowTitle; Ok 'as a window of its own' ($h -eq 'Desk Setup')
[void](Js "document.querySelector('#install [data-go]').click()"); Start-Sleep -Milliseconds 1300; Shot 'setup2'
Ok 'installs' (Until 'ready' 90); Shot 'setup3'; Write-Host ('     ' + (Js "document.getElementById('moved').textContent"))
Ok 'the old .bat file is in the Recycle Bin, and it says so' ((Js "document.getElementById('moved').textContent") -like '*old .bat*' -and -not (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')))
[void](Js "document.querySelector('#ready [data-open]').click()"); Ok 'Open Desk closes the setup' ($p.WaitForExit(15000))
$r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 20; Ok 'Desk runs' ($r.desk -eq $V)
$k = Invoke-RestMethod "$b/desk/status" -Headers @{ Origin = $b } -TimeoutSec 60; Ok 'installed, and it does not start with Windows' ($k.msi -and -not $k.start)
Start-Sleep 2; $p = Start-Process "$PSScriptRoot\Desk-Setup.exe" -PassThru; Connect
Ok 'knows that Desk is there' (Until 'same' 20); Shot 'setup4'
[void](Js "document.getElementById('again').click()"); Ok 'installs once more over a running Desk' (Until 'ready' 90)
[void](Js "document.getElementById('close').click()"); Ok 'closes' ($p.WaitForExit(15000))
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = ''
$u = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -eq 'Desk' }
Ok 'listed once' (@($u).Count -eq 1); $x = Start-Process msiexec.exe -ArgumentList "/x $($u.PSChildName) /qn" -PassThru -Wait; Ok 'taken off again' ($x.ExitCode -eq 0)
Write-Host 'Desk Setup is good on Windows.'
