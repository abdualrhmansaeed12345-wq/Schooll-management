'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const area=fs.mkdtempSync(path.join(root,'artifacts/VpnClient460/qa-'));
test('client readiness/repair matrix uses actual helper with mocked OS boundaries',()=>{
 const helper=path.join(root,'Tools/SourceDelivery435/TailscaleClient460.ps1').replaceAll("'","''");
 const script=`$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
. '${helper}'
$checks=New-Object Collections.Generic.List[string]
function Assert460($ok,$name){if(!$ok){throw $name};$checks.Add($name)}
function Get-TailscalePaths460 {return @{Cli='QA-CLI';Gui='QA-GUI'}}
function Test-Path {param([string]$LiteralPath) return $script:exists}
function Get-TailscaleService460 {return [pscustomobject]@{Status=$script:service}}
function Install-TailscaleClient460 {$script:installs++;$script:exists=$true;Write-Output 'install progress'}
function Set-TailscaleServiceRunning460 {param([switch]$Restart) $script:starts++;if($Restart){$script:restarts++};$script:service='Running'}
function Get-TailscaleRebootPending460 {return $script:pending}
function Read-TailscaleStatus460 {$script:reads++;if($script:timeout-eq'always'-or($script:timeout-eq'once'-and$script:reads-eq1)){throw [TimeoutException]::new('probe timeout')};return $script:status}
function Reset460 {$script:exists=$true;$script:service='Running';$script:installs=0;$script:starts=0;$script:restarts=0;$script:reads=0;$script:timeout='';$script:pending=$false;$script:status=[pscustomobject]@{BackendState='Running';Self=[pscustomobject]@{Online=$true;TailscaleIPs=@('100.90.0.2','fd7a:115c:a1e0::2')}}}
Reset460;$exists=$false;$r=Get-TailscaleClientReadiness460;Assert460 ($r.code-eq'NOT_INSTALLED'-and!$r.clientConnected-and$installs-eq0) 'check never installs missing software'
Reset460;$exists=$false;$status.BackendState='NeedsLogin';$r=Get-TailscaleClientReadiness460 -Prepare -InstallIfMissing;Assert460 ($r.code-eq'LOGIN_REQUIRED'-and$installs-eq1-and@($r).Count-eq1) 'install progress never pollutes returned readiness'
Reset460;$status.BackendState='NeedsLogin';$status.Self=$null;$r=Get-TailscaleClientReadiness460;Assert460 ($r.code-eq'LOGIN_REQUIRED'-and!$r.clientConnected-and!$r.remoteSchoolReady) 'responding service does not imply signed-in VPN'
Reset460;$status.BackendState='NeedsMachineAuth';$r=Get-TailscaleClientReadiness460;Assert460 ($r.code-eq'DEVICE_APPROVAL_REQUIRED'-and!$r.clientConnected) 'pending VPN approval is not connected'
Reset460;$r=Get-TailscaleClientReadiness460;Assert460 ($r.clientConnected-and!$r.remoteSchoolReady-and$r.vpnIPv4-eq'100.90.0.2') 'connected client is distinct from verified school configuration'
Reset460;$status.Self.Online=$false;$r=Get-TailscaleClientReadiness460;Assert460 (!$r.clientConnected) 'offline self cannot be ready'
Reset460;$status.Self.TailscaleIPs=@('8.8.8.8');$r=Get-TailscaleClientReadiness460;Assert460 (!$r.clientConnected) 'public Internet address cannot be VPN readiness'
Reset460;$status.Self.TailscaleIPs=@('100.128.0.1');$r=Get-TailscaleClientReadiness460;Assert460 (!$r.clientConnected) 'VPN overlay range is exact'
Reset460;$status.Self.TailscaleIPs=@('100.90.0.2','100.90.0.3');$r=Get-TailscaleClientReadiness460;Assert460 (!$r.clientConnected) 'ambiguous VPN address is not accepted'
Reset460;$service='Stopped';$r=Get-TailscaleClientReadiness460;Assert460 ($r.code-eq'SERVICE_STOPPED'-and$starts-eq0-and$reads-eq0) 'diagnosis does not mutate a stopped service'
Reset460;$service='Stopped';$r=Get-TailscaleClientReadiness460 -Prepare;Assert460 ($r.clientConnected-and$starts-eq1-and$restarts-eq0) 'prepare starts only the stopped VPN service'
Reset460;$timeout='always';$refused=$false;try{Get-TailscaleClientReadiness460|Out-Null}catch{$refused=$true};Assert460 ($refused-and$restarts-eq0) 'read-only timeout never restarts a service'
Reset460;$timeout='once';$r=Get-TailscaleClientReadiness460 -Prepare;Assert460 ($r.clientConnected-and$restarts-eq1-and$reads-eq2) 'one bounded restart recovers a nonresponsive VPN service'
Reset460;$timeout='always';$pending=$true;$message='';try{Get-TailscaleClientReadiness460 -Prepare|Out-Null}catch{$message=$_.Exception.Message};Assert460 ($message-like'VPN_REBOOT_PENDING:*'-and$restarts-eq1) 'pending reboot never becomes false success'
Reset460;$timeout='always';$message='';try{Get-TailscaleClientReadiness460 -Prepare|Out-Null}catch{$message=$_.Exception.Message};Assert460 ($message-like'VPN_SERVICE_NOT_RESPONDING:*'-and$restarts-eq1) 'failed repair stops after one restart'
Reset460;$status=[pscustomobject]@{};$bad=$false;try{Get-TailscaleClientReadiness460|Out-Null}catch{$bad=$_.Exception.Message-like'VPN_STATUS_INVALID:*'};Assert460 $bad 'malformed status cannot grant readiness'
'RESULT:'+(@{ok=$true;checks=$checks;count=$checks.Count}|ConvertTo-Json -Compress -Depth 4)
`;
 const file=path.join(area,'matrix.ps1');fs.writeFileSync(file,'\ufeff'+script);
 const p=cp.spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',file],{encoding:'utf8',windowsHide:true,timeout:90000});
 assert(!p.error,String(p.error));assert.equal(p.status,0,p.stderr);const line=p.stdout.split(/\r?\n/).find(x=>x.startsWith('RESULT:'));assert(line,p.stdout);const report=JSON.parse(line.slice(7));assert.equal(report.count,16);assert(report.ok);fs.writeFileSync(path.join(root,'artifacts/VpnClient460/CLIENT_MATRIX.json'),JSON.stringify(report,null,2));
});
test('installer, runtime and UI wire optional VPN preparation without changing school data',()=>{
 const runtime=fs.readFileSync(path.join(root,'Tools/SchoolSetup/Runtime.ps1'),'utf8'),build=fs.readFileSync(path.join(root,'Tools/SchoolSetup/Build-Setup.ps1'),'utf8'),wizard=fs.readFileSync(path.join(root,'Tools/SchoolSetup/Wizard.cs'),'utf8'),helper=fs.readFileSync(path.join(root,'Tools/SourceDelivery435/TailscaleClient460.ps1'),'utf8'),configure=fs.readFileSync(path.join(root,'Tools/SourceDelivery435/Configure-SchoolVpn459.ps1'),'utf8');
 assert(runtime.indexOf("if($Action -in @('VpnStatus','VpnRepair','VpnOpen'))")<runtime.indexOf('\n CheckIdentity\n'));
 assert.match(build,/CopyFile \$vpnInstaller 'Tools\\SchoolSetup\\Vpn\\tailscale-setup-amd64\.msi'/);assert.match(build,/O=Tailscale Inc/);assert.match(build,/TailscaleClient460\.ps1/);
 for(const action of ['VpnStatus','VpnRepair','VpnOpen'])assert(wizard.includes(`Runtime("${action}")`));
 assert.match(helper,/\/norestart/);assert.match(helper,/WaitForStatus/);assert.match(helper,/remoteSchoolReady=\$false/);assert.doesNotMatch(helper,/Remove-Item|--reset|tailscale logout|Stop-Computer|Restart-Computer/);
 assert.match(configure,/set --unattended=true --hostname=/);assert.match(configure,/VPN_DNS_NOT_READY/);assert.match(configure,/Get-TailscaleClientReadiness460 -Prepare -InstallIfMissing/);
});
