'use strict';
// Narrow, backed-up path changes. Never opens SchoolData or any other project.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),stamp=new Date().toISOString().replace(/[-:.TZ]/g,''),work=path.join(root,'artifacts','Maintenance435','InFolder-'+stamp),backup=path.join(work,'Before');
assert.equal(root.toLowerCase(),'d:\\schoolmanagement_435_full_source');fs.mkdirSync(backup,{recursive:true});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),changes=[];
function edit(p,fn){const file=path.join(root,p),old=fs.readFileSync(file),text=old.toString('utf8').replace(/^\uFEFF/,''),next=fn(text);assert.notEqual(next,text,'No change: '+p);const dest=path.join(backup,p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,old,{flag:'wx'});assert.equal(hash(fs.readFileSync(dest)),hash(old));const output=(p.endsWith('.ps1')?'\uFEFF':'')+next;fs.writeFileSync(file,output,'utf8');changes.push({path:p,before:hash(old),after:hash(fs.readFileSync(file))});}
function one(s,a,b){assert.equal(s.split(a).length,2,'Expected unique source: '+a.slice(0,100));return s.replace(a,b);}
edit('Tools/SourceDelivery435/Build.ps1',s=>{
 s=one(s,"& (Join-Path $PSScriptRoot 'Check-Environment435.ps1') -Target $Target\nif(!$OutputRoot){$OutputRoot=Join-Path (Join-Path $env:USERPROFILE 'SchoolBuild435')", ". (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')\nif(!$OutputRoot){$OutputRoot=Join-Path (Join-Path $root 'artifacts\\Build435')");
 s=one(s,"$output=[IO.Path]::GetFullPath($OutputRoot)\nif($output -eq $root -or $output.StartsWith($root.TrimEnd([char[]]'\\/')+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Build output must be outside the source tree.'}","$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputRoot -Area 'artifacts\\Build435'\n& (Join-Path $PSScriptRoot 'Check-Environment435.ps1') -Target $Target");
 s=s.replace('Choose -OutputRoot on a drive with at least 2 GB free.','Free space on this project drive; output is restricted to this project. At least 2 GB is required.');
 s=one(s,"Push-Location $root\ntry {",`# Build-generated temporary files and tool state stay in the selected project.
$stateRoot=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'artifacts\\ToolState435'
$environment=@{TEMP=(Join-Path $output 'temp');TMP=(Join-Path $output 'temp');DOTNET_CLI_HOME=(Join-Path $stateRoot 'dotnet');NUGET_PACKAGES=(Join-Path $stateRoot 'nuget-packages');NUGET_HTTP_CACHE_PATH=(Join-Path $stateRoot 'nuget-http');NUGET_PLUGINS_CACHE_PATH=(Join-Path $stateRoot 'nuget-plugins');GOCACHE=(Join-Path $stateRoot 'go-cache');GOPATH=(Join-Path $stateRoot 'go');GOMODCACHE=(Join-Path $stateRoot 'go-mod');DOTNET_CLI_TELEMETRY_OPTOUT='1';DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1';DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE='true';DOTNET_NOLOGO='1'}
$savedEnvironment=@{}
foreach($name in $environment.Keys){$savedEnvironment[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
Push-Location $root
try {
    foreach($name in $environment.Keys){if($name -notmatch '^DOTNET_(CLI_TELEMETRY|SKIP_FIRST|CLI_WORKLOAD|NOLOGO)'){New-Item -ItemType Directory -Path $environment[$name] -Force | Out-Null};[Environment]::SetEnvironmentVariable($name,$environment[$name],'Process')}
`);
 s=one(s,"    Pop-Location\n}","    foreach($name in $savedEnvironment.Keys){[Environment]::SetEnvironmentVariable($name,$savedEnvironment[$name],'Process')}\n    Pop-Location\n}");
 return s;
});
edit('Directory.Build.props',s=>one(s,'obj\\**;bin\\**;artifacts\\**</DefaultItemExcludes>','obj\\**;bin\\**;artifacts\\**;$(MSBuildThisFileDirectory)artifacts\\**;Dependencies\\**;$(MSBuildThisFileDirectory)Dependencies\\**</DefaultItemExcludes>'));
edit('Tools/SourceDelivery435/audit-source.cjs',s=>one(s,"['bin','obj','.git','node_modules']","['bin','obj','.git','.vs','node_modules','artifacts','Dependencies','SchoolData']"));
edit('Tests/FullSource435/package.test.cjs',s=>one(s,"assert(s.includes('outside the source tree'));","assert(s.includes('Resolve-SchoolProjectPath435'));assert(s.includes(\"-Area 'artifacts\\\\Build435'\"));"));
edit('Tests/SourceDelivery435/powershell-tools.test.cjs',s=>{
 s=one(s,"fs.mkdtempSync(path.join(os.tmpdir(),'School435-verify-'))","fs.mkdtempSync(path.join((fs.mkdirSync(path.join(root,'artifacts/TestTemp435'),{recursive:true}),path.join(root,'artifacts/TestTemp435')),'School435-verify-'))");
 s=one(s,'cwd:os.tmpdir()','cwd:f.temp');return one(s,'build keeps generated intermediate files outside the source tree','build separates generated intermediate files from application source');
});
edit('Deployment/Hybrid435/Initialize-LocalSchool435.ps1',s=>{
 s=one(s,"[string]$HostRoot = (Join-Path $env:LOCALAPPDATA ('SchoolLocalHost435\\' + $SchoolId))","[string]$HostRoot = ''");
 s=one(s,"if (Test-Path $HostRoot) { throw 'Target folder exists. Refusing to overwrite a database or partial setup.' }\n$SourceRoot=(Resolve-Path (Join-Path $PSScriptRoot '..\\..')).Path",`$SourceRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\\..'))
. (Join-Path $SourceRoot 'Tools\\SourceDelivery435\\ProjectPaths435.ps1')
if([string]::IsNullOrWhiteSpace($HostRoot)){$HostRoot=Join-Path $SourceRoot ('artifacts\\LocalHost435\\'+$SchoolId)}
$HostRoot=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $HostRoot -Area 'artifacts\\LocalHost435'
$PgBin=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $PgBin
$PublishedBackend=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $PublishedBackend -Area 'artifacts\\Build435'
$BridgeExe=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $BridgeExe
if(Test-Path -LiteralPath $HostRoot){throw 'Target folder exists. Refusing to overwrite a database or partial setup.'}`);
 s=one(s,'New-Item -ItemType Directory -Path $HostRoot | Out-Null','New-Item -ItemType Directory -Path $HostRoot -Force | Out-Null');
 return s;
});
edit('Deployment/Hybrid435/Start-LocalSchool435.ps1',s=>{
 s=one(s,"$ErrorActionPreference='Stop';$HostRoot=[IO.Path]::GetFullPath($HostRoot)",`$ErrorActionPreference='Stop'
$SourceRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\\..'))
. (Join-Path $SourceRoot 'Tools\\SourceDelivery435\\ProjectPaths435.ps1')
$HostRoot=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $HostRoot -Area 'artifacts\\LocalHost435'`);
 s=one(s,"if($c.home -ne $HostRoot){throw 'Host configuration path does not match.'}",`if($c.home -ne $HostRoot){throw 'Host configuration path does not match.'}
$c.pgBin=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $c.pgBin
$c.backend=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $c.backend -Area 'artifacts\\Build435'
$c.bridgeExe=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $c.bridgeExe
foreach($relative in @('postgres-data','database.private','bootstrap.private','bridge\\local-host.json')){[void](Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path (Join-Path $HostRoot $relative) -Area 'artifacts\\LocalHost435')}`);
 return s;
});
edit('Deployment/Hybrid435/Build-Preview435.ps1',s=>`[CmdletBinding()]
param([string]$SourceRoot='', [string]$OutputRoot='', [switch]$BuildWindows, [switch]$BuildAndroid)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\\..'))
if($SourceRoot -and [IO.Path]::GetFullPath($SourceRoot).TrimEnd([char[]]'\\/') -ne $root.TrimEnd([char[]]'\\/')){throw 'Use this project folder only; another source root is not allowed.'}
. (Join-Path $root 'Tools\\SourceDelivery435\\ProjectPaths435.ps1')
if(!$OutputRoot){$OutputRoot=Join-Path $root ('artifacts\\Build435\\Preview-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss',[Globalization.CultureInfo]::InvariantCulture)+'-'+[Guid]::NewGuid().ToString('N').Substring(0,6))}
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputRoot -Area 'artifacts\\Build435'
if(Test-Path -LiteralPath $output){throw 'Output folder already exists. No existing delivery is overwritten.'}
& (Join-Path $root 'Tools\\SourceDelivery435\\Build.ps1') -Target BackendWindows -OutputRoot (Join-Path $output 'BackendWindows')
if($BuildWindows){& (Join-Path $root 'Tools\\SourceDelivery435\\Build.ps1') -Target Windows -OutputRoot (Join-Path $output 'Windows')}
if($BuildAndroid){& (Join-Path $root 'Tools\\SourceDelivery435\\Build.ps1') -Target AndroidDebug -OutputRoot (Join-Path $output 'AndroidDebug')}
Write-Host ('Preview output: '+$output)
`);
edit('.gitignore',s=>s+'\n# Optional local PostgreSQL runtime; never include it or private host data in source archives.\nDependencies/\n');
fs.writeFileSync(path.join(work,'PATH_CHANGE_BACKUP.json'),JSON.stringify({root,work,backup,changes,previousOutsideFoldersInspected:false,schoolDataRead:false},null,2));
fs.writeFileSync(path.join(root,'artifacts','Maintenance435','LATEST_PATH_REPAIR.txt'),work+'\n');
console.log(JSON.stringify({pathChanges:changes.length,backup,projectRoot:root,allProjectWritesUnderRoot:true,schoolDataTouched:false}));
