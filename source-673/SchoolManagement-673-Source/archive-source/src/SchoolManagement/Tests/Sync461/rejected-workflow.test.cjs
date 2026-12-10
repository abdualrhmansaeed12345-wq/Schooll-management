'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),D=require('../../Resources/Raw/operation-delta250.js'),I=require('../../Resources/Raw/sync-issue415-core.js'),source=fs.readFileSync(path.join(root,'Resources/Raw/sync-ack317.js'),'utf8'),conflictSource=fs.readFileSync(path.join(root,'Resources/Raw/sync-conflict305-core.js'),'utf8');
const copy=x=>structuredClone(x),endpoint='https://repair-fixture.invalid/api/sync',schoolId='SCH-REPAIRAB';
async function fixture(options={}){
 const base={settings:{schoolCode:schoolId,schoolName:'Original',language:'ar'},users:[{id:'ADMIN',username:'admin',role:'admin',active:true},{id:'TEACHER',username:'teacher',role:'teacher',active:true,name:'Original teacher'}],students:[],invoices:[],v12:{}};
 if(options.setup)options.setup(base);
 const local=copy(base),target=options.change||((d)=>{d.settings.schoolName='Rejected';});target(local);
 const user=local.users[0],events=[],disk=[],receipts=new Map(),decisions=new Map();let current=copy(base),revision=1,saves=0,known={database:copy(base),revision:1};
 const window={db:local,currentUser:user,crypto:webcrypto,navigator:{onLine:true},SchoolDelta250:D,SchoolSyncIssue415:I,SchoolSyncProfileCore:{config:()=>({endpoint,schoolId:window.db.settings.schoolCode})},localStorage:{setItem:(_k,s)=>disk.push(JSON.parse(s))},document:{dispatchEvent:()=>{}},CustomEvent:class{},__schoolNativeInstallationId:'SYNTHETIC-REPAIR-DEVICE'};
 const ctx={window,globalThis:window,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout};
 vm.runInNewContext(conflictSource,ctx,{filename:'sync-conflict305-core.js'});vm.runInNewContext(source,ctx,{filename:'sync-ack317.js'});
 if(options.initialBatcher)window.SchoolOperationBatch305=options.initialBatcher;
 const A=window.SchoolSyncAck317,journal=await A.createJournal(endpoint,{schoolId,deviceId:window.__schoolNativeInstallationId},known,local);local._localSyncAck317=journal;
 for(const op of journal.operations){op.status='Rejected';op.retryCount=1;op.receivedByServer=true;op.lastError={code:'BUSINESS_RULE_REJECTED',message:'Synthetic rejection',retryable:false};receipts.set(op.operationId,{operationId:op.operationId,status:'Failed',phase:'Failed',revision:0,payloadHash:op.payloadHash,errorCode:'BUSINESS_RULE_REJECTED',message:'Synthetic rejection',retryable:false});}
 const original=journal.operations[0],allOriginals=copy(journal.operations.map(A.wireOperation));
 window.SchoolAutoSync={
  state:()=>({running:false,paused:true}),waitForLocalWrites430:async()=>{},baseline:()=>known,
  saveLocal370:async()=>{saves++;events.push('save');await options.onSave?.({window,journal,events,saves});if(saves===options.failSave)throw Error('Synthetic save failure');disk.push(copy(window.db));},
  commitLocal327:async fn=>fn(),
  commitRepair461:async context=>{
   events.push('atomic');assert.equal(context.validate('before'),true);
   const before=copy(D.uploadSnapshot346(window.db)),priorKnown=known,owner=context.stage();assert.equal(context.validate('staged'),true);
   const meta=Object.fromEntries(Object.entries(window.db).filter(([key])=>key.startsWith('_local')));for(const key of Object.keys(window.db))delete window.db[key];Object.assign(window.db,copy(context.candidate),meta);
   try{
    if(options.atomicFailure)throw Error('Synthetic atomic failure');
    known={database:copy(context.remote),revision:context.revision};await window.SchoolAutoSync.saveLocal370();
    assert.equal(context.validate('after'),true);return {repairCommitted461:true,journalCommitted317:true};
   }catch(e){
    context.rollback(owner);const held=Object.fromEntries(Object.entries(window.db).filter(([key])=>key.startsWith('_local')));for(const key of Object.keys(window.db))delete window.db[key];Object.assign(window.db,before,held);known=priorKnown;throw e;
   }
  }
 };
 async function send(packet){
  events.push(packet.action);
  await options.onSend?.({packet,window,journal,receipts,events});
  if(packet.action==='health')return {ok:true,rejectedRepair461Version:options.oldService?undefined:1};
  if(packet.action==='sync_status'){
   let rows=packet.operationIds.map(id=>copy(receipts.get(id)||{operationId:id,status:'NotFound'}));if(options.status)rows=options.status(rows,{journal,original});
   return {ok:true,schoolId:options.wrongSchool?'SCH-WRONGAB':schoolId,operations:rows};
  }
  if(packet.action==='sync_pull')return {ok:true,schoolId,deltaFrom:packet.after,revision,serverRevision:revision,hasMore:false,changes:packet.after===revision?[]:D.diff(base,current)};
  if(packet.action==='sync_retire461'){
   if(decisions.has(packet.repairId))return copy(decisions.get(packet.repairId).result);
   if(packet.reviewRevision!==revision)throw Object.assign(Error('Server changed'),{code:'REPAIR_SERVER_CHANGED'});
   const operations=packet.operations.map(op=>({operationId:op.operationId,payloadHash:op.payloadHash,status:'Failed',phase:'Failed',revision:0,errorCode:'OPERATION_RETIRED461',repairId:packet.repairId}));
   const result={ok:true,schoolId,retirementVersion461:1,repairId:packet.repairId,mode:packet.mode,reviewRevision:revision,serverRevision:revision,retiredAt:'2026-10-27T20:00:00.000Z',operations};
   decisions.set(packet.repairId,{request:copy(packet),result:copy(result)});
   for(const row of operations)receipts.set(row.operationId,{...row,message:JSON.stringify({repairId:packet.repairId,mode:packet.mode}),retryable:false});
   if(options.lostRetireResponse){options.lostRetireResponse=false;throw Error('Synthetic response lost after server commit');}
   return result;
  }
  if(packet.action==='sync_repair_status461'){const stored=decisions.get(packet.repairId);return {ok:true,schoolId,retirementVersion461:1,...copy(stored)};}
  throw Error('Unexpected '+packet.action);
 }
 return {A,window,base,local,journal,original,allOriginals,send,events,disk,receipts,decisions,get known(){return known},get current(){return current},update(fn){fn(current);revision++;},setKnown(d,r){known={database:copy(d),revision:r}},async review(mode='cancel',reason='Synthetic reviewed decision'){return A.reviewRejected461(original.operationId,mode,reason,send);}};
}
test('cancel restores the current server value, retires original without ACK, saves full audit, and creates no echo operation',async()=>{
 const f=await fixture();const review=await f.review();assert.equal(review.conflicts.length,0);const result=await f.A.applyRepair461(review.token,{},f.send);
 assert.equal(result.acknowledged,false);assert.equal(result.replacements,0);assert.equal(f.local.settings.schoolName,'Original');assert.equal(f.original.status,'Skipped');assert.equal(f.original.repairKind326,'CancelledData461');
 assert.equal(f.journal.repairAudit461.length,1);assert.deepEqual(copy(f.journal.repairAudit461[0].originals.map(f.A.wireOperation)),f.allOriginals);assert.equal(f.journal.repairIntent461,undefined);
 assert.ok(f.events.indexOf('save')<f.events.indexOf('sync_retire461'));assert.ok(f.events.indexOf('sync_retire461')<f.events.indexOf('atomic'));assert.equal(f.local._localSyncV2?.excludedChanges326,undefined);
});
test('saved correction really changes the record and queues a new immutable payload from confirmed server before-value',async()=>{
 const f=await fixture();f.local.settings.schoolName='Corrected';const review=await f.review('correct');const result=await f.A.applyRepair461(review.token,{},f.send);
 assert.equal(result.replacements,1);const op=f.journal.operations.find(o=>o.status==='Pending');assert.notEqual(op.operationId,f.original.operationId);
 assert.equal(op.payload.changes[0].before,'Original');assert.equal(op.payload.changes[0].after,'Corrected');assert.equal(f.local.settings.schoolName,'Corrected');assert.equal(f.original.repairKind326,'CorrectedData461');
 assert.equal(D.apply(f.current,op.payload.changes).settings.schoolName,'Corrected');assert.deepEqual(copy(f.A.wireOperation(f.original)),f.allOriginals[0]);
});
test('revert a rejected setting after another device changes it adopts the latest value without creating a stale echo',async()=>{
 const f=await fixture();f.local.settings.schoolName='Original';f.update(d=>d.settings.schoolName='Other device');
 const review=await f.review('correct');assert.equal(review.conflicts.length,0);const result=await f.A.applyRepair461(review.token,{},f.send);
 assert.equal(f.local.settings.schoolName,'Other device');assert.equal(result.replacements,0);assert.equal(f.known.revision,2);
});
test('cancellation also restores latest remote settings when the cached baseline was advanced independently',async()=>{
 const f=await fixture();f.update(d=>d.settings.schoolName='New server');f.setKnown(f.current,2);
 const review=await f.review();await f.A.applyRepair461(review.token,{},f.send);assert.equal(f.local.settings.schoolName,'New server');
});
test('competing edit requires an explicit conflict choice and corrected before-value follows remote',async()=>{
 const f=await fixture();f.local.settings.schoolName='My correction';f.update(d=>d.settings.schoolName='Other device');
 const review=await f.review('correct');assert.equal(review.conflicts.length,1);await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),/اختر قيمة/);
 assert.equal(f.decisions.size,0);const result=await f.A.applyRepair461(review.token,{[review.conflicts[0].id]:'local'},f.send);assert.equal(result.replacements,1);
 const change=f.journal.operations.find(o=>o.status==='Pending').payload.changes[0];assert.equal(change.before,'Other device');assert.equal(change.after,'My correction');
});
test('server changes between review and confirmation require a fresh review',async()=>{
 const f=await fixture(),review=await f.review();f.update(d=>d.settings.schoolName='Newer');
 await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),e=>e.code==='REPAIR_SERVER_CHANGED');assert.equal(f.decisions.size,0);assert.equal(f.local.settings.schoolName,'Rejected');
});
test('unchanged rejection cannot be called a correction',async()=>{
 const f=await fixture(),review=await f.review('correct');await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),e=>e.code==='REPAIR_DATA_UNCHANGED');assert.equal(f.decisions.size,0);
});
for(const role of ['teacher','financialmanager'])test('non-system-admin '+role+' cannot open a repair or cancel',async()=>{
 const f=await fixture();Object.assign(f.window.currentUser,{role,username:'ordinary',isFullAdmin:false});
 await assert.rejects(()=>f.review(),e=>e.code==='SYSTEM_ADMIN_REQUIRED');assert.equal(f.events.length,0);
});
test('a revoked system admin on the server cannot commit a local repair',async()=>{
 const f=await fixture();f.update(d=>{d.users[0].active=false;});await assert.rejects(()=>f.review(),e=>e.code==='SYSTEM_ADMIN_REQUIRED');assert.equal(f.decisions.size,0);
});
for(const type of ['Applied','Prepared','positive failed revision','wrong hash','duplicate','not found after send','wrong school','old service'])test('rejects unproven state: '+type,async()=>{
 const opts={};if(type==='wrong school')opts.wrongSchool=true;else if(type==='old service')opts.oldService=true;else opts.status=rows=>{
  const row=rows[0];if(type==='Applied')Object.assign(row,{status:'Applied',phase:'Applied',revision:2});if(type==='Prepared')Object.assign(row,{status:'Applied',phase:'Prepared',revision:2});
  if(type==='positive failed revision')row.revision=1;if(type==='wrong hash')row.payloadHash='0'.repeat(64);if(type==='duplicate')rows.push(copy(row));if(type==='not found after send'){row.status='NotFound';delete row.phase;}return rows;
 };
 const f=await fixture(opts);await assert.rejects(()=>f.review());assert.equal(f.decisions.size,0);assert.equal(f.original.status,'Rejected');
});
for(const phase of ['hash','membership','business','session','status'])test('TOCTOU rejects '+phase+' mutation while status is awaited',async()=>{
 let done=false;const f=await fixture({onSend:({packet,window,journal})=>{if(done||packet.action!=='sync_status')return;done=true;
  if(phase==='hash')journal.operations[0].payloadHash='0'.repeat(64);if(phase==='membership')journal.groups[0].operationIds.push('OP-MISSING-00000');
  if(phase==='business')window.db.settings.schoolName='New local edit';if(phase==='session')window.currentUser={...window.currentUser};if(phase==='status')journal.operations[0].status='Acknowledged';
 }});
 await assert.rejects(()=>f.review(),e=>e.code==='REPAIR_REVIEW_CHANGED');assert.equal(f.decisions.size,0);
});
test('durable intent save failure prevents the server mutation',async()=>{
 const f=await fixture({failSave:2}),review=await f.review();await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),/Synthetic save failure/);
 assert.equal(f.decisions.size,0);assert.equal(f.original.status,'Rejected');assert.equal(f.journal.repairIntent461,undefined);
});
test('lost server response preserves intent and can recover the same retirement once',async()=>{
 const f=await fixture({lostRetireResponse:true});let review=await f.review();await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),/response lost/);
 assert.equal(f.decisions.size,1);assert.equal(f.original.status,'Rejected');assert.equal(f.journal.repairIntent461.phase,'AwaitingServer');
 review=await f.review();await f.A.applyRepair461(review.token,{},f.send);assert.equal(f.decisions.size,1);assert.equal(f.local.settings.schoolName,'Original');
});
test('atomic local failure restores original status and business data but retains the proven retirement for recovery',async()=>{
 const f=await fixture({atomicFailure:true}),review=await f.review();await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),/atomic failure/);
 assert.equal(f.original.status,'Rejected');assert.equal(f.local.settings.schoolName,'Rejected');assert.equal(f.journal.repairIntent461.phase,'ServerRetired');assert.equal(f.journal.repairAudit461.length,0);assert.equal(f.known.revision,1);
});
test('old backup without local intent recovers the server retirement and cannot resurrect the rejected original',async()=>{
 const f=await fixture({lostRetireResponse:true});const originalDb=copy(f.local);let review=await f.review();await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send));
 delete f.journal.repairIntent461;assert.equal(f.local.settings.schoolName,originalDb.settings.schoolName);
 review=await f.review();assert.equal(review.recovering,true);await f.A.applyRepair461(review.token,{},f.send);assert.ok(f.events.includes('sync_repair_status461'));assert.equal(f.decisions.size,1);assert.equal(f.local.settings.schoolName,'Original');
});
test('an independent pending invoice remains eligible while a rejected setting is held and repaired',async()=>{
 const f=await fixture();const next=copy(f.base);next.invoices.push({id:'INV-SAFE',total:40});const added=await f.A.createJournal(endpoint,{schoolId,deviceId:f.journal.deviceId},f.known,next);
 f.local.invoices.push(...next.invoices);f.journal.operations.push(...added.operations);f.journal.groups.push(...added.groups);
 const held=f.A.heldGroups326(f.journal);assert.equal(held.has(added.groups[0]),false);const wire=copy(f.A.wireOperation(added.operations[0]));
 const review=await f.review();await f.A.applyRepair461(review.token,{},f.send);assert.deepEqual(copy(f.A.wireOperation(added.operations[0])),wire);assert.equal(added.operations[0].status,'Pending');assert.equal(f.local.invoices[0].id,'INV-SAFE');assert.equal(f.journal.operations.filter(o=>o.status==='Pending').length,1);
});
test('dependent local work is preserved and cancellation is explicitly blocked',async()=>{
 const f=await fixture({change:d=>d.students.push({id:'NEW-STUDENT',name:'Local student'})});
 f.local.invoices.push({id:'DEP-INVOICE',studentId:'NEW-STUDENT',total:50});
 await assert.rejects(()=>f.review(),e=>e.code==='REPAIR_DEPENDENCIES'&&e.details.localChanges===true);assert.equal(f.local.students.length,1);assert.equal(f.local.invoices.length,1);assert.equal(f.decisions.size,0);
});
test('cancel rejected request decision restores hosted request rather than deleting it',async()=>{
 const f=await fixture({setup:d=>{d.v12.leaveRequests=[{id:'LEAVE-1',userId:'TEACHER',staffId:'STAFF-1',status:'قيد المراجعة',from:'2026-10-27',to:'2026-10-27'}];},change:d=>{Object.assign(d.v12.leaveRequests[0],{status:'مرفوض',approvedBy:'ADMIN',decidedAt:'2026-10-27T10:00:00Z'});}});
 const review=await f.review();assert.equal(review.records[0].recordId,'LEAVE-1');await f.A.applyRepair461(review.token,{},f.send);assert.equal(f.local.v12.leaveRequests.length,1);assert.equal(f.local.v12.leaveRequests[0].status,'قيد المراجعة');
});
test('diagnostic targets preserve exact IDs and prioritize hosted request over ledger',()=>{
 const db={users:[{id:'T',fullName:'Synthetic teacher'}],v12:{leaveRequests:[{id:'REQ-1',userId:'T',status:'مرفوض'}]}},changes=[{path:['v12','operationLedger',{id:'LOG-1'}],afterExists:true,after:{id:'LOG-1'}},{path:['v12','leaveRequests',{id:'REQ-1'},'status'],beforeExists:true,before:'قيد المراجعة',afterExists:true,after:'مرفوض'}];
 const targets=I.records({payload:{changes}},db);assert.equal(targets.length,1);assert.equal(targets[0].recordId,'REQ-1');assert.equal(targets[0].route,'leaveRequestsV12');assert.equal(targets[0].recordName,'Synthetic teacher');
});
test('diagnostic formatting redacts nested credentials',()=>assert.deepEqual(I.safeValue({id:'x',passwordHash:'SECRET',nested:{token:'SECRET',name:'Public'}}),{id:'x',passwordHash:'بيان أمني محفوظ',nested:{token:'بيان أمني محفوظ',name:'Public'}}));

