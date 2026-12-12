'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {host,background}=require('../LazyRecords725/records-host.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw'),load=name=>fs.readFileSync(path.join(raw,name+'.js'),'utf8');
const endpoint='https://sync.invalid/api',auth={schoolId:'SCH-CHECK768',userId:'actor',deviceId:'D'};
const copy=value=>JSON.parse(JSON.stringify(value));
async function workspace(t,worker=true){
 const h=host(10),w=h.root,bg=background(h);
 t.after(()=>bg.api.stop());
 for(const file of ['operation-batch305.js','local-year-sync316.js','sync-ack317.js'])h.load(file);
 if(!worker)delete w.SchoolBackgroundSync349;
 const A=w.SchoolSyncAck317;
 const data={students:Array.from({length:5},(_,i)=>({id:'S'+i,name:'Name'+i})),settings:{schoolCode:auth.schoolId},v12:{}};
 const known={database:copy(data),revision:7,signature:'unchanged'};
 const events=[];
 Object.assign(w,{db:data,currentUser:{id:'actor',username:'test',role:'admin'},__schoolNativeInstallationId:'D',
  SchoolAutoSync:{baseline:()=>known,waitForLocalWrites430:async()=>events.push('wait'),commitLocal327:async save=>save(),saveLocal370:async()=>events.push('disk')}});
 data.students[0].name='original';
 const j=await A.createJournal(endpoint,auth,known,data);
 data._localSyncAck317=j;
 data.students[1].name='new';
 const append=()=>A.appendIndependent326(j,endpoint,auth,known,w.SchoolDelta250.uploadView719(data));
 return {w,h,bg,A,data,known,j,append,events};
}
test('real staged worker plans only uncovered changes and commits them in original order',async t=>{
 const {w,bg,A,data,j,append,events}=await workspace(t);
 const original=JSON.stringify(j.operations);
 data.students[2].name='held';data.students[3].name='excluded';
 data._localSyncV2={conflictPaths326:[['students',{id:'S2'}]],excludedChanges326:[{path:['students',{id:'S3'},'name'],afterExists:true,after:'excluded'}]};
 for(const name of ['diff368','apply368','journal368'])bg.api[name]=()=>assert.fail('unnecessary main thread round trip '+name);
 w.SchoolOperationBatch305={batches:()=>assert.fail('graph evaluated on UI')};
 await append();
 assert.equal(j.groups.length,2);assert.equal(j.groups[1].changes[0].after,'new');assert.equal(JSON.stringify(j.operations.slice(0,1)),original);
 assert.deepEqual(events,['wait','disk']);assert.ok(bg.statistics.packets>0);
 await append();assert.equal(j.groups.length,2);assert.deepEqual(events,['wait','disk','wait']);
 assert.equal(A.rows().length,2);
});
test('worker planning has the same business groups as the synchronous planner',async t=>{
 const [a,b]=await Promise.all([workspace(t),workspace(t,false)]);
 for(const h of [a,b]){h.data.students[2].name='second';h.data.students[3].name='third';await h.append();}
 const logical=h=>copy(h.j.groups.map(g=>[g.kind,g.changes,g.operationIds.length]));
 assert.deepEqual(logical(a),logical(b));
});
for(const change of ['tamper','role session','hold','new revision','missing proof','wrong device'])test('no append after '+change+' during planning',async t=>{
 const {bg,j,data,w,known,append,events}=await workspace(t),run=bg.api.independent768;
 bg.api.independent768=async input=>{
  const out=await run(input);
  if(change==='tamper')j.groups[0].changes[0].after='changed';
  if(change==='role session')w.currentUser={...w.currentUser};
  if(change==='hold')data._localSyncV2={conflictPaths326:[['students']]};
  if(change==='new revision')known.revision++;
  if(change==='missing proof')return {};
  if(change==='wrong device')out.append.deviceId='other';
  return out;
 };
 await assert.rejects(append(),e=>['LOCAL_BOUNDARY_CHANGED','SESSION_CHANGED','BACKGROUND_RESULT_INVALID'].includes(e.code));
 assert.equal(j.groups.length,1);assert.equal(j.operations.length,1);assert.ok(!events.includes('disk'));
});
test('a reopened covered attachment is guarded without reading its body or lazy payload JSON',async t=>{
 const {h,w,j,data,append,events}=await workspace(t);
 data.students[1].name='Name1';
 const value=[...h.bodies.values()][0];assert.ok(value);
 const key=[...h.bodies.keys()][0],ref={$schoolLazyBlob723:key,bytes:Buffer.byteLength(value)};
 const group=j.groups[0];group.changes.push({path:['studentAttachments292',{id:'A'}],afterExists:true,after:{id:'A',data:ref}});
 j.operations[0].payloadJson=ref;w.SchoolLazyMedia723.hydrate(j);
 const prior=h.counts.bodies;
 await append();assert.deepEqual(events,['wait']);assert.equal(h.counts.bodies,prior);
 const original=w.SchoolBackgroundSync349.independent768;
 w.SchoolBackgroundSync349.independent768=async input=>{const result=await original(input);group.changes.at(-1).after.data='edited';return result;};
 await assert.rejects(append(),{code:'LOCAL_BOUNDARY_CHANGED'});assert.equal(h.counts.bodies,prior);
});
function invoicing(){
 const audits=[],w={SchoolTransportManagement292Core:{audit(...args){audits.push(args[4]);}},SchoolDelta250:require(path.join(raw,'operation-delta250.js'))};
 vm.runInNewContext(load('invoice-sync-repair303'),{window:w});
 const row={id:'T',invoiceId:'I',studentId:'S',yearId:'Y',busId:'B',routeId:'R',fee:250,status:'active',active:true};
 const invoice={id:'I',studentId:'S',yearId:'Y',items:[{isTransport:true,busId:'B',routeId:'R',unitPrice:250}]};
 const db={transportAssignments:[row],invoices:[invoice],v12:{operationLedger:[]}},base=copy(db);
 const repair=()=>w.SchoolInvoiceSyncRepair303.repair(db,{id:'A'},base);
 return {row,invoice,db,base,repair,audits};
}
test('no historical ledger reads on unrelated sync or unchanged transport',()=>{
 const {db,base,repair}=invoicing();
 for(const source of [db,base])Object.defineProperty(source.v12,'operationLedger',{get(){assert.fail('history fetched for unrelated change');}});
 assert.equal(repair(),0);db.transportAssignments=[];assert.equal(repair(),0);
});
test('respect original actor, pending audit, first live invoice and cancel rules',()=>{
 const {row,db,base,repair,audits}=invoicing();
 base.transportAssignments=[];db.invoices.push({...db.invoices[0],cancelled:true});
 const audit={kind:'transportManagement292',recordId:'T',table:'transportAssignments',userId:'A',id:'audit1'};
 db.v12.operationLedger.push(audit);assert.equal(repair(),0);assert.equal(row.active,true);
 base.v12.operationLedger.push(copy(audit));assert.equal(repair(),1);assert.equal(row.active,true);
 db.invoices[0].status='cancelled';db.v12.operationLedger.push({...audit,id:'audit2',userId:'other'});
 assert.equal(repair(),1);assert.equal(row.status,'cancelled');assert.deepEqual(audits,['T','T']);
});

