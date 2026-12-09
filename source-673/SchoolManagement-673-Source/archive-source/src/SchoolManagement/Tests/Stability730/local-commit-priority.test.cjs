'use strict';
// The complete coordinator drives the real one-school Worker admission queue.
// Only the native durability boundary and an already admitted task are held.
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,deferred}=require('./cold-baseline-fixture.cjs');

async function school(t){
 const f=fixture(t,{count:1}),{w,db,api,L,bg}=f,Base=w.Worker;
 const entered=deferred(),release=deferred(),dispatch=[],staged=new Set(),events=[];
 let hold=false,held=false,instances=0,maximumStaged=0;
 w.Worker=class extends Base{
  constructor(url){super(url);instances++;this.labels=new Map();const post=this.context.postMessage;
   this.context.postMessage=message=>{if(message.complete400||message.ok===false)staged.delete(message.id);return post(message);};
  }
  postMessage(message){
   if(message.task==='stage-begin368'){staged.add(message.id);maximumStaged=Math.max(maximumStaged,staged.size);}
   if(message.task==='stage-parts368')for(const part of message.input){
    if(part.path.length===0&&part.kind==='value')this.labels.set(message.id,part.value.database?.settings?.queueLabel||'');
   }
   if(message.task==='stage-compute368'){
    const row={kind:message.computeTask,label:this.labels.get(message.id)||''};dispatch.push(row);events.push(row.label||row.kind);
    if(hold&&!held&&row.kind==='signature367'){held=true;entered.resolve();release.promise.then(()=>super.postMessage(message));return;}
   }
   return super.postMessage(message);
  }
 };
 t.after(()=>release.resolve());
 w.currentUser=db.users[0];w.__v113SessionPassword='SyntheticLocalSave730';api.pause();
 db._localSyncAck317.operations=[];db._localSyncAck317.groups=[];
 db._localSyncAck317.history=[f.cross({operationId:'SYNTHETIC-HISTORY730',payloadHash:'b'.repeat(64),status:'Acknowledged'})];
 await api.prepareBaseline730();
 db.monthlyAssessments=f.cross([{id:'R1',studentId:'S1',yearId:'Y0',score:7}]);
 db.settings.queueLabel='local-signature';db.students[0].name='Durable local original730';
 const journal=L.stringify(db._localSyncAck317),expected=f.h.signature(f.h.plain()),writes=[];
 w.__schoolNativeSaveGeneration=1;w.__schoolNativeSaveSeq=1;w.__schoolNativeSaveDispatchedGeneration=1;
 function accepted(value){writes.push(value);w.__schoolNativeSaveGeneration++;w.__schoolNativeSaveSeq++;w.__schoolNativeSaveDispatchedGeneration=w.__schoolNativeSaveGeneration;w.__schoolNativeSavePending=true;return true;}
 w.v139NativeSavePrepared370=packet=>accepted(packet);w.v139NativeSavePrepared370.supported=true;
 w.v139NativeSaveJson=json=>accepted(JSON.parse(json));
 w.SchoolOfflineData.committed=async()=>{events.push('native-ACK');w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=false;w.__schoolNativeSaveAck={ok:true,current:true,generation:w.__schoolNativeSaveGeneration,seq:w.__schoolNativeSaveSeq};return true;};
 const data=label=>{const value=L.cloneJson(db);for(const key of ['_localSync302','_localSyncAck317','_localSyncV2','_localDeviceCommands326'])delete value[key];value.settings.queueLabel=label;return value;};
 dispatch.length=0;events.length=0;hold=true;
 const active=bg.api.signature367(data('active'));await entered.promise;
 return{...f,active,data,dispatch,events,writes,journal,expected,release:()=>release.resolve(),instances:()=>instances,maximumStaged:()=>maximumStaged};
}