test('all terminally failed originals of a complete multipart group are verified and retired together',async()=>{
 const f=await fixture({setup:d=>{for(let i=0;i<70;i++)d.settings['field'+i]=0;},change:d=>{for(let i=0;i<70;i++)d.settings['field'+i]=1;}});
 assert.equal(f.journal.operations.length,2);const review=await f.review(),result=await f.A.applyRepair461(review.token,{},f.send);assert.equal(result.retired,2);assert.equal(result.replacements,0);
 for(let i=0;i<70;i++)assert.equal(f.local.settings['field'+i],0);assert.equal(f.journal.repairAudit461[0].originals.length,2);
});
test('complete fragmented rejected originals retain exact hashes and cancel as one verified group',async()=>{
 const f=await fixture({change:d=>d.settings.longSyntheticNotes='Synthetic fragment content '.repeat(14000)});
 assert.ok(f.journal.operations.length>1);assert.ok(f.original.payload.fragment);const originalHashes=copy(f.journal.operations.map(o=>o.payloadHash));
 const review=await f.review(),result=await f.A.applyRepair461(review.token,{},f.send);assert.equal(result.retired,originalHashes.length);assert.equal(f.local.settings.longSyntheticNotes,undefined);
 assert.deepEqual(copy(f.journal.repairAudit461[0].originals.map(o=>o.payloadHash)),originalHashes);
});
test('incomplete multipart membership cannot retire a subset',async()=>{
 const f=await fixture({setup:d=>{for(let i=0;i<70;i++)d.settings['field'+i]=0;},change:d=>{for(let i=0;i<70;i++)d.settings['field'+i]=1;}});
 f.journal.groups[0].operationIds.pop();await assert.rejects(()=>f.review());assert.equal(f.decisions.size,0);
});
test('duplicate operation identity in the journal is rejected before proof',async()=>{
 const f=await fixture();f.journal.operations.push(copy(f.original));await assert.rejects(()=>f.review());assert.equal(f.decisions.size,0);
});
test('never-sent missing original receives a permanent server retirement before local cancellation',async()=>{
 const f=await fixture();Object.assign(f.original,{status:'Pending',retryCount:0,receivedByServer:false,lastAttemptAt:null});f.receipts.delete(f.original.operationId);
 const review=await f.review();await f.A.applyRepair461(review.token,{},f.send);assert.equal(f.receipts.get(f.original.operationId).errorCode,'OPERATION_RETIRED461');assert.equal(f.local.settings.schoolName,'Original');
});
test('edits made while retirement response is in flight are preserved and require a new local review',async()=>{
 let mutate=false;const f=await fixture({onSend:({packet,window})=>{if(mutate&&packet.action==='sync_retire461')window.db.settings.schoolName='Newer unsynchronized edit';}});
 const review=await f.review();mutate=true;await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),e=>e.code==='REPAIR_REVIEW_CHANGED');assert.equal(f.local.settings.schoolName,'Newer unsynchronized edit');assert.equal(f.original.status,'Rejected');assert.equal(f.journal.repairIntent461.phase,'AwaitingServer');
});

