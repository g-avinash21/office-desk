# Opens Desk.msi by hand, as a user would: looks at each window, reads the licence terms, presses Install, then Open Desk.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
Add-Type -AssemblyName System.Drawing, UIAutomationClient, UIAutomationTypes
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public class W { public delegate bool E(IntPtr h, IntPtr l);
[DllImport("user32.dll")] public static extern bool EnumWindows(E e, IntPtr l);
[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
[DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr d, uint f);
[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
public struct R { public int L, T, X, B; }
public static IntPtr Msi() { IntPtr f = IntPtr.Zero; EnumWindows((h, l) => { var s = new StringBuilder(99); GetClassName(h, s, 99); if (s.ToString().StartsWith("MsiDialog") && IsWindowVisible(h)) { f = h; return false; } return true; }, IntPtr.Zero); return f; } }
"@
function Window { for ($i = 0; $i -lt 80; $i++) { $h = [W]::Msi(); if ($h -ne [IntPtr]::Zero) { return $h }; Start-Sleep -Milliseconds 250 }; [IntPtr]::Zero }
function Texts($h) { @([Windows.Automation.AutomationElement]::FromHandle($h).FindAll('Descendants', [Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name }) }
function Shot($h, $n) { $r = New-Object W+R; for ($i = 0; $i -lt 40; $i++) { [void][W]::GetWindowRect($h, [ref]$r); if ($r.X -gt $r.L -and $r.B -gt $r.T) { break }; Start-Sleep -Milliseconds 250; $w = [W]::Msi(); if ($w -ne [IntPtr]::Zero) { $h = $w } }; $m = New-Object Drawing.Bitmap ($r.X - $r.L), ($r.B - $r.T); $g = [Drawing.Graphics]::FromImage($m); $d = $g.GetHdc(); [void][W]::PrintWindow($h, $d, 2); $g.ReleaseHdc($d); $s = New-Object IO.MemoryStream; $m.Save($s, 'Png'); $t = [Convert]::ToBase64String($s.ToArray()); for ($i = 0; $i -lt $t.Length; $i += 3000) { Write-Host "PNG:${n}:$($t.Substring($i, [Math]::Min(3000, $t.Length - $i)))" } }
function Press($h, $name) { $c = New-Object Windows.Automation.PropertyCondition ([Windows.Automation.AutomationElement]::NameProperty), $name; $e = [Windows.Automation.AutomationElement]::FromHandle($h).FindFirst('Descendants', $c); if (-not $e) { throw "no button $name" }; [void][W]::PostMessage([IntPtr]$e.Current.NativeWindowHandle, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero) } # BM_CLICK
$p = Start-Process msiexec.exe -ArgumentList "/i `"$PSScriptRoot\Desk.msi`" /l*v `"$PSScriptRoot\msi.log`"" -PassThru
$h = Window; for ($i = 0; $i -lt 40 -and -not ((Texts $h) -contains 'Next'); $i++) { Start-Sleep -Milliseconds 500; $h = Window }
Write-Host ('     ' + ((Texts $h) -join ' | ')); Shot $h 'start'; Ok 'the first window' ((Texts $h) -contains 'Next')
function Able($h, $name) { $c = New-Object Windows.Automation.PropertyCondition ([Windows.Automation.AutomationElement]::NameProperty), $name; [Windows.Automation.AutomationElement]::FromHandle($h).FindFirst('Descendants', $c).Current.IsEnabled }
Press $h 'Next'; for ($i = 0; $i -lt 40; $i++) { Start-Sleep -Milliseconds 250; $h = Window; if ((Texts $h) -contains 'I accept the licence terms') { break } }
Write-Host ('     ' + ((Texts $h) -join ' | ').Substring(0, 60)); Ok 'the licence terms' ((Texts $h) -contains 'I accept the licence terms'); Ok 'Install waits for the tick' (-not (Able $h 'Install'))
Press $h 'I accept the licence terms'; Start-Sleep -Milliseconds 600; Shot $h 'terms'; Ok 'the tick frees Install' (Able $h 'Install')
Press $h 'Install'; Start-Sleep -Milliseconds 900; $h = Window; if ($h -ne [IntPtr]::Zero) { Shot $h 'work' }
for ($i = 0; $i -lt 120; $i++) { $h = [W]::Msi(); if ($h -ne [IntPtr]::Zero) { try { if ((Texts $h) -contains 'Open Desk') { break } } catch {} }; Start-Sleep -Milliseconds 500 }
Write-Host ('     ' + ((Texts $h) -join ' | ')); Shot $h 'ready'; Ok 'the last window' ((Texts $h) -contains 'Open Desk')
Press $h 'Open Desk'; $u = $false; for ($i = 0; $i -lt 60 -and -not $u; $i++) { try { $u = [bool](Invoke-RestMethod "$b/api/ping" -TimeoutSec 2).desk } catch { Start-Sleep -Milliseconds 500 } }
Ok 'Open Desk opens it' $u; Ok 'the installer has ended' ($p.WaitForExit(30000))
$x = Start-Process msiexec.exe -ArgumentList "/x `"$PSScriptRoot\Desk.msi`" /qn" -PassThru -Wait; Ok 'taken off again' ($x.ExitCode -eq 0)
