[CmdletBinding()]
param([string]$HostRoot,[ValidateRange(1024,65535)][int]$Port=47459)
$ErrorActionPreference='Stop'
$project=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
$schoolHome459=Resolve-SchoolProjectPath435 -ProjectRoot $project -Path $HostRoot -Area 'artifacts\LocalHost435'
$own=Get-Content -LiteralPath (Join-Path $schoolHome459 'bridge\school-connection.public.json') -Raw -Encoding UTF8|ConvertFrom-Json
if($own.schoolId-cnotmatch'^SCH-[A-Z2-9]{6,24}$'){throw 'School bootstrap identity invalid'}
$ownSchool449=[string]$own.schoolId
Add-Type -TypeDefinition @'
using System;using System.IO;using System.Net.Sockets;using System.Net.Security;using System.Security.Authentication;using System.Security.Cryptography;using System.Security.Cryptography.X509Certificates;using System.Text;
public static class BootstrapTls459{public static string Identity(int port,string pin){using(var tcp=new TcpClient()){var pending=tcp.BeginConnect("127.0.0.1",port,null,null);if(!pending.AsyncWaitHandle.WaitOne(1500))throw new IOException("Primary unavailable");tcp.EndConnect(pending);tcp.ReceiveTimeout=1800;tcp.SendTimeout=1800;using(var tls=new SslStream(tcp.GetStream(),false,(s,c,chain,e)=>{if(c==null)return false;using(var cert=new X509Certificate2(c)){if(DateTime.UtcNow<cert.NotBefore.ToUniversalTime()||DateTime.UtcNow>cert.NotAfter.ToUniversalTime())return false;using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(cert.RawData)).Replace("-","").Equals(pin,StringComparison.OrdinalIgnoreCase);}})){tls.AuthenticateAsClient("school.local",null,SslProtocols.Tls12,false);var req=Encoding.ASCII.GetBytes("GET /hybrid435/identity HTTP/1.0\r\nHost: school.local\r\nConnection: close\r\n\r\n");tls.Write(req,0,req.Length);using(var data=new MemoryStream()){var b=new byte[2048];int n;while((n=tls.Read(b,0,b.Length))>0){if(data.Length+n>12000)throw new IOException("Identity limit");data.Write(b,0,n);}var text=Encoding.UTF8.GetString(data.ToArray());var at=text.IndexOf("\r\n\r\n",StringComparison.Ordinal);if(at<0||!text.StartsWith("HTTP/1."))throw new IOException("Identity response invalid");return text.Substring(at+4);}}}}}
'@
function PublicProfile459($value){
 if(!$value-or$value.version-ne1-or$value.mode-cne'local-relay'-or$value.schoolId-cnotmatch'^SCH-[A-Z2-9]{6,24}$'-or$value.authorityId-cnotmatch'^LAN435-[a-f0-9]{32}$'-or$value.certificateSha256-cnotmatch'^[a-f0-9]{64}$'){throw 'Invalid public profile'}
 $url=[Uri]$value.localEndpoint;$ip=$null
 if($url.Scheme-cne'https'-or$url.AbsolutePath-cne'/api/sync'-or$url.Port-lt1024-or$url.UserInfo-or$url.Query-or$url.Fragment-or![Net.IPAddress]::TryParse($url.Host,[ref]$ip)){throw 'Invalid local endpoint'}
 $b=$ip.GetAddressBytes();if($b.Length-ne4-or!($b[0]-eq10-or($b[0]-eq172-and$b[1]-ge16-and$b[1]-le31)-or($b[0]-eq192-and$b[1]-eq168))){throw 'Private IPv4 required'}
 # Match the signed public schema and property order exactly. No account or private key fields are forwarded.
 $cloud=[string]$value.cloudEndpoint
 if($cloud){$relay=[Uri]$cloud;if($relay.Scheme-cne'https'-or$relay.HostNameType-ne'Dns'-or!$relay.Host.Contains('.')-or$relay.Host.EndsWith('.local',[StringComparison]::OrdinalIgnoreCase)-or$relay.AbsolutePath-cne('/hybrid435/'+$value.schoolId+'/api/sync')-or$relay.UserInfo-or$relay.Query-or$relay.Fragment){throw 'Invalid cloud route'}}
 $p=[ordered]@{version=1;schoolId=$value.schoolId;authorityId=$value.authorityId;localEndpoint=[string]$value.localEndpoint;cloudEndpoint=$cloud;certificateSha256=$value.certificateSha256;mode='local-relay'}
 if($value.privateEndpoint){$remote=[Uri]$value.privateEndpoint;$bytes=$null;try{$bytes=[Net.IPAddress]::Parse($remote.Host).GetAddressBytes()}catch{throw 'Invalid VPN address'};$private=$bytes.Length-eq4-and($bytes[0]-eq10-or($bytes[0]-eq172-and$bytes[1]-ge16-and$bytes[1]-le31)-or($bytes[0]-eq192-and$bytes[1]-eq168)-or($bytes[0]-eq100-and$bytes[1]-ge64-and$bytes[1]-le127));if($remote.Scheme-cne'https'-or$remote.AbsolutePath-cne'/api/sync'-or$remote.Port-lt1024-or!$private-or$remote-eq$url-or$remote.UserInfo-or$remote.Query-or$remote.Fragment){throw 'Invalid VPN route'};$p.privateEndpoint=[string]$value.privateEndpoint}
 foreach($text in @($p.localEndpoint,$p.cloudEndpoint,$p.privateEndpoint)){if($text-and($text.Length-gt1024-or$text-cmatch'[\x00-\x20\x7f-\uffff\\]')){throw 'Invalid public route characters'}}
 return $p
}
function OwnProfile449 {
 $path=Join-Path $schoolHome459 'bridge\school-connection.public.json'
 if((Get-Item -LiteralPath $path).Length-gt6000){throw 'Public profile limit'}
 $value=Get-Content -LiteralPath $path -Raw -Encoding UTF8|ConvertFrom-Json
 if($value.schoolId-cne$ownSchool449){throw 'Installed school identity changed'}
 return $value
}
function PublicAttestation449($profile){
 if(Test-Path -LiteralPath (Join-Path $schoolHome459 'bridge\public-route469.lock') -PathType Leaf){return ''}
 $canonical=$profile|ConvertTo-Json -Depth 4 -Compress
 $sha=[Security.Cryptography.SHA256]::Create();try{$hash=[BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($canonical))).Replace('-','').ToLowerInvariant()}finally{$sha.Dispose()}
 # Prefer current legacy receipts so clients through 491 keep their trusted format.
 # Expired or stale legacy receipts fall through. Clients verify signature chains before TLS.
 foreach($name in @('school-route449.public.json','school-route492.public.json')){
  $path=Join-Path $schoolHome459 ('bridge\'+$name)
  if(!(Test-Path -LiteralPath $path -PathType Leaf)){continue}
  try{
   if((Get-Item -LiteralPath $path).Length-gt16384){continue}
   $receipt=Get-Content -LiteralPath $path -Raw -Encoding UTF8|ConvertFrom-Json
   if($receipt.protocol-ne1-or$receipt.schoolId-cne$profile.schoolId-or$receipt.revision-lt1-or$receipt.profileHash-cnotmatch'^[a-f0-9]{64}$'-or$receipt.attestation-isnot[string]-or$receipt.attestation.Length-gt12288-or$receipt.attestation-cnotmatch'^(SCHR1|SCHH492)\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'-or@($receipt.PSObject.Properties.Name).Count-ne5-or@($receipt.PSObject.Properties.Name|Where-Object{$_-notin@('protocol','schoolId','revision','profileHash','attestation')}).Count){continue}
   if($hash-cne$receipt.profileHash){continue}
   $purpose='school-route';$keyId='school-routing-449';$maximumAge=31L*86400
   if($receipt.attestation.StartsWith('SCHH492.',[StringComparison]::Ordinal)){$purpose='school-host-route';$keyId='SCHH492';$maximumAge=86400}
   $part=$receipt.attestation.Split('.')[1].Replace('-','+').Replace('_','/')
   $part=$part+('='*((4-$part.Length%4)%4))
   $payload=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($part))|ConvertFrom-Json
   $now=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
   if(($payload.revision-isnot[int]-and$payload.revision-isnot[long])-or($payload.issuedAtUnix-isnot[int]-and$payload.issuedAtUnix-isnot[long])-or($payload.expiresAtUnix-isnot[int]-and$payload.expiresAtUnix-isnot[long])){continue}
   if($payload.protocol-ne1-or$payload.purpose-cne$purpose-or$payload.keyId-cne$keyId-or$payload.schoolId-cne$profile.schoolId-or$payload.revision-ne$receipt.revision-or$payload.revision-gt9007199254740991L-or$payload.issuedAtUnix-lt0-or$payload.issuedAtUnix-gt($now+300)-or$payload.expiresAtUnix-le$now-or($payload.expiresAtUnix-$payload.issuedAtUnix)-gt$maximumAge-or$payload.expiresAtUnix-le$payload.issuedAtUnix){continue}
   return [string]$receipt.attestation
  }catch{[Diagnostics.Trace]::WriteLine('Public discovery proof not ready: '+$_.Exception.GetType().Name)}
 }
 return ''
}
function Overlay459 {
 foreach($nic in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()){
  if($nic.OperationalStatus-ne'Up'-or($nic.Name+' '+$nic.Description)-notmatch'Tailscale'){continue}
  foreach($a in $nic.GetIPProperties().UnicastAddresses){$b=$a.Address.GetAddressBytes();if($b.Length-eq4-and$b[0]-eq100-and$b[1]-ge64-and$b[1]-le127){return $a.Address.ToString()}}
 }
 return ''
}
function AllowedPeer459([Net.IPAddress]$address){
 $bytes=$address.GetAddressBytes();if($bytes.Length-ne4){return $false}
 if($bytes[0]-eq100-and$bytes[1]-ge64-and$bytes[1]-le127-and(Overlay459)){return $true}
 foreach($nic in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()){
  if($nic.OperationalStatus-ne'Up'){continue};foreach($a in $nic.GetIPProperties().UnicastAddresses){$local=$a.Address.GetAddressBytes();if($local.Length-ne4-or!$a.IPv4Mask){continue};if(!($local[0]-eq10-or($local[0]-eq172-and$local[1]-ge16-and$local[1]-le31)-or($local[0]-eq192-and$local[1]-eq168))){continue};$mask=$a.IPv4Mask.GetAddressBytes();$same=$true;for($i=0;$i-lt4;$i++){if(($local[$i]-band$mask[$i])-ne($bytes[$i]-band$mask[$i])){$same=$false;break}};if($same){return $true}}
 }
 return $false
}
function Live459($profile,[bool]$ExactProfile449=$false){
 $p=PublicProfile459 $profile
 $identity=[BootstrapTls459]::Identity(([Uri]$p.localEndpoint).Port,$p.certificateSha256)|ConvertFrom-Json
 if($identity.ok-ne$true-or$identity.hybridProtocol-ne435-or$identity.schoolId-cne$p.schoolId-or$identity.authorityId-cne$p.authorityId-or$identity.role-cne'local'-or$identity.backendReady-ne$true){throw 'Primary identity mismatch'}
 if(!$ExactProfile449-and!$p.privateEndpoint){$vpn=Overlay459;if($vpn){$p.privateEndpoint='https://'+$vpn+':'+([Uri]$p.localEndpoint).Port+'/api/sync'}}
 return $p
}
$profiles=@{};$lastScan=[DateTime]::MinValue
function Register459($p,[string]$attestation=''){
 $key=$p.schoolId;$old=$script:profiles[$key];$now=[DateTime]::UtcNow
 if($old-and$old.until-gt$now-and$old.ambiguous){return}
 if($old-and$old.until-gt$now-and($old.profile.authorityId-cne$p.authorityId-or$old.profile.certificateSha256-cne$p.certificateSha256-or$old.profile.localEndpoint-cne$p.localEndpoint)){
  $script:profiles[$key]=@{ambiguous=$true;until=$now.AddSeconds(35)};return
 }
 $script:profiles[$key]=@{profile=$p;attestation=$attestation;ambiguous=$false;until=$now.AddSeconds(35)}
}
function Refresh459 {
 if(([DateTime]::UtcNow-$script:lastScan).TotalSeconds-lt10){return};$script:lastScan=[DateTime]::UtcNow
 # Only this service's primary is checked. Other installations register locally;
 # old school folders and business records are never scanned.
 foreach($expired in @($script:profiles.Keys|Where-Object{$script:profiles[$_].until-lt[DateTime]::UtcNow})){$script:profiles.Remove($expired)}
 try{$p=Live459 (OwnProfile449) $true;$proof=PublicAttestation449 $p;Register459 $p $proof}catch{[Diagnostics.Trace]::WriteLine('School bootstrap primary unavailable: '+$_.Exception.GetType().Name)}
}
$socket=[Net.Sockets.UdpClient]::new([Net.Sockets.AddressFamily]::InterNetwork);$owner=$true
try{$socket.Client.Bind([Net.IPEndPoint]::new([Net.IPAddress]::Any,$Port))}catch [Net.Sockets.SocketException]{if($_.Exception.SocketErrorCode-ne'AddressAlreadyInUse'){throw};$owner=$false;$socket.Dispose();$socket=[Net.Sockets.UdpClient]::new([Net.Sockets.AddressFamily]::InterNetwork)}
$socket.Client.ReceiveTimeout=1000
try{
 if(!$owner){
  # Another installation owns this machine-wide port. Register this public,
  # loopback-pin-verified primary there; no database or secrets are shared.
  while(!$owner){
   try{$p=Live459 (OwnProfile449) $true;$packet=@{protocol='school-register459';profile=$p};$proof=PublicAttestation449 $p;if($proof){$packet.attestation=$proof};$bytes=[Text.Encoding]::UTF8.GetBytes(($packet|ConvertTo-Json -Compress -Depth 4));if($bytes.Length-le16384){[void]$socket.Send($bytes,$bytes.Length,[Net.IPEndPoint]::new([Net.IPAddress]::Loopback,$Port))}}catch{[Diagnostics.Trace]::WriteLine('Bootstrap loopback registration unavailable')}
   Start-Sleep -Seconds 5
   $socket.Dispose();$socket=[Net.Sockets.UdpClient]::new([Net.Sockets.AddressFamily]::InterNetwork)
   try{$socket.Client.Bind([Net.IPEndPoint]::new([Net.IPAddress]::Any,$Port));$owner=$true}catch [Net.Sockets.SocketException]{if($_.Exception.SocketErrorCode-ne'AddressAlreadyInUse'){throw};$socket.Dispose();$socket=[Net.Sockets.UdpClient]::new([Net.Sockets.AddressFamily]::InterNetwork)}
  }
  $socket.Client.ReceiveTimeout=1000
 }
 $window=[DateTime]::UtcNow;$count=0;$registerWindow=[DateTime]::MinValue
 Write-Output 'School public discovery listener ready (no account credentials).'
 while($true){
  Refresh459
  $peer=[Net.IPEndPoint]::new([Net.IPAddress]::Any,0)
  try{$bytes=$socket.Receive([ref]$peer)}catch [Net.Sockets.SocketException]{if($_.Exception.SocketErrorCode-eq'TimedOut'){continue};throw}
  if($bytes.Length-gt16384){continue}
  try{
   $q=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json
   if($q.protocol-ceq'school-register459'){
    if(![Net.IPAddress]::IsLoopback($peer.Address)-or([DateTime]::UtcNow-$registerWindow).TotalMilliseconds-lt500){continue};$registerWindow=[DateTime]::UtcNow
    if(@($q.PSObject.Properties.Name|Where-Object{$_-notin@('protocol','profile','attestation')}).Count){continue};$proof=[string]$q.attestation;if($proof-and($proof.Length-gt12288-or$proof-cnotmatch'^(SCHR1|SCHH492)\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$')){continue};$p=Live459 $q.profile ([bool]$proof)
    if($profiles.Count-ge64-and!$profiles.ContainsKey($p.schoolId)){continue}
    Register459 $p $proof;continue
   }
   if($bytes.Length-gt512-or$q.protocol-cne'school-bootstrap459'-or$q.nonce-cnotmatch'^[a-f0-9]{32}$'-or$q.schoolId-cnotmatch'^SCH-[A-Z2-9]{6,24}$'-or@($q.PSObject.Properties.Name|Where-Object{$_-notin@('protocol','nonce','schoolId')}).Count-or!(AllowedPeer459 $peer.Address)){continue}
   if(([DateTime]::UtcNow-$window).TotalSeconds-ge1){$window=[DateTime]::UtcNow;$count=0};if(++$count-gt16){continue}
   $item=$profiles[$q.schoolId];if(!$item-or$item.ambiguous-or$item.until-lt[DateTime]::UtcNow){continue}
   $packet=@{protocol='school-bootstrap459';nonce=$q.nonce;schoolId=$q.schoolId;profile=$item.profile};if($item.attestation){$packet.attestation=$item.attestation}
   $answer=[Text.Encoding]::UTF8.GetBytes(($packet|ConvertTo-Json -Compress -Depth 5))
   if($answer.Length-le16384){[void]$socket.Send($answer,$answer.Length,$peer)}
  }catch{[Diagnostics.Trace]::WriteLine('Invalid bootstrap packet ignored: '+$_.Exception.GetType().Name)}
 }
}finally{$socket.Dispose()}
