# Installs the Store package with a certificate made for this test only, opens it and takes it off.
$ErrorActionPreference = 'Stop'; $b = 'http://127.0.0.1:9190'; $V = $args[0]
function Ok($what, $yes) { if (-not $yes) { throw "FAILED: $what" }; Write-Host "ok   $what" }
$id = Get-Content "$PSScriptRoot\store\identity.json" -Raw | ConvertFrom-Json
$c = New-SelfSignedCertificate -Type Custom -Subject $id.publisher -KeyUsage DigitalSignature -FriendlyName 'Desk test' -CertStoreLocation 'Cert:\CurrentUser\My' -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}')
$cer = Join-Path $env:TEMP 'desk-test.cer'; [void](Export-Certificate -Cert $c -FilePath $cer); [void](Import-Certificate -FilePath $cer -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople')
$kit = (Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\signtool.exe' | Sort-Object FullName | Select-Object -Last 1).FullName
$t = Join-Path $env:TEMP 'Desk-test.msix'; Copy-Item "$PSScriptRoot\Desk.msix" $t -Force; & $kit sign /fd SHA256 /sha1 $c.Thumbprint $t | Out-Null; Ok 'the package can be signed' ($LASTEXITCODE -eq 0)
Add-AppxPackage $t; $a = Get-AppxPackage $id.name; Ok 'installs as a Store app' ($a.Version -eq "$V.0")
Start-Process "shell:AppsFolder\$($a.PackageFamilyName)!Desk"; $r = $null; for ($i = 0; $i -lt 60; $i++) { try { $r = Invoke-RestMethod "$b/api/ping" -TimeoutSec 2; if ($r.desk) { break } } catch {}; Start-Sleep -Milliseconds 500 }
Ok 'opens' ($r.desk -eq $V)
$s = Invoke-RestMethod "$b/desk/status" -Headers @{ Origin = $b } -TimeoutSec 90; Ok 'knows that the Store looks after it' ($s.store -and $s.msi -and -not $s.latest)
foreach ($d in 'office-desk', 'itc-desk', 'gstr-9-desk', 'fin-desk') { $x = Invoke-WebRequest -UseBasicParsing "$b/$d/" -TimeoutSec 90; Ok "$d opens" ($x.Content.Contains('data-desk="' + $d)) }
[void](Invoke-RestMethod -Method Post "$b/api/quit" -Headers @{ Origin = $b }); Start-Sleep 2; Remove-AppxPackage $a.PackageFullName; Ok 'is taken off' (-not (Get-AppxPackage $id.name))
Write-Host 'The Store package is good on Windows.'
