# Runs Desk.exe on Windows the way the office does and checks what it answers.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $o = @{ Origin = $b }
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
function Code($u, $h, $m = 'POST') { try { (Invoke-WebRequest -UseBasicParsing -Method $m -Uri $u -Headers $h -TimeoutSec 60).StatusCode } catch { [int]$_.Exception.Response.StatusCode } }
$p = Start-Process "$PSScriptRoot\Desk.exe" -ArgumentList '--background' -PassThru
for ($i = 0; $i -lt 40; $i++) { try { $r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 2; break } catch { Start-Sleep -Milliseconds 500 } }
Ok 'starts and answers' ($r.ok -and $r.desk)
foreach ($s in 'office-desk', 'itc-desk', 'gstr-9-desk', 'fin-desk') { $x = Invoke-WebRequest -UseBasicParsing "$b/$s/" -TimeoutSec 90; Ok "$s opens" ($x.Content.Length -gt 1000000 -and $x.Content.Contains('data-desk="' + $s)) }
Ok 'other websites are refused' ((Code "$b/api/tally" @{ Origin = 'https://evil.example' }) -eq 403)
Ok 'says Tally is not open' (-not (Invoke-RestMethod "$b/desk/tally" -Headers $o -TimeoutSec 30).on)
$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Desk.lnk'; $run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
Ok 'Keep it' ((Invoke-RestMethod -Method Post "$b/desk/keep?on=1" -Headers $o -TimeoutSec 60).kept)
Ok 'Desktop icon' (Test-Path $lnk); Ok 'starts with Windows' ((Get-ItemProperty $run).Desk -like '*Desk.exe" --background')
$kept = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk).TargetPath; Ok 'icon points to the kept copy' ((Test-Path $kept) -and (Get-FileHash $kept).Hash -eq (Get-FileHash "$PSScriptRoot\Desk.exe").Hash)
$q = Start-Process $kept -ArgumentList '--background' -PassThru; Ok 'a second one steps back' ($q.WaitForExit(15000)); Ok 'the first keeps running' (-not $p.HasExited)
Ok 'Take it off' (-not (Invoke-RestMethod -Method Post "$b/desk/keep?on=0" -Headers $o -TimeoutSec 60).kept); Ok 'icon gone' (-not (Test-Path $lnk))
Ok 'Close' ((Code "$b/api/quit" $o) -eq 200); Ok 'has stopped' ($p.WaitForExit(15000))
Write-Host 'All good on Windows.'
