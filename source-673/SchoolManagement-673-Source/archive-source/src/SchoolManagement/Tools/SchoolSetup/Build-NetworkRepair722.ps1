[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$OriginalInstaller,
 [Parameter(Mandatory=$true)][string]$OutputDirectory,
 [ValidateSet('x64','x86')][string]$Architecture='x64'
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$original=(Resolve-Path -LiteralPath $OriginalInstaller).Path
$delivery=[IO.Path]::GetFullPath($OutputDirectory)
if(Test-Path -LiteralPath $delivery){throw 'Choose a new delivery directory; a prior result must not be overwritten.'}
New-Item -ItemType Directory -Path $delivery | Out-Null
$reports=Join-Path $delivery 'Reports'
New-Item -ItemType Directory -Path $reports | Out-Null
$expected=if($Architecture -eq 'x64'){'0fc7429a12de53891ce718b6a1617e631ac8dc9ae8a54b375a0e2aac58eaa065'}else{'091702acde09aca4ccc3807189696cdc42c8064b4eec0bafc59b3dcacc018cde'}
if((Get-FileHash -LiteralPath $original -Algorithm SHA256).Hash.ToLowerInvariant() -cne $expected){throw 'The original 719 installer does not match the pinned successful Windows build.'}
$sourceCommit=(& git -C $root rev-parse HEAD).Trim()
if($LASTEXITCODE -ne 0 -or $sourceCommit -notmatch '^[a-f0-9]{40}$'){throw 'Cannot identify the committed source.'}
if($env:GITHUB_SHA -and $sourceCommit -cne $env:GITHUB_SHA){throw 'The checkout does not match this workflow run.'}
$work=Join-Path $root 'artifacts\SchoolSetup'
$payload=Join-Path $work 'Network722-OriginalPayload'
$repair=Join-Path $work 'Fix20261026'
$fixture=Join-Path $work 'SourceFree-Network722'
$smallFixture=Join-Path $work 'SourceFree-SmallNetwork722'
foreach($path in @($payload,$repair,$fixture,$smallFixture)){if(Test-Path -LiteralPath $path){throw ('Use a clean isolated build directory: '+$path)}}
New-Item -ItemType Directory -Force -Path $work | Out-Null
$script:checks=[Collections.Generic.List[object]]::new()
function Run722([string]$Name,[string]$File,[string[]]$Arguments,[int]$ExpectedExit=0){
 $info=[Diagnostics.ProcessStartInfo]::new($File)
 $info.WorkingDirectory=$root;$info.UseShellExecute=$false;$info.CreateNoWindow=$true
 $info.RedirectStandardOutput=$true;$info.RedirectStandardError=$true
 $info.StandardOutputEncoding=[Text.UTF8Encoding]::new($false)
 $info.StandardErrorEncoding=[Text.UTF8Encoding]::new($false)
 foreach($arg in $Arguments){[void]$info.ArgumentList.Add($arg)}
 $process=[Diagnostics.Process]::Start($info)
 if(!$process){throw ('Cannot start '+$Name)}
 try {
  $outTask=$process.StandardOutput.ReadToEndAsync();$errTask=$process.StandardError.ReadToEndAsync()
  $process.WaitForExit()
  $out=$outTask.GetAwaiter().GetResult();$err=$errTask.GetAwaiter().GetResult()
  [IO.File]::WriteAllText((Join-Path $reports ($Name+'.stdout.txt')),$out,[Text.UTF8Encoding]::new($false))
  [IO.File]::WriteAllText((Join-Path $reports ($Name+'.stderr.txt')),$err,[Text.UTF8Encoding]::new($false))
  if($out){Write-Host $out};if($err){Write-Host $err}
  $script:checks.Add([ordered]@{name=$Name;exitCode=$process.ExitCode;expectedExitCode=$ExpectedExit;passed=($process.ExitCode -eq $ExpectedExit)})
  if($process.ExitCode -ne $ExpectedExit){throw ("$Name failed with exit code $($process.ExitCode); expected $ExpectedExit.")}
  return $out
 } finally {$process.Dispose()}
}
function Check722([bool]$Condition,[string]$Name){
 $script:checks.Add([ordered]@{name=$Name;passed=$Condition})
 if(!$Condition){throw $Name}
 Write-Host ('PASS '+$Name)
}
function WriteSyntheticMarkers722([string]$FixtureRoot){
 foreach($relative in @('Client/SchoolData/school.db3','Client/SchoolData/outbox722.txt','artifacts/LocalHost435/SCH-QASETUP/bridge/school-connection.public.json','artifacts/LocalHost435/SCH-QASETUP/bridge/server-key.pem')){
  $file=Join-Path $FixtureRoot $relative
  New-Item -ItemType Directory -Force -Path (Split-Path $file) | Out-Null
  [IO.File]::WriteAllText($file,('SYNTHETIC QA MARKER ONLY - preserve '+$relative),[Text.UTF8Encoding]::new($false))
 }
}
function TestPendingApplicationGuard722([string]$Executable,[string]$FixtureRoot,[string]$Name){
 $marker=Join-Path $FixtureRoot 'application-update.pending'
 if(Test-Path -LiteralPath $marker){throw 'The isolated fixture unexpectedly already has an application update marker.'}
 $markerText='SYNTHETIC pending application update 722 - preserve the existing transaction'
 [IO.File]::WriteAllText($marker,$markerText,[Text.UTF8Encoding]::new($false))
 try {
  $before=@(Get-ChildItem -LiteralPath $FixtureRoot -File -Recurse | Sort-Object FullName | ForEach-Object { $_.FullName.Substring($FixtureRoot.Length+1)+' '+(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash })
  [void](Run722 $Name $Executable @('--update-setup-tools',$FixtureRoot) 1)
  $after=@(Get-ChildItem -LiteralPath $FixtureRoot -File -Recurse | Sort-Object FullName | ForEach-Object { $_.FullName.Substring($FixtureRoot.Length+1)+' '+(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash })
  Check722 (@(Compare-Object -ReferenceObject $before -DifferenceObject $after).Count -eq 0) ($Name+' preserves every file and the interrupted transaction marker')
 }finally{
  # Only remove the exact synthetic marker this regression itself created.
  if((Test-Path -LiteralPath $marker) -and [IO.File]::ReadAllText($marker) -ceq $markerText){Remove-Item -LiteralPath $marker}
 }
}
try {
 [void](Run722 'original-self-payload' $original @('--verify-self-payload'))
 [void](Run722 'extract-original' $original @('--extract-test',$payload))
 [void](Run722 'original-package' $original @('--verify-package',$payload))
 $priorRelease=Get-Content -LiteralPath (Join-Path $payload 'school-release.json') -Raw | ConvertFrom-Json
 Check722 ($priorRelease.Architecture -eq $Architecture -and $priorRelease.Components.Client.Number -eq 719 -and $priorRelease.Components.Sync.Number -eq 719) 'Original desktop and server are the verified 719 payload'
 [void](Run722 'installer-input-tests' 'dotnet' @('run','--project','Tests/SchoolSetup/Input/Input.csproj','-c','Release'))
 [void](Run722 'installation-location-tests' 'dotnet' @('run','--project','Tests/SchoolSetup/InstallationLocation453/InstallationLocation453.Tests.csproj','-c','Release','--',(Join-Path $work 'PathTests722')))
 [void](Run722 'network-engine-tests' 'dotnet' @('run','--project','Tools/SchoolSetup/NetworkTests722/NetworkTests722.csproj','-c','Release'))
 [void](Run722 'native-host-compatibility-tests' 'dotnet' @('run','--project','Tools/SchoolSetup/HostCompatibilityTests722/HostCompatibilityTests722.csproj','-c','Release'))
 if($Architecture -eq 'x64'){
  [void](Run722 'single-approval-update-rollback-tests' 'dotnet' @('run','--project','Tests/SchoolSetup/SingleApproval481/SingleApproval481.Tests.csproj','-c','Release','--',$root,(Join-Path $payload 'Client/SchoolManagement.Mobile.dll'),(Join-Path $work 'SingleApproval722')))
 }
 & (Join-Path $PSScriptRoot 'Build-SetupRepair.ps1') -Architecture $Architecture -PayloadDirectory $payload -OutputDirectory $repair
 if($LASTEXITCODE -ne 0){throw 'Installer-only packaging failed.'}
 $candidate=Join-Path $repair 'SchoolSetup.exe'
 $smallCandidate=Join-Path $repair 'SchoolSetup-Repair.exe'
 Check722 (Test-Path -LiteralPath $candidate -PathType Leaf) 'A complete repaired SchoolSetup.exe was built'
 Check722 (Test-Path -LiteralPath $smallCandidate -PathType Leaf) 'A separate installer-only repair executable was built'
 $shell=Join-Path $env:WINDIR 'System32/WindowsPowerShell/v1.0/powershell.exe'
 [void](Run722 'runtime-compatibility-fallback-tests' $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',(Join-Path $PSScriptRoot 'HostCompatibilityTests722/runtime722.ps1'),'-SetupExecutable',(Join-Path $payload 'SchoolSetup.exe')))
 Copy-Item -LiteralPath (Join-Path $repair 'INSTALLER_REPAIR_PRESERVATION722.json') -Destination $reports
 foreach($log in Get-ChildItem -LiteralPath $repair -Filter 'check-*.txt'){Copy-Item -LiteralPath $log.FullName -Destination $reports}
 [void](Run722 'candidate-network-loopback' $candidate @('--network-probe','127.0.0.1','LocalOnly'))
 [void](Run722 'loopback-rejected-as-lan' $candidate @('--network-probe','127.0.0.1','Lan') 1)
 [void](Run722 'public-address-rejected' $candidate @('--network-probe','203.0.113.1','Lan') 1)
 [void](Run722 'network-discovery' $candidate @('--network-discovery'))
 $lan=@(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop | Where-Object {
  $_.AddressState -eq 'Preferred' -and $_.IPAddress -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'
 } | Sort-Object InterfaceIndex | Select-Object -First 1)
 Check722 ($lan.Count -eq 1) 'The Windows runner exposes a real private IPv4 for bind and round-trip testing'
 [void](Run722 'candidate-network-lan' $candidate @('--network-probe',$lan[0].IPAddress,'Lan'))
 # Only this disposable extraction receives synthetic preservation markers.
 # No school is provisioned, admitted, authorized or connected by these tests.
 [void](Run722 'extract-update-fixture' $original @('--extract-test',$fixture))
 WriteSyntheticMarkers722 $fixture
 $env:SCHOOL_SETUP_TEST_FIXTURE=$fixture
 $env:SCHOOL_SETUP_TEST_EXE=$candidate
 TestPendingApplicationGuard722 $candidate $fixture 'full-repair-blocks-pending-application-update'
 [void](Run722 'real-installer-repair-and-preservation' 'node' @('--test','Tests/SchoolSetup/setup-repair.test.cjs'))
 if($Architecture -eq 'x64'){
  [void](Run722 'real-installer-integrity' 'node' @('--test','Tests/SchoolSetup/package-integrity.test.cjs'))
 }
 [void](Run722 'updated-fixture-package' $candidate @('--verify-package',$fixture))
 [void](Run722 'signed-prerequisite-validation' $candidate @('--validate-install-files',$fixture))
 [void](Run722 'actual-windows-runtime-preflight' $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',(Join-Path $payload 'Tools/SchoolSetup/Runtime.ps1'),'-Action','Preflight','-LanIPv4',$lan[0].IPAddress))
 Check722 (!(Test-Path -LiteralPath (Join-Path $payload 'artifacts/LocalHost435'))) 'The runtime preflight has not provisioned a school'
 [void](Run722 'wizard-ui-smoke' $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',(Join-Path $PSScriptRoot 'Test-NetworkWizard722.ps1'),'-Installer',$candidate,'-OutputDirectory',$reports,'-FreshTarget',(Join-Path $work 'NeverInstalled722')))
 # Exercise actual Windows prerequisite installation and a disposable pending
 # school. Never approve or start the school service, and never use a live school.
 $schoolId='SCH-NETTEST722'
 $serviceName='IntegratedSchool-'+$schoolId
 $installedSetup=Join-Path $payload 'SchoolSetup.exe'
 $expectedCommand='"'+$installedSetup+'" --service '+$schoolId
 $beforeService=Run722 'actual-install-service-absent' $installedSetup @('--setup-service-info',$serviceName) | ConvertFrom-Json
 Check722 (!$beforeService.Exists) 'The disposable school service does not already exist'
 try {
  [void](Run722 'actual-windows-install-files' $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',(Join-Path $payload 'Tools/SchoolSetup/Runtime.ps1'),'-Action','InstallFiles'))
  $script:actualWindowsFilesInstalled=$true
  [void](Run722 'actual-windows-prepare-pending-school' $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',(Join-Path $payload 'Tools/SchoolSetup/Runtime.ps1'),'-Action','PreparePending481','-SchoolId',$schoolId,'-LanIPv4',$lan[0].IPAddress))
  $prepared=Run722 'actual-install-pending-service' $installedSetup @('--setup-service-info',$serviceName) | ConvertFrom-Json
  Check722 ($prepared.Exists -and $prepared.PathName -ceq $expectedCommand -and $prepared.StartName -in @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service') -and $prepared.StartType -eq 3 -and $prepared.State -eq 'Stopped') 'Actual school initialization retains a stopped manual service under LocalService'
  foreach($relative in @('host.json','postgres-data/PG_VERSION','bridge/school-connection.public.json')){
   Check722 (Test-Path -LiteralPath (Join-Path $payload ('artifacts/LocalHost435/'+$schoolId+'/'+$relative)) -PathType Leaf) ('Actual synthetic school preparation produced '+$relative)
  }
  $script:syntheticSchoolPrepared=$true
 }finally{
  $cleanup=Run722 'actual-install-cleanup-check' $installedSetup @('--setup-service-info',$serviceName) | ConvertFrom-Json
  if($cleanup.Exists){
   if($cleanup.PathName -cne $expectedCommand -or $cleanup.State -ne 'Stopped' -or $cleanup.StartName -notin @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service')){throw 'Cleanup refused an unexpected service path, account or running state.'}
   [void](Run722 'remove-only-disposable-pending-service' 'sc.exe' @('delete',$serviceName))
  }
 }
 # Reconfirm the complete non-installer file set after real setup-tool updating.
 $baseline=Get-Content -LiteralPath (Join-Path $repair 'PayloadBefore/payload-manifest.json') -Raw | ConvertFrom-Json -AsHashtable
 $updated=Get-Content -LiteralPath (Join-Path $fixture 'payload-manifest.json') -Raw | ConvertFrom-Json -AsHashtable
 $allowed=@('SchoolSetup.exe','Tools/SchoolSetup/Runtime.ps1','Tools/SchoolSetup/README_AR.txt')
 Check722 ($baseline.Count -eq $updated.Count) 'Installer repair preserves the complete runtime file set'
 foreach($name in $baseline.Keys){
  if(!$updated.ContainsKey($name)){throw ('Missing payload entry after repair: '+$name)}
  if($name -notin $allowed -and $baseline[$name] -cne $updated[$name]){throw ('Non-installer runtime changed: '+$name)}
 }
 Check722 $true 'Every client, server, bridge, database-engine, migration and prerequisite byte is unchanged'
 # Reuse the existing unchanged repair regression suite on the SMALL executable
 # as well. The suite's fixed candidate path is swapped only inside this runner's
 # build output, then restored even if a check fails.
 [void](Run722 'extract-small-update-fixture' $original @('--extract-test',$smallFixture))
 WriteSyntheticMarkers722 $smallFixture
 $heldFull=Join-Path $repair 'SchoolSetup-full-held722.exe'
 Move-Item -LiteralPath $candidate -Destination $heldFull
 try {
  Copy-Item -LiteralPath $smallCandidate -Destination $candidate
  $env:SCHOOL_SETUP_TEST_FIXTURE=$smallFixture
  TestPendingApplicationGuard722 $candidate $smallFixture 'small-repair-blocks-pending-application-update'
  [void](Run722 'small-real-installer-repair-and-preservation' 'node' @('--test','Tests/SchoolSetup/setup-repair.test.cjs'))
 }finally{
  if(Test-Path -LiteralPath $candidate){Remove-Item -LiteralPath $candidate}
  Move-Item -LiteralPath $heldFull -Destination $candidate
  $env:SCHOOL_SETUP_TEST_FIXTURE=$fixture
 }
 [void](Run722 'small-updated-fixture-package' $smallCandidate @('--verify-package',$smallFixture))
 $final=Join-Path $delivery 'SchoolSetup.exe'
 Copy-Item -LiteralPath $candidate -Destination $final
 Copy-Item -LiteralPath $smallCandidate -Destination (Join-Path $delivery 'SchoolSetup-Repair.exe')
 Copy-Item -LiteralPath (Join-Path $repair 'SchoolSetup-Repair.sha256') -Destination $delivery
 $hash=(Get-FileHash -LiteralPath $final -Algorithm SHA256).Hash.ToLowerInvariant()
 [IO.File]::WriteAllText((Join-Path $delivery 'SchoolSetup.sha256'),($hash+'  SchoolSetup.exe'+[Environment]::NewLine),[Text.UTF8Encoding]::new($false))
 $script:completed=$true
} finally {
 $report=[ordered]@{
  format=1;installerRepair=722;sourceCommit=$sourceCommit;sourceBase721='bd364fb1ee14d8c9f053175e10dc40cd17b5f637'
  architecture=$Architecture;originalInstallerSha256=$expected;originalInstallerBuildRun=47385020538
  desktopComponent=719;syncComponent=719;clientAndServerRebuilt=$false
  completed=($script:completed -eq $true);checks=$script:checks.ToArray();productionReady=$false
  realWindowsRunner=$true;productionSchoolTouched=$false
  actualWindowsFilesInstalled=($script:actualWindowsFilesInstalled -eq $true)
  actualSyntheticSchoolPrepared=($script:syntheticSchoolPrepared -eq $true)
  actualSchoolServiceStarted=$false;actualSchoolApproved=$false
  notExecuted=@('Winlator or Wine installation/update on Android','Connection from another physical Wi-Fi device','Two-way school synchronization','Actual hosted-school synchronization','One-gigabyte backup restore in the main application')
  localMode='LocalOnly is offline application use. A loopback socket probe does not start the school sync server.'
 }
 if(Test-Path -LiteralPath (Join-Path $delivery 'SchoolSetup.exe')){$report.installerSha256=(Get-FileHash -LiteralPath (Join-Path $delivery 'SchoolSetup.exe') -Algorithm SHA256).Hash.ToLowerInvariant()}
 if(Test-Path -LiteralPath (Join-Path $delivery 'SchoolSetup-Repair.exe')){$report.smallRepairSha256=(Get-FileHash -LiteralPath (Join-Path $delivery 'SchoolSetup-Repair.exe') -Algorithm SHA256).Hash.ToLowerInvariant()}
 [IO.File]::WriteAllText((Join-Path $reports 'NETWORK_REPAIR722_REPORT.json'),($report|ConvertTo-Json -Depth 8),[Text.UTF8Encoding]::new($false))
}
