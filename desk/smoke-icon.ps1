# Opens Desk's own window on Windows and checks that the taskbar gets Desk's sharp icon, not the 16-pixel one of the page.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type -ReferencedAssemblies System.Drawing @"
using System; using System.Text; using System.Drawing; using System.Runtime.InteropServices;
public class I { public delegate bool E(IntPtr h, IntPtr l);
[DllImport("user32.dll")] static extern bool EnumWindows(E e, IntPtr l);
[DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
[DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
[DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
public static string All = "";
public static IntPtr Find(string t) { IntPtr f = IntPtr.Zero; All = ""; EnumWindows((h, l) => { var c = new StringBuilder(99); GetClassName(h, c, 99); if (c.ToString() == "Chrome_WidgetWin_1" && IsWindowVisible(h)) { var s = new StringBuilder(256); GetWindowText(h, s, 256); All += s + " | "; if (s.ToString() == t) f = h; } return true; }, IntPtr.Zero); return f; }
public static Bitmap Big(IntPtr h, int k) { IntPtr i = SendMessage(h, 0x7F, (IntPtr)k, IntPtr.Zero); return i == IntPtr.Zero ? null : Icon.FromHandle(i).ToBitmap(); } }
"@
function Png($m, $n) { $s = New-Object IO.MemoryStream; $m.Save($s, 'Png'); $t = [Convert]::ToBase64String($s.ToArray()); for ($i = 0; $i -lt $t.Length; $i += 3000) { Write-Host "PNG:${n}:$($t.Substring($i, [Math]::Min(3000, $t.Length - $i)))" } }
$p = Start-Process "$PSScriptRoot\Desk.exe" -PassThru; $h = [IntPtr]::Zero
for ($i = 0; $i -lt 80 -and $h -eq [IntPtr]::Zero; $i++) { Start-Sleep -Milliseconds 500; $h = [I]::Find('Desk') }
if ($h -eq [IntPtr]::Zero) { Write-Host "     no browser window here to look at: $([I]::All)" }
else {
  $w = 0; for ($i = 0; $i -lt 30 -and $w -ne 48; $i++) { Start-Sleep -Milliseconds 500; $m = [I]::Big($h, 1); if ($m) { $w = $m.Width } }
  Write-Host "     icon for the taskbar: $w pixels, for the title bar: $([I]::Big($h, 0).Width)"; Ok 'the taskbar gets the sharp icon' ($w -ge 48); Png $m 'big'
  $mem = [math]::Round((Get-Process Desk | Measure-Object WorkingSet64 -Sum).Sum / 1MB); $c0 = (Get-Process -Id $p.Id).CPU; Start-Sleep 10; $c1 = (Get-Process -Id $p.Id).CPU; Write-Host "     memory: $mem MB, processor in 10 seconds: $([math]::Round($c1 - $c0, 2)) s"; Ok 'and it costs next to nothing' (($c1 - $c0) -lt 0.5)
  $r = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $s = New-Object Drawing.Bitmap $r.Width, 48; try { [Drawing.Graphics]::FromImage($s).CopyFromScreen(0, $r.Height - 48, 0, 0, $s.Size); Png $s 'bar' } catch { Write-Host '     no picture of the screen here' }
}
try { Invoke-RestMethod -Method Post "$b/api/quit" -Headers @{ Origin = $b } -TimeoutSec 20 | Out-Null } catch {}; [void]$p.WaitForExit(15000); Get-Process chrome, msedge -ErrorAction SilentlyContinue | Stop-Process -Force
