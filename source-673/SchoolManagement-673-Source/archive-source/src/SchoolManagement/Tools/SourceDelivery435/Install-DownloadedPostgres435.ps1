[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
$zip=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'artifacts\Downloads435\postgresql-18.6-5-windows-x64-binaries.zip'
$report=Get-Content -LiteralPath ($zip+'.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if($report.url -ne 'https://get.enterprisedb.com/postgresql/postgresql-18.6-5-windows-x64-binaries.zip' -or $report.bytes -ne 384620317){throw 'Unexpected publisher archive metadata.'}
if((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $report.sha256){throw 'Downloaded archive changed; extraction refused.'}
$target=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'Dependencies\PostgreSQL'
$stage=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'Dependencies\PostgreSQL-18.6-Staging'
if((Test-Path -LiteralPath $target) -or (Test-Path -LiteralPath $stage)){throw 'A runtime or extraction already exists. Nothing overwritten.'}
[void][IO.Directory]::CreateDirectory($stage)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::OpenRead($zip)
$count=0;$bytes=[long]0
try {
 foreach($entry in $archive.Entries){
  $name=$entry.FullName.Replace('\','/')
  if($name -notmatch '^pgsql/(bin|lib|share)/' -and $name -notmatch '^pgsql/(COPYRIGHT|LICENSE|README)(\.[A-Za-z]+)?$'){continue}
  if($name.EndsWith('/')){continue}
  $relative=$name.Substring(6)
  if(($relative -split '/') -contains '..' -or $relative.Contains(':') -or $entry.Length -gt 512MB){throw 'Unsafe archive member.'}
  $bytes+=$entry.Length;if($bytes -gt 2GB){throw 'Runtime extraction limit exceeded.'}
  $file=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $stage $relative) -Area 'Dependencies\PostgreSQL-18.6-Staging'
  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($file))
  $source=$entry.Open();$output=[IO.File]::Open($file,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
  try{$source.CopyTo($output)}finally{$output.Dispose();$source.Dispose()}
  if((Get-Item -LiteralPath $file).Length -ne $entry.Length){throw 'Runtime extraction length mismatch.'}
  $count++
 }
}finally{$archive.Dispose()}
foreach($name in @('initdb.exe','pg_ctl.exe','postgres.exe','psql.exe','createdb.exe')){if(!(Test-Path -LiteralPath (Join-Path $stage ('bin\'+$name)))){throw ('Missing runtime binary: '+$name)}}
if(!(Test-Path -LiteralPath (Join-Path $stage 'share\postgresql.conf.sample'))){throw 'PostgreSQL shared runtime is incomplete.'}
Move-Item -LiteralPath $stage -Destination $target
$version=& (Join-Path $target 'bin\postgres.exe') --version
if($LASTEXITCODE -ne 0 -or "$version" -notmatch '18\.6'){throw 'PostgreSQL binary could not execute with expected version.'}
[ordered]@{version="$version";runtime=$target;files=$count;uncompressedBytes=$bytes;archiveSha256=$report.sha256;publisherUrl=$report.url;databaseCreated=$false;installedUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root 'artifacts\Downloads435\runtime-installed.json') -Encoding UTF8
Write-Host ('Runtime ready inside project: '+$target)
Write-Host $version
