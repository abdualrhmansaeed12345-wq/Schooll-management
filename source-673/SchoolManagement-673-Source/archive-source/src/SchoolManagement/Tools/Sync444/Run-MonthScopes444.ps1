[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$BackendDirectory,
 [Parameter(Mandatory=$true)][string]$FixtureDirectory,
 [Parameter(Mandatory=$true)][ValidateSet('Baseline','Fixed')][string]$Phase
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$backend=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $BackendDirectory -Area 'artifacts\Build435'
$fixture=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $FixtureDirectory -Area 'artifacts\Network437'
if((Split-Path $fixture -Leaf) -notmatch '^Integration-[a-f0-9]{32}$'){throw 'An existing isolated Integration fixture is required.'}
if(!(Test-Path -LiteralPath (Join-Path $backend 'SchoolManagement.SyncApi.exe') -PathType Leaf)){throw 'Prepared synthetic backend is missing.'}
$marker=Get-Content -LiteralPath (Join-Path $fixture 'multipart443.private') -Raw | ConvertFrom-Json
if($marker.format -notin @('synthetic-multipart443','synthetic-multipart443-canonical') -or $marker.state.schoolId -ne 'SCH-QABOOKBULK'){throw 'Only a previously verified synthetic book fixture can supply this isolated cluster.'}
$connection=(Get-Content -LiteralPath (Join-Path $fixture 'connection.private') -Raw).Trim()
if($connection -notmatch '^Host=127\.0\.0\.1;Port=5355;Database=qa_network437;Username=school_runtime437;Password=[a-f0-9]{64}$'){throw 'Connection must identify the isolated loopback database.'}
$cluster=Join-Path $fixture 'postgres';$pg=Join-Path $root 'Dependencies\PostgreSQL\bin'
if(!(Test-Path -LiteralPath (Join-Path $cluster 'PG_VERSION') -PathType Leaf)){throw 'Existing synthetic PostgreSQL cluster required; no new cluster is initialized.'}
foreach($port in @(5353,5355)){if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue){throw 'Isolated test port occupied; no existing service was changed.'}}
if($Phase -eq 'Baseline' -and (Test-Path -LiteralPath (Join-Path $fixture 'months444.private'))){throw 'Calendar originals already exist; do not overwrite them.'}
if($Phase -eq 'Fixed' -and !(Test-Path -LiteralPath (Join-Path $fixture 'months444.private') -PathType Leaf)){throw 'Baseline originals required for exact replay.'}
$vars=@('SCHOOL_DB_CONNECTION_FILE','SCHOOL_DB_CONNECTION','SCHOOL_BOOTSTRAP_KEY_FILE','SCHOOL_BOOTSTRAP_KEY','NativeApi__Enabled','SyncV2__RowStorageEnabled','NativeApi__AllowSchoolRegistration','Supabase__Enabled','SCHOOL_QA437_HOME','SCHOOL_QA444_BACKEND','SCHOOL_MONTH444_PHASE')
$saved=@{};foreach($v in $vars){$saved[$v]=[Environment]::GetEnvironmentVariable($v,'Process')}
$child=$null;$started=$false;$tag='months444-'+$Phase+'-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff')
try {
 $start=Start-Process -FilePath (Join-Path $pg 'pg_ctl.exe') -ArgumentList @('-D',('"'+$cluster+'"'),'-l',('"'+(Join-Path $fixture 'postgres.log')+'"'),'-o','"-h 127.0.0.1 -p 5355"','-w','start') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $fixture ($tag+'-pg-start.log')) -RedirectStandardError (Join-Path $fixture ($tag+'-pg-start-error.log'))
 $null=$start.Handle
 if(!$start.WaitForExit(30000)){throw 'Isolated PostgreSQL start did not finish.'}
 if($start.ExitCode -ne 0){throw 'Isolated PostgreSQL did not start.'};$started=$true
 $env:SCHOOL_DB_CONNECTION_FILE=Join-Path $fixture 'connection.private';$env:SCHOOL_DB_CONNECTION=$null
 $env:SCHOOL_BOOTSTRAP_KEY_FILE=Join-Path $fixture 'bootstrap.private';$env:SCHOOL_BOOTSTRAP_KEY=$null
 $env:NativeApi__Enabled='true';$env:SyncV2__RowStorageEnabled='true';$env:NativeApi__AllowSchoolRegistration='true';$env:Supabase__Enabled='false'
 $env:SCHOOL_QA437_HOME=$fixture;$env:SCHOOL_QA444_BACKEND=$backend;$env:SCHOOL_MONTH444_PHASE=$Phase
 $child=Start-Process -FilePath (Join-Path $backend 'SchoolManagement.SyncApi.exe') -WorkingDirectory $backend -ArgumentList @('--urls','http://127.0.0.1:5353') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $fixture ($tag+'-server.log')) -RedirectStandardError (Join-Path $fixture ($tag+'-server-error.log'))
 $ready=$false
 for($i=0;$i -lt 25;$i++){
  if($child.HasExited){throw 'Isolated API stopped before health check.'}
  try{$health=Invoke-RestMethod 'http://127.0.0.1:5353/health' -TimeoutSec 2;if($health.ok -eq $true){$ready=$true;break}}
  catch{Write-Verbose ('Waiting for isolated API: '+$_.Exception.GetType().Name)}
  Start-Sleep -Milliseconds 400
 }
 if(!$ready){throw 'Isolated API did not become ready.'}
 & node (Join-Path $root 'Tests\Sync444\month-scopes-http.cjs')
 if($LASTEXITCODE -ne 0){throw 'Calendar integration failed; inspect its sanitized report.'}
} finally {
 if($child -and !$child.HasExited){Stop-Process -Id $child.Id;$child.WaitForExit(10000)|Out-Null}
 if($started){& (Join-Path $pg 'pg_ctl.exe') -D $cluster -m fast -w stop *> (Join-Path $fixture ($tag+'-pg-stop.log'));if($LASTEXITCODE -ne 0){Write-Warning ('Stop only this synthetic cluster: '+$cluster)}}
 foreach($v in $vars){[Environment]::SetEnvironmentVariable($v,$saved[$v],'Process')}
 Write-Host ('Synthetic calendar originals retained in: '+$fixture)
}
