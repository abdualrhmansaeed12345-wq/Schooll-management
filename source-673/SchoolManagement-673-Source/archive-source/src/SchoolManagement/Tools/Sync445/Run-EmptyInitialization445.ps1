[CmdletBinding()]
param(
    [string]$CompatibilitySource='ServerV2\SchoolManagement.SyncApi\Services\NativeSyncService.Compatibility.cs',
    [string]$ReportDirectory='artifacts\Sync445\EmptyInitializationVerification'
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
if(!(Get-Command dotnet -ErrorAction SilentlyContinue)){throw 'The .NET 10 SDK is required for the C# compatibility guard tests.'}
$source=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $CompatibilitySource
$report=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $ReportDirectory -Area 'artifacts'
if(!(Test-Path -LiteralPath $source -PathType Leaf)){throw 'The actual compatibility source file is missing.'}
$project=Join-Path $root 'Tests\EmptyInitialization445\EmptyInitialization445.csproj'
New-Item -ItemType Directory -Path $report -Force | Out-Null
$obj=(Join-Path $report 'obj').Replace('\','/')+'/'
$bin=(Join-Path $report 'bin').Replace('\','/')+'/'
$output=@(& dotnet run --project $project --no-launch-profile ('-p:Compatibility445Source='+$source) ('-p:BaseIntermediateOutputPath='+$obj) ('-p:OutputPath='+$bin) 2>&1)
$exitCode=$LASTEXITCODE
$output|Set-Content -LiteralPath (Join-Path $report 'results.log') -Encoding utf8
foreach($line in $output){Write-Output $line}
if($exitCode -ne 0){throw ('C# empty-initialization guard tests failed; results: '+(Join-Path $report 'results.log'))}
