'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/offline-data.js'),'utf8');
function harness(previous){
 const timers=new Map(),retries=[];let id=0,now=0;
 const w={db:{settings:{schoolCode:'SCH-A'}},__schoolNativeHost:true,__schoolNativeSavePending:true,__schoolNativeSaveGeneration:1,__schoolNativeSaveDispatchedGeneration:1,__schoolNativeSaveSeq:1,__schoolUiGeneration313:1,v139FlushNativeSave:()=>true,v139RetryNativeSave:(...a)=>retries.push(a)};
 if(previous)w.v138NativeDbSaveComplete=(...args)=>previous(w,...args);
 const clock={now:()=>now};vm.runInNewContext(source,{window:w,performance:clock,Date:clock,setTimeout:f=>{timers.set(++id,f);return id;},clearTimeout:i=>timers.delete(i)});
 return {w,retries,timers,clock,advance:ms=>{now+=ms;},tick:(ms=30000)=>{now+=ms;const entries=[...timers];timers.clear();for(const [,f] of entries)f();},ack:(seq,generation,ok=true)=>{w.__schoolNativeSaveAck={current:true};w.v138NativeDbSaveComplete(seq,ok,ok?'':'disk failed',generation);}};
}
test('658 a new workspace ACK cannot confirm an old waiter',async()=>{
 const h=harness(),old=h.w.SchoolOfflineData.committed(),rejected=assert.rejects(old,/تغيرت مساحة العمل/);
 h.w.db={settings:{schoolCode:'SCH-B'}};h.w.__schoolUiGeneration313=2;h.w.__schoolNativeSaveGeneration=2;h.w.__schoolNativeSaveSeq=2;h.w.__schoolNativeSaveDispatchedGeneration=2;
 const fresh=h.w.SchoolOfflineData.committed();h.ack(2,2);await rejected;await fresh;assert.equal(h.timers.size,0);
});
test('658 an in-place school switch cannot confirm an old waiter',async()=>{
 const h=harness(),old=h.w.SchoolOfflineData.committed(),rejected=assert.rejects(old,/تغيرت مساحة العمل/);
 h.w.db.settings.schoolCode='SCH-B';h.ack(1,1);await rejected;
});
test('658 a same-workspace coalesced newer ACK confirms the original waiter, stale ACK does not',async()=>{
 const h=harness();let done=false;const p=h.w.SchoolOfflineData.committed().then(()=>{done=true;});
 h.w.__schoolNativeSaveGeneration=2;h.w.__schoolNativeSaveSeq=2;
 h.ack(1,1);await Promise.resolve();assert.equal(done,false);assert.equal(h.timers.size,1);
 h.ack(2,2);await p;assert.equal(h.timers.size,0);
});
test('658 timeout after workspace change rejects without retrying the new workspace',async()=>{
 const h=harness(),p=h.w.SchoolOfflineData.committed(),rejected=assert.rejects(p,/تغيرت مساحة العمل/);
 h.w.__schoolUiGeneration313=2;h.tick();await rejected;assert.equal(h.retries.length,0);
});
test('658 stale progress cannot prolong a waiter; retry exceptions cannot strand it',async()=>{
 const h=harness();h.w.__schoolNativeSaveGeneration=2;h.w.__schoolNativeSaveSeq=2;h.w.__schoolNativeSaveDispatchedGeneration=2;
 h.w.__schoolNativeSaveProgress={generation:1,seq:1,elapsedAt:29999};
 h.w.v139RetryNativeSave=()=>{throw Error('bridge unavailable');};
 const p=h.w.SchoolOfflineData.committed(),rejected=assert.rejects(p,/لم يصل تأكيد الحفظ/);h.tick();await rejected;assert.equal(h.timers.size,0);
});
test('658 current coalesced progress keeps waiter alive until durable ACK',async()=>{
 const h=harness(),p=h.w.SchoolOfflineData.committed();
 h.w.__schoolNativeSaveGeneration=2;h.w.__schoolNativeSaveSeq=2;h.w.__schoolNativeSaveProgress={generation:2,seq:2,elapsedAt:29999};
 h.tick();assert.equal(h.timers.size,1);h.ack(2,2);await p;assert.equal(h.timers.size,0);
});
test('658 failed current ACK rejects, and legacy flush ACK stays compatible',async()=>{
 const h=harness(),p=h.w.SchoolOfflineData.committed(),rejected=assert.rejects(p,/disk failed/);h.ack(1,1,false);await rejected;
 const p2=h.w.SchoolOfflineData.committed();h.ack('flush',undefined);await p2;
});

test('a native save timeout retries once even when synchronization also waits for the ACK',async()=>{
 const h=harness();
 const adminSource=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/admin-auto-sync.js'),'utf8');
 const start=adminSource.indexOf('async function commitLocalCore430(');
 const end=adminSource.indexOf('\nasync function persist()',start);
 assert(start>=0&&end>start);

 const deadlines=new Map();
 const context=vm.createContext({
  window:h.w,account:()=>({}),key:()=>'',sameSession:()=>true,elapsed327:()=>0,
  localCommit327:null,syncPanelOpen328:false,localProgress327(){},
  setTimeout:(callback,delay)=>{deadlines.set(delay,callback);return delay;},
  clearTimeout:delay=>deadlines.delete(delay),
 });
 vm.runInContext(adminSource.slice(start,end),context);
 const pending=context.commitLocalCore430(async()=>({localSnapshot400:true,generation:1,sequence:1,signature:'saved'}),true);
 const rejected=assert.rejects(pending,error=>error.code==='LOCAL_SAVE_TIMEOUT'&&error.localSave327===true);
 await new Promise(resolve=>setImmediate(resolve));

 for(let step=1;step<=10;step++){
  h.w.__schoolNativeSaveProgress={generation:1,seq:1,elapsedAt:step*30000-1};
  if(step===10)deadlines.get(300000)?.();
  h.tick();
 }
 await rejected;
 assert.deepEqual(h.retries,[[1,1]]);
 assert.equal(h.timers.size,0);
 assert.equal(deadlines.size,0);
});

