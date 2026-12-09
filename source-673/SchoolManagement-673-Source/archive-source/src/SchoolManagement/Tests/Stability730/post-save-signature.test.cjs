'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {host,background}=require('../LazyRecords725/records-host.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
// Reuse the existing independent native protocol oracle, without registering
// its separate test suite or replacing any production signature function.
const oracleSource=fs.readFileSync(path.join(__dirname,'../LazyRecords725/canonical-native.test.cjs'),'utf8');
const oracleStart=oracleSource.indexOf('function wellFormed('),oracleEnd=oracleSource.indexOf('function setRows(');
assert(oracleStart>=0&&oracleEnd>oracleStart);
const native=new Function('assert',oracleSource.slice(oracleStart,oracleEnd)+'\nreturn native;')(assert);

function fixture(t,count=513){
 const h=host(count,{scrambledIds:true}),w=h.root,L=w.SchoolLazyMedia723,R=w.SchoolLazyRecords725,n=native(h,{wide:true});
 w.__schoolLazyCanonical725=true;
 let worker=false;const reads={mainCanonical:0,workerCanonical:0,mainPages:0,workerPages:0,bodies:0};
 const canonical=w.SchoolAppHost.canonicalArray725,page=w.SchoolAppHost.readPage725,body=w.SchoolAppHost.readBlob723;
 w.SchoolAppHost.canonicalArray725=(...args)=>{reads[worker?'workerCanonical':'mainCanonical']++;return canonical(...args);};
 w.SchoolAppHost.readPage725=(...args)=>{reads[worker?'workerPages':'mainPages']++;return page(...args);};
 w.SchoolAppHost.readBlob723=(...args)=>{reads.bodies++;return body(...args);};
 const bg=background(h),Worker=w.Worker;
 w.Worker=class extends Worker{constructor(url){super(url);const Original=this.context.XMLHttpRequest;
  this.context.XMLHttpRequest=class extends Original{send(){const before=worker;worker=true;try{const address=this.address;
   if(address.pathname==='/__school_blob_signatures723'){this.status=200;this.responseText=w.SchoolAppHost.textProofBatch724(address.searchParams.get('generation'),Number(address.searchParams.get('after')),Number(address.searchParams.get('count')));return;}
   if(address.pathname==='/__school_canonical725'){this.status=200;this.responseText=w.SchoolAppHost.canonicalArray725(address.searchParams.get('generation'),address.searchParams.get('request'));return;}
   return super.send();
  }finally{worker=before;}}};
 }};
 t.after(()=>bg.api.stop());
 const reset=()=>{for(const key of Object.keys(reads))reads[key]=0;};
 const cross=value=>vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(value))+')',h.context);
 return {h,w,L,R,n,bg,reads,reset,cross,db:h.database};
}
async function prepared(t){const f=fixture(t);f.proof=await f.bg.api.signature367(f.db);assert.equal(f.w.adoptSignatureCandidate368(f.db,f.proof),true);f.reset();return f;}
function noMainReads(f){assert.equal(f.reads.mainCanonical,0,'A signature candidate must not rescan native canonical history on the UI');assert.equal(f.reads.bodies,0,'Candidate comparison must not materialize attachment bodies');}

test('runtime metadata uses the same signature omission policy on both sides of a lazy candidate',async t=>{
 const f=await prepared(t),hash=f.proof.hash;
 const edits=[
  db=>{db.v12.tenant={registered:true,revision:14,status:'Synthetic progress'};},
  db=>{db.settings.syncEnabled=true;db.settings.appVersion='synthetic730';db.settings.lastLocalChangeAt='synthetic-clock';},
  db=>{db.audit=[{id:'SYNTHETIC-AUDIT730'}];db._sync={revision:15};},
  db=>{db.users[0].lastLoginAt='synthetic-login';},
  db=>{db.monthlyAssessments[4].updatedAt='synthetic-edit-clock';},
  db=>{delete db.monthlyAssessments[4].updatedAt;delete db.users[0].lastLoginAt;delete db.v12.tenant;}
 ];
 for(const edit of edits){edit(f.db);assert.equal(f.w.adoptSignatureCandidate368(f.db,f.proof),true);assert.equal(f.h.signature(f.db),hash);noMainReads(f);}
 assert(f.reads.mainPages<=2,'Only the one dirty page and its prior image may need reading');
});

