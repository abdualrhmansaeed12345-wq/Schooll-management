'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {harness}=require('../AutoSync493/harness.cjs'),H=require('../AcademicSync510/harness510.cjs');
const read=n=>fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/'+n+'.js'),'utf8');

test('repeated status paints avoid unchanged DOM writes and independent graph walks',()=>{
 const h=harness(),attrs=new Map();
 let graphs=0,writes=0;
 h.badge.setAttribute=(k,v)=>{attrs.set(k,v);writes++;};h.badge.getAttribute=k=>attrs.get(k);
 h.w.SchoolSyncAck317={heldGroups326(j){graphs++;return new Map(j.groups.map(g=>[g,{}]));}};
 const j=h.db._localSyncAck317={operations:[{operationId:'a',status:'Pending'}],groups:[{operationIds:['a'],changes:[]}]};
 h.api.refreshIndicator328();
 assert.equal(h.badge.dataset.syncState,'pending');assert.equal(graphs,0);
 const first=writes;assert(first>=2);
 for(let i=0;i<20;i++)h.api.refreshIndicator328();
 assert.equal(writes,first);
 j.groups[0].dependsOnOperationIds510=['earlier'];h.api.refreshIndicator328();
 assert.equal(graphs,1);assert.equal(h.badge.dataset.syncState,'problem');
 j.groups[0].dependsOnOperationIds510=[];j.operations[0].status='Rejected';h.api.refreshIndicator328();
 assert.equal(h.badge.dataset.syncState,'problem');
 j.operations[0].status='Pending';h.db._localSyncV2={conflictPaths326:[['students']]};
 h.api.refreshIndicator328();assert.equal(h.badge.dataset.syncState,'problem');
 h.db._localSyncV2.conflictPaths326=[];h.w.__schoolNativeSaveFailed=true;
 h.api.refreshIndicator328();assert.equal(h.badge.dataset.syncState,'problem');
});
for(const [name,change] of [
 ['rejection',(_,op)=>op.status='Rejected'],
 ['receipt revision',(_,op)=>op.serverRevision++],
 ['original replacement',(j,op)=>j.operations[j.operations.indexOf(op)]={...op}],
 ['duplicate selected operation',(j,op)=>j.operations.push({...op})],
 ['payload replacement',(_,op)=>op.payloadJson+=' '],
 ['removed group',(j,op)=>j.groups=j.groups.filter(g=>!g.operationIds.includes(op.operationId))]
])test('a pending pull cannot complete after '+name,async()=>{
 const h=H.harness();await h.create();
 const transport=H.attachServer(h);let changed,group,committed=false;
 h.w.SchoolAutoSync.checkpoint316=async()=>{committed=true;throw Error('Unexpected checkpoint');};
 h.w.SchoolAutoSync.waitForLocalWrites430=async()=>{
  if(changed||transport.sent.at(-1)?.action!=='sync_pull')return;
  const j=h.database._localSyncAck317;changed=j.operations.find(op=>op.status==='Acknowledged');
  if(!changed)return;
  group=j.groups.find(g=>g.operationIds.includes(changed.operationId));
  change(j,changed);
 };
 await assert.rejects(transport.run(),e=>['SESSION_CHANGED','DUPLICATE_OPERATION_ID'].includes(e.code));
 assert.ok(changed);assert.ok(!group.completed);assert.equal(committed,false);
 if(name==='rejection')assert.equal(changed.status,'Rejected');
});
function browser(fields={}){
 const instances=[];
 class Worker{
  constructor(){instances.push(this);}
  postMessage(packet){if(fields.interceptFirst&&instances[0]===this)return;if(packet.task==='stage-compute368')queueMicrotask(()=>this.onmessage({data:{id:packet.id,ok:true,result:'ok'}}));}
  terminate(){this.dead=true;}
 }
 const ctx={__schoolBackgroundWorkerSource349:'stub',__schoolBackgroundProtocol368:1,Worker,Blob,URL,setTimeout,clearTimeout,console:{warn(){}},...fields};ctx.window=ctx;
 vm.runInNewContext(read('background-sync349'),ctx);
 return {api:ctx.SchoolBackgroundSync349,instances};
}
for(const method of ['sync','async'])test('staged local input survives '+method+' scheduler failure',{timeout:2500},async()=>{
 let n=0;
 const {api}=browser({scheduler:{postTask(){n++;if(method==='sync')throw Error('stopped');return Promise.reject(Error('aborted'));}}});
 try{assert.equal(await api.signature367({records:Array.from({length:50},(_,i)=>({i,note:'x'.repeat(5000)}))},{localSave:true}),'ok');assert(n>0);}
 finally{api.stop();}
});
test('nested shared references, cycles, byte caps and lazy media keep the same staging contract',()=>{
 const s=read('background-sync349'),root={};
 const small=vm.runInNewContext(s.slice(s.indexOf('function smallInput368'),s.indexOf('// Drop superseded inputs'))+'\nsmallInput368',{root});
 const p=new WeakSet(),row={id:1,n:'a'},d={a:row,b:row};
 assert.equal(small(row,p).bytes,56);assert.equal(small(d,p).bytes,148);
 assert.equal(small({x:'a'.repeat(16375)},p).bytes,32768);assert.equal(small({x:'a'.repeat(16376)},p),null);
 row.self=d;assert.throws(()=>small(d,p),{code:'BACKGROUND_INPUT_INVALID'});delete row.self;
 p.add(row);assert.throws(()=>small(d,p),{code:'BACKGROUND_INPUT_INVALID'});p.delete(row);
 root.SchoolLazyMedia723={reference:(v,k)=>v===row&&k==='n'};assert.equal(small(d,p),null);
 delete root.SchoolLazyMedia723;root.SchoolLazyRecords725={isArray:()=>false,isObject:v=>v===row};assert.equal(small(d,p),null);
});
test('a closed reply channel ends a native hash request and a new worker remains usable',{timeout:2500},async()=>{
 const {api,instances}=browser({interceptFirst:true,SchoolLazyMedia723:{reference:()=>null,enabled:()=>false,config:()=>({generation:4}),hashJson:async()=> 'test'}});
 try{
  const job=api.signature367({});await Promise.resolve();await Promise.resolve();
  const w=instances[0];assert(w);
  w.postMessage=()=>{throw Error('closed');};
  w.onmessage({data:{lazyHash723:9,generation:4,json:'{}'}});
  await assert.rejects(job,{code:'BACKGROUND_SAVE_FAILED'});assert.equal(w.dead,true);
  assert.equal(await api.signature367({}),'ok');
 }finally{api.stop();}
});
test('dependency holds re-evaluate on every pass and leave independent work eligible',()=>{
 const A=require('../../Resources/Raw/sync-ack317.js');
 const operations=['a','b','c','d'].map(operationId=>({operationId,status:'Pending'}));
 const groups=operations.map(({operationId:id})=>({operationIds:[id],changes:[{path:['students',{id}],after:{name:id}}]}));
 const j={operations,groups};groups[1].dependsOnOperationIds510=['a'];
 assert.deepEqual([...A.heldGroups326(j).keys()],[groups[1]]);
 operations[0].status='Acknowledged';
 assert.equal(A.heldGroups326(j).size,1);
 groups[0].completed=true;assert.equal(A.heldGroups326(j).size,0);
 groups[0].completed=false;operations[0].status='Rejected';
 operations[0].payload={transactionId:'q'};operations[2].payload={transactionId:'q'};
 assert.deepEqual([...A.heldGroups326(j).keys()],[groups[0],groups[1],groups[2]]);
 operations[0].status='AppliedButAckLost';
 assert.deepEqual([...A.heldGroups326(j).keys()],[groups[1],groups[2]]);
 operations.pop();assert.throws(()=>A.heldGroups326(j));
});
