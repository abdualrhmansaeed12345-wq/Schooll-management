'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {host,background}=require('../LazyRecords725/records-host.cjs');
const realm=(h,value)=>vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(value))+')',h.context);
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};}
function fixture(t){
 const h=host(1),w=h.root,L=w.SchoolLazyMedia723;
 h.database.monthlyAssessments=vm.runInContext("Array.from({length:4097},(_,i)=>({id:'R'+i,yearId:'Y1',studentId:'S1',score:i,nested:{approved:true,note:'Synthetic '+i}}))",h.context);
 const bg=background(h);t.after(()=>bg.api.stop());return {h,w,L,bg,db:h.database};
}
function holdHydration(t,f){
 const original=f.L.hydrateAsync,entered=deferred(),release=deferred();let held=false;
 f.L.hydrateAsync=(value,yieldFn,current)=>original(value,async()=>{if(!held){held=true;entered.resolve(value);await release.promise;}await yieldFn();},current);
 t.after(()=>{release.resolve();f.L.hydrateAsync=original;});return {entered:entered.promise,release:()=>release.resolve()};
}

test('bounded hydration preserves exact markers, scoped identity and opaque native record pages',async()=>{
 const h=host(257),L=h.root.SchoolLazyMedia723,R=h.root.SchoolLazyRecords725;
 const [hash,body]=h.bodies.entries().next().value,marker={$schoolLazyBlob723:hash,bytes:Buffer.byteLength(body)};
 const source={settings:{schoolCode:'SCH-ABCDEFGH'},history:h.stored.marker,
  journal:{operationId:'SYNTHETIC-OP730',payload:{attachments:Array.from({length:3000},(_,i)=>({id:'A'+i,data:marker,name:'Synthetic '+i}))}}};
 const synchronous=L.hydrate(realm(h,source)),candidate=realm(h,source);let yields=0;
 assert.equal(await L.hydrateAsync(candidate,async()=>{yields++;await turn();},()=>true),candidate);
 assert(yields>1);assert.equal(L.stringify(candidate),L.stringify(synchronous));assert(R.isArray(candidate.history));
 assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
 const row=candidate.journal.payload.attachments[2999];assert(L.reference(row,'data'));
 assert.equal(row.data,body);assert.equal(h.counts.bodies,1);
 candidate.journal.operationId='DIFFERENT-OP730';assert.equal(L.reference(row,'data'),null);
 synchronous.journal.operationId='DIFFERENT-OP730';assert.equal(L.reference(synchronous.journal.payload.attachments[2999],'data'),null);
});

test('malformed record markers and excessive depth fail before an async result is returned',async()=>{
 for(const value of [{history:{$schoolLazyArray725:1,count:1,parts:[]}},
  {history:{$schoolLazyArray725:1,count:128,parts:['invalid']}}]){
  const h=host(1);await assert.rejects(h.root.SchoolLazyMedia723.hydrateAsync(realm(h,value),turn),error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');
 }
 const h=host(1),deep={};let at=deep;for(let i=0;i<260;i++){at.next={};at=at.next;}
 assert.throws(()=>h.root.SchoolLazyMedia723.hydrate(realm(h,deep)),error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');
 await assert.rejects(h.root.SchoolLazyMedia723.hydrateAsync(realm(h,deep),turn),error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');
});

test('real staged Worker result yields to a foreground edit and cannot adopt its older business proof',async t=>{
 const f=fixture(t),gate=holdHydration(t,f);let resolved=false;
 const promise=f.bg.api.snapshot368(f.db).then(value=>{resolved=true;return value;});await gate.entered;
 await turn();f.db.students[0].name='Foreground edit while reply hydrates';assert.equal(resolved,false);
 gate.release();const result=await promise;
 assert.equal(result.database.students[0].name,'Original pupil');assert.equal(f.db.students[0].name,'Foreground edit while reply hydrates');
 assert.equal(f.w.adoptSignatureCandidate368(f.db,result.proof),false);
 const fresh=await f.bg.api.signature367(f.db);assert.notEqual(fresh.hash,result.proof.hash);assert.equal(f.w.adoptSignatureCandidate368(f.db,fresh),true);
});

test('session stop rejects an owned reply during hydration and its late completion cannot resolve a successor',async t=>{
 const f=fixture(t),gate=holdHydration(t,f);let resolved=false;
 const pending=f.bg.api.snapshot368(f.db);const rejected=assert.rejects(pending,error=>error.code==='SESSION_CHANGED');pending.then(()=>{resolved=true;},()=>{});
 await gate.entered;f.bg.api.stop();await rejected;assert.equal(resolved,false);gate.release();await turn();
 const next=await f.bg.api.snapshot368(f.db);assert.equal(next.database.monthlyAssessments.length,4097);assert.equal(resolved,false);
 assert.equal(next.proof.hash,f.h.signature(f.db));
});

test('a document generation change during reply hydration rejects the detached result',async t=>{
 const f=fixture(t),gate=holdHydration(t,f),pending=f.bg.api.snapshot368(f.db);
 const rejected=assert.rejects(pending,error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');await gate.entered;
 f.w.__schoolUiGeneration313='DIFFERENT-DOCUMENT730';gate.release();await rejected;
 assert.equal(f.db.students[0].name,'Original pupil');
});

test('a malformed detached reply rejects the Worker request instead of leaving it pending',async t=>{
 const f=fixture(t),original=f.L.hydrateAsync;
 f.L.hydrateAsync=(result,...args)=>{result.invalid730={$schoolLazyArray725:1,count:1,parts:[]};return original(result,...args);};
 t.after(()=>{f.L.hydrateAsync=original;});
 await assert.rejects(f.bg.api.snapshot368(f.db),error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');
 assert.equal(f.db.invalid730,undefined);assert.equal(f.db.monthlyAssessments.length,4097);
});
