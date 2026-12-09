[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][ValidatePattern('^SCH-[A-Z2-9]{6,24}$')][string]$SchoolId,
  [Parameter(Mandatory=$true)][string]$LanIPv4,
  [Parameter(Mandatory=$true)][string]$PgBin,
  [Parameter(Mandatory=$true)][string]$PublishedBackend,
  [Parameter(Mandatory=$true)][string]$BridgeExe,
  [string]$HostRoot = '',
  [int]$DatabasePort = 5155,
  [int]$ApiPort = 5153,
  [int]$TlsPort = 7443,
  [switch]$AcceptPreviewLimits
)
# Dedicated new local cluster only. Never connects to an existing database,
# never reads SchoolData, and never drops or resets an existing school.
$ErrorActionPreference='Stop'
if (!$AcceptPreviewLimits) { throw 'Preview: independent VPS replication and historical financial import are NOT implemented. Read README_AR first, then pass -AcceptPreviewLimits for a separate test.' }
$SourceRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $SourceRoot 'Tools\SourceDelivery435\ProjectPaths435.ps1')
if([string]::IsNullOrWhiteSpace($HostRoot)){$HostRoot=Join-Path $SourceRoot ('artifacts\LocalHost435\'+$SchoolId)}
$HostRoot=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $HostRoot -Area 'artifacts\LocalHost435'
$PgBin=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $PgBin
$PublishedBackend=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $PublishedBackend -Area 'artifacts\Build435'
$BridgeExe=Resolve-SchoolProjectPath435 -ProjectRoot $SourceRoot -Path $BridgeExe
if(Test-Path -LiteralPath $HostRoot){throw 'Target folder exists. Refusing to overwrite a database or partial setup.'}
$parsedIp=$null
if(![Net.IPAddress]::TryParse($LanIPv4,[ref]$parsedIp) -or $parsedIp.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork){throw 'LanIPv4 must be the actual private IPv4 of the school Wi-Fi adapter.'}
$octets=$parsedIp.GetAddressBytes()
if(!(($octets[0] -eq 10) -or ($octets[0] -eq 172 -and $octets[1] -ge 16 -and $octets[1] -le 31) -or ($octets[0] -eq 192 -and $octets[1] -eq 168))){throw 'Only a private IPv4 is allowed. No folder or database was created.'}
if(!(Get-NetIPAddress -AddressFamily IPv4 -IPAddress $parsedIp.ToString() -ErrorAction SilentlyContinue | Where-Object AddressState -eq Preferred)){throw 'The school IPv4 address is not active on this computer. No database was created.'}
$schemaFiles=@(Get-ChildItem -LiteralPath (Join-Path $SourceRoot 'ServerV2\SchoolManagement.SyncApi\Sql') -Filter '*.sql')
foreach($name in @('001_init.sql','002_school_accounts.sql','003_record_storage.sql','004_export_budget.sql','005_native_ack.sql','006_native_registration.sql','007_online_proofs.sql')){
 if($schemaFiles.Name -notcontains $name){throw ('A required migration is missing: '+$name)}
}

foreach($f in @('initdb.exe','pg_ctl.exe','psql.exe','createdb.exe')) { if (!(Test-Path (Join-Path $PgBin $f))) { throw "PostgreSQL runtime is incomplete: $f" } }
foreach($f in @($BridgeExe,(Join-Path $PublishedBackend 'SchoolManagement.SyncApi.exe'))) { if (!(Test-Path $f)) { throw "Required executable is missing: $f" } }
foreach($port in @($DatabasePort,$ApiPort,$TlsPort)) { if($port -lt 1024 -or $port -gt 65535){throw 'Use unprivileged valid TCP ports.'};if(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue){throw "Port $port is already in use. Existing service was not stopped."} }
if(@(@($DatabasePort,$ApiPort,$TlsPort) | Select-Object -Unique).Count -ne 3){throw 'Use three distinct ports.'}
$HostRoot=[IO.Path]::GetFullPath($HostRoot);$PgBin=[IO.Path]::GetFullPath($PgBin);$PublishedBackend=[IO.Path]::GetFullPath($PublishedBackend);$BridgeExe=[IO.Path]::GetFullPath($BridgeExe)
# Fail before creating private state when native PostgreSQL cannot represent its paths.
if($SourceRoot -cmatch '[^\x20-\x7e]' -or $HostRoot -cmatch '[^\x20-\x7e]'){throw 'INSTALL_PATH_UNSUPPORTED515: استخدم مسار تثبيت بحروف إنجليزية مثل C:\IntegratedSchool للمدرسة الجديدة. لم تنشأ قاعدة أو مفاتيح جديدة؛ بيانات المدرسة القائمة لم تتغير.'}
New-Item -ItemType Directory -Path $HostRoot -Force | Out-Null
# Restrict private files to the logged-in owner and SYSTEM before generating secrets.
$owner=[Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls $HostRoot /inheritance:r /grant:r "${owner}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
if($LASTEXITCODE -ne 0){throw 'Could not secure the private host folder.'}
function Secret { $b=New-Object byte[] 32;$rng=[Security.Cryptography.RandomNumberGenerator]::Create();try{$rng.GetBytes($b);return [BitConverter]::ToString($b).Replace('-','').ToLowerInvariant()}finally{$rng.Dispose()} }
$adminPassword=Secret;$runtimePassword=Secret;$bootstrap=Secret
$pwFile=Join-Path $HostRoot 'init-password.private';$cluster=Join-Path $HostRoot 'postgres-data';$log=Join-Path $HostRoot 'postgres.log';$started=$false
[IO.File]::WriteAllText($pwFile,$adminPassword+"`n",[Text.Encoding]::ASCII)
[IO.File]::WriteAllText((Join-Path $HostRoot 'postgres-owner.private'),$adminPassword,[Text.UTF8Encoding]::new($false))
$priorPgPassword=$env:PGPASSWORD;$priorClientEncoding=$env:PGCLIENTENCODING
try {
 & (Join-Path $PgBin 'initdb.exe') -D $cluster -U postgres -A scram-sha-256 --encoding=UTF8 --locale=C ("--pwfile="+$pwFile)
 if($LASTEXITCODE -ne 0){throw 'initdb failed; no existing database was changed.'}
 [IO.File]::AppendAllText((Join-Path $cluster 'postgresql.conf'),"`nlisten_addresses='127.0.0.1'`nport=$DatabasePort`nshared_buffers='64MB'`nmax_connections=30`n",[Text.Encoding]::UTF8)
 $pgStart=Start-Process -FilePath (Join-Path $PgBin 'pg_ctl.exe') -ArgumentList @('-D',('"'+$cluster+'"'),'-l',('"'+$log+'"'),'-w','start') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $HostRoot 'pg-start.log') -RedirectStandardError (Join-Path $HostRoot 'pg-start-error.log')
 $null=$pgStart.Handle
 if(!$pgStart.WaitForExit(30000) -or $pgStart.ExitCode -ne 0){throw 'Dedicated PostgreSQL cluster failed to start.'};$started=$true
 $env:PGPASSWORD=$adminPassword;$env:PGCLIENTENCODING='UTF8'
 "CREATE ROLE school_runtime435 LOGIN PASSWORD '$runtimePassword' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;" | & (Join-Path $PgBin 'psql.exe') -X -q -h 127.0.0.1 -p $DatabasePort -U postgres -d postgres -v ON_ERROR_STOP=1
 if($LASTEXITCODE -ne 0){throw 'Creating the limited runtime role failed.'}
 & (Join-Path $PgBin 'createdb.exe') -h 127.0.0.1 -p $DatabasePort -U postgres -O school_runtime435 school_local435
 if($LASTEXITCODE -ne 0){throw 'Creating dedicated school_local435 database failed.'}
 $env:PGPASSWORD=$runtimePassword
 $sql=Join-Path $SourceRoot 'ServerV2\SchoolManagement.SyncApi\Sql'
 foreach($f in (Get-ChildItem $sql -Filter '*.sql' | Sort-Object Name)) {
  # Windows PowerShell 5.1 turns harmless PostgreSQL NOTICE stderr into errors.
  # Keep the log, and use psql's ON_ERROR_STOP exit status to distinguish failure.
  $oldPreference=$ErrorActionPreference
  try{$ErrorActionPreference='Continue'; & (Join-Path $PgBin 'psql.exe') -X -q -h 127.0.0.1 -p $DatabasePort -U school_runtime435 -d school_local435 -v ON_ERROR_STOP=1 -f $f.FullName *> (Join-Path $HostRoot ($f.BaseName+'.log'));$sqlExit=$LASTEXITCODE}
  finally{$ErrorActionPreference=$oldPreference}
  if($sqlExit -ne 0){throw ('Local schema initialization failed: '+$f.Name)}
 }
 # .NET receives the connection through a private environment file, not command arguments.
 $connection="Host=127.0.0.1;Port=$DatabasePort;Database=school_local435;Username=school_runtime435;Password=$runtimePassword;Maximum Pool Size=8"
 [IO.File]::WriteAllText((Join-Path $HostRoot 'database.private'),$connection,[Text.UTF8Encoding]::new($false))
 [IO.File]::WriteAllText((Join-Path $HostRoot 'bootstrap.private'),$bootstrap,[Text.UTF8Encoding]::new($false))
 # Preserve admin recovery credential privately; never displayed, distributed or logged.
 [IO.File]::WriteAllText((Join-Path $HostRoot 'postgres-owner.private'),$adminPassword,[Text.UTF8Encoding]::new($false))
 $bridgeHome=Join-Path $HostRoot 'bridge'
 & $BridgeExe init --school $SchoolId --lan-ip $LanIPv4 --port $TlsPort --out $bridgeHome
 if($LASTEXITCODE -ne 0){throw 'Public profile/TLS configuration generation failed.'}
 $configFile=Join-Path $bridgeHome 'local-host.json';$cfg=Get-Content -LiteralPath $configFile -Raw -Encoding UTF8 | ConvertFrom-Json;$cfg.backend="http://127.0.0.1:$ApiPort/api/sync";$cfg.listen="${LanIPv4}:$TlsPort"
 [IO.File]::WriteAllText($configFile,($cfg|ConvertTo-Json -Depth 8),[Text.UTF8Encoding]::new($false))
 $hostConfig=@{schoolId=$SchoolId;pgBin=$PgBin;backend=$PublishedBackend;bridgeExe=$BridgeExe;databasePort=$DatabasePort;apiPort=$ApiPort;tlsPort=$TlsPort;home=$HostRoot;credentialFirstLogin508Enabled=$true}
 [IO.File]::WriteAllText((Join-Path $HostRoot 'host.json'),($hostConfig|ConvertTo-Json),[Text.UTF8Encoding]::new($false))
 Write-Host ('Prepared local school service. Public file only: '+(Join-Path $bridgeHome 'school-connection.public.json'))
 Write-Host 'No school was registered and no financial document imported. Run Start-LocalSchool435.ps1, then pair/test/register from the updated app.'
} finally {
 if($started){& (Join-Path $PgBin 'pg_ctl.exe') -D $cluster -w -m fast stop | Out-Null}
 if(Test-Path $pwFile){Remove-Item -LiteralPath $pwFile}
 $env:PGPASSWORD=$priorPgPassword;$env:PGCLIENTENCODING=$priorClientEncoding
 $adminPassword='';$runtimePassword='';$bootstrap='';$connection=''
}
