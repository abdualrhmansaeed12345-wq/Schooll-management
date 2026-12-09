[CmdletBinding()]
param([string]$OutputName='السورس_فقط.zip')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..')).TrimEnd('\')
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
if([IO.Path]::GetFileName($OutputName) -ne $OutputName -or ! $OutputName.EndsWith('.zip')){throw 'Use a ZIP filename without directories'}
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputName
if(Test-Path -LiteralPath $output){throw 'Output already exists. Choose a new ZIP filename.'}
$rootNames=@('.dockerignore','.gitignore','global.json','AGENTS.md','ARCHITECTURE.md','PROJECT_STATE.md','TEST_CHECKLIST.md','CHANGELOG_AI.md','README_AR.md','README_NETWORK437_AR.txt','ابدأ_هنا.txt','تحديث النظام.txt',
 'START-HERE.cmd','Open-School.cmd','Check-Source.cmd','Run-Tests.cmd','Build-Windows.cmd','Build-Android-Test.cmd','Build-Backend-Windows.cmd','Build-Backend-VPS.cmd','Setup-Local-School.cmd','Start-Local-School.cmd','Copy-Local-Connection.cmd','Test-Local-School.cmd','Check-Local-Host.cmd','Open-Prepared-Windows.cmd','Open-Prepared-Backend.cmd','Open-Prepared-Android-Test.cmd')
$files=@(Get-ChildItem -LiteralPath $root -File | Where-Object { $_.Extension -in '.cs','.csproj','.props','.targets','.slnx' -or $_.Name -in $rootNames })
foreach($relative in @('Resources','Platforms','Assets','ServerV2','Tests','Tools','Deployment','Docs\FullSource435','Docs\Hybrid435')){
 $folder=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $relative
 $all=@(Get-ChildItem -LiteralPath $folder -Force -Recurse)
 if(@($all|Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count){throw 'Linked paths cannot be exported'}
 $files+=@($all|Where-Object {!$_.PSIsContainer -and $_.FullName -notmatch '\\(bin|obj|node_modules|SchoolData|\.vs)\\'})
}
$entries=@()
foreach($file in ($files|Sort-Object FullName -Unique)){
 $safe=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $file.FullName
 $relative=$safe.Substring($root.Length+1).Replace('\','/')
 if($relative -match '(?i)(\.private$|\.db3(?:-|$)|\.sqlite(?:3)?$|\.keystore$|\.jks$|\.pfx$|\.p12$|server-key\.pem$|\.exe$|\.apk$|\.aab$|\.user$|\.log$)'){throw ('Non-source file rejected: '+$relative)}
 $entries+=@{path=$relative;bytes=$file.Length;sha256=(Get-FileHash -LiteralPath $safe -Algorithm SHA256).Hash.ToLowerInvariant()}
}
$manifest=[ordered]@{package='source-only-446-sync455';createdUtc=[DateTime]::UtcNow.ToString('o');includesSchoolData=$false;includesPrivateKeys=$false;includesBuildOutputs=$false;files=$entries}
$utf8=[Text.UTF8Encoding]::new($false)
[IO.File]::WriteAllText((Join-Path $root 'SOURCE_MANIFEST435.json'),($manifest|ConvertTo-Json -Depth 5),$utf8)
[IO.File]::WriteAllText((Join-Path $root 'SHA256SUMS.txt'),(($entries|ForEach-Object {$_.sha256+'  '+$_.path}) -join "`n"),$utf8)
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::Open($output,[IO.Compression.ZipArchiveMode]::Create)
try {
 foreach($relative in (@($entries|ForEach-Object {$_.path})+@('SOURCE_MANIFEST435.json','SHA256SUMS.txt'))){
  [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,(Join-Path $root $relative),$relative,[IO.Compression.CompressionLevel]::Optimal)|Out-Null
 }
} finally {$archive.Dispose()}
$check=[IO.Compression.ZipFile]::OpenRead($output)
try {
 if($check.Entries.Count -ne $entries.Count+2){throw 'ZIP entry count mismatch'}
 foreach($entry in $entries){
  $zipEntry=$check.GetEntry($entry.path)
  if(!$zipEntry){throw ('Missing ZIP source: '+$entry.path)}
  $stream=$zipEntry.Open();$sha=[Security.Cryptography.SHA256]::Create()
  try {$actual=[BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','').ToLowerInvariant()}finally{$stream.Dispose();$sha.Dispose()}
  if($actual -ne $entry.sha256){throw ('ZIP source hash mismatch: '+$entry.path)}
 }
}finally{$check.Dispose()}
[pscustomobject]@{path=$output;sourceFiles=$entries.Count;zipBytes=(Get-Item -LiteralPath $output).Length;sha256=(Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash.ToLowerInvariant();allSourceHashesVerified=$true;schoolDataIncluded=$false;privateKeysIncluded=$false}|ConvertTo-Json
