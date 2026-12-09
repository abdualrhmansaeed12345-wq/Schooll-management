'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {host,background}=require('../LazyRecords725/records-host.cjs');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve;const promise=new Promise(done=>{resolve=done;});return{promise,resolve};}
function fixture(t){
 const h=host(1),w=h.root,L=w.SchoolLazyMedia723;
 h.database.monthlyAssessments=vm.runInContext("[{id:'R1',yearId:'Y1',score:7}]",h.context);
 const bg=background(h),Base=w.Worker,entered=deferred(),release=deferred(),dispatch=[],staged=new Set();
 let held=false,instances=0,maximumStaged=0,writes=0;
 w.v139NativeSavePrepared370=()=>{writes++;throw Error('This test must not manufacture a native save or ACK');};
 w.Worker=class extends Base{
  constructor(url){super(url);instances++;this.labels=new Map();const post=this.context.postMessage;
   this.context.postMessage=message=>{if(message.complete400||message.ok===false)staged.delete(message.id);return post(message);};
  }
  postMessage(message){
   if(message.task==='stage-begin368'){staged.add(message.id);maximumStaged=Math.max(maximumStaged,staged.size);}
   if(message.task==='stage-parts368')for(const part of message.input){
    if(part.path.length===0&&part.kind==='value')this.labels.set(message.id,part.value.database?.settings?.queueLabel||part.value.before?.settings?.queueLabel||'');
   }
   const kind=message.task==='stage-compute368'?message.computeTask:message.task;
   if(kind==='local-confirm403')dispatch.push({kind,label:message.input.candidateId});
   if(message.task==='stage-compute368'){
    dispatch.push({kind,label:this.labels.get(message.id)||''});
    if(!held&&kind==='signature367'){held=true;entered.resolve();release.promise.then(()=>super.postMessage(message));return;}
   }
   return super.postMessage(message);
  }
 };
 t.after(()=>{release.resolve();bg.api.stop();});
 const data=label=>{const value=L.cloneJson(h.database);value.settings.queueLabel=label;return value;};
 const packet=(label,current=()=>true)=>bg.api.packet370({database:data(label),schoolId:h.database.settings.schoolCode,endpoint:'https://synthetic.invalid/api/sync',known:null},current);
 return{h,w,L,bg,data,packet,dispatch,entered:entered.promise,release:()=>release.resolve(),instances:()=>instances,maximumStaged:()=>maximumStaged,writes:()=>writes};
}

test('queued local packet, serialization and confirmation keep FIFO and precede older background jobs',async t=>{
 const f=fixture(t),active=f.bg.api.signature367(f.data('active'));await f.entered;
 const older=f.bg.api.snapshot368(f.data('background-1')),other=f.bg.api.diff368(f.data('background-2'),f.data('changed'));
 const local=f.packet('local-packet'),serialized=f.bg.api.serialize368(f.data('local-json'));
 const confirm=f.bg.api.confirmLocalParts403('missing-candidate',null);let localDone=false;local.then(()=>{localDone=true;});
 await turn();assert.equal(localDone,false,'Priority must not preempt the already admitted computation');assert.equal(f.dispatch.length,1);
 f.release();const [proof,snapshot,changes,packet,json,confirmed]=await Promise.all([active,older,other,local,serialized,confirm]);
 assert.deepEqual(f.dispatch.map(x=>x.kind),['signature367','prepare-save349','serialize368','local-confirm403','snapshot368','diff368']);
 assert.equal(packet.localParts403.kind,'full');assert(packet.characters>0);assert.equal(JSON.parse(json.json).settings.queueLabel,'local-json');
 assert.equal(confirmed,false,'A missing candidate must not be accepted as a native ACK');assert.equal(snapshot.database.settings.queueLabel,'background-1');assert(changes.length>0);assert.equal(proof.hash,f.h.signature(f.data('active')));
 assert.equal(f.instances(),1);assert.equal(f.maximumStaged(),1);assert.equal(f.writes(),0);
});

