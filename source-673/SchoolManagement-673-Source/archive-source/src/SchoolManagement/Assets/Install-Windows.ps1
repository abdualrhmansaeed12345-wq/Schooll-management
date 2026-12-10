param([string]$Destination='',[switch]$NonInteractive,[switch]$NoLaunch,[switch]$NoShortcut,[string]$ProgramBackupRoot='')
$ErrorActionPreference='Stop';Set-StrictMode -Version Latest
function Get-SchoolFileHash([string]$Path) {
    $stream=[IO.File]::OpenRead($Path);$algorithm=[Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($algorithm.ComputeHash($stream)).Replace('-','') }
    finally { $algorithm.Dispose();$stream.Dispose() }
}
function Get-SchoolFreeBytes380([string]$Path) {
    $drive=New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($Path))
    if (-not $drive.IsReady) { throw 'Cannot verify available disk space.' }
    return [long]$drive.AvailableFreeSpace
}
function Assert-SchoolDiskSpace380([string]$Path,[long]$RequiredBytes) {
    $free=Get-SchoolFreeBytes380 $Path
    if ($free -lt $RequiredBytes) { throw "Not enough free disk space in $Path. Required: $RequiredBytes bytes; available: $free bytes. No program or SchoolData files were changed." }
}
if (-not [Environment]::Is64BitOperatingSystem) { throw '64-bit Windows is required.' }
$source=[IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$manifestPath=Join-Path $source 'WINDOWS-RELEASE-FILES.json'
if (-not (Test-Path -LiteralPath $manifestPath)) { throw 'Release manifest missing. Extract the complete verified Windows ZIP.' }
$manifest=Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
if ($manifest.package -ne 'com.alhumairi.schoolmanagement' -or $manifest.files.Count -lt 1) { throw 'Unexpected release package.' }
if (-not $Destination) {
    if ($NonInteractive) { throw 'Specify an explicit Destination for non-interactive use.' }
    Add-Type -AssemblyName System.Windows.Forms
    $choose=New-Object System.Windows.Forms.FolderBrowserDialog
    $choose.Description='Select the existing school program folder to update, or a NEW EMPTY folder to install. SchoolData will be preserved.'
    $choose.SelectedPath=Join-Path $env:LOCALAPPDATA 'Programs\IntegratedSchoolManagement'
    if ($choose.ShowDialog() -ne 'OK') { exit 0 };$Destination=$choose.SelectedPath
}
$target=[IO.Path]::GetFullPath($Destination).TrimEnd('\')
if ($target -eq $source -or $target.StartsWith($source+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Select an installation folder outside the extracted release.' }
if ($target -eq [IO.Path]::GetPathRoot($target).TrimEnd('\') -or $target.StartsWith([Environment]::GetFolderPath('Windows'),[StringComparison]::OrdinalIgnoreCase)) { throw 'Do not install into a drive root or Windows directory.' }
if ((Test-Path -LiteralPath $target) -and -not (Test-Path -LiteralPath (Join-Path $target 'SchoolManagement.Mobile.exe'))) {
    if (@(Get-ChildItem -LiteralPath $target -Force).Count -gt 0) { throw 'Destination is not an existing school installation or an empty folder.' }
}
Get-Process -Name 'SchoolManagement.Mobile' -ErrorAction SilentlyContinue | ForEach-Object {
    if (-not $_.Path -or $_.Path.StartsWith($target+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Close the school application in the destination before updating. No process will be stopped automatically.' }
}
$files=@();$seen=@{}
foreach($entry in $manifest.files) {
    $relative=[string]$entry.path
    if ([string]::IsNullOrWhiteSpace($relative) -or [IO.Path]::IsPathRooted($relative) -or $relative.Contains(':') -or $relative.Contains('..')) { throw 'Unsafe release manifest path.' }
    if ($relative -match '(?i)(^|[\\/])(SchoolData|webview|backups|\.private-signing)([\\/]|$)|\.(smedb|jks|keystore|pfx|dpapi)$|(^|[\\/])\.env') { throw 'Data or private configuration found in release manifest.' }
    if ($seen.ContainsKey($relative.ToLowerInvariant())) { throw 'Duplicate release manifest entry.' };$seen[$relative.ToLowerInvariant()]=$true
    $from=Join-Path $source $relative;$to=Join-Path $target $relative
    if (-not (Test-Path -LiteralPath $from -PathType Leaf)) { throw "Missing release file: $relative" }
    foreach($candidate in @($from,$to)) {
        $node=$candidate
        while ($node) {
            if ((Test-Path -LiteralPath $node) -and ((Get-Item -LiteralPath $node -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Linked directories/files are not supported for installation.' }
            $node=Split-Path -Parent $node
        }
    }
    if ((Get-SchoolFileHash $from) -ne $entry.sha256) { throw "File integrity check failed: $relative" }
    $files+= [pscustomobject]@{Relative=$relative;From=$from;To=$to;Existed=(Test-Path -LiteralPath $to)}
}
if (-not $seen.ContainsKey('schoolmanagement.mobile.exe')) { throw 'Main executable is not included in the verified file list.' }
if (-not $NonInteractive) {
    Add-Type -AssemblyName System.Windows.Forms
    $answer=[System.Windows.Forms.MessageBox]::Show("Install/update version $($manifest.version) in:`n$target`nExisting SchoolData will NOT be copied, reset or overwritten.",'School Management','YesNo','Question')
    if ($answer -ne 'Yes') { exit 0 }
}
if (-not $ProgramBackupRoot) { $ProgramBackupRoot=Join-Path $env:LOCALAPPDATA 'SchoolManagement-UpdateBackups' }
$backupRoot=[IO.Path]::GetFullPath($ProgramBackupRoot).TrimEnd('\')
if ($backupRoot -eq [IO.Path]::GetPathRoot($backupRoot).TrimEnd('\') -or $backupRoot.StartsWith([Environment]::GetFolderPath('Windows'),[StringComparison]::OrdinalIgnoreCase)) { throw 'Choose a dedicated program backup directory.' }
foreach($protectedRoot in @($source,$target)) {
    if ($backupRoot -eq $protectedRoot -or $backupRoot.StartsWith($protectedRoot+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Program backup directory must be outside the source and installation.' }
}
$node=$backupRoot
while ($node) {
    if ((Test-Path -LiteralPath $node) -and ((Get-Item -LiteralPath $node -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Linked backup directories are not supported.' }
    $node=Split-Path -Parent $node
}
$backupBytes=0L;$newBytes=0L;$largestReplacement=0L
foreach($file in $files) {
    $length=[long](Get-Item -LiteralPath $file.From).Length
    if($file.Existed) { $backupBytes+=[long](Get-Item -LiteralPath $file.To).Length;$largestReplacement=[Math]::Max($largestReplacement,$length) }
    else { $newBytes+=$length }
}
$targetRequired=$newBytes+$largestReplacement+32MB;$backupRequired=$backupBytes+32MB
if ([IO.Path]::GetPathRoot($backupRoot) -eq [IO.Path]::GetPathRoot($target)) { Assert-SchoolDiskSpace380 $target ($targetRequired+$backupRequired) }
else { Assert-SchoolDiskSpace380 $target $targetRequired;Assert-SchoolDiskSpace380 $backupRoot $backupRequired }
# Recheck after integrity/space checks; never stop a newly opened application.
Get-Process -Name 'SchoolManagement.Mobile' -ErrorAction SilentlyContinue | ForEach-Object {
    if (-not $_.Path -or $_.Path.StartsWith($target+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Close the school application in the destination before updating. No process will be stopped automatically.' }
}
$backup=Join-Path $backupRoot ((Get-Date -Format 'yyyyMMdd-HHmmss')+'-'+[Guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -ItemType Directory -Force -Path $backup,$target | Out-Null
foreach($file in $files) { if($file.Existed) { $saved=Join-Path $backup $file.Relative;New-Item -ItemType Directory -Force -Path (Split-Path -Parent $saved) | Out-Null;Copy-Item -LiteralPath $file.To -Destination $saved -Force } }
try {
    foreach($file in $files) {
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $file.To) | Out-Null
        Copy-Item -LiteralPath $file.From -Destination $file.To -Force
        if ((Get-SchoolFileHash $file.From) -ne (Get-SchoolFileHash $file.To)) { throw "Installed file differs: $($file.Relative)" }
    }
    Copy-Item -LiteralPath $manifestPath -Destination (Join-Path $target 'WINDOWS-RELEASE-FILES.json') -Force
} catch {
    $problem=$_.Exception.Message
    foreach($file in $files) {
        $saved=Join-Path $backup $file.Relative
        if($file.Existed -and (Test-Path -LiteralPath $saved)) { Copy-Item -LiteralPath $saved -Destination $file.To -Force }
    }
    throw "Install failed; previous program files were restored. SchoolData was not changed. $problem"
}
if (-not $NoShortcut) {
    $shell=New-Object -ComObject WScript.Shell
    foreach($folder in @([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs'))) {
        $link=$shell.CreateShortcut((Join-Path $folder 'School Management.lnk'))
        $link.TargetPath=Join-Path $target 'SchoolManagement.Mobile.exe';$link.WorkingDirectory=$target
        $link.IconLocation=$link.TargetPath;$link.Save()
    }
}
[pscustomobject]@{InstalledTo=$target;Version=$manifest.version;ProgramBackup=$backup;SchoolDataOverwritten=$false;FilesVerified=$files.Count} | ConvertTo-Json -Compress
if (-not $NoLaunch) { Start-Process -FilePath (Join-Path $target 'Start-School.cmd') -WorkingDirectory $target }
