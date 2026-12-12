# Evaluate only the production predicates using synthetic filter objects.
$ErrorActionPreference='Stop'
$source=Get-Content -LiteralPath 'Tools/SourceDelivery435/Allow-LocalSchoolPhones435.ps1' -Raw
$start=$source.IndexOf(' function Get-FirewallPath766')
$end=$source.IndexOf(' # Validate every existing rule')
. ([scriptblock]::Create($source.Substring($start,$end-$start)))
function Get-NetFirewallRule {param($Name,$ErrorAction) $ruleMock}
function Get-NetFirewallPortFilter {process{$portMock}}
function Get-NetFirewallAddressFilter {process{$addressMock}}
function Get-NetFirewallApplicationFilter {process{$appMock}}
$ruleMock=[pscustomobject]@{Enabled='True';Direction='Inbound';Action='Allow';Profile='Public, Private, Domain';PolicyStoreSourceType='Local'}
$portMock=[pscustomobject]@{Protocol='6';LocalPort=@('7443');RemotePort=@('Any')}
$addressMock=[pscustomobject]@{LocalAddress=@('Any');RemoteAddress=@('LocalSubnet')}
$appMock=[pscustomobject]@{Program='%SystemRoot%\Synthetic\school-bridge-windows-x64.exe'}
$itemMock=[pscustomobject]@{name='synthetic';program="$env:SystemRoot\Synthetic\school-bridge-windows-x64.exe";protocol='TCP';port=7443;remote='LocalSubnet'}
function Reject766([string]$field){
 try{[void](Test-FollowRule442 $itemMock)}catch{if($_.Exception.Message.Contains('['+$field+']')){return};throw}
 throw "Unexpectedly accepted $field"
}
if(!(Test-FollowRule442 $itemMock)){throw 'equivalent path or profile failed'}
$ruleMock.Profile='Private';Reject766 profile
$ruleMock.Profile='Any';$ruleMock.Enabled='False';Reject766 state
$ruleMock.Enabled='True';$portMock.LocalPort=@('7443','8000');Reject766 ports
$portMock.LocalPort='7443';$addressMock.RemoteAddress='Any';Reject766 scope
$addressMock.RemoteAddress=@('LocalSubnet','Any');Reject766 addresses
$addressMock.RemoteAddress='LocalSubnet';$appMock.Program='C:\Other\gateway.exe';Reject766 program
$runtime=Get-Content -LiteralPath 'Tools/SchoolSetup/Runtime.ps1' -Raw -Encoding UTF8
[void][scriptblock]::Create($runtime)
[void][scriptblock]::Create($source)
Write-Host 'PASS firewall equivalence and fail-closed conflicts'
