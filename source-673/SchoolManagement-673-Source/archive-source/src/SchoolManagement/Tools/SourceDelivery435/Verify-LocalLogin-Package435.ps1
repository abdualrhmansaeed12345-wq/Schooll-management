[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Apk)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
$Apk=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $Apk -Area 'artifacts\Build435'
if(!(Test-Path -LiteralPath $Apk -PathType Leaf)){throw 'The completed APK is not present.'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Compression.ZipFile]::OpenRead($Apk)
function Hash-Bytes([byte[]]$bytes){$h=[Security.Cryptography.SHA256]::Create();try{return [BitConverter]::ToString($h.ComputeHash($bytes)).Replace('-','').ToLowerInvariant()}finally{$h.Dispose()}}
$checked=0
try {
 foreach($file in (Get-ChildItem -LiteralPath (Join-Path $root 'Resources\Raw') -File -Recurse | Where-Object {$_.Extension -in @('.js','.css','.html')})) {
  $relative=$file.FullName.Substring((Join-Path $root 'Resources\Raw').Length+1).Replace('\','/')
  $entry=$zip.GetEntry('assets/'+$relative)
  if(!$entry){throw ('APK resource missing: '+$relative)}
  $stream=$entry.Open();$memory=[IO.MemoryStream]::new();try{$stream.CopyTo($memory);$actual=Hash-Bytes $memory.ToArray()}finally{$stream.Dispose();$memory.Dispose()}
  if($actual -ne (Hash-Bytes ([IO.File]::ReadAllBytes($file.FullName)))){throw ('APK resource differs from current source: '+$relative)}
  $checked++
 }
 $privateEntries=@($zip.Entries | Where-Object {$_.FullName -match '(^|/)(local-host\.json|database\.private|bootstrap\.private|peer-secret\.private|server-key\.pem|SchoolData)(/|$)'})
 if($privateEntries.Count){throw 'Private server configuration must never be inside the phone application.'}
 $assemblyEntries=@($zip.Entries | Where-Object {$_.FullName -match 'SchoolManagement\.DesktopQA326.*dll'})
 if(!$assemblyEntries.Count){throw 'The isolated QA application assembly is missing.'}
 $proof=[ordered]@{apk=$Apk;sha256=(Get-FileHash -LiteralPath $Apk -Algorithm SHA256).Hash.ToLowerInvariant();bytes=(Get-Item -LiteralPath $Apk).Length;matchedUiResources=$checked;privateHostFilesIncluded=$false;testApplicationOnly=$true;productionUpdate=$false;phoneInstalled=$false;phoneTested=$false;checkedUtc=[DateTime]::UtcNow.ToString('o');assemblyEntries=@($assemblyEntries.FullName)}
 $proof | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $root 'artifacts\LocalLogin435\APK_PROOF.json') -Encoding UTF8
 $proof | ConvertTo-Json -Depth 4
}finally{$zip.Dispose()}
