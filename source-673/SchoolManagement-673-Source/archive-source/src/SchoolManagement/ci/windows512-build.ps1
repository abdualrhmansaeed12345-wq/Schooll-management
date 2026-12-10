[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
# Keep Arabic synthetic fixtures and psql input consistent on Windows.
$env:PYTHONUTF8='1'
$env:PYTHONIOENCODING='utf-8'
$env:PGCLIENTENCODING='UTF8'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Set-Location -LiteralPath $root
$area=Join-Path $root 'artifacts\Windows512'
New-Item -ItemType Directory -Force $area | Out-Null
function Native508([string]$File,[string[]]$Arguments){
 & $File @Arguments
 if($LASTEXITCODE -ne 0){throw ('Native command failed: '+$File+' (exit '+$LASTEXITCODE+')')}
}
function NodeCount509([string]$Log,[int]$Expected){
 $tap=Get-Content -LiteralPath $Log -Raw
 foreach($field in @('tests','pass','fail','skipped','cancelled')){
  $tapMatches509=[regex]::Matches($tap,('(?m)^# '+$field+'[ \t]+([0-9]+)[ \t]*\r?$'))
  $wanted=if($field -in @('tests','pass')){$Expected}else{0}
  if($tapMatches509.Count -ne 1 -or [int]$tapMatches509[0].Groups[1].Value -ne $wanted){throw ('Unexpected Node '+$field+' count in '+$Log)}
 }
}
$acceptance=Get-Content -LiteralPath (Join-Path $root 'ci/acceptance512.json') -Raw | ConvertFrom-Json
if($acceptance.release -ne 512){throw 'Acceptance configuration release mismatch.'}
foreach($section in @('http','node','browser','native')){
 foreach($value in $acceptance.$section.PSObject.Properties){
  if($value.Value -isnot [long] -and $value.Value -isnot [int]){throw ('Acceptance count is not finalized: '+$section+'.'+$value.Name)}
  if($value.Value -le 0 -or $value.Value -gt 10000){throw 'Acceptance count out of range.'}
 }
}
function NodeSuite512([string]$Name,[string]$Folder){
 $files=@(Get-ChildItem -LiteralPath $Folder -File -Filter '*.test.cjs' | Where-Object { $_.Name -notlike '*.browser.test.cjs' } | Sort-Object Name | ForEach-Object FullName)
 if($files.Count -eq 0){throw ('New Node suite is missing: '+$Name)}
 $log=Join-Path $area ($Name+'-node512.log')
 & node --test --test-reporter=tap @files 2>&1 | Tee-Object -FilePath $log
 if($LASTEXITCODE -ne 0){throw ('New Node acceptance failed: '+$Name)}
 NodeCount509 $log $acceptance.node.$Name
}
$sdkVersion=& dotnet --version
if($LASTEXITCODE -ne 0 -or "$sdkVersion" -ne '10.0.400'){throw ('Expected isolated .NET SDK 10.0.400, found '+$sdkVersion)}
Native508 dotnet @('--info')
Native508 dotnet @('workload','install','maui-windows','--skip-manifest-update','--disable-parallel')
Native508 dotnet @('workload','list')

# This script only downloads/extracts into the checkout and validates signatures.
# It does not install PostgreSQL, Tailscale, WebView2, VC++, a school or a service.
. (Join-Path $PSScriptRoot 'windows512-prerequisites.ps1') -ProjectRoot $root

& node --test --test-reporter=tap Tests/Connection508/first-login.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'connection508-node.log')
if($LASTEXITCODE -ne 0){throw 'Connection policy Node tests failed.'}
NodeCount509 (Join-Path $area 'connection508-node.log') $acceptance.node.connection
& node --test --test-reporter=tap Tests/Transport509/transport.test.cjs Tests/Transport509/durable-ui.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'transport509-node.log')
if($LASTEXITCODE -ne 0){throw 'Transport509 native rule tests failed.'}
NodeCount509 (Join-Path $area 'transport509-node.log') 41
& node --test --test-reporter=tap Tests/AuthDevices509/auth-device509.test.cjs Tests/Problem499/first-device-key.test.cjs Tests/Enhancements503/creator-login503.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'auth509-node.log')
if($LASTEXITCODE -ne 0){throw 'Auth509 tests failed.'}
NodeCount509 (Join-Path $area 'auth509-node.log') $acceptance.node.auth
# The unchanged Staff509 tests extract two pure functions from index.html.
# The real private index is absent in CI. Create only the reviewed fragments,
# then remove that exact owned fixture even if the tests fail.
Native508 python @('ci/staff-qualification510.py','prepare','--root',$root)
try {
 & node --test --test-reporter=tap Tests/StaffSync509/staff-sync.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'staff509-node.log')
 if($LASTEXITCODE -ne 0){throw 'Staff509 Node acceptance failed.'}
 NodeCount509 (Join-Path $area 'staff509-node.log') $acceptance.node.staff
} finally {
 Native508 python @('ci/staff-qualification510.py','cleanup','--root',$root)
}
Native508 python @('ci/staff-qualification510.py','assert-clean','--root',$root)
NodeSuite512 'academic' (Join-Path $root 'Tests/AcademicSync510')
NodeSuite512 'registration' (Join-Path $root 'Tests/RegistrationSync510')
NodeSuite512 'registrationDiscount' (Join-Path $root 'Tests/RegistrationDiscount511')
NodeSuite512 'featureAccess' (Join-Path $root 'Tests/FeatureAccess511')
NodeSuite512 'feeSettlement' (Join-Path $root 'Tests/FeeSettlement511')
Native508 node @('Tools/LocalValidation512/generate.cjs','--check')
NodeSuite512 'profiles' (Join-Path $root 'Tests/ProfileEdits512')
NodeSuite512 'transportRepair' (Join-Path $root 'Tests/TransportRepair512')
Native508 python @('-m','unittest','discover','-s','Tests/TransportRepair512','-p','test_schema_fixture512.py','-v')
NodeSuite512 'serverRestore' (Join-Path $root 'Tests/ServerRestore512')
NodeSuite512 'localValidation' (Join-Path $root 'Tests/LocalValidation512')
$browserModules=Join-Path $root 'node_modules'
if(Test-Path -LiteralPath $browserModules){throw 'A fresh checkout without root node_modules is required.'}
try {
 Native508 npm.cmd @('install','--ignore-scripts','--no-save','--package-lock=false','playwright@1.65.0')
 Native508 npx.cmd @('--no-install','playwright','install','chromium')
 $env:SCHOOL508_SCREENSHOT_DIR=Join-Path $area 'screenshots'
 & node --test --test-reporter=tap Tests/Connection508/client.browser.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'connection508-browser.log')
 if($LASTEXITCODE -ne 0){throw 'Connection508 Chromium tests failed.'}
 NodeCount509 (Join-Path $area 'connection508-browser.log') $acceptance.browser.connection
 $env:SCHOOL509_SCREENSHOT_DIR=Join-Path $area 'screenshots'
 & node --test --test-reporter=tap Tests/Transport509/browser.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'transport509-browser.log')
 $transportBrowserExit509=$LASTEXITCODE
 & node --test --test-reporter=tap Tests/AuthDevices509/auth-device.browser.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'features509-browser.log')
 $authBrowserExit509=$LASTEXITCODE
 if($transportBrowserExit509 -ne 0 -or $authBrowserExit509 -ne 0){throw 'Transport/auth509 Chromium acceptance failed; inspect both reports.'}
 NodeCount509 (Join-Path $area 'transport509-browser.log') 8
 NodeCount509 (Join-Path $area 'features509-browser.log') 4
 $env:SCHOOL511_SCREENSHOT_DIR=Join-Path $area 'screenshots'
 $featureBrowserFiles=@(Get-ChildItem -LiteralPath (Join-Path $root 'Tests/FeatureAccess511') -File -Filter '*.browser.test.cjs' | Sort-Object Name | ForEach-Object FullName)
 if($featureBrowserFiles.Count -eq 0){throw 'Feature512 browser suite missing.'}
 & node --test --test-reporter=tap @featureBrowserFiles 2>&1 | Tee-Object -FilePath (Join-Path $area 'featureAccess512-browser.log')
 if($LASTEXITCODE -ne 0){throw 'Feature512 actual-entry Chromium acceptance failed.'}
 NodeCount509 (Join-Path $area 'featureAccess512-browser.log') $acceptance.browser.featureAccess
 $env:SCHOOL512_SCREENSHOT_DIR=Join-Path $area 'screenshots'
 foreach($suite in @(@{Name='profiles';Folder='ProfileEdits512'},@{Name='transportRepair';Folder='TransportRepair512'},@{Name='serverRestore';Folder='ServerRestore512'})){
  $suiteFiles=@(Get-ChildItem -LiteralPath (Join-Path $root ('Tests/'+$suite.Folder)) -File -Filter '*.browser.test.cjs' | Sort-Object Name | ForEach-Object FullName)
  if($suiteFiles.Count -eq 0){throw ('Missing actual Chromium suite: '+$suite.Name)}
  $suiteLog=Join-Path $area ($suite.Name+'-browser512.log')
  & node --test --test-reporter=tap @suiteFiles 2>&1 | Tee-Object -FilePath $suiteLog
  if($LASTEXITCODE -ne 0){throw ('Release512 actual UI acceptance failed: '+$suite.Name)}
  NodeCount509 $suiteLog $acceptance.browser.($suite.Name)
 }

} finally {
 # Only this CI step's newly created dependency directory is removed. The MAUI
 # default CSS glob must not see browser test styles during product evaluation.
 if(Test-Path -LiteralPath $browserModules){
  if((Get-Item -LiteralPath $browserModules).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Linked test dependency root refused.'}
  Remove-Item -LiteralPath $browserModules -Recurse -Force
 }
}
if(Test-Path -LiteralPath $browserModules){throw 'Browser dependencies remain before MAUI evaluation.'}
Native508 dotnet @('run','--project','Tests/Connection508/Startup/Startup508.csproj','-c','Release','-p:UseSharedCompilation=false')
Native508 dotnet @('run','--project','Tests/ServerRestore512/ServerRestore512.csproj','-c','Release','-p:UseSharedCompilation=false','--',(Join-Path $area 'restore-native512'))
$nativeRestorePath=Join-Path $area 'restore-native512/RESTORE512_NATIVE.json'
$nativeRestore=Get-Content -LiteralPath $nativeRestorePath -Raw | ConvertFrom-Json
if($nativeRestore.format -ne 512 -or !$nativeRestore.ok -or $nativeRestore.passed -ne $acceptance.native.serverRestore -or $nativeRestore.checks.Count -ne $acceptance.native.serverRestore -or @($nativeRestore.checks | Where-Object { $_.passed -ne $true }).Count -ne 0 -or !$nativeRestore.realSqlite -or !$nativeRestore.realEncryptedBackup -or !$nativeRestore.crashAfterCommitTested -or !$nativeRestore.partialSaveTested -or !$nativeRestore.syntheticOnly -or $nativeRestore.productionSchoolAccessed){throw 'Native SQLite restore acceptance is incomplete.'}

$client=Join-Path $area 'Client'
$backend=Join-Path $area 'Backend'
$baselineSource=[IO.Path]::GetFullPath($env:SCHOOL_BASELINE509_SOURCE)
if(!$env:SCHOOL_BASELINE509_SOURCE -or $baselineSource.StartsWith($root+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){
 throw 'Untouched509 source must be verified and isolated outside the MAUI checkout.'
}
$baselineCommit=& git -C $baselineSource rev-parse HEAD
if($LASTEXITCODE -ne 0 -or $baselineCommit -ne '9b849da8d3f8b1783bd9c2da3022e388101bdaa6'){throw 'Unexpected baseline source commit.'}
$baseline=Join-Path $area 'Baseline509Backend'
Native508 dotnet @('publish',(Join-Path $baselineSource 'ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj'),'-c','Release',
 '-r','win-x64','--self-contained','true','-p:UseAppHost=true','-p:UseSharedCompilation=false',
 '-p:DebugType=portable','-p:DebugSymbols=true','-o',$baseline,'-m:1','-nr:false')
$baselineDllHash=(Get-FileHash -LiteralPath (Join-Path $baseline 'SchoolManagement.SyncApi.dll') -Algorithm SHA256).Hash.ToLowerInvariant()
@{release=509;sourceCommit=$baselineCommit;backendAssemblySha256=$baselineDllHash;sourceVerified=$true;productionAccessed=$false} |
 ConvertTo-Json | Set-Content -LiteralPath (Join-Path $area 'baseline509-build-proof.json') -Encoding utf8
$baseline510Source=[IO.Path]::GetFullPath($env:SCHOOL_BASELINE510_SOURCE)
if(!$env:SCHOOL_BASELINE510_SOURCE -or $baseline510Source.StartsWith($root+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Untouched510 source must be isolated outside MAUI checkout.'}
$baseline510Commit=& git -C $baseline510Source rev-parse HEAD
if($LASTEXITCODE -ne 0 -or $baseline510Commit -ne '58f06fca7ee7884c34a320182d96733cb7b0050a'){throw 'Unexpected510 baseline source commit.'}
$baseline510=Join-Path $area 'Baseline510Backend'
Native508 dotnet @('publish',(Join-Path $baseline510Source 'ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj'),'-c','Release','-r','win-x64','--self-contained','true','-p:UseAppHost=true','-p:UseSharedCompilation=false','-p:DebugType=portable','-p:DebugSymbols=true','-o',$baseline510,'-m:1','-nr:false')
$baseline510DllHash=(Get-FileHash -LiteralPath (Join-Path $baseline510 'SchoolManagement.SyncApi.dll') -Algorithm SHA256).Hash.ToLowerInvariant()
@{release=510;sourceCommit=$baseline510Commit;backendAssemblySha256=$baseline510DllHash;sourceVerified=$true;productionAccessed=$false} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $area 'baseline510-build-proof.json') -Encoding utf8
Native508 python @('ci/staff-qualification510.py','assert-clean','--root',$root)
Native508 python @('ci/verify-windows512-inputs.py')
Native508 dotnet @('publish','SchoolManagement.Mobile.csproj','-c','Release','-p:SchoolDesktop=true',
 '-p:SchoolGenericBuild=true','-p:ApplicationVersion=512','-p:ApplicationDisplayVersion=13.10.320',
 '-p:UseSharedCompilation=false','-p:PublishReadyToRun=false','-p:DebugType=None','-p:DebugSymbols=false','-o',$client,'-m:1','-nr:false')
Native508 dotnet @('publish','ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj','-c','Release',
 '-r','win-x64','--self-contained','true','-p:UseAppHost=true','-p:UseSharedCompilation=false',
 '-p:IncludeHostedProvisioning489=false','-p:DebugType=portable','-p:DebugSymbols=true','-o',$backend,'-m:1','-nr:false')
Native508 python @('ci/runtime512-proof.py','capture','--backend',$backend,'--source-commit',$env:GITHUB_SHA,'--output',(Join-Path $area 'runtime-before512.json'))
Native508 python @('Tests/Hosted508/http508.py',
 '--pg-bin',(Join-Path $root 'Dependencies\PostgreSQL\bin'),
 '--pg-lib',(Join-Path $root 'Dependencies\PostgreSQL\lib'),
 '--server',(Join-Path $backend 'SchoolManagement.SyncApi.exe'),
 '--source',(Join-Path $root 'ServerV2\SchoolManagement.SyncApi'),
 '--output',(Join-Path $area 'http508'))
$httpProof=Get-Content -LiteralPath (Join-Path $area 'http508\HTTP508.json') -Raw | ConvertFrom-Json
if($httpProof.passed -ne 221 -or $httpProof.failures.Count -ne 0 -or !$httpProof.processesStopped){throw 'Windows HTTP/PostgreSQL acceptance gate failed.'}
$staffCases=Join-Path $area 'staff-cases509.json'
Native508 node @('Tests/StaffSync509/cases509.cjs',$staffCases)
Native508 python @('Tests/StaffSync509/http509.py','--pg-bin',(Join-Path $root 'Dependencies\PostgreSQL\bin'),'--pg-lib',(Join-Path $root 'Dependencies\PostgreSQL\lib'),'--server',(Join-Path $backend 'SchoolManagement.SyncApi.exe'),'--source',(Join-Path $root 'ServerV2\SchoolManagement.SyncApi'),'--cases',$staffCases,'--output',(Join-Path $area 'http-staff509'))
$staffProof=Get-Content -LiteralPath (Join-Path $area 'http-staff509\HTTP_STAFF509.json') -Raw | ConvertFrom-Json
if($staffProof.passed -ne 80 -or $staffProof.failures.Count -ne 0 -or !$staffProof.processesStopped){throw 'Windows staff509 HTTP/PostgreSQL acceptance failed.'}
$transportCases=Join-Path $area 'transport-cases509.json'
& node Tests/Transport509/cases.cjs | Set-Content -LiteralPath $transportCases -Encoding utf8NoBOM
if($LASTEXITCODE -ne 0){throw 'Transport synthetic fixture generation failed.'}
Native508 python @('Tests/Transport509/http509.py','--pg-bin',(Join-Path $root 'Dependencies\PostgreSQL\bin'),'--pg-lib',(Join-Path $root 'Dependencies\PostgreSQL\lib'),'--server',(Join-Path $backend 'SchoolManagement.SyncApi.exe'),'--source',(Join-Path $root 'ServerV2\SchoolManagement.SyncApi'),'--cases',$transportCases,'--output',(Join-Path $area 'http-transport509'))
$transportProof=Get-Content -LiteralPath (Join-Path $area 'http-transport509\HTTP509_TRANSPORT.json') -Raw | ConvertFrom-Json
if($transportProof.passed -ne 97 -or $transportProof.failures.Count -ne 0 -or !$transportProof.processesStopped){throw 'Windows transport509 HTTP/PostgreSQL acceptance failed.'}
$newHttpProofs=@{}
foreach($suite in @(
 @{Name='academic';Folder='AcademicSync510';Cases='cases510.cjs';Report='HTTP_ACADEMIC510.json'},
 @{Name='registration';Folder='RegistrationSync510';Cases='cases.cjs';Report='HTTP_REGISTRATION510.json'},
 @{Name='audit';Folder='SyncAudit510';Cases='cases.cjs';Report='HTTP_AUDIT510.json'}
)){
 $casePath=Join-Path $area ($suite.Name+'-cases510.json')
 Native508 node @(('Tests/'+$suite.Folder+'/'+$suite.Cases),$casePath)
 $destination=Join-Path $area ('http-'+$suite.Name+'510')
 $httpArgs=@(('Tests/'+$suite.Folder+'/http510.py'),
  '--pg-bin',(Join-Path $root 'Dependencies\PostgreSQL\bin'),'--pg-lib',(Join-Path $root 'Dependencies\PostgreSQL\lib'),
  '--server',(Join-Path $backend 'SchoolManagement.SyncApi.exe'),'--source',(Join-Path $root 'ServerV2\SchoolManagement.SyncApi'),
  '--cases',$casePath,'--output',$destination)
 if($suite.Name -in @('academic','registration')){$httpArgs+=@('--baseline-server',(Join-Path $baseline 'SchoolManagement.SyncApi.exe'))}
 Native508 python $httpArgs
 $proof=Get-Content -LiteralPath (Join-Path $destination $suite.Report) -Raw | ConvertFrom-Json
 if($proof.passed -ne $acceptance.http.($suite.Name) -or $proof.failures.Count -ne 0 -or !$proof.processesStopped){throw ('Windows HTTP/PostgreSQL acceptance failed: '+$suite.Name)}
 if($suite.Name -in @('academic','registration') -and $proof.baselineServerAssemblySha256 -ne $baselineDllHash){throw 'Upgrade test did not use the untouched509 baseline.'}
 $newHttpProofs[$suite.Name]=$proof
}
$discountCases=Join-Path $area 'discount-cases512.json'
Native508 node @('Tests/RegistrationDiscount511/cases.cjs',$discountCases)
Native508 python @('Tests/RegistrationDiscount511/http511.py','--pg-bin',(Join-Path $root 'Dependencies\PostgreSQL\bin'),'--pg-lib',(Join-Path $root 'Dependencies\PostgreSQL\lib'),'--server',(Join-Path $backend 'SchoolManagement.SyncApi.exe'),'--baseline-server',(Join-Path $baseline510 'SchoolManagement.SyncApi.exe'),'--source',(Join-Path $root 'ServerV2\SchoolManagement.SyncApi'),'--cases',$discountCases,'--output',(Join-Path $area 'http-discount512'))
$discountProof=Get-Content -LiteralPath (Join-Path $area 'http-discount512\HTTP_REGISTRATION511.json') -Raw | ConvertFrom-Json
if($discountProof.passed -ne $acceptance.discountHttp -or $discountProof.failures.Count -ne 0 -or !$discountProof.processesStopped -or $discountProof.baselineServerAssemblySha256 -ne $baseline510DllHash){throw 'Registration512 actual510 upgrade acceptance failed.'}
$repairHttpProofs=@{}
foreach($suite in @(@{Name='profiles';Folder='ProfileEdits512';Report='HTTP_PROFILE512.json'},@{Name='transport_repair';Folder='TransportRepair512';Report='HTTP_TRANSPORT_REPAIR512.json'})){
 $casePath=Join-Path $area ($suite.Name+'-cases512.json')
 Native508 node @(('Tests/'+$suite.Folder+'/cases512.cjs'),$casePath)
 $destination=Join-Path $area ('http-'+$suite.Name+'512')
 $httpArguments512=@(('Tests/'+$suite.Folder+'/http512.py'),'--pg-bin',(Join-Path $root 'Dependencies/PostgreSQL/bin'),'--pg-lib',(Join-Path $root 'Dependencies/PostgreSQL/lib'),'--server',(Join-Path $backend 'SchoolManagement.SyncApi.exe'),'--source',(Join-Path $root 'ServerV2/SchoolManagement.SyncApi'),'--cases',$casePath,'--output',$destination)
 # The hosted capability is enabled only inside the synthetic fixture. Keep the
 # desktop publish/installer SQL set unchanged and disclose this source fixture.
 if($suite.Name -eq 'transport_repair'){$httpArguments512+='--allow-source-hosted-schema-fixture'}
 Native508 python $httpArguments512
 $proof=Get-Content -LiteralPath (Join-Path $destination $suite.Report) -Raw | ConvertFrom-Json
 if($proof.passed -ne $acceptance.http.($suite.Name) -or $proof.failures.Count -ne 0 -or !$proof.processesStopped){throw ('Release512 HTTP/PostgreSQL acceptance failed: '+$suite.Name)}
 $repairHttpProofs[$suite.Name]=$proof
}
Native508 python @('ci/runtime512-proof.py','verify','--backend',$backend,'--source-commit',$env:GITHUB_SHA,
 '--counts',(Join-Path $root 'ci/acceptance512.json'),'--capture',(Join-Path $area 'runtime-before512.json'),'--auth',(Join-Path $area 'http508\HTTP508.json'),
 '--staff',(Join-Path $area 'http-staff509\HTTP_STAFF509.json'),'--transport',(Join-Path $area 'http-transport509\HTTP509_TRANSPORT.json'),
 '--academic',(Join-Path $area 'http-academic510\HTTP_ACADEMIC510.json'),
 '--registration',(Join-Path $area 'http-registration510\HTTP_REGISTRATION510.json'),
 '--audit',(Join-Path $area 'http-audit510\HTTP_AUDIT510.json'),
 '--discount',(Join-Path $area 'http-discount512\HTTP_REGISTRATION511.json'),
 '--profiles',(Join-Path $area 'http-profiles512\HTTP_PROFILE512.json'),
 '--transport_repair',(Join-Path $area 'http-transport_repair512\HTTP_TRANSPORT_REPAIR512.json'),
 '--output',(Join-Path $area 'runtime-proof512.json'))
Native508 python @('ci/verify-windows512-inputs.py')
foreach($required in @('SchoolManagement.Mobile.exe','SchoolManagement.Mobile.dll','resources.pri')){
 if(!(Test-Path -LiteralPath (Join-Path $client $required))){throw ('Required Windows output missing: '+$required)}
}
if((Get-ChildItem -LiteralPath $client -Recurse -File -Filter '*.xlsx').Count -ne 0){throw 'Local-only spreadsheets unexpectedly appeared on the runner.'}
$manifest=Get-Content -LiteralPath (Join-Path $root 'ci\windows512-source-manifest.json') -Raw | ConvertFrom-Json
$newNodeProofs=[ordered]@{}
foreach($name in @('profiles','transportRepair','serverRestore','localValidation')){
 $newNodeProofs[$name]=@{passed=$acceptance.node.$name;logSha256=(Get-FileHash -LiteralPath (Join-Path $area ($name+'-node512.log')) -Algorithm SHA256).Hash.ToLowerInvariant()}
}
$newBrowserProofs=[ordered]@{}
foreach($name in @('profiles','transportRepair','serverRestore')){
 $newBrowserProofs[$name]=@{passed=$acceptance.browser.$name;logSha256=(Get-FileHash -LiteralPath (Join-Path $area ($name+'-browser512.log')) -Algorithm SHA256).Hash.ToLowerInvariant()}
}
$featureReport=[ordered]@{
 format=512;release=512;sourceCommit=$env:GITHUB_SHA;ok=$true;
 nodeTestsPassed=$acceptance.node.featureAccess;browserTestsPassed=$acceptance.browser.featureAccess;
 nodeLogSha256=(Get-FileHash -LiteralPath (Join-Path $area 'featureAccess-node512.log') -Algorithm SHA256).Hash.ToLowerInvariant();
 browserLogSha256=(Get-FileHash -LiteralPath (Join-Path $area 'featureAccess512-browser.log') -Algorithm SHA256).Hash.ToLowerInvariant();
 clientAssemblySha256=(Get-FileHash -LiteralPath (Join-Path $client 'SchoolManagement.Mobile.dll') -Algorithm SHA256).Hash.ToLowerInvariant();
 newNodeSuites=$newNodeProofs;newBrowserSuites=$newBrowserProofs;
 nativeRestore=@{passed=$nativeRestore.passed;reportSha256=(Get-FileHash -LiteralPath $nativeRestorePath -Algorithm SHA256).Hash.ToLowerInvariant();realSqlite=$true;realEncryptedBackup=$true;crashAfterCommitTested=$true;partialSaveTested=$true};
 physicalPhoneTested=$false;productionSchoolAccessed=$false
}
$featureReport | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $area 'feature-access512.json') -Encoding utf8
$report=[ordered]@{
 format=1;purpose='Windows 512 compiled source and synthetic acceptance; exact local resources restored before final packaging';
 final_release=512;client_version='13.10.320';source_commit=$env:GITHUB_SHA;source_aggregate_sha256=$manifest.source_aggregate_sha256;
 sdk="$sdkVersion";runner_os=$env:RUNNER_OS;runner_image=$env:ImageVersion;
 generic_client=$true;signing_key_accessed=$false;local_spreadsheets_uploaded=$false;
 node_tests_passed=$true;chromium_tests_passed=$true;windows_http_postgresql_checks_passed=$httpProof.passed;
 transport_node_checks_passed=41;transport_chromium_checks_passed=8;
 staff_http_postgresql_checks_passed=$staffProof.passed;transport_http_postgresql_checks_passed=$transportProof.passed;
 academic_http_postgresql_checks_passed=$newHttpProofs.academic.passed;
 registration_http_postgresql_checks_passed=$newHttpProofs.registration.passed;
 sync_audit_http_postgresql_checks_passed=$newHttpProofs.audit.passed;
 profile_http_postgresql_checks_passed=$repairHttpProofs.profiles.passed;
 transport_repair_http_postgresql_checks_passed=$repairHttpProofs.transport_repair.passed;
 baseline509_source_commit=$baselineCommit;baseline509_backend_dll_sha256=$baselineDllHash;
 baseline510_source_commit=$baseline510Commit;baseline510_backend_dll_sha256=$baseline510DllHash;
 discount_report_sha256=(Get-FileHash -LiteralPath (Join-Path $area 'http-discount512\HTTP_REGISTRATION511.json') -Algorithm SHA256).Hash.ToLowerInvariant();
 feature_access_tests_passed=$true;
 feature_access_report_sha256=(Get-FileHash -LiteralPath (Join-Path $area 'feature-access512.json') -Algorithm SHA256).Hash.ToLowerInvariant();
 node_suite_counts=$acceptance.node;chromium_suite_counts=$acceptance.browser;native_suite_counts=$acceptance.native;
 acceptance_configuration_sha256=(Get-FileHash -LiteralPath (Join-Path $root 'ci/acceptance512.json') -Algorithm SHA256).Hash.ToLowerInvariant();
 client_dll_sha256=(Get-FileHash -LiteralPath (Join-Path $client 'SchoolManagement.Mobile.dll') -Algorithm SHA256).Hash.ToLowerInvariant();
 backend_dll_sha256=(Get-FileHash -LiteralPath (Join-Path $backend 'SchoolManagement.SyncApi.dll') -Algorithm SHA256).Hash.ToLowerInvariant();
 backend_runtime_proof_sha256=(Get-FileHash -LiteralPath (Join-Path $area 'runtime-proof512.json') -Algorithm SHA256).Hash.ToLowerInvariant();
 completed_utc=[DateTime]::UtcNow.ToString('O')
}
$report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $area 'build-report.json') -Encoding utf8
