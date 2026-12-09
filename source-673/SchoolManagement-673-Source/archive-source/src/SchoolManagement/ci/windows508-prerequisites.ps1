[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$ProjectRoot)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath($ProjectRoot)
$cache=Join-Path $root 'artifacts\Downloads435'
$licenseArea=Join-Path $root 'artifacts\SchoolSetup'
$proofArea=Join-Path $root 'artifacts\Windows508'
New-Item -ItemType Directory -Force $cache,$licenseArea,$proofArea | Out-Null
$items=@(
 @{Name='postgresql-18.6-5-windows-x64-binaries.zip';Url='https://get.enterprisedb.com/postgresql/postgresql-18.6-5-windows-x64-binaries.zip';Sha256='e2246ba91d22345bc3d017586c09ede52d9df180b1eeb480f050445f1cad84e2';Bytes=384620317;PublisherChecksum=$true},
 @{Name='node-v24.22.2-win-x64.zip';Url='https://nodejs.org/dist/v24.22.2/node-v24.22.2-win-x64.zip';Sha256='ca1bff5d8ead13c9f2ea404a176db46bd430704d5b5113734049fa365e7799e2';Bytes=37754834;PublisherChecksum=$true},
 @{Name='tailscale-setup-1.104.2-amd64.msi';Url='https://dl.tailscale.com/stable/tailscale-setup-1.104.2-amd64.msi';Sha256='7eff4abdcbcf592ac9bce28f2b9f0fd51f8fc09194c955fbe8253b67b531e7f5';Bytes=38756352;PublisherChecksum=$true;Signer='(^|, )O=Tailscale Inc\.(,|$)'},
 @{Name='WebView2.exe';Url='https://msedge.sf.dl.delivery.mp.microsoft.com/filestreamingservice/files/199041ce-790a-4bbc-9111-b81b4c926e9f/MicrosoftEdgeWebView2RuntimeInstallerX64.exe';Sha256='1be9d2926954d99dd62653a22efe813160fe0c40f1e422b44e6aaf5473f68eec';Bytes=214990032;PublisherChecksum=$false;Signer='O=Microsoft Corporation'},
 @{Name='vc_redist.x64.exe';Url='https://download.visualstudio.microsoft.com/download/pr/78d061c5-9ef3-42ab-98ed-3309d1095dc4/9C02C9ED120F671B900E6B9471D890E3B2414117A7E53F4AE2E855466FA2B7C9/VC_redist.x64.exe';Sha256='9c02c9ed120f671b900e6b9471d890e3b2414117a7e53f4ae2e855466fa2b7c9';Bytes=18863624;PublisherChecksum=$false;Signer='O=Microsoft Corporation'}
)
$report=@()
foreach($item in $items){
 $destination=Join-Path $cache $item.Name
 if(Test-Path -LiteralPath $destination){throw ('Unexpected existing prerequisite: '+$item.Name)}
 Invoke-WebRequest -Uri $item.Url -OutFile $destination -MaximumRetryCount 3 -RetryIntervalSec 3
 $actual=(Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash.ToLowerInvariant()
 if($actual -ne $item.Sha256 -or (Get-Item -LiteralPath $destination).Length -ne $item.Bytes){throw ('Prerequisite bytes differ: '+$item.Name)}
 $signatureStatus=$null;$signerSubject=$null
 if($item.ContainsKey('Signer')){
  $signature=Get-AuthenticodeSignature -LiteralPath $destination
  if($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch $item.Signer){throw ('Prerequisite publisher signature rejected: '+$item.Name)}
  $signatureStatus=[string]$signature.Status;$signerSubject=$signature.SignerCertificate.Subject
 }
 $report+=@{name=$item.Name;url=$item.Url;sha256=$actual;bytes=$item.Bytes;publisherChecksum=$item.PublisherChecksum;authenticode=$signatureStatus;signer=$signerSubject}
}
$pgItem=$items[0]
$pgArchive=Join-Path $cache $pgItem.Name
@{url=$pgItem.Url;bytes=$pgItem.Bytes;sha256=$pgItem.Sha256} | ConvertTo-Json | Set-Content -LiteralPath ($pgArchive+'.json') -Encoding utf8
# Use the unmodified source installer: it enforces archive metadata, extraction
# containment, required binaries, no existing runtime and the expected PG version.
& (Join-Path $root 'Tools\SourceDelivery435\Install-DownloadedPostgres435.ps1')

Add-Type -AssemblyName System.IO.Compression.FileSystem
$pgZip=[IO.Compression.ZipFile]::OpenRead($pgArchive)
try {
 foreach($copy in @(
  @{Entry='pgsql/server_license.txt';Target=(Join-Path $licenseArea 'POSTGRESQL-COPYRIGHT.txt')},
  @{Entry='pgsql/commandlinetools_3rd_party_licenses.txt';Target=(Join-Path $root 'Dependencies\PostgreSQL\THIRD-PARTY-LICENSES.txt')}
 )){
  $entry=$pgZip.GetEntry($copy.Entry)
  if(!$entry -or $entry.Length -lt 500){throw 'PostgreSQL redistribution license is missing.'}
  [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$copy.Target,$false)
 }
} finally {$pgZip.Dispose()}

$nodeArea=Join-Path $root 'artifacts\Windows508\Node'
Expand-Archive -LiteralPath (Join-Path $cache 'node-v24.22.2-win-x64.zip') -DestinationPath $nodeArea
$nodeRoot=Join-Path $nodeArea 'node-v24.22.2-win-x64'
$env:PATH=$nodeRoot+[IO.Path]::PathSeparator+$env:PATH
$nodeVersion=& (Join-Path $nodeRoot 'node.exe') --version
if($LASTEXITCODE -ne 0 -or "$nodeVersion" -ne 'v24.22.2'){throw 'Unexpected bundled Node version.'}
Copy-Item -LiteralPath (Join-Path $nodeRoot 'LICENSE') -Destination (Join-Path $licenseArea 'NODE-LICENSE.txt')
if((Get-Command node.exe).Source -ne (Join-Path $nodeRoot 'node.exe')){throw 'Build would bundle a different Node executable.'}
if((Get-Item -LiteralPath (Join-Path $cache 'WebView2.exe')).Length -lt 100MB){throw 'WebView2 must be the complete offline x64 installer.'}
$report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $proofArea 'prerequisite-report.json') -Encoding utf8
Write-Host 'Verified five official prerequisites; no prerequisite installer was executed.'