test('four local turns give an older background task a turn while local FIFO remains intact',async t=>{
 const f=fixture(t),active=f.bg.api.signature367(f.data('active'));await f.entered;
 const waiting=f.bg.api.snapshot368(f.data('waiting-background'));
 const locals=Array.from({length:7},(_,i)=>f.bg.api.serialize368(f.data('local-'+i)));
 f.release();await Promise.all([active,waiting,...locals]);
 assert.deepEqual(f.dispatch.map(x=>x.label),['active','local-0','local-1','local-2','local-3','waiting-background','local-4','local-5','local-6']);
 assert.equal(f.maximumStaged(),1);assert.equal(f.instances(),1);assert.equal(f.writes(),0);
});

test('a superseded queued packet is rejected before staging and does not drop unrelated background work',async t=>{
 const f=fixture(t),active=f.bg.api.signature367(f.data('active'));await f.entered;
 const waiting=f.bg.api.snapshot368(f.data('background'));let current=true;
 const stale=f.packet('stale',()=>current),rejected=assert.rejects(stale,error=>error.code==='LOCAL_SAVE_SUPERSEDED403');current=false;
 f.release();await Promise.all([active,waiting,rejected]);
 assert.deepEqual(f.dispatch.map(x=>x.kind),['signature367','snapshot368']);assert.equal(f.maximumStaged(),1);assert.equal(f.writes(),0);
});

test('stop rejects both old queues and an old release cannot dispatch them into a new Worker',async t=>{
 const f=fixture(t),active=f.bg.api.signature367(f.data('active'));await f.entered;
 const background=f.bg.api.snapshot368(f.data('old-background')),local=f.packet('old-local');
 const stopped=[active,background,local].map(p=>assert.rejects(p,error=>error.code==='SESSION_CHANGED'));
 f.bg.api.stop();await Promise.all(stopped);f.release();await turn();
 const next=await f.bg.api.serialize368(f.data('new-local'));assert.equal(JSON.parse(next.json).settings.queueLabel,'new-local');
 assert.deepEqual(f.dispatch.map(x=>x.kind),['signature367','serialize368']);assert.equal(f.instances(),2);assert.equal(f.writes(),0);
});

test('a waiting native startup seed completes before its dependent local packet is admitted',async t=>{
 const f=fixture(t),active=f.bg.api.signature367(f.data('active'));await f.entered;
 const planner=f.w.SchoolLocalSaveParts403.create({streamJournal408:true,hash:async text=>f.h.sha(text)});
 const prepared=await planner.prepare(f.h.database),receipt={sha:f.h.sha(f.L.stringify(f.h.database)),sequence:'synthetic-seed-only730',schoolId:f.h.database.settings.schoolCode,isDemo:false};
 // A synthetic startup-protocol fixture, not a newly committed native write.
 f.w.__schoolLocalPartsReceipt403=receipt;
 const seed=f.bg.api.seedStartup447({version:1,receipt,manifest:prepared.manifest,documentGeneration447:f.w.__schoolUiGeneration313},{enabled:true,streamJournal408:true,schoolId:receipt.schoolId,isDemo:false,receipt,documentGeneration447:f.w.__schoolUiGeneration313});
 const packet=f.packet('after-seed');f.release();const [_,accepted,result]=await Promise.all([active,seed,packet]);
 assert.equal(accepted,true);assert.deepEqual(f.dispatch.map(x=>x.kind),['signature367','seed-startup447','prepare-save349']);assert.equal(result.localParts403.kind,'parts');
 assert.equal(f.instances(),1);assert.equal(f.maximumStaged(),1);assert.equal(f.writes(),0);
});

test('only an explicitly local signature prerequisite is promoted, and its dependent packet stays ahead of queued background work',async t=>{
 const f=fixture(t),active=f.bg.api.signature367(f.data('active'));await f.entered;
 const ordinary=f.bg.api.signature367(f.data('ordinary-signature'));
 const snapshot=f.bg.api.snapshot368(f.data('ordinary-snapshot'));
 const local=f.bg.api.signature367(f.data('local-signature'),{localSave:true}).then(proof=>{
  assert.equal(proof.hash,f.h.signature(f.data('local-signature')));return f.packet('local-after-proof');
 });
 f.release();const [,,,packet]=await Promise.all([active,ordinary,snapshot,local]);
 assert.deepEqual(f.dispatch.map(x=>x.label),['active','local-signature','local-after-proof','ordinary-signature','ordinary-snapshot']);
 assert.equal(packet.localParts403.kind,'full');assert.equal(f.instances(),1);assert.equal(f.maximumStaged(),1);assert.equal(f.writes(),0);
});
