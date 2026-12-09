[CmdletBinding()]
param([ValidateSet('Windows','AndroidDebug','BackendWindows','BackendLinux')][string]$Target='BackendWindows',[switch]$PrintOnly)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
$build=Find-SchoolPreparedBuild435 -ProjectRoot $root -Target $Target
$folder=switch($Target){'Windows'{Join-Path $build 'Windows'}'AndroidDebug'{$build}default{Join-Path $build 'Backend'}}
$folder=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $folder -Area 'artifacts\Build435'
if(!(Test-Path -LiteralPath $folder -PathType Container)){throw 'The selected build folder is incomplete.'}
if($Target -eq 'AndroidDebug'){Write-Warning 'Isolated Android test application only; not a production update.'}
Write-Output $folder
if(!$PrintOnly){Start-Process explorer.exe -ArgumentList ('"'+$folder+'"') | Out-Null}
