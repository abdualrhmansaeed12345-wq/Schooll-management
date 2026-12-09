[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Set-Location -LiteralPath $root
$area=Join-Path $root 'artifacts\Windows508'
New-Item -ItemType Directory -Force $area | Out-Null
function Native508([string]$File,[string[]]$Arguments){
 & $File @Arguments
 if($LASTEXITCODE -ne 0){throw ('Native command failed: '+$File+' (exit '+$LASTEXITCODE+')')}
}
$sdkVersion=& dotnet --version
if($LASTEXITCODE -ne 0 -or "$sdkVersion" -ne '10.0.400'){throw ('Expected isolated .NET SDK 10.0.400, found '+$sdkVersion)}
Native508 dotnet @('--info')
Native508 dotnet @('workload','install','maui-windows','--skip-manifest-update','--disable-parallel')
Native508 dotnet @('workload','list')

# This script only downloads/extracts into the checkout and validates signatures.
# It does not install PostgreSQL, Tailscale, WebView2, VC++, a school or a service.
. (Join-Path $PSScriptRoot 'windows508-prerequisites.ps1') -ProjectRoot $root

& node --test Tests/Connection508/first-login.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'connection508-node.log')
if($LASTEXITCODE -ne 0){throw 'Connection508 Node policy tests failed.'}
$browserModules=Join-Path $root 'node_modules'
if(Test-Path -LiteralPath $browserModules){throw 'A fresh checkout without root node_modules is required.'}
try {
 Native508 npm.cmd @('install','--ignore-scripts','--no-save','--package-lock=false','playwright@1.65.0')
 Native508 npx.cmd @('--no-install','playwright','install','chromium')
 $env:SCHOOL508_SCREENSHOT_DIR=Join-Path $area 'screenshots'
 & node --test Tests/Connection508/client.browser.test.cjs 2>&1 | Tee-Object -FilePath (Join-Path $area 'connection508-browser.log')
 if($LASTEXITCODE -ne 0){throw 'Connection508 Chromium tests failed.'}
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
 '-p:SchoolGenericBuild=true','-p:ApplicationVersion=508','-p:ApplicationDisplayVersion=13.10.316',
 '-p:UseSharedCompilation=false','-p:PublishReadyToRun=false','-p:DebugType=None','-p:DebugSymbols=false','-o',$client,'-m:1','-nr:false')
Native508 dotnet @('publish','ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj','-c','Release',
 '-r','win-x64','--self-contained','true','-p:UseAppHost=true','-p:UseSharedCompilation=false',
 '-p:DebugType=portable','-p:DebugSymbols=true','-o',$backend,'-m:1','-nr:false')
Native508 python @('Tests/Hosted508/http508.py',
 '--pg-bin',(Join-Path $root 'Dependencies\PostgreSQL\bin'),
 '--pg-lib',(Join-Path $root 'Dependencies\PostgreSQL\lib'),
 '--server',(Join-Path $backend 'SchoolManagement.SyncApi.exe'),
 '--source',(Join-Path $root 'ServerV2\SchoolManagement.SyncApi'),
 '--output',(Join-Path $area 'http508'))
$httpProof=Get-Content -LiteralPath (Join-Path $area 'http508\HTTP508.json') -Raw | ConvertFrom-Json
if($httpProof.passed -ne 63 -or $httpProof.failures.Count -ne 0 -or !$httpProof.processesStopped){throw 'Windows HTTP/PostgreSQL acceptance gate failed.'}
foreach($required in @('SchoolManagement.Mobile.exe','SchoolManagement.Mobile.dll','resources.pri')){
 if(!(Test-Path -LiteralPath (Join-Path $client $required))){throw ('Required Windows output missing: '+$required)}
}
if((Get-ChildItem -LiteralPath $client -Recurse -File -Filter '*.xlsx').Count -ne 0){throw 'Local-only spreadsheets unexpectedly appeared on the runner.'}
$bridge=Join-Path $area 'school-bridge-windows-x64.exe'
Push-Location (Join-Path $root 'Tools\Hybrid435\bridge')
try {
 $env:CGO_ENABLED='0';$env:GOOS='windows';$env:GOARCH='amd64'
 Native508 go @('version')
 Native508 go @('build','-trimpath','-ldflags=-s -w','-o',$bridge,'.')
} finally {Pop-Location}

# This is an internal verified base for the unchanged local BundleRefresh --full
# path. Release 1 is never distributed; the final package is assembled as 508
# only after all unchanged local loose assets are restored and hashed.
& (Join-Path $root 'Tools\SchoolSetup\Build-Setup.ps1') `
 -WindowsBuild $client -BackendBuild $backend `
 -WebViewInstaller (Join-Path $root 'artifacts\Downloads435\WebView2.exe') `
 -VcRuntimeInstaller (Join-Path $root 'artifacts\Downloads435\vc_redist.x64.exe') `
 -TailscaleInstaller (Join-Path $root 'artifacts\Downloads435\tailscale-setup-1.104.2-amd64.msi') `
 -BridgeBinary $bridge -PackageRoot (Join-Path $area 'Base') -ReleaseNumber 1
$setup=Join-Path $area 'Base\Wizard\SchoolSetup.exe'
$payload=Join-Path $area 'Base\Payload'
Native508 $setup @('--verify-package',$payload)
$manifest=Get-Content -LiteralPath (Join-Path $root 'ci\windows508-source-manifest.json') -Raw | ConvertFrom-Json
$delivery=Join-Path $area 'Base\Delivery\SchoolSetup.exe'
$report=[ordered]@{
 format=1;purpose='Internal verified base; local asset restoration and final release 508 packaging required';
 final_release=508;client_version='13.10.316';internal_base_release=1;
 source_commit=$env:GITHUB_SHA;source_aggregate_sha256=$manifest.source_aggregate_sha256;
 sdk="$sdkVersion";runner_os=$env:RUNNER_OS;runner_image=$env:ImageVersion;
 generic_client=$true;signing_key_accessed=$false;local_spreadsheets_uploaded=$false;
 node_tests_passed=$true;chromium_tests_passed=$true;package_verify_passed=$true;
 windows_http_postgresql_checks_passed=$httpProof.passed;
 client_dll_sha256=(Get-FileHash -LiteralPath (Join-Path $client 'SchoolManagement.Mobile.dll') -Algorithm SHA256).Hash.ToLowerInvariant();
 backend_dll_sha256=(Get-FileHash -LiteralPath (Join-Path $backend 'SchoolManagement.SyncApi.dll') -Algorithm SHA256).Hash.ToLowerInvariant();
 backend_pdb_sha256=(Get-FileHash -LiteralPath (Join-Path $backend 'SchoolManagement.SyncApi.pdb') -Algorithm SHA256).Hash.ToLowerInvariant();
 internal_package_sha256=(Get-FileHash -LiteralPath $delivery -Algorithm SHA256).Hash.ToLowerInvariant();
 internal_package_bytes=(Get-Item -LiteralPath $delivery).Length;
 completed_utc=[DateTime]::UtcNow.ToString('O')
}
$report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $area 'build-report.json') -Encoding utf8
Write-Output ($report | ConvertTo-Json -Depth 5)