async function linkedFixture612(){
 const f=await fixture({change:d=>d.students.push({id:'NEW-STUDENT',name:'Local student'})});
 const next=copy(f.local);delete next._localSyncAck317;
 next.invoices.push({id:'DEP-INVOICE',studentId:'NEW-STUDENT',total:50});
 const added=await f.A.createJournal(endpoint,{schoolId,deviceId:f.journal.deviceId},{database:copy(D.uploadSnapshot346(f.local)),revision:1},next);
 f.local.invoices.push(...next.invoices);f.journal.operations.push(...added.operations);f.journal.groups.push(...added.groups);
 const independent=copy(f.base);independent.settings.language='en';
 const safe=await f.A.createJournal(endpoint,{schoolId,deviceId:f.journal.deviceId},f.known,independent);
 f.local.settings.language='en';f.journal.operations.push(...safe.operations);f.journal.groups.push(...safe.groups);
 return {f,added,safe,review:()=>f.A.reviewRejected461(f.original.operationId,'cancel','Explicit linked cancellation review',f.send,null,true)};
}
test('612 explicit review includes linked unsent invoice, preserves independent work, no retirement until confirmation',async()=>{
 const {f,added,safe,review}=await linkedFixture612();
 await assert.rejects(()=>f.review(),e=>e.code==='REPAIR_DEPENDENCIES');
 const plan=await review();assert.equal(plan.groupCount,2);assert.equal(plan.linkedReview612,true);assert.equal(f.decisions.size,0);
 assert.ok(plan.operationIds.includes(added.operations[0].operationId));assert.ok(!plan.operationIds.includes(safe.operations[0].operationId));
 const result=await f.A.applyRepair461(plan.token,{},f.send);assert.equal(result.retired,2);assert.equal(f.local.students.length,0);assert.equal(f.local.invoices.length,0);assert.equal(f.local.settings.language,'en');assert.equal(safe.operations[0].status,'Pending');assert.equal(f.journal.repairAudit461.length,1);
});
test('612 linked cancellation refuses applied or uncertain dependent original',async()=>{
 const {f,added,review}=await linkedFixture612();const op=added.operations[0];f.receipts.set(op.operationId,{operationId:op.operationId,status:'Applied',phase:'Applied',revision:2,payloadHash:op.payloadHash});
 await assert.rejects(review,e=>e.code==='REPAIR_EFFECT_UNRESOLVED');assert.equal(f.decisions.size,0);assert.equal(f.local.invoices.length,1);assert.equal(f.local.students.length,1);
});
test('612 linked cancellation does not discard dependent work outside durable outbox',async()=>{
 const f=await fixture({change:d=>d.students.push({id:'NEW-STUDENT',name:'Local student'})});f.local.invoices.push({id:'UNQUEUED',studentId:'NEW-STUDENT',total:50});
 await assert.rejects(()=>f.A.reviewRejected461(f.original.operationId,'cancel','Explicit linked cancellation review',f.send,null,true),e=>e.code==='REPAIR_DEPENDENCIES'&&e.details.localChanges===true);assert.equal(f.decisions.size,0);assert.equal(f.local.invoices.length,1);
});

