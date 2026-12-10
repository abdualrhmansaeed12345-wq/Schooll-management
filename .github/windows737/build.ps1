[CmdletBinding()]
param([ValidateSet('737','738')][int]$PackageRevision=737)
# The client remains737. Only the Windows installer component sequence advances.
$isRevision738=$PackageRevision -eq 738
$proofType=if($isRevision738){'windows737-package738-from-verified734-and737-v1'}else{'windows737-from-verified734-carrier-v1'}
# Separate737 build from exact saved734; the historical722/732 workflow is unchanged.
$ErrorActionPreference='Stop'
$inputs=Get-Content -LiteralPath (Join-Path $PSScriptRoot '../school725/inputs.json') -Raw | ConvertFrom-Json
$releaseCode=[int]$inputs.versionCode
$expectedVersion=[string]$inputs.versionName
if($releaseCode -lt 723 -or $expectedVersion -notmatch '^\d+\.\d+\.\d+$' -or $inputs.applicationId -cne 'com.alhumairi.schoolmanagement'){throw 'Invalid reviewed release identity.'}
if($inputs.applicationTree -notmatch '^[a-f0-9]{40}$'){throw 'The reviewed application tree must be pinned.'}
$arch=$env:SCHOOL_ARCH
if($arch -cne 'x64' -or $releaseCode -ne 737 -or $expectedVersion -cne '13.10.545'){throw 'This carrier contract is737 /13.10.545 x64 only.'}
if($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:GITHUB_ACTIONS -ne 'true'){throw 'This carrier build requires a disposable GitHub-hosted Windows runner.'}
$source=(& git -C $env:GITHUB_WORKSPACE rev-parse HEAD).Trim()
if($LASTEXITCODE -or $source -cne $env:GITHUB_SHA){throw 'The build checkout differs from the workflow source.'}
$appTree=(& git -C $env:GITHUB_WORKSPACE rev-parse ($source+':'+$env:SCHOOL_APP)).Trim()
if($LASTEXITCODE -or $appTree -cne $env:SCHOOL_EXPECTED_APP_TREE -or $appTree -cne $inputs.applicationTree){throw 'The application tree differs from the frozen reviewed737 source.'}
$checkout=Join-Path $env:GITHUB_WORKSPACE $env:SCHOOL_APP
$root=Join-Path $env:RUNNER_TEMP 'windows737-source'
$delivery=Join-Path $env:RUNNER_TEMP 'windows737-delivery'
if((Test-Path -LiteralPath $root) -or (Test-Path -LiteralPath $delivery)){throw 'Use a clean isolated build; existing outputs must not be overwritten.'}
New-Item -ItemType Directory -Path $root,$delivery | Out-Null
$reports=Join-Path $delivery 'Reports'
$privateLogs=Join-Path $env:RUNNER_TEMP 'windows737-private-logs'
New-Item -ItemType Directory -Path $reports,$privateLogs | Out-Null
& robocopy $checkout $root /E /XD bin obj artifacts .git /NFL /NDL /NJH /NJS /NP | Out-Null
if($LASTEXITCODE -ge 8){throw 'Failed to stage the complete reviewed application.'}
# Robocopy uses 1-7 for successful copies. Clear only that accepted native status:
# later Run725 calls check Process.ExitCode and throw on every unexpected result,
# while the Actions PowerShell wrapper would otherwise return this stale code.
$global:LASTEXITCODE=0
Set-Location $root
$project=[xml](Get-Content -LiteralPath (Join-Path $root 'SchoolManagement.Mobile.csproj') -Raw)
$version=[string]($project.Project.PropertyGroup.ApplicationDisplayVersion | Where-Object {$_} | Select-Object -First 1)
$number=[string]($project.Project.PropertyGroup.ApplicationVersion | Where-Object {$_} | Select-Object -First 1)
$appId=[string]($project.Project.PropertyGroup.ApplicationId | Where-Object {$_ -eq 'com.alhumairi.schoolmanagement'} | Select-Object -First 1)
if($number -cne [string]$releaseCode -or $version -cne $expectedVersion -or $appId -cne 'com.alhumairi.schoolmanagement'){throw 'Unexpected application version or identity.'}
$carrierDirectory=Join-Path $env:RUNNER_TEMP 'windows737-carrier'
$carrierProofPath=Join-Path $reports 'CARRIER734_INPUTS737.json'
$carrierJson=& python (Join-Path $PSScriptRoot 'carrier737.py') verify-local --directory $carrierDirectory --output $carrierProofPath
if($LASTEXITCODE){throw 'The recovered734 carrier or its verified transfer differs.'}
$carrier=$carrierJson | ConvertFrom-Json
if(!$carrier.exactCarrierVerified -or $carrier.release -ne 734 -or $carrier.architecture -cne 'x64'){throw 'Only the verified734 carrier may enter this737 build.'}
$expected=[string]$carrier.sha256
$download=Join-Path $carrierDirectory $carrier.filename
$previousInput=$carrier
$previousRelease=734
$previousLabel='previous734'
$previousExpected=$expected
$previousDownload=$download
if($isRevision738){
 $interimDirectory=Join-Path $env:RUNNER_TEMP 'windows738-interim737'
 $interimJson=& python -B (Join-Path $PSScriptRoot '../windows738/baseline737.py') verify-local --directory $interimDirectory --output (Join-Path $reports 'INTERIM737_INPUTS.json')
 if($LASTEXITCODE){throw 'The exact previously delivered interim737 installer is required.'}
 $previousInput=$interimJson | ConvertFrom-Json
 if(!$previousInput.exactInterimVerified -or $previousInput.release -ne 737 -or $previousInput.displayVersion -cne $version -or $previousInput.architecture -cne $arch){throw 'Wrong interim737 package identity.'}
 $previousRelease=737
 $previousLabel='previous737f7'
 $previousExpected=$previousInput.sha256
 $previousDownload=Join-Path $interimDirectory $previousInput.filename
}
$area=Join-Path $root 'artifacts/SchoolSetup'
New-Item -ItemType Directory -Path $area | Out-Null
$original=Join-Path $area 'SchoolSetup-734-carrier.exe'
Copy-Item -LiteralPath $download -Destination $original
$fresh=Join-Path $area 'Windows737-Fresh'
$upgrade=Join-Path $area 'Windows737-CarrierTransaction'
$publish=Join-Path $root 'artifacts/Build725'
$candidate=Join-Path $area ("Release$PackageRevision/Delivery/SchoolSetup.exe")
$script:checks=[Collections.Generic.List[object]]::new()
$script:preparedServices=[Collections.Generic.List[object]]::new()
$script:completed=$false
$script:previousUpgrade=$null

