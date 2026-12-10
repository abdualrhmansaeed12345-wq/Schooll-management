[CmdletBinding()]
param([string]$OutputDirectory='artifacts\SchoolSetup\Fix20261026',
      [string]$PayloadDirectory='artifacts\SchoolSetup\Payload',
      [ValidateSet('x64','x86')][string]$Architecture='x64')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputDirectory
$stage=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $PayloadDirectory
if(Test-Path (Join-Path $stage 'artifacts\LocalHost435')){throw 'A configured school cannot be packaged.'}
if(Test-Path (Join-Path $stage 'Client\SchoolData')){throw 'Customer data cannot be packaged.'}
$exe=Join-Path $output 'SchoolSetup.exe'
if(Test-Path $exe){throw 'Output exists. Choose a new output directory to preserve the reviewed installer.'}
New-Item -ItemType Directory -Force $output|Out-Null
$env:DOTNET_CLI_HOME=Join-Path $root 'artifacts\ToolState435\dotnet'
$env:NUGET_PACKAGES=Join-Path $root 'artifacts\ToolState435\nuget-packages'
$wizard=Join-Path $output 'Wizard'
& dotnet publish (Join-Path $PSScriptRoot 'SchoolSetup.csproj') -c Release -r "win-$Architecture" --self-contained true -o $wizard -p:UseSharedCompilation=false -p:DebugType=None -p:DebugSymbols=false -nr:false
if($LASTEXITCODE -ne 0){throw 'Wizard build failed.'}
$core=Join-Path $wizard 'SchoolSetup.exe'
$script:repairCheckNumber=0
function InvokeRepairCheck([string]$File,[string[]]$Arguments,[string]$Name,[int]$ExpectedExit=0){
 $script:repairCheckNumber++
 $log=Join-Path $output ('check-{0:d2}-{1}' -f $script:repairCheckNumber,$Name)
 $process=Start-Process -FilePath $File -ArgumentList $Arguments -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput ($log+'.stdout.txt') -RedirectStandardError ($log+'.stderr.txt')
 $process.WaitForExit();$process.Refresh()
 foreach($path in @(($log+'.stdout.txt'),($log+'.stderr.txt'))){if((Get-Item -LiteralPath $path).Length){Get-Content -LiteralPath $path -Raw | Write-Host}}
 if($process.ExitCode -ne $ExpectedExit){throw ("Installer check '$Name' returned $($process.ExitCode), expected $ExpectedExit. See $log.stderr.txt")}
}
function VerifyStage {
 InvokeRepairCheck $core @('--verify-package',('"'+$stage+'"')) 'verify-stage'
}
VerifyStage
$backup=Join-Path $output 'PayloadBefore'
New-Item -ItemType Directory -Force $backup|Out-Null
$manifestPath=Join-Path $stage 'payload-manifest.json'
Copy-Item -LiteralPath $manifestPath -Destination (Join-Path $backup 'payload-manifest.json')
$manifest=Get-Content -LiteralPath $manifestPath -Raw|ConvertFrom-Json
$original=@{}
foreach($property in $manifest.PSObject.Properties){$original[$property.Name]=[string]$property.Value}
$releasePath=Join-Path $stage 'school-release.json'
if(Test-Path -LiteralPath $releasePath){
 $release=Get-Content -LiteralPath $releasePath -Raw|ConvertFrom-Json
 if($release.Architecture -ne $Architecture){throw 'The existing payload architecture does not match the repaired wizard.'}
}
$repairs=@{'SchoolSetup.exe'=$core;'Tools/SchoolSetup/Runtime.ps1'=(Join-Path $PSScriptRoot 'Runtime.ps1');'Tools/SchoolSetup/README_AR.txt'=(Join-Path $PSScriptRoot 'README_AR.txt')}
foreach($relative in $repairs.Keys){
 $old=Join-Path $backup $relative;New-Item -ItemType Directory -Force (Split-Path $old)|Out-Null
 Copy-Item -LiteralPath (Join-Path $stage $relative) -Destination $old
 Copy-Item -LiteralPath $repairs[$relative] -Destination (Join-Path $stage $relative)
 $manifest.$relative=(Get-FileHash (Join-Path $stage $relative) -Algorithm SHA256).Hash.ToLowerInvariant()
}
[IO.File]::WriteAllText($manifestPath,($manifest|ConvertTo-Json -Depth 5),[Text.UTF8Encoding]::new($false))
VerifyStage
$preserved=0
foreach($property in $manifest.PSObject.Properties){
 if(!$original.ContainsKey($property.Name)){throw ('Unexpected payload addition: '+$property.Name)}
 if(!$repairs.ContainsKey($property.Name)){
  if($original[$property.Name] -cne [string]$property.Value){throw ('A non-installer payload changed: '+$property.Name)}
  $preserved++
 }
}
if(@($manifest.PSObject.Properties).Count -ne $original.Count){throw 'The payload file set changed.'}
# Preserve canonical forward slash ZIP names; do not use ZipFile.CreateFromDirectory
# because manifests identify archive paths using '/'.
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=Join-Path $output 'Payload.zip'
if(Test-Path $zip){throw 'Archive already exists.'}
$zipFile=[IO.File]::Open($zip,[IO.FileMode]::CreateNew,[IO.FileAccess]::ReadWrite)
try{
 $archive=[IO.Compression.ZipArchive]::new($zipFile,[IO.Compression.ZipArchiveMode]::Create,$true)
 try{
  foreach($file in Get-ChildItem -LiteralPath $stage -Recurse -File){
   $relative=$file.FullName.Substring($stage.TrimEnd('\').Length+1).Replace('\','/')
   $entry=$archive.CreateEntry($relative,[IO.Compression.CompressionLevel]::Optimal)
   $input=[IO.File]::OpenRead($file.FullName)
   try{$entryStream=$entry.Open();try{$input.CopyTo($entryStream)}finally{$entryStream.Dispose()}}finally{$input.Dispose()}
  }
 }finally{$archive.Dispose()}
}finally{$zipFile.Dispose()}
# Test every local ZIP header and checksum, including the manifest itself.
$archive=[IO.Compression.ZipFile]::OpenRead($zip)
try{
 $files=Get-ChildItem -LiteralPath $stage -Recurse -File
 if($archive.Entries.Count -ne $files.Count){throw 'ZIP member count mismatch.'}
 foreach($entry in $archive.Entries){
  if($entry.FullName.Contains('\')){throw ('Backslash ZIP entry: '+$entry.FullName)}
  $stageFile=Join-Path $stage ($entry.FullName.Replace('/','\'))
  if(!(Test-Path -LiteralPath $stageFile -PathType Leaf)){throw ('Unknown ZIP member: '+$entry.FullName)}
  $expected=(Get-FileHash -LiteralPath $stageFile -Algorithm SHA256).Hash.ToLowerInvariant()
  $stream=$null
  $algorithm=[Security.Cryptography.SHA256]::Create()
  try{
   $stream=$entry.Open()
   $actual=([BitConverter]::ToString($algorithm.ComputeHash($stream))).Replace('-','').ToLowerInvariant()
   if($actual -ne $expected){throw ('Corrupt ZIP member: '+$entry.FullName)}
  }finally{if($null -ne $stream){$stream.Dispose()};$algorithm.Dispose()}
 }
}finally{$archive.Dispose()}
$candidateFolder=Join-Path $output ('Candidate-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $candidateFolder|Out-Null
$candidate=Join-Path $candidateFolder 'SchoolSetup.exe'
Copy-Item -LiteralPath $core -Destination $candidate
$destination=[IO.File]::Open($candidate,[IO.FileMode]::Append,[IO.FileAccess]::Write)
$payloadStream=[IO.File]::OpenRead($zip)
try{
 $payloadStream.CopyTo($destination)
 $bytes=[BitConverter]::GetBytes([long]$payloadStream.Length);$destination.Write($bytes,0,$bytes.Length)
 $marker=[Text.Encoding]::ASCII.GetBytes('SCHOOLSETUP_PAYLOAD_V1');$destination.Write($marker,0,$marker.Length)
 $destination.Flush($true)
}finally{$payloadStream.Dispose();$destination.Dispose()}
$expectedLength=(Get-Item $core).Length+(Get-Item $zip).Length+8+$marker.Length
if((Get-Item $candidate).Length -ne $expectedLength){throw 'Appended payload length mismatch. Candidate NOT delivered.'}
InvokeRepairCheck $candidate @('--verify-self-payload') 'self-payload'
$scratch=Join-Path $output ('ExtractionSmoke-'+[Guid]::NewGuid().ToString('N'))
try{
 InvokeRepairCheck $candidate @('--extract-test',('"'+$scratch+'"')) 'extract-candidate'
 InvokeRepairCheck $candidate @('--verify-package',('"'+$scratch+'"')) 'verify-extracted'
}finally{
 if(Test-Path -LiteralPath $scratch){Remove-Item -LiteralPath $scratch -Force -Recurse}
}
# A repair-only package retains the full baseline manifest for exact matching,
# but carries only the three setup files. Its distinct marker prevents it from
# being mistaken for a complete first-installation payload.
$repairZip=Join-Path $output 'SetupToolsRepair.zip'
$repairZipStream=[IO.File]::Open($repairZip,[IO.FileMode]::CreateNew,[IO.FileAccess]::ReadWrite)
try {
 $repairArchive=[IO.Compression.ZipArchive]::new($repairZipStream,[IO.Compression.ZipArchiveMode]::Create,$true)
 try {
  foreach($relative in @('SchoolSetup.exe','Tools/SchoolSetup/Runtime.ps1','Tools/SchoolSetup/README_AR.txt','payload-manifest.json')){
   $entry=$repairArchive.CreateEntry($relative,[IO.Compression.CompressionLevel]::Optimal)
   $input=[IO.File]::OpenRead((Join-Path $stage $relative))
   try {$entryStream=$entry.Open();try {$input.CopyTo($entryStream)}finally{$entryStream.Dispose()}}finally{$input.Dispose()}
  }
 }finally{$repairArchive.Dispose()}
}finally{$repairZipStream.Dispose()}
$smallCandidate=Join-Path $candidateFolder 'SchoolSetup-Repair.exe'
Copy-Item -LiteralPath $core -Destination $smallCandidate
$destination=[IO.File]::Open($smallCandidate,[IO.FileMode]::Append,[IO.FileAccess]::Write)
$payloadStream=[IO.File]::OpenRead($repairZip)
try {
 $payloadStream.CopyTo($destination)
 $bytes=[BitConverter]::GetBytes([long]$payloadStream.Length);$destination.Write($bytes,0,$bytes.Length)
 $repairMarker=[Text.Encoding]::ASCII.GetBytes('SCHOOLSETUP_TOOLS_REPAIR_V1');$destination.Write($repairMarker,0,$repairMarker.Length)
 $destination.Flush($true)
}finally{$payloadStream.Dispose();$destination.Dispose()}
if((Get-Item -LiteralPath $smallCandidate).Length -ne ((Get-Item -LiteralPath $core).Length+(Get-Item -LiteralPath $repairZip).Length+8+$repairMarker.Length)){throw 'Small repair length mismatch.'}
InvokeRepairCheck $smallCandidate @('--verify-self-payload') 'small-repair-payload'
$refusedTarget=Join-Path $output ('RepairMustNotInstall-'+[Guid]::NewGuid().ToString('N'))
InvokeRepairCheck $smallCandidate @('--extract-test',('"'+$refusedTarget+'"')) 'small-repair-refuses-new-install' 1
if(Test-Path -LiteralPath $refusedTarget){throw 'The small repair wrote a fresh installation target.'}
$smallExe=Join-Path $output 'SchoolSetup-Repair.exe'
$smallSha=(Get-FileHash -LiteralPath $smallCandidate -Algorithm SHA256).Hash.ToLowerInvariant()
$sha=(Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash.ToLowerInvariant()
Move-Item -LiteralPath $candidate -Destination $exe -ErrorAction Stop
Move-Item -LiteralPath $smallCandidate -Destination $smallExe -ErrorAction Stop
[IO.File]::WriteAllText((Join-Path $output 'SchoolSetup.sha256'),($sha+'  SchoolSetup.exe'+[Environment]::NewLine))
[IO.File]::WriteAllText((Join-Path $output 'SchoolSetup-Repair.sha256'),($smallSha+'  SchoolSetup-Repair.exe'+[Environment]::NewLine))
$report=[ordered]@{
 format=1;architecture=$Architecture;installerSha256=$sha;smallRepairSha256=$smallSha
 changedPayloadFiles=@($repairs.Keys|Where-Object {$original[$_] -cne [string]$manifest.$_}|Sort-Object)
 nonInstallerPayloadFilesPreserved=$preserved;nonInstallerPayloadHashesUnchanged=$true
 clientAndServerRebuilt=$false;schoolDataPackaged=$false;productionReady=$false
}
[IO.File]::WriteAllText((Join-Path $output 'INSTALLER_REPAIR_PRESERVATION722.json'),($report|ConvertTo-Json -Depth 5),[Text.UTF8Encoding]::new($false))
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'README_AR.txt') -Destination (Join-Path $output 'README_AR.txt')
$archivePath=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $zip
Remove-Item -LiteralPath $archivePath
Remove-Item -LiteralPath $repairZip
Remove-Item -LiteralPath $candidateFolder -ErrorAction SilentlyContinue
Write-Output ('Verified complete SchoolSetup.exe '+$exe+' SHA256 '+$sha)
Write-Output ('Verified setup-only repair '+$smallExe+' SHA256 '+$smallSha)

