[CmdletBinding(SupportsShouldProcess=$true)]
param([Parameter(Mandatory=$true)][string]$BridgeExe,[Parameter(Mandatory=$true)][string]$LocalAddress,[Parameter(Mandatory=$true)][string]$ClientSubnet,[int]$Port=7443)
$ErrorActionPreference='Stop'
if(!(Test-Path $BridgeExe)){throw 'Gateway executable is missing.'}
if($LocalAddress -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'){throw 'Private LAN IPv4 required.'}
if($ClientSubnet -notmatch '^\d+\.\d+\.\d+\.\d+/(2[0-9]|3[0-2])$'){throw 'Use the specific school subnet CIDR, not Any.'}
if($Port -lt 1024 -or $Port -gt 65535){throw 'Invalid port.'}
$name='SchoolHybrid435-'+$Port
if(Get-NetFirewallRule -Name $name -ErrorAction SilentlyContinue){throw 'Rule exists; review it instead of adding a duplicate.'}
if($PSCmdlet.ShouldProcess("$LocalAddress`:$Port from $ClientSubnet",'Allow only the named bridge executable')){
 New-NetFirewallRule -Name $name -DisplayName 'School local HTTPS bridge 435' -Direction Inbound -Action Allow -Protocol TCP -LocalPort $Port -LocalAddress $LocalAddress -RemoteAddress $ClientSubnet -Program ([IO.Path]::GetFullPath($BridgeExe)) -Profile Any | Out-Null
 Write-Host ('Rule created: '+$name+'. No database port was opened. Remove with Remove-NetFirewallRule -Name '+$name)
}
