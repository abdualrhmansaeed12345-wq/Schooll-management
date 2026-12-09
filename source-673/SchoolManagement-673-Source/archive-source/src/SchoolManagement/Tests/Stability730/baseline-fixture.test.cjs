'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const S=require('./support.cjs');
const fixture=S.school();
function harness(){
 const storage=new Map(),w={db:structuredClone(fixture.db),currentUser:null,crypto:crypto.webcrypto,
  SchoolDelta250:require(path.join(S.raw,'operation-delta250.js')),
  SchoolSyncProfileCore:require(path.join(S.raw,'sync-profile-core.js')),
  SchoolSyncMerge:require(path.join(S.raw,'sync-merge.js')),
  navigator:{onLine:true},localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)},
  addEventListener(){},scheduler:{postTask:async task=>task()}};
 const document={readyState:'loading',hidden:false,addEventListener(){},getElementById:()=>null,querySelector:()=>null,createElement:()=>({style:{},dataset:{},setAttribute(){},querySelector:()=>null}),body:{appendChild(){}}};
 const ctx=vm.createContext({window:w,document,structuredClone,console,Date,performance,TextEncoder,TextDecoder,Uint8Array,setTimeout:()=>1,clearTimeout(){},setInterval:()=>0,clearInterval(){}});
 // Load the complete production modules. The only boundaries here are DOM,
 // timers and isolated storage; authentication/ACK implementations are intact.
 for(const name of ['admin-auto-sync.js','sync-ack317.js','operation-sync250.js'])vm.runInContext(fs.readFileSync(path.join(S.raw,name),'utf8'),ctx,{filename:name});
 const establish=()=>vm.runInContext('('+S.establishApprovedBaseline.toString()+')()',ctx);
 return {w,storage,establish};
}
test('approved synthetic setup retains an exact detached owned baseline without acknowledging an operation',()=>{
 const {w,storage,establish}=harness(),D=w.SchoolDelta250,original=D.uploadSnapshot346(w.db),journal=JSON.stringify(w.db._localSyncAck317??null);
 assert.equal(w.SchoolAutoSync.baseline(),null);
 const evidence=establish(),known=w.SchoolAutoSync.baseline();
 assert.equal(evidence.syntheticSetup,true);assert.equal(evidence.operationsAcknowledged,0);assert.equal(evidence.journalUnchanged,true);
 assert.equal(w.currentUser,null,'Fixture setup must not log in');assert.equal(w.__schoolNativeHost,undefined,'Fixture setup must not impersonate Native');
 assert.equal(known.revision,fixture.db.v12.tenant.revision);assert.equal(w.SchoolAutoSync.ownsBaseline431(known.database),true);
 assert.equal(w.SchoolAutoSync.ownsBaseline431(structuredClone(known.database)),false,'A lookalike is not a production-owned baseline');
 assert.deepEqual(JSON.parse(JSON.stringify(known.database)),original);assert.equal(known.signature,w.SchoolAutoSync.signature(original));
 assert.equal(JSON.stringify(w.db._localSyncAck317??null),journal);assert.equal(D.diff(original,w.db).length,0);
 const durableKey='school.auto.synced.'+S.endpoint+'|'+fixture.credentials.schoolId+'.baseline';
 assert.deepEqual(JSON.parse(storage.get(durableKey)).database,original,'Durable fixture baseline must retain the same exact snapshot');
 w.db.students[0].name='Synthetic unsaved change';
 assert.equal(known.database.students[0].name,original.students[0].name,'Live rows must not alias the approved baseline');
});
test('fixture setup refuses pending, rejected or historical operations and leaves their originals untouched',()=>{
 for(const journal of [
  {operations:[{operationId:'SYNTHETIC-PENDING',status:'Pending',payload:{before:'original'}}],groups:[],history:[]},
  {operations:[{operationId:'SYNTHETIC-REJECTED',status:'Rejected',payload:{before:'original'}}],groups:[],history:[]},
  {operations:[],groups:[{id:'SYNTHETIC-GROUP',completed:false}],history:[]},
  {operations:[],groups:[],history:[{operationId:'SYNTHETIC-HISTORY',status:'Acknowledged'}]}
 ]){
  const {w,storage,establish}=harness();w.db._localSyncAck317=structuredClone(journal);const before=JSON.stringify(w.db);
  assert.throws(establish,/must not acknowledge or replace existing operations/);
  assert.equal(JSON.stringify(w.db),before);assert.equal(storage.size,0);assert.equal(w.SchoolAutoSync.baseline(),null);
 }
});
test('real strict-write guard blocks missing baseline before HTTP and approved setup reaches only a failed capability boundary',async()=>{
 const {w,establish}=harness(),body={action:'sync',schoolId:fixture.credentials.schoolId,username:fixture.credentials.username,database:w.db},requests=[];
 const raw=async(endpoint,value)=>{requests.push({endpoint,action:value.action});throw Object.assign(Error('STABILITY730_BOUNDARY_STOP'),{code:'SYNTHETIC_HTTP_FAILURE'});};
 assert(w.SchoolSyncAck317,'Use the real ACK guard');assert.notEqual(w.db.settings.syncProtocol,'V1');
 await assert.rejects(w.SchoolOperationSync250.request(S.endpoint,body,raw),error=>error.code==='SYNC_BASELINE_REQUIRED');
 assert.equal(requests.length,0,'Missing baseline must not fall through to network');
 establish();const before=JSON.stringify(w.db),known=w.SchoolAutoSync.baseline();
 await assert.rejects(w.SchoolOperationSync250.request(S.endpoint,body,raw),error=>error.code==='SYNTHETIC_HTTP_FAILURE');
 assert.deepEqual(requests,[{endpoint:S.endpoint,action:'health'}]);
 assert.equal(JSON.stringify(w.db),before,'Failed capability request must not create or acknowledge an operation');
 assert.equal(w.SchoolAutoSync.baseline(),known);
});
test('baseline fixture rejects an existing session, a foreign endpoint and an already established baseline',()=>{
 const active=harness();active.w.currentUser=active.w.db.users[0];assert.throws(active.establish,/isolated signed-out browser fixture/);assert.equal(active.storage.size,0);
 const foreign=harness();foreign.w.db.settings.syncUrl='https://other.invalid/sync';assert.throws(foreign.establish,/identity or initial state/);assert.equal(foreign.storage.size,0);
 const repeated=harness();repeated.establish();const before=JSON.stringify([...repeated.storage]);assert.throws(repeated.establish,/identity or initial state/);assert.equal(JSON.stringify([...repeated.storage]),before);
});
