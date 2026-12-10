[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$FixtureDirectory,[Parameter(Mandatory=$true)][ValidateSet('current-year-close-with-four-closed-years','current-year-reopen-with-history','current-cash-reconciliation')][string]$Group)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$fixture=[IO.Path]::GetFullPath($FixtureDirectory)
if($fixture -ne (Join-Path $root 'artifacts\Network437\Integration-d627246a136f41478ee5c44f9a355019')){throw 'Exact reusable synthetic fixture only.'}
$saved=Get-Content -LiteralPath (Join-Path $fixture 'history445-operations-initialized.private') -Raw | ConvertFrom-Json
if($saved.format -ne 'synthetic-five-year-operations445'){throw 'Synthetic historical originals required.'}
$groups=@($saved.originals | Where-Object {$_.label -eq 'large' -and $_.name -eq $Group})
if($groups.Count -ne 1){throw 'The requested synthetic original group does not exist.'}
$school=$groups[0].schoolId
if($school -notmatch '^SCH-QAHIST445[A-F0-9]{8}$'){throw 'Synthetic historical school only.'}
$transaction=[string]$groups[0].ops[0].payload.transactionId
if($transaction -ne '' -and $transaction -notmatch '^TX-HIST445-[a-f0-9-]{36}$'){throw 'Synthetic transaction only.'}
$values=@();$sha=[Security.Cryptography.SHA256]::Create()
try{foreach($op in $groups[0].ops){if($op.operationId -notmatch '^OP-HIST445-[a-f0-9-]{36}$' -or $op.payloadHash -notmatch '^[a-f0-9]{64}$'){throw 'Unexpected synthetic operation identity.'};$digest=([BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($op.payloadJson)))).Replace('-','').ToLowerInvariant();if($digest -ne $op.payloadHash){throw 'Original payload hash changed.'};$values+="('$($op.operationId)','$($op.payloadHash)')"}}finally{$sha.Dispose()}
$connection=(Get-Content -LiteralPath (Join-Path $fixture 'connection.private') -Raw).Trim()
if($connection -notmatch '^Host=127\.0\.0\.1;Port=5355;Database=qa_network437;Username=school_runtime437;Password=([a-f0-9]{64})$'){throw 'Isolated PostgreSQL connection only.'}
$password=$Matches[1];$query=Join-Path $root ('artifacts\Sync445\history-status-'+$Group+'.sql')
$sql=@"
BEGIN READ ONLY;
WITH expected(id,hash) AS (VALUES $($values -join ','))
SELECT json_build_object(
 'group','$Group','expectedParts',(SELECT count(*) FROM expected),
 'storedParts',(SELECT count(*) FROM native_operations n JOIN expected e ON e.id=n.operation_id WHERE n.school_id='$school'),
 'hashesMatch',(SELECT count(*) FROM native_operations n JOIN expected e ON e.id=n.operation_id AND e.hash=n.payload_hash WHERE n.school_id='$school'),
 'statusCounts',(SELECT json_object_agg(status,n) FROM (SELECT n.status,count(*) n FROM native_operations n JOIN expected e ON e.id=n.operation_id WHERE n.school_id='$school' GROUP BY n.status) s),
 'transactionStatus',(SELECT status FROM native_transactions WHERE school_id='$school' AND transaction_id='$transaction'),
 'durablePreparedPayloadParts',(SELECT count(*) FROM native_parts WHERE school_id='$school' AND transaction_id='$transaction'),
 'currentRevision',(SELECT current_revision FROM schools WHERE id='$school'),
 'lastNonemptyBusinessDelta',(SELECT max(revision) FROM native_changes WHERE school_id='$school' AND changes<>'[]'::jsonb),
 'activeAcademicYear',(SELECT metadata->'settings'->'academicYearId' FROM school_documents WHERE school_id='$school'),
 'yearStates',(SELECT json_object_agg(entity_id,json_build_object('status',payload->>'status','active',payload->'active')) FROM school_records WHERE school_id='$school' AND collection_path='["years"]' AND entity_id IN ('1','2')),
 'postedCurrentYearClosings',(SELECT count(*) FROM school_records WHERE school_id='$school' AND collection_path='["v12","yearClosings"]' AND payload->>'fromYearId'='1' AND payload->>'status'='posted'),
 'targetYearOpenings',(SELECT count(*) FROM school_records WHERE school_id='$school' AND collection_path='["openingBalances"]' AND year_id='2'),
 'closedCurrentCashSessions',(SELECT count(*) FROM school_records WHERE school_id='$school' AND collection_path='["cashSessions292"]' AND entity_id='HIST445-CASH' AND payload->>'status'='closed'),
 'readOnlyTransaction',true,'syntheticOnly',true,'productionDataTouched',false);
ROLLBACK;
"@
[IO.File]::WriteAllText($query,$sql,[Text.UTF8Encoding]::new($false))
$priorPassword=[Environment]::GetEnvironmentVariable('PGPASSWORD','Process')
try{$env:PGPASSWORD=$password;$output=& (Join-Path $root 'Dependencies\PostgreSQL\bin\psql.exe') -X -qAt -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 5355 -U school_runtime437 -d qa_network437 -f $query;if($LASTEXITCODE -ne 0){throw 'Synthetic read-only status query failed.'};$parsed=($output -join '') | ConvertFrom-Json;if($parsed.expectedParts -ne $parsed.storedParts -or $parsed.storedParts -ne $parsed.hashesMatch){throw 'Original receipt identities or hashes do not match.'};$output -join ''}finally{[Environment]::SetEnvironmentVariable('PGPASSWORD',$priorPassword,'Process')}
