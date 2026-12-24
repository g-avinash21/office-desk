# Installs Desk.msi on Windows as a user would, puts a newer one over it while it runs, and takes it off again.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $V = $args[0]
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
function Msi($a) { $p = Start-Process msiexec.exe -ArgumentList $a -PassThru -Wait; if ($p.ExitCode) { Get-Content "$PSScriptRoot\msi.log" -Tail 60 | Write-Host }; $p.ExitCode }
function Up($v) { for ($i = 0; $i -lt 60; $i++) { try { $r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 2; if ($r.desk -eq $v) { return $true } } catch {}; Start-Sleep -Milliseconds 500 }; $false }
function Apps { @('HKCU', 'HKLM' | ForEach-Object { Get-ItemProperty "${_}:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue } | Where-Object { $_.DisplayName -eq 'Desk' }) } # Windows keeps the list in either place
$dir = Join-Path $env:LOCALAPPDATA 'Desk'; $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Desk.lnk'; $run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
Copy-Item "$PSScriptRoot\testdata\old-launcher.txt" (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')
Ok 'installs' ((Msi "/i `"$PSScriptRoot\Desk.msi`" /qn /l*v `"$PSScriptRoot\msi.log`"") -eq 0)
Ok 'opens by itself after installing' (Up $V)
Ok 'program and icons, and it does not start with Windows' ((Test-Path "$dir\Desk.exe") -and (Test-Path $lnk) -and (Test-Path (Join-Path ([Environment]::GetFolderPath('Programs')) 'Desk.lnk')) -and -not (Get-ItemProperty $run -ErrorAction SilentlyContinue).Desk)
$a = @(Apps); Ok 'listed once in Installed apps' ($a.Count -eq 1 -and $a[0].DisplayVersion -eq $V)
$w = New-Object -ComObject WindowsInstaller.Installer; $as = $w.GetType().InvokeMember('ProductInfo', 'GetProperty', $null, $w, @($a[0].PSChildName, 'AssignmentType'))
Ok 'for this Windows user only, no administrator needed' ($as -eq '0')
$ic = '' + $w.GetType().InvokeMember('ProductInfo', 'GetProperty', $null, $w, @($a[0].PSChildName, 'ProductIcon')); $ic = [Environment]::ExpandEnvironmentVariables($ic); Write-Host "     icon: $ic"
Ok 'with its own icon' ($ic -and (Test-Path -LiteralPath ($ic -replace ',\d+$', '')) -and (Get-FileHash -LiteralPath ($ic -replace ',\d+$', '')).Hash -eq (Get-FileHash "$PSScriptRoot\web\desk.ico").Hash)
for ($i = 0; $i -lt 40 -and (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')); $i++) { Start-Sleep -Milliseconds 500 }
Ok 'the old .bat file went to the Recycle Bin' (-not (Test-Path (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Office Desk Auto.bat')))
$s = Invoke-RestMethod "$b/desk/status" -Headers @{ Origin = $b } -TimeoutSec 90; Ok 'the screen knows it is installed' ($s.kept -and $s.msi)
$s = Invoke-RestMethod -Method Post "$b/desk/start?on=1" -Headers @{ Origin = $b } -TimeoutSec 60; $null = Invoke-WebRequest -UseBasicParsing "$b/itc-desk/" -TimeoutSec 60; Ok 'the page parts are prepared' (Test-Path "$dir\lib")
Ok 'a newer one goes over it while it runs' ((Msi "/i `"$PSScriptRoot\Next.msi`" /qn DESKUPDATE=1 /l*v `"$PSScriptRoot\msi.log`"") -eq 0)
Ok 'it runs again after the update' (Up $V); $a = @(Apps); Ok 'still listed once, as the newer one' ($a.Count -eq 1 -and $a[0].DisplayVersion -eq '99.0.0')
Ok 'the choice to start with Windows stays' ((Get-ItemProperty $run).Desk -like '*Desk.exe" --background')
Ok 'one Desk only' (@(Get-Process Desk -ErrorAction SilentlyContinue).Count -eq 1)
Ok 'is taken off' ((Msi "/x `"$PSScriptRoot\Next.msi`" /qn /l*v `"$PSScriptRoot\msi.log`"") -eq 0)
Ok 'nothing is left behind' (-not (Test-Path "$dir\Desk.exe") -and -not (Test-Path "$dir\lib") -and -not (Test-Path $lnk) -and -not (Get-ItemProperty $run -ErrorAction SilentlyContinue).Desk -and @(Apps).Count -eq 0 -and @(Get-Process Desk -ErrorAction SilentlyContinue).Count -eq 0)
Write-Host 'The .msi is good on Windows.'