const businessEdits={
 'ordinary score':db=>{db.monthlyAssessments[130].score=730;},
 'nested business value':db=>{db.monthlyAssessments[130].nested.status='rejected';},
 'deleted field':db=>{delete db.monthlyAssessments[130].score;},
 'changed historical ID':db=>{db.monthlyAssessments[130].id='CHANGED730';},
 'deleted array slot':db=>{delete db.monthlyAssessments[130];},
 'explicit undefined slot':db=>{db.monthlyAssessments[130]=undefined;},
 'appended row':db=>{db.monthlyAssessments.push({id:'NEW730',score:9});},
 'truncated collection':db=>{db.monthlyAssessments.length=130;},
 'replaced collection':db=>{db.monthlyAssessments=[];},
 'new empty collection':db=>{db.additionalSchoolRows730=[];},
 'deleted empty collection':db=>{delete db.v12.operationLedger;}
};
for(const [label,edit] of Object.entries(businessEdits))test('old lazy proof rejects '+label+' without accepting a save counter',async t=>{
 const f=await prepared(t),before=f.L.stringify(f.proof.view);edit(f.db);
 assert.equal(f.w.adoptSignatureCandidate368(f.db,f.proof),false);noMainReads(f);assert.equal(f.L.stringify(f.proof.view),before);
 const current=await f.bg.api.signature367(f.db);
 // The serialized Worker input represents sparse/undefined entries as null.
 // Its hash can be exact while that changed raw view is still inadmissible.
 assert.equal(f.w.adoptSignatureCandidate368(f.db,current),!['deleted array slot','explicit undefined slot'].includes(label));assert.notEqual(current.hash,f.proof.hash);
});

test('same-value dirty rows remain verifiable without a whole history scan',async t=>{
 const f=await prepared(t),score=f.db.monthlyAssessments[130].score;f.db.monthlyAssessments[130].score=score;
 assert.equal(f.w.adoptSignatureCandidate368(f.db,f.proof),true);assert.equal(f.h.signature(f.db),f.proof.hash);noMainReads(f);
});

for(const change of ['sha','bytes','scope'])test('lazy media '+change+' changes reject the prior candidate without reading its body',async t=>{
 const f=await prepared(t),row=f.L.project(f.R.rawAt(f.db.monthlyAssessments,4));
 if(change==='sha')row.data={...row.data,$schoolLazyBlob723:'f'.repeat(64)};
 if(change==='bytes')row.data={...row.data,bytes:row.data.bytes+1};
 if(change==='scope')row.id='OTHER-MEDIA-OWNER730';
 f.db.monthlyAssessments[4]=f.L.hydrate(f.cross(row));
 assert.equal(f.w.adoptSignatureCandidate368(f.db,f.proof),false);noMainReads(f);
});

test('an identical candidate cannot cross a native document generation',async t=>{
 const f=await prepared(t);f.w.__schoolUiGeneration313='ANOTHER-NATIVE-DOCUMENT730';
 assert.throws(()=>f.w.adoptSignatureCandidate368(f.db,f.proof),error=>/LOCAL_(RECORD_PAGE|MEDIA)_UNAVAILABLE/.test(error.code));noMainReads(f);
});

test('untrusted worker path flags cannot omit a changed business value or poison the next signature',async t=>{
 const f=await prepared(t);f.db.monthlyAssessments[130].score=730;
 const forged={...f.proof,paths:[...f.proof.paths,['monthlyAssessments[].score',true]]};
 assert.equal(f.w.adoptSignatureCandidate368(f.db,forged),false);noMainReads(f);
 const actual=f.h.signature(f.db),fresh=await f.bg.api.signature367(f.db);
 assert.equal(actual,fresh.hash);assert.notEqual(actual,f.proof.hash);
});

