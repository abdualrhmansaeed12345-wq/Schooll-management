[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
Set-Location -LiteralPath $root
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
$fixtureHome=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ('artifacts\TeacherSync4353\Integration-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixtureHome | Out-Null
$owner=[Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls $fixtureHome /inheritance:r /grant:r "${owner}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
if($LASTEXITCODE -ne 0){throw 'Could not restrict private test configuration'}
$primary=Join-Path $root 'artifacts\LocalHost435\SCH-QRWBRJN'
$cfg=Get-Content -LiteralPath (Join-Path $primary 'host.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$backend=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $cfg.backend -Area 'artifacts\Build435'
$pg=Join-Path $root 'Dependencies\PostgreSQL\bin\psql.exe'
$dbname='qa_teacher436_'+[Guid]::NewGuid().ToString('N')
if($dbname -notmatch '^qa_teacher436_[a-f0-9]{32}$'){throw 'Unsafe test database name'}
if(Get-NetTCPConnection -LocalPort 5253 -State Listen -ErrorAction SilentlyContinue){throw 'Test port occupied; no existing service changed.'}
$connection=[IO.File]::ReadAllText((Join-Path $primary 'database.private')).Trim()
$runtimeDb=([regex]::Match($connection,'(?i)(?:^|;)Database=([^;]+)')).Groups[1].Value
if($runtimeDb -ne 'school_local435'){throw 'Unexpected primary configuration'}
$fixtureConnection=[regex]::Replace($connection,'(?i)(?<=Database=)[^;]+',$dbname)
$secretBytes=New-Object byte[] 32;$rng=[Security.Cryptography.RandomNumberGenerator]::Create();try{$rng.GetBytes($secretBytes)}finally{$rng.Dispose()};$secret=[BitConverter]::ToString($secretBytes).Replace('-','').ToLowerInvariant()
[IO.File]::WriteAllText((Join-Path $fixtureHome 'connection.private'),$fixtureConnection)
[IO.File]::WriteAllText((Join-Path $fixtureHome 'bootstrap.private'),$secret)
$vars=@('PGPASSWORD','PGCLIENTENCODING','SCHOOL_DB_CONNECTION_FILE','SCHOOL_DB_CONNECTION','SCHOOL_BOOTSTRAP_KEY_FILE','SCHOOL_BOOTSTRAP_KEY','NativeApi__Enabled','SyncV2__RowStorageEnabled','NativeApi__AllowSchoolRegistration','Supabase__Enabled','SCHOOL_QA436_HOME')
$saved=@{};foreach($v in $vars){$saved[$v]=[Environment]::GetEnvironmentVariable($v,'Process')}
$child=$null;$created=$false
function Sql([string]$database,[string]$statement){
 $result=$statement | & $pg -X -w -q -h 127.0.0.1 -p 5155 -U postgres -d $database -v ON_ERROR_STOP=1 2>&1
 if($LASTEXITCODE -ne 0){throw 'Isolated SQL fixture step failed; no production statement was requested.'}
}
try {
 $env:PGPASSWORD=[IO.File]::ReadAllText((Join-Path $primary 'postgres-owner.private')).Trim();$env:PGCLIENTENCODING='UTF8'
 Sql 'postgres' ('CREATE DATABASE '+$dbname+' OWNER school_runtime435;');$created=$true
 foreach($f in (Get-ChildItem -LiteralPath (Join-Path $root 'ServerV2\SchoolManagement.SyncApi\Sql') -Filter '*.sql' | Sort-Object Name)){
  $runtimePassword=([regex]::Match($fixtureConnection,'(?i)(?:^|;)Password=([^;]+)')).Groups[1].Value
  $env:PGPASSWORD=$runtimePassword
  $prior=$ErrorActionPreference;$ErrorActionPreference='Continue'
  & $pg -X -w -q -h 127.0.0.1 -p 5155 -U school_runtime435 -d $dbname -v ON_ERROR_STOP=1 -f $f.FullName *> (Join-Path $fixtureHome ($f.BaseName+'.log'));$ec=$LASTEXITCODE
  $ErrorActionPreference=$prior;if($ec -ne 0){throw ('Isolated schema failed: '+$f.Name)}
 }
 $env:SCHOOL_DB_CONNECTION_FILE=Join-Path $fixtureHome 'connection.private';$env:SCHOOL_DB_CONNECTION=$null
 $env:SCHOOL_BOOTSTRAP_KEY_FILE=Join-Path $fixtureHome 'bootstrap.private';$env:SCHOOL_BOOTSTRAP_KEY=$null
 $env:NativeApi__Enabled='true';$env:SyncV2__RowStorageEnabled='true';$env:NativeApi__AllowSchoolRegistration='true';$env:Supabase__Enabled='false';$env:SCHOOL_QA436_HOME=$fixtureHome
 $child=Start-Process -FilePath (Join-Path $backend 'SchoolManagement.SyncApi.exe') -WorkingDirectory $backend -ArgumentList @('--urls','http://127.0.0.1:5253') -PassThru -RedirectStandardOutput (Join-Path $fixtureHome 'server.log') -RedirectStandardError (Join-Path $fixtureHome 'server-error.log')
 $ready=$false;for($i=0;$i -lt 25;$i++){if($child.HasExited){throw 'Isolated API stopped'};try{$h=Invoke-RestMethod 'http://127.0.0.1:5253/health' -TimeoutSec 2;if($h.ok -eq $true){$ready=$true;break}}catch{};Start-Sleep -Milliseconds 400}
 if(!$ready){throw 'Isolated API did not become ready'}
 & node (Join-Path $PSScriptRoot 'teacher-integration436.cjs');if($LASTEXITCODE -ne 0){throw 'Integration tests failed; inspect the safe report.'}
} finally {
 if($child -and !$child.HasExited){Stop-Process -Id $child.Id; $child.WaitForExit(10000) | Out-Null}
 if($created){$env:PGPASSWORD=[IO.File]::ReadAllText((Join-Path $primary 'postgres-owner.private')).Trim();try{Sql 'postgres' ('DROP DATABASE '+$dbname+';')}catch{Write-Warning ('Isolated test database retained: '+$dbname)}}
 foreach($v in $vars){[Environment]::SetEnvironmentVariable($v,$saved[$v],'Process')}
 $secret='';$runtimePassword='';$fixtureConnection='';$connection=''
 Write-Host ('Test evidence: '+$fixtureHome)
}