test('compacting completed history skips discarded payloads and retains the last 500 summaries',()=>{
 const w={};
 vm.runInNewContext(load('sync-ack317').replace('return {ownRename720','return {completedHistory768,ownRename720'),{window:w});
 const history=w.SchoolSyncAck317.completedHistory768;
 const operations=Array.from({length:560},(_,operationId)=>({
  operationId,status:'Acknowledged',get payload(){assert.fail('read payload');},get payloadJson(){assert.fail('read payloadJson');}
 }));
 const result=history({operations,history:[{operationId:-1}]});
 assert.equal(result.length,500);assert.deepEqual(copy(result[0]),{operationId:60,status:'Acknowledged'});
 assert.equal(result.at(-1).operationId,559);
 assert.deepEqual(copy(history({operations:operations.slice(-1),history:result})).map(x=>x.operationId),
  [...result.slice(1).map(x=>x.operationId),559]);
 assert.deepEqual(copy(history({operations:[],history:result})),copy(result));
});
test('sequential scans refresh LRU across pages and never expose private record metadata',()=>{
 const h=host(257*128),a=h.database.monthlyAssessments;
 const saved=a[0],nested=saved.nested;
 assert.deepEqual(Object.getOwnPropertySymbols(saved),[]);
 assert.deepEqual(Reflect.ownKeys(nested),Object.keys(h.rows[0].nested));
 assert.deepEqual(copy(saved),h.rows[0]);
 for(let i=1;i<256;i++)assert.equal(a[i*128].score,i*128%100);
 const pages=h.counts.pages;
 assert.equal(saved.score,0);assert.equal(a[256*128].id,h.rows[256*128].id);
 assert.equal(saved.nested,nested);assert.equal(h.counts.pages,pages+1);
 assert.equal(a[128].score,28);assert.equal(h.counts.pages,pages+2);
 saved.nested={status:'new'};assert.equal(nested.status,'approved');assert.equal(saved.nested.status,'new');
 h.root.__schoolUiGeneration313='changed';assert.throws(()=>saved.score,{code:'LOCAL_RECORD_PAGE_UNAVAILABLE725'});
});
test('native marker rehydration keeps content identity but plain copied markers cannot impersonate native fields',async t=>{
 const {j,append,h,w,data,known}=await workspace(t);
 data.students[1].name=known.database.students[1].name;
 const body=[...h.bodies.values()][0],key=[...h.bodies.keys()][0];
 const marker=()=>({$schoolLazyBlob723:key,bytes:Buffer.byteLength(body)});
 const first=j.operations[0],change=j.groups[0].changes[0];
 first.payloadJson=marker();change.image={data:marker()};w.SchoolLazyMedia723.hydrate(j);
 const api=w.SchoolBackgroundSync349,prepare=api.independent768;
 let native=true;
 api.independent768=async input=>{
  const result=await prepare(input);
  delete first.payloadJson;first.payloadJson=marker();
  change.image={data:marker()};
  if(native)w.SchoolLazyMedia723.hydrate(j);
  return result;
 };
 const before=h.counts.bodies;await append();assert.equal(h.counts.bodies,before);
 native=false;await assert.rejects(append(),{code:'LOCAL_BOUNDARY_CHANGED'});
});
