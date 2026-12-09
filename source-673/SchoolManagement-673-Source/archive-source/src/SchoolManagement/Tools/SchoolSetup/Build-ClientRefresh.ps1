[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$BaseInstaller,
      [Parameter(Mandatory=$true)][string]$WindowsBuild,
      [Parameter(Mandatory=$true)][string]$OutputInstaller,
      [Parameter(Mandatory=$true)][ValidateRange(1,2147483647)][int]$ReleaseNumber)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$base=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $BaseInstaller
$windows=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $WindowsBuild
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputInstaller -Area 'artifacts\SchoolSetup'
$env:DOTNET_CLI_HOME=Join-Path $root 'artifacts\ToolState435\dotnet'
$env:NUGET_PACKAGES=Join-Path $root 'artifacts\ToolState435\nuget-packages'
$xml=[xml](Get-Content (Join-Path $root 'SchoolManagement.Mobile.csproj') -Raw)
$version=($xml.Project.PropertyGroup.ApplicationDisplayVersion|Where-Object {$_}|Select-Object -First 1)
& dotnet run --project (Join-Path $PSScriptRoot 'BundleRefresh\BundleRefresh.csproj') -c Release -p:UseSharedCompilation=false -- $base $windows $output $ReleaseNumber $version
if($LASTEXITCODE -ne 0){throw 'Client refresh failed; the previous installer remains unchanged.'}
