[CmdletBinding()]
param([string]$ProjectRoot = '')
$ErrorActionPreference = 'Stop'
# Resolve the script path after parameter binding (Windows PowerShell 5.1).
if ([string]::IsNullOrWhiteSpace($ProjectRoot)) {
    $scriptDirectory = $PSScriptRoot
    if ([string]::IsNullOrWhiteSpace($scriptDirectory) -and $MyInvocation.MyCommand.Path) {
        $scriptDirectory = [IO.Path]::GetDirectoryName($MyInvocation.MyCommand.Path)
    }
    if ([string]::IsNullOrWhiteSpace($scriptDirectory)) { throw 'Run this saved .ps1 file with -File, or supply -ProjectRoot explicitly.' }
    $ProjectRoot = [IO.Path]::Combine($scriptDirectory, '..', '..')
}
$root = [IO.Path]::GetFullPath($ProjectRoot)
$file = Join-Path $root 'SOURCE_MANIFEST435.json'
if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw 'SOURCE_MANIFEST435.json is missing. Extract the complete source archive first.' }
$manifest = Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json
$count = 0
foreach ($entry in $manifest.files) {
    $relative = [string]$entry.path
    if ([IO.Path]::IsPathRooted($relative) -or (($relative -split '[\\/]') -contains '..')) { throw 'Unsafe path in source manifest.' }
    $target = [IO.Path]::GetFullPath((Join-Path $root $relative))
    if (!$target.StartsWith($root.TrimEnd([char[]]'\/') + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Manifest path escapes the source folder.' }
    if (!(Test-Path -LiteralPath $target -PathType Leaf)) { throw "Missing source file: $relative" }
    $stream = [IO.File]::OpenRead($target); $sha = [Security.Cryptography.SHA256]::Create()
    try { $actual = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','').ToLowerInvariant() }
    finally { $sha.Dispose(); $stream.Dispose() }
    if ($actual -ne $entry.sha256) { throw "Source changed or damaged: $relative. Keep your changes; do not overwrite blindly." }
    $count++
}
[pscustomobject]@{ SourceFilesVerified=$count; SourcePackageVersion='435-full-source'; NativeApplicationBuiltHere=$false; SchoolDataRead=$false }