function events(){const listeners=new Map();return{addEventListener(name,fn){listeners.set(name,[...(listeners.get(name)||[]),fn]);},dispatchEvent(event){for(const fn of listeners.get(event.type)||[])fn(event);return true;}};}
async function controller(t,{guardians=true}={}){
 const f=fixture(t),{h,w,L,db}=f,timers=new Set(),storage=new Map(),requests=[];
 const timeout=(fn,ms,...args)=>{const id=setTimeout(()=>{timers.delete(id);fn(...args);},ms);timers.add(id);return id;};
 Object.assign(w,events(),{db,currentUser:db.users[0],__schoolNativeHost:true,__schoolNativeSavePending:false,__schoolNativeSaveFailed:false,__schoolNativeInstallationId:'SYNTHETIC-DEVICE730',__workspaceEpoch:'SYNTHETIC-EPOCH730',__v113SessionPassword:'SyntheticPassword730',navigator:{onLine:true},performance,setTimeout:timeout,clearTimeout:id=>{timers.delete(id);clearTimeout(id);},setInterval:(fn,ms)=>{const id=setInterval(fn,ms);timers.add(id);return id;},clearInterval:id=>{timers.delete(id);clearInterval(id);},localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)}});
 w.document={...events(),readyState:'loading',hidden:false,getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],body:{appendChild(){}},createElement:()=>({style:{},dataset:{},setAttribute(){}})};
 w.MutationObserver=class{observe(){}disconnect(){}};w.CustomEvent=class{constructor(type,options={}){this.type=type;this.detail=options.detail;}};
 w.scheduler={postTask:fn=>new Promise(resolve=>timeout(()=>resolve(fn()),0))};
 db.settings.syncUrl='https://synthetic.invalid/api/sync';db.v12.tenant={registered:true,revision:1};
 for(const name of ['sync-provider-core412.js','sync-profile-core.js','erp-core.js','role-permissions292-core.js','academic-year-scope326.js','academic-structure292-core.js','academic-core.js','financial-year326-core.js','student-management292-core.js','year-closing292-core.js','invoice-sync-repair303.js'])h.load(name);
 w.SchoolYearClosing292Core.migrate(db);if(guardians)w.SchoolStudentManagement292Core.repairGuardianRelations(db,w.currentUser);
 const baseline=L.cloneJson(db),signature=h.signature(baseline),config=w.SchoolSyncProfileCore.config(db);
 db._localSync302=f.cross({...config,revision:1,signature,changes:[]});db._localSync302.baseDatabase=baseline;
 db._localSyncAck317=f.cross({version:1,schoolId:config.schoolId,endpoint:config.endpoint,operations:[],groups:[],history:[]});
 storage.set('school.auto.synced.'+config.endpoint+'|'+config.schoolId,signature);
 let writes=0;w.v139NativeSaveJson=w.v139NativeSavePrepared370=()=>{writes++;throw Error('Unexpected native write');};w.v139NativeSavePrepared370.supported=true;
 w.SchoolOfflineData={committed:async()=>{throw Error('No native save or ACK is supplied by this fixture');}};
 w.v1392SyncRequest=async(action,payload)=>{requests.push({action,database:payload.database?L.clone(payload.database):null});throw Object.assign(Error('Deliberate synthetic offline boundary'),{code:'NETWORK_TIMEOUT'});};
 h.load('admin-auto-sync.js');const api=w.SchoolAutoSync;
 t.after(()=>{api.pause();for(const id of timers){clearTimeout(id);clearInterval(id);}});
 // The mounted native baseline is prepared through the production lifecycle
 // before these tests exercise the independent after-save synchronization path.
 const known=await api.prepareBaseline730();assert.equal(known,api.baseline());assert(known&&api.ownsBaseline431(known.database));assert.notEqual(known.database,db);
 await api.warmSignature367(db);f.reset();
 return {...f,api,requests,writes:()=>writes,originalJournal:L.stringify(db._localSyncAck317)};
}

