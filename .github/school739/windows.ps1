$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = Join-Path $env:RUNNER_TEMP 'school739'
$dist = Join-Path $env:RUNNER_TEMP 'school739-delivery'
$old = Join-Path $env:RUNNER_TEMP 'baseline/SchoolSetup-737-x64.exe'
if ((Get-FileHash $old).Hash -ne 'b49282bd833651672ece18ff15a81eaae4dd2921a9377169fa3d5726b3862b2b') { throw 'Wrong 737 installer' }
New-Item -ItemType Directory -Path $root,$dist | Out-Null
Copy-Item "$env:GITHUB_WORKSPACE/$env:SCHOOL_APP/*" -Destination $root -Recurse
Set-Location $root
# The project packager enforces that all inputs belong to the staging directory.
$stagedOld = Join-Path $root 'SchoolSetup-737-x64.exe'
Move-Item -LiteralPath $old -Destination $stagedOld
$old = $stagedOld
dotnet workload install maui-windows --skip-manifest-update
$pub = Join-Path $root 'artifacts/Build739'
$args739 = @('-c','Release','-r','win-x64','--self-contained','true','-m:1','-nr:false','-p:UseSharedCompilation=false','-p:DebugType=None','-p:DebugSymbols=false','-p:PublishReadyToRun=false')
dotnet publish SchoolManagement.Mobile.csproj @args739 -p:SchoolDesktop=true -p:SchoolGenericBuild=true -p:RuntimeIdentifierOverride=win-x64 -p:Platform=x64 -o "$pub/Windows"
dotnet publish ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj @args739 -p:UseAppHost=true -p:IncludeHostedProvisioning489=false -p:Version=13.10.547 -o "$pub/Backend"
dotnet publish Tools/SchoolSetup/SchoolSetup.csproj @args739 -o "$pub/Wizard"
dotnet publish Tools/SchoolSetup/BundleRefresh/BundleRefresh.csproj @args739 -o "$pub/Packager"
$env:GOOS='windows'
$env:GOARCH='amd64'
$env:CGO_ENABLED='0'
go -C "$root/Tools/Hybrid435/bridge" build -trimpath -ldflags '-s -w' -o "$pub/school-bridge-windows-x64.exe" .
dotnet run --project Tests/SchoolSetup/VerifyRelease/VerifyRelease.csproj -c Release -- $root "$pub/Windows/SchoolManagement.Mobile.dll"
$candidate = Join-Path $root 'artifacts/SchoolSetup/Release739/Delivery/SchoolSetup.exe'
function RunSetup([string]$Exe, [string[]]$Arguments) {
    $info = [Diagnostics.ProcessStartInfo]::new($Exe)
    $info.UseShellExecute = $false
    foreach ($arg in $Arguments) { [void]$info.ArgumentList.Add($arg) }
    $p = [Diagnostics.Process]::Start($info)
    $p.WaitForExit()
    if ($p.ExitCode -ne 0) { throw "Setup check failed ($($p.ExitCode)) $Arguments" }
}
RunSetup $old @('--verify-self-payload')
& "$pub/Packager/BundleRefresh.exe" --full $root $old "$pub/Windows" "$pub/Backend" "$pub/Wizard" $candidate 739 "$pub/school-bridge-windows-x64.exe"
RunSetup $candidate @('--verify-self-payload')
$fresh = Join-Path $env:RUNNER_TEMP 'fresh739'
$upgrade = Join-Path $env:RUNNER_TEMP 'upgrade737'
RunSetup $candidate @('--extract-test',$fresh)
RunSetup $candidate @('--verify-package',$fresh)
RunSetup $candidate @('--validate-install-files',$fresh)
RunSetup $old @('--extract-test',$upgrade)
RunSetup $old @('--verify-package',$upgrade)
$marker = Join-Path $upgrade 'Client/SchoolData/outbox-test-739.json'
New-Item (Split-Path $marker) -ItemType Directory -Force | Out-Null
Set-Content $marker '{"id":"synthetic-739","status":"pending"}'
$hash = (Get-FileHash $marker).Hash
foreach ($attempt in 1..2) {
    RunSetup $candidate @('--update-application',$upgrade,'All')
    RunSetup $candidate @('--verify-package',$upgrade)
    if ((Get-FileHash $marker).Hash -ne $hash) { throw 'Pending local file changed' }
    $components = (Get-Content (Join-Path $upgrade 'school-release.json') -Raw | ConvertFrom-Json).Components
    foreach ($part in 'Client','Sync','Setup') { if ($components.$part.Number -ne 739) { throw "Upgrade incomplete: $part" } }
}
Copy-Item $candidate "$dist/SchoolSetup-739-x64.exe"
(Get-FileHash $candidate).Hash | Set-Content "$dist/SHA256.txt"
