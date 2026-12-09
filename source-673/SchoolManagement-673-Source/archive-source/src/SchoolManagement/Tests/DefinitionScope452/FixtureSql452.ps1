[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$FixtureDirectory,[Parameter(Mandatory=$true)][string]$SchoolId,[ValidateSet('Provision','Summary')][string]$Mode='Summary')
$ErrorActionPreference='Stop';$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$fixture=[IO.Path]::GetFullPath($FixtureDirectory)
if(!$fixture.StartsWith((Join-Path $root 'artifacts\Network437\Integration-'),[StringComparison]::OrdinalIgnoreCase)-or!(Test-Path -LiteralPath (Join-Path $fixture 'multipart443.private'))-or$SchoolId-cnotmatch'^SCH-QASCOPE452[A-F0-9]{10}$'){throw 'Generated isolated fixture identity required.'}
$connection=(Get-Content -LiteralPath (Join-Path $fixture 'connection.private') -Raw).Trim()
if($connection-cnotmatch'^Host=127\.0\.0\.1;Port=5355;Database=qa_network437;Username=school_runtime437;Password=([a-f0-9]{64})$'){throw 'Only the synthetic loopback PostgreSQL5355 database is allowed.'}
$password452=$Matches[1];$prior452=$env:PGPASSWORD
$sql452=if($Mode-eq'Provision'){@'
BEGIN;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM schools WHERE id='__SCHOOL__' AND name='Synthetic definition scope452' AND current_revision=0) THEN RAISE EXCEPTION 'New isolated school required'; END IF; IF EXISTS(SELECT 1 FROM school_records WHERE school_id='__SCHOOL__' AND collection_path='["grades"]' AND entity_id LIKE 'PAD452-%') THEN RAISE EXCEPTION 'Historical fixture already provisioned'; END IF; END $$;
WITH base AS(SELECT next_position FROM school_collections WHERE school_id='__SCHOOL__' AND collection_path='["grades"]'), rows AS(SELECT n,jsonb_build_object('id','PAD452-'||n,'studentId','S1','classId','C1','yearId',1,'subjectId','PADSUB'||n,'term','الفصل الأول','termExam',25,'syntheticHistoryPadding',repeat('Q',1048576)) AS body FROM generate_series(1,70)n)
INSERT INTO school_records(school_id,collection_path,position,entity_id,year_id,branch_id,student_id,class_id,document_date,payload,export_budget_bytes) SELECT '__SCHOOL__','["grades"]',base.next_position+rows.n-1,'PAD452-'||rows.n,'1','','S1','C1','',body,octet_length(body::text) FROM rows CROSS JOIN base;
UPDATE school_collections SET next_position=(SELECT max(position)+1 FROM school_records WHERE school_id='__SCHOOL__' AND collection_path='["grades"]'),record_count=(SELECT count(*) FROM school_records WHERE school_id='__SCHOOL__' AND collection_path='["grades"]'),export_budget_bytes=(SELECT sum(export_budget_bytes) FROM school_records WHERE school_id='__SCHOOL__' AND collection_path='["grades"]') WHERE school_id='__SCHOOL__' AND collection_path='["grades"]';
COMMIT;
'@}else{'BEGIN TRANSACTION READ ONLY;'}
$sql452+=[Environment]::NewLine+@'
SELECT json_build_object('schoolId','__SCHOOL__','gradeRows',count(*),'gradeBytes',sum(export_budget_bytes),'maxGradeBytes',max(export_budget_bytes),'gradeFingerprint',md5(string_agg(md5(payload::text),',' ORDER BY position)),'currentRevision',(SELECT current_revision FROM schools WHERE id='__SCHOOL__')) FROM school_records WHERE school_id='__SCHOOL__' AND collection_path='["grades"]';
'@
$sql452=$sql452.Replace('__SCHOOL__',$SchoolId)
if($Mode-eq'Summary'){$sql452+="`nCOMMIT;"}
$sqlFile452=Join-Path $fixture ('definition452-'+$SchoolId+'-'+[Guid]::NewGuid().ToString('N')+'.sql')
[IO.File]::WriteAllText($sqlFile452,$sql452,(New-Object Text.UTF8Encoding($false)))
try{$env:PGPASSWORD=$password452;& (Join-Path $root 'Dependencies\PostgreSQL\bin\psql.exe') -X -w -h 127.0.0.1 -p 5355 -U school_runtime437 -d qa_network437 -v ON_ERROR_STOP=1 -t -A -q -f $sqlFile452;if($LASTEXITCODE-ne0){throw 'Synthetic fixture SQL failed.'}}
finally{$env:PGPASSWORD=$prior452;$password452=$null}
