# The old Desk launchers. $env:DESK_DO = 'stop': closes the ones holding Desk's address. 'tidy': also stops them starting with
# Windows and moves their .bat files to the Recycle Bin. Only files of these tools, known by name AND by what is written in them.
$ErrorActionPreference = 'SilentlyContinue'
$me = [Diagnostics.Process]::GetCurrentProcess().SessionId; $dirs = @()
$rx = '(Office|Tally|Fin) Desk Auto( \(\d+\))?\.bat|\\FinDesk\\bridge\.ps1|\\Office Desk\\(bridge|start)\.ps1'
if ($env:DESK_DO -eq 'tidy') { $rx += '|ITC Desk( \(\d+\))?\.bat|ITC Desk link\.ps1|\$env:LINKPS' }
$P = @(Get-CimInstance Win32_Process -Filter "Name='cmd.exe' OR Name='powershell.exe'" | Where-Object { $_.SessionId -eq $me -and $_.ProcessId -ne $PID -and $_.CommandLine -match $rx })
foreach ($x in $P) { if ($x.CommandLine -match '([A-Za-z]:\\[^"'']+\\)[^\\"'']+\.bat') { $dirs += $Matches[1] } }
foreach ($x in ($P | Sort-Object { $_.Name -ne 'cmd.exe' })) { Stop-Process -Id $x.ProcessId -Force } # the window first: it would start its helper again
if ($env:DESK_DO -ne 'tidy') { return }
$start = [Environment]::GetFolderPath('Startup'); $desk = [Environment]::GetFolderPath('Desktop'); $w = New-Object -ComObject WScript.Shell; $moved = @()
Add-Type -AssemblyName Microsoft.VisualBasic
function Bin($f) { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($f, 'OnlyErrorDialogs', 'SendToRecycleBin'); if (-not (Test-Path -LiteralPath $f)) { $script:moved += $f } }
foreach ($f in @(Get-ChildItem -LiteralPath $start -Filter *.lnk -File) + @(Get-ChildItem -LiteralPath $desk -Filter *.lnk -File)) {
  $s = $w.CreateShortcut($f.FullName); if (($s.TargetPath + ' ' + $s.Arguments) -match '(Office|Tally|Fin) Desk Auto\.bat|\\FinDesk\\bridge\.ps1|\\Office Desk\\start\.ps1|\\ITC Desk\\ITC Desk( link)?\.(bat|ps1)') { Bin $f.FullName } }
$url = Join-Path $desk 'Office Desk.url'; if ((Test-Path -LiteralPath $url) -and [IO.File]::ReadAllText($url).Contains('127.0.0.1:9190')) { Bin $url }
$name = '^((Office|Tally|Fin) Desk Auto|ITC Desk|Remove Office Desk|Remove Fin Desk Auto)( ?\(\d+\))?\.bat$'
$dirs += @($desk, (Join-Path $env:USERPROFILE 'Downloads'), [Environment]::GetFolderPath('MyDocuments'), (Join-Path $env:LOCALAPPDATA 'Office Desk'), (Join-Path $env:LOCALAPPDATA 'FinDesk'), (Join-Path $env:LOCALAPPDATA 'ITC Desk'))
try { $dl = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders').'{374DE290-123F-4565-9164-39C4925E467B}'; if ($dl) { $dirs += [Environment]::ExpandEnvironmentVariables($dl) } } catch {}
foreach ($d in ($dirs | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | ForEach-Object { $_.TrimEnd('\') } | Sort-Object -Unique)) {
  foreach ($f in @(Get-ChildItem -LiteralPath $d -Filter *.bat -File -Recurse -Depth 2)) {
    if ($f.Name -notmatch $name -or $f.Length -gt 3MB -or -not (Test-Path -LiteralPath $f.FullName) -or (Test-Path -LiteralPath (Join-Path $f.DirectoryName '.git'))) { continue }
    $t = [IO.File]::ReadAllText($f.FullName); if ($t -match 'Office Desk|Tally Desk|Fin Desk|FinDesk|ITC Desk launcher') { Bin $f.FullName } } }
foreach ($f in 'Office Desk\bridge.ps1', 'Office Desk\start.ps1', 'Office Desk\Remove Office Desk Auto.lnk', 'FinDesk\bridge.ps1', 'FinDesk\Remove Fin Desk Auto.lnk') { # the hidden helpers they left behind
  $f = Join-Path $env:LOCALAPPDATA $f; if (Test-Path -LiteralPath $f) { Bin $f } }
$moved | ForEach-Object { Split-Path -Leaf $_ }
