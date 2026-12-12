[CmdletBinding(SupportsShouldProcess=$true)]
param([switch]$Elevated,[string]$SchoolId='',[switch]$FollowLocalSubnets,[switch]$IncludeVpn,[switch]$CheckOnly,[switch]$RepairMovedBridge766)
$ErrorActionPreference='Stop'
if($IncludeVpn -and !$FollowLocalSubnets){throw 'IncludeVpn requires FollowLocalSubnets; existing firewall rules were not changed.'}
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
. (Join-Path $PSScriptRoot 'LocalHostRuntime435.ps1')
$profilePath=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'school-connection.public.json'
$bridge=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path "DistributionTools\school-bridge-windows-$(Get-SchoolPackageArchitecture435 $root).exe"
$selectedFile=Join-Path $root 'artifacts\LocalHost435\selected-school.json'
if(!$SchoolId -and (Test-Path -LiteralPath $selectedFile)){$SchoolId=(Get-Content -LiteralPath $selectedFile -Raw -Encoding UTF8|ConvertFrom-Json).schoolId}
if($SchoolId){
 $SchoolId=$SchoolId.Trim().ToUpperInvariant()
 if($SchoolId -notmatch '^SCH-[A-Z2-9]{6,24}$'){throw 'Invalid school code.'}
 $hostRoot=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ('artifacts\LocalHost435\'+$SchoolId) -Area 'artifacts\LocalHost435'
 $profilePath=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $hostRoot 'bridge\school-connection.public.json')
 $hostConfig=Get-Content -LiteralPath (Join-Path $hostRoot 'host.json') -Raw -Encoding UTF8|ConvertFrom-Json
 if($hostConfig.schoolId -ne $SchoolId){throw 'Host school identity mismatch.'}
 $bridge=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $hostConfig.bridgeExe
}
$p=Get-Content -LiteralPath $profilePath -Raw -Encoding UTF8 | ConvertFrom-Json
if($p.schoolId -notmatch '^SCH-[A-Z2-9]{6,24}$' -or $p.mode -ne 'local-relay'){throw 'Use a generated public school connection file.'}
if($SchoolId -and $p.schoolId -ne $SchoolId){throw 'Public connection school mismatch.'}
$uri=[Uri]$p.localEndpoint
if($uri.Scheme -ne 'https' -or $uri.AbsolutePath -ne '/api/sync' -or $uri.Port -lt 1024 -or $uri.Port -gt 65535 -or $uri.Query -or $uri.UserInfo -or $uri.Fragment){throw 'Unexpected local connection endpoint.'}
$ip=$null;if(![Net.IPAddress]::TryParse($uri.Host,[ref]$ip) -or $ip.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork){throw 'A paired IPv4 is required.'}
if($FollowLocalSubnets){
 $discoveryProgram=Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
 $bytes=$ip.GetAddressBytes()
 if(!($bytes[0] -eq 10 -or ($bytes[0] -eq 172 -and $bytes[1] -ge 16 -and $bytes[1] -le 31) -or ($bytes[0] -eq 192 -and $bytes[1] -eq 168))){throw 'A private logical school IPv4 is required.'}
 if(!(Test-Path -LiteralPath $bridge -PathType Leaf)){throw 'Gateway executable is missing.'}
 $requirements=@(
  [pscustomobject]@{name=('SchoolHybrid442-LocalSubnets-'+$p.schoolId+'-TCP-'+$uri.Port);protocol='TCP';port=$uri.Port;program=$bridge;remote='LocalSubnet';exists=$false},
  [pscustomobject]@{name=('SchoolHybrid442-LocalSubnets-'+$p.schoolId+'-UDP-47435');protocol='UDP';port=47435;program=$bridge;remote='LocalSubnet';exists=$false},
  [pscustomobject]@{name=('SchoolBootstrap459-LocalSubnets-'+$p.schoolId);protocol='UDP';port=47459;program=$discoveryProgram;remote='LocalSubnet';exists=$false}
 )
 if($IncludeVpn){$requirements+=@(
  [pscustomobject]@{name=('SchoolBootstrap459-VPN-'+$p.schoolId);protocol='UDP';port=47459;program=$discoveryProgram;remote='100.64.0.0/10';exists=$false},
  [pscustomobject]@{name=('SchoolHybrid459-VPN-'+$p.schoolId+'-TCP-'+$uri.Port);protocol='TCP';port=$uri.Port;program=$bridge;remote='100.64.0.0/10';exists=$false}
 )}
 function Get-FirewallPath766([string]$value){
  if($value -match '^"([^"]+)"$'){$value=$Matches[1]}
  if($value -match '^%(SystemRoot|windir|SystemDrive|ProgramFiles)%\\'){
   $value=[Environment]::ExpandEnvironmentVariables($value)
  }
  if($value -notmatch '^[a-z]:\\' -or $value -match '[*?"%]|(^|\\)\.\.?(\\|$)'){return ''}
  return [IO.Path]::GetFullPath($value)
 }
 function Test-FollowRule442($requirement){
  $rules=@(Get-NetFirewallRule -Name $requirement.name -ErrorAction SilentlyContinue)
  if(!$rules.Count){return $false}
  if($rules.Count -ne 1){throw 'Ambiguous school firewall rules were not changed.'}
  $rule=$rules[0];$ports=@($rule|Get-NetFirewallPortFilter);$scope=@($rule|Get-NetFirewallAddressFilter);$app=@($rule|Get-NetFirewallApplicationFilter)
  $protocols=if($requirement.protocol -eq 'TCP'){@('TCP','6')}else{@('UDP','17')}
  $difference=if($ports.Count -ne 1 -or $scope.Count -ne 1 -or $app.Count -ne 1){'filters'}
   elseif([string]$rule.Enabled -ne 'True' -or [string]$rule.Direction -ne 'Inbound' -or [string]$rule.Action -ne 'Allow'){'state'}
   elseif([string]$rule.Profile -ne 'Any' -and ((@(([string]$rule.Profile) -split ',\s*') | Sort-Object) -join ',') -ne 'Domain,Private,Public'){'profile'}
   elseif([string]$ports[0].Protocol -notin $protocols -or @($ports[0].LocalPort).Count -ne 1 -or [string]$ports[0].LocalPort -ne [string]$requirement.port -or @($ports[0].RemotePort).Count -ne 1 -or [string]$ports[0].RemotePort -ne 'Any'){'ports'}
   elseif(@($scope[0].LocalAddress).Count -ne 1 -or [string]$scope[0].LocalAddress -ne 'Any' -or @($scope[0].RemoteAddress).Count -ne 1){'addresses'}
   elseif($requirement.remote -eq 'LocalSubnet' -and [string]$scope[0].RemoteAddress -ne 'LocalSubnet'){'scope'}
   elseif($requirement.remote -ne 'LocalSubnet' -and [string]$scope[0].RemoteAddress -notin @('100.64.0.0/10','100.64.0.0/255.192.0.0')){'scope'}
  if($difference){throw ('Firewall conflict ['+$difference+'] '+$requirement.name+'. No existing rule was changed or widened.')}
  $old766=Get-FirewallPath766 $app[0].Program
  $new766=Get-FirewallPath766 $requirement.program
  if(!$old766 -or !$new766 -or $old766 -ne $new766){
   # Only a confirmed drive move, same packaged executable and suffix.
   # Never replace a live application, a missing volume or a policy rule.
   if($old766 -and $new766 -and $old766.Substring(2) -eq $new766.Substring(2) -and
      $new766 -match '\\DistributionTools\\school-bridge-windows-(x64|x86|amd64|386)\.exe$' -and
      $rule.PolicyStoreSourceType -eq 'Local' -and
      (Test-Path -LiteralPath $old766.Substring(0,3) -PathType Container) -and
      !(Test-Path -LiteralPath $old766) -and (Test-Path -LiteralPath $new766 -PathType Leaf)){
    if(!$RepairMovedBridge766 -or $CheckOnly){throw ('MOVED_BRIDGE_766 '+$requirement.name)}
    $requirement | Add-Member -NotePropertyName movedFrom766 -NotePropertyValue $old766 -Force
   }else{throw ('Firewall conflict [program] '+$requirement.name+'. No existing rule was changed or widened.')}
  }
  return $true
 }
 # Validate every existing rule before requesting elevation or creating any rule.
 foreach($item in $requirements){$item.exists=Test-FollowRule442 $item}
 if($CheckOnly){[pscustomobject]@{schoolId=$p.schoolId;mode='FollowLocalSubnets';program=$bridge;localAddress='Any';remoteAddress='LocalSubnet';profile='Any';ready=(@($requirements|Where-Object {!$_.exists}).Count -eq 0);rules=$requirements}|ConvertTo-Json -Depth 4;return}
 foreach($item in $requirements){
  if(!$item.PSObject.Properties['movedFrom766']){continue}
  if($PSCmdlet.ShouldProcess($item.name,'Repair verified missing gateway on former drive')){
   $live766=@(Get-NetFirewallRule -Name $item.name -ErrorAction Stop | Get-NetFirewallApplicationFilter)
   if($live766.Count -ne 1 -or (Get-FirewallPath766 $live766[0].Program) -ne $item.movedFrom766 -or
      (Test-Path -LiteralPath $item.movedFrom766)){throw 'Firewall rule changed. Repeat checks.'}
   $live766[0] | Set-NetFirewallApplicationFilter -Program $item.program -ErrorAction Stop | Out-Null
   $item.PSObject.Properties.Remove('movedFrom766')
   if(!(Test-FollowRule442 $item) -or $item.PSObject.Properties['movedFrom766']){throw 'Gateway path repair did not verify.'}
  }
 }
 $missing=@($requirements|Where-Object {!$_.exists})
 if(!$missing.Count){Write-Host 'The exact school HTTPS and LAN discovery rules already follow local subnets.';return}
 if($WhatIfPreference){foreach($item in $missing){$null=$PSCmdlet.ShouldProcess(($bridge+' | '+$item.port+'/'+$item.protocol+' | clients LocalSubnet'),'Allow school bridge on directly connected subnets')};return}
 $principal=New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
 if(!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){
  if($Elevated){throw 'Administrator consent was not granted.'}
  $self=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'Tools\SourceDelivery435\Allow-LocalSchoolPhones435.ps1'
  $arguments='-NoProfile -ExecutionPolicy Bypass -File "'+$self+'" -Elevated -FollowLocalSubnets'
  if($SchoolId){$arguments+=' -SchoolId '+$SchoolId}
  if($IncludeVpn){$arguments+=' -IncludeVpn'}
  $child=Start-Process powershell.exe -Verb RunAs -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
  if($child.ExitCode -ne 0){throw 'School network access was not enabled. Read the administrator window or retry with consent.'};return
 }
 foreach($item in $missing){
  if($PSCmdlet.ShouldProcess(($bridge+' | '+$item.port+'/'+$item.protocol+' | clients LocalSubnet'),'Allow school bridge on directly connected subnets')){
   New-NetFirewallRule -Name $item.name -DisplayName ('School '+$p.schoolId+' '+$item.remote+' '+$item.protocol+' '+$item.port) -Direction Inbound -Action Allow -Program $item.program -LocalAddress Any -RemoteAddress $item.remote -Protocol $item.protocol -LocalPort $item.port -RemotePort Any -Profile Any | Out-Null
   if(!(Test-FollowRule442 $item)){throw ('The new school firewall rule could not be verified: '+$item.name)}
  }
 }
 Write-Host 'School HTTPS and LAN discovery follow directly connected subnets. PostgreSQL and backend ports remain private.'
 return
}
$addresses=@(Get-NetIPAddress -AddressFamily IPv4 | Where-Object {$_.IPAddress -eq $uri.Host -and $_.AddressState -eq 'Preferred'})
if($addresses.Count -ne 1){throw 'Connect this computer to the school network. Its active IPv4 must match the connection file.'}
$subnet=Get-SchoolLanSubnet435 -Address $uri.Host -PrefixLength $addresses[0].PrefixLength
$rule=Get-NetFirewallRule -Name ('SchoolHybrid435-'+$uri.Port) -ErrorAction SilentlyContinue
if($rule){
 $ports=$rule|Get-NetFirewallPortFilter;$addressesFilter=$rule|Get-NetFirewallAddressFilter;$app=$rule|Get-NetFirewallApplicationFilter
 $sameSubnet=Test-SchoolFirewallSubnet435 -Actual @($addressesFilter.RemoteAddress) -Address $uri.Host -PrefixLength $addresses[0].PrefixLength
 if($rule.Enabled -eq 'True' -and $rule.Direction -eq 'Inbound' -and $rule.Action -eq 'Allow' -and $ports.Protocol -eq 'TCP' -and [string]$ports.LocalPort -eq [string]$uri.Port -and [string]$addressesFilter.LocalAddress -eq $uri.Host -and $sameSubnet -and $app.Program -eq $bridge){if($CheckOnly){[pscustomobject]@{schoolId=$p.schoolId;mode='ExactSchoolSubnet';ready=$true;localAddress=$uri.Host;remoteAddress=$subnet;port=$uri.Port;program=$bridge}|ConvertTo-Json;return};Write-Host 'The exact school HTTPS firewall rule already exists.';return}
 throw 'An existing firewall rule uses this port with different restrictions. It was not changed or widened.'
}
if($CheckOnly){[pscustomobject]@{schoolId=$p.schoolId;mode='ExactSchoolSubnet';ready=$false;localAddress=$uri.Host;remoteAddress=$subnet;port=$uri.Port;program=$bridge}|ConvertTo-Json;return}
$principal=New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if(!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) -and !$WhatIfPreference){
 if($Elevated){throw 'Administrator consent was not granted.'}
 $self=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'Tools\SourceDelivery435\Allow-LocalSchoolPhones435.ps1'
 $arguments='-NoProfile -ExecutionPolicy Bypass -File "'+$self+'" -Elevated'
 if($SchoolId){$arguments+=' -SchoolId '+$SchoolId}
 $child=Start-Process powershell.exe -Verb RunAs -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
 if($child.ExitCode -ne 0){throw 'Phone access was not enabled. Read the administrator window or retry with consent.'};return
}
& (Join-Path $root 'Deployment\Hybrid435\Add-LanFirewall435.ps1') -BridgeExe $bridge -LocalAddress $uri.Host -ClientSubnet $subnet -Port $uri.Port -WhatIf:$WhatIfPreference
Write-Host 'Only school HTTPS access was requested. PostgreSQL and backend ports remain private.'
