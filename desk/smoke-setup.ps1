# Clicks through Desk Setup as a user would: first install, open, once more, and looks at each screen.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $V = $args[0]
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
function Js($e) { (Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:9333/?js=$([Uri]::EscapeDataString($e))" -TimeoutSec 20).Content }
function Connect { for ($i = 0; $i -lt 80; $i++) { try { if ((Js '1+1') -eq '2') { return } } catch { $script:err = "$_" }; Start-Sleep -Milliseconds 500 }; Write-Host "     last: $script:err"; Get-Content (Join-Path $env:TEMP 'Desk Setup window.log') -ErrorAction SilentlyContinue | Select-Object -First 60 | ForEach-Object { Write-Host "     log: $_" }; throw 'the setup window did not open' }
Add-Type -AssemblyName System.Drawing; Add-Type 'using System; using System.Runtime.InteropServices; public class P { [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r); [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr d, uint f); public struct R { public int L, T, X, B; } }'
function Screen { Js "(document.querySelector('section:not([hidden])')||{}).id" }
function Until($id, $sec) { for ($i = 0; $i -lt $sec * 4; $i++) { $x = Screen; if ($x -eq $id) { return $true }; if ($x -eq 'wrong' -and $id -ne 'wrong') { Write-Host ('     ' + (Js "document.getElementById('why').textContent")); Get-Content (Join-Path $env:TEMP 'Desk Setup.log') -Tail 40 -ErrorAction SilentlyContinue | Write-Host; return $false }; Start-Sleep -Milliseconds 250 }; $false }
function Shot($n) { $h = (Get-Process -Id $p.Id).MainWindowHandle; $r = New-Object P+R; [void][P]::GetWindowRect($h, [ref]$r); $w = $r.X - $r.L; $e = $r.B - $r.T; $m = New-Object Drawing.Bitmap $w, $e; $g = [Drawing.Graphics]::FromImage($m); $g.CopyFromScreen($r.L, $r.T, 0, 0, (New-Object Drawing.Size $w, $e))
  $c = 0; for ($x = 0; $x -lt $w; $x += 5) { for ($y = 0; $y -lt $e; $y += 5) { $q = $m.GetPixel($x, $y); if ([Math]::Abs($q.R - 38) -lt 12 -and [Math]::Abs($q.G - 41) -lt 12 -and [Math]::Abs($q.B - 46) -lt 12) { $c++ } } }; $script:green = $c
  $s = New-Object IO.MemoryStream; $m.Save($s, 'Png'); $t = [Convert]::ToBase64String($s.ToArray()); for ($i = 0; $i -lt $t.Length; $i += 3000) { Write-Host "PNG:${n}:$($t.Substring($i, [Math]::Min(3000, $t.Length - $i)))" } }
Copy-Item "$PSScriptRoot\testdata\old-launcher.txt" (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')
$p = Start-Process "$PSScriptRoot\setup\test.exe" -PassThru; Connect
Ok 'the setup window opens' (Until 'install' 20); Start-Sleep 1; Shot 'setup1'; Write-Host "     graphite points on the screen: $script:green"; Ok 'the page is really drawn on the screen' ($script:green -gt 300)
$h = (Get-Process -Id $p.Id).MainWindowTitle; Ok 'as a window of its own' ($h -eq 'Desk Setup')
Ok 'Install waits for the licence terms' ((Js "document.querySelector('#install [data-go]').disabled") -eq 'true')
[void](Js "document.querySelector('#install [data-terms]').click()"); Start-Sleep -Milliseconds 400; Shot 'setup-terms'; Ok 'the licence terms can be read' ((Js "document.getElementById('eula').textContent.length>2000") -eq 'true')
[void](Js "document.getElementById('accept').click()"); Ok 'accepting frees Install' ((Js "document.querySelector('#install [data-go]').disabled+document.getElementById('agree').checked") -eq 'falsetrue' -or (Js "document.querySelector('#install [data-go]').disabled") -eq 'false')
[void](Js "document.querySelector('#install [data-go]').click()"); Start-Sleep -Milliseconds 1300; Shot 'setup2'
Ok 'installs' (Until 'ready' 90); Start-Sleep 1; Shot 'setup3'; Write-Host ('     ' + (Js "document.getElementById('moved').textContent"))
Ok 'the old .bat file is in the Recycle Bin, and it says so' ((Js "document.getElementById('moved').textContent") -like '*old .bat*' -and -not (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')))
try { [void](Js "document.querySelector('#ready [data-open]').click()") } catch {} <# it may close before it answers #>; Ok 'Open Desk closes the setup' ($p.WaitForExit(15000))
$r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 20; Ok 'Desk runs' ($r.desk -eq $V)
$k = Invoke-RestMethod "$b/desk/status" -Headers @{ Origin = $b } -TimeoutSec 60; Ok 'installed, and it does not start with Windows' ($k.msi -and -not $k.start)
Start-Sleep 2; $p = Start-Process "$PSScriptRoot\setup\test.exe" -PassThru; Connect
Ok 'knows that Desk is there' (Until 'same' 20); Shot 'setup4'
[void](Js "document.getElementById('again').click()"); Ok 'installs once more over a running Desk' (Until 'ready' 90)
try { [void](Js "document.getElementById('close').click()") } catch {} <# same here #>; Ok 'closes' ($p.WaitForExit(15000))
$u = Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -eq 'Desk' }
Ok 'listed once' (@($u).Count -eq 1); $x = Start-Process msiexec.exe -ArgumentList "/x $($u.PSChildName) /qn" -PassThru -Wait; Ok 'taken off again' ($x.ExitCode -eq 0)
Write-Host 'Desk Setup is good on Windows.'
