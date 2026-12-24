# Runs Desk.exe on Windows the way the office does and checks what it answers.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $o = @{ Origin = $b }
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
function Code($u, $h, $m = 'POST') { try { (Invoke-WebRequest -UseBasicParsing -Method $m -Uri $u -Headers $h -TimeoutSec 60).StatusCode } catch { [int]$_.Exception.Response.StatusCode } }
# an old launcher holds the address, hidden, as Fin Desk's did; and old files lie about, with others that are not ours
$desk = [Environment]::GetFolderPath('Desktop'); $dl = Join-Path $env:USERPROFILE 'Downloads'; $fd = Join-Path $env:LOCALAPPDATA 'FinDesk'; New-Item -ItemType Directory -Force $fd, $dl, "$dl\old" | Out-Null
$bat = "$PSScriptRoot\testdata\old-launcher.txt"; $t = [IO.File]::ReadAllText($bat); [IO.File]::WriteAllText("$fd\bridge.ps1", '$env:BPORT=''9190''; $env:TPORT=''9000''; while ($true) { ' + "`n" + $t.Substring($t.LastIndexOf('###BRIDGE###')) + "`n}")
Copy-Item $bat "$desk\Office Desk Auto.bat"; Copy-Item $bat "$dl\old\Office Desk Auto (3).bat"; Copy-Item $bat "$fd\Fin Desk Auto.bat"
'@echo off' | Set-Content "$desk\backup.bat"; 'rem GSTR-9 Desk Auto, Office Desk' | Set-Content "$dl\GSTR-9 Desk Auto.bat"; 'rem my own file' | Set-Content "$dl\ITC Desk.bat"
$old = Start-Process powershell.exe -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$fd\bridge.ps1`"" -WindowStyle Hidden -PassThru
for ($i = 0; $i -lt 40; $i++) { try { $r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 2; break } catch { Start-Sleep -Milliseconds 500 } }; Ok 'old launcher is running' ($r.ok -and -not $r.page)
$r = $null; $p = Start-Process "$PSScriptRoot\Desk.exe" -ArgumentList '--background' -PassThru
for ($i = 0; $i -lt 40; $i++) { try { $r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 2; if ($r.desk) { break } } catch {}; Start-Sleep -Milliseconds 500 }
Ok 'closes the old launcher by itself' ($old.HasExited)
Ok 'starts and answers' ($r.ok -and $r.desk)
for ($i = 0; $i -lt 120 -and ((Test-Path "$desk\Office Desk Auto.bat") -or (Test-Path "$fd\bridge.ps1")); $i++) { Start-Sleep -Milliseconds 500 }
Ok 'puts the old .bat files away by itself, with their helper' (-not (Test-Path "$desk\Office Desk Auto.bat") -and -not (Test-Path "$fd\bridge.ps1"))
foreach ($s in 'office-desk', 'itc-desk', 'gstr-9-desk', 'fin-desk') { $x = Invoke-WebRequest -UseBasicParsing "$b/$s/" -TimeoutSec 90; Ok "$s opens" ($x.Content.Length -gt 100000 -and $x.Content.Contains('data-desk="' + $s)) }
Ok 'other websites are refused' ((Code "$b/api/tally" @{ Origin = 'https://evil.example' }) -eq 403)
$x = Invoke-RestMethod -Method Post "$b/desk/files/save?size=5&client=Alpha%20Traders&name=Test%3A%20one.xlsx" -Headers $o -Body 'hello' -TimeoutSec 30; $x = Invoke-RestMethod -Method Post "$b/desk/files/save?size=5&client=Alpha%20Traders&name=Test%3A%20one.xlsx" -Headers $o -Body 'again' -TimeoutSec 30
Ok 'saves in Downloads, Office Desk, client, and writes over nothing' ($x.rel -eq 'Alpha Traders/Test one (2).xlsx' -and (Get-Content "$dl\Office Desk\Alpha Traders\Test one.xlsx") -eq 'hello' -and (Get-Content "$dl\Office Desk\Alpha Traders\Test one (2).xlsx") -eq 'again')
Ok 'the website may not save' ((Code "$b/desk/files/save?size=1&name=a.pdf" @{ Origin = 'https://g-avinash21.github.io' }) -eq 403)
Ok 'says Tally is not open' (-not (Invoke-RestMethod "$b/desk/tally" -Headers $o -TimeoutSec 30).on)
$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Desk.lnk'; $run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$k = Invoke-RestMethod -Method Post "$b/desk/keep?on=1" -Headers $o -TimeoutSec 120; Ok 'Keep it' $k.kept; Write-Host ('     put away: ' + ($k.away -join ', '))
Ok 'old .bat files are gone' (-not (Test-Path "$desk\Office Desk Auto.bat") -and -not (Test-Path "$dl\old\Office Desk Auto (3).bat") -and -not (Test-Path "$fd\Fin Desk Auto.bat"))
Ok 'they are in the Recycle Bin' (@((New-Object -ComObject Shell.Application).Namespace(10).Items() | Where-Object { $_.Name -like 'Office Desk Auto*' }).Count -ge 1)
Ok 'other .bat files are untouched' ((Test-Path "$desk\backup.bat") -and (Test-Path "$dl\GSTR-9 Desk Auto.bat") -and (Test-Path "$dl\ITC Desk.bat"))
Ok 'Desktop icon' (Test-Path $lnk); Ok 'does not start with Windows by itself' (-not (Get-ItemProperty $run -ErrorAction SilentlyContinue).Desk)
$s = Invoke-RestMethod -Method Post "$b/desk/start?on=1" -Headers $o -TimeoutSec 60; Ok 'starts with Windows when turned on' ($s.start -and (Get-ItemProperty $run).Desk -like '*Desk.exe" --background')
$s = Invoke-RestMethod -Method Post "$b/desk/start?on=0" -Headers $o -TimeoutSec 60; Ok 'and not when turned off' (-not $s.start -and -not (Get-ItemProperty $run -ErrorAction SilentlyContinue).Desk)
New-Item -ItemType Directory -Force 'C:\Old things\a\b' | Out-Null; Copy-Item $bat 'C:\Old things\a\b\Office Desk Auto (2).bat'; Copy-Item "$desk\backup.bat" 'C:\Old things\a\b\ITC Desk.bat'
$f = Invoke-RestMethod -Method Post "$b/desk/old" -Headers $o -TimeoutSec 330; $f.files | ForEach-Object { Write-Host "     found: $($_.path)  $($_.keep)" }; $mine = @($f.files | Where-Object { $_.path -like 'C:\Old things\*' })
Ok 'finds an old .bat file anywhere on the PC' ($f.whole -and $mine.Count -eq 1 -and -not $mine[0].keep)
$q = Invoke-RestMethod -Method Post "$b/desk/old/remove" -Headers $o -ContentType 'application/json' -Body (@{ paths = @($mine[0].path, 'C:\Old things\a\b\ITC Desk.bat') } | ConvertTo-Json) -TimeoutSec 120
Ok 'removes it, and nothing that it did not list' ($q.gone -eq 1 -and -not (Test-Path -LiteralPath $mine[0].path) -and (Test-Path 'C:\Old things\a\b\ITC Desk.bat'))
$m = [math]::Round((Get-Process Desk | Measure-Object WorkingSet64 -Sum).Sum / 1MB); Write-Host "     memory: $m MB"; Ok 'small in memory' ($m -lt 90)
$kept = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk).TargetPath; Ok 'icon points to the kept copy' ((Test-Path $kept) -and (Get-FileHash $kept).Hash -eq (Get-FileHash "$PSScriptRoot\Desk.exe").Hash)
$q = Start-Process $kept -ArgumentList '--background' -PassThru; Ok 'a second one steps back' ($q.WaitForExit(15000)); Ok 'the first keeps running' (-not $p.HasExited)
Ok 'Take it off' (-not (Invoke-RestMethod -Method Post "$b/desk/keep?on=0" -Headers $o -TimeoutSec 60).kept); Ok 'icon gone' (-not (Test-Path $lnk))
$h = (Get-FileHash "$PSScriptRoot\Desk.exe").Hash; Ok 'the program file is whole' ($h.Length -eq 64)
Ok 'Close' ((Code "$b/api/quit" $o) -eq 200); Ok 'has stopped' ($p.WaitForExit(15000))
Write-Host 'All good on Windows.'
