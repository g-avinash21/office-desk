# Installs Desk.msi on Windows as a user would, puts a newer one over it while it runs, and takes it off again.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $V = $args[0]
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
function Msi($a) { $p = Start-Process msiexec.exe -ArgumentList $a -PassThru -Wait; if ($p.ExitCode) { Get-Content "$PSScriptRoot\msi.log" -Tail 60 | Write-Host }; $p.ExitCode }
function Up($v) { for ($i = 0; $i -lt 60; $i++) { try { $r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 2; if ($r.desk -eq $v) { return $true } } catch {}; Start-Sleep -Milliseconds 500 }; $false }
function Apps { @(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -eq 'Desk' }) }
$dir = Join-Path $env:LOCALAPPDATA 'Desk'; $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Desk.lnk'; $run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
Copy-Item "$PSScriptRoot\..\Office Desk Auto.bat" (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')
Ok 'installs' ((Msi "/i `"$PSScriptRoot\Desk.msi`" /qn /l*v `"$PSScriptRoot\msi.log`"") -eq 0)
Ok 'opens by itself after installing' (Up $V)
Ok 'program, icons and start with Windows' ((Test-Path "$dir\Desk.exe") -and (Test-Path $lnk) -and (Test-Path (Join-Path ([Environment]::GetFolderPath('Programs')) 'Desk.lnk')) -and (Get-ItemProperty $run).Desk -like '*Desk\Desk.exe" --background')
foreach ($k in 'HKCU:\Software', 'HKCU:\Software\WOW6432Node', 'HKLM:\Software', 'HKLM:\Software\WOW6432Node') { Get-ItemProperty "$k\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like 'Desk*' } | ForEach-Object { Write-Host ('     ok   entry: ' + $k + ' | ' + $_.DisplayName + ' | ' + $_.DisplayVersion + ' | ' + $_.PSChildName) } }
Select-String -Path "$PSScriptRoot\msi.log" -Pattern 'ALLUSERS|MSIINSTALLPERUSER|RegisterProduct|REMOVE =|FindRelated|success or error' | Select-Object -Last 14 | ForEach-Object { Write-Host ('     ok   log: ' + $_.Line) }
$a = @(Apps); Ok 'listed once in Installed apps' ($a.Count -eq 1 -and $a[0].DisplayVersion -eq $V)
for ($i = 0; $i -lt 40 -and (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')); $i++) { Start-Sleep -Milliseconds 500 }
Ok 'the old .bat file went to the Recycle Bin' (-not (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')))
$s = Invoke-RestMethod "$b/desk/status" -Headers @{ Origin = $b } -TimeoutSec 90; Ok 'the screen knows it is installed' ($s.kept -and $s.msi)
Ok 'a newer one goes over it while it runs' ((Msi "/i `"$PSScriptRoot\Next.msi`" /qn DESKUPDATE=1 /l*v `"$PSScriptRoot\msi.log`"") -eq 0)
Ok 'it runs again after the update' (Up $V); $a = @(Apps); Ok 'still listed once, as the newer one' ($a.Count -eq 1 -and $a[0].DisplayVersion -eq '99.0.0')
Ok 'one Desk only' (@(Get-Process Desk -ErrorAction SilentlyContinue).Count -eq 1)
Ok 'is taken off' ((Msi "/x `"$PSScriptRoot\Next.msi`" /qn /l*v `"$PSScriptRoot\msi.log`"") -eq 0)
Ok 'nothing is left behind' (-not (Test-Path "$dir\Desk.exe") -and -not (Test-Path $lnk) -and -not (Get-ItemProperty $run).Desk -and @(Apps).Count -eq 0 -and @(Get-Process Desk -ErrorAction SilentlyContinue).Count -eq 0)
Write-Host 'The .msi is good on Windows.'
