param([string]$ProjectRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..')))
$ErrorActionPreference='Stop'
$fixture=Join-Path $ProjectRoot ('artifacts\Sync442\FirewallFixture-'+[Guid]::NewGuid().ToString('N'))
$tools=Join-Path $fixture 'Tools\SourceDelivery435'
$school='SCH-QAFIREAA';$hostPath=Join-Path $fixture ('artifacts\LocalHost435\'+$school)
$bridge=Join-Path $fixture 'DistributionTools\school-bridge-windows-x64.exe'
New-Item -ItemType Directory -Path $tools,(Join-Path $hostPath 'bridge'),(Split-Path $bridge -Parent) -Force|Out-Null
foreach($name in @('Allow-LocalSchoolPhones435.ps1','ProjectPaths435.ps1','LocalHostRuntime435.ps1')){Copy-Item -LiteralPath (Join-Path $ProjectRoot ('Tools\SourceDelivery435\'+$name)) -Destination (Join-Path $tools $name)}
[IO.File]::WriteAllText($bridge,'Synthetic placeholder only; never executed.')
@{schoolId=$school;mode='local-relay';localEndpoint='https://192.168.50.1:7463/api/sync'}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $hostPath 'bridge\school-connection.public.json') -Encoding UTF8
@{schoolId=$school;bridgeExe=$bridge}|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $hostPath 'host.json') -Encoding UTF8
$target=Join-Path $tools 'Allow-LocalSchoolPhones435.ps1'
$global:Firewall442Rules=@{};$global:Firewall442Ports=@{};$global:Firewall442Scopes=@{};$global:Firewall442Apps=@{}
$global:Firewall442Creates=@();$global:Firewall442Elevations=@();$global:Firewall442AddressReads=0;$global:Firewall442Admin=$true
function global:Get-NetFirewallRule { [CmdletBinding()]param([string]$Name) if($global:Firewall442Rules.ContainsKey($Name)){$global:Firewall442Rules[$Name]} }
function global:Get-NetFirewallPortFilter { [CmdletBinding()]param([Parameter(ValueFromPipeline=$true)]$InputObject) process {$global:Firewall442Ports[$InputObject.Name]} }
function global:Get-NetFirewallAddressFilter { [CmdletBinding()]param([Parameter(ValueFromPipeline=$true)]$InputObject) process {$global:Firewall442Scopes[$InputObject.Name]} }
function global:Get-NetFirewallApplicationFilter { [CmdletBinding()]param([Parameter(ValueFromPipeline=$true)]$InputObject) process {$global:Firewall442Apps[$InputObject.Name]} }
function global:Get-NetIPAddress { [CmdletBinding()]param([string]$AddressFamily) $global:Firewall442AddressReads++; [pscustomobject]@{IPAddress='192.168.50.1';AddressState='Preferred';PrefixLength=24} }
function global:New-Object {
 param([string]$TypeName,[object[]]$ArgumentList)
 if($TypeName -ne 'Security.Principal.WindowsPrincipal'){throw ('Unexpected New-Object: '+$TypeName)}
 $principal=[pscustomobject]@{};$principal|Add-Member -MemberType ScriptMethod -Name IsInRole -Value {param($role) return $global:Firewall442Admin};return $principal
}
function global:Start-Process {
 [CmdletBinding()]param([string]$FilePath,[string]$Verb,[string]$ArgumentList,[string]$WindowStyle,[switch]$Wait,[switch]$PassThru)
 $global:Firewall442Elevations+=@{file=$FilePath;verb=$Verb;arguments=$ArgumentList;windowStyle=$WindowStyle};return [pscustomobject]@{ExitCode=0}
}
function global:New-NetFirewallRule {
 [CmdletBinding()]param([string]$Name,[string]$DisplayName,[string]$Direction,[string]$Action,[string]$Protocol,[string]$LocalPort,[string]$RemotePort='Any',[string]$LocalAddress,[string]$RemoteAddress,[string]$Program,[string]$Profile)
 $global:Firewall442Creates+=@{}+$PSBoundParameters
 $rule=[pscustomobject]@{Name=$Name;Enabled='True';Direction=$Direction;Action=$Action;Profile=$Profile}
 $global:Firewall442Rules[$Name]=$rule;$global:Firewall442Ports[$Name]=[pscustomobject]@{Protocol=$Protocol;LocalPort=$LocalPort;RemotePort=$RemotePort}
 $global:Firewall442Scopes[$Name]=[pscustomobject]@{LocalAddress=@($LocalAddress);RemoteAddress=@($RemoteAddress)};$global:Firewall442Apps[$Name]=[pscustomobject]@{Program=$Program};return $rule
}
$checks=[Collections.Generic.List[string]]::new()
function Check442([bool]$Condition,[string]$Message){if(!$Condition){throw $Message};$checks.Add($Message)}
function Reset442 {$global:Firewall442Rules.Clear();$global:Firewall442Ports.Clear();$global:Firewall442Scopes.Clear();$global:Firewall442Apps.Clear();$global:Firewall442Creates=@();$global:Firewall442Elevations=@();$global:Firewall442AddressReads=0;$global:Firewall442Admin=$true}
function Refused442([scriptblock]$Action){try{&$Action;return $false}catch{return $true}}
try {
 $check=&$target -SchoolId $school -FollowLocalSubnets -CheckOnly|ConvertFrom-Json
 Check442 (!$check.ready -and $check.rules.Count -eq 2 -and $check.remoteAddress -eq 'LocalSubnet') 'CheckOnly describes both missing subnet rules without writing'
 Check442 ($global:Firewall442Creates.Count -eq 0 -and $global:Firewall442Elevations.Count -eq 0 -and $global:Firewall442AddressReads -eq 0) 'Follow mode does not need the obsolete logical IP to remain active and does not elevate for checking'
 &$target -SchoolId $school -FollowLocalSubnets -WhatIf
 Check442 ($global:Firewall442Creates.Count -eq 0 -and $global:Firewall442Elevations.Count -eq 0) 'WhatIf creates no rule and requests no administrator prompt'
 &$target -SchoolId $school -FollowLocalSubnets
 Check442 ($global:Firewall442Creates.Count -eq 2) 'Explicit follow mode creates exactly HTTPS and discovery rules'
 $tcp=@($global:Firewall442Creates|Where-Object Protocol -eq TCP);$udp=@($global:Firewall442Creates|Where-Object Protocol -eq UDP)
 Check442 ($tcp.Count -eq 1 -and $tcp[0].LocalPort -eq '7463' -and $udp.Count -eq 1 -and $udp[0].LocalPort -eq '47435') 'Only the selected school TCP port and UDP discovery port are requested'
 Check442 (@($global:Firewall442Creates|Where-Object {$_.RemoteAddress -ne 'LocalSubnet' -or $_.LocalAddress -ne 'Any' -or $_.Program -ne $bridge -or $_.Profile -ne 'Any' -or $_.Direction -ne 'Inbound' -or $_.Action -ne 'Allow'}).Count -eq 0) 'Every rule is inbound for the exact bridge executable and directly connected subnets'
 &$target -SchoolId $school -FollowLocalSubnets
 Check442 ($global:Firewall442Creates.Count -eq 2) 'Repeated follow setup is idempotent'
 $check=&$target -SchoolId $school -FollowLocalSubnets -CheckOnly|ConvertFrom-Json
 Check442 ($check.ready -and @($check.rules|Where-Object {!$_.exists}).Count -eq 0) 'CheckOnly verifies every existing rule restriction'
 $udpName='SchoolHybrid442-LocalSubnets-'+$school+'-UDP-47435'
 foreach($change in @('Remote','Local','Program','Port','Disabled','Direction','Action','Profile','RemotePort')){
  Reset442
  $null=New-NetFirewallRule -Name $udpName -DisplayName test -Direction Inbound -Action Allow -Protocol UDP -LocalPort 47435 -RemotePort Any -LocalAddress Any -RemoteAddress LocalSubnet -Program $bridge -Profile Any
  $global:Firewall442Creates=@()
  switch($change){
   Remote {$global:Firewall442Scopes[$udpName].RemoteAddress=@('Any')}
   Local {$global:Firewall442Scopes[$udpName].LocalAddress=@('192.168.50.1')}
   Program {$global:Firewall442Apps[$udpName].Program='C:\wrong.exe'}
   Port {$global:Firewall442Ports[$udpName].LocalPort='Any'}
   Disabled {$global:Firewall442Rules[$udpName].Enabled='False'}
   Direction {$global:Firewall442Rules[$udpName].Direction='Outbound'}
   Action {$global:Firewall442Rules[$udpName].Action='Block'}
   Profile {$global:Firewall442Rules[$udpName].Profile='Private'}
   RemotePort {$global:Firewall442Ports[$udpName].RemotePort='1234'}
  }
  Check442 (Refused442 {&$target -SchoolId $school -FollowLocalSubnets}) ('Conflicting '+$change+' rule is rejected before any rule is created')
  Check442 ($global:Firewall442Creates.Count -eq 0 -and $global:Firewall442Elevations.Count -eq 0) ('Conflicting '+$change+' preflight makes no mutation or elevation')
 }
 Reset442;$global:Firewall442Admin=$false
 &$target -SchoolId $school -FollowLocalSubnets
 Check442 ($global:Firewall442Elevations.Count -eq 1 -and $global:Firewall442Creates.Count -eq 0 -and $global:Firewall442Elevations[0].arguments.Contains('-FollowLocalSubnets') -and $global:Firewall442Elevations[0].arguments.Contains('-SchoolId '+$school) -and $global:Firewall442Elevations[0].windowStyle -eq 'Hidden') 'One elevated child retains the explicit mode and school selection'
 Reset442
 $default=&$target -SchoolId $school -CheckOnly|ConvertFrom-Json
 Check442 (!$default.ready -and $default.mode -eq 'ExactSchoolSubnet' -and $default.localAddress -eq '192.168.50.1' -and $default.remoteAddress -eq '192.168.50.0/24' -and $global:Firewall442Creates.Count -eq 0) 'The default mode retains the exact historical address and subnet'
 $null=New-NetFirewallRule -Name SchoolHybrid435-7463 -DisplayName old -Direction Inbound -Action Allow -Protocol TCP -LocalPort 7463 -LocalAddress 192.168.50.1 -RemoteAddress 192.168.50.0/24 -Program $bridge -Profile Any
 $global:Firewall442Creates=@()
 &$target -SchoolId $school -FollowLocalSubnets
 Check442 ($global:Firewall442Scopes['SchoolHybrid435-7463'].RemoteAddress[0] -eq '192.168.50.0/24' -and $global:Firewall442Scopes['SchoolHybrid435-7463'].LocalAddress[0] -eq '192.168.50.1') 'Explicit follow mode leaves the previous exact rule intact'
 $report=[ordered]@{ok=$true;checksPassed=$checks.Count;checks=@($checks);actualFirewallTouched=$false;allFirewallCmdletsStubbed=$true;fixture=$fixture}
 $report|ConvertTo-Json -Depth 5
} finally {
 foreach($name in @('Get-NetFirewallRule','Get-NetFirewallPortFilter','Get-NetFirewallAddressFilter','Get-NetFirewallApplicationFilter','Get-NetIPAddress','New-Object','Start-Process','New-NetFirewallRule')){Remove-Item -LiteralPath ('Function:\global:'+$name) -ErrorAction SilentlyContinue}
 Remove-Variable -Name Firewall442Rules,Firewall442Ports,Firewall442Scopes,Firewall442Apps,Firewall442Creates,Firewall442Elevations,Firewall442AddressReads,Firewall442Admin -Scope Global -ErrorAction SilentlyContinue
}