test('612 explicit scheduler dependencies cannot be bypassed by single cancellation',async()=>{
 const f=await fixture();const next=copy(f.base);next.settings.language='en';
 const dependent=await f.A.createJournal(endpoint,{schoolId,deviceId:f.journal.deviceId},f.known,next);
 dependent.groups[0].dependsOnOperationIds510=[f.original.operationId];
 f.local.settings.language='en';f.journal.operations.push(...dependent.operations);f.journal.groups.push(...dependent.groups);
 await assert.rejects(()=>f.review(),e=>e.code==='REPAIR_DEPENDENCIES'&&e.details.operationIds.includes(dependent.operations[0].operationId));
 const plan=await f.A.reviewRejected461(f.original.operationId,'cancel','Explicit dependency review',f.send,null,true);
 assert.equal(plan.groupCount,2);assert.equal(f.decisions.size,0);
 const out=await f.A.applyRepair461(plan.token,{},f.send);assert.equal(out.retired,2);assert.equal(f.local.settings.language,'ar');assert.equal(f.local.settings.schoolName,'Original');
});

test('cancellation keeps a newer edit inside a rejected whole-record creation',async()=>{
 const f=await fixture({change:d=>d.students.push({id:'NEW-STUDENT',name:'Local student'})});
 f.local.students[0].name='More recent local edit';
 for(const linked of [false,true]){
  await assert.rejects(()=>f.A.reviewRejected461(f.original.operationId,'cancel','Keep more recent edits',f.send,null,linked),e=>e.code==='REPAIR_DEPENDENCIES'&&e.details.localChanges===true);
  assert.equal(f.local.students[0].name,'More recent local edit');
  assert.equal(f.original.status,'Rejected');
  assert.equal(f.decisions.size,0);
 }
});

