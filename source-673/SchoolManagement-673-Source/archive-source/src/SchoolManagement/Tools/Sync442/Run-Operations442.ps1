[CmdletBinding()]
param([ValidateSet('All','References','Reopen')][string]$Scenario='All',[string]$BackendDirectory='')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$fixture=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ('artifacts\Network437\Integration-'+[Guid]::NewGuid().ToString('N'))
$backend=if($BackendDirectory){Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $BackendDirectory -Area 'artifacts\Build435'}else{Join-Path (Find-SchoolPreparedBuild435 -ProjectRoot $root -Target BackendWindows) 'Backend'}
if(!(Test-Path -LiteralPath (Join-Path $backend 'SchoolManagement.SyncApi.exe') -PathType Leaf)){throw 'Synthetic test backend is missing; existing services were not changed.'}
$pg=Join-Path $root 'Dependencies\PostgreSQL\bin'
foreach($port in @(5355,5353)){if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue){throw 'Isolated test port occupied; no existing service changed.'}}
New-Item -ItemType Directory -Path $fixture | Out-Null
$owner=[Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls $fixture /inheritance:r /grant:r "$($owner):(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
if($LASTEXITCODE -ne 0){throw 'Could not restrict synthetic fixture'}
function Secret { $b=New-Object byte[] 32;$r=[Security.Cryptography.RandomNumberGenerator]::Create();try{$r.GetBytes($b)}finally{$r.Dispose()};return [BitConverter]::ToString($b).Replace('-','').ToLowerInvariant() }
$ownerPassword=Secret;$runtimePassword=Secret;$bootstrap=Secret
[IO.File]::WriteAllText((Join-Path $fixture 'owner.private'),$ownerPassword)
[IO.File]::WriteAllText((Join-Path $fixture 'bootstrap.private'),$bootstrap)
[IO.File]::WriteAllText((Join-Path $fixture 'connection.private'),('Host=127.0.0.1;Port=5355;Database=qa_network437;Username=school_runtime437;Password='+$runtimePassword))
$cluster=Join-Path $fixture 'postgres'
$vars=@('PGPASSWORD','PGCLIENTENCODING','SCHOOL_DB_CONNECTION_FILE','SCHOOL_DB_CONNECTION','SCHOOL_BOOTSTRAP_KEY_FILE','SCHOOL_BOOTSTRAP_KEY','NativeApi__Enabled','SyncV2__RowStorageEnabled','NativeApi__AllowSchoolRegistration','Supabase__Enabled','SCHOOL_QA437_HOME','SCHOOL_QA442_BACKEND','SCHOOL_QA442_SCENARIO')
$saved=@{};foreach($v in $vars){$saved[$v]=[Environment]::GetEnvironmentVariable($v,'Process')}
$child=$null;$started=$false
function Sql([string]$user,[string]$database,[string]$statement){
 $statement | & (Join-Path $pg 'psql.exe') -X -w -q -h 127.0.0.1 -p 5355 -U $user -d $database -v ON_ERROR_STOP=1 *> (Join-Path $fixture 'sql.log')
 if($LASTEXITCODE -ne 0){throw 'Synthetic SQL failed; see private fixture log.'}
}
try {
 & (Join-Path $pg 'initdb.exe') -D $cluster -U postgres ('--pwfile='+(Join-Path $fixture 'owner.private')) -A scram-sha-256 --encoding=UTF8 --locale=C *> (Join-Path $fixture 'initdb.log')
 if($LASTEXITCODE -ne 0){throw 'Isolated initdb failed'}
 $start=Start-Process -FilePath (Join-Path $pg 'pg_ctl.exe') -ArgumentList @('-D',('"'+$cluster+'"'),'-l',('"'+(Join-Path $fixture 'postgres.log')+'"'),'-o','"-h 127.0.0.1 -p 5355"','-w','start') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $fixture 'pg-start.log') -RedirectStandardError (Join-Path $fixture 'pg-start-error.log')
 $null=$start.Handle
 if(!$start.WaitForExit(30000)){throw 'pg_ctl did not finish starting the isolated cluster'}
 if($start.ExitCode -ne 0){throw 'Isolated PostgreSQL failed to start'};$started=$true
 $env:PGPASSWORD=$ownerPassword;$env:PGCLIENTENCODING='UTF8'
 Sql 'postgres' 'postgres' ("CREATE ROLE school_runtime437 LOGIN PASSWORD '"+$runtimePassword+"';")
 Sql 'postgres' 'postgres' 'CREATE DATABASE qa_network437 OWNER school_runtime437;'
 $env:PGPASSWORD=$runtimePassword
 foreach($file in (Get-ChildItem -LiteralPath (Join-Path $root 'ServerV2\SchoolManagement.SyncApi\Sql') -Filter '*.sql' | Sort-Object Name)){
  $oldPreference=$ErrorActionPreference
  try{$ErrorActionPreference='Continue'; & (Join-Path $pg 'psql.exe') -X -w -q -h 127.0.0.1 -p 5355 -U school_runtime437 -d qa_network437 -v ON_ERROR_STOP=1 -f $file.FullName *> (Join-Path $fixture ($file.BaseName+'.log'));$sqlExit=$LASTEXITCODE}
  finally{$ErrorActionPreference=$oldPreference}
  if($sqlExit -ne 0){throw 'Isolated schema failed'}
 }
 $env:SCHOOL_DB_CONNECTION_FILE=Join-Path $fixture 'connection.private';$env:SCHOOL_DB_CONNECTION=$null
 $env:SCHOOL_BOOTSTRAP_KEY_FILE=Join-Path $fixture 'bootstrap.private';$env:SCHOOL_BOOTSTRAP_KEY=$null
 $env:NativeApi__Enabled='true';$env:SyncV2__RowStorageEnabled='true';$env:NativeApi__AllowSchoolRegistration='true';$env:Supabase__Enabled='false';$env:SCHOOL_QA437_HOME=$fixture;$env:SCHOOL_QA442_BACKEND=$backend;$env:SCHOOL_QA442_SCENARIO=$Scenario
 $child=Start-Process -FilePath (Join-Path $backend 'SchoolManagement.SyncApi.exe') -WorkingDirectory $backend -ArgumentList @('--urls','http://127.0.0.1:5353') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $fixture 'server.log') -RedirectStandardError (Join-Path $fixture 'server-error.log')
 $ready=$false
 for($i=0;$i -lt 25;$i++){
  if($child.HasExited){throw 'Isolated API stopped'}
  try{$h=Invoke-RestMethod 'http://127.0.0.1:5353/health' -TimeoutSec 2;if($h.ok -eq $true){$ready=$true;break}}
  catch{Write-Verbose ('Waiting for isolated API: '+$_.Exception.GetType().Name)}
  Start-Sleep -Milliseconds 400
 }
 if(!$ready){throw 'Isolated API did not become ready'}
 $testScript='..\..\Tests\Sync442\operations-http.cjs'
 & node (Join-Path $PSScriptRoot $testScript);if($LASTEXITCODE -ne 0){throw 'Integration failed; inspect its report.'}
} finally {
 if($child -and !$child.HasExited){Stop-Process -Id $child.Id;$child.WaitForExit(10000)|Out-Null}
 if($started){& (Join-Path $pg 'pg_ctl.exe') -D $cluster -m fast -w stop *> (Join-Path $fixture 'pg-stop.log');if($LASTEXITCODE -ne 0){Write-Warning ('Stop only this synthetic cluster manually: '+$cluster)}}
 foreach($v in $vars){[Environment]::SetEnvironmentVariable($v,$saved[$v],'Process')}
 $ownerPassword='';$runtimePassword='';$bootstrap=''
 Write-Host ('Synthetic fixture retained: '+$fixture)
}

