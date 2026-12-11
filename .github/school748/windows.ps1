param([int]$Release = 748, [int]$Previous = 743, [string]$DisplayVersion = "13.10.556")
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = Join-Path $env:RUNNER_TEMP "school$Release"
$dist = Join-Path $env:RUNNER_TEMP "school$Release-delivery"
$old = Join-Path $env:RUNNER_TEMP "baseline/SchoolSetup-$Previous-x64.exe"
New-Item -ItemType Directory -Path $root,$dist | Out-Null
Copy-Item "$env:GITHUB_WORKSPACE/$env:SCHOOL_APP/*" -Destination $root -Recurse
Set-Location $root
# The project packager enforces that all inputs belong to the staging directory.
$stagedOld = Join-Path $root "SchoolSetup-$Previous-x64.exe"
Move-Item -LiteralPath $old -Destination $stagedOld
$old = $stagedOld
dotnet workload install maui-windows --skip-manifest-update
$pub = Join-Path $root "artifacts/Build$Release"
$publishArgs = @('-c','Release','-r','win-x64','--self-contained','true','-m:1','-nr:false','-p:UseSharedCompilation=false','-p:DebugType=None','-p:DebugSymbols=false','-p:PublishReadyToRun=false')
dotnet publish SchoolManagement.Mobile.csproj @publishArgs -p:SchoolDesktop=true -p:SchoolGenericBuild=true -p:RuntimeIdentifierOverride=win-x64 -p:Platform=x64 -o "$pub/Windows"
dotnet publish ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj @publishArgs -p:UseAppHost=true -p:IncludeHostedProvisioning489=false -p:Version=$DisplayVersion -o "$pub/Backend"
dotnet publish Tools/SchoolSetup/SchoolSetup.csproj @publishArgs -o "$pub/Wizard"
dotnet publish Tools/SchoolSetup/BundleRefresh/BundleRefresh.csproj @publishArgs -o "$pub/Packager"
$env:GOOS='windows'
$env:GOARCH='amd64'
$env:CGO_ENABLED='0'
go -C "$root/Tools/Hybrid435/bridge" build -trimpath -ldflags '-s -w' -o "$pub/school-bridge-windows-x64.exe" .
dotnet run --project Tests/SchoolSetup/VerifyRelease/VerifyRelease.csproj -c Release -- $root "$pub/Windows/SchoolManagement.Mobile.dll"
$candidate = Join-Path $root "artifacts/SchoolSetup/Release$Release/Delivery/SchoolSetup.exe"
function RunSetup([string]$Exe, [string[]]$Arguments) {
    $info = [Diagnostics.ProcessStartInfo]::new($Exe)
    $info.UseShellExecute = $false
    foreach ($arg in $Arguments) { [void]$info.ArgumentList.Add($arg) }
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $p = [Diagnostics.Process]::Start($info)
    $p.WaitForExit()
    $timer.Stop()
    Write-Host ("Setup timing: {0} {1} {2} ms" -f ([IO.Path]::GetFileName($Exe)), $Arguments[0], $timer.ElapsedMilliseconds)
    if ($p.ExitCode -ne 0) { throw "Setup check failed ($($p.ExitCode)) $Arguments" }
}
RunSetup $old @('--verify-self-payload')
& "$pub/Packager/BundleRefresh.exe" --full $root $old "$pub/Windows" "$pub/Backend" "$pub/Wizard" $candidate $Release "$pub/school-bridge-windows-x64.exe"
RunSetup $candidate @('--verify-self-payload')
$fresh = Join-Path $env:RUNNER_TEMP "fresh$Release"
$upgrade = Join-Path $env:RUNNER_TEMP "upgrade$Previous"
RunSetup $candidate @('--extract-test',$fresh)
RunSetup $candidate @('--verify-package',$fresh)
RunSetup $candidate @('--validate-install-files',$fresh)
RunSetup $old @('--extract-test',$upgrade)
RunSetup $old @('--verify-package',$upgrade)
$marker = Join-Path $upgrade "Client/SchoolData/outbox-test-$Release.json"
New-Item (Split-Path $marker) -ItemType Directory -Force | Out-Null
Set-Content $marker '{"id":"synthetic-upgrade","status":"pending"}'
$hash = (Get-FileHash $marker).Hash
foreach ($attempt in 1..2) {
    RunSetup $candidate @('--update-application',$upgrade,'All')
    RunSetup $candidate @('--verify-package',$upgrade)
    if ((Get-FileHash $marker).Hash -ne $hash) { throw 'Pending local file changed' }
    $components = (Get-Content (Join-Path $upgrade 'school-release.json') -Raw | ConvertFrom-Json).Components
    foreach ($part in 'Client','Sync','Setup') { if ($components.$part.Number -ne $Release) { throw "Upgrade incomplete: $part" } }
}
Copy-Item $candidate "$dist/SchoolSetup-$Release-x64.exe"
$installerHash = (Get-FileHash $candidate).Hash
$installerHash | Set-Content "$dist/SHA256.txt"
"SchoolSetup-$Release-x64.exe SHA-256: $installerHash" | Out-File $env:GITHUB_STEP_SUMMARY -Append


$compiler = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe'
if (!(Test-Path $compiler)) { throw 'Inno Setup compiler unavailable' }
& $compiler "/DClientDir=$pub/Windows" "/DReleaseVersion=$DisplayVersion" "/O$dist" "$root/Tools/SchoolSetup/StaffClient/SchoolStaffClient.iss"
if ($LASTEXITCODE -ne 0) { throw 'Employee client packaging failed' }
$staffSetup = Join-Path $dist 'SchoolStaffClient-x64.exe'
$staffDir = Join-Path $env:RUNNER_TEMP "staff-workstation$Release"
$installArgs = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-',"/DIR=$staffDir")
RunSetup $staffSetup $installArgs
if (!(Test-Path "$staffDir/Client/SchoolManagement.Mobile.exe") -or (Test-Path "$staffDir/artifacts") -or (Test-Path "$staffDir/SchoolSetup.exe")) { throw 'Invalid employee install contents' }
foreach ($item in Get-ChildItem "$pub/Windows" -File -Recurse | Where-Object { $_.Extension -ne '.pdb' }) {
    $relative = [IO.Path]::GetRelativePath("$pub/Windows",$item.FullName)
    if ((Get-FileHash $item.FullName).Hash -ne (Get-FileHash (Join-Path "$staffDir/Client" $relative)).Hash) { throw "Employee client mismatch: $relative" }
}
$employeeData = New-Item -Type Directory -Force "$staffDir/Client/SchoolData"
$pending = Join-Path $employeeData 'pending-fixture.json'
Set-Content $pending '{"id":"pending-upgrade","state":"unsent"}'
$priorHash = (Get-FileHash $pending).Hash
RunSetup $staffSetup $installArgs
if ((Get-FileHash $pending).Hash -ne $priorHash) { throw 'Employee update changed the pending fixture' }
(Get-FileHash $staffSetup).Hash | Set-Content "$dist/StaffClient-SHA256.txt"
