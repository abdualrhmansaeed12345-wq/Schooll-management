'use strict';
// Full coordinator, staged Worker, canonical proofs and merge implementation.
// Only server responses/native durability are controlled synthetic boundaries.
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,deferred}=require('./cold-baseline-fixture.cjs');
const turn=()=>new Promise(resolve=>setImmediate(resolve));

async function school(t){
 const f=fixture(t,{count:129}),{w,db,api}=f,writes=[],requests=[];
 w.currentUser=db.users[0];w.__v113SessionPassword='SyntheticLocalFirst730';
 w.navigator.onLine=true;db.settings.syncEnabled=true;
 db._localSyncAck317.operations=[];db._localSyncAck317.groups=[];
 db._localSyncAck317.history=[f.cross({operationId:'SYNTHETIC-HISTORY730',payloadHash:'b'.repeat(64),status:'Acknowledged'})];
 const known=await api.prepareBaseline730();
 f.storage.set('school.auto.synced.'+f.config.endpoint+'|'+f.config.schoolId,known.signature);
 await api.warmSignature367(db);
 w.__schoolNativeSaveGeneration=1;w.__schoolNativeSaveSeq=1;w.__schoolNativeSaveDispatchedGeneration=1;
 w.__schoolNativeSaveAck={ok:true,current:true,generation:1,seq:1};
 // Retain actual Worker serialization while supplying the native commit ACK.
 w.v139NativeSavePrepared370.supported=false;
 w.v139NativeSaveJson=json=>{
  writes.push(JSON.parse(api.prepareLocalJson(json)));
  w.__schoolNativeSaveGeneration++;w.__schoolNativeSaveSeq++;
  w.__schoolNativeSaveDispatchedGeneration=w.__schoolNativeSaveGeneration;
  w.__schoolNativeSavePending=true;w.__schoolNativeSaveFailed=false;
  return true;
 };
 let commitError=null,commitHook=null;
 w.SchoolOfflineData.committed=async()=>{
  await commitHook?.();
  if(commitError){w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=true;throw commitError;}
  w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=false;
  w.__schoolNativeSaveAck={ok:true,current:true,generation:w.__schoolNativeSaveGeneration,seq:w.__schoolNativeSaveSeq};return true;
 };
 let respond=async()=>{throw Error('Unexpected synthetic server request');};
 w.v1392SyncRequest=(action,payload)=>api.transport(action,payload,async()=>{
  requests.push({action,payload});return respond(action,payload);
 });
 const originalJournal=f.L.stringify(db._localSyncAck317);
 const remote=f.L.cloneJson(known.database);remote.settings.schoolName='Synthetic server school730';
 function blockResult(method){
  const entered=deferred(),released=deferred(),original=f.bg.api[method];let calls=0;
  f.bg.api[method]=async(...args)=>{const result=await original(...args);if(++calls===1){entered.resolve(result);await released.promise;}return result;};
  return{entered:entered.promise,release:()=>released.resolve(),calls:()=>calls};
 }
 return {...f,known,remote,writes,requests,originalJournal,blockResult,
  respond:fn=>respond=fn,commitError:error=>commitError=error,commitHook:hook=>commitHook=hook};
}

for(const held of ['receive400','snapshot368'])test('foreground local durability completes while Pull '+held+' is suspended, then rebases later edits',async t=>{
 const f=await school(t),{api,w,db}=f,gate=f.blockResult(held);
 f.respond(async action=>action==='ping'?{ok:true,schoolId:f.config.schoolId,revision:18}:
  action==='pull'?{ok:true,schoolId:f.config.schoolId,revision:18,database:f.remote}:Promise.reject(Error('Unexpected action '+action)));
 let syncSettled=false,releaseLocal=null;
 const syncing=api.run(true).finally(()=>{syncSettled=true;});
 await gate.entered;
 const holding=api.holdLocalWrites402().then(release=>{releaseLocal=release;return release;});
 try{
  await turn();await turn();
  assert.equal(typeof releaseLocal,'function','Read-only background preparation must not own the foreground local-write lease');
  db.students[0].name='Newest locally durable pupil730';
  db._localSyncAck317.operations.push(f.cross({operationId:'SYNTHETIC-LOCAL730',payloadHash:'c'.repeat(64),status:'Pending'}));
  const proof=await api.commitLocal327(()=>api.saveLocal370(db),true);
  assert(proof,'Only the matching native durability ACK permits completion');
  assert.equal(syncSettled,false,'The server merge remains suspended during local commit');
  assert.equal(f.writes.at(-1).students[0].name,'Newest locally durable pupil730');
  assert.equal(f.writes.at(-1)._localSyncAck317.operations[0].operationId,'SYNTHETIC-LOCAL730');
  assert.equal(w.__schoolNativeSavePending,false);
  releaseLocal();releaseLocal=null;gate.release();
  assert.equal(await syncing,false,'The newer original still awaits a real server ACK');
  assert.equal(db.students[0].name,'Newest locally durable pupil730');
  assert.equal(db.settings.schoolName,'Synthetic server school730');
  assert.equal(db._localSyncAck317.operations[0].status,'Pending');
  assert.equal(db._localSyncAck317.operations[0].payloadHash,'c'.repeat(64));
  assert.equal(db._localSyncAck317.history[0].operationId,'SYNTHETIC-HISTORY730');
  assert.equal(api.baseline().database.students[0].name,'Original pupil');
  assert.equal(api.baseline().revision,18);
  assert.equal(gate.calls(),held==='receive400'?2:1,'Recompute stale local merge; retain only the independently verified unchanged server baseline');
 }finally{
  gate.release();releaseLocal?.();
  holding.then(release=>release());
  await syncing;
 }
});

