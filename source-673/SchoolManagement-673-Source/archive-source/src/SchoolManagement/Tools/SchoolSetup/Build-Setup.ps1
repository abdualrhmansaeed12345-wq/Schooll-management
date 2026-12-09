[CmdletBinding()]
param([string]$WindowsBuild='artifacts\Build435\SchoolSetup-Windows\Windows',
      [string]$BackendBuild='artifacts\Build435\SchoolSetup-Backend\Backend',
      [string]$WebViewInstaller='artifacts\SchoolSetup\WebView2.exe',
      [string]$BridgeBinary='artifacts\Network437\Binaries\school-bridge-windows-x64.exe',
      [string]$VcRuntimeInstaller='artifacts\SchoolSetup\vc_redist.x64.exe',
      [string]$TailscaleInstaller='artifacts\AutomaticLogin441\VpnSetup\tailscale-setup-1.104.2-amd64.msi',
      [string]$PackageRoot='artifacts\SchoolSetup',
      [ValidateRange(1,2147483647)][int]$ReleaseNumber=1,
      [switch]$RefreshPayload,
      [string]$ClientDisplayVersion='',
      [ValidateSet('x64','x86')][string]$Architecture='x64')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$area=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $PackageRoot
$licenseArea=Join-Path $root 'artifacts\SchoolSetup'
if(Test-Path -LiteralPath (Join-Path $area 'Delivery\SchoolSetup.exe')){throw 'A released installer already exists. Use a new PackageRoot and release number.'}
$vpnArch=if($Architecture -eq 'x86'){'x86'}else{'amd64'}
if($Architecture -eq 'x86'){
 if(!$PSBoundParameters.ContainsKey('WebViewInstaller')){$WebViewInstaller='artifacts/Downloads435/WebView2.exe'}
 if(!$PSBoundParameters.ContainsKey('VcRuntimeInstaller')){$VcRuntimeInstaller='artifacts/Downloads435/vc_redist.x86.exe'}
 if(!$PSBoundParameters.ContainsKey('TailscaleInstaller')){$TailscaleInstaller='artifacts/Downloads435/tailscale-setup-1.104.2-x86.msi'}
 if(!$PSBoundParameters.ContainsKey('BridgeBinary')){$BridgeBinary='artifacts/Build711/school-bridge-windows-x86.exe'}
 $redists=@{'WebView2.exe'=$WebViewInstaller;'vc_redist.x86.exe'=$VcRuntimeInstaller;'tailscale-setup-1.104.2-x86.msi'=$TailscaleInstaller}
 $pins=Get-Content -LiteralPath (Join-Path $root 'ci/windows711-x86-prerequisites.json') -Raw | ConvertFrom-Json
 foreach($pin in $pins | Where-Object {$redists.ContainsKey($_.Name)}){
  $file=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $redists[$pin.Name]
  if((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $pin.Hash){throw "Wrong x86 redistributable: $($pin.Name)"}
 }
}
$stage=Join-Path $area 'Payload'
if(Test-Path $stage){
 if(!$RefreshPayload){throw 'Payload exists. Inspect/preserve it before choosing a new build; do not overwrite a reviewed package.'}
 if(Test-Path (Join-Path $stage 'artifacts\LocalHost435')){throw 'A configured school must never become an installer payload.'}
}
$windows=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $WindowsBuild
$backend=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $BackendBuild
$webview=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $WebViewInstaller
$sig=Get-AuthenticodeSignature $webview
if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation'){throw 'WebView2 installer is not signed by Microsoft.'}
$vc=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $VcRuntimeInstaller
$sig=Get-AuthenticodeSignature $vc
if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation'){throw 'Visual C++ installer is not signed by Microsoft.'}
$vpnInstaller=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $TailscaleInstaller
$sig=Get-AuthenticodeSignature -LiteralPath $vpnInstaller
if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch '(^|, )O=Tailscale Inc\.(,|$)'){throw 'Tailscale installer is not signed by Tailscale Inc.'}
$env:DOTNET_CLI_HOME=Join-Path $root 'artifacts\ToolState435\dotnet'
$env:NUGET_PACKAGES=Join-Path $root 'artifacts\ToolState435\nuget-packages'
$wizard=Join-Path $area 'Wizard'
& dotnet publish (Join-Path $PSScriptRoot 'SchoolSetup.csproj') -c Release -r "win-$Architecture" -o $wizard -p:UseSharedCompilation=false -nr:false
if($LASTEXITCODE -ne 0){throw 'Wizard build failed.'}
New-Item -ItemType Directory -Force $stage|Out-Null
function CopyFile([string]$source,[string]$relative){$target=Join-Path $stage $relative;New-Item -ItemType Directory -Force (Split-Path $target)|Out-Null;Copy-Item -LiteralPath $source -Destination $target}
function CopyRuntime([string]$source,[string]$relative){
 foreach($file in Get-ChildItem -LiteralPath $source -Recurse -File){
  $rel=$file.FullName.Substring($source.TrimEnd('\').Length+1)
  if($rel -match '(^|[\\/])(SchoolData|obj|\.git)([\\/]|$)' -or $rel -match '(?i)\.(pdb|cs|csproj|private|pem|pfx|key|db3?|sqlite3?|log)$' -or $rel -match '(?i)school-connection.*\.json$'){throw ('Forbidden customer payload file: '+$rel)}
  CopyFile $file.FullName (Join-Path $relative $rel)
 }
}
# Keep debug symbols and incidental editor temporary files out of customer packages.
function CopyPublished([string]$source,[string]$relative){
 foreach($file in Get-ChildItem -LiteralPath $source -Recurse -File){
  if($file.Extension -in @('.pdb','.tmp')){continue}
  $rel=$file.FullName.Substring($source.TrimEnd('\').Length+1)
  if($rel -match '(?i)(^|[\\/])(SchoolData|obj|\.git)([\\/]|$)|\.(private|pem|pfx|key|db3?|sqlite3?|log|cs|csproj)$|school-connection.*\.json$'){throw ('Forbidden publish file: '+$rel)}
  CopyFile $file.FullName (Join-Path $relative $rel)
 }
}
CopyPublished $windows 'Client'
CopyPublished $backend 'artifacts\Build435\Runtime\Backend'
CopyRuntime (Join-Path $root 'Dependencies\PostgreSQL') 'Dependencies\PostgreSQL'
CopyFile (Get-Command node.exe).Source 'Dependencies\Node\node.exe'
$nodeLicense=Join-Path $licenseArea 'NODE-LICENSE.txt'
if(Test-Path $nodeLicense){CopyFile $nodeLicense 'Dependencies\Node\LICENSE'}else{throw 'Node redistribution license missing.'}
CopyFile $webview "Dependencies\WebView2\MicrosoftEdgeWebView2RuntimeInstaller$($Architecture.ToUpperInvariant()).exe"
CopyFile $vc "Dependencies\VCRuntime\vc_redist.$Architecture.exe"
CopyFile (Join-Path $licenseArea 'POSTGRESQL-COPYRIGHT.txt') 'Dependencies\PostgreSQL\COPYRIGHT.txt'
CopyFile (Join-Path $wizard 'SchoolSetup.exe') 'SchoolSetup.exe'
CopyFile (Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $BridgeBinary) "DistributionTools\school-bridge-windows-$Architecture.exe"
foreach($file in @('Initialize-LocalSchool435.ps1')){CopyFile (Join-Path $root ('Deployment\Hybrid435\'+$file)) ('Deployment\Hybrid435\'+$file)}
foreach($file in @('ProjectPaths435.ps1','LocalHostRuntime435.ps1','Allow-LocalSchoolPhones435.ps1','SchoolBootstrap459.ps1','Configure-SchoolVpn459.ps1','Configure-SchoolFunnel469.ps1','TailscaleClient460.ps1','verify-local-connection435.cjs')){CopyFile (Join-Path $root ('Tools\SourceDelivery435\'+$file)) ('Tools\SourceDelivery435\'+$file)}
CopyFile $vpnInstaller "Tools\SchoolSetup\Vpn\tailscale-setup-$vpnArch.msi"
foreach($file in @('Runtime.ps1','Shortcuts515.ps1','phone-test.cjs','vpn-route450.cjs','public-route469.cjs','public-dns469.cjs','funnel469.cjs','README_AR.txt')){CopyFile (Join-Path $PSScriptRoot $file) ('Tools\SchoolSetup\'+$file)}
foreach($file in Get-ChildItem (Join-Path $backend 'Sql') -Filter '*.sql'){CopyFile $file.FullName ('ServerV2\SchoolManagement.SyncApi\Sql\'+$file.Name)}
$projectXml=[xml](Get-Content (Join-Path $root 'SchoolManagement.Mobile.csproj') -Raw)
$clientVersion=($projectXml.Project.PropertyGroup.ApplicationDisplayVersion | Where-Object {$_} | Select-Object -First 1)
if (![string]::IsNullOrWhiteSpace($ClientDisplayVersion)) {
 if ($ClientDisplayVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid client display version.' }
 $clientVersion=$ClientDisplayVersion
}
$release=@{Format=1;Compatibility=1;Architecture=$Architecture;Components=@{Client=@{Number=$ReleaseNumber;Version=[string]$clientVersion};Sync=@{Number=$ReleaseNumber;Version=('release-'+$ReleaseNumber)};Setup=@{Number=$ReleaseNumber;Version=('release-'+$ReleaseNumber)}}}
[IO.File]::WriteAllText((Join-Path $stage 'school-release.json'),($release|ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
# Check the actual executable headers before hashing. A renamed x64 program cannot
# become part of an x86 installer (including SQLite, WebView2 and the network bridge).
$expectedMachine=if($Architecture -eq 'x86'){0x014c}else{0x8664}
$clientNative=foreach($dll in @('e_sqlite3.dll','WebView2Loader.dll')){
 $candidates=@("Client/$dll","Client/runtimes/win-$Architecture/native/$dll")
 $matchesInPackage=@($candidates | Where-Object {Test-Path -LiteralPath (Join-Path $stage $_) -PathType Leaf})
 if(!$matchesInPackage.Count){throw "Missing native client dependency: $dll"}
 $matchesInPackage
}
foreach($file in (@($clientNative)+@('SchoolSetup.exe','Client/SchoolManagement.Mobile.exe','Client/coreclr.dll',
 'Dependencies/Node/node.exe',
 'Dependencies/PostgreSQL/bin/postgres.exe','Dependencies/PostgreSQL/bin/initdb.exe',
 'Dependencies/PostgreSQL/bin/psql.exe','Dependencies/PostgreSQL/bin/pg_ctl.exe',
 'Dependencies/PostgreSQL/bin/pg_isready.exe','Dependencies/PostgreSQL/bin/createdb.exe',
 'artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.exe',"DistributionTools/school-bridge-windows-$Architecture.exe"))){
 $reader=[IO.BinaryReader]::new([IO.File]::OpenRead((Join-Path $stage $file)))
 try {
  if($reader.ReadUInt16() -ne 0x5a4d){throw "Invalid executable: $file"}
  $reader.BaseStream.Position=0x3c
  $offset=$reader.ReadInt32()
  $reader.BaseStream.Position=$offset
  if($reader.ReadUInt32() -ne 0x4550 -or $reader.ReadUInt16() -ne $expectedMachine){throw "Wrong PE architecture for $file (expected $Architecture)"}
 } finally {$reader.Dispose()}
}
$hashes=[ordered]@{}
foreach($file in Get-ChildItem $stage -Recurse -File|Where-Object Name -ne 'payload-manifest.json'|Sort-Object FullName){$hashes[$file.FullName.Substring($stage.Length+1).Replace('\','/')]=(Get-FileHash $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}
[IO.File]::WriteAllText((Join-Path $stage 'payload-manifest.json'),($hashes|ConvertTo-Json),[Text.UTF8Encoding]::new($false))
$verifyError=Join-Path $area 'package-verification.stderr.txt'
$verify=Start-Process (Join-Path $wizard 'SchoolSetup.exe') -ArgumentList @('--verify-package',('"'+$stage+'"')) -WindowStyle Hidden -Wait -PassThru -RedirectStandardError $verifyError
if($verify.ExitCode -ne 0){throw ('Payload verification failed: '+(Get-Content -LiteralPath $verifyError -Raw))}
# Windows PowerShell 5.1 requires the ZipArchive assembly to be loaded explicitly.
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=Join-Path $area 'Payload.zip'
if(Test-Path $zip){
 if(!$RefreshPayload){throw 'Payload.zip already exists.'}
 $old=Join-Path $area ('Payload-before-'+[DateTime]::UtcNow.ToString('yyyyMMddHHmmss')+'.zip')
 if(!([IO.Path]::GetFullPath($zip)).StartsWith($area+'\') -or !([IO.Path]::GetFullPath($old)).StartsWith($area+'\')){throw 'Unsafe archive path'}
 Move-Item -LiteralPath $zip -Destination $old
}
# ZipArchive requires canonical '/' entry separators for the update manifest.
# ZipFile.CreateFromDirectory on Windows can emit '\\' names, which updater rejects.
$zipFile=[IO.File]::Open($zip,[IO.FileMode]::CreateNew,[IO.FileAccess]::ReadWrite)
try {
 $archive=[IO.Compression.ZipArchive]::new($zipFile,[IO.Compression.ZipArchiveMode]::Create,$true)
 try {
  foreach($file in Get-ChildItem -LiteralPath $stage -Recurse -File) {
   $relative=$file.FullName.Substring($stage.Length+1).Replace('\','/')
   $entry=$archive.CreateEntry($relative,[IO.Compression.CompressionLevel]::Optimal)
   $input=[IO.File]::OpenRead($file.FullName)
   try { $entryStream=$entry.Open(); try { $input.CopyTo($entryStream) } finally { $entryStream.Dispose() } } finally { $input.Dispose() }
  }
 } finally { $archive.Dispose() }
} finally { $zipFile.Dispose() }
$proof=[IO.Compression.ZipFile]::OpenRead($zip)
try {
 if($proof.Entries.Count -ne $hashes.Count+1 -or ($proof.Entries | Where-Object { $_.FullName.Contains('\') }).Count -gt 0) { throw 'Noncanonical ZIP entries; refusing installer build.' }
 # Read EVERY local ZIP header and hash the decompressed bytes, not just the central directory.
 # This detects the exact "A local file header is corrupt" failure seen on client PCs.
 $manifestDigest=(Get-FileHash (Join-Path $stage 'payload-manifest.json') -Algorithm SHA256).Hash.ToLowerInvariant()
 foreach($entry in $proof.Entries){
  if($entry.FullName -ne 'payload-manifest.json' -and !$hashes.Contains($entry.FullName)){throw ('ZIP contains untrusted entry: '+$entry.FullName)}
  $expected=if($entry.FullName -eq 'payload-manifest.json'){$manifestDigest}else{[string]$hashes[$entry.FullName]}
  $algorithm=[Security.Cryptography.SHA256]::Create()
  $entryStream=$null
  try{
   $entryStream=$entry.Open()
   $actual=([BitConverter]::ToString($algorithm.ComputeHash($entryStream))).Replace('-','').ToLowerInvariant()
   if($actual -ne $expected){throw ('ZIP payload integrity mismatch: '+$entry.FullName)}
  }finally{
   if($null -ne $entryStream){$entryStream.Dispose()}
   $algorithm.Dispose()
  }
 }
} finally { $proof.Dispose() }
# Do not publish a SchoolSetup.exe until the EXACT appended executable can run
# --verify-self-payload, extract into a scratch folder, and validate its installed files.
$delivery=Join-Path $area 'Delivery'
New-Item -ItemType Directory -Force $delivery|Out-Null
$output=Join-Path $delivery 'SchoolSetup.exe'
if(Test-Path -LiteralPath $output){throw 'A released installer already exists. Use a new PackageRoot and release number.'}
$candidateFolder=Join-Path $area ('Candidate-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $candidateFolder -ErrorAction Stop|Out-Null
$candidate=Join-Path $candidateFolder 'SchoolSetup.exe'
Copy-Item -LiteralPath (Join-Path $wizard 'SchoolSetup.exe') -Destination $candidate
$stream=[IO.File]::Open($candidate,[IO.FileMode]::Append,[IO.FileAccess]::Write)
$payloadInput=[IO.File]::OpenRead($zip)
try{
 $payloadInput.CopyTo($stream)
 $bytes=[BitConverter]::GetBytes([long]$payloadInput.Length)
 $stream.Write($bytes,0,$bytes.Length)
 $marker=[Text.Encoding]::ASCII.GetBytes('SCHOOLSETUP_PAYLOAD_V1')
 $stream.Write($marker,0,$marker.Length)
 $stream.Flush($true)
}finally{$payloadInput.Dispose();$stream.Dispose()}
$expectedLength=(Get-Item (Join-Path $wizard 'SchoolSetup.exe')).Length+(Get-Item $zip).Length+8+$marker.Length
if((Get-Item $candidate).Length -ne $expectedLength){throw 'Appended payload length mismatch. Candidate NOT delivered.'}
$preflight=Start-Process -FilePath $candidate -ArgumentList @('--verify-self-payload') -WindowStyle Hidden -Wait -PassThru
if($preflight.ExitCode -ne 0){throw 'Full executable payload self-check failed. Candidate NOT delivered.'}
$smokeRoot=Join-Path $area ('ExtractionSmoke-'+[Guid]::NewGuid().ToString('N'))
try{
 $extract=Start-Process -FilePath $candidate -ArgumentList @('--extract-test',('"'+$smokeRoot+'"')) -WindowStyle Hidden -Wait -PassThru
 if($extract.ExitCode -ne 0){throw 'Clean-directory extraction test failed. Candidate NOT delivered.'}
 $verifyInstall=Start-Process -FilePath $candidate -ArgumentList @('--verify-package',('"'+$smokeRoot+'"')) -WindowStyle Hidden -Wait -PassThru
 if($verifyInstall.ExitCode -ne 0){throw 'Extracted package integrity check failed. Candidate NOT delivered.'}
}finally{
 # Only remove the uniquely named scratch tree created by this build. Never touch school data.
 if(Test-Path -LiteralPath $smokeRoot){Remove-Item -LiteralPath $smokeRoot -Recurse -Force}
}
$hash=(Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash.ToLowerInvariant()
Move-Item -LiteralPath $candidate -Destination $output -ErrorAction Stop
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'README_AR.txt') -Destination (Join-Path $delivery 'README_AR.txt')
[IO.File]::WriteAllText((Join-Path $delivery 'SchoolSetup.sha256'),($hash+'  SchoolSetup.exe'+[Environment]::NewLine))
$resolvedZip=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $zip
Remove-Item -LiteralPath $resolvedZip
Remove-Item -LiteralPath $candidateFolder -Force -ErrorAction SilentlyContinue
Write-Output ('Verified full offline SchoolSetup.exe '+$output+' SHA256 '+$hash)
