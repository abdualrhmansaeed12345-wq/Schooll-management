[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$verified=@()
foreach($name in @('build.ps1','desktop-smoke.ps1','test-request-stdin.ps1')){
 $path=Join-Path $PSScriptRoot $name
 $tokens=$null;$errors=$null
 [void][Management.Automation.Language.Parser]::ParseFile($path,[ref]$tokens,[ref]$errors)
 if($errors.Count){throw ($name+': '+(($errors | ForEach-Object {$_.Message}) -join '; '))}
 $verified+=$name
}
# Windows PowerShell5 interprets unmarked UTF8 as the active legacy code page.
# The actual desktop harness includes Arabic UI text, so keep its existing BOM.
$desktop=[IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'desktop-smoke.ps1'))
if($desktop.Length -lt 3 -or $desktop[0] -ne 239 -or $desktop[1] -ne 187 -or $desktop[2] -ne 191){
 throw 'The desktop harness must retain its UTF8 BOM for Windows PowerShell5.'
}
[ordered]@{parserVersion=$PSVersionTable.PSVersion.ToString();syntaxPassed=$true;verified=$verified;desktopUtf8BomPreserved=$true} | ConvertTo-Json -Compress
