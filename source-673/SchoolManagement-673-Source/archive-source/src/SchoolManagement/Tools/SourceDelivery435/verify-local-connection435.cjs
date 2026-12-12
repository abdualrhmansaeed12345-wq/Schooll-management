'use strict';
// Live, read-only check of the paired certificate, identity, backend and school registration.
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),tls=require('node:tls'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
function inside(relative){const p=path.resolve(root,relative);if(!p.startsWith(root+path.sep))throw Error('Path outside project');let cursor=root;for(const name of path.relative(root,p).split(path.sep)){cursor=path.join(cursor,name);if(fs.existsSync(cursor)&&fs.lstatSync(cursor).isSymbolicLink())throw Error('Linked path rejected');}return p;}
(async()=>{
 const args=process.argv.slice(2),hostLocal=args.includes('--host-local'),paths=args.filter(x=>x!=='--host-local');
 if(args.filter(x=>x==='--host-local').length>1||paths.length>1||paths.some(x=>x.startsWith('--')))throw Error('Usage: verify-local-connection435.cjs [profile.json] [--host-local]');
 const profilePath=inside(paths[0]||'school-connection.public.json');const p=JSON.parse(fs.readFileSync(profilePath,'utf8').replace(/^\uFEFF/,''));
 assert.match(p.schoolId,/^SCH-[A-Z2-9]{6,24}$/);assert.match(p.certificateSha256,/^[a-f0-9]{64}$/);assert.equal(p.mode,'local-relay');
 const host=inside('artifacts/LocalHost435/'+p.schoolId),pem=fs.readFileSync(path.join(host,'bridge/server-cert.pem')),cert=new crypto.X509Certificate(pem);
 assert.equal(crypto.createHash('sha256').update(cert.raw).digest('hex'),p.certificateSha256);const u=new URL(p.localEndpoint);assert.equal(u.protocol,'https:');assert.equal(u.pathname,'/api/sync');assert(cert.checkIP(u.hostname));
 // A wildcard gateway can survive a DHCP change. A legacy LAN-only
 // listener must still be checked on its exact configured address.
 let connectionHost=u.hostname;
 if(hostLocal){
   const config=inside('artifacts/LocalHost435/'+p.schoolId+'/bridge/local-host.json');
   const listen=fs.existsSync(config)?JSON.parse(fs.readFileSync(config,'utf8').replace(/^\uFEFF/,'')).listen:null;
   if(listen!==u.host)connectionHost='127.0.0.1';
 }
 function request(url,body){return new Promise((resolve,reject)=>{const start=performance.now(),raw=body?JSON.stringify(body):'',connection=new URL(url);
  // Only the TCP destination changes. Host, certificate SAN and pin
  // remain bound to the original paired endpoint for every request.
  connection.hostname=connectionHost;
  const req=https.request(connection,{method:body?'POST':'GET',ca:pem,rejectUnauthorized:true,checkServerIdentity:(_h,c)=>tls.checkServerIdentity(u.hostname,c)||(crypto.createHash('sha256').update(c.raw).digest('hex')!==p.certificateSha256?Error('Certificate pin mismatch'):undefined),headers:{'Host':url.host,'Content-Type':'application/json',...(body?{'Content-Length':Buffer.byteLength(raw)}:{})},signal:AbortSignal.timeout(12000)},res=>{const parts=[];let size=0;res.on('data',b=>{size+=b.length;if(size>65536)res.destroy(Error('Response too large'));else parts.push(b)});res.on('error',reject);res.on('end',()=>{try{resolve({status:res.statusCode,ms:Math.round(performance.now()-start),body:JSON.parse(Buffer.concat(parts).toString('utf8'))})}catch{reject(Error('Invalid JSON response'))}});});req.on('error',reject);req.end(raw);});}
 const identity=await request(new URL('/hybrid435/identity',u));assert.equal(identity.status,200);assert.equal(identity.body.schoolId,p.schoolId);assert.equal(identity.body.authorityId,p.authorityId);assert.equal(identity.body.backendReady,true);
 const health=await request(u,{action:'health'});assert.equal(health.status,200);assert.equal(health.body.ok,true);assert.equal(health.body.status,'READY');
 const route=await request(u,{action:'account_route',schoolId:p.schoolId});const registered=route.status===200&&route.body.ok===true&&route.body.schoolId===p.schoolId;
 if(!registered)assert.equal(route.body.code,'SCHOOL_NOT_REGISTERED');
 const result={checkedUtc:new Date().toISOString(),schoolId:p.schoolId,localEndpoint:p.localEndpoint,connectionHost,lanReachabilityTested:connectionHost!=='127.0.0.1',certificateVerified:true,hostnameVerified:true,identityVerified:true,backendReady:true,healthStatus:health.status,healthMs:health.ms,schoolRegistered:registered,routeCode:route.body.code||'',appPairingChecked:false,phoneTested:false,passwordsSent:false};
 fs.mkdirSync(inside('artifacts/Connection435'),{recursive:true});fs.writeFileSync(inside('artifacts/Connection435/LIVE_CHECK.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
})().catch(e=>{console.error(JSON.stringify({ok:false,code:e.code||e.name,message:String(e.message).slice(0,350)}));process.exitCode=1;});