test('cancellation keeps a newer edit to the exact field of a rejected operation',async()=>{
 const f=await fixture();
 f.local.settings.schoolName='More recent local edit';
 await assert.rejects(()=>f.review(),e=>e.code==='REPAIR_DEPENDENCIES'&&e.details.localChanges===true);
 assert.equal(f.local.settings.schoolName,'More recent local edit');
 assert.equal(f.decisions.size,0);
 const correction=await f.review('correct');
 assert.equal((await f.A.applyRepair461(correction.token,{},f.send)).replacements,1);
 assert.equal(f.local.settings.schoolName,'More recent local edit');
});
test('retirement uses the matching known installation alias from the authenticated failure receipt',async()=>{
 const f=await fixture({status:rows=>rows.map(r=>({...r,originalDevice678:'LOCAL-TRANSPORT-ALIAS'}))});
 f.window.v1392DeviceCode=()=> 'LOCAL-TRANSPORT-ALIAS';
 const review=await f.review();
 await f.A.applyRepair461(review.token,{},f.send);
 assert.equal([...f.decisions.values()][0].request.originalDeviceId,'LOCAL-TRANSPORT-ALIAS');
 assert.equal(f.original.status,'Skipped');
});
test('a failure receipt from an unrelated device cannot retire a local operation',async()=>{
 const f=await fixture({status:rows=>rows.map(r=>({...r,originalDevice678:'OTHER-DEVICE'}))});
 const review=await f.review();
 await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),{code:'REPAIR_DEVICE_MISMATCH'});
 assert.equal(f.decisions.size,0);
 assert.equal(f.original.status,'Rejected');
});
test('a saved, uncommitted old-device intent resumes after verifying an alias on its exact original',async()=>{
 let stop=true,alias=false;
 const f=await fixture({
  status:rows=>rows.map(r=>alias?{...r,originalDevice678:'LOCAL-TRANSPORT-ALIAS'}:r),
  onSend:({packet})=>{if(stop&&packet.action==='sync_retire461')throw Error('identity mismatch');}
 });
 f.window.v1392DeviceCode=()=> 'LOCAL-TRANSPORT-ALIAS';
 let review=await f.review();
 await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),/identity mismatch/);
 assert.equal(f.journal.repairIntent461.phase,'AwaitingServer');
 stop=false;alias=true;
 review=await f.review();await f.A.applyRepair461(review.token,{},f.send);
 assert.equal([...f.decisions.values()][0].request.originalDeviceId,'LOCAL-TRANSPORT-ALIAS');
 assert.equal(f.original.status,'Skipped');
});

