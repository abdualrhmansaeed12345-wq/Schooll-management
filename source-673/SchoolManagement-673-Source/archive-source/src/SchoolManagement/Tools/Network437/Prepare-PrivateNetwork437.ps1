[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$HostRoot,
 [string]$PrivateAddress='',
 [string]$OutputRoot=''
)
$ErrorActionPreference='Stop'
function Resolve-SchoolPrivateAddress441 {
 [CmdletBinding()]
 param(
  [string]$PrivateAddress='',
  [Parameter(Mandatory=$true)][string]$ClientPath,
  [ValidateRange(1,9000)][int]$TimeoutMilliseconds=9000
 )
 if($PrivateAddress){return $PrivateAddress}
 if(!(Test-Path -LiteralPath $ClientPath)){throw 'Configure a private VPN on the school PC first. Tailscale is not installed; no account, subscription, or network change was made. WireGuard administrators may supply -PrivateAddress.'}
 $start=New-Object Diagnostics.ProcessStartInfo
 $start.FileName=$ClientPath
 $start.Arguments='ip -4'
 $start.UseShellExecute=$false
 $start.CreateNoWindow=$true
 $start.WindowStyle=[Diagnostics.ProcessWindowStyle]::Hidden
 $start.RedirectStandardOutput=$true
 $start.RedirectStandardError=$true
 $process=New-Object Diagnostics.Process
 $process.StartInfo=$start
 $started=$false
 try {
  $started=$process.Start()
  if(!$started){throw 'The VPN address check could not start. No school configuration was changed.'}
  $null=$process.Handle
  $outputTask=$process.StandardOutput.ReadToEndAsync()
  $errorTask=$process.StandardError.ReadToEndAsync()
  if(!$process.WaitForExit($TimeoutMilliseconds)){
   throw 'The VPN address check timed out. Tailscale is not ready; finish its sign-in and retry, or supply an active -PrivateAddress. No school configuration was changed.'
  }
  if(!$outputTask.Wait(300) -or !$errorTask.Wait(300)){
   throw 'The VPN address check did not finish its response. Check the VPN client and retry. No school configuration was changed.'
  }
  if($process.ExitCode -ne 0){throw ('The VPN address is unavailable (client exit code '+$process.ExitCode+'). Sign the computer into its authorized private network first, then retry. No school configuration was changed.')}
  $address=($outputTask.Result -split '\r?\n' | Where-Object { $_.Trim().Length -gt 0 } | Select-Object -First 1)
  if(!$address){throw 'The VPN client returned no IPv4 address. Finish its authorized network sign-in and retry. No school configuration was changed.'}
  return $address.Trim()
 } finally {
  # Only this invocation's child may be stopped. Never stop a VPN service or another client.
  if($started -and !$process.HasExited){
   try { $process.Kill() }
   catch [System.InvalidOperationException] { Write-Verbose 'The VPN address-check child already exited.' }
  }
  $process.Dispose()
 }
}
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$hostPath=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $HostRoot -Area 'artifacts\LocalHost435'
$bridge=Join-Path $root 'artifacts\Network437\Binaries\school-bridge-windows-x64.exe'
if(!(Test-Path -LiteralPath $bridge)){throw 'Build the updated bridge first. No host configuration was changed.'}
$PrivateAddress=Resolve-SchoolPrivateAddress441 -PrivateAddress $PrivateAddress -ClientPath (Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe')
$ip=$null
if(![Net.IPAddress]::TryParse($PrivateAddress,[ref]$ip) -or $ip.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork){throw 'A private IPv4 VPN address is required.'}
if(!(Get-NetIPAddress -AddressFamily IPv4 -IPAddress $ip.ToString() -ErrorAction SilentlyContinue | Where-Object AddressState -eq Preferred)){throw 'The supplied VPN address is not active on this computer. Nothing changed.'}
if(!$OutputRoot){$OutputRoot='artifacts\Network437\Prepared-'+[Guid]::NewGuid().ToString('N')}
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputRoot -Area 'artifacts\Network437'
if(Test-Path -LiteralPath $output){throw 'Choose a new output directory. Existing files will not be replaced.'}
& $bridge prepare-private --config (Join-Path $hostPath 'bridge\local-host.json') --private-ip $ip.ToString() --out $output
if($LASTEXITCODE -ne 0){throw 'Private route preparation failed; the running service was not changed.'}
$owner=[Security.Principal.WindowsIdentity]::GetCurrent().Name
& icacls $output /inheritance:r /grant:r "${owner}:(OI)(CI)F" 'SYSTEM:(OI)(CI)F' | Out-Null
if($LASTEXITCODE -ne 0){throw 'Review directory permissions before using the prepared configuration.'}
Write-Host ('Prepared files: '+$output)
Write-Host 'Only school-connection.public.json may be shared. The current authority, database, school ID and operation log are unchanged. Follow README_NETWORK437_AR.txt to apply the staged route.'
