[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$FixtureDirectory)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$fixture=[IO.Path]::GetFullPath($FixtureDirectory)
if(!$fixture.StartsWith((Join-Path $root 'artifacts\Network437\Integration-'),[StringComparison]::OrdinalIgnoreCase) -or !(Test-Path -LiteralPath (Join-Path $fixture 'multipart443.private'))){throw 'Verified synthetic integration fixture required.'}
$connection=(Get-Content -LiteralPath (Join-Path $fixture 'connection.private') -Raw).Trim()
if($connection -notmatch '^Host=127\.0\.0\.1;Port=5355;Database=qa_network437;Username=school_runtime437;Password=([a-f0-9]{64})$'){throw 'Synthetic loopback PostgreSQL only.'}
$taskPassword=$Matches[1];$priorPassword=$env:PGPASSWORD
$sql="SELECT json_build_object('databaseBytes',pg_database_size(current_database()),'schoolRecordsRelationBytes',pg_total_relation_size('school_records'),'legacyRelationBytes',pg_total_relation_size('native_legacy_state'),'historySchools',COALESCE((SELECT json_agg(row_to_json(s)) FROM (SELECT school_id,count(*) AS records,coalesce(sum(pg_column_size(payload)),0) AS stored_payload_bytes FROM school_records WHERE school_id LIKE 'SCH-QAHIST445%' GROUP BY school_id ORDER BY school_id) s),'[]'::json));"
try{$env:PGPASSWORD=$taskPassword;& (Join-Path $root 'Dependencies\PostgreSQL\bin\psql.exe') -h 127.0.0.1 -p 5355 -U school_runtime437 -d qa_network437 --no-psqlrc -v ON_ERROR_STOP=1 -t -A -c $sql;if($LASTEXITCODE -ne 0){throw 'Synthetic read-only size query failed.'}}finally{$env:PGPASSWORD=$priorPassword;$taskPassword=$null}