test('two historical fund packets are corrected from their exact originals without a second account or a fabricated audit',async()=>{
 const Q=require('../Sync445/year-fixture.cjs');
 const f=await fixture({
  setup(base){const original=base.users[0];Object.assign(base,Q.fixture());base.settings.schoolCode=schoolId;base.users=[original];base.v12.operationLedger=[];},
  change(local){
   const at='2026-10-27T20:00:00.000Z',account={id:'FUND527',name:'QA',type:'bank',openingBalance:0,active:true,createdAt:at,updatedAt:at};
   local.financialAccounts.push(account);local.v12.operationLedger.push({id:'BANKCFG-QA',operationId:'BANKCFG-QA',table:'financialAccounts',kind:'bankSettings',recordId:account.id,action:'add',before:null,after:copy(account),userId:local.users[0].id,userName:local.users[0].username,at});
  },
  initialBatcher:{batches:changes=>changes.map(c=>[c])}
 });
 f.window.SchoolOperationBatch305=require('../../Resources/Raw/operation-batch305');
 f.window.SchoolLocalBusinessRules512=require('../../Resources/Raw/local-business-rules512');
 const group=f.journal.groups.find(g=>g.changes[0].path[0]==='financialAccounts');
 const plan=await f.A.reviewRejected461(group.operationIds[0],'correct','Reunite original fund definition and audit',f.send);
 assert.equal(plan.groupCount,2);
 const result=await f.A.applyRepair461(plan.token,{},f.send);
 assert.equal(result.replacements,1);
 assert.equal(f.local.financialAccounts.filter(r=>r.id==='FUND527').length,1);
 assert.equal(f.local.v12.operationLedger.filter(r=>r.recordId==='FUND527').length,1);
 const replacement=f.journal.groups.find(g=>!g.completed);
 assert.deepEqual(Array.from(replacement.changes,c=>c.path[0]).sort(),['financialAccounts','v12']);
 assert.equal(f.decisions.size,1);
});
test('old server branch path selects the affected branch in a group shared with an account and teacher',()=>{
 const id='BR-SYN',op={entityType:'teachers',lastError:{code:'OPERATION_CONFLICT',message:'تعارض فعلي في السجل نفسه؛ لم تُحذف أي نسخة. المسار: ["v12","branches250",{"id":"BR-SYN"}]'}};
 const changes=[{path:['users',{id:'U'}]},{path:['teachers',{id:'T'}]},{path:['v12','branches250',{id}]}];
 const info=I.describe(op,{users:[{id:'U'}],teachers:[],v12:{branches250:[{id,name:'Synthetic branch'}]}},changes);
 assert.equal(info.tablePath,'v12.branches250');assert.equal(info.recordId,id);
});
test('saved in-range year correction retires exactly once and leaves replacement pending',async()=>{
 const f=await fixture({setup(b){b.years=[{id:'Y',start:'2026-02-01',end:'2026-11-30',financialYearId:'F'}];b.financialYears=[{id:'F',start:'2026-01-01',end:'2026-12-31'}];},change(d){d.years[0].end='2027-02-01';}});
 f.original.lastError.code='ACADEMIC_YEAR_OUTSIDE_FINANCIAL';f.receipts.get(f.original.operationId).errorCode=f.original.lastError.code;
 f.window.SchoolLocalBusinessRules512={check:()=>({ok:true})};
 assert.equal(f.A.yearRepairId691(f.local),'');
 f.local.years[0].end='2027-01-31';assert.equal(await f.A.correctYear691(f.original.operationId,f.send),false);
 f.local.years[0].end='2026-12-25';assert.equal(await f.A.correctYear691(f.original.operationId,f.send),true);
 assert.equal(f.decisions.size,1);assert.equal(f.journal.operations.filter(x=>x.status==='Pending').length,1);assert.equal(f.A.yearRepairId691(f.local),'');
});
test('restoring the exact approved dates retires the rejected original without another write',async()=>{
 const f=await fixture({setup(b){b.years=[{id:'Y',start:'2026-02-01',end:'2026-11-30',financialYearId:'F'}];b.financialYears=[{id:'F',start:'2026-01-01',end:'2026-12-31'}];},change(d){d.years[0].end='2027-02-01';}});
 f.original.lastError.code='ACADEMIC_YEAR_OUTSIDE_FINANCIAL';f.receipts.get(f.original.operationId).errorCode=f.original.lastError.code;
 f.local.years[0].end='2026-11-30';
 assert.equal(await f.A.correctYear691(f.original.operationId,f.send),true);
 assert.equal(f.decisions.size,1);assert.equal(f.journal.operations.filter(o=>o.status==='Pending').length,0);
 assert.equal(await f.A.correctYear691(f.original.operationId,f.send),false);
});

