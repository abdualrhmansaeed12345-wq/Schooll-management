$ErrorActionPreference='Stop'
$runtimeDir=Join-Path $PSScriptRoot 'Runtime'
$main=Get-ChildItem -LiteralPath $runtimeDir -Filter 'Microsoft.WindowsAppRuntime.1.7.msix' -File -ErrorAction SilentlyContinue
if(-not $main){throw 'Runtime files are missing. Extract the full Windows ZIP first.'}
$deps=@(Get-ChildItem -LiteralPath $runtimeDir -Filter '*.msix' -File | Where-Object {$_.FullName -ne $main.FullName} | ForEach-Object FullName)
try {
    if($deps.Count -gt 0){Add-AppxPackage -Path $main.FullName -DependencyPath $deps}
    else {Add-AppxPackage -Path $main.FullName}
} catch {
    if(-not (Get-AppxPackage -Name 'Microsoft.WindowsAppRuntime.1.7' -ErrorAction SilentlyContinue)){throw}
}
Write-Host 'Windows App Runtime 1.7 is installed for this Windows user.'
