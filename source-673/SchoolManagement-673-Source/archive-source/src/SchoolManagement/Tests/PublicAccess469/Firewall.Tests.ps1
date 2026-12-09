param([string]$ResultName='FIREWALL469.json')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$area=Join-Path $root 'artifacts\PublicAccess469'
$fixture=Join-Path $area ('Firewall-'+[Guid]::NewGuid().ToString('N'))
$tools=Join-Path $fixture 'Tools\SourceDelivery435'
$school='SCH-QAPUBLIC';$home469=Join-Path $fixture ('artifacts\LocalHost435\'+$school)
$bridge=Join-Path $fixture 'DistributionTools\school-bridge-windows-x64.exe'
New-Item -ItemType Directory -Path $tools,(Join-Path $home469 'bridge'),(Split-Path $bridge -Parent) -Force|Out-Null
foreach($n in @('Allow-LocalSchoolPhones435.ps1','ProjectPaths435.ps1','LocalHostRuntime435.ps1')){Copy-Item -LiteralPath (Join-Path $root ('Tools\SourceDelivery435\'+$n)) -Destination (Join-Path $tools $n)}
[IO.File]::WriteAllText($bridge,'Synthetic firewall program path; never executed.')
@{schoolId=$school;mode='local-relay';localEndpoint='https://192.168.50.1:7443/api/sync'}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $home469 'bridge\school-connection.public.json') -Encoding UTF8
@{schoolId=$school;bridgeExe=$bridge}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $home469 'host.json') -Encoding UTF8
$target=Join-Path $tools 'Allow-LocalSchoolPhones435.ps1'
$global:F469Rules=@{};$global:F469Ports=@{};$global:F469Scopes=@{};$global:F469Apps=@{};$global:F469Creates=0
function global:Get-NetFirewallRule { [CmdletBinding()]param([string]$Name) if($global:F469Rules.ContainsKey($Name)){$global:F469Rules[$Name]} }
function global:Get-NetFirewallPortFilter { [CmdletBinding()]param([Parameter(ValueFromPipeline=$true)]$InputObject) process {$global:F469Ports[$InputObject.Name]} }
function global:Get-NetFirewallAddressFilter { [CmdletBinding()]param([Parameter(ValueFromPipeline=$true)]$InputObject) process {$global:F469Scopes[$InputObject.Name]} }
function global:Get-NetFirewallApplicationFilter { [CmdletBinding()]param([Parameter(ValueFromPipeline=$true)]$InputObject) process {$global:F469Apps[$InputObject.Name]} }
function global:New-Object {param([string]$TypeName,[object[]]$ArgumentList) if($TypeName-ne'Security.Principal.WindowsPrincipal'){throw 'Unexpected type'};$p=[pscustomobject]@{};$p|Add-Member ScriptMethod IsInRole {param($role) return $true};return $p}
function global:New-NetFirewallRule {
 [CmdletBinding()]param([string]$Name,[string]$DisplayName,[string]$Direction,[string]$Action,[string]$Protocol,[string]$LocalPort,[string]$RemotePort='Any',[string]$LocalAddress,[string]$RemoteAddress,[string]$Program,[string]$Profile)
 $global:F469Creates++;$r=[pscustomobject]@{Name=$Name;Enabled='True';Direction=$Direction;Action=$Action;Profile=$Profile};$global:F469Rules[$Name]=$r
 $global:F469Ports[$Name]=[pscustomobject]@{Protocol=$Protocol;LocalPort=$LocalPort;RemotePort=$RemotePort};$global:F469Scopes[$Name]=[pscustomobject]@{LocalAddress=@($LocalAddress);RemoteAddress=@($RemoteAddress)};$global:F469Apps[$Name]=[pscustomobject]@{Program=$Program};return $r
}
$results=[Collections.Generic.List[object]]::new();$failures=0
function Case469([string]$Name,[scriptblock]$Run){try{&$Run;$results.Add(@{name=$Name;ok=$true});Write-Host ('PASS '+$Name)}catch{$script:failures++;$results.Add(@{name=$Name;ok=$false;error=$_.Exception.Message});Write-Host ('FAIL '+$Name+': '+$_.Exception.Message)}}
function Assert469([bool]$Value,[string]$Message){if(!$Value){throw $Message}}
function Seed469 {
 $global:F469Rules.Clear();$global:F469Ports.Clear();$global:F469Scopes.Clear();$global:F469Apps.Clear();$global:F469Creates=0
 foreach($x in @(
  @(('SchoolHybrid442-LocalSubnets-'+$school+'-TCP-7443'),'TCP','7443',$bridge,'LocalSubnet'),
  @(('SchoolHybrid442-LocalSubnets-'+$school+'-UDP-47435'),'UDP','47435',$bridge,'LocalSubnet'),
  @(('SchoolBootstrap459-LocalSubnets-'+$school),'UDP','47459',(Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'),'LocalSubnet'),
  @(('SchoolBootstrap459-VPN-'+$school),'UDP','47459',(Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'),'100.64.0.0/10'),
  @(('SchoolHybrid459-VPN-'+$school+'-TCP-7443'),'TCP','7443',$bridge,'100.64.0.0/10')
 )){$null=New-NetFirewallRule -Name $x[0] -DisplayName synthetic -Direction Inbound -Action Allow -Protocol $x[1] -LocalPort $x[2] -LocalAddress Any -RemoteAddress $x[4] -Program $x[3] -Profile Any};$global:F469Creates=0
}
try {
 Case469 'fresh LAN/VPN rules are created and validated without using LAN mask limits' {&$target -SchoolId $school -FollowLocalSubnets -IncludeVpn;Assert469 ($global:F469Rules.Count-eq5) 'All five exact rules must complete'}
 Case469 'existing CIDR VPN scope is ready and idempotent' {Seed469;$r=&$target -SchoolId $school -FollowLocalSubnets -IncludeVpn -CheckOnly|ConvertFrom-Json;Assert469 ($r.ready-and$global:F469Creates-eq0) 'Existing VPN CIDR must validate without writes'}
 Case469 'Windows dotted VPN mask is ready' {Seed469;$global:F469Scopes['SchoolBootstrap459-VPN-'+$school].RemoteAddress=@('100.64.0.0/255.192.0.0');$r=&$target -SchoolId $school -FollowLocalSubnets -IncludeVpn -CheckOnly|ConvertFrom-Json;Assert469 $r.ready 'Equivalent dotted mask must validate'}
 foreach($scope in @('Any','100.0.0.0/8','100.64.0.0/11','0.0.0.0/0','192.168.0.0/16')){
  $bad469=$scope;Case469 ('refuse widened or different VPN scope '+$scope) {Seed469;$global:F469Scopes['SchoolBootstrap459-VPN-'+$school].RemoteAddress=@($bad469);$refused=$false;try{&$target -SchoolId $school -FollowLocalSubnets -IncludeVpn -CheckOnly|Out-Null}catch{$refused=$true};Assert469 ($refused-and$global:F469Creates-eq0) 'Must fail closed without widening any rule'}
 }
 Case469 'multiple remote scopes are refused' {Seed469;$global:F469Scopes['SchoolBootstrap459-VPN-'+$school].RemoteAddress=@('100.64.0.0/10','Any');$refused=$false;try{&$target -SchoolId $school -FollowLocalSubnets -IncludeVpn -CheckOnly|Out-Null}catch{$refused=$true};Assert469 $refused 'Ambiguous VPN scope must be refused'}
 Case469 'LAN-only mode remains ready and does not inspect VPN scope' {Seed469;$r=&$target -SchoolId $school -FollowLocalSubnets -CheckOnly|ConvertFrom-Json;Assert469 ($r.ready-and$r.rules.Count-eq3-and$global:F469Creates-eq0) 'Unchanged LAN-only mode'}
 Case469 'LAN helper still refuses overlay and excessively broad prefixes' {. (Join-Path $tools 'LocalHostRuntime435.ps1');$n=0;foreach($a in @(@('100.64.0.1',10),@('10.1.1.1',8))){try{Get-SchoolLanSubnet435 -Address $a[0] -PrefixLength $a[1]|Out-Null}catch{$n++}};Assert469 ($n-eq2) 'Do not relax the LAN security policy to fix VPN'}
 $report=@{ok=($failures-eq0);checks=$results.Count;failed=$failures;tests=@($results);firewallBoundarySimulated=$true;actualFirewallTouched=$false}
 $out=Join-Path $area $ResultName;if(Test-Path -LiteralPath $out){throw 'Preserve previous result'};[IO.File]::WriteAllText($out,($report|ConvertTo-Json -Depth 8),[Text.UTF8Encoding]::new($false));if($failures){exit 1}
}finally{foreach($n in @('Get-NetFirewallRule','Get-NetFirewallPortFilter','Get-NetFirewallAddressFilter','Get-NetFirewallApplicationFilter','New-Object','New-NetFirewallRule')){Remove-Item -LiteralPath ('Function:\global:'+$n) -ErrorAction SilentlyContinue}}
