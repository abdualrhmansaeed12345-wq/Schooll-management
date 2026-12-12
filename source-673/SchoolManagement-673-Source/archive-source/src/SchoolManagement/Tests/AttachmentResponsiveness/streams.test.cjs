'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto,createHash}=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const script=name=>fs.readFileSync(path.join(raw,name+'.js'),'utf8');
const core=require(path.join(raw,'student-attachments292-core.js'));
const delta=require(path.join(raw,'operation-delta250.js'));
const actor={id:'U1',role:'admin',username:'admin',active:true};
const schoolId='SCH-TEST',endpoint='https://example.invalid/api/sync';
function pdf(size=90){
 const body=Buffer.alloc(size,65);body.write('%PDF-');
 return {size,name:'certificate.pdf',mime:'application/pdf',data:'data:application/pdf;base64,'+body.toString('base64')};
}
function school(){
 return {settings:{academicYearId:'Y1',schoolCode:schoolId},students:Array.from({length:26},(_,i)=>({id:'S'+i,name:'Test '+i,classId:i<8?'C1':'C2'})),guardians:[],studentAttachments292:[],v12:{operationLedger:[]}};
}
function ui(){
 const db=school(),nodes={},handlers={},reads=[],saves=[];
 for(const id of ['att292Type','att292Error','att292File','att292Expiry','att292RelatedType','att292RelatedId','att748Class','att748Result'])nodes[id]={value:'',appendChild(){}};
 nodes.att292Type.value='birthCertificate'; nodes.att748Class.value='C1';
 const document={createElement:()=>({dataset:{}}),getElementById:id=>nodes[id],querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(event,fn)=>handlers[event]=fn};
 const window={document,db,currentUser:actor,__schoolUiGeneration313:1,__schoolNativeHost:true,__schoolLazyBlobs723:true,
  SchoolAppHost:{readBlob723:(generation,key)=>{reads.push(key);return pdf().data;}},
  SchoolStudentAttachments292:core,SchoolAttachmentCompression326:{prepareData:async file=>file},SchoolOfflineData:{committed:async()=>true},
  saveDb:label=>{saves.push(label);return true;},toast:()=>{},v11OpenStudentProfile(){},SchoolBack:{enter(){}},SchoolStudentFiles:{}};
 const env=vm.createContext({window,document,Date,console,AbortController,Blob,URL,setTimeout,clearTimeout,atob});
 for(const file of ['lazy-media723','student-attachments292'])vm.runInContext(script(file),env);
 const click=(action,fields={})=>handlers.click({target:{dataset:{att292:action,...fields},disabled:false,closest(){return this;}},preventDefault(){}});
 const pick=async id=>{
  await click('pick',{student:'S'+id});
  await window.SchoolStudentFiles.picked({requestId:window.__schoolAttachmentRequest.id,...pdf()});
 };
 return {db,window,reads,saves,click,pick,release:()=>click('release-files'),nodes};
}
test('class release reads only selected document bodies and keeps the remaining media local',async t=>{
 const {db,window,pick,reads,saves,release,nodes}=ui();
 for(let i=0;i<16;i++)if(i!==7)await pick(i);
 const local=db._localSyncV2,media=window.SchoolLazyMedia723;
 assert.equal(local.attachmentDrafts748.length,15);
 const marker=letter=>({$schoolLazyBlob723:letter.repeat(64),bytes:pdf().data.length});
 for(const {row} of local.attachmentDrafts748)local.attachmentFiles748[row.id]=marker(row.classId==='C1'?'a':'b');
 for(let i=16;i<26;i++)core.create(db,actor,{studentId:'S'+i,typeId:'birthCertificate'},pdf()).data=marker('c');
 media.hydrate(db);reads.length=saves.length=0;
 await pick(7);
 const onPick=reads.length;reads.length=saves.length=0;
 await release();
 t.diagnostic(JSON.stringify({onPick,releaseReads:reads.length,saves:saves.length}));
 assert.equal(db.studentAttachments292.length,18,nodes.att748Result.textContent);
 assert.equal(local.attachmentDrafts748.length,8);
 assert.equal(db.v12.operationLedger.length,18);
 assert.equal(onPick,0);assert.deepEqual(reads,Array(7).fill('a'.repeat(64)));
 assert.equal(saves.length,2);
 for(const {row} of local.attachmentDrafts748)assert.equal(media.reference(local.attachmentFiles748,row.id).marker.$schoolLazyBlob723,'b'.repeat(64));
 assert.ok(!delta.uploadSnapshot346(db)._localSyncV2?.attachmentFiles748);
});
async function transfer(size=1024*1024){
 const base=school(),db=structuredClone(base),disk=[];
 core.create(db,actor,{studentId:'S1',typeId:'birthCertificate'},pdf(size));
 const window={db,currentUser:actor,crypto:webcrypto,navigator:{onLine:true},__schoolNativeHost:true,
  SchoolDelta250:delta,SchoolOperationBatch305:require(path.join(raw,'operation-batch305.js')),
  SchoolSyncProfileCore:{config:()=>({endpoint,schoolId})},SchoolBackgroundSync349:{planningAvailable368:()=>true},
  SchoolAutoSync:{saveLocal370:async()=>disk.push(db._localSyncAck317.operations.map(o=>o.status)),commitLocal327:async f=>f(),checkpoint316(){}}};
 const code=script('sync-ack317').replace(/return \{(?=[^}\n]*\brequest,rows,createJournal,)/,'return {probe:{persist,durableDocumentPacket460},');
 vm.runInNewContext(code,{window,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout,btoa,atob});
 const sync=window.SchoolSyncAck317;
 const j=db._localSyncAck317=await sync.createJournal(endpoint,{schoolId,userId:actor.id},{database:base,revision:1},db);
 assert.ok(j.operations.length>2);assert.ok(j.operations[0].payload.fragment);
 const packets=sync.operationPackets(j.operations);
 const options={streamDocumentOriginals460:true,deferPending360:true,deferAckCommit317:true};
 const send=async(body)=>{
  const ops=body.operations;
  for(const op of ops)assert.equal(createHash('sha256').update(op.payloadJson).digest('hex'),op.payloadHash);
  return {ok:true,schoolId,serverRevision:2,acknowledgedOperationIds:ops.map(o=>o.operationId),rejectedOperations:[],
   operations:ops.map(o=>({operationId:o.operationId,status:o.payload.commit?'Applied':'Prepared',serverRevision:2}))};
 };
 return {base,send,window,j,sync,packets,disk,deliver:(packet,fn=send)=>sync.deliver(j,packet,fn,options)};
}
test('one native snapshot covers all verified fragments until the final checkpoint',async t=>{
 const {j,sync,packets,disk,deliver}=await transfer();
 await sync.probe.persist(j);
 for(const packet of packets)await deliver(packet);
 t.diagnostic(JSON.stringify({parts:j.operations.length,packets:packets.length,saves:disk.length}));
 assert.equal(j.operations.at(-1).serverPhase,'Applied');
 assert.ok(j.operations.slice(0,-1).every(o=>o.serverPhase==='Prepared'));
 assert.equal(disk.length,1);
});
test('release restores every draft before isolating a bad file',async()=>{
 const {db,pick,release}=ui();
 for(let i=0;i<4;i++)await pick(i);
 const local=db._localSyncV2,id=local.attachmentDrafts748[2].row.id;
 local.attachmentFiles748[id]='broken';
 await release();
 assert.deepEqual(Array.from(db.studentAttachments292,r=>r.studentId),['S0','S1','S3']);
 assert.deepEqual(Object.keys(local.attachmentFiles748),[id]);
 assert.equal(local.attachmentDrafts748.length,1);
 assert.equal(db.v12.operationLedger.length,3);
});
test('uncertain local save retains immutable batch IDs and prevents sync until retry',async()=>{
 const {db,pick,window,release,click,saves}=ui();
 for(let i=0;i<5;i++)await pick(i);
 saves.length=0;
 let runs=0;
 window.SchoolAutoSync={run:async()=>runs++};window.SchoolOfflineData.committed=async()=>false;
 await release();
 assert.equal(runs,0);assert.equal(saves.length,1);
 const ids=()=>db.v12.operationLedger.map(row=>row.id);
 const saved=ids();assert.equal(saved.length,4);
 assert.equal(db._localSyncV2.attachmentDrafts748.length,1);
 window.SchoolOfflineData.committed=async()=>true;
 await click('retry-save');assert.deepEqual(ids(),saved);
 await release();assert.equal(runs,1);assert.equal(new Set(ids()).size,5);
});
test('scope and active workspace are checked again after yielding to navigation',async()=>{
 const {db,pick,window,release}=ui();
 await pick(0);
 const shifted=release();db.students[0].classId='C2';await shifted;
 assert.equal(db.studentAttachments292.length,0);
 db.students[0].classId='C1';
 const switched=release();window.db=school();await switched;
 assert.equal(db._localSyncV2.attachmentDrafts748.length,1);
 assert.equal(window.db.studentAttachments292.length,0);
});
test('the entire original fragment set, audit, actor and route are required',async()=>{
 const {j,window,sync,packets}=await transfer(380000);
 const eligible=()=>sync.probe.durableDocumentPacket460(j,packets[0]);
 assert.equal(eligible(),false);
 await sync.probe.persist(j);assert.equal(eligible(),true);
 const last=j.operations.at(-1),f=last.payload.fragment,group=j.groups[0];
 for(const [obj,key,next] of [[last,'payloadJson',last.payloadJson.slice(0,-1)+'x'],[f,'data','!'+f.data.slice(1)],[f,'contentHash','f'.repeat(64)],
   [last.payload,'commit',false],[last.payload,'partIndex',0],[j,'endpoint',endpoint+'/other'],[j,'userId','someone-else'],[j,'schoolId','SCH-FOREIGN'],
   [window,'__schoolNativeHost',false],[window.SchoolBackgroundSync349,'planningAvailable368',()=>false],
   [group,'changes',group.changes.filter(c=>c.path[0]!=='v12')],[group,'operationIds',group.operationIds.slice(0,-1)]]){
  const original=obj[key];obj[key]=next;assert.equal(eligible(),false,key);obj[key]=original;assert.equal(eligible(),true,key);
 }
});
test('reopening a fragmented journal does not read every payload for every part',async()=>{
 const {j,window,sync,packets,deliver}=await transfer(480000);
 const values=new Map(),reads=[];
 window.document={dispatchEvent(){}};window.CustomEvent=class{};window.__schoolLazyBlobs723=true;window.__schoolUiGeneration313=2;
 window.SchoolAppHost={readBlob723:(gen,sha)=>{reads.push(sha);return values.get(sha);}};
 vm.runInNewContext(script('lazy-media723'),{window});
 for(const op of j.operations){
  values.set(op.payloadHash,op.payloadJson);op.payloadJson={$schoolLazyBlob723:op.payloadHash,bytes:Buffer.byteLength(op.payloadJson)};
 }
 window.SchoolLazyMedia723.hydrate(j);
 await sync.probe.persist(j);
 for(const packet of packets)assert.equal(sync.probe.durableDocumentPacket460(j,packet),true);
 assert.equal(reads.length,0);
 await deliver(packets[0]);assert.deepEqual(reads,[packets[0][0].payloadHash]);
 const last=j.operations.at(-1);last.payloadJson=values.get(last.payloadHash);
 assert.equal(sync.probe.durableDocumentPacket460(j,packets[0]),false);
});
test('a lost fragment response persists the uncertainty without completing any group',async()=>{
 const {j,sync,window,disk,packets,deliver}=await transfer(420000);
 await sync.probe.persist(j);
 await assert.rejects(deliver(packets[0],async()=>{window.navigator.onLine=false;throw Object.assign(Error('lost response'),{code:'NETWORK_TIMEOUT'});}));
 assert.ok(disk.length>1);
 assert.equal(j.groups[0].completed,false);
 assert.notEqual(disk.at(-1)[0],'Acknowledged');
 assert.ok(j.operations.every(op=>!op.serverRevision));
});
test('full sync allows UI tasks between packets and commits only after server confirmation',async()=>{
 const {base,j,window,sync,disk,send}=await transfer();
 const known={database:base,revision:1};
 Object.assign(window.SchoolBackgroundSync349,{diff368:async(a,b)=>delta.diff(a,b),apply368:async(a,b)=>delta.apply(a,b),
  windows368:async journal=>sync.deliveryWindows(journal).map(groups=>groups.map(g=>g.operationIds[0])),
  predict368:async(a,g,r)=>sync.predictAccepted327(a,g,r)});
 let checkpoints=0,pushes=0,inputTurns=0;
 window.SchoolAutoSync.checkpoint316=async (server,revision)=>{
  assert.equal(revision,2);assert.equal(server.studentAttachments292[0].data,pdf(1024*1024).data);
  assert.ok(j.groups.every(g=>g.completed));checkpoints++;return {journalCommitted317:true};
 };
 const rawSend=async(_,request)=>{
  if(request.action==='health')return {ok:true,schoolId,syncPayloadFragmentVersion:1};
  if(request.action==='sync_pull')return {ok:true,schoolId,deltaFrom:1,revision:2,serverRevision:2,changes:j.groups[0].changes,hasMore:false};
  assert.equal(request.action,'sync_push');assert.equal(checkpoints,0);
  assert.equal(inputTurns,pushes);
  pushes++;setTimeout(()=>inputTurns++,0);
  return send(request);
 };
 await sync.probe.persist(j);
 const out=await sync.request(endpoint,{action:'sync',schoolId,database:window.db},known,rawSend);
 assert.equal(out.partial,false);assert.ok(pushes>=10);
 assert.equal(checkpoints,1);assert.equal(disk.length,1);
});
test('automatic wakes coalesce during import, manual sync and the bounded wake still run',async()=>{
 const {harness}=require('../AutoSync493/harness.cjs');
 for(const manual of [true,false]){
  const h=harness();h.w.SchoolStudentFiles={attachmentBatchActive:()=>true};
  assert.equal(await h.api.run(),false);assert.equal(h.requests.length,0);
  await h.advance(1250);assert.equal(h.requests.length,0);
  if(manual)assert.equal(await h.api.run(true),true);
  else await h.advance(250);
  assert.equal(h.requests.length,1);
 }
});
test('large independent imports preserve append order, actor audits and server validation',()=>{
 const {A,G,D,fixture,clone,time}=require('../SyncMedia454/attachments454-fixtures.cjs');
 const planner=require(path.join(raw,'operation-batch305.js'));
 const before=fixture(),record=pdf(1024*1024);
 before.students=Array.from({length:10},(_,i)=>({...before.students[0],id:'S'+i}));
 const after=clone(before);
 for(const pupil of after.students)A.create(after,after.users[0],{studentId:pupil.id,typeId:'birthCertificate'},record,time);
 const changes=D.diff(before,after),groups=planner.batches(changes,after);
 assert.equal(groups.length,2);
 let state=before;
 for(const group of groups){
  const next=D.apply(state,group);
  const files=group.filter(c=>c.path[0]==='studentAttachments292');
  assert.ok(files.reduce((n,c)=>n+c.after.size,0)<=8*1024*1024);
  assert.equal(files.length*2,group.length);
  for(const c of files)assert.ok(group.some(a=>a.after.recordId===c.after.id));
  G.validate({before:state,after:next,actor:after.users[0],changes:group});
  state=next;
 }
 assert.ok(D.equal(state,after));
 const audit=changes.find(c=>c.after?.action==='add');
 audit.after.action='replace';
 assert.equal(planner.batches(changes,after).length,1);
 audit.after.action='add';
 assert.equal(planner.batches(changes.filter(c=>c!==audit),after).length,1);
});
