'use strict';
// Native MainPage/directory/transport integration with a fresh, test-only signing
// authority and simulated network boundaries. No production service is contacted.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'artifacts/NetworkAccess468');
fs.mkdirSync(area,{recursive:true});
const result=path.join(area,process.argv[2]||'NATIVE468.json');
if(fs.existsSync(result))throw Error('Preserve previous result: '+result);
const {publicKey,privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const spki=publicKey.export({format:'der',type:'spki'}).toString('base64');
fs.writeFileSync(path.join(area,'TestAuthority468.cs'),'namespace SchoolManagement.Mobile; internal static class SchoolDirectoryAuthority449 { internal const string PublicKeySpkiBase64="'+spki+'"; }\n');
const now=Math.floor(Date.now()/1000),fixtures=[];
for(const [name,id,vpn,relay] of [['RELAYAAA','1',false,true],['VPNAAAAA','2',true,false],['LANAAAAA','3',false,false],['HINTAAAA','4',false,false],['BOTHAAAA','5',true,true]]){
 const school='SCH-'+name;
 const profile={version:1,schoolId:school,authorityId:'LAN435-'+id.repeat(32),localEndpoint:'https://10.254.246.'+id+':7443/api/sync',cloudEndpoint:relay?'https://school-relay.example.invalid/hybrid435/'+school+'/api/sync':'',certificateSha256:'a'.repeat(64),mode:'local-relay',...(vpn?{privateEndpoint:'https://100.72.68.'+id+':7443/api/sync'}:{})};
 function proof(expires){const payload=Buffer.from(JSON.stringify({protocol:1,purpose:'school-route',keyId:'school-routing-449',schoolId:school,revision:1,issuedAtUnix:now-120,expiresAtUnix:expires,profile}));return 'SCHR1.'+payload.toString('base64url')+'.'+crypto.sign('sha256',Buffer.concat([Buffer.from('SchoolRoute449\n'),payload]),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');}
 fixtures.push({profile,attestation:proof(now+3600),expired:proof(now-60)});
}
const fixturesPath=path.join(area,'TEST_FIXTURES468.json');fs.writeFileSync(fixturesPath,JSON.stringify({key:'ephemeral test authority; private key was never saved',fixtures},null,2));
const env={...process.env,DOTNET_CLI_HOME:path.join(root,'artifacts/ToolState435/dotnet'),NUGET_PACKAGES:path.join(root,'artifacts/ToolState435/nuget-packages'),DOTNET_CLI_UI_LANGUAGE:'en-US',DOTNET_NOLOGO:'1'};
const args=['run','--project',path.join(__dirname,'NetworkAccess468.csproj'),'-c','Release','-p:UseSharedCompilation=false','-p:NuGetAudit=false','--',fixturesPath,result];
const log=result+'.log',fd=fs.openSync(log,'wx'),child=cp.spawn('C:/Program Files/dotnet/dotnet.exe',args,{cwd:root,env,windowsHide:true,stdio:['ignore',fd,fd]});
child.on('error',e=>{throw e;});child.on('close',code=>{fs.closeSync(fd);console.log(fs.readFileSync(log,'utf8'));process.exitCode=code||0;});
