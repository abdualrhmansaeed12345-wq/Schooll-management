# Project-owned paths only. Loaded by build/setup scripts; no filesystem writes here.
function Get-SchoolPackageArchitecture435([string]$ProjectRoot) {
    $release = Join-Path $ProjectRoot 'school-release.json'
    if (!(Test-Path -LiteralPath $release -PathType Leaf)) { return 'x64' }
    $record = Get-Content -LiteralPath $release -Raw -Encoding UTF8 | ConvertFrom-Json
    if (!($record.PSObject.Properties['Architecture'])) { return 'x64' }
    if ($record.Architecture -notin @('x86', 'x64')) { throw 'Invalid Windows package architecture.' }
    return [string]$record.Architecture
}
function Resolve-SchoolProjectPath435 {
    [CmdletBinding()]
    param([Parameter(Mandatory=$true)][string]$ProjectRoot,
          [Parameter(Mandatory=$true)][string]$Path,
          [string]$Area = '')
    $root = [IO.Path]::GetFullPath($ProjectRoot).TrimEnd([char[]]'\/')
    if ([string]::IsNullOrWhiteSpace($Path)) { throw 'A nonempty project path is required.' }
    if ([Regex]::Replace($Path,'^[A-Za-z]:','').Contains(':')) { throw 'Alternate data stream paths are not allowed.' }
    $candidate = if ([IO.Path]::IsPathRooted($Path)) { [IO.Path]::GetFullPath($Path) } else { [IO.Path]::GetFullPath([IO.Path]::Combine($root,$Path)) }
    $candidate = $candidate.TrimEnd([char[]]'\/')
    $base = if ($Area) { [IO.Path]::GetFullPath([IO.Path]::Combine($root,$Area)).TrimEnd([char[]]'\/') } else { $root }
    $prefix = $root + [IO.Path]::DirectorySeparatorChar
    if (!$base.Equals($root,[StringComparison]::OrdinalIgnoreCase) -and !$base.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid allowed project area.' }
    if (!$candidate.StartsWith($base+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) { throw ('Path must remain inside '+$base+'. No files were created or changed.') }
    if ($candidate.Substring($root.Length).Contains(':')) { throw 'Alternate data stream paths are not allowed.' }
    # Reject junctions/symlinks at any existing ancestor, not only lexical .. escapes.
    $cursor = $root
    $segments = @('') + @($candidate.Substring($prefix.Length) -split '[\\/]')
    foreach ($segment in $segments) {
        if ($segment) { $cursor = [IO.Path]::Combine($cursor,$segment) }
        $item = Get-Item -LiteralPath $cursor -Force -ErrorAction SilentlyContinue
        if ($item -and (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0)) { throw ('Linked directories/files are not allowed in project-owned paths: '+$cursor) }
    }
    return $candidate
}
function Find-SchoolPreparedBuild435 {
    [CmdletBinding()]
    param([Parameter(Mandatory=$true)][string]$ProjectRoot,
          [ValidateSet('Windows','AndroidDebug','BackendWindows','BackendLinux','Bridge')][string]$Target)
    $root=[IO.Path]::GetFullPath($ProjectRoot).TrimEnd([char[]]'\/')
    $parent=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'artifacts\Build435'
    if (!(Test-Path -LiteralPath $parent -PathType Container)) { throw ('No in-folder '+$Target+' build exists. Run the corresponding Build-*.cmd first.') }
    $candidates=@()
    foreach($outer in (Get-ChildItem -LiteralPath $parent -Directory)){
        $safe=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $outer.FullName -Area 'artifacts\Build435'
        if(Test-Path -LiteralPath (Join-Path $safe 'BUILD_RESULT.json') -PathType Leaf){$candidates+=$outer}
        else{foreach($sub in @('BackendWindows','Windows','AndroidDebug')){
            $nested=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $safe $sub) -Area 'artifacts\Build435'
            if(Test-Path -LiteralPath (Join-Path $nested 'BUILD_RESULT.json') -PathType Leaf){$candidates+=Get-Item -LiteralPath $nested}
        }}
    }
    foreach($entry in ($candidates | Sort-Object LastWriteTimeUtc -Descending)) {
        $dir=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $entry.FullName -Area 'artifacts\Build435'
        $file=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $dir 'BUILD_RESULT.json') -Area 'artifacts\Build435'
        if (!(Test-Path -LiteralPath $file -PathType Leaf)) { continue }
        $result=Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json
        if($result.buildSucceeded -eq $true -and $result.target -eq $Target -and [IO.Path]::GetFullPath($result.source).TrimEnd([char[]]'\/') -eq $root -and [IO.Path]::GetFullPath($result.output).TrimEnd([char[]]'\/') -eq $dir){ return $dir }
    }
    throw ('No successful in-folder '+$Target+' build exists. Read the local build log; older folders outside this project were not inspected.')
}
