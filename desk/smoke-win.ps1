# Desk's own window, the way the office meets it: Desk was used in the browser before; the new Desk opens its window and the saved data comes along.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $dir = Join-Path $env:LOCALAPPDATA 'Desk'
function Ok($what, $yes) { if (-not $yes) { Get-ChildItem $dir -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "     $($_.Name) $($_.Length)" }; Get-Content "$dir\window.log" -ErrorAction SilentlyContinue | Write-Host; throw "FAILED: $what" }; Write-Host "ok   $what" }
Add-Type -AssemblyName System.Drawing, System.Windows.Forms, UIAutomationClient, UIAutomationTypes
Add-Type @"
using System; using System.Runtime.InteropServices;
public class D { [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r); [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out R r); [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref P p);
[DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, IntPtr e);
public struct R { public int L, T, X, B; } public struct P { public int X, Y; } }
"@
[void][D]::SetProcessDPIAware()
function Win { [D]::FindWindow('DeskWindow', [NullString]::Value) }
function Wait($what, $sec, $f) { for ($i = 0; $i -lt $sec * 4; $i++) { if (& $f) { return $true }; Start-Sleep -Milliseconds 250 }; $false }
function Up { Wait 'up' 30 { try { [bool](Invoke-RestMethod "$b/api/ping" -TimeoutSec 2).desk } catch { $false } } }
function Shot($n) { $s = [Windows.Forms.SystemInformation]::VirtualScreen; $m = New-Object Drawing.Bitmap $s.Width, $s.Height; $g = [Drawing.Graphics]::FromImage($m); $g.CopyFromScreen($s.Location, [Drawing.Point]::Empty, $s.Size); $o = New-Object IO.MemoryStream; $m.Save($o, 'Png'); $t = [Convert]::ToBase64String($o.ToArray()); for ($i = 0; $i -lt $t.Length; $i += 3000) { Write-Host "PNG:${n}:$($t.Substring($i, [Math]::Min(3000, $t.Length - $i)))" } }
function Button($name) { $h = Win; $c = New-Object Windows.Automation.PropertyCondition ([Windows.Automation.AutomationElement]::NameProperty), $name; for ($i = 0; $i -lt 40; $i++) { $e = [Windows.Automation.AutomationElement]::FromHandle($h).FindFirst('Descendants', $c); if ($e) { return $e }; Start-Sleep -Milliseconds 500 }; throw "FAILED: no button $name" }
function Click($e) { $r = $e.Current.BoundingRectangle; [void][D]::SetCursorPos([int]($r.X + $r.Width / 2), [int]($r.Y + $r.Height / 2)); Start-Sleep -Milliseconds 200; [D]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); [D]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 900 }
function Quit { try { [void](Invoke-RestMethod -Method Post "$b/api/quit" -Headers @{ Origin = $b } -TimeoutSec 5) } catch {}; Start-Sleep 1; Get-Process Desk, chrome, msedge -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep 1 }
try { Set-DisplayResolution -Width 1920 -Height 1080 -Force -ErrorAction Stop; Start-Sleep 2 } catch { Write-Host "     the screen stays as it is: $_" }; Write-Host "     screen $([Windows.Forms.SystemInformation]::VirtualScreen)"
Quit; Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
# before: Desk in the browser
$env:DESK_BROWSER = '1'; $p = Start-Process "$PSScriptRoot\Desk.exe" -ArgumentList '--background' -PassThru; Ok 'Desk in the browser, as before' (Up); $env:DESK_BROWSER = ''
$ch = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe').'(default)'
Start-Process $ch -ArgumentList '--no-first-run', '--no-default-browser-check', "--app=$b/office-desk/"
Ok 'the browser holds saved data' (Wait 'idb' 60 { Test-Path "$env:LOCALAPPDATA\Google\Chrome\User Data\Default\IndexedDB\http_127.0.0.1_9190.indexeddb.leveldb" }); Start-Sleep 12; Shot 'before'; Quit
# Desk was updated: it started again in the background, and its page stands in the browser as before
$p = Start-Process "$PSScriptRoot\Desk.exe" -ArgumentList '--background' -PassThru; Ok 'starts' (Up); Start-Process $ch -ArgumentList '--no-first-run', "--app=$b/"
Ok 'after an update the page moves into the window by itself' (Wait 'win' 60 { (Win) -ne [IntPtr]::Zero }); Ok 'with the saved data' (Wait 'moved' 60 { (Get-Content "$dir\window.moved" -ErrorAction SilentlyContinue) -eq 'taken' }); Start-Sleep 3
# Desk runs, the window is closed, nothing was brought yet: the icon on the Desktop
[void][D]::PostMessage((Win), 0x10, [IntPtr]::Zero, [IntPtr]::Zero); Ok 'closed' (Wait 'gone' 15 { (Win) -eq [IntPtr]::Zero }); Remove-Item "$dir\window.moved"; Start-Sleep 2
Start-Process "$PSScriptRoot\Desk.exe"
Ok 'opens its own window' (Wait 'win' 60 { (Win) -ne [IntPtr]::Zero }); Ok 'the saved data came along' (Wait 'moved' 60 { (Get-Content "$dir\window.moved" -ErrorAction SilentlyContinue) -eq 'taken' })
Start-Sleep 4; Shot 'home'; $h = Win; $r = New-Object D+R; $c = New-Object D+P; [void][D]::GetWindowRect($h, [ref]$r); [void][D]::ClientToScreen($h, [ref]$c)
Write-Host "     window $($r.L),$($r.T) to $($r.X),$($r.B); page starts at $($c.X),$($c.Y)"; Ok 'no title bar: the page starts at the very top' ($c.Y -eq $r.T)
Click (Button 'Maximise'); Ok 'Maximise' ([D]::IsZoomed($h)); [void][D]::GetWindowRect($h, [ref]$r); $c = New-Object D+P; [void][D]::ClientToScreen($h, [ref]$c); Write-Host "     maximised: page starts at $($c.X),$($c.Y)"; Ok 'nothing of the page is cut off at the top' ($c.Y -ge 0 -and $c.Y -le 1); Shot 'max'
Click (Button 'Make smaller'); Ok 'Make smaller' (-not [D]::IsZoomed($h))
Click (Button 'Minimise'); Ok 'Minimise' ([D]::IsIconic($h)); Start-Process "$PSScriptRoot\Desk.exe"; Ok 'the icon brings the same window back' (Wait 'back' 15 { -not [D]::IsIconic($h) -and (Win) -eq $h })
# Windows refuses the keyboard to a minimised window: that must never close it (it did in 1.6.1, and the browser came instead)
$pw = (Get-Process Desk | Where-Object { $_.MainWindowHandle -eq $h } | Select-Object -First 1).Id
for ($i = 0; $i -lt 12; $i++) { [void][D]::PostMessage($h, 0x0112, [IntPtr]0xF020, [IntPtr]::Zero); Start-Sleep -Milliseconds 120; [void][D]::PostMessage($h, 6, [IntPtr]1, [IntPtr]::Zero); [void][D]::PostMessage($h, 7, [IntPtr]1, [IntPtr]::Zero); [void][D]::PostMessage($h, 5, [IntPtr]0, [IntPtr]::Zero); Start-Sleep -Milliseconds 120; [void][D]::PostMessage($h, 0x0112, [IntPtr]0xF120, [IntPtr]::Zero); Start-Sleep -Milliseconds 120 }
Start-Sleep 2; Ok 'minimised and brought back 12 times: the same window' ((Win) -eq $h -and [bool](Get-Process -Id $pw -ErrorAction SilentlyContinue)); Ok 'nothing failed' (-not (Select-String -Path "$dir\window.log" -Pattern 'failed|broke|ended at once' -Quiet))
Start-Sleep 3; Stop-Process -Id $pw -Force; Ok 'a window that breaks comes back by itself, not in the browser' (Wait 'again' 30 { (Win) -ne [IntPtr]::Zero -and (Win) -ne $h }); Ok 'no browser was opened' (-not (Get-Process chrome, msedge -ErrorAction SilentlyContinue)); $h = Win; Start-Sleep 5
foreach ($d in 'office-desk', 'itc-desk', 'gstr-9-desk', 'fin-desk') { Set-Content "$dir\window.goto" "$b/$d/" -NoNewline -Encoding ascii; Add-Type -Name M -Namespace Q -MemberDefinition '[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern uint RegisterWindowMessage(string s);' -ErrorAction SilentlyContinue; [void][D]::PostMessage($h, [Q.M]::RegisterWindowMessage('DeskGoto'), [IntPtr]::Zero, [IntPtr]::Zero); Start-Sleep 9; Shot $d; [void](Button 'Close') ; Ok "$d is in the window, with its buttons" $true }
# pull the window by the banner
[void][D]::GetWindowRect($h, [ref]$r); $x = $r.L + 460; $y = $r.T + 14; [void][D]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 300; [D]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 300; for ($i = 1; $i -le 10; $i++) { [void][D]::SetCursorPos($x + 3 * $i, $y + 2 * $i); Start-Sleep -Milliseconds 40 }; [D]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 500
$q = New-Object D+R; [void][D]::GetWindowRect($h, [ref]$q); Write-Host "     moved by $($q.L - $r.L),$($q.T - $r.T)"; Ok 'the banner moves the window' ($q.L -ne $r.L)
[void][D]::SetCursorPos($x + 60 - 30, $y + 40 - 26); Start-Sleep -Milliseconds 200; $x = $q.L + 2; $y = $q.T + 300; [void][D]::SetCursorPos($x + 3, $y); Start-Sleep -Milliseconds 200; [void][D]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 300; [D]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 300; for ($i = 1; $i -le 8; $i++) { [void][D]::SetCursorPos($x - 5 * $i, $y); Start-Sleep -Milliseconds 40 }; [D]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 500; $o = $q; $q = New-Object D+R; [void][D]::GetWindowRect($h, [ref]$q); Write-Host "     left edge pulled by $($q.L - $o.L)"; Ok 'an edge makes it larger' ($q.L -lt $o.L -and $q.X -eq $o.X)
Get-Process msedgewebview2, Desk -ErrorAction SilentlyContinue | Group-Object Name | ForEach-Object { Write-Host ("     memory {0}: {1:n0} MB in {2}" -f $_.Name, (($_.Group | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB), $_.Count) }
Shot 'edge'; Click (Button 'Close'); Ok 'Close' (Wait 'gone' 15 { (Win) -eq [IntPtr]::Zero }); Ok 'the link to Tally goes on' ([bool](Invoke-RestMethod "$b/api/ping" -TimeoutSec 5).desk)
Start-Process "$PSScriptRoot\Desk.exe"; Ok 'opens again, at once' (Wait 'win' 15 { (Win) -ne [IntPtr]::Zero }); Start-Sleep 4; $w = New-Object D+R; [void][D]::GetWindowRect((Win), [ref]$w); Ok 'where it was' ([Math]::Abs($w.L - $q.L) -le 2 -and [Math]::Abs($w.X - $q.X) -le 2)
Quit
Get-Content "$dir\window.log" | ForEach-Object { Write-Host "     $_" }
