'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),crypto=require('crypto');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const helper=fs.readFileSync(path.join(raw,'school-provisioning449.js'),'utf8');
const identity=fs.readFileSync(path.join(raw,'school-identity.js'),'utf8');
const html=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const startupIntegrity723=html.match(/<script id="school-startup-integrity723">([\s\S]*?)<\/script>/)[1];
const begin=html.indexOf('function loadDb(){'),end=html.indexOf('function saveDb(',begin);
assert(begin>=0&&end>begin,'real loadDb source must be available');const loader=html.slice(begin,end);
const passed=[];function check(name,f){f();passed.push(name);console.log('PASS '+name);}
const school='SCH-QAAAAAAAAB22',other='SCH-QABBBBBBBB22';
const fresh=()=>({settings:{firstRunSetupRequired:true},v12:{tenant:{}},users:[],students:[],staff:[],invoices:[],payments:[],grades:[],attendance:[]});
function context(id=school){
 const values=new Map(),events=[],state={saved:0,released:0};
 const w={crypto:crypto.webcrypto,__schoolNativeHost:true,__schoolDesktopHost:true,__workspaceEpoch:'epoch-449',__schoolUiGeneration313:17,
  __schoolStartupIntegrity723:true,__schoolStartupWorkspace723:{version:1,generation:17,hasSnapshot:false,pristine:true,schoolId:'',isDemo:false},
  __workspaceSchool:'',__workspaceDemo:false,__workspaceOfficialLocked:false,__workspaceRecovery290:'',__schoolNativeDeviceCode:'DEVICE-QA',
  __schoolPreparedSetup449:{protocol:1,schoolId:id,ownerKeyFingerprint:'a'.repeat(64),pristine:true,workspaceEpoch:'epoch-449',documentGeneration:17,
   profile:{version:1,schoolId:id,authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://10.80.71.62:7463/api/sync',cloudEndpoint:'',certificateSha256:'a'.repeat(64),mode:'local-relay'}},
  localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)},
  addEventListener(){},setTimeout(){return 1;},setInterval(){return 1;},clearTimeout(){},clearInterval(){},
  v139NativeDatabaseJson:()=>'',v139ReleaseStartup447(){state.released++;},v139EnsureStartup447(){},v139NativeSaveDatabase403(){state.saved++;return true;}};
 const d={readyState:'loading',addEventListener(name,fn){events.push({name,fn});},querySelector(){return null;},getElementById(){return null;}};
 const c=vm.createContext({window:w,document:d,localStorage:w.localStorage,URL,Uint8Array,console,DB_KEY:'test-db',normalize:x=>x||fresh(),defaultDb:fresh,
  queueMicrotask:fn=>events.push({name:'microtask',fn}),setTimeout:()=>1,setInterval:()=>1,clearTimeout(){},clearInterval(){}});
 vm.runInContext(helper,c);vm.runInContext(startupIntegrity723,c);vm.runInContext(loader,c);
 return {w,c,values,events,state,load(){const data=vm.runInContext('loadDb()',c);w.db=data;return data;},fire(){for(const e of events.splice(0))e.fn();}};
}
check('fresh installer code survives existing identity normalizer',()=>{
 const c=context();c.values.set('school.v1393.fixed-identity',JSON.stringify({schoolCode:other,securityCode:'stale-credential-qa-only'}));
 const d=c.load();assert.equal(d.settings.schoolCode,school);assert.equal(d.v12.tenant.schoolId,school);assert.equal(d.settings.autoSync,false);
 assert.match(d.settings.syncToken,/^SK-[A-Z2-9]{12}-[A-Z2-9]{12}$/);const before=d.settings.syncToken;
 vm.runInContext(identity,c.c);const result=c.w.SchoolIdentity.ensure(d);assert.equal(result.schoolCode,school);assert.equal(result.securityCode,before);
 assert.equal(c.w.__schoolPreparedSetup449.pristine,false);c.fire();assert.equal(c.state.saved,1);assert.equal(d.users.length,0);
});
check('independent installs retain distinct codes and credentials',()=>{
 const a=context(),b=context(other),ad=a.load(),bd=b.load();assert.notEqual(ad.settings.schoolCode,bd.settings.schoolCode);assert.notEqual(ad.settings.syncToken,bd.settings.syncToken);
});
check('repeated apply does not regenerate the reserved identity or token',()=>{
 const c=context(),d=c.load(),before=JSON.stringify(d);assert.equal(c.w.SchoolProvisioning449.applyPristine(d),false);assert.equal(JSON.stringify(d),before);
});
check('existing native database is preserved even with a stale pristine marker',()=>{
 const c=context(),existing=fresh();existing.settings.schoolCode=other;existing.users=[{id:'QA-EXISTING',username:'manager'}];c.w.v139NativeDatabaseJson=()=>JSON.stringify(existing);
 c.w.__schoolStartupWorkspace723={version:1,generation:17,hasSnapshot:true,pristine:false,schoolId:other,isDemo:false};
 const d=c.load();assert.equal(JSON.stringify(d),JSON.stringify(existing));assert.equal(c.values.size,0);assert.equal(c.w.__schoolPreparedSetup449.pristine,true);
});
check('new native provisioning preserves but does not mount another school from the browser cache',()=>{
 const c=context(),existing=fresh();existing.settings.schoolCode=other;const original=JSON.stringify(existing);c.values.set('test-db',original);
 assert.equal(c.load().settings.schoolCode,school);assert.equal(c.values.get('test-db'),original);
});
for(const [name,mutate] of [
 ['workspace changed',c=>c.w.__workspaceEpoch='another-epoch'],
 ['document changed',c=>c.w.__schoolUiGeneration313=18],
 ['official session',c=>c.w.__workspaceOfficialLocked=true],
 ['demo session',c=>c.w.__workspaceDemo=true],
 ['recovery session',c=>c.w.__workspaceRecovery290='recover-existing'],
 ['different selected school',c=>c.w.__workspaceSchool=other],
 ['wrong profile school',c=>c.w.__schoolPreparedSetup449.profile.schoolId=other],
 ['malformed certificate pin',c=>c.w.__schoolPreparedSetup449.profile.certificateSha256='invalid'],
 ['public untrusted primary',c=>c.w.__schoolPreparedSetup449.profile.localEndpoint='https://203.0.113.8:7463/api/sync']
])check('fresh load refuses '+name+' and blocks writes',()=>{
 const c=context();mutate(c);let d;try{d=c.load();}catch(error){assert(c.w.__schoolStartupFailure723);}
 assert(c.w.__schoolProvisioningError449||c.w.__schoolStartupFailure723);assert(c.w.__schoolBaselineError428);assert.equal(c.w.__schoolNativeSaveFailed,true);
 if(d)assert.equal(d.settings.schoolCode,undefined);c.fire();assert.equal(c.state.saved,0);assert.equal(c.values.size,0);
});
for(const [name,mutate] of [
 ['account',d=>d.users.push({id:'QA-EXISTING'})],['pending operation',d=>d._localSyncAck317={operations:[{id:'QA-PENDING'}]}],
 ['existing synchronization base',d=>d._localSync302={base:{users:[]}}],['registered tenant',d=>d.v12.tenant.registered=true]
])check('defensive seed rejects '+name+' without mutation',()=>{
 const c=context(),d=fresh();mutate(d);const before=JSON.stringify(d);assert.throws(()=>c.w.SchoolProvisioning449.applyPristine(d));assert.equal(JSON.stringify(d),before);assert.equal(c.values.size,0);
});
check('failed optional cache write retains native authoritative identity',()=>{
 const c=context();c.w.localStorage.setItem=()=>{throw Error('QA quota');};const d=c.load();assert.equal(d.settings.schoolCode,school);assert(c.w.__schoolProvisioningCacheWarning449);assert(!c.w.__schoolBaselineError428);c.fire();assert.equal(c.state.saved,1);
});
check('generic clients without a prepared installer keep existing startup behavior',()=>{
 const c=context();delete c.w.__schoolPreparedSetup449;const d=c.load();assert.equal(d.settings.schoolCode,undefined);assert.equal(c.values.size,0);assert(!c.w.__schoolProvisioningError449);c.fire();assert.equal(c.state.saved,1);
});
check('module is available before entry and identity startup scripts',()=>{
 const p=html.indexOf('src="school-provisioning449.js"');assert(p>0);assert(p<html.indexOf('src="entry-bootstrap.js"'));assert(p<html.indexOf('src="school-identity.js"'));
});
function localContext(){
 const c=context();
 const lan=c.w.__schoolPreparedSetup449;
 delete c.w.__schoolPreparedSetup449;
 c.w.__schoolLocalIdentity744={protocol:1,schoolId:lan.schoolId,mode:'local-only',pristine:true,workspaceEpoch:lan.workspaceEpoch,documentGeneration:lan.documentGeneration};
 return c;
}
check('offline first start saves the approved school with no sync endpoint',()=>{
 const c=localContext(),d=c.load();
 assert.equal(d.settings.schoolCode,school);assert.equal(d.v12.tenant.schoolId,school);assert.equal(d.v12.tenant.registered,false);
 assert.equal(d.settings.autoSync,false);assert.equal(d.settings.syncV6.endpoint,'');assert.equal(d.settings.syncApiUrl,'');assert.equal(d.v12.tenant.endpoint,'');
 vm.runInContext(identity,c.c);assert.equal(c.w.SchoolIdentity.ensure(d).schoolCode,school);
 assert.equal(c.w.SchoolProvisioning449.applyPristine(d),false);assert.equal(c.w.SchoolProvisioning449.preparedLocalWorkspace(d,school),false);
 c.fire();assert.equal(c.state.saved,1);
});
for(const [name,mutate] of [
 ['demo',c=>c.w.__workspaceDemo=true],['epoch',c=>c.w.__workspaceEpoch='stale'],
 ['another school',c=>c.w.__workspaceSchool=other],['pending operations',(_,d)=>d._localSyncAck317={operations:[{id:'pending'}]}]
])check('offline seed preserves existing state for '+name,()=>{
 const c=localContext(),d=fresh();mutate(c,d);const old=JSON.stringify(d);
 assert.throws(()=>c.w.SchoolProvisioning449.applyPristine(d));assert.equal(JSON.stringify(d),old);assert.equal(c.values.size,0);
});
const result={ok:true,checks:passed.length,passed};if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({ok:true,checks:passed.length}));
