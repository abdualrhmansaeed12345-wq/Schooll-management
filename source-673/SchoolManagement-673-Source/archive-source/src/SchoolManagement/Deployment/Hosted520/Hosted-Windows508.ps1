#Requires -Version 5.1
#Requires -RunAsAdministrator
param([Parameter(ValueFromRemainingArguments=$true)][string[]]$Arguments)
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitOperatingSystem) { throw 'WINDOWS_X64_REQUIRED' }
& py -3 (Join-Path $PSScriptRoot 'hosted-windows508.py') @Arguments
if ($LASTEXITCODE -ne 0) { throw 'HOSTED_WINDOWS_COMMAND_FAILED: see the bounded error code above.' }