test('overlapping waiters retry the same native save only once',async()=>{
 const h=harness();
 h.w.v139RetryNativeSave=(...args)=>{
  h.retries.push(args);
  h.w.__schoolNativeSaveDispatchedGeneration=-1;
 };
 const first=assert.rejects(h.w.SchoolOfflineData.committed(),{code:'LOCAL_SAVE_TIMEOUT'});
 const second=assert.rejects(h.w.SchoolOfflineData.committed(),{code:'LOCAL_SAVE_TIMEOUT'});
 h.tick();
 await Promise.all([first,second]);
 assert.deepEqual(h.retries,[[1,1]]);
 assert.equal(h.timers.size,0);

 const explicitRetry=assert.rejects(h.w.SchoolOfflineData.committed(),{code:'LOCAL_SAVE_TIMEOUT'});
 h.tick();
 await explicitRetry;
 assert.deepEqual(h.retries,[[1,1],[1,2]]);
});

test('an expired older waiter does not retry a newer save',async()=>{
 const h=harness();
 const rejected=assert.rejects(h.w.SchoolOfflineData.committed(),{code:'LOCAL_SAVE_TIMEOUT'});
 h.w.__schoolNativeSaveGeneration=2;
 h.tick();
 await rejected;
 assert.deepEqual(h.retries,[]);
});

test('an accepted native ACK settles the waiter even if save feedback throws',async()=>{
 const h=harness((w,seq,ok,error,generation)=>{
  w.__schoolNativeSaveAck={seq:String(seq),ok,generation,current:true};
  w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=!ok;
  throw Error('synthetic feedback failure');
 });
 const pending=h.w.SchoolOfflineData.committed();
 assert.throws(()=>h.w.v138NativeDbSaveComplete(1,true,'',1),/synthetic feedback failure/);
 assert.equal(h.timers.size,0);
 await pending;
 assert.deepEqual(h.retries,[]);
});

test('a callback failure before recording an ACK cannot confirm the pending save',async()=>{
 const h=harness(()=>{throw Error('synthetic bridge failure');});
 h.w.__schoolNativeSaveAck={seq:'1',ok:true,generation:1,current:true};
 const rejected=assert.rejects(h.w.SchoolOfflineData.committed(),{code:'LOCAL_SAVE_TIMEOUT'});
 assert.throws(()=>h.w.v138NativeDbSaveComplete(1,true,'',1),/synthetic bridge failure/);
 assert.equal(h.timers.size,1);
 h.tick();
 await rejected;
});

test('a recorded failed native ACK still rejects when save feedback throws',async()=>{
 const h=harness((w,seq,ok,error,generation)=>{
  w.__schoolNativeSaveAck={seq:String(seq),ok,generation,current:true};
  w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=!ok;
  throw Error('synthetic feedback failure');
 });
 const rejected=assert.rejects(h.w.SchoolOfflineData.committed(),/disk failed/);
 assert.throws(()=>h.w.v138NativeDbSaveComplete(1,false,'disk failed',1),/synthetic feedback failure/);
 assert.equal(h.timers.size,0);
 await rejected;
});

function loadNativeProgress(h,seq,generation){
 const index=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/index.html'),'utf8');
 const start=index.indexOf('window.v139NativeSaveProgress=function(');
 const end=index.indexOf('\nwindow.v139RetryNativeSave=',start);
 assert(start>=0&&end>start);
 vm.runInNewContext(index.slice(start,end),{
  window:h.w,seq,generation,performance:h.clock,Date:h.clock,lastSaveProgressEvent326:null,
 });
}

test('delayed progress from an older write cannot expire a live save waiter',async()=>{
 const h=harness();
 h.w.__schoolNativeSaveGeneration=2;
 h.w.__schoolNativeSaveDispatchedGeneration=2;
 h.w.__schoolNativeSaveSeq=2;
 loadNativeProgress(h,2,2);
 const pending=h.w.SchoolOfflineData.committed();
 void pending.catch(()=>{});
 h.advance(29000);
 h.w.v139NativeSaveProgress(2,2,'sqlite',2,2);
 h.w.v139NativeSaveProgress(1,1,'sending',1,2);
 h.tick(1000);
 assert.equal(h.timers.size,1);
 assert.deepEqual(h.retries,[]);
 h.ack(2,2);
 await pending;
});

test('progress from a previous dispatch cannot replace progress for a retry of the same write',()=>{
 const h=harness();
 loadNativeProgress(h,3,2);
 h.w.v139NativeSaveProgress(3,2,'sending',1,2);
 h.w.v139NativeSaveProgress(2,2,'sqlite',2,2);
 assert.equal(h.w.__schoolNativeSaveProgress.seq,3);
 h.w.v139NativeSaveProgress(3,2,'sqlite',2,2);
 assert.equal(h.w.__schoolNativeSaveProgress.phase,'sqlite');
});
