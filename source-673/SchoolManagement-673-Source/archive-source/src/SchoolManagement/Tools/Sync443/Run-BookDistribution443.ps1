[CmdletBinding()]
param([string]$BackendDirectory='',[string]$ComparisonBackendDirectory='',[string]$ResumeFixtureDirectory='')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$resumeFixture=![string]::IsNullOrWhiteSpace($ResumeFixtureDirectory)
if($resumeFixture -and $ComparisonBackendDirectory){throw 'Resume uses one corrected backend and cannot prepare or import the fixture again.'}
$fixture=if($resumeFixture){Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $ResumeFixtureDirectory -Area 'artifacts\Network437'}else{Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ('artifacts\Network437\Integration-'+[Guid]::NewGuid().ToString('N'))}
if($resumeFixture){
 if((Split-Path $fixture -Leaf) -notmatch '^Integration-[a-f0-9]{32}$'){throw 'Only an exact synthetic Integration fixture can resume.'}
 $marker=Get-Content -LiteralPath (Join-Path $fixture 'multipart443.private') -Raw|ConvertFrom-Json
 if($marker.format -ne 'synthetic-multipart443-canonical' -or $marker.state.schoolId -ne 'SCH-QABOOKBULK' -or $marker.parts.Count -ne 6 -or !(Test-Path -LiteralPath (Join-Path $fixture 'postgres\PG_VERSION') -PathType Leaf)){throw 'Canonical synthetic multipart resume marker is invalid; legacy originals must remain unchanged.'}
}
$backend=if($BackendDirectory){Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $BackendDirectory -Area 'artifacts\Build435'}else{Join-Path (Find-SchoolPreparedBuild435 -ProjectRoot $root -Target BackendWindows) 'Backend'}
if(!(Test-Path -LiteralPath (Join-Path $backend 'SchoolManagement.SyncApi.exe') -PathType Leaf)){throw 'Synthetic test backend is missing; existing services were not changed.'}
$comparisonBackend=if($ComparisonBackendDirectory){Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $ComparisonBackendDirectory -Area 'artifacts\Build435'}else{''}
if($comparisonBackend -and !(Test-Path -LiteralPath (Join-Path $comparisonBackend 'SchoolManagement.SyncApi.exe') -PathType Leaf)){throw 'Synthetic comparison backend is missing; existing services were not changed.'}
$pg=Join-Path $root 'Dependencies\PostgreSQL\bin'
foreach($port in @(5355,5353)){if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue){throw 'Isolated test port occupied; no existing service changed.'}}
if(!$resumeFixture){
 New-Item -ItemType Directory -Path $fixture | Out-Null
 $owner=[Security.Principal.WindowsIdentity]::GetCurrent().Name
 & icacls $fixture /inheritance:r /grant:r "$($owner):(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
 if($LASTEXITCODE -ne 0){throw 'Could not restrict synthetic fixture'}
}
function Secret { $b=New-Object byte[] 32;$r=[Security.Cryptography.RandomNumberGenerator]::Create();try{$r.GetBytes($b)}finally{$r.Dispose()};return [BitConverter]::ToString($b).Replace('-','').ToLowerInvariant() }
if($resumeFixture){
 $connection=Get-Content -LiteralPath (Join-Path $fixture 'connection.private') -Raw
 if($connection -notmatch '^Host=127\.0\.0\.1;Port=5355;Database=qa_network437;Username=school_runtime437;Password=([a-f0-9]{64})$'){throw 'Resume connection must be the isolated synthetic database.'}
 $runtimePassword=$Matches[1];$ownerPassword=(Get-Content -LiteralPath (Join-Path $fixture 'owner.private') -Raw).Trim();$bootstrap=(Get-Content -LiteralPath (Join-Path $fixture 'bootstrap.private') -Raw).Trim()
 if($ownerPassword -notmatch '^[a-f0-9]{64}$' -or $bootstrap -notmatch '^[a-f0-9]{64}$'){throw 'Synthetic fixture credentials are invalid.'}
} else {
 $ownerPassword=Secret;$runtimePassword=Secret;$bootstrap=Secret
 [IO.File]::WriteAllText((Join-Path $fixture 'owner.private'),$ownerPassword)
 [IO.File]::WriteAllText((Join-Path $fixture 'bootstrap.private'),$bootstrap)
 [IO.File]::WriteAllText((Join-Path $fixture 'connection.private'),('Host=127.0.0.1;Port=5355;Database=qa_network437;Username=school_runtime437;Password='+$runtimePassword))
}
$cluster=Join-Path $fixture 'postgres'
$vars=@('PGPASSWORD','PGCLIENTENCODING','SCHOOL_DB_CONNECTION_FILE','SCHOOL_DB_CONNECTION','SCHOOL_BOOTSTRAP_KEY_FILE','SCHOOL_BOOTSTRAP_KEY','NativeApi__Enabled','SyncV2__RowStorageEnabled','NativeApi__AllowSchoolRegistration','Supabase__Enabled','SCHOOL_QA437_HOME','SCHOOL_QA442_BACKEND','SCHOOL_QA443_BACKEND','SCHOOL_QA443_PHASE')
$saved=@{};foreach($v in $vars){$saved[$v]=[Environment]::GetEnvironmentVariable($v,'Process')}
$child=$null;$started=$false
function Sql([string]$user,[string]$database,[string]$statement){
 $statement | & (Join-Path $pg 'psql.exe') -X -w -q -h 127.0.0.1 -p 5355 -U $user -d $database -v ON_ERROR_STOP=1 *> (Join-Path $fixture 'sql.log')
 if($LASTEXITCODE -ne 0){throw 'Synthetic SQL failed; see private fixture log.'}
}
function Start-IsolatedApi443([string]$directory){
 $env:SCHOOL_QA443_BACKEND=$directory
 $phaseName=$env:SCHOOL_QA443_PHASE+'-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff')
 $script:child=Start-Process -FilePath (Join-Path $directory 'SchoolManagement.SyncApi.exe') -WorkingDirectory $directory -ArgumentList @('--urls','http://127.0.0.1:5353') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $fixture ('server-'+$phaseName+'.log')) -RedirectStandardError (Join-Path $fixture ('server-error-'+$phaseName+'.log'))
 $ready=$false
 for($i=0;$i -lt 25;$i++){
  if($script:child.HasExited){throw 'Isolated API stopped'}
  try{$health=Invoke-RestMethod 'http://127.0.0.1:5353/health' -TimeoutSec 2;if($health.ok -eq $true){$ready=$true;break}}
  catch{Write-Verbose ('Waiting for isolated API: '+$_.Exception.GetType().Name)}
  Start-Sleep -Milliseconds 400
 }
 if(!$ready){throw 'Isolated API did not become ready'}
}
function Stop-IsolatedApi443 {
 if($script:child -and !$script:child.HasExited){Stop-Process -Id $script:child.Id;$script:child.WaitForExit(10000)|Out-Null}
}
function Run-IsolatedChecks443 {
 & node (Join-Path $root 'Tests\Sync443\book-distribution-http.cjs')
 if($LASTEXITCODE -ne 0){throw 'Integration failed; inspect its report.'}
}
try {
 if(!$resumeFixture){
  & (Join-Path $pg 'initdb.exe') -D $cluster -U postgres ('--pwfile='+(Join-Path $fixture 'owner.private')) -A scram-sha-256 --encoding=UTF8 --locale=C *> (Join-Path $fixture 'initdb.log')
  if($LASTEXITCODE -ne 0){throw 'Isolated initdb failed'}
 }
 $start=Start-Process -FilePath (Join-Path $pg 'pg_ctl.exe') -ArgumentList @('-D',('"'+$cluster+'"'),'-l',('"'+(Join-Path $fixture 'postgres.log')+'"'),'-o','"-h 127.0.0.1 -p 5355"','-w','start') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $fixture 'pg-start.log') -RedirectStandardError (Join-Path $fixture 'pg-start-error.log')
 $null=$start.Handle
 if(!$start.WaitForExit(30000)){throw 'pg_ctl did not finish starting the isolated cluster'}
 if($start.ExitCode -ne 0){throw 'Isolated PostgreSQL failed to start'};$started=$true
 $env:PGPASSWORD=$ownerPassword;$env:PGCLIENTENCODING='UTF8'
 if(!$resumeFixture){
  Sql 'postgres' 'postgres' ("CREATE ROLE school_runtime437 LOGIN PASSWORD '"+$runtimePassword+"';")
  Sql 'postgres' 'postgres' 'CREATE DATABASE qa_network437 OWNER school_runtime437;'
  $env:PGPASSWORD=$runtimePassword
  foreach($file in (Get-ChildItem -LiteralPath (Join-Path $root 'ServerV2\SchoolManagement.SyncApi\Sql') -Filter '*.sql' | Sort-Object Name)){
  $oldPreference=$ErrorActionPreference
  try{$ErrorActionPreference='Continue'; & (Join-Path $pg 'psql.exe') -X -w -q -h 127.0.0.1 -p 5355 -U school_runtime437 -d qa_network437 -v ON_ERROR_STOP=1 -f $file.FullName *> (Join-Path $fixture ($file.BaseName+'.log'));$sqlExit=$LASTEXITCODE}
  finally{$ErrorActionPreference=$oldPreference}
  if($sqlExit -ne 0){throw 'Isolated schema failed'}
  }
 }
 $env:PGPASSWORD=$runtimePassword
 $env:SCHOOL_DB_CONNECTION_FILE=Join-Path $fixture 'connection.private';$env:SCHOOL_DB_CONNECTION=$null
 $env:SCHOOL_BOOTSTRAP_KEY_FILE=Join-Path $fixture 'bootstrap.private';$env:SCHOOL_BOOTSTRAP_KEY=$null
 $env:NativeApi__Enabled='true';$env:SyncV2__RowStorageEnabled='true';$env:NativeApi__AllowSchoolRegistration='true';$env:Supabase__Enabled='false';$env:SCHOOL_QA437_HOME=$fixture;$env:SCHOOL_QA442_BACKEND=$backend;$env:SCHOOL_QA443_BACKEND=$backend
 if($resumeFixture){
  $env:SCHOOL_QA443_PHASE='ReplayMultipart';Start-IsolatedApi443 $backend;Run-IsolatedChecks443
 } elseif($comparisonBackend){
  $env:SCHOOL_QA443_PHASE='PrepareMultipart';Start-IsolatedApi443 $backend;Run-IsolatedChecks443
  Stop-IsolatedApi443
  $env:SCHOOL_QA443_PHASE='ReplayMultipart';Start-IsolatedApi443 $comparisonBackend;Run-IsolatedChecks443
 } else {
  $env:SCHOOL_QA443_PHASE='Full';Start-IsolatedApi443 $backend;Run-IsolatedChecks443
 }
} finally {
 if($child -and !$child.HasExited){Stop-Process -Id $child.Id;$child.WaitForExit(10000)|Out-Null}
 if($started){& (Join-Path $pg 'pg_ctl.exe') -D $cluster -m fast -w stop *> (Join-Path $fixture 'pg-stop.log');if($LASTEXITCODE -ne 0){Write-Warning ('Stop only this synthetic cluster manually: '+$cluster)}}
 foreach($v in $vars){[Environment]::SetEnvironmentVariable($v,$saved[$v],'Process')}
 $ownerPassword='';$runtimePassword='';$bootstrap=''
 Write-Host ('Synthetic fixture retained: '+$fixture)
}