for(const phase of ['before save','after legacy save'])test('the coordinator promotes its signature '+phase+' without changing the exact proof',async t=>{
 const f=await school(t),{api,bg,db,w}=f;
 // These older jobs must remain ordinary background work. The foreground
 // call reaches admission through warmSignature367, not a test-only API.
 const ordinary=api.warmSignature367(f.data('ordinary-signature'));
 const snapshot=bg.api.snapshot368(f.data('ordinary-snapshot'));
 const local=phase==='before save'
  ?api.commitLocal327(()=>api.saveLocal370(db))
  :api.commitLocal327(()=>w.v139NativeSaveJson(JSON.stringify(f.h.plain())),true);
 f.release();
 const [active,,,proof]=await Promise.all([f.active,ordinary,snapshot,local]);
 assert(proof);assert.equal(proof.signature,f.expected);assert.equal(api.signature(db),f.expected);
 assert.equal(active.hash,f.h.signature(f.data('active')));
 const labels=f.dispatch.map(row=>row.label||row.kind);
 if(phase==='before save'){
  assert.deepEqual(labels,['active','local-signature','prepare-save349','ordinary-signature','ordinary-snapshot']);
  assert.equal(f.writes[0].proof.hash,f.expected);assert.equal(f.writes[0].localParts403.kind,'full');assert(f.writes[0].characters>0);
 }else{
  assert.deepEqual(labels,['active','local-signature','ordinary-signature','ordinary-snapshot']);
  assert.equal(f.writes[0].students[0].name,'Durable local original730');
 }
 assert(f.events.indexOf('native-ACK')<f.events.indexOf('ordinary-signature'),'The matching local ACK precedes queued read-only work');
 assert.equal(f.writes.length,1);assert.equal(w.__schoolNativeSavePending,false);
 assert.equal(f.L.stringify(db._localSyncAck317),f.journal);assert.equal(db.students[0].name,'Durable local original730');
 assert.equal(f.instances(),1);assert.equal(f.maximumStaged(),1);
});

function holdPacketSeal730(t,f,{after=false}={}){
 const baseline=f.w.SchoolLocalBaseline428,original=baseline.sealBase431Async;
 const entered=deferred(),release=deferred(),prototype=f.w.Worker.prototype,post=prototype.postMessage;
 let waiting=false,calls=0,stagedWhileHeld=0;
 baseline.sealBase431Async=async(...args)=>{
  calls++;const hold=async()=>{waiting=true;entered.resolve();await release.promise;waiting=false;};
  if(calls===1&&!after)await hold();
  // The real production seal and its original ownership/currentness guard run
  // after release; this fixture never returns a fabricated sealed baseline.
  const result=await original.apply(baseline,args);
  if(calls===1&&after)await hold();
  return result;
 };
 prototype.postMessage=function(message){if(waiting&&message.task==='stage-begin368')stagedWhileHeld++;return post.call(this,message);};
 t.after(()=>release.resolve());
 return{entered:entered.promise,release:()=>release.resolve(),calls:()=>calls,stagedWhileHeld:()=>stagedWhileHeld};
}

test('packet admission stays reserved across real asynchronous baseline sealing',async t=>{
 const f=await school(t),{api,bg,db,w}=f,seal=holdPacketSeal730(t,f);
 const ordinary=api.warmSignature367(f.data('ordinary-signature'));
 const snapshot=bg.api.snapshot368(f.data('ordinary-snapshot'));
 const local=api.commitLocal327(()=>api.saveLocal370(db));
 const finished=Promise.all([f.active,ordinary,snapshot,local]);
 f.release();await seal.entered;
 // A scheduler turn lets already queued admission callbacks run. No elapsed
 // time or processor-speed threshold is used to decide the required order.
 await w.scheduler.postTask(()=>{});
 const held={stages:seal.stagedWhileHeld(),labels:f.dispatch.map(row=>row.label||row.kind),writes:f.writes.length,ack:f.events.includes('native-ACK')};
 seal.release();const [active,,,proof]=await finished;
 assert.equal(held.stages,0,'An older ordinary job staged while the local packet was sealing its baseline');
 assert.deepEqual(held.labels,['active','local-signature']);assert.equal(held.writes,0);assert.equal(held.ack,false);
 assert.deepEqual(f.dispatch.map(row=>row.label||row.kind),['active','local-signature','prepare-save349','ordinary-signature','ordinary-snapshot']);
 assert(proof);assert.equal(proof.signature,f.expected);assert.equal(api.signature(db),f.expected);
 assert.equal(active.hash,f.h.signature(f.data('active')));assert.equal(seal.calls(),1);
 assert.equal(f.writes.length,1);assert.equal(f.writes[0].proof.hash,f.expected);assert.equal(f.writes[0].localParts403.kind,'full');assert(f.writes[0].characters>0);
 assert(f.events.indexOf('native-ACK')<f.events.indexOf('ordinary-signature'));
 assert.equal(w.__schoolNativeSavePending,false);assert.equal(f.L.stringify(db._localSyncAck317),f.journal);
 assert.equal(db.students[0].name,'Durable local original730');assert.equal(f.instances(),1);assert.equal(f.maximumStaged(),1);
});

