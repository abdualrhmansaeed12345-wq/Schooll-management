param([Parameter(Mandatory=$true)][string]$SourceRoot,[Parameter(Mandatory=$true)][string]$EvidenceRoot)
$ErrorActionPreference='Stop'
$source=Join-Path $SourceRoot 'Tools\SourceDelivery435\SchoolBootstrap459.ps1'
$tokens=$null;$parseErrors=$null
$ast=[Management.Automation.Language.Parser]::ParseFile($source,[ref]$tokens,[ref]$parseErrors)
if($parseErrors.Count){throw 'Bootstrap source has PowerShell parse errors'}
foreach($name in @('PublicProfile459','PublicAttestation449')){
 $definition=$ast.Find({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name-eq$name},$true)
 if(!$definition){throw 'Required public selector function is missing'}
 . ([scriptblock]::Create($definition.Extent.Text))
}
$fixture=Join-Path $EvidenceRoot ('BootstrapFixtures492-'+[Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($fixture)
$results=[Collections.Generic.List[object]]::new()
$originalProfile=PublicProfile459 ((Get-Content -LiteralPath (Join-Path $EvidenceRoot 'synthetic-profile492.json') -Raw -Encoding UTF8)|ConvertFrom-Json)
$updatedProfile=PublicProfile459 ((Get-Content -LiteralPath (Join-Path $EvidenceRoot 'synthetic-updated-profile492.json') -Raw -Encoding UTF8)|ConvertFrom-Json)
$receipt=Get-Content -LiteralPath (Join-Path $EvidenceRoot 'synthetic-public-proof492.json') -Raw -Encoding UTF8|ConvertFrom-Json
$legacy=Get-Content -LiteralPath (Join-Path $EvidenceRoot 'synthetic-legacy-proof492.json') -Raw -Encoding UTF8|ConvertFrom-Json
$utf8=[Text.UTF8Encoding]::new($false)
function Assert492([bool]$value){if(!$value){throw 'Public selector assertion failed'}}
function Put492([string]$name,$value){[IO.File]::WriteAllText((Join-Path $script:schoolHome459 ('bridge\'+$name)),($value|ConvertTo-Json -Depth 12 -Compress),$utf8)}
function CopyFixture492([string]$fixtureName,[string]$name){$from=Join-Path $EvidenceRoot $fixtureName;$to=Join-Path $script:schoolHome459 ('bridge\'+$name);Copy-Item -LiteralPath $from -Destination $to;if(!(Test-Path -LiteralPath $to -PathType Leaf)-or(Get-FileHash -LiteralPath $from).Hash-cne(Get-FileHash -LiteralPath $to).Hash){throw 'Fixture copy failed'}}
function Case492([string]$name,[scriptblock]$body){
 $script:schoolHome459=Join-Path $fixture ('case-'+($results.Count+1))
 [void][IO.Directory]::CreateDirectory((Join-Path $script:schoolHome459 'bridge'))
 try{&$body;$results.Add([pscustomobject]@{name=$name;ok=$true})}
 catch{$results.Add([pscustomobject]@{name=$name;ok=$false;error=$_.Exception.GetType().Name});Write-Output ('FAIL '+$name)}
}
Case492 'current delegated proof selected' {
 Put492 'school-route492.public.json' $receipt
 Assert492 ((PublicAttestation449 $originalProfile)-ceq$receipt.attestation)
}
Case492 'missing proof returns no authority' {Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')}
Case492 'changed profile excludes old signed routes' {
 Put492 'school-route492.public.json' $receipt
 Assert492 ([string](PublicAttestation449 $updatedProfile)-ceq'')
}
Case492 'changed profile accepts its fresh proof' {
 CopyFixture492 'synthetic-updated-proof492.json' 'school-route492.public.json'
 Assert492 ([string](PublicAttestation449 $updatedProfile)-like'SCHH492.*')
}
Case492 'expired delegated proof excluded' {
 CopyFixture492 'synthetic-expired-proof492.json' 'school-route492.public.json'
 Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')
}
Case492 'pending public route transaction excludes discovery' {
 Put492 'school-route492.public.json' $receipt
 [IO.File]::WriteAllText((Join-Path $script:schoolHome459 'bridge\public-route469.lock'),'synthetic',$utf8)
 Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')
}
Case492 'legacy publisher proof remains selectable' {
 Put492 'school-route449.public.json' $legacy
 Assert492 ((PublicAttestation449 $originalProfile)-ceq$legacy.attestation)
}
Case492 'current legacy proof preserves discovery for clients through 491' {
 Put492 'school-route492.public.json' $receipt;Put492 'school-route449.public.json' $legacy
 Assert492 ((PublicAttestation449 $originalProfile)-ceq$legacy.attestation)
}
Case492 'expired legacy proof cannot mask current delegated proof' {
 CopyFixture492 'synthetic-expired-legacy-proof492.json' 'school-route449.public.json';Put492 'school-route492.public.json' $receipt
 Assert492 ((PublicAttestation449 $originalProfile)-ceq$receipt.attestation)
}
Case492 'expired legacy proof without replacement is excluded' {
 CopyFixture492 'synthetic-expired-legacy-proof492.json' 'school-route449.public.json'
 Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')
}
Case492 'stale legacy profile cannot mask changed delegated routes' {
 Put492 'school-route449.public.json' $legacy;CopyFixture492 'synthetic-updated-proof492.json' 'school-route492.public.json'
 Assert492 ([string](PublicAttestation449 $updatedProfile)-like'SCHH492.*')
}
Case492 'expired local proof allows current legacy fallback' {
 CopyFixture492 'synthetic-expired-proof492.json' 'school-route492.public.json';Put492 'school-route449.public.json' $legacy
 Assert492 ((PublicAttestation449 $originalProfile)-ceq$legacy.attestation)
}
Case492 'wrong school receipt excluded' {
 $r=$receipt|ConvertTo-Json -Depth 12|ConvertFrom-Json;$r.schoolId='SCH-OTHERAAA';Put492 'school-route492.public.json' $r
 Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')
}
Case492 'receipt revision cannot disagree with signed payload' {
 $r=$receipt|ConvertTo-Json -Depth 12|ConvertFrom-Json;$r.revision=99;Put492 'school-route492.public.json' $r
 Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')
}
Case492 'extra receipt fields excluded' {
 $r=$receipt|ConvertTo-Json -Depth 12|ConvertFrom-Json;$r|Add-Member -MemberType NoteProperty -Name extra -Value $true;Put492 'school-route492.public.json' $r
 Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')
}
Case492 'malformed receipt ignored without authority' {
 [IO.File]::WriteAllText((Join-Path $script:schoolHome459 'bridge\school-route492.public.json'),'{bad',$utf8)
 Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')
}
Case492 'receipt file size bound enforced' {
 [IO.File]::WriteAllText((Join-Path $script:schoolHome459 'bridge\school-route492.public.json'),('x'*17000),$utf8)
 Assert492 ([string](PublicAttestation449 $originalProfile)-ceq'')
}
$failed=@($results|Where-Object {!$_.ok}).Count
$report=[pscustomobject]@{ok=($failed-eq0);total=$results.Count;passed=($results.Count-$failed);failed=$failed;liveInstallationTouched=$false;listenerStarted=$false;tests=$results}
[IO.File]::WriteAllText((Join-Path $EvidenceRoot 'BOOTSTRAP_SELECTOR492.json'),($report|ConvertTo-Json -Depth 6),$utf8)
Write-Output ('Bootstrap selector: '+($results.Count-$failed)+'/'+$results.Count+' passed; no live listener or installation used.')
if($failed){exit 1}