function Run725([string]$Name,[string]$File,[string[]]$Arguments,[int]$ExpectedExit=0,[switch]$Private){
 $info=[Diagnostics.ProcessStartInfo]::new($File)
 $info.WorkingDirectory=$root;$info.UseShellExecute=$false;$info.CreateNoWindow=$true
 $info.RedirectStandardOutput=$true;$info.RedirectStandardError=$true
 $info.StandardOutputEncoding=[Text.UTF8Encoding]::new($false);$info.StandardErrorEncoding=[Text.UTF8Encoding]::new($false)
 foreach($arg in $Arguments){[void]$info.ArgumentList.Add($arg)}
 $process=[Diagnostics.Process]::Start($info)
 if(!$process){throw ('Cannot start '+$Name)}
 try {
  $outTask=$process.StandardOutput.ReadToEndAsync();$errTask=$process.StandardError.ReadToEndAsync()
  if(!$process.WaitForExit(30*60*1000)){try{$process.Kill($true)}finally{throw ($Name+' exceeded the bounded build/check deadline.')}}
  $out=$outTask.GetAwaiter().GetResult();$err=$errTask.GetAwaiter().GetResult()
  $logRoot=if($Private){$privateLogs}else{$reports}
  [IO.File]::WriteAllText((Join-Path $logRoot ($Name+'.stdout.txt')),$out,[Text.UTF8Encoding]::new($false))
  [IO.File]::WriteAllText((Join-Path $logRoot ($Name+'.stderr.txt')),$err,[Text.UTF8Encoding]::new($false))
  if(!$Private){if($out){Write-Host $out};if($err){Write-Host $err}}
  $script:checks.Add([ordered]@{name=$Name;exitCode=$process.ExitCode;expectedExitCode=$ExpectedExit;passed=($process.ExitCode -eq $ExpectedExit)})
  if($process.ExitCode -ne $ExpectedExit){throw ("$Name failed with exit code $($process.ExitCode); expected $ExpectedExit.")}
  return $out
 } finally {$process.Dispose()}
}
function Check725([bool]$Condition,[string]$Name){
 $script:checks.Add([ordered]@{name=$Name;passed=$Condition})
 if(!$Condition){throw $Name}
 Write-Host ('PASS '+$Name)
}
function FileHash725([string]$Path){return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()}
function Files725([string]$Directory,[switch]$Unmanaged){
 $known=if($Unmanaged){Get-Content -LiteralPath (Join-Path $Directory 'payload-manifest.json') -Raw | ConvertFrom-Json -AsHashtable}else{@{}}
 $map=@{}
 foreach($file in Get-ChildItem -LiteralPath $Directory -Recurse -File){
  $rel=$file.FullName.Substring($Directory.Length+1).Replace('\','/')
  if($Unmanaged -and ($known.ContainsKey($rel) -or $rel -eq 'payload-manifest.json' -or $rel.StartsWith('UpdateBackups/'))){continue}
  $map[$rel]=FileHash725 $file.FullName
 }
 return $map
}
function SameFiles725([hashtable]$Before,[hashtable]$After,[string]$Name){
 Check725 ($Before.Count -eq $After.Count) ($Name+' file count')
 foreach($key in $Before.Keys){if(!$After.ContainsKey($key) -or $Before[$key] -cne $After[$key]){throw ($Name+' changed a preserved path: '+$key)}}
 Check725 $true $Name
}
function Signature725([string]$Path){
 $signature=Get-AuthenticodeSignature -LiteralPath $Path
 return [ordered]@{status=[string]$signature.Status;certificateThumbprint=if($signature.SignerCertificate){$signature.SignerCertificate.Thumbprint}else{$null}}
}
function CheckComponents725([string]$Directory){
 $release=Get-Content -LiteralPath (Join-Path $Directory 'school-release.json') -Raw | ConvertFrom-Json
 Check725 ($release.Architecture -eq $arch -and $release.Format -eq 1 -and $release.Compatibility -eq 1) 'Original release format and selected architecture retained'
 foreach($part in @('Client','Sync','Setup')){Check725 ($release.Components.$part.Number -eq $PackageRevision) ('Installed '+$part+' component is'+$PackageRevision)}
 Check725 ($release.Components.Client.Version -eq $version) 'Installed client display version matches compiled source'
 foreach($pair in @(@('Client/SchoolManagement.Mobile.dll','Windows/SchoolManagement.Mobile.dll'),@('artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll','Backend/SchoolManagement.SyncApi.dll'),@('SchoolSetup.exe','Wizard/SchoolSetup.exe'),@("DistributionTools/school-bridge-windows-$arch.exe","school-bridge-windows-$arch.exe"))){
  Check725 ((FileHash725 (Join-Path $Directory $pair[0])) -ceq (FileHash725 (Join-Path $publish $pair[1]))) ('Installed current build matches '+$pair[0])
 }
}
function PreparePending725([string]$Directory,[string]$School,[string]$Name){
 $setup=Join-Path $Directory 'SchoolSetup.exe'
 $service='IntegratedSchool-'+$School
 $command='"'+$setup+'" --service '+$School
 $before=Run725 ($Name+'-service-absent') $setup @('--setup-service-info',$service) | ConvertFrom-Json
 Check725 (!$before.Exists) ($Name+' disposable service is initially absent')
 $script:preparedServices.Add([ordered]@{setup=$setup;service=$service;command=$command})
 $runtime=Join-Path $Directory 'Tools/SchoolSetup/Runtime.ps1'
 [void](Run725 ($Name+'-install-files') $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$runtime,'-Action','InstallFiles'))
 [void](Run725 ($Name+'-prepare-school') $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$runtime,'-Action','PreparePending481','-SchoolId',$School,'-LanIPv4',$lan) -Private)
 $state=Run725 ($Name+'-pending-service') $setup @('--setup-service-info',$service) | ConvertFrom-Json
 Check725 ($state.Exists -and $state.PathName -ceq $command -and $state.StartName -in @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service') -and $state.StartType -eq 3 -and $state.State -eq 'Stopped') ($Name+' service remains manual, stopped and awaiting real approval')
 foreach($relative in @('host.json','postgres-data/PG_VERSION','bridge/school-connection.public.json')){
  Check725 (Test-Path -LiteralPath (Join-Path $Directory ('artifacts/LocalHost435/'+$School+'/'+$relative)) -PathType Leaf) ($Name+' has actual synthetic '+$relative)
 }
}

