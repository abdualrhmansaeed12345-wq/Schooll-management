[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
# Keep Arabic synthetic fixtures and psql input consistent on Windows.
$env:PYTHONUTF8='1'
$env:PYTHONIOENCODING='utf-8'
$env:PGCLIENTENCODING='UTF8'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Set-Location -LiteralPath $root
$area=Join-Path $root 'artifacts\Windows509'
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
$sdkVersion=& dotnet --version
if($LASTEXITCODE -ne 0 -or "$sdkVersion" -ne '10.0.400'){throw ('Expected isolated .NET SDK 10.0.400, found '+$sdkVersion)}
Native508 dotnet @('--info')
Native508 dotnet @('workload','install','maui-windows','--skip-manifest-update','--disable-parallel')
Native508 dotnet @('workload','list')

# This script only downloads/extracts into the checkout and validates signatures.
# It does not install PostgreSQL, Tailscale, WebView2, VC++, a school or a service.
. (Join-Path $PSScriptRoot 'windows509-prerequisites.ps1') -ProjectRoot $root

& node --test Tests/Connection508/first-login.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'connection508-node.log')
if($LASTEXITCODE -ne 0){throw 'Connection policy Node tests failed.'}
& node --test --test-reporter=tap Tests/Transport509/transport.test.cjs Tests/Transport509/durable-ui.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'transport509-node.log')
if($LASTEXITCODE -ne 0){throw 'Transport509 native rule tests failed.'}
NodeCount509 (Join-Path $area 'transport509-node.log') 41
& node --test Tests/AuthDevices509/auth-device509.test.cjs Tests/Problem499/first-device-key.test.cjs Tests/Enhancements503/creator-login503.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'auth509-node.log')
if($LASTEXITCODE -ne 0){throw 'Auth509 tests failed.'}
$browserModules=Join-Path $root 'node_modules'
if(Test-Path -LiteralPath $browserModules){throw 'A fresh checkout without root node_modules is required.'}
try {
 Native508 npm.cmd @('install','--ignore-scripts','--no-save','--package-lock=false','playwright@1.65.0')
 Native508 npx.cmd @('--no-install','playwright','install','chromium')
 $env:SCHOOL508_SCREENSHOT_DIR=Join-Path $area 'screenshots'
 & node --test Tests/Connection508/client.browser.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'connection508-browser.log')
 if($LASTEXITCODE -ne 0){throw 'Connection508 Chromium tests failed.'}
 $env:SCHOOL509_SCREENSHOT_DIR=Join-Path $area 'screenshots'
 & node --test --test-reporter=tap Tests/Transport509/browser.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'transport509-browser.log')
 $transportBrowserExit509=$LASTEXITCODE
 & node --test --test-reporter=tap Tests/AuthDevices509/auth-device.browser.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'features509-browser.log')
 $authBrowserExit509=$LASTEXITCODE
 if($transportBrowserExit509 -ne 0 -or $authBrowserExit509 -ne 0){throw 'Transport/auth509 Chromium acceptance failed; inspect both reports.'}
 NodeCount509 (Join-Path $area 'transport509-browser.log') 8
 NodeCount509 (Join-Path $area 'features509-browser.log') 4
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

$client=Join-Path $area 'Client'
$backend=Join-Path $area 'Backend'
Native508 dotnet @('publish','SchoolManagement.Mobile.csproj','-c','Release','-p:SchoolDesktop=true',
 '-p:SchoolGenericBuild=true','-p:ApplicationVersion=509','-p:ApplicationDisplayVersion=13.10.317',
 '-p:UseSharedCompilation=false','-p:PublishReadyToRun=false','-p:DebugType=None','-p:DebugSymbols=false','-o',$client,'-m:1','-nr:false')
Native508 dotnet @('publish','ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj','-c','Release',
 '-r','win-x64','--self-contained','true','-p:UseAppHost=true','-p:UseSharedCompilation=false',
 '-p:DebugType=portable','-p:DebugSymbols=true','-o',$backend,'-m:1','-nr:false')
Native508 python @('ci/runtime509-proof.py','capture','--backend',$backend,'--source-commit',$env:GITHUB_SHA,'--output',(Join-Path $area 'runtime-before509.json'))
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
Native508 python @('ci/runtime509-proof.py','verify','--backend',$backend,'--source-commit',$env:GITHUB_SHA,
 '--capture',(Join-Path $area 'runtime-before509.json'),'--auth',(Join-Path $area 'http508\HTTP508.json'),
 '--staff',(Join-Path $area 'http-staff509\HTTP_STAFF509.json'),'--transport',(Join-Path $area 'http-transport509\HTTP509_TRANSPORT.json'),
 '--output',(Join-Path $area 'runtime-proof509.json'))
foreach($required in @('SchoolManagement.Mobile.exe','SchoolManagement.Mobile.dll','resources.pri')){
 if(!(Test-Path -LiteralPath (Join-Path $client $required))){throw ('Required Windows output missing: '+$required)}
}
if((Get-ChildItem -LiteralPath $client -Recurse -File -Filter '*.xlsx').Count -ne 0){throw 'Local-only spreadsheets unexpectedly appeared on the runner.'}
$manifest=Get-Content -LiteralPath (Join-Path $root 'ci\windows509-source-manifest.json') -Raw | ConvertFrom-Json
$report=[ordered]@{
 format=1;purpose='Windows 509 compiled source and synthetic acceptance; exact local resources restored before final packaging';
 final_release=509;client_version='13.10.317';source_commit=$env:GITHUB_SHA;source_aggregate_sha256=$manifest.source_aggregate_sha256;
 sdk="$sdkVersion";runner_os=$env:RUNNER_OS;runner_image=$env:ImageVersion;
 generic_client=$true;signing_key_accessed=$false;local_spreadsheets_uploaded=$false;
 node_tests_passed=$true;chromium_tests_passed=$true;windows_http_postgresql_checks_passed=$httpProof.passed;
 transport_node_checks_passed=41;transport_chromium_checks_passed=8;
 staff_http_postgresql_checks_passed=$staffProof.passed;transport_http_postgresql_checks_passed=$transportProof.passed;
 client_dll_sha256=(Get-FileHash -LiteralPath (Join-Path $client 'SchoolManagement.Mobile.dll') -Algorithm SHA256).Hash.ToLowerInvariant();
 backend_dll_sha256=(Get-FileHash -LiteralPath (Join-Path $backend 'SchoolManagement.SyncApi.dll') -Algorithm SHA256).Hash.ToLowerInvariant();
 backend_runtime_proof_sha256=(Get-FileHash -LiteralPath (Join-Path $area 'runtime-proof509.json') -Algorithm SHA256).Hash.ToLowerInvariant();
 completed_utc=[DateTime]::UtcNow.ToString('O')
}
$report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $area 'build-report.json') -Encoding utf8
