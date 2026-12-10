'use strict';
// Administrative public-route changes only. No school database, account secret,
// publisher key or tunnel token is read. Existing LAN/VPN identities stay fixed.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),net=require('node:net');
const {canonicalProfile}=require('./vpn-route450.cjs');
const {resolvePublic,lookup:publicLookup,requestJson,budget}=require('./public-dns469.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function fail(code){const e=new Error(code);e.code=code;throw e;}
function safe(root,relative){const p=path.resolve(root,relative);if(!p.startsWith(path.resolve(root)+path.sep))fail('PUBLIC_PATH_OUTSIDE_INSTALLATION');for(let x=p;x!==path.dirname(x);x=path.dirname(x))if(fs.existsSync(x)&&fs.lstatSync(x).isSymbolicLink())fail('PUBLIC_LINKED_PATH');return p;}
function read(p,limit=16384){const s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>limit)fail('PUBLIC_METADATA_INVALID');return fs.readFileSync(p);}
function atomic(p,b){const t=p+'.469-'+crypto.randomUUID()+'.tmp',fd=fs.openSync(t,'wx',0o600);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(t,p);}
const bytes=o=>Buffer.from(JSON.stringify(o));
function origin(value,options={}){let u;try{u=new URL(typeof value==='string'?value.trim():'');}catch{fail('PUBLIC_HTTPS_ORIGIN_REQUIRED');}if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||u.port||net.isIP(u.hostname)||!u.hostname.includes('.')||/\.(?:local|internal|localhost)$/i.test(u.hostname)||/[^a-z0-9.-]/i.test(u.hostname)||!options.allowTemporary&&/(?:^|\.)(?:trycloudflare\.com|lhr\.life|localhost\.run|pinggy\.link|serveo\.net)$/i.test(u.hostname))fail('PUBLIC_STABLE_HTTPS_ORIGIN_REQUIRED');return u.origin;}
function expectOrigin(endpoint,options){if(Object.hasOwn(options,'expectedOrigin')&&origin(options.expectedOrigin,options)!==origin(new URL(endpoint).origin,options))fail('PUBLIC_ORIGIN_CHANGED');}
function context(root,school){root=path.resolve(root);if(!/^SCH-[A-Z2-9]{6,24}$/.test(school))fail('PUBLIC_SCHOOL_INVALID');const prefix=path.join('artifacts','LocalHost435',school,'bridge'),file=n=>safe(root,path.join(prefix,n));if(JSON.parse(read(safe(root,'artifacts/LocalHost435/selected-school.json'))).schoolId!==school)fail('PUBLIC_OTHER_SCHOOL');const release=JSON.parse(read(safe(root,'school-release.json')));if(['Setup','Sync'].some(k=>!Number.isSafeInteger(release.Components?.[k]?.Number)||release.Components[k].Number<24))fail('PUBLIC_GATEWAY_UPDATE_REQUIRED');const raw=read(file('school-connection.public.json')),profile=canonicalProfile(JSON.parse(raw),school);return{root,school,prefix,file,profile,raw,lock:file('public-route469.lock'),plan:file('public-route469.pending.json')};}
function config(c){const b=read(c.file('local-host.json')),v=JSON.parse(b);if(JSON.stringify(canonicalProfile(v.profile,c.school))!==JSON.stringify(c.profile)||v.listen!=='0.0.0.0:'+new URL(c.profile.localEndpoint).port)fail('PUBLIC_GATEWAY_PROFILE_MISMATCH');return{raw:b,value:v};}
function portNumber(value,cfg){const p=Number(value);if(!Number.isInteger(p)||p<1024||p>65535||[Number(new URL(cfg.profile.localEndpoint).port),Number(new URL(cfg.backend).port)].includes(p))fail('PUBLIC_SEPARATE_LOOPBACK_PORT_REQUIRED');return p;}
async function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(e=>e?reject(e):resolve(p));});});}
async function plan(root,school,address,port,options={}){const c=context(root,school);if(fs.existsSync(c.lock))fail('PUBLIC_RECOVERY_REQUIRED');const cfg=config(c),host=origin(address,options),selected=portNumber(port||cfg.value.publicListen?.split(':')[1]||await freePort(),cfg.value);const next=canonicalProfile({...c.profile,cloudEndpoint:host+'/hybrid435/'+school+'/api/sync'},school);const value={protocol:1,schoolId:school,createdAtUtc:new Date().toISOString(),sourceHash:hash(c.raw),configHash:hash(cfg.raw),profile:next,publicListen:'127.0.0.1:'+selected};atomic(c.plan,bytes(value));return{schoolId:school,stage:'PublicRoutePlanned',publicEndpoint:next.cloudEndpoint,tunnelHostname:new URL(host).hostname,tunnelService:'http://'+value.publicListen,phoneVpnRequired:false,ready:false,next:'Configure a stable named tunnel for this hostname and service on this PC, then enable and verify. No profile or database changed.'};}
async function probe(profile,options={}){
 const u=new URL(profile.cloudEndpoint);u.pathname='/hybrid435/'+profile.schoolId+'/identity';
 return new Promise((resolve,reject)=>{
  const timeout=budget(options.timeout,12000),controller=new AbortController();let settled=false,timer;
  const aborted=()=>finish(options.signal?.reason instanceof Error?options.signal.reason:Object.assign(Error('PUBLIC_IDENTITY_CANCELLED'),{code:'PUBLIC_IDENTITY_CANCELLED'}));
  function finish(error,value){if(settled)return;settled=true;clearTimeout(timer);options.signal?.removeEventListener('abort',aborted);if(error){controller.abort(error);reject(error);}else resolve(value);}
  if(options.signal?.aborted){aborted();return;}options.signal?.addEventListener('abort',aborted,{once:true});
  timer=setTimeout(()=>finish(Object.assign(Error('PUBLIC_IDENTITY_TIMEOUT'),{code:'PUBLIC_IDENTITY_TIMEOUT'})),timeout);
  Promise.resolve().then(()=>{if(settled)return;return(options.resolvePublic||resolvePublic)(u.hostname,{signal:controller.signal,timeout:Math.min(8000,timeout)});}).then(async ips=>{
   if(settled)return;
   const i=await requestJson(u,{lookup:publicLookup(ips),timeout,signal:controller.signal,prefix:'PUBLIC_IDENTITY',limit:12000,limitCode:'PUBLIC_IDENTITY_LIMIT',accept:'application/json',jsonType:true});
   if(settled)return;
   if(i.ok!==true||i.hybridProtocol!==435||i.schoolId!==profile.schoolId||i.authorityId!==profile.authorityId||i.role!=='relay'||i.backendReady!==true||i.cloudReplicaReady!==false||i.cloudEndpoint!==profile.cloudEndpoint||(i.privateEndpoint||'')!==(profile.privateEndpoint||''))fail('PUBLIC_IDENTITY_MISMATCH');
   finish(null,i);
  }).catch(error=>finish(error));
 });
}
async function reload(c,profile,options={}){if(options.reload)return options.reload(profile);const requestId=crypto.randomUUID(),profileHash=hash(bytes(profile)),request={protocol:2,schoolId:c.school,requestId,profileHash,createdAtUtc:new Date().toISOString()};atomic(c.file('route-reload450.request.json'),bytes(request));const wait=options.wait||(ms=>new Promise(r=>setTimeout(r,ms)));for(let i=0;i<40;i++){const p=c.file('route-reload450.result.json');if(fs.existsSync(p)){const r=JSON.parse(read(p));if(r.requestId===requestId&&r.schoolId===c.school&&r.profileHash===profileHash){if(r.state!=='Ready')fail('PUBLIC_GATEWAY_RELOAD_'+r.state);return;}}await wait(500);}fail('PUBLIC_GATEWAY_RELOAD_TIMEOUT');}
function targets(c,cfg,next,listen){const result=[{file:c.file('local-host.json'),after:bytes({...cfg.value,profile:next,publicListen:listen})},{file:c.file('school-connection.public.json'),after:bytes(next)}];const publicFile=safe(c.root,'Public/school-connection.public.json');if(JSON.stringify(canonicalProfile(JSON.parse(read(publicFile)),c.school))!==JSON.stringify(c.profile))fail('PUBLIC_PROFILE_COPY_MISMATCH');result.push({file:publicFile,after:bytes(next)});const seed=safe(c.root,'Public/school-provisioning449.public.json');if(fs.existsSync(seed)){const s=JSON.parse(read(seed));if(s.protocol!==1||s.schoolId!==c.school||s.reserved!==true||JSON.stringify(canonicalProfile(s.profile,c.school))!==JSON.stringify(c.profile))fail('PUBLIC_PROVISIONING_COPY_MISMATCH');result.push({file:seed,after:bytes({...s,profile:next})});}return result.map(x=>({...x,before:read(x.file)}));}
function entries(c,values){return values.map(v=>({relative:path.relative(c.root,v.file),before:v.before.toString('base64'),after:v.after.toString('base64'),afterHash:hash(v.after)}));}
function locked(c,journal){const fd=fs.openSync(c.lock,'wx',0o600);try{fs.writeFileSync(fd,bytes({protocol:1,schoolId:c.school,pid:process.pid,transactionId:path.basename(journal,'.json')}));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
async function restore(c,journal,receipt,options={}){
 const allowed=new Set([path.join(c.prefix,'local-host.json'),path.join(c.prefix,'school-connection.public.json'),'Public'+path.sep+'school-connection.public.json','Public'+path.sep+'school-provisioning449.public.json']);
 if(receipt.protocol!==1||receipt.schoolId!==c.school||!Array.isArray(receipt.entries)||receipt.entries.length<3||receipt.entries.length>4||new Set(receipt.entries.map(x=>x.relative)).size!==receipt.entries.length)fail('PUBLIC_JOURNAL_INVALID');
 const rows=receipt.entries.map(e=>{if(!allowed.has(e.relative)||typeof e.before!=='string'||typeof e.after!=='string'||e.before.length>24000||e.after.length>24000)fail('PUBLIC_JOURNAL_INVALID');const file=safe(c.root,e.relative),before=Buffer.from(e.before,'base64'),after=Buffer.from(e.after,'base64'),current=read(file);if(before.toString('base64')!==e.before||after.toString('base64')!==e.after||hash(after)!==e.afterHash)fail('PUBLIC_JOURNAL_INVALID');if(hash(current)!==hash(before)&&hash(current)!==hash(after))fail('PUBLIC_ROLLBACK_CONFLICT');return{file,before};});
 for(const x of rows.reverse())atomic(x.file,x.before);
 const profile=canonicalProfile(JSON.parse(read(c.file('school-connection.public.json'))),c.school);await reload(c,profile,options);receipt.state='RolledBack';receipt.completedAtUtc=new Date().toISOString();atomic(journal,bytes(receipt));fs.unlinkSync(c.lock);
}
// DNS and public TLS can take a short time after creating a named tunnel.
 // Retry only transient availability failures, never identity, trust or private DNS errors.
async function probeWithRetry(profile,options={}){
 const verify=options.probe||probe,wait=options.waitForPublic||((ms)=>new Promise(r=>setTimeout(r,ms)));
 const transient=new Set(['PUBLIC_DNS_NOT_READY','PUBLIC_DNS_TIMEOUT','PUBLIC_DNS_UNAVAILABLE','PUBLIC_IDENTITY_TIMEOUT','PUBLIC_IDENTITY_UNAVAILABLE','PUBLIC_IDENTITY_INCOMPLETE','ECONNRESET','ECONNREFUSED','ETIMEDOUT','EAI_AGAIN']);
 const attempts=options.retryPublic===true?3:1;
 for(let i=0;i<attempts;i++){
  if(options.signal?.aborted)throw options.signal.reason||Object.assign(Error('PUBLIC_IDENTITY_CANCELLED'),{code:'PUBLIC_IDENTITY_CANCELLED'});
  try{return await verify(profile,options);}catch(e){
   if(i+1===attempts||!transient.has(e.code||e.message)||options.signal?.aborted)throw e;
   await wait(2000*(i+1));
  }
 }
}
async function enable(root,school,options={}){
 const c=context(root,school);if(fs.existsSync(c.lock))fail('PUBLIC_RECOVERY_REQUIRED');const p=JSON.parse(read(c.plan)),cfg=config(c),age=Date.now()-Date.parse(p.createdAtUtc);
 if(p.protocol!==1||p.schoolId!==school||!Number.isFinite(age)||age< -10000||age>86400000||p.sourceHash!==hash(c.raw)||p.configHash!==hash(cfg.raw))fail('PUBLIC_PLAN_STALE');
 const next=canonicalProfile(p.profile,school);origin(new URL(next.cloudEndpoint).origin,options);expectOrigin(next.cloudEndpoint,options);
 for(const k of ['schoolId','authorityId','localEndpoint','certificateSha256','version','mode','privateEndpoint'])if(next[k]!==c.profile[k])fail('PUBLIC_IDENTITY_CHANGED');
 const listen='127.0.0.1:'+portNumber(String(p.publicListen).split(':')[1],cfg.value);if(listen!==p.publicListen)fail('PUBLIC_LISTENER_INVALID');
 const values=targets(c,cfg,next,listen),history=c.file('public-route469-history');fs.mkdirSync(history,{recursive:true});const transactionId=crypto.randomUUID(),journal=safe(c.root,path.join(c.prefix,'public-route469-history',transactionId+'.json'));
 const receipt={protocol:1,schoolId:school,transactionId,createdAtUtc:new Date().toISOString(),state:'Prepared',entries:entries(c,values)};
 atomic(journal,bytes(receipt));locked(c,journal);
 try{
  for(const v of values){if(hash(read(v.file))!==hash(v.before))fail('PUBLIC_PROFILE_CHANGED_DURING_COMMIT');(options.write||atomic)(v.file,v.after);}
  await reload(c,next,options);await probeWithRetry(next,options);
  for(const v of values)if(hash(read(v.file))!==hash(v.after))fail('PUBLIC_PROFILE_CHANGED_DURING_PROBE');
  receipt.state='Committed';receipt.completedAtUtc=new Date().toISOString();atomic(journal,bytes(receipt));fs.unlinkSync(c.lock);
  return{schoolId:school,stage:'PublicRouteVerified',publicEndpoint:next.cloudEndpoint,phoneVpnRequired:false,publicDirectoryConfirmed:false,transactionId};
 }catch(e){try{await restore(c,journal,receipt,options);}catch(rollback){receipt.state='NeedsReview';receipt.failureCode=e.code||e.message;receipt.rollbackFailure=rollback.code||rollback.message;atomic(journal,bytes(receipt));}throw e;}
}
async function recover(root,school,options={}){const c=context(root,school),lock=JSON.parse(read(c.lock));if(lock.protocol!==1||lock.schoolId!==school||!Number.isSafeInteger(lock.pid)||!/^[a-f0-9-]{36}$/.test(lock.transactionId))fail('PUBLIC_LOCK_INVALID');if(lock.pid!==process.pid){let alive=true;try{process.kill(lock.pid,0);}catch(e){if(e.code==='ESRCH')alive=false;else throw e;}if(alive)fail('PUBLIC_CHANGE_STILL_RUNNING');}const journal=c.file(path.join('public-route469-history',lock.transactionId+'.json')),receipt=JSON.parse(read(journal,128*1024));await restore(c,journal,receipt,options);return{schoolId:school,stage:'PreviousPublicRouteRestored'};}
async function check(root,school,options={}){const c=context(root,school);if(fs.existsSync(c.lock))fail('PUBLIC_RECOVERY_REQUIRED');if(!c.profile.cloudEndpoint)fail('PUBLIC_ROUTE_NOT_CONFIGURED');expectOrigin(c.profile.cloudEndpoint,options);await(options.probe||probe)(c.profile,options);return{schoolId:school,stage:'PublicRouteVerified',publicEndpoint:c.profile.cloudEndpoint,phoneVpnRequired:false};}
module.exports={origin,plan,enable,recover,check,probe};
if(require.main===module){const[action,root,school,address,port]=process.argv.slice(2);const expected=address===undefined?{}:{expectedOrigin:address};const fn={plan:()=>plan(root,school,address,port),enable:()=>enable(root,school,{...expected,retryPublic:true}),check:()=>check(root,school,expected),recover:()=>recover(root,school)}[action];if(!fn||!root||!school){console.error('PUBLIC_ARGUMENTS_INVALID');process.exitCode=1;}else fn().then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.code||e.message);process.exitCode=1;});}