test('after-save sync prepares real business defaults on the Worker before computing dirty state',async t=>{
 const f=await controller(t,{guardians:false});assert.equal(await f.api.run(true),false);
 assert.deepEqual(f.requests.map(x=>x.action),['sync']);assert(Array.isArray(f.requests[0].database.studentGuardians292));
 assert(f.reads.workerCanonical>0);noMainReads(f);assert.equal(f.writes(),0);assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

test('a same-revision read-only head keeps status updates off the canonical UI read path',async t=>{
 const f=await controller(t);
 // This synthetic HEAD confirms no operations and supplies no native ACK.
 f.w.v1392SyncRequest=async action=>{assert.equal(action,'ping');f.requests.push({action});return f.cross({ok:true,schoolId:f.db.settings.schoolCode,revision:1});};
 assert.equal(await f.api.run(true),true);assert.deepEqual(f.requests.map(x=>x.action),['ping']);
 noMainReads(f);assert.equal(f.writes(),0);assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

test('a business edit while the Worker is preparing invalidates its candidate and is prepared again',async t=>{
 const f=await controller(t,{guardians:false}),original=f.bg.api.signature367;let attempts=0;
 f.bg.api.signature367=async database=>{const proof=await original(database);if(++attempts===1)f.db.monthlyAssessments[130].score=730;return proof;};
 assert.equal(await f.api.run(true),false);assert.equal(attempts,2);assert.deepEqual(f.requests.map(x=>x.action),['sync']);
 assert.equal(f.requests[0].database.monthlyAssessments[130].score,730);noMainReads(f);assert.equal(f.writes(),0);assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

for(const changed of ['actor','workspace','epoch','credential'])test('after-save Worker result cannot cross a changed '+changed,async t=>{
 const f=await controller(t,{guardians:false}),original=f.bg.api.signature367;let attempts=0;
 f.bg.api.signature367=async database=>{const proof=await original(database);attempts++;if(changed==='actor')f.w.currentUser={id:'OTHER730',username:'other',role:'admin',active:true};if(changed==='workspace')f.w.db=f.L.clone(f.db);if(changed==='epoch')f.w.__workspaceEpoch='OTHER-EPOCH730';if(changed==='credential')f.w.__v113SessionPassword='DifferentSyntheticPassword730';return proof;};
 assert.equal(await f.api.run(true),false);assert.equal(attempts,1);assert.deepEqual(f.requests,[]);noMainReads(f);assert.equal(f.writes(),0);assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

test('a failed capable Worker cannot trigger a synchronous full-school fallback or any write',async t=>{
 const f=await controller(t,{guardians:false});let attempts=0;
 f.bg.api.signature367=async()=>{attempts++;throw Object.assign(Error('Synthetic Worker unavailable'),{code:'WORKER_DIAGNOSTIC730'});};
 assert.equal(await f.api.run(true),false);assert.equal(attempts,1);assert.deepEqual(f.requests,[]);noMainReads(f);assert.equal(f.writes(),0);assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

for(const changed of ['epoch','credential'])test('a cached signature cannot cross an authority change during the initial UI yield: '+changed,async t=>{
 const f=await controller(t);
 f.w.scheduler.postTask=async fn=>{if(changed==='epoch')f.w.__workspaceEpoch='OTHER-YIELDED-EPOCH730';else f.w.__v113SessionPassword='DifferentYieldedPassword730';return fn();};
 assert.equal(await f.api.run(true),false);assert.deepEqual(f.requests,[]);noMainReads(f);assert.equal(f.writes(),0);assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

test('a host without Worker support retains its exact legacy signature path',async t=>{
 const f=await controller(t,{guardians:false});f.bg.api.stop();f.w.Worker=undefined;
 assert.equal(await f.api.run(true),false);assert.deepEqual(f.requests.map(x=>x.action),['sync']);assert(f.reads.mainCanonical>0);assert.equal(f.writes(),0);assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});