function rejectedFundSetup(db){db.financialAccounts=[];db.financialVouchers=[];}
function rejectedFundCreate(db){db.financialAccounts.push({id:'TEST-FUND',type:'cash',name:'صندوق اختبار',openingBalance:0});}
test('a failed fund create already absent locally and on the server retires once without a replacement',async()=>{
 const f=await fixture({setup:rejectedFundSetup,change:rejectedFundCreate});
 f.local.financialAccounts=[];
 const before=copy(f.allOriginals);
 const plan=await f.review(),result=await f.A.applyRepair461(plan.token,{},f.send);
 assert.equal(result.retired,1);assert.equal(result.replacements,0);assert.equal(result.acknowledged,false);
 assert.equal(f.original.status,'Skipped');assert.deepEqual(f.local.financialAccounts,[]);
 assert.deepEqual(copy(f.journal.repairAudit461[0].originals.map(f.A.wireOperation)),before);
});
test('a missing local fund cannot silently adopt a newly created server account during cancellation',async()=>{
 const f=await fixture({setup:rejectedFundSetup,change:rejectedFundCreate});
 f.local.financialAccounts=[];
 f.update(d=>d.financialAccounts.push({id:'TEST-FUND',name:'Server fund',type:'cash',openingBalance:10}));
 await assert.rejects(()=>f.review(),e=>e.code==='REPAIR_DEPENDENCIES');
 assert.equal(f.decisions.size,0);assert.equal(f.original.status,'Rejected');
});
test('an independent revision after a persisted unsent retirement intent permits a new confirmed review',async()=>{
 let fail=true;
 const f=await fixture({setup:rejectedFundSetup,change:rejectedFundCreate,onSend:({packet})=>{
  if(packet.action==='sync_retire461'&&fail){fail=false;throw Error('Disconnected before receipt');}
 }});
 const first=await f.review();await assert.rejects(()=>f.A.applyRepair461(first.token,{},f.send),/Disconnected/);
 const old=f.journal.repairIntent461.request.repairId;
 f.update(d=>{d.settings.language='en';});
 const fresh=await f.review();
 assert.equal(f.decisions.size,0);
 const result=await f.A.applyRepair461(fresh.token,{},f.send);
 assert.notEqual(result.repairId,old);assert.equal(f.decisions.size,1);assert.equal(result.replacements,0);
 assert.equal(f.local.settings.language,'en');assert.deepEqual(f.local.financialAccounts,[]);
});
test('unsubmitted voucher attached through its bank account blocks cancellation',async()=>{
 const f=await fixture({setup:rejectedFundSetup,change:rejectedFundCreate});
 f.local.financialVouchers.push({id:'TEST-VOUCHER',bankAccountId:'TEST-FUND',amount:200});
 await assert.rejects(()=>f.review(),e=>e.code==='REPAIR_DEPENDENCIES'&&e.details.localChanges===true);
 assert.equal(f.decisions.size,0);assert.equal(f.local.financialVouchers.length,1);
});
test('an unsent user assignment to an allowed fund is retained for linked review',async()=>{
 const f=await fixture({setup:rejectedFundSetup,change:rejectedFundCreate});
 f.local.users[1].allowedFinancialAccountIds=['TEST-FUND'];
 await assert.rejects(()=>f.review(),e=>e.code==='REPAIR_DEPENDENCIES'&&e.details.localChanges===true);
 assert.equal(f.decisions.size,0);assert.deepEqual(f.local.users[1].allowedFinancialAccountIds,['TEST-FUND']);
});
