$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$installer=Join-Path $env:RUNNER_TEMP 'package739/SchoolSetup-739-x64.exe'
$expected=(Get-Content (Join-Path $env:RUNNER_TEMP 'package739/SHA256.txt') -Raw).Trim()
if ((Get-FileHash $installer).Hash -ne $expected) {throw 'Installer digest mismatch'}
$installation=Join-Path $env:RUNNER_TEMP 'school739-desktop'
$reports=Join-Path $env:RUNNER_TEMP 'desktop739-proof'
New-Item $reports -ItemType Directory | Out-Null
function Setup([string[]]$Arguments) {
    $info=[Diagnostics.ProcessStartInfo]::new($installer)
    $info.UseShellExecute=$false
    foreach($item in $Arguments){[void]$info.ArgumentList.Add($item)}
    $p=[Diagnostics.Process]::Start($info)
    $p.WaitForExit()
    if($p.ExitCode -ne 0){throw "Installer failed ($($p.ExitCode)): $Arguments"}
}
Setup @('--verify-self-payload')
Setup @('--extract-test',$installation)
Setup @('--verify-package',$installation)
$release=Get-Content "$installation/school-release.json" -Raw | ConvertFrom-Json
if ($release.Components.Client.Number -ne 739 -or $release.Components.Client.Version -ne '13.10.547'){throw 'Wrong extracted client'}
$manifest=Get-Content "$installation/payload-manifest.json" -Raw|ConvertFrom-Json -AsHashtable
$clientHash=(Get-FileHash "$installation/Client/SchoolManagement.Mobile.dll").Hash.ToLowerInvariant()
if ($manifest['Client/SchoolManagement.Mobile.dll'] -cne $clientHash){throw 'Wrong desktop assembly'}
$runtime="$installation/Tools/SchoolSetup/Runtime.ps1"
$lan=Get-NetIPAddress -AddressFamily IPv4|Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.AddressState -eq 'Preferred' }|Select-Object -First 1 -ExpandProperty IPAddress
if (!$lan){throw 'Runner has no test interface'}
& powershell -NoProfile -ExecutionPolicy Bypass -File $runtime -Action InstallFiles
& powershell -NoProfile -ExecutionPolicy Bypass -File $runtime -Action PreparePending481 -SchoolId SCH-FRTEST725 -LanIPv4 $lan | Out-Null
dotnet build .github/windows725/Inspect/Inspect.csproj -c Release
& powershell -NoProfile -ExecutionPolicy Bypass -File .github/school739/desktop-smoke.ps1 -Installation $installation -Reports $reports -ClientHash $clientHash
