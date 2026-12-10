[CmdletBinding(SupportsShouldProcess=$true,ConfirmImpact='Medium')]
param(
 [Parameter(Mandatory=$true)][string]$LocalAddress,
 [Parameter(Mandatory=$true)][string]$ClientSubnet,
 [ValidateSet('Discovery','PrivateTls')][string]$Mode='Discovery',
 [ValidateRange(1024,65535)][int]$TlsPort=7443
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$bridge=Join-Path $root 'artifacts\Network437\Binaries\school-bridge-windows-x64.exe'
if(!(Test-Path -LiteralPath $bridge)){throw 'Updated bridge binary is missing.'}
$ip=$null
if(![Net.IPAddress]::TryParse($LocalAddress,[ref]$ip) -or $ip.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork){throw 'An explicit local IPv4 is required.'}
$b=$ip.GetAddressBytes();$private=($b[0] -eq 10 -or ($b[0] -eq 172 -and $b[1] -ge 16 -and $b[1] -le 31) -or ($b[0] -eq 192 -and $b[1] -eq 168));$overlay=($b[0] -eq 100 -and $b[1] -ge 64 -and $b[1] -le 127)
if(!$private -and !($Mode -eq 'PrivateTls' -and $overlay)){throw 'Public and loopback listeners are not allowed.'}
if(!(Get-NetIPAddress -AddressFamily IPv4 -IPAddress $ip.ToString() -ErrorAction SilentlyContinue | Where-Object AddressState -eq Preferred)){throw 'The local address is not active.'}
if($ClientSubnet -notmatch '^([0-9.]+)/([0-9]{1,2})$'){throw 'An explicit client IPv4 CIDR is required; no Any/Internet rule is allowed.'}
$network=$null;$prefix=[int]$Matches[2]
if(![Net.IPAddress]::TryParse($Matches[1],[ref]$network) -or $network.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork -or $prefix -lt 10 -or $prefix -gt 32){throw 'The client CIDR is invalid or too broad.'}
$n=$network.GetAddressBytes()
$allowed=($n[0] -eq 10 -or ($n[0] -eq 172 -and $n[1] -ge 16 -and $n[1] -le 31 -and $prefix -ge 12) -or ($n[0] -eq 192 -and $n[1] -eq 168 -and $prefix -ge 16) -or ($Mode -eq 'PrivateTls' -and $n[0] -eq 100 -and $n[1] -ge 64 -and $n[1] -le 127))
if(!$allowed){throw 'Only private/VPN client ranges are accepted.'}
$port=if($Mode -eq 'Discovery'){47435}else{$TlsPort};$protocol=if($Mode -eq 'Discovery'){'UDP'}else{'TCP'}
$name='School437-'+$Mode+'-'+$ip.ToString().Replace('.','-')+'-'+$port
if(Get-NetFirewallRule -Name $name -ErrorAction SilentlyContinue){throw 'An existing rule has this name; review it rather than silently widening it.'}
if($PSCmdlet.ShouldProcess("$bridge | $LocalAddress`:$port/$protocol | clients $ClientSubnet",'Add a scoped school firewall rule')){
 New-NetFirewallRule -Name $name -DisplayName $name -Direction Inbound -Action Allow -Program $bridge -LocalAddress $LocalAddress -RemoteAddress $ClientSubnet -Protocol $protocol -LocalPort $port -Profile Any | Out-Null
}
