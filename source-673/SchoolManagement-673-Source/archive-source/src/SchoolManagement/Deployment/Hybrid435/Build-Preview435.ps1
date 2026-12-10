[CmdletBinding()]
param([string]$SourceRoot='', [string]$OutputRoot='', [switch]$BuildWindows, [switch]$BuildAndroid)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
if($SourceRoot -and [IO.Path]::GetFullPath($SourceRoot).TrimEnd([char[]]'\/') -ne $root.TrimEnd([char[]]'\/')){throw 'Use this project folder only; another source root is not allowed.'}
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
if(!$OutputRoot){$OutputRoot=Join-Path $root ('artifacts\Build435\Preview-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss',[Globalization.CultureInfo]::InvariantCulture)+'-'+[Guid]::NewGuid().ToString('N').Substring(0,6))}
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputRoot -Area 'artifacts\Build435'
if(Test-Path -LiteralPath $output){throw 'Output folder already exists. No existing delivery is overwritten.'}
& (Join-Path $root 'Tools\SourceDelivery435\Build.ps1') -Target BackendWindows -OutputRoot (Join-Path $output 'BackendWindows')
if($BuildWindows){& (Join-Path $root 'Tools\SourceDelivery435\Build.ps1') -Target Windows -OutputRoot (Join-Path $output 'Windows')}
if($BuildAndroid){& (Join-Path $root 'Tools\SourceDelivery435\Build.ps1') -Target AndroidDebug -OutputRoot (Join-Path $output 'AndroidDebug')}
Write-Host ('Preview output: '+$output)