for(const after of [false,true])test('session stop '+(after?'after':'during')+' baseline sealing cannot revive a Worker or acknowledge a save',async t=>{
 const f=await school(t),{api,bg,db,w}=f,seal=holdPacketSeal730(t,f,{after});
 const ordinary=api.warmSignature367(f.data('ordinary-signature'));
 const snapshot=bg.api.snapshot368(f.data('ordinary-snapshot'));
 const local=api.commitLocal327(()=>api.saveLocal370(db));
 const finished=Promise.allSettled([f.active,ordinary,snapshot,local]);
 f.release();await seal.entered;bg.api.stop();seal.release();
 const [active,,background,result]=await finished;
 assert.equal(result.status,'rejected');assert.equal(result.reason.code,'SESSION_CHANGED');
 assert.equal(background.status,'rejected');assert.equal(background.reason.code,'SESSION_CHANGED');
 assert.equal(active.status,'fulfilled');assert.equal(active.value.hash,f.h.signature(f.data('active')));
 assert.deepEqual(f.dispatch.map(row=>row.label||row.kind),['active','local-signature']);
 assert.equal(f.writes.length,0);assert.equal(f.events.includes('native-ACK'),false);assert.equal(w.__schoolNativeSavePending,false);
 assert.equal(f.L.stringify(db._localSyncAck317),f.journal);assert.equal(db.students[0].name,'Durable local original730');
 assert.equal(f.instances(),1);assert.equal(f.maximumStaged(),1);assert.equal(seal.calls(),1);
});

test('a whitelisted Worker failure during sealing retries once before one exact native save',async t=>{
 const f=await school(t),{api,bg,db,w}=f,seal=holdPacketSeal730(t,f);
 const ordinary=api.warmSignature367(f.data('ordinary-signature'));
 const snapshot=bg.api.snapshot368(f.data('ordinary-snapshot'));
 const local=api.commitLocal327(()=>api.saveLocal370(db));
 const finished=Promise.allSettled([f.active,ordinary,snapshot,local]);
 f.release();await seal.entered;bg.api.stop('BACKGROUND_SAVE_FAILED');seal.release();
 const [active,,background,result]=await finished;
 assert.equal(background.status,'rejected');assert.equal(background.reason.code,'BACKGROUND_SAVE_FAILED');
 assert.equal(result.status,'fulfilled');const proof=result.value;assert(proof);
 assert.equal(proof.signature,f.expected);assert.equal(api.signature(db),f.expected);
 assert.equal(active.status,'fulfilled');assert.equal(active.value.hash,f.h.signature(f.data('active')));
 assert.equal(seal.calls(),2,'The original outer whitelist must retry the stopped preparation exactly once');
 assert.deepEqual(f.dispatch.map(row=>row.label||row.kind),['active','local-signature','prepare-save349']);
 assert.equal(f.writes.length,1);assert.equal(f.writes[0].proof.hash,f.expected);assert.equal(f.writes[0].localParts403.kind,'full');assert(f.writes[0].characters>0);
 assert.equal(f.events.filter(event=>event==='native-ACK').length,1);assert.equal(w.__schoolNativeSavePending,false);
 assert.equal(f.L.stringify(db._localSyncAck317),f.journal);assert.equal(db.students[0].name,'Durable local original730');
 assert.equal(f.instances(),2,'One stopped Worker is replaced once');assert.equal(f.maximumStaged(),1);
});

test('a superseded caller after real sealing cannot stage or acknowledge its stale packet',async t=>{
 const f=await school(t),{api,bg,db,w}=f,seal=holdPacketSeal730(t,f,{after:true});
 const ordinary=api.warmSignature367(f.data('ordinary-signature'));
 const snapshot=bg.api.snapshot368(f.data('ordinary-snapshot'));
 const local=api.commitLocal327(()=>api.saveLocal370(db));
 const finished=Promise.allSettled([f.active,ordinary,snapshot,local]);
 f.release();await seal.entered;w.__schoolNativeSaveGeneration++;seal.release();
 const [active,,background,result]=await finished;
 assert.equal(result.status,'rejected');assert.equal(result.reason.code,'LOCAL_SAVE_SUPERSEDED403');
 assert.equal(active.status,'fulfilled');assert.equal(active.value.hash,f.h.signature(f.data('active')));assert.equal(background.status,'fulfilled');
 assert.deepEqual(f.dispatch.map(row=>row.label||row.kind),['active','local-signature','ordinary-signature','ordinary-snapshot']);
 assert.equal(f.writes.length,0);assert.equal(f.events.includes('native-ACK'),false);assert.equal(w.__schoolNativeSavePending,false);
 assert.equal(f.L.stringify(db._localSyncAck317),f.journal);assert.equal(db.students[0].name,'Durable local original730');
 assert.equal(seal.calls(),1);assert.equal(f.instances(),1);assert.equal(f.maximumStaged(),1);
});
