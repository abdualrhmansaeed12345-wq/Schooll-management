'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const {A,G,D,added,clone,input,file,user,time,later}=require('../SyncMedia454/attachments454-fixtures.cjs');
const merge=require('../../Resources/Raw/sync-merge.js').mergeAcknowledged327;
const batch=require('../../Resources/Raw/operation-batch305.js');
const client=readFileSync(require.resolve('../../Resources/Raw/sync-ack317.js'),'utf8');
const schoolId='SCH-SYNTHETIC',endpoint='https://synthetic.invalid/api/sync';
async function journal(before,after,planner=batch,actor=user){
 const saves=[],window={db:after,currentUser:actor,crypto:webcrypto,SchoolDelta250:D,SchoolOperationBatch305:planner,
  SchoolSyncProfileCore:{config:()=>({schoolId,endpoint})},localStorage:{setItem:(_,value)=>saves.push(JSON.parse(value))}};
 vm.runInNewContext(client,{window,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout});
 const api=window.SchoolSyncAck317;
 const j=await api.createJournal(endpoint,{schoolId,userId:actor.id},{database:before,revision:3},after);
 window.db._localSyncAck317=j;
 return {api,j,saves};
}
function baseImage(){
 const {after}=added();after.settings.schoolCode=schoolId;return after;
}
test('two matching full school images retain a locally omitted attachment without a new add',()=>{
 const base=baseImage(),local=clone(base);local.studentAttachments292=[];
 const out=merge(base,local,clone(base));
 assert.equal(out.ok,true);assert.deepEqual(clone(out.database.studentAttachments292),clone(base.studentAttachments292));
 assert.equal(local.studentAttachments292.length,0);
 assert.deepEqual(clone(D.diff(base,out.database)),[]);
});
for(const problem of ['missing version','missing audit','different school','scoped','conflicting body','duplicate row']){
 test('incomplete attachment merge requires review: '+problem,()=>{
  const base=baseImage(),local=clone(base),remote=clone(base);
  if(problem==='missing version')remote.studentAttachments292=[];
  else if(problem==='missing audit')remote.v12.operationLedger=[];
  else if(problem==='duplicate row')remote.studentAttachments292.push(clone(remote.studentAttachments292[0]));
  else{
   local.studentAttachments292=[];
   if(problem==='different school')remote.settings.schoolCode='SCH-OTHER';
   if(problem==='scoped')local.settings.branchScoped=true;
   if(problem==='conflicting body')remote.studentAttachments292[0].data='changed';
  }
  const out=merge(base,local,remote);assert.equal(out.ok,false);assert.equal(out.requiresReview,true);
  assert.ok(out.conflicts.some(p=>p.startsWith('studentAttachments292')||p.startsWith('v12.operationLedger')));
 });
}
test('authorized soft deletion retains the bytes, witness and predecessor after merge',async()=>{
 const base=baseImage(),local=clone(base),old=local.studentAttachments292[0];
 A.remove(local,user,old.id,'duplicate document',later);
 const out=merge(base,local,clone(base));assert.equal(out.ok,true);
 assert.equal(out.database.studentAttachments292[0].data,base.studentAttachments292[0].data);
 assert.equal(out.database.studentAttachments292[0].deletedAt,later);
 assert.ok(G.validate(input(base,out.database)));
 const {j}=await journal(base,out.database);
 assert.equal(j.groups.length,1);
});
test('create collision with an inactive historical identity cannot modify any version or ledger',()=>{
 const {after,row}=added();A.remove(after,user,row.id,'duplicate document',later);
 const old=clone(after);
 assert.throws(()=>A.create(after,user,{studentId:row.studentId,typeId:row.typeId},file,time),/معرّف المرفق/);
 assert.deepEqual(clone(after),old);
});
test('replacement links both versions and audit even with batch size one',async()=>{
 const base=baseImage(),after=clone(base);
 A.replace(after,user,after.studentAttachments292[0].id,{reason:'updated document'},file,later);
 const groups=batch.batches(D.diff(base,after),after,1);
 assert.equal(groups.length,1);assert.ok(G.validate(input(base,after)));
 assert.equal((await journal(base,after)).j.groups.length,1);
});
for(const problem of ['hard delete','existing row','row without audit','wrong student','duplicate witness','missing copy','split packet']){
 test('no outbound journal for '+problem,async()=>{
  const x=added(),after=clone(x.after);let before=clone(x.before),planner=batch;
  switch(problem){
   case 'hard delete':before=clone(after);after.studentAttachments292=[];break;
   case 'existing row':before.studentAttachments292=clone(after.studentAttachments292);break;
   case 'row without audit':after.v12.operationLedger=[];break;
   case 'wrong student':after.v12.operationLedger[0].studentId='S2';break;
   case 'duplicate witness':after.v12.operationLedger.push({...after.v12.operationLedger[0],id:'ATT-AUDIT-dup'});break;
   case 'missing copy':after.studentAttachments292=[];break;
   case 'split packet':planner={batches:changes=>changes.map(c=>[c])};break;
  }
  const saved=JSON.stringify(after);
  await assert.rejects(journal(before,after,planner),e=>e.code==='ATTACHMENT_PACKET_INVALID'&&e.localValidation512===true);
  assert.equal(JSON.stringify(after),saved);
 });
}
test('unrelated grade changes inspect each historical witness at most once per image',()=>{
 let reads=0;
 const row=i=>({id:'G'+i,get kind(){reads++;return 'gradeWorkflow326';}});
 const prior=Array.from({length:12500},(_,i)=>row(i));
 const changes=Array.from({length:512},(_,i)=>({path:['v12','operationLedger',{id:'A'+i}],after:{id:'A'+i,kind:'gradeWorkflow326'}}));
 const result=G.validate({before:{v12:{operationLedger:prior}},after:{v12:{operationLedger:prior.concat(changes.map(c=>c.after))}},changes,actor:user});
 assert.equal(result,false);assert.equal(reads,2*prior.length);
});
test('a leaf edit cannot disguise a managed witness as a grade audit',()=>{
 const base=baseImage(),after=clone(base);after.v12.operationLedger[0].kind='gradeWorkflow326';
 assert.throws(()=>G.validate(input(base,after)),/التدقيق السابق ثابت/);
 assert.throws(()=>G.validate(input(after,base)),/التدقيق السابق ثابت/);
});
const message='تجاوز التحقق حد العمل الآمن؛ العملية محفوظة ولم تُعتمد. مرحلة التحقق: input';
async function rejectedGrade(modify=()=>{}){
 const before={settings:{schoolCode:schoolId},v12:{gradeSubmissions:[],operationLedger:[]}};
 const after=clone(before);
 for(let n=0;n<32;n++){
  const id='submission-'+n,studentId='S'+n;
  after.v12.gradeSubmissions.push({id,studentId,status:'approved'});
  after.v12.operationLedger.push({id:'grade-'+n,studentId,kind:'gradeWorkflow326',table:'v12.gradeSubmissions',recordId:id,action:'approve',userId:user.id});
 }
 modify(after);
 const {api,j,saves}=await journal(before,after,{batches:changes=>[changes]});
 assert.ok(j.operations.length>1);
 const op=j.operations.at(-1);op.status='Rejected';
 op.lastError={code:'RULE_WORK_BUDGET_EXCEEDED',message,retryable:false};
 const row={operationId:op.operationId,payloadHash:op.payloadHash,status:'Failed',phase:'Failed',revision:0,
  errorCode:op.lastError.code,message,retryable:false,gradeInputReplayVersion:1};
 const health={runtime:'ASP.NET Core',financialContracts346Version:1,gradeInputReplayVersion:1};
 const send=async q=>q.action==='health'?health:{ok:true,schoolId,operations:[clone(row)]};
 const wires=()=>JSON.stringify(j.operations.map(api.wireOperation));
 return {op,j,row,health,saves,wires,recover:()=>api.recoverGuardRejections346(j,send)};
}
test('original multipart grade input is offered once for revalidation, never acknowledged by a failed receipt',async()=>{
 const f=await rejectedGrade(),before=f.wires(),error=clone(f.op.lastError);
 assert.equal(await f.recover(),1);assert.equal(f.op.status,'Pending');
 assert.equal(f.wires(),before);assert.equal(f.op.acknowledgedAt,undefined);
 assert.deepEqual(clone(f.op.gradeInputRecovery.previousError),error);
 assert.ok(f.saves.length>0);
 f.op.status='Rejected';f.op.lastError=error;
 assert.equal(await f.recover(),0);assert.equal(f.op.status,'Rejected');
});
for(const [name,alter]of Object.entries({
 'old engine':f=>delete f.health.gradeInputReplayVersion,
 'no receipt hint':f=>delete f.row.gradeInputReplayVersion,
 'outstanding revision':f=>f.row.revision=4,
 'different phase':f=>f.row.phase='Prepared',
 'other message':f=>f.row.message+='!',
 'incomplete transaction':f=>f.j.operations.shift(),
 'other stage':f=>f.op.lastError.message=f.row.message=message.replace('input','initialization')
})){
 test('unchanged rejected operation for '+name,async()=>{
  const f=await rejectedGrade();alter(f);
  assert.equal(await f.recover(),0);assert.equal(f.op.status,'Rejected');assert.equal(f.saves.length,0);
 });
}
for(const [name,mutate]of Object.entries({
 'foreign actor':d=>d.v12.operationLedger[0].userId='another',
 'unmatched grade witness':d=>d.v12.operationLedger[0].recordId='unknown',
 'unrelated financial edit':d=>d.payments=[{id:'synthetic',amount:1}]
})){
 test('no automatic retry for '+name,async()=>{
  const f=await rejectedGrade(mutate);
  assert.equal(await f.recover(),0);assert.equal(f.op.status,'Rejected');
 });
}
test('receipt hash mismatch or altered original freezes the group',async()=>{
 for(const which of ['receipt','original']){
  const f=await rejectedGrade();
  if(which==='receipt')f.row.payloadHash='different';
  else f.j.operations[0].payloadJson+=' ';
  await assert.rejects(f.recover());assert.equal(f.op.status,'Rejected');assert.equal(f.saves.length,0);
 }
});
function form(){
 const {harness,fixture,copy}=require('../ProfileEdits512/fixture.cjs');
 const data=fixture(),base=baseImage();
 data.studentAttachments292=clone(base.studentAttachments292);
 data.v12.operationLedger=clone(base.v12.operationLedger);
 const h=harness({data,originalPersist:true,preflight:false}),w=h.context,source=copy(w.db);
 let owned=true;
 w.__workspaceEpoch='SYNTHETIC-WORKSPACE';
 w.SchoolSyncMerge=require('../../Resources/Raw/sync-merge.js');
 w.SchoolAutoSync={baseline:()=>({database:source,revision:3}),ownsBaseline431:d=>owned&&d===source};
 for(const name of ['local-business-rules512','local-validation512-core','local-validation512'])h.load(name);
 return {h,w,source,untrust(){owned=false;},sync:()=>h.document.dispatch('school-sync-applied')};
}
test('a confirmed response restores an omitted UI version and the next unrelated form saves locally',async()=>{
 const f=form(),saved=clone(f.source.studentAttachments292);
 f.w.db.studentAttachments292=[];
 await f.sync();await f.sync();
 assert.deepEqual(clone(f.w.db.studentAttachments292),saved);
 f.w.db.staff[0].phone='0012345';
 assert.equal(f.w.saveDb('edit profile'),true);
 assert.equal(f.h.writes.length,1);
 assert.deepEqual(clone(f.w.db.studentAttachments292),saved);
});
test('untrusted event cannot fill a missing version and an actual hard delete is rejected before disk',async()=>{
 const f=form();f.untrust();f.w.db.studentAttachments292=[];
 await f.sync();assert.equal(f.w.db.studentAttachments292.length,0);
 assert.throws(()=>f.w.saveDb('invalid purge'),e=>e.code==='LOCAL_BUSINESS_RULE_REJECTED'&&/الحذف منطقي/.test(e.message));
 assert.equal(f.h.writes.length,0);assert.equal(f.w.db.studentAttachments292.length,1);
});
test('a duplicate add audit on an existing version fails before local persistence',()=>{
 const f=form(),ledger=f.w.db.v12.operationLedger;
 ledger.push({...clone(ledger[0]),id:'ATT-AUDIT-zz1',operationId:'ATT-AUDIT-zz1',userId:f.w.currentUser.id});
 assert.throws(()=>f.w.saveDb('invalid duplicate'),e=>e.code==='LOCAL_BUSINESS_RULE_REJECTED'&&/هوية إضافة/.test(e.message));
 assert.equal(f.h.writes.length,0);assert.equal(f.w.db.v12.operationLedger.length,1);
});
test('never refill a missing version over a newer current file or unrelated creation audit',()=>{
 const base=baseImage(),local=clone(base),remote=clone(base);
 local.studentAttachments292[0].id='ATT-newer';
 assert.equal(merge(base,local,remote).ok,false);
 local.studentAttachments292=[];
 remote.v12.operationLedger[0].studentId='another';
 assert.equal(merge(base,local,remote).ok,false);
});
test('full local rules accept 512 approvals with 12,500 older ledger rows and the batch stays atomic',async()=>{
 const {before,after,changes,actorId}=await require('../GradePublish499/fixture.cjs').create({
  root:require('node:path').resolve(__dirname,'../..'),students:32,subjects:16
 });
 const history=Array.from({length:12500},(_,i)=>({id:'earlier-'+i,studentId:'S1',kind:'gradeWorkflow326',
  action:'submit',recordId:'old-'+i,table:'v12.gradeSubmissions'}));
 for(const image of [before,after])image.v12.operationLedger=history.concat(image.v12.operationLedger);
 const actor={id:actorId},rules=require('../../Resources/Raw/local-business-rules512.js');
 assert.equal(changes.filter(c=>c.path[1]==='gradeSubmissions').length,512);
 assert.equal(rules.check({before,after,changes,actor,operationId:'OP-QA-GRADE',compactValidation350:true,gradeImportPartition393:true}).ok,true);
 const groups=batch.batches(changes,after,20);
 assert.equal(groups.length,1);assert.equal(groups[0].length,changes.length);
});