function CheckInterim738([string]$Directory,[string]$Label){
 $old=Get-Content -LiteralPath (Join-Path $Directory 'school-release.json') -Raw | ConvertFrom-Json
 Check725 ($old.Components.Client.Version -ceq $version -and $old.Components.Client.Number -eq 737) ($Label+' keeps the same application version')
 $oldHash=FileHash725 (Join-Path $Directory 'Client/SchoolManagement.Mobile.dll')
 Check725 ($oldHash -ceq $previousInput.clientSha256 -and $oldHash -cne $compiled.client.sha256) ($Label+' starts with the exact distinct f7 client bytes')
}
function VerifyPreviousReleaseUpgrade {
 $directory=Join-Path $area ("Windows$PackageRevision-UpgradeFrom$previousRelease")
 if(Test-Path -LiteralPath $directory){throw 'The prior release upgrade fixture already exists.'}
 if($isRevision738 -and (FileHash725 $previousDownload) -cne $previousExpected){throw 'The f7 baseline changed before CLI verification.'}
 [void](Run725 ($previousLabel+'-self-payload') $previousDownload @('--verify-self-payload'))
 [void](Run725 ($previousLabel+'-extract') $previousDownload @('--extract-test',$directory))
 [void](Run725 ($previousLabel+'-package') $previousDownload @('--verify-package',$directory))
 $oldRelease=Get-Content -LiteralPath (Join-Path $directory 'school-release.json') -Raw | ConvertFrom-Json
 Check725 ($oldRelease.Architecture -ceq $arch) 'Previously delivered architecture matches the selected installer'
 foreach($component in @('Client','Sync','Setup')){Check725 ($oldRelease.Components.$component.Number -eq $previousRelease) ("Previously delivered $component really is$previousRelease")}
 if($isRevision738){
  Check725 ((FileHash725 $previousDownload) -ceq $previousExpected) 'The CLI baseline is the exact previously delivered f7 EXE'
  CheckInterim738 $directory 'CLI737'
 }
 # School codes exclude 0 and 1; the fixture identity must not follow release numbers.
 PreparePending725 $directory 'SCH-PRVTEST' $previousLabel
 foreach($relative in @('Client/SchoolData/school731.db3','Client/SchoolData/outbox731.json','Client/SchoolData/selected-school731.json','Client/SchoolData/manager-authorization731.txt','Client/SchoolData/attachment731.bin')){
  $file=Join-Path $directory $relative
  if(Test-Path -LiteralPath $file){throw 'A previous release preservation marker would overwrite an existing file.'}
  New-Item -ItemType Directory -Force -Path (Split-Path $file) | Out-Null
  [IO.File]::WriteAllBytes($file,[Security.Cryptography.RandomNumberGenerator]::GetBytes(1024))
 }
 $before=Files725 $directory -Unmanaged
 [void](Run725 ("actual$previousRelease-to-current-all-component-update") $candidate @('--update-application',$directory,'All'))
 SameFiles725 $before (Files725 $directory -Unmanaged) 'Previous release upgrade preserves synthetic data, outbox markers, host identity, certificates and authorization files'
 CheckComponents725 $directory
 [void](Run725 ("actual$previousRelease-upgraded-package-verification") $candidate @('--verify-package',$directory))
 $backupCount=@(Get-ChildItem -LiteralPath (Join-Path $directory 'UpdateBackups') -Directory).Count
 if($isRevision738){
  Check725 ($backupCount -eq 1 -and !(Test-Path -LiteralPath (Join-Path $directory 'application-update.pending'))) 'CLI737 retains one completed rollback transaction'
 }
 [void](Run725 ("actual$previousRelease-identical-current-update-is-idempotent") $candidate @('--update-application',$directory,'All'))
 Check725 (@(Get-ChildItem -LiteralPath (Join-Path $directory 'UpdateBackups') -Directory).Count -eq $backupCount) 'Repeated current update creates no extra replacement transaction'
 SameFiles725 $before (Files725 $directory -Unmanaged) 'Repeated current update preserves all unmanaged school files'
 $state=Run725 ("actual$previousRelease-upgraded-pending-service") (Join-Path $directory 'SchoolSetup.exe') @('--setup-service-info','IntegratedSchool-SCH-PRVTEST') | ConvertFrom-Json
 $command='"'+(Join-Path $directory 'SchoolSetup.exe')+'" --service SCH-PRVTEST'
 Check725 ($state.PathName -ceq $command -and $state.State -eq 'Stopped' -and $state.StartType -eq 3 -and $state.StartName -in @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service')) 'Previous release upgrade does not grant device approval or start the pending service'
 [void](Run725 ('remove-'+$previousLabel+'-owned-pending-service') 'sc.exe' @('delete','IntegratedSchool-SCH-PRVTEST'))
 $removed=Run725 ($previousLabel+'-service-removal-confirmed') (Join-Path $directory 'SchoolSetup.exe') @('--setup-service-info','IntegratedSchool-SCH-PRVTEST') | ConvertFrom-Json
 Check725 (!$removed.Exists) 'The previous release disposable service is absent before fresh-school preparation'
 $script:previousUpgrade=[ordered]@{release=$previousRelease;run=$previousInput.run;sourceCommit=$previousInput.sourceCommit;applicationTree=$previousInput.applicationTree;installerSha256=$previousExpected;architecture=$arch;passed=$true;allComponentsUpdated=$true;idempotent=$true;serviceRemainsUnapproved=$true;exactUnmanagedFilesPreserved=$before.Count;syntheticMarkersOnly=$true}
 if($isRevision738){
  $script:previousUpgrade['beforeClientSha256']=$previousInput.clientSha256
  $script:previousUpgrade['afterClientSha256']=FileHash725 (Join-Path $directory 'Client/SchoolManagement.Mobile.dll')
  $script:previousUpgrade['rollbackTransactions']=$backupCount
  $script:previousUpgrade['packageRevision']=$PackageRevision
 }
}

try {
 [void](Run725 'install-maui-windows' 'dotnet' @('workload','install','maui-windows','--skip-manifest-update','--disable-parallel'))
 [void](Run725 'generated-business-rules-match' 'node' @('Tools/LocalValidation512/generate.cjs','--check'))
 [void](Run725 'carrier734-self-payload' $original @('--verify-self-payload'))
 [void](Run725 'carrier734-extract' $original @('--extract-test',$upgrade))
 [void](Run725 'carrier734-package' $original @('--verify-package',$upgrade))
 $baseRelease=Get-Content -LiteralPath (Join-Path $upgrade 'school-release.json') -Raw | ConvertFrom-Json
 Check725 ($baseRelease.Architecture -ceq 'x64' -and $baseRelease.Components.Client.Number -eq 734 -and $baseRelease.Components.Sync.Number -eq 734 -and $baseRelease.Components.Setup.Number -eq 734) 'Exact recovered734 carrier has734 client, server and setup components'
 $baseManifest=Get-Content -LiteralPath (Join-Path $upgrade 'payload-manifest.json') -Raw | ConvertFrom-Json -AsHashtable
 $baseSignature=Signature725 $original
 Check725 ($baseSignature.status -ceq 'NotSigned' -and $null -eq $baseSignature.certificateThumbprint) 'Recovered734 Authenticode status matches its recorded NotSigned identity'
 $rid='win-'+$arch
 $common=@('-c','Release','-r',$rid,'--self-contained','true','-p:UseSharedCompilation=false','-p:DebugType=None','-p:DebugSymbols=false','-p:PublishReadyToRun=false','-m:1','-nr:false')
 $desktop=@('publish','SchoolManagement.Mobile.csproj')+$common+@('-p:SchoolDesktop=true','-p:SchoolGenericBuild=true',('-p:RuntimeIdentifierOverride='+$rid),('-p:Platform='+$arch),'-o',(Join-Path $publish 'Windows'))
 [void](Run725 'publish-current-desktop725' 'dotnet' $desktop)
 $backend=@('publish','ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj')+$common+@('-p:UseAppHost=true','-p:IncludeHostedProvisioning489=false',('-p:Version='+$version),('-p:InformationalVersion='+$version+'+'+$source),'-p:IncludeSourceRevisionInInformationalVersion=false','-o',(Join-Path $publish 'Backend'))
 [void](Run725 'publish-current-server725' 'dotnet' $backend)
 [void](Run725 'publish-current-setup725' 'dotnet' (@('publish','Tools/SchoolSetup/SchoolSetup.csproj')+$common+@('-o',(Join-Path $publish 'Wizard'))))
 $env:GOOS='windows';$env:GOARCH=if($arch -eq 'x86'){'386'}else{'amd64'};$env:CGO_ENABLED='0'
 Push-Location 'Tools/Hybrid435/bridge'
 try {
  # Run725 normally uses the application directory; Go receives an explicit module working directory.
  [void](Run725 'publish-current-network-bridge' 'go' @('-C',(Join-Path $root 'Tools/Hybrid435/bridge'),'build','-trimpath','-ldflags','-s -w','-o',(Join-Path $publish ("school-bridge-windows-$arch.exe")),'.'))
 } finally {Pop-Location}
 [void](Run725 'desktop-exact-compiled-resources' 'dotnet' @('run','--project','Tests/SchoolSetup/VerifyRelease/VerifyRelease.csproj','-c','Release','--',$root,(Join-Path $publish 'Windows/SchoolManagement.Mobile.dll')))
 $metadata=Run725 'compiled-component-identity' 'dotnet' @('run','--project',(Join-Path $env:GITHUB_WORKSPACE '.github/windows725/Inspect/Inspect.csproj'),'-c','Release','--',(Join-Path $publish 'Windows/SchoolManagement.Mobile.dll'),(Join-Path $publish 'Backend/SchoolManagement.SyncApi.dll'),$version,$source)
 # dotnet emits build text before the single JSON evidence line.
 $compiled=($metadata -split '\r?\n' | Where-Object {$_ -match '^\{"format":1,'} | Select-Object -Last 1) | ConvertFrom-Json
 Check725 ($compiled.actualCompiledMetadataVerified -eq $true) 'Actual compiled client725 and server725 metadata verified'
 [IO.File]::WriteAllText((Join-Path $reports 'COMPILED_COMPONENTS737.json'),($compiled | ConvertTo-Json -Depth 12),[Text.UTF8Encoding]::new($false))
 [void](Run725 'publish-matching-architecture-packager' 'dotnet' (@('publish','Tools/SchoolSetup/BundleRefresh/BundleRefresh.csproj')+$common+@('-o',(Join-Path $publish 'Packager'))))
 $packager=Join-Path $publish 'Packager/BundleRefresh.exe'
 [void](Run725 'full-current-package-retaining-only-prerequisites' $packager @('--full',$root,$original,(Join-Path $publish 'Windows'),(Join-Path $publish 'Backend'),(Join-Path $publish 'Wizard'),$candidate,([string]$PackageRevision),(Join-Path $publish ("school-bridge-windows-$arch.exe"))))
 Copy-Item -LiteralPath (Join-Path $area ("Release$PackageRevision/FULL_PACKAGE_BUILD462.json")) -Destination $reports
 [void](Run725 'candidate725-self-payload' $candidate @('--verify-self-payload'))
 [void](Run725 'candidate725-fresh-extract' $candidate @('--extract-test',$fresh))
 [void](Run725 'candidate725-fresh-package' $candidate @('--verify-package',$fresh))
 [void](Run725 'candidate725-signed-prerequisites-and-runtime' $candidate @('--validate-install-files',$fresh))
 CheckComponents725 $fresh
 $newManifest=Get-Content -LiteralPath (Join-Path $fresh 'payload-manifest.json') -Raw | ConvertFrom-Json -AsHashtable
 $basePreserved=@{};$newPreserved=@{}
 foreach($key in $baseManifest.Keys){if($key.StartsWith('Dependencies/') -or $key.StartsWith('Tools/SchoolSetup/Vpn/') -or $key.EndsWith('.sql')){$basePreserved[$key]=$baseManifest[$key]}}
 foreach($key in $newManifest.Keys){if($key.StartsWith('Dependencies/') -or $key.StartsWith('Tools/SchoolSetup/Vpn/') -or $key.EndsWith('.sql')){$newPreserved[$key]=$newManifest[$key]}}
 SameFiles725 $basePreserved $newPreserved 'Exact734 carrier prerequisites, VPN installer and SQL are preserved'
 $candidateSignature=Signature725 $candidate
 if($baseSignature.status -eq 'Valid'){
  Check725 ($candidateSignature.status -eq 'Valid' -and $candidateSignature.certificateThumbprint -ceq $baseSignature.certificateThumbprint) 'Existing valid Windows publisher certificate preserved'
 }
 $wizardFixture=Join-Path $area 'Windows737-NativeWizard'
 [void](Run725 'wizard734-extract' $original @('--extract-test',$wizardFixture))
 [void](Run725 'wizard734-package' $original @('--verify-package',$wizardFixture))
 [IO.File]::WriteAllText((Join-Path $wizardFixture 'upgrade-wizard736.synthetic.json'),'{"synthetic":true,"purpose":"upgrade-wizard736"}',[Text.UTF8Encoding]::new($false))
 foreach($relative in @('Client/SchoolData/wizard737.db3','Client/SchoolData/wizard737-outbox.json')){
  $file=Join-Path $wizardFixture $relative
  if(Test-Path -LiteralPath $file){throw 'The GUI preservation fixture would overwrite an existing file.'}
  New-Item -ItemType Directory -Force -Path (Split-Path $file) | Out-Null
  [IO.File]::WriteAllBytes($file,[Security.Cryptography.RandomNumberGenerator]::GetBytes(1024))
 }
 # Read the live WinForms ComboBox through ValuePattern and open the actual
 # collapsed details before reading its log. Preserve all frozen GUI assertions.
 $wizardHarness=Join-Path $env:RUNNER_TEMP 'windows737-wizard-uia'
 [void](Run725 'prepare-native-upgrade-wizard737-uia' 'python' @('-B',(Join-Path $PSScriptRoot 'upgrade_wizard737.py'),'--source-root',$root,'--output',$wizardHarness))
 Copy-Item -LiteralPath (Join-Path $wizardHarness 'UPGRADE_WIZARD737_ADAPTER.json') -Destination $reports
 if($isRevision738){
  [void](Run725 'native-full-installer-upgrade-wizard736' 'dotnet' @('run','--project',(Join-Path $wizardHarness 'UpgradeWizard736.csproj'),'-c','Release','--',$root,$candidate,$wizardFixture,$reports,'738'))
 }else{
  [void](Run725 'native-full-installer-upgrade-wizard736' 'dotnet' @('run','--project',(Join-Path $wizardHarness 'UpgradeWizard736.csproj'),'-c','Release','--',$root,$candidate,$wizardFixture,$reports,'737'))
 }
 # This fixture was created above in the new disposable source directory. Its
 # completed JSON proof is retained; release its package/backup space before the
 # remaining independent install and update fixtures are prepared.
 Remove-Item -LiteralPath $wizardFixture -Recurse -Force
 if($isRevision738){
  # Execute the same generated UIA harness a second time with the actual f7 installer.
  # Use a distinct fixture and report so neither native result can overwrite the other.
  $interimFixture=Join-Path $area 'Windows738-NativeWizardFrom737'
  $interimReports=Join-Path $reports 'Interim737'
  Check725 ((FileHash725 $previousDownload) -ceq $previousExpected) 'The GUI baseline is the exact previously delivered f7 EXE'
  [void](Run725 'wizard737f7-self-payload' $previousDownload @('--verify-self-payload'))
  [void](Run725 'wizard737f7-extract' $previousDownload @('--extract-test',$interimFixture))
  [void](Run725 'wizard737f7-package' $previousDownload @('--verify-package',$interimFixture))
  CheckInterim738 $interimFixture 'GUI737'
  [IO.File]::WriteAllText((Join-Path $interimFixture 'upgrade-wizard736.synthetic.json'),'{"synthetic":true,"purpose":"upgrade-wizard736"}',[Text.UTF8Encoding]::new($false))
  foreach($relative in @('Client/SchoolData/wizard738.db3','Client/SchoolData/wizard738-outbox.json')){
   $file=Join-Path $interimFixture $relative
   if(Test-Path -LiteralPath $file){throw 'The f7 GUI marker would overwrite an existing file.'}
   New-Item -ItemType Directory -Force -Path (Split-Path $file) | Out-Null
   [IO.File]::WriteAllBytes($file,[Security.Cryptography.RandomNumberGenerator]::GetBytes(1024))
  }
  [void](Run725 'native-full-installer-upgrade-wizard737f7' 'dotnet' @('run','--no-build','--project',(Join-Path $wizardHarness 'UpgradeWizard736.csproj'),'-c','Release','--',$root,$candidate,$interimFixture,$interimReports,'738'))
  CheckComponents725 $interimFixture
  Remove-Item -LiteralPath $interimFixture -Recurse -Force
 }
 [void](Run725 'setup-input-tests' 'dotnet' @('run','--project','Tests/SchoolSetup/Input/Input.csproj','-c','Release'))
 [void](Run725 'setup-installation-location-tests' 'dotnet' @('run','--project','Tests/SchoolSetup/InstallationLocation453/InstallationLocation453.Tests.csproj','-c','Release','--',(Join-Path $area 'PathTests725')))
 [void](Run725 'setup-network722-regressions' 'dotnet' @('run','--project','Tools/SchoolSetup/NetworkTests722/NetworkTests722.csproj','-c','Release'))
 [void](Run725 'setup-host-compatibility722-regressions' 'dotnet' @('run','--project','Tools/SchoolSetup/HostCompatibilityTests722/HostCompatibilityTests722.csproj','-c','Release'))
 if($arch -eq 'x64'){
  [void](Run725 'application-update-rollback-tests' 'dotnet' @('run','--project','Tests/SchoolSetup/Updates/Updates.csproj','-c','Release','--',$root,(Join-Path $publish 'Windows/SchoolManagement.Mobile.dll'),(Join-Path $area 'Updates725')))
  [void](Run725 'single-approval-update-rollback-tests' 'dotnet' @('run','--project','Tests/SchoolSetup/SingleApproval481/SingleApproval481.Tests.csproj','-c','Release','--',$root,(Join-Path $publish 'Windows/SchoolManagement.Mobile.dll'),(Join-Path $area 'Approval725')))
 }
 $shell=Join-Path $env:WINDIR 'System32/WindowsPowerShell/v1.0/powershell.exe'
 [void](Run725 'runtime722-fallback-regressions' $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',(Join-Path $root 'Tools/SchoolSetup/HostCompatibilityTests722/runtime722.ps1'),'-SetupExecutable',(Join-Path $fresh 'SchoolSetup.exe')))
 [void](Run725 'loopback-local-only-roundtrip' $candidate @('--network-probe','127.0.0.1','LocalOnly'))
 [void](Run725 'loopback-refused-as-lan' $candidate @('--network-probe','127.0.0.1','Lan') 1)
 [void](Run725 'public-ip-refused-as-lan' $candidate @('--network-probe','203.0.113.1','Lan') 1)
 [void](Run725 'real-network-discovery' $candidate @('--network-discovery'))
 $interfaces=@(Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.AddressState -eq 'Preferred' -and $_.IPAddress -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'} | Sort-Object InterfaceIndex)
 if(!$interfaces.Count){throw 'The disposable runner has no real private IPv4 for a bounded LAN bind check.'}
 $lan=$interfaces[0].IPAddress
 [void](Run725 'real-lan-bind-roundtrip' $candidate @('--network-probe',$lan,'Lan'))
 [void](Run725 'network722-wizard-ui' $shell @('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',(Join-Path $root 'Tools/SchoolSetup/Test-NetworkWizard722.ps1'),'-Installer',$candidate,'-OutputDirectory',$reports,'-FreshTarget',(Join-Path $area 'NeverInstalled725')))
 PreparePending725 $upgrade 'SCH-UPTEST725' 'carrier734'
 # Add test-only local markers to the real pending-school fixture. They are not
 # payload inputs and none of their bytes or generated private config is uploaded.
 foreach($relative in @('Client/SchoolData/school.db3','Client/SchoolData/outbox725.json','Client/SchoolData/selected-school725.json','Client/SchoolData/manager-authorization725.txt','Client/SchoolData/attachment725.bin')){
  $file=Join-Path $upgrade $relative
  if(Test-Path -LiteralPath $file){throw 'A synthetic preservation marker would overwrite an existing file.'}
  New-Item -ItemType Directory -Force -Path (Split-Path $file) | Out-Null
  [IO.File]::WriteAllBytes($file,[Security.Cryptography.RandomNumberGenerator]::GetBytes(1024))
 }
 $unmanagedBefore=Files725 $upgrade -Unmanaged
 $pending=Join-Path $upgrade 'application-update.pending'
 $pendingBytes='SYNTHETIC pending transaction725; preserve every existing byte'
 [IO.File]::WriteAllText($pending,$pendingBytes,[Text.UTF8Encoding]::new($false))
 try {
  $allBefore=Files725 $upgrade
  [void](Run725 'real-upgrade-refuses-pending-transaction' $candidate @('--update-application',$upgrade,'All') 1)
  SameFiles725 $allBefore (Files725 $upgrade) 'Pending update refusal preserves every fixture byte'
 }finally{
  if((Test-Path -LiteralPath $pending) -and [IO.File]::ReadAllText($pending) -ceq $pendingBytes){Remove-Item -LiteralPath $pending}
 }
 $upgradeName=if($isRevision738){'real734-to738-all-component-update'}else{'real734-to737-all-component-update'}
 [void](Run725 $upgradeName $candidate @('--update-application',$upgrade,'All'))
 SameFiles725 $unmanagedBefore (Files725 $upgrade -Unmanaged) "Real734-to$PackageRevision update preserves all synthetic data, host identity, private certificate and authorization files"
 CheckComponents725 $upgrade
 [void](Run725 'real-upgraded-package-verification' $candidate @('--verify-package',$upgrade))
 $beforeBackups=@(Get-ChildItem -LiteralPath (Join-Path $upgrade 'UpdateBackups') -Directory).Count
 $repeatName=if($isRevision738){'real-identical738-update-is-idempotent'}else{'real-identical737-update-is-idempotent'}
 [void](Run725 $repeatName $candidate @('--update-application',$upgrade,'All'))
 Check725 (@(Get-ChildItem -LiteralPath (Join-Path $upgrade 'UpdateBackups') -Directory).Count -eq $beforeBackups) 'Repeated identical update creates no replacement transaction'
 SameFiles725 $unmanagedBefore (Files725 $upgrade -Unmanaged) 'Repeated identical update preserves all unmanaged school files'
 $upgradedService=Run725 'upgraded-pending-service' (Join-Path $upgrade 'SchoolSetup.exe') @('--setup-service-info','IntegratedSchool-SCH-UPTEST725') | ConvertFrom-Json
 $upgradedCommand='"'+(Join-Path $upgrade 'SchoolSetup.exe')+'" --service SCH-UPTEST725'
 Check725 ($upgradedService.PathName -ceq $upgradedCommand -and $upgradedService.State -eq 'Stopped' -and $upgradedService.StartType -eq 3 -and $upgradedService.StartName -in @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service')) 'Upgrade does not grant approval or start the pending school service'
 # Runtime intentionally rejects another school's registered service, including
 # a stopped one. Remove only this owned fixture before initializing the next.
 [void](Run725 'remove-upgraded-owned-pending-service' 'sc.exe' @('delete','IntegratedSchool-SCH-UPTEST725'))
 $removed=Run725 'upgraded-service-removal-confirmed' (Join-Path $upgrade 'SchoolSetup.exe') @('--setup-service-info','IntegratedSchool-SCH-UPTEST725') | ConvertFrom-Json
 Check725 (!$removed.Exists) 'The first disposable service is absent before fresh-school preparation'
 VerifyPreviousReleaseUpgrade
 PreparePending725 $fresh 'SCH-FRTEST725' 'fresh737'
 $finalName=if($isRevision738){"SchoolSetup-737-r738-$arch.exe"}else{"SchoolSetup-$releaseCode-$arch.exe"}
 $final=Join-Path $delivery $finalName
 Copy-Item -LiteralPath $candidate -Destination $final
 Check725 ((FileHash725 $final) -ceq (FileHash725 $candidate)) 'Delivered EXE is exactly the tested complete installer'
 $script:completed=$true
}finally{
 $cleanupPassed=$true
 foreach($record in $script:preparedServices){
  # The fresh app's genuine admission check requires its pending service to
  # remain registered. desktop-smoke.ps1 removes that exact service afterwards.
  if($script:completed -and $record.service -eq 'IntegratedSchool-SCH-FRTEST725'){continue}
  try {
   $state=Run725 ('cleanup-check-'+$record.service) $record.setup @('--setup-service-info',$record.service) | ConvertFrom-Json
   if($state.Exists){
    if($state.PathName -cne $record.command -or $state.State -ne 'Stopped' -or $state.StartName -notin @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service')){throw 'Refusing to remove an unexpected or running service.'}
    [void](Run725 ('cleanup-'+$record.service) 'sc.exe' @('delete',$record.service))
   }
  }catch{$cleanupPassed=$false;Write-Warning ('Disposable service cleanup failed: '+$record.service)}
 }
 $report=[ordered]@{
  format=1;proofType=$proofType;release=$releaseCode;packageRevision=$PackageRevision;displayVersion=$version;architecture=$arch;sourceCommit=$source;applicationTree=$appTree;buildRun=$env:GITHUB_RUN_ID
  applicationId=$appId;baseRun=$carrier.run;baseTransferRun=$carrier.artifactTransfer.run;baseInstallerSha256=$expected;baseComponents=$baseRelease.Components;carrier=$carrier
  original722UpgradeRetested=$false;original732UpgradeRetested=$false;original735UpgradeRetested=$false;actualCarrier734To737Upgrade=($script:completed -and !$isRevision738);actualNativeUpgradeWizard=$script:completed
  runner='github-hosted'
  allComponentsRebuilt=($null -ne $compiled);compiledMetadata=$compiled;baseAuthenticode=$baseSignature;candidateAuthenticode=$candidateSignature
  completed=($script:completed -and $cleanupPassed);checks=$script:checks.ToArray();cleanupPassed=$cleanupPassed;freshServiceCleanupDeferredToUi=$script:completed
  actualWindowsInstall=$script:completed;actualPendingSchoolPreparation=$script:completed;actualBaselineToCurrentUpgrade=$script:completed
  previousReleaseUpgrade=$script:previousUpgrade
  exactUnmanagedFilesPreserved=if($unmanagedBefore){$unmanagedBefore.Count}else{0};exactPrerequisiteAndSqlFilesPreserved=if($basePreserved){$basePreserved.Count}else{0}
  actualSchoolServiceStarted=$false;actualSchoolApproved=$false;actualAuthenticatedSchoolEdit=$false;largeWindowsSchoolCapacityTest=$false
  productionSchoolTouched=$false;windowsPublisherSigningKeyCreated=$false
  limitations=@('The original735 installer was not executed; the actual upgrade baseline here is the verified734 carrier.','Exact historical722 and732 installers were unavailable and were not retested; this is an explicit734-to737 build/upgrade proof.','The recovered734 receipt records earlier results; old GitHub execution and raw reports were not freshly reverified.','Pending synthetic schools only; no approved running school service tested.','Byte preservation and rollback checks do not prove authenticated editing or large-school capacity on Windows.','Desktop initial and cold admission checks are recorded separately.','Windows executable Authenticode status is reported; no new publisher key is invented.')
 }
 if($isRevision738){
  $report['actualCarrier734To738Upgrade']=$script:completed
  $report['actualInterim737To738Upgrade']=$script:completed
  $report['interimInput']=$previousInput
  $report.limitations[0]='Only verified734 and the exact interim737 f7 package were exercised as previous installations; original735 was not tested.'
  $report.limitations[1]='Application737 / 13.10.545; Windows package revision738. Historical722 and732 not retested.'
 }
 [IO.File]::WriteAllText((Join-Path $reports 'WINDOWS737_BUILD.json'),($report | ConvertTo-Json -Depth 20),[Text.UTF8Encoding]::new($false))
 if(!$cleanupPassed){throw 'Disposable service cleanup did not complete safely.'}
}
