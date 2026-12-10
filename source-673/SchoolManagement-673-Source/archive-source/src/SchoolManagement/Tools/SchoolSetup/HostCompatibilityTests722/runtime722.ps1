[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$SetupExecutable)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$OutputEncoding=[Text.UTF8Encoding]::new($false)
$SetupExecutable=[IO.Path]::GetFullPath($SetupExecutable)
$root=Split-Path $SetupExecutable -Parent
$runtime=Join-Path $PSScriptRoot '..\Runtime.ps1'
$tokens=$null;$errors=$null
$ast=[Management.Automation.Language.Parser]::ParseFile($runtime,[ref]$tokens,[ref]$errors)
if($errors.Count){throw ($errors|Out-String)}
# Load only the installer compatibility functions, never the installer entrypoint.
$needed=@('Invoke-SetupHelper722','Test-SetupLan722','Get-NetIPAddress','Test-SetupPorts722','Get-NetTCPConnection','Select-SetupPorts722','Get-SetupService722','Get-SetupSchoolServices722','Get-SetupBackendProcesses722','Require-SetupFirewall722')
foreach($definition in $ast.FindAll({param($node)$node -is [Management.Automation.Language.FunctionDefinitionAst]},$true)){
 if($definition.Name -in $needed){. ([scriptblock]::Create($definition.Extent.Text))}
}
$script:SetupNativeIp722=$null;$script:SetupNativeTcp722=$null
$assertions=0
function Assert722([bool]$Condition,[string]$Reason){if(!$Condition){throw $Reason};$script:assertions++}
$probe=Invoke-SetupHelper722 @('--network-probe','127.0.0.1','LocalOnly')
Assert722 ($probe.Success -eq $true -and $probe.Address -eq '127.0.0.1' -and $probe.RemoteReachabilityTested -eq $false) 'Loopback probe failed or claimed remote connectivity.'
$LanIPv4='127.0.0.1';$rejected=$false
try{Get-NetIPAddress -AddressFamily IPv4 -IPAddress '127.0.0.1'|Out-Null}catch{$rejected=$true}
Assert722 $rejected 'The LAN compatibility path accepted loopback.'
$LanIPv4='192.0.2.1';$rejected=$false
try{Get-NetIPAddress -AddressFamily IPv4 -IPAddress $LanIPv4|Out-Null}catch{$rejected=$true}
Assert722 $rejected 'The LAN compatibility path accepted an unassigned/public fixture address.'
$listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,0)
$listener.Server.ExclusiveAddressUse=$true;$listener.Start()
try{
 $port=$listener.LocalEndpoint.Port
 Assert722 (!(Test-SetupPorts722 @($port))) 'A real listening port was accepted as available.'
 Assert722 (@(Get-NetTCPConnection -LocalPort $port -State Listen).Count -gt 0) 'The .NET fallback omitted a real listener.'
}finally{$listener.Stop()}
$ports=Select-SetupPorts722
Assert722 (Test-SetupPorts722 @($ports.DatabasePort,$ports.ApiPort,$ports.TlsPort)) 'The selected three ports are not bindable.'
# Force CIM unavailable; native SCM must prove absence rather than assume it.
function Get-CimInstance {[CmdletBinding()]param([Parameter(Position=0)][string]$ClassName,[string]$Filter)throw 'QA: CIM unavailable'}
$id='IntegratedSchool-SCH-QATEST'+([guid]::NewGuid().ToString('N').Substring(0,12).ToUpperInvariant().Replace('0','G').Replace('1','H'))
Assert722 ($null -eq (Get-SetupService722 $id)) 'Native SCM did not prove the unique fixture is absent.'
[void](Get-SetupSchoolServices722);$assertions++
$backend=@(Get-SetupBackendProcesses722)
Assert722 ($backend.Count -eq @([Diagnostics.Process]::GetProcessesByName('SchoolManagement.SyncApi')).Count) 'CIM fallback changed backend process count.'
Write-Output ('PASS '+$assertions+' runtime compatibility assertions; no school data or production service changed.')
