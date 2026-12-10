'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto'),{test}=require('node:test'),assert=require('node:assert/strict');
const root=path.resolve(process.env.SCHOOL_SOURCE515||path.join(__dirname,'../qa515-source'));
const F=require(path.join(root,'Tests/StaffSync509/fixture.cjs')),D=F.D,copy=structuredClone;
async function environment(options={}){
 const c=F.nativeRules().context,storage=new Map(),disk=[],userWrites=[],listeners=new Map();
 const endpoint='https://synthetic515.invalid/api/sync',base=F.fixture(),schoolId=base.settings.schoolCode;
 base.settings.syncUrl=endpoint;base.v12.tenant={...(base.v12.tenant||{}),registered:true,revision:1};
 const document=require(path.join(root,'Tests/ProfileEdits512/fixture.cjs')).dom().document;document.hidden=false;
 document.addEventListener=(name,fn)=>{const a=listeners.get(name)||[];a.push(fn);listeners.set(name,a);};
 document.dispatchEvent=ev=>{for(const fn of listeners.get(ev.type)||[])fn(ev);return true;};
 let sequence=0;const local=copy(base);
 Object.assign(c,{document,db:local,currentUser:local.users[0],crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,structuredClone,console,Date,performance,queueMicrotask,navigator:{onLine:true},addEventListener(){},CustomEvent:class{constructor(type,options={}){this.type=type;this.detail=options.detail;}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},__workspaceEpoch:'SYNTHETIC-COORDINATOR515',__schoolNativeHost:true,__schoolNativeInstallationId:'DEVICE-COORDINATOR515',__schoolNativeSaveGeneration:0,__schoolNativeSaveSeq:0,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},SchoolSyncProfileCore:{config:d=>({endpoint:d.settings.syncUrl,schoolId:d.settings.schoolCode,token:''}),schoolValid:()=>true,assertResponse:({database},cfg)=>{if(database.settings.schoolCode!==cfg.schoolId)throw Object.assign(Error('wrong school'),{code:'SCHOOL_MISMATCH'});}}});
 const load=n=>vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw',n+'.js'),'utf8'),c,{filename:n+'.js'});
 for(const n of ['sync-merge','sync-conflict305-core','sync-issue415-core','admin-auto-sync','sync-ack317'])load(n);
 const api=c.SchoolAutoSync,A=c.SchoolSyncAck317;api.rememberLogin(base,1,{endpoint,schoolId});
 c.v139NativeSaveJson=json=>{sequence++;Object.assign(c,{__schoolNativeSaveGeneration:sequence,__schoolNativeSaveSeq:sequence,__schoolNativeSaveDispatchedGeneration:sequence,__schoolNativeSavePending:true,__schoolNativeSaveFailed:false});disk.push(JSON.parse(api.prepareLocalJson(json)));return true;};
 c.SchoolOfflineData={committed:async()=>{if(options.failCommit)throw Object.assign(Error('Synthetic disk write failure'),{code:'LOCAL_SAVE_FAILED'});c.__schoolNativeSavePending=false;c.__schoolNativeSaveFailed=false;c.__schoolNativeSaveAck={ok:true,current:true,generation:c.__schoolNativeSaveGeneration,seq:c.__schoolNativeSaveSeq};}};
 c.saveDb=()=>{c.SchoolLocalValidation512.beforeWrite(c.db);userWrites.push(copy(c.db));return true;};
 for(const n of ['local-business-rules512','local-validation512-core','local-validation512'])load(n);
 return{c,base,api,A,endpoint,schoolId,disk,userWrites,load,fire:()=>document.dispatchEvent(new c.CustomEvent('school-sync-applied'))};
}
test('caller-supplied checkpoint cannot mint an acknowledged validation proof',async()=>{
 const e=await environment();const remote=copy(e.base),context={database:e.c.db,user:e.c.currentUser,schoolId:e.schoolId,endpoint:e.endpoint,predicted:copy(e.c.db),journal317:{}};
 assert.equal(e.A.checkpointProjection515(context,remote,2),null);assert.equal(e.api.acknowledgedCheckpoint515(),null);
});
for(const failure of [false,true])test('real journal and coordinator '+(failure?'never publish a projection after disk failure':'publish only a committed earlier ACK and preserve the next saved edit'),async()=>{
 const e=await environment({failCommit:failure}),{c,A,api}=e;
 c.db.staff[0].phone='A515';assert.equal(c.saveDb('First saved operation'),true);const first=copy(c.db);
 const journal=await A.createJournal(e.endpoint,{schoolId:e.schoolId,deviceId:c.__schoolNativeInstallationId,username:c.currentUser.username},api.baseline(),first);
 c.db._localSyncAck317=journal;
 // Model server receipts already validated by a prior delivery/status step.
 // The current request still uses the real journal predictor, full pull,
 // coordinator, SQLite-commit boundary and private proof mechanism.
 for(const op of journal.operations)Object.assign(op,{status:'Acknowledged',serverRevision:2,serverPhase:'Applied',receivedByServer:true});
 const wires=copy(journal.operations.map(A.wireOperation));
 c.db.staff[0].phone='B515';assert.equal(c.saveDb('Second saved operation before ACK checkpoint'),true);
 const remote=copy(first);remote.v12.tenant.revision=2;
 const raw=async(endpoint,packet)=>{
  assert.equal(endpoint,e.endpoint);
  if(packet.action==='health')return{ok:true,syncUsageMetadataVersion:1,syncPayloadFragmentVersion:1};
  if(packet.action==='sync_pull')return{ok:true,schoolId:e.schoolId,deltaFrom:packet.after,revision:2,serverRevision:2,hasMore:false,changes:packet.after===2?[]:D.diff(e.base,remote)};
  if(packet.action==='sync_status')return{ok:true,schoolId:e.schoolId,operations:packet.operationIds.map(id=>{const op=journal.operations.find(o=>o.operationId===id);return{operationId:id,status:'Applied',phase:'Applied',revision:2,payloadHash:op.payloadHash};})};
  throw Error('Unexpected synthetic network request '+packet.action);
 };
 const perform=()=>A.request(e.endpoint,{action:'sync',schoolId:e.schoolId,deviceId:c.__schoolNativeInstallationId,username:c.currentUser.username,database:first},api.baseline(),raw);
 if(failure){await assert.rejects(perform);assert.equal(api.acknowledgedCheckpoint515(),null);assert.equal(api.baseline().revision,1);}
 else{
  await perform();assert.ok(api.acknowledgedCheckpoint515(),'Private projection exists only after commit');
  assert.equal(c.SchoolLocalValidation512.state().reviewRequired,false);assert.equal(c.db.staff[0].phone,'B515');
  c.db.staff[0].phone='C515';assert.equal(c.saveDb('Third save no logout'),true);assert.equal(e.userWrites.length,3);
  e.fire();assert.equal(c.SchoolLocalValidation512.state().reviewRequired,false);
 }
 assert.deepEqual(copy(journal.operations.map(A.wireOperation)),wires,'Wire IDs and payloads remain unchanged');
 assert.deepEqual(copy(c.db.invoices),copy(e.base.invoices),'Historical financial records unchanged');
});
