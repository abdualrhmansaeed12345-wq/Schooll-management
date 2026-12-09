$ErrorActionPreference='Stop'
$arch=$env:SCHOOL_ARCH
if($arch -notin @('x86','x64')){throw 'Invalid architecture'}
if((git rev-parse HEAD) -ne $env:GITHUB_SHA){throw 'Wrong source commit'}
$root=Join-Path $env:RUNNER_TEMP 'school-source719'
$src=Join-Path $env:GITHUB_WORKSPACE $env:APP719
robocopy $src $root /E /NFL /NDL /NJH /NJS /NP | Out-Null
if($LASTEXITCODE -ge 8){throw 'Failed to stage reviewed application'}
Set-Location $root
dotnet workload install maui-windows --skip-manifest-update --disable-parallel
if($LASTEXITCODE){throw 'MAUI Windows workload failed'}
node Tools/LocalValidation512/generate.cjs --check
if($LASTEXITCODE){throw 'Rules bundle mismatch'}
$prior=Join-Path $env:RUNNER_TEMP "SchoolSetup-715-$arch.exe"
# These digests are from the same owner artifact build (run 47246132008).
$expected=if($arch -eq 'x86'){'76bf881b4dc125c43eb654b06759653f8f9a2ea66a55257fd502ed0a08016487'}else{'3a90db5bfd1a1a6f7e7d5c963a6bdb5100f5a49967cb752d2c39c65e26ee77b5'}
$output=[IO.File]::Create($prior)
try {
  foreach($index in 1..12){
    $name='SchoolSetup-715-{0}.exe.part{1:d2}' -f $arch,$index
    $part=[IO.File]::OpenRead((Join-Path $env:RUNNER_TEMP "school-prerequisites/$name"))
    try { $part.CopyTo($output) } finally { $part.Dispose() }
  }
} finally { $output.Dispose() }
if((Get-FileHash $prior).Hash -ne $expected){throw 'Released 715 dependency source digest mismatch'}
$cache=Join-Path $root 'artifacts/Base711'
$proc=Start-Process $prior -ArgumentList @('--extract-test',('"'+$cache+'"')) -Wait -PassThru
if($proc.ExitCode){throw "711 extraction $($proc.ExitCode)"}
$proc=Start-Process $prior -ArgumentList @('--verify-package',('"'+$cache+'"')) -Wait -PassThru
if($proc.ExitCode){throw "711 integrity check $($proc.ExitCode)"}
$licenses=Join-Path $root 'artifacts/SchoolSetup'
New-Item -ItemType Directory -Force $licenses,(Join-Path $root 'Dependencies') | Out-Null
Copy-Item "$cache/Dependencies/Node/LICENSE" "$licenses/NODE-LICENSE.txt"
Copy-Item "$cache/Dependencies/PostgreSQL/COPYRIGHT.txt" "$licenses/POSTGRESQL-COPYRIGHT.txt"
Move-Item "$cache/Dependencies/PostgreSQL" "$root/Dependencies/PostgreSQL"
$rid="win-$arch"
$platform=@()
if($arch -eq 'x86'){ $platform=@('-r',$rid,"-p:RuntimeIdentifierOverride=$rid",'-p:Platform=x86') }
dotnet publish SchoolManagement.Mobile.csproj -c Release @platform -p:SchoolDesktop=true -p:SchoolGenericBuild=true -p:UseSharedCompilation=false -p:DebugType=None -p:DebugSymbols=false -p:PublishReadyToRun=false -o artifacts/Build719/Windows -m:1 -nr:false
if($LASTEXITCODE){throw 'Client publish failed'}
dotnet publish ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj -c Release -r $rid --self-contained true -p:UseAppHost=true -p:IncludeHostedProvisioning489=false -p:Version=13.10.527 -o artifacts/Build719/Backend -m:1 -nr:false
if($LASTEXITCODE){throw 'Local Sync API publish failed'}
Push-Location Tools/Hybrid435/bridge
try {
 $env:GOOS='windows';$env:GOARCH=if($arch -eq 'x86'){'386'}else{'amd64'};$env:CGO_ENABLED='0'
 go build -trimpath -ldflags '-s -w' -o "../../../artifacts/Build719/school-bridge-windows-$arch.exe" .
 if($LASTEXITCODE){throw 'Network bridge build failed'}
}finally{Pop-Location}
if($arch -eq 'x64'){
 dotnet run --project Tests/SchoolSetup/Updates/Updates.csproj -c Release -- $root "$root/artifacts/Build719/Windows/SchoolManagement.Mobile.dll" "$root/artifacts/Build719/UpdateQA"
 if($LASTEXITCODE){throw 'Update and rollback checks failed'}
}
$env:PATH="$cache/Dependencies/Node;"+$env:PATH
$vpn=if($arch -eq 'x86'){'x86'}else{'amd64'}
./Tools/SchoolSetup/Build-Setup.ps1 -Architecture $arch -ReleaseNumber 719 -ClientDisplayVersion '13.10.527' -WindowsBuild artifacts/Build719/Windows -BackendBuild artifacts/Build719/Backend -PackageRoot artifacts/Build719/Offline -WebViewInstaller "artifacts/Base711/Dependencies/WebView2/MicrosoftEdgeWebView2RuntimeInstaller$($arch.ToUpperInvariant()).exe" -VcRuntimeInstaller "artifacts/Base711/Dependencies/VCRuntime/vc_redist.$arch.exe" -TailscaleInstaller "artifacts/Base711/Tools/SchoolSetup/Vpn/tailscale-setup-$vpn.msi" -BridgeBinary "artifacts/Build719/school-bridge-windows-$arch.exe"
if($LASTEXITCODE){throw 'Package validation failed'}
$exe=(Resolve-Path artifacts/Build719/Offline/Delivery/SchoolSetup.exe).Path
$install=Join-Path $env:RUNNER_TEMP School719
foreach($mode in @('--extract-test','--verify-package','--validate-install-files')){
 $p=Start-Process $exe -ArgumentList @($mode,('"'+$install+'"')) -Wait -PassThru
 if($p.ExitCode){throw "New package failed $mode"}
}
$release=Get-Content "$install/school-release.json" -Raw | ConvertFrom-Json
if($release.Architecture -ne $arch -or $release.Components.Client.Number -ne 719 -or $release.Components.Sync.Number -ne 719 -or $release.Components.Setup.Number -ne 719){throw 'Wrong installed component metadata'}
$shell=if($arch -eq 'x86'){"$env:WINDIR/SysWOW64/WindowsPowerShell/v1.0/powershell.exe"}else{"$env:WINDIR/System32/WindowsPowerShell/v1.0/powershell.exe"}
$runtime=Join-Path $install 'Tools/SchoolSetup/Runtime.ps1'
& $shell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $runtime -Action InstallFiles
if($LASTEXITCODE){throw 'Actual installation failed'}
$localIPv4 = foreach($adapter in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()){
 if($adapter.OperationalStatus -ne 'Up' -or $adapter.NetworkInterfaceType -eq 'Loopback'){continue}
 $properties=$adapter.GetIPProperties()
 $withGateway=@($properties.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' }).Count -gt 0
 foreach($entry in $properties.UnicastAddresses){
  if($entry.Address.AddressFamily -ne 'InterNetwork' -or [System.Net.IPAddress]::IsLoopback($entry.Address) -or $entry.Address.ToString().StartsWith('169.254.')){continue}
  [pscustomobject]@{IP=$entry.Address.ToString();Gateway=$withGateway}
 }
}
$ip=($localIPv4 | Sort-Object Gateway -Descending | Select-Object -First 1).IP
if(-not $ip){throw 'The Windows test runner has no usable IPv4 address for the school service.'}
& $shell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $runtime -Action PreparePending481 -SchoolId SCH-QATESTAB -LanIPv4 $ip
if($LASTEXITCODE){throw 'Actual school preparation and SQL migrations failed'}