for(const method of ['merge368','mergeAccepted408','snapshot368'])test('foreground durability precedes suspended acknowledged '+method+' preparation without losing the original journal',async t=>{
 const f=await school(t),{api,w,db}=f,gate=f.blockResult(method),journal=db._localSyncAck317;
 const context={database:db,user:w.currentUser,schoolId:f.config.schoolId,endpoint:f.config.endpoint,journal317:journal,
  ...(method!=='mergeAccepted408'?{predicted:f.known.database}:{prediction408:{base:f.known.database,groups:[],revision:17}})};
 let settled=false,releaseLocal=null;
 const checkpoint=api.checkpoint316(f.remote,18,context).finally(()=>{settled=true;});
 await gate.entered;
 const holding=api.holdLocalWrites402().then(release=>{releaseLocal=release;return release;});
 try{
  await turn();await turn();
  assert.equal(typeof releaseLocal,'function','The ACK merge candidate must not block foreground writes');
  db.students[0].name='Local edit during '+method;
  journal.operations.push(f.cross({operationId:'SYNTHETIC-DURABLE730',payloadHash:'d'.repeat(64),status:'Pending'}));
  assert(await api.commitLocal327(()=>api.saveLocal370(db),true));
  assert.equal(settled,false);
  assert.equal(f.writes.at(-1).students[0].name,'Local edit during '+method);
  releaseLocal();releaseLocal=null;gate.release();
  const out=await checkpoint;
  assert.equal(out.journalCommitted317,true);
  assert.equal(db.students[0].name,'Local edit during '+method);
  assert.equal(db.settings.schoolName,'Synthetic server school730');
  assert.equal(db._localSyncAck317,journal);
  assert.equal(journal.operations[0].operationId,'SYNTHETIC-DURABLE730');
  assert.equal(journal.operations[0].payloadHash,'d'.repeat(64));
  assert.equal(journal.operations[0].status,'Pending');
  assert.equal(journal.history[0].operationId,'SYNTHETIC-HISTORY730');
  assert.equal(api.baseline().database.students[0].name,'Original pupil');
  assert.equal(api.baseline().revision,18);
  assert.equal(gate.calls(),method==='snapshot368'?1:2,'A later local business value invalidates the prior merge, not the exact unchanged server baseline');
 }finally{gate.release();releaseLocal?.();holding.then(release=>release());await checkpoint;}
});

test('waiting for input to become idle does not own the local-write lease',async t=>{
 const f=await school(t),{api,w,db}=f;let busy=true,releaseLocal=null;
 w.SchoolInputActivity302={typing:()=>busy};
 const checkpoint=api.checkpoint316(f.remote,18,{database:db,user:w.currentUser,schoolId:f.config.schoolId,endpoint:f.config.endpoint,predicted:f.known.database});
 const holding=api.holdLocalWrites402().then(release=>{releaseLocal=release;return release;});
 try{
  await turn();await turn();assert.equal(typeof releaseLocal,'function');
  db.students[0].name='Durable while typing730';
  assert(await api.commitLocal327(()=>api.saveLocal370(db),true));
  assert.equal(f.writes.at(-1).students[0].name,'Durable while typing730');
  releaseLocal();releaseLocal=null;busy=false;
  await checkpoint;assert.equal(db.students[0].name,'Durable while typing730');
 }finally{busy=false;releaseLocal?.();holding.then(release=>release());await checkpoint;}
});

