$ErrorActionPreference='Stop'
$project=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$area=Join-Path $project ('artifacts\SchoolSetup\Release1\ShortcutTest-'+[Guid]::NewGuid().ToString('N'))
$root=Join-Path $area 'Installed'
$desktop=Join-Path $area 'Desktop';$menu=Join-Path $area 'StartMenu'
New-Item -ItemType Directory -Force $desktop,(Join-Path $root 'Client')|Out-Null
$ast=[Management.Automation.Language.Parser]::ParseFile((Join-Path $project 'Tools\SchoolSetup\Runtime.ps1'),[ref]$null,[ref]$null)
$function=$ast.EndBlock.Statements|Where-Object {$_ -is [Management.Automation.Language.FunctionDefinitionAst] -and $_.Name -eq 'InstallShortcuts'}
if(!$function){throw 'Missing production shortcut function'}
. ([scriptblock]::Create($function.Extent.Text))
InstallShortcuts $menu $desktop
$links=@(Get-ChildItem -LiteralPath $desktop -Filter '*.lnk')
if($links.Count -ne 1){throw 'Expected exactly one desktop shortcut'}
$shell=New-Object -ComObject WScript.Shell
$link=$shell.CreateShortcut($links[0].FullName)
if($link.TargetPath -ne (Join-Path $root 'SchoolSetup.exe') -or $link.Arguments -ne '--launch-client' -or $link.WorkingDirectory -ne (Join-Path $root 'Client')){throw 'Wrong shortcut launch target or working directory'}
Write-Output 'PASS desktop shortcut targets guarded school launcher'
if(@(Get-ChildItem $menu -Filter '*.lnk').Count -ne 2){throw 'Start menu shortcuts missing'}
Write-Output 'PASS start menu contains school and setup shortcuts'
InstallShortcuts $menu $desktop
if(@(Get-ChildItem $desktop -Filter '*.lnk').Count -ne 1){throw 'Duplicate desktop shortcuts created'}
Write-Output 'PASS repeated install reuses the same desktop shortcut'
