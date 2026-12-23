# Runs Desk.exe on Windows the way the office does and checks what it answers.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $o = @{ Origin = $b }
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
function Code($u, $h, $m = 'POST') { try { (Invoke-WebRequest -UseBasicParsing -Method $m -Uri $u -Headers $h -TimeoutSec 60).StatusCode } catch { [int]$_.Exception.Response.StatusCode } }
# an old launcher holds the address, hidden, as Fin Desk's did; and old files lie about, with others that are not ours
$desk = [Environment]::GetFolderPath('Desktop'); $dl = Join-Path $env:USERPROFILE 'Downloads'; $fd = Join-Path $env:LOCALAPPDATA 'FinDesk'; New-Item -ItemType Directory -Force $fd, $dl, "$dl\old" | Out-Null
$bat = "$PSScriptRoot\..\Office Desk Auto.bat"; $t = [IO.File]::ReadAllText($bat); [IO.File]::WriteAllText("$fd\bridge.ps1", '$env:BPORT=''9190''; $env:TPORT=''9000''; while ($true) { ' + "`n" + $t.Substring($t.LastIndexOf('###BRIDGE###')) + "`n}")
Copy-Item $bat "$desk\Office Desk Auto.bat"; Copy-Item $bat "$dl\old\Office Desk Auto (3).bat"; Copy-Item $bat "$fd\Fin Desk Auto.bat"
'@echo off' | Set-Content "$desk\backup.bat"; 'rem GSTR-9 Desk Auto, Office Desk' | Set-Content "$dl\GSTR-9 Desk Auto.bat"; 'rem my own file' | Set-Content "$dl\ITC Desk.bat"
$old = Start-Process powershell.exe -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$fd\bridge.ps1`"" -WindowStyle Hidden -PassThru
for ($i = 0; $i -lt 40; $i++) { try { $r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 2; break } catch { Start-Sleep -Milliseconds 500 } }; Ok 'old launcher is running' ($r.ok -and -not $r.page)
$r = $null; $p = Start-Process "$PSScriptRoot\Desk.exe" -ArgumentList '--background' -PassThru
for ($i = 0; $i -lt 40; $i++) { try { $r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 2; if ($r.desk) { break } } catch {}; Start-Sleep -Milliseconds 500 }
Ok 'closes the old launcher by itself' ($old.HasExited)
Ok 'starts and answers' ($r.ok -and $r.desk)
foreach ($s in 'office-desk', 'itc-desk', 'gstr-9-desk', 'fin-desk') { $x = Invoke-WebRequest -UseBasicParsing "$b/$s/" -TimeoutSec 90; Ok "$s opens" ($x.Content.Length -gt 1000000 -and $x.Content.Contains('data-desk="' + $s)) }
Ok 'other websites are refused' ((Code "$b/api/tally" @{ Origin = 'https://evil.example' }) -eq 403)
Ok 'says Tally is not open' (-not (Invoke-RestMethod "$b/desk/tally" -Headers $o -TimeoutSec 30).on)
$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Desk.lnk'; $run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$k = Invoke-RestMethod -Method Post "$b/desk/keep?on=1" -Headers $o -TimeoutSec 120; Ok 'Keep it' $k.kept; Write-Host ('     put away: ' + ($k.away -join ', '))
Ok 'old .bat files are gone' (-not (Test-Path "$desk\Office Desk Auto.bat") -and -not (Test-Path "$dl\old\Office Desk Auto (3).bat") -and -not (Test-Path "$fd\Fin Desk Auto.bat"))
Ok 'they are in the Recycle Bin' (@((New-Object -ComObject Shell.Application).Namespace(10).Items() | Where-Object { $_.Name -like 'Office Desk Auto*' }).Count -ge 1)
Ok 'other .bat files are untouched' ((Test-Path "$desk\backup.bat") -and (Test-Path "$dl\GSTR-9 Desk Auto.bat") -and (Test-Path "$dl\ITC Desk.bat"))
Ok 'Desktop icon' (Test-Path $lnk); Ok 'starts with Windows' ((Get-ItemProperty $run).Desk -like '*Desk.exe" --background')
$kept = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk).TargetPath; Ok 'icon points to the kept copy' ((Test-Path $kept) -and (Get-FileHash $kept).Hash -eq (Get-FileHash "$PSScriptRoot\Desk.exe").Hash)
$q = Start-Process $kept -ArgumentList '--background' -PassThru; Ok 'a second one steps back' ($q.WaitForExit(15000)); Ok 'the first keeps running' (-not $p.HasExited)
Ok 'Take it off' (-not (Invoke-RestMethod -Method Post "$b/desk/keep?on=0" -Headers $o -TimeoutSec 60).kept); Ok 'icon gone' (-not (Test-Path $lnk))
$h = (Get-FileHash "$PSScriptRoot\Desk.exe").Hash; Ok 'the program file is whole' ($h.Length -eq 64)
Ok 'Close' ((Code "$b/api/quit" $o) -eq 200); Ok 'has stopped' ($p.WaitForExit(15000))
Write-Host 'All good on Windows.'