for(const outcome of ['slow response','offline rejection'])test('foreground save does not await a stalled server: '+outcome,async t=>{
 const f=await school(t),{api,w,db}=f,entered=deferred(),network=deferred();
 f.respond(async action=>{assert.equal(action,'ping');entered.resolve();return network.promise;});
 let settled=false;const syncing=api.run(true).finally(()=>{settled=true;});await entered.promise;
 const release=await api.holdLocalWrites402();
 try{
  db.students[0].name='Saved before server '+outcome;
  db._localSyncAck317.operations.push(f.cross({operationId:'SYNTHETIC-NETWORK730',payloadHash:'e'.repeat(64),status:'Pending'}));
  assert(await api.commitLocal327(()=>api.saveLocal370(db),true));
  assert.equal(settled,false);assert.equal(f.writes.length,1);
  assert.equal(f.writes[0].students[0].name,db.students[0].name);
  assert.equal(w.__schoolNativeSaveAck.ok,true);
 }finally{release();}
 if(outcome==='slow response')network.resolve({ok:true,schoolId:f.config.schoolId,revision:17});
 else network.reject(Object.assign(Error('Synthetic offline server'),{code:'NETWORK_TIMEOUT'}));
 assert.equal(await syncing,false);
 assert.equal(api.baseline().revision,17);
 assert.equal(db._localSyncAck317.operations[0].status,'Pending');
 assert.equal(db._localSyncAck317.operations[0].operationId,'SYNTHETIC-NETWORK730');
 assert.equal(api.state().running,false);
});

test('a local durability failure while Pull is in flight prevents remote adoption and never advances its baseline',async t=>{
 const f=await school(t),{api,w,db}=f,entered=deferred(),network=deferred();
 f.respond(async action=>{if(action==='ping')return{ok:true,schoolId:f.config.schoolId,revision:18};assert.equal(action,'pull');entered.resolve();return network.promise;});
 const syncing=api.run(true);await entered.promise;
 const release=await api.holdLocalWrites402();
 db.students[0].name='Unsaved draft after native failure730';
 f.commitError(Object.assign(Error('Synthetic local disk failure'),{code:'LOCAL_SAVE_FAILED'}));
 try{await assert.rejects(api.commitLocal327(()=>api.saveLocal370(db),true),error=>error.code==='LOCAL_SAVE_FAILED'&&error.localSave327===true);}
 finally{release();}
 const beforeWrites=f.writes.length;
 network.resolve({ok:true,schoolId:f.config.schoolId,revision:18,database:f.remote});
 assert.equal(await syncing,false);
 assert.equal(w.__schoolNativeSaveFailed,true);
 assert.equal(db.students[0].name,'Unsaved draft after native failure730');
 assert.equal(db.settings.schoolName,'Original','A failed local save cannot be hidden by applying the remote snapshot');
 assert.equal(api.baseline().revision,17);
 assert.equal(f.writes.length,beforeWrites,'Background adoption cannot retry over a failed foreground write');
 assert.equal(f.L.stringify(db._localSyncAck317),f.originalJournal);
});

test('the actual apply and durable commit still exclude a later foreground transaction',async t=>{
 const f=await school(t),{api,w,db}=f,entered=deferred(),native=deferred();
 f.commitHook(async()=>{entered.resolve();await native.promise;});
 const checkpoint=api.checkpoint316(f.remote,18,{database:db,user:w.currentUser,schoolId:f.config.schoolId,endpoint:f.config.endpoint,predicted:f.known.database});
 await entered.promise;
 let held=false;
 const holding=api.holdLocalWrites402().then(release=>{held=true;return release;});
 try{await turn();await turn();assert.equal(held,false,'The live mutation and its exact durable ACK still own the apply lease');}
 finally{native.resolve();await checkpoint;(await holding)();}
 assert.equal(api.baseline().revision,18);assert.equal(db.settings.schoolName,'Synthetic server school730');
});

