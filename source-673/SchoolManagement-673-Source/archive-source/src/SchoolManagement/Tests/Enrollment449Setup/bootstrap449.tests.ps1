param([string]$ProjectRoot,[string]$FixtureRoot)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$source=Join-Path $ProjectRoot 'Tools\SourceDelivery435\SchoolBootstrap459.ps1'
$tokens=$null;$errors=$null;$ast=[Management.Automation.Language.Parser]::ParseFile($source,[ref]$tokens,[ref]$errors)
if($errors.Count){throw ($errors|Out-String)}
# Load only pure public-profile/cache functions. Do not execute the script's TLS/UDP/service body.
foreach($fn in $ast.EndBlock.Statements|Where-Object {$_ -is [Management.Automation.Language.FunctionDefinitionAst] -and $_.Name -in @('PublicProfile459','OwnProfile449','PublicAttestation449','Register459')}){. ([scriptblock]::Create($fn.Extent.Text))}
$installation=Join-Path $FixtureRoot 'installation-a'
$selection=Get-Content (Join-Path $installation 'artifacts\LocalHost435\selected-school.json') -Raw -Encoding UTF8|ConvertFrom-Json
$schoolHome459=Join-Path $installation ('artifacts\LocalHost435\'+$selection.schoolId);$ownSchool449=[string]$selection.schoolId
$profile=PublicProfile459 (OwnProfile449)
$proof=PublicAttestation449 $profile
if(!$proof){throw 'Canonical public profile did not match verified setup receipt'}
$modified=PublicProfile459 (OwnProfile449);$modified.privateEndpoint='https://100.99.88.77:18443/api/sync'
if(PublicAttestation449 $modified){throw 'Changed profile reused previous attestation'}
$script:profiles=@{};Register459 $profile $proof
if($profiles[$ownSchool449].attestation-cne$proof){throw 'Signed registration did not retain proof'}
$conflicting=PublicProfile459 (OwnProfile449);$conflicting.certificateSha256='c'*64;Register459 $conflicting $proof
if(!$profiles[$ownSchool449].ambiguous){throw 'Conflicting primary identity was accepted'}
$raw=Get-Content -LiteralPath $source -Raw -Encoding UTF8
if($raw-notmatch'\$answer.Length-le16384'-or$raw-notmatch'\$packet.attestation=\$item.attestation'){throw 'Bounded signed response packet missing'}
$result=@{ok=$true;assertions=6;canonicalHashMatchesVerifiedReceipt=$true;startsNetworkOrService=$false}
$result|ConvertTo-Json -Compress
