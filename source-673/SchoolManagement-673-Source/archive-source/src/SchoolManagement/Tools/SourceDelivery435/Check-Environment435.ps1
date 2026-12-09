[CmdletBinding()]
param([ValidateSet('Source','Windows','AndroidDebug','AndroidDeviceUpdate','BackendWindows','BackendLinux','Bridge')][string]$Target='Source', [switch]$VerifyOriginalPackage)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
if($VerifyOriginalPackage){& (Join-Path $PSScriptRoot 'Verify-Source435.ps1') -ProjectRoot $root}
foreach($name in @('SchoolManagement.Mobile.csproj','global.json','Resources\Raw\index.html','ServerV2\SchoolManagement.SyncApi\SchoolManagement.SyncApi.csproj')){if(!(Test-Path -LiteralPath (Join-Path $root $name) -PathType Leaf)){throw ('Missing project file: '+$name)}}
Write-Host 'Project entry points exist. Native builds and runtime acceptance still require their own checks.'
if($Target -eq 'Source') { return }
if($Target -eq 'Bridge') {
    if(!(Get-Command go -ErrorAction SilentlyContinue)){throw 'Go 1.23 or newer is required only to rebuild the optional bridge. Prebuilt bridge files are included.'}
    & go version
    if($LASTEXITCODE -ne 0){throw 'Go could not run.'}
    return
}
if(!(Get-Command dotnet -ErrorAction SilentlyContinue)){throw 'Install the .NET SDK required by global.json before building. No program was built.'}
if($Target -in @('Windows','AndroidDebug','AndroidDeviceUpdate','BackendWindows') -and [Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT){throw 'Use Windows for this build target. BackendLinux can be cross-published independently.'}
Push-Location $root
try {
    $sdkText=& dotnet --version 2>&1
    if($LASTEXITCODE -ne 0){Write-Host ($sdkText -join "`n");throw 'The SDK selected by global.json is missing. Install the pinned compatible SDK; do not delete global.json to hide the issue.'}
    Write-Host ('Selected SDK: '+($sdkText -join ' '))
    if($Target -in @('Windows','AndroidDebug','AndroidDeviceUpdate')) {
        & dotnet workload list
        if($LASTEXITCODE -ne 0){throw 'Could not inspect MAUI workloads.'}
        Write-Host 'The actual build checks MAUI, Windows/Android SDKs and package compatibility.'
    }
} finally { Pop-Location }