for(const changed of ['database','actor','epoch','installation'])test('an awaited ACK merge cannot cross a changed '+changed,async t=>{
 const f=await school(t),{api,w,db}=f,gate=f.blockResult('merge368');
 const checkpoint=api.checkpoint316(f.remote,18,{database:db,user:w.currentUser,schoolId:f.config.schoolId,endpoint:f.config.endpoint,predicted:f.known.database});
 const rejected=assert.rejects(checkpoint,error=>error.code==='SESSION_CHANGED');
 await gate.entered;
 if(changed==='database')w.db=f.L.cloneJson(db);
 if(changed==='actor')w.currentUser={...w.currentUser};
 if(changed==='epoch')w.__workspaceEpoch='OTHER-SYNTHETIC-EPOCH730';
 if(changed==='installation')w.__schoolNativeInstallationId='OTHER-SYNTHETIC-INSTALLATION730';
 gate.release();await rejected;
 assert.equal(f.writes.length,0);assert.equal(db.settings.schoolName,'Original');
 assert.equal(f.L.stringify(db._localSyncAck317),f.originalJournal);
});

for(const action of ['pull','download'])test('read-only '+action+' returns the exact response without preparing an upload snapshot',async t=>{
 const f=await school(t),response={ok:true,schoolId:f.config.schoolId,revision:18,database:f.remote};
 let snapshots=0;const snapshot=f.bg.api.snapshot368;
 f.bg.api.snapshot368=(...args)=>{snapshots++;return snapshot(...args);};
 f.respond(async received=>{assert.equal(received,action);return response;});
 assert.equal(await f.w.v1392SyncRequest(action,{username:f.w.currentUser.username}),response);
 assert.equal(snapshots,0);assert.equal(f.writes.length,0);
 assert.equal(f.db.settings.schoolName,'Original');assert.equal(f.api.baseline().revision,17);
 assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

test('queued transport preserves caller errors, validates school identity and permits the next request',async t=>{
 const f=await school(t),failure=Object.assign(Error('Synthetic lost server response730'),{code:'NETWORK_TIMEOUT'});
 f.respond(async()=>{throw failure;});
 await assert.rejects(f.w.v1392SyncRequest('pull',{}),error=>error===failure);
 f.respond(async()=>({ok:true,schoolId:'SCH-OTHER730',revision:18,database:f.remote}));
 await assert.rejects(f.w.v1392SyncRequest('pull',{}),error=>error.code==='SCHOOL_ID_MISMATCH');
 const response={ok:true,schoolId:f.config.schoolId,revision:18,database:f.remote};
 f.respond(async()=>response);assert.equal(await f.w.v1392SyncRequest('pull',{}),response);
 assert.equal(f.writes.length,0);assert.equal(f.api.baseline().revision,17);
 assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

for(const changed of ['database','actor','epoch','installation'])test('a delayed read-only transport response cannot cross a changed '+changed,async t=>{
 const f=await school(t),entered=deferred(),network=deferred();
 f.respond(async()=>{entered.resolve();return network.promise;});
 const pending=f.w.v1392SyncRequest('pull',{}),rejected=assert.rejects(pending,error=>error.code==='SESSION_CHANGED');
 await entered.promise;
 if(changed==='database')f.w.db=f.L.cloneJson(f.db);
 if(changed==='actor')f.w.currentUser={...f.w.currentUser};
 if(changed==='epoch')f.w.__workspaceEpoch='OTHER-TRANSPORT-EPOCH730';
 if(changed==='installation')f.w.__schoolNativeInstallationId='OTHER-TRANSPORT-INSTALLATION730';
 network.resolve({ok:true,schoolId:f.config.schoolId,revision:18,database:f.remote});await rejected;
 assert.equal(f.writes.length,0);assert.equal(f.db.settings.schoolName,'Original');
 assert.equal(f.L.stringify(f.db._localSyncAck317),f.originalJournal);
});

test('an acknowledged merge retains the live collection and open student record if every value is equal',async t=>{
 const f=await school(t),{db,w,api}=f,students=db.students,openStudent=students[0];
 const context={database:db,user:w.currentUser,schoolId:f.config.schoolId,endpoint:f.config.endpoint,
  journal317:db._localSyncAck317,predicted:f.known.database};
 const compact=await w.SchoolBackgroundSync349.merge368(f.known.database,db,f.remote,true);
 assert(compact.retainedCollections.includes('students'));
 assert.equal(Object.hasOwn(compact.merged.database,'students'),false);
 assert.equal((await api.checkpoint316(f.remote,18,context)).journalCommitted317,true);
 assert.equal(db.students,students);
 assert.equal(db.students[0],openStudent);
 openStudent.name='Edit from open screen';
 assert.equal(db.students[0].name,'Edit from open screen');
 assert.equal(api.baseline().database.students[0].name,'Original pupil');
});
