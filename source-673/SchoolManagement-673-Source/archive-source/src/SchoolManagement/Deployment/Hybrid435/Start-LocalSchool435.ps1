[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$HostRoot)
$ErrorActionPreference='Stop'
$SourceRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $SourceRoot 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$HostRoot=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $HostRoot -Area 'artifacts\LocalHost435'
if(Test-Path -LiteralPath (Join-Path $HostRoot 'bridge\migration-retired508.json')){throw 'تم تقاعد خادم هذه المدرسة أثناء النقل؛ تشغيل المصدر متوقف. راجع إيصالات النقل قبل تشغيل نسخة أخرى.'}
$c=Get-Content (Join-Path $HostRoot 'host.json') -Raw | ConvertFrom-Json
if($c.home -ne $HostRoot){throw 'Host configuration path does not match.'}
if($c.PSObject.Properties.Name -contains 'credentialFirstLogin508Enabled' -and $c.credentialFirstLogin508Enabled -isnot [bool]){throw 'credentialFirstLogin508Enabled must be a boolean. Existing policy was not changed.'}
$c.pgBin=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $c.pgBin
$c.backend=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $c.backend -Area 'artifacts\Build435'
$c.bridgeExe=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $c.bridgeExe
foreach($relative in @('postgres-data','database.private','bootstrap.private','bridge\local-host.json')){[void](Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path (Join-Path $HostRoot $relative) -Area 'artifacts\LocalHost435')}
$cluster=Join-Path $HostRoot 'postgres-data';$pgctl=Join-Path $c.pgBin 'pg_ctl.exe'
if(Get-NetTCPConnection -LocalPort $c.apiPort -State Listen -ErrorAction SilentlyContinue){throw 'API port is occupied. Refusing to replace an existing service.'}
# This launcher is interactive, NOT an installed Windows service.
& $pgctl -D $cluster status *> $null
if($LASTEXITCODE -ne 0){
 $pgStart=Start-Process -FilePath $pgctl -ArgumentList @('-D',('"'+$cluster+'"'),'-l',('"'+(Join-Path $HostRoot 'postgres.log')+'"'),'-w','start') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $HostRoot 'pg-start.log') -RedirectStandardError (Join-Path $HostRoot 'pg-start-error.log')
 $null=$pgStart.Handle
 if(!$pgStart.WaitForExit(30000) -or $pgStart.ExitCode -ne 0){throw 'PostgreSQL did not start.'}
}
$api=$null;$envNames=@('SCHOOL_DB_CONNECTION_FILE','SCHOOL_DB_CONNECTION','SCHOOL_BOOTSTRAP_KEY_FILE','SCHOOL_BOOTSTRAP_KEY','NativeApi__Enabled','SyncV2__RowStorageEnabled','NativeApi__AllowSchoolRegistration','Supabase__Enabled','NativeApi__CredentialFirstLogin508Enabled');$saved=@{}
foreach($name in $envNames){$saved[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
try {
 $env:SCHOOL_DB_CONNECTION_FILE=Join-Path $HostRoot 'database.private';$env:SCHOOL_DB_CONNECTION=$null
 $env:SCHOOL_BOOTSTRAP_KEY_FILE=Join-Path $HostRoot 'bootstrap.private';$env:SCHOOL_BOOTSTRAP_KEY=$null
 $env:NativeApi__Enabled='true';$env:SyncV2__RowStorageEnabled='true';$env:NativeApi__AllowSchoolRegistration='true';$env:Supabase__Enabled='false'
 if($c.PSObject.Properties.Name -contains 'credentialFirstLogin508Enabled'){$env:NativeApi__CredentialFirstLogin508Enabled=([string]$c.credentialFirstLogin508Enabled).ToLowerInvariant()}
 $api=Start-Process -FilePath (Join-Path $c.backend 'SchoolManagement.SyncApi.exe') -WorkingDirectory $c.backend -ArgumentList @('--urls',"http://127.0.0.1:$($c.apiPort)") -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $HostRoot 'api.log') -RedirectStandardError (Join-Path $HostRoot 'api-error.log')
 $healthy=$false;$lastHealthFailure='not ready'
 for($i=0;$i -lt 30;$i++){
  if($api.HasExited){throw 'Local backend exited. Inspect console; no records were deleted.'}
  try{
   $r=Invoke-RestMethod -Uri "http://127.0.0.1:$($c.apiPort)/health" -TimeoutSec 3
   if($r.ok -eq $true -and $r.status -eq 'READY'){
    # Warm and verify the real sync handler before the TLS identity probe has a short deadline.
    $syncHealth=Invoke-RestMethod -Uri "http://127.0.0.1:$($c.apiPort)/api/sync" -Method Post -ContentType 'application/json' -Body '{"action":"health"}' -TimeoutSec 15
    if($syncHealth.ok -eq $true -and $syncHealth.status -eq 'READY'){$healthy=$true;break}
   }
  }catch{$lastHealthFailure=$_.Exception.GetType().Name}
  Start-Sleep -Seconds 1
 }
 if(!$healthy){throw ('Backend health was not confirmed ('+$lastHealthFailure+'). Bridge was not started.')}
 Write-Host 'Backend ready. Keep this console and the manager Wi-Fi publisher running. Ctrl+C stops this bridge; it does not erase data.'
 & $c.bridgeExe local --config (Join-Path $HostRoot 'bridge\local-host.json')
 if($LASTEXITCODE -ne 0){throw 'Bridge exited with error. Pending application operations have not been acknowledged by this launcher.'}
} finally {
 foreach($name in $envNames){[Environment]::SetEnvironmentVariable($name,$saved[$name],'Process')}
 # Stop only the child launched here; never all dotnet or school processes.
 if($api -and !$api.HasExited){Stop-Process -Id $api.Id}
 # PostgreSQL is deliberately left running to protect other legitimate connections.
 Write-Host 'Host launcher ended. PostgreSQL remains running; stop it separately after all clients disconnect.'
}
