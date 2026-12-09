'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..');
test('conflicting school identities fail closed and expire after correction',()=>{
 const file=path.join(root,'Tools/SourceDelivery435/SchoolBootstrap459.ps1').replaceAll("'","''");
 const script=`$ErrorActionPreference='Stop';$ast=[Management.Automation.Language.Parser]::ParseFile('${file}',[ref]$null,[ref]$null);$fn=$ast.FindAll({param($n)$n -is [Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'Register459'},$true)[0];. ([scriptblock]::Create($fn.Extent.Text));$profiles=@{};$a=@{schoolId='SCH-QAEXPIRE';authorityId='A';certificateSha256='a';localEndpoint='https://10.0.0.1:7443/api/sync'};$b=@{schoolId='SCH-QAEXPIRE';authorityId='B';certificateSha256='b';localEndpoint=$a.localEndpoint};Register459 $a;if($profiles[$a.schoolId].ambiguous){throw 'initial identity failed'};Register459 $b;if(!$profiles[$a.schoolId].ambiguous){throw 'collision accepted'};$until=$profiles[$a.schoolId].until;Register459 $a;if($profiles[$a.schoolId].until-ne$until){throw 'ambiguity became permanent'};$profiles[$a.schoolId].until=[DateTime]::UtcNow.AddSeconds(-1);Register459 $a;if($profiles[$a.schoolId].ambiguous){throw 'expiry failed'};'OK'`;
 const p=cp.spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-Command',script],{encoding:'utf8',windowsHide:true,timeout:90000});
 assert(!p.error,String(p.error));assert.equal(p.status,0,p.stderr);assert.match(p.stdout,/OK/);
});
test('actual firewall requirements add public discovery and VPN only to exact programs',()=>{
 const area=fs.mkdtempSync(path.join(root,'artifacts/UniversalLogin459/Firewall-'));
 const scripts=path.join(area,'Tools/SourceDelivery435');fs.mkdirSync(scripts,{recursive:true});
 for(const f of ['Allow-LocalSchoolPhones435.ps1','LocalHostRuntime435.ps1','ProjectPaths435.ps1'])fs.copyFileSync(path.join(root,'Tools/SourceDelivery435',f),path.join(scripts,f));
 const host=path.join(area,'artifacts/LocalHost435/SCH-QAFIREWALL');fs.mkdirSync(path.join(host,'bridge'),{recursive:true});
 const bridge=path.join(area,'DistributionTools/school-bridge-windows-x64.exe');fs.mkdirSync(path.dirname(bridge),{recursive:true});fs.writeFileSync(bridge,'synthetic; never executed');
 fs.writeFileSync(path.join(host,'host.json'),JSON.stringify({schoolId:'SCH-QAFIREWALL',bridgeExe:bridge}));
 fs.writeFileSync(path.join(host,'bridge/school-connection.public.json'),JSON.stringify({schoolId:'SCH-QAFIREWALL',mode:'local-relay',localEndpoint:'https://192.168.50.1:7443/api/sync'}));
 const script=`function Get-NetFirewallRule {return @()}\n& '${path.join(scripts,'Allow-LocalSchoolPhones435.ps1').replaceAll("'","''")}' -SchoolId SCH-QAFIREWALL -FollowLocalSubnets -IncludeVpn -CheckOnly`;
 const p=cp.spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-Command',script],{encoding:'utf8',windowsHide:true,timeout:90000});
 assert(!p.error,String(p.error));assert.equal(p.status,0,p.stderr);
 const out=JSON.parse(p.stdout);assert.equal(out.ready,false);assert.equal(out.rules.length,5);
 for(const r of out.rules){assert.equal(r.exists,false);assert(['LocalSubnet','100.64.0.0/10'].includes(r.remote));if(r.port===47459){assert.equal(r.protocol,'UDP');assert(r.program.toLowerCase().endsWith('\\windowspowershell\\v1.0\\powershell.exe'));}else assert.equal(r.program,bridge);assert([7443,47435,47459].includes(r.port));}
 assert.equal(out.rules.filter(x=>x.remote==='100.64.0.0/10').length,2);
});
test('login discovery is wired before password login and preserves workspace guards',()=>{
 const main=fs.readFileSync(path.join(root,'MainPage.Hybrid435.cs'),'utf8'),js=fs.readFileSync(path.join(root,'Resources/Raw/hybrid-school435.js'),'utf8');
 assert(main.indexOf('if (Flag("logged"))')<main.indexOf('DiscoverAsync(requested'));
 assert(main.indexOf('VerifyFirstCandidate459Async')<main.indexOf('تأكيد اتصال المدرسة لأول مرة'));
 assert(main.indexOf('!approved || !Current()')<main.indexOf('SchoolApprovedAlias459.Confirm'));
 assert(main.indexOf('SchoolApprovedAlias459.Confirm')<main.indexOf('RememberFirstRoute459'));
 assert.match(main,/property.Name is not \("action" or "schoolId"\)/);
 assert.match(js,/native\('login-profile',\{schoolId:id\}\)/);
 assert.doesNotMatch(main,/اتصال هذه المدرسة غير مهيأ في نسخة التطبيق/);
});
test('both launchers own discovery process and installer includes its runtime',()=>{
 const service=fs.readFileSync(path.join(root,'Tools/SchoolSetup/SchoolService.cs'),'utf8'),launcher=fs.readFileSync(path.join(root,'Deployment/Hybrid435/Start-LocalSchool435.ps1'),'utf8'),build=fs.readFileSync(path.join(root,'Tools/SchoolSetup/Build-Setup.ps1'),'utf8');
 for(const text of [service,launcher,build])assert.match(text,/SchoolBootstrap459\.ps1/);
 assert.match(launcher,/Stop-Process -Id \$bootstrap.Id/);
 assert.match(service,/children.Skip\(1\).Reverse\(\)/);
 assert.match(build,/Configure-SchoolVpn459\.ps1/);
});
