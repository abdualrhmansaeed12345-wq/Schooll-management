'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),D=require('../../Resources/Raw/operation-delta250.js'),copy=v=>JSON.parse(JSON.stringify(v));
const source=fs.readFileSync(path.join(root,'Resources/Raw/sync-ack317.js'),'utf8');
const message='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: initialization';
function contactBase460(base){
 base.users[1]={id:'QA-USER',username:'qa-user',role:'guardian',guardianId:'QA-GUARDIAN',phone:'700000000'};
 base.guardians=[{id:'QA-GUARDIAN',phone:'700000000'}];
 base.students=Array.from({length:4},(_,i)=>({id:'QA-STUDENT-'+i,guardianId:'QA-GUARDIAN',guardianPhone:'700000000'}));
 base.v12={dataChangeRequests:[{id:'QA-REQUEST',userId:'QA-USER',targetType:'guardian',targetId:'QA-GUARDIAN',fieldCode:'phone',status:'قيد المراجعة'}],readReceipts:[],auditChain:[]};
}
function contactTarget460(target){
 const when='2026-10-27T17:27:14.976Z';
 target.users[1].phone='700000001';target.guardians[0].phone='700000001';target.guardians[0].updatedBy='QA-ADMIN';
 for(const student of target.students)student.guardianPhone='700000001';
 Object.assign(target.v12.dataChangeRequests[0],{status:'معتمد',appliedAt:when,appliedBy:'QA-ADMIN',approvedBy:'QA-ADMIN',approvedByName:'QA Admin',decidedAt:when});
 target.v12.readReceipts.push({id:'QA-READ',noticeKey:'QA-REQUEST',readAt:when,userId:'QA-ADMIN',yearId:'QA-YEAR'});
 for(let i=0;i<2;i++){target.v6AuditLog.push({id:'QA-AUDIT-'+i,userId:'QA-ADMIN',createdAt:when,action:'approveContact'});target.v12.auditChain.push({id:'QA-CHAIN-'+i,userId:'QA-ADMIN',at:when,action:'approveContact'});}
}
async function fixture({documents=false,documentHealth=documents,contact=false,guardianHealth=contact,health=true,row={},wrongSchool=false,duplicate=false,failSave=0,mutateDuringStatus=false,switchSession=false,edit,fragment=false,independent=false,onSave,secondAccount=false,statusRows=[]}={}){
 const endpoint='https://synthetic.invalid/api/sync',schoolId='SCH-QA-ACCOUNT460',user={id:'QA-ADMIN'},base={settings:{schoolCode:schoolId},users:[{id:user.id,username:'admin',role:'admin'},{id:'QA-USER',username:'qa-user',role:'teacher',name:'Original'}],invoices:[],v6AuditLog:[],v12:{}};
 if(contact)contactBase460(base);
 if(secondAccount)base.users.push({id:'QA-USER-2',username:'qa-user-2',role:'teacher',name:'Second original'});
 if(documents){base.students=[{id:'QA-PUPIL',guardianId:'QA-GUARDIAN'}];base.v12.dataChangeRequests=[{id:'QA-REQUEST',userId:'QA-USER',targetType:'student',targetId:'QA-PUPIL',fieldCode:'attachments',status:'pending',attachments:[{kind:'studentPhoto',name:'p.png',proofId:'PROOF-'+'f'.repeat(64)}]}];}
 const errorMessage=documents?message.replace('initialization','input'):message;
 const target=copy(base);if(documents){const r=target.v12.dataChangeRequests[0];Object.assign(r,{status:'معتمد',approvedBy:'QA-ADMIN',decidedAt:'2026-11-01T00:00:00Z'});target.students[0].portalDocuments313=r.attachments.map(a=>({...a,requestId:r.id,approvedBy:r.approvedBy}));}else if(contact)contactTarget460(target);else target.users[1].name='Updated';if(fragment)target.users[1].notes='Synthetic account notes '.repeat(13000);if(edit)edit(target,base);
 const events=[],disk=[],receipts=new Map();let saves=0,effects=0,server=copy(base),revision=1;
 const window={db:target,currentUser:user,crypto:webcrypto,navigator:{onLine:true},SchoolDelta250:D,SchoolSyncProfileCore:{config:()=>({endpoint,schoolId})},localStorage:{setItem:(_k,s)=>disk.push(JSON.parse(s))},document:{dispatchEvent:event=>events.push({action:'event',type:event.type,detail:event.detail})},CustomEvent:class{constructor(type,x={}){this.type=type;this.detail=x.detail;}}};
 vm.runInNewContext(source.replace(/return \{(?=[^}\n]*\brequest,rows,createJournal,)/,'return {__probeAccount460:{recoverAccountScope460,accountChanges460,guardianContactChanges460},'),{window,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout},{filename:'sync-ack317.js'});
 const A=window.SchoolSyncAck317,known={database:copy(base),revision:1},journal=await A.createJournal(endpoint,{schoolId},known,target);target._localSyncAck317=journal;
 const op=journal.operations.at(-1),accountOps=[op],reject=part=>{part.status='Rejected';part.lastError={code:'RULE_MEMORY_BUDGET_EXCEEDED',message:errorMessage,retryable:false};part.retryCount=1;part.receivedByServer=true;};reject(op);
 if(fragment)for(const part of journal.operations.slice(0,-1)){part.status='Acknowledged';part.serverPhase='Prepared';}
 if(secondAccount){const next=copy(base);next.users[2].name='Second updated';const added=await A.createJournal(endpoint,{schoolId},known,next),second=added.operations.at(-1);reject(second);accountOps.push(second);target.users[2].name=next.users[2].name;journal.operations.push(...added.operations);journal.groups.push(...added.groups);}
 if(independent){const one=copy(base);one.invoices.push({id:'QA-INVOICE',amount:1});const added=await A.createJournal(endpoint,{schoolId},known,one);target.invoices.push(...one.invoices);journal.operations.push(...added.operations);journal.groups.push(...added.groups);}
 const originals=copy(journal.operations.map(A.wireOperation));
 const hook=phase=>onSave?.({phase,saves,window,target,journal,op,accountOps,originals,events,disk});
 window.SchoolAutoSync={waitForLocalWrites430:async()=>{},saveLocal370:async()=>{saves++;events.push({action:'save'});await hook('before');if(saves===failSave)throw Error('Synthetic local save failure');disk.push(copy(target));await hook('after');},commitLocal327:async action=>action(),checkpoint316:async(_db,at)=>{events.push({action:'checkpoint',revision:at});disk.push(copy(target));return{journalCommitted317:true};}};
 const send=async packet=>{
  events.push(copy(packet));
  if(packet.action==='health')return{ok:true,runtime:'ASP.NET Core',schoolId,financialContracts346Version:1,syncPayloadFragmentVersion:1,accountScope460Version:health?1:0,guardianContactScope460Version:guardianHealth?1:0,studentDocumentDecision717Version:documentHealth?1:0};
  if(packet.action==='sync_status'){
   if(mutateDuringStatus)op.createdAt='changed-during-status';if(switchSession)window.currentUser={id:'OTHER-ACCOUNT'};
   const entries=packet.operationIds.map(id=>{const index=accountOps.findIndex(part=>part.operationId===id);return index>=0?(receipts.get(id)||{operationId:id,status:'Failed',phase:'Failed',revision:0,retryable:false,errorCode:'RULE_MEMORY_BUDGET_EXCEEDED',message:errorMessage,studentDocumentDecision717Version:documents?1:0,payloadHash:accountOps[index].payloadHash,accountScope460Version:1,guardianContactScope460Version:contact?1:0,...(statusRows[index]||row)}):{operationId:id,status:'NotFound'};});
   return{ok:true,schoolId:wrongSchool?'OTHER-SCHOOL':schoolId,operations:duplicate?[...entries,...entries]:entries};
  }
  if(packet.action==='sync_push'){
   const accepted=[],states=[];
   for(const part of packet.operations){
    const original=originals.find(o=>o.operationId===part.operationId);assert.deepEqual(copy(part),original);
    if(accountOps.some(op=>op.operationId===part.operationId)){if(!receipts.has(part.operationId)){assert(!part.payload.transactionId,'multipart recovery checked separately');server=D.apply(server,part.payload.changes);effects++;revision++;receipts.set(part.operationId,{operationId:part.operationId,status:'Applied',phase:'Applied',revision,payloadHash:part.payloadHash});}}
    else{server=D.apply(server,part.payload.changes);effects++;revision++;}
    accepted.push(part.operationId);states.push({operationId:part.operationId,status:'Applied',serverRevision:revision});
   }
   return{ok:true,schoolId,serverRevision:revision,acknowledgedOperationIds:accepted,operations:states};
  }
  if(packet.action==='sync_pull')return{ok:true,schoolId,deltaFrom:packet.after,revision,serverRevision:revision,changes:packet.after===revision?[]:D.diff(base,server),hasMore:false};
  throw Error('Unexpected action '+packet.action);
 };
 return{window,A,journal,op,accountOps,originals,events,disk,saveCount:()=>saves,effects:()=>effects,server:()=>server,recover:()=>A.recoverGuardRejections346(journal,send),run:()=>A.request(endpoint,{action:'sync',schoolId,database:target},known,(_endpoint,p)=>send(p))};
}
test('exact old users rejection is durably retried once without a fabricated ACK or new identity',async()=>{
 const h=await fixture(),error=copy(h.op.lastError);assert.equal(await h.recover(),1);assert.equal(h.op.status,'Pending');assert.equal(h.op.serverRevision,null);assert(h.op.accountScopeRecovery460);assert(h.disk.some(d=>d._localSyncAck317.operations.at(-1).accountScopeRecovery460));assert.equal(h.effects(),0);assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originals);
 h.op.status='Rejected';h.op.lastError=error;assert.equal(await h.recover(),0);assert.equal(h.op.status,'Rejected');
});
test('normal coordinator sends the original account operation and receives its actual ACK',async()=>{const h=await fixture();const out=await h.run();assert.equal(out.partial,false);assert.equal(h.effects(),1);assert.equal(h.server().users[1].name,'Updated');assert.equal(h.op.status,'Acknowledged');assert.equal(h.op.serverRevision,2);assert(h.journal.groups.every(g=>g.completed));assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originals);});
for(const retryable of [true,false])test('capability-bound failed receipt can retry without overriding generic retryability '+retryable,async()=>{const h=await fixture({row:{retryable}});assert.equal(await h.recover(),1);assert.equal(h.op.status,'Pending');});
for(const options of [{health:false},{row:{accountScope460Version:0}},{row:{phase:'Prepared'}},{row:{revision:1}},{row:{message:'different error'}},{row:{errorCode:'BUSINESS_RULE_REJECTED'}},{row:{status:'NotFound'}},{duplicate:true}])test('unproved account rejection stays visible '+JSON.stringify(options),async()=>{const h=await fixture(options);assert.equal(await h.recover(),0);assert.equal(h.op.status,'Rejected');assert.equal(h.op.accountScopeRecovery460,undefined);assert.equal(h.events.filter(e=>e.action==='save').length,0);});
test('mismatched receipt hash cannot release an original and does not block independent invoices',async()=>{const h=await fixture({row:{payloadHash:'f'.repeat(64)},independent:true});const out=await h.run();assert.equal(out.partial,true);assert.equal(h.op.status,'Rejected');assert.equal(h.op.accountScopeRecovery460,undefined);assert.equal(h.server().invoices.length,1);assert.equal(h.effects(),1);assert(h.events.some(e=>e.action==='event'&&String(e.detail).includes('بصمة')));});
test('wrong-school status never authorizes recovery',async()=>{const h=await fixture({wrongSchool:true});await assert.rejects(h.recover(),e=>e.code==='SESSION_CHANGED');assert.equal(h.op.status,'Rejected');});
test('failed retry-marker save restores the original rejection and permits a later attempt',async()=>{const h=await fixture({failSave:1}),error=copy(h.op.lastError);await assert.rejects(h.recover(),e=>e.localSave327===true);assert.equal(h.op.status,'Rejected');assert.deepEqual(h.op.lastError,error);assert.equal(h.op.accountScopeRecovery460,undefined);assert.equal(await h.recover(),1);});
test('actual Applied receipt uses durable two-phase ACK recovery',async()=>{const h=await fixture({row:{status:'Applied',phase:'Applied',revision:9}});assert.equal(await h.recover(),1);assert.equal(h.op.status,'Acknowledged');assert.equal(h.op.serverRevision,9);assert.equal(h.op.accountScopeRecovery460,undefined);assert(h.disk.some(d=>d._localSyncAck317.operations.at(-1).status==='AppliedButAckLost'));assert(h.disk.some(d=>d._localSyncAck317.operations.at(-1).status==='Acknowledged'));assert.equal(h.effects(),0);});
test('failed final ACK save retains recoverable AppliedButAckLost state',async()=>{const h=await fixture({row:{status:'Applied',phase:'Applied',revision:9},failSave:2});await assert.rejects(h.recover(),e=>e.localSave327===true);assert.equal(h.op.status,'AppliedButAckLost');assert.equal(h.op.acknowledgedAt,undefined);});
test('wire change or session change while status is pending prevents retry',async()=>{const h=await fixture({mutateDuringStatus:true});assert.equal(await h.recover(),0);assert.equal(h.op.status,'Rejected');const other=await fixture({switchSession:true});await assert.rejects(other.recover(),e=>e.code==='SESSION_CHANGED');assert.equal(other.op.status,'Rejected');});
test('tampered local original is not retried and independent work can still finish',async()=>{const h=await fixture({independent:true});h.op.payload.changes[0].after='tampered-without-matching-hash';const out=await h.run();assert.equal(out.partial,true);assert.equal(h.op.status,'Rejected');assert.equal(h.server().invoices.length,1);assert.equal(h.effects(),1);});
test('whole multipart user update proves all original fragments before recovering its final part',async()=>{const h=await fixture({fragment:true});assert(h.journal.operations.some(op=>op.payload.fragment));assert.equal(await h.recover(),1);assert.equal(h.op.status,'Pending');assert.equal(h.journal.groups[0].completed,false);assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originals);});
test('incomplete multipart group is not retried',async()=>{const h=await fixture({fragment:true});h.journal.operations.splice(0,1);assert.equal(await h.recover(),0);assert.equal(h.op.status,'Rejected');});
test('missing or duplicated group membership cannot authorize recovery',async()=>{const h=await fixture();h.journal.groups[0].operationIds=[];assert.equal(await h.recover(),0);assert.equal(h.op.status,'Rejected');const d=await fixture();d.journal.groups.push(copy(d.journal.groups[0]));assert.equal(await d.recover(),0);assert.equal(d.op.status,'Rejected');});
test('only keyed existing account updates and exact audit side effects are eligible',async()=>{
 const h=await fixture(),selector=h.A.__probeAccount460.accountChanges460;
 const user={path:['users',{id:'U'},'name'],beforeExists:true,afterExists:true,before:'A',after:'B'};
 assert.equal(selector([user]),true);
 assert.equal(selector([{path:['users',{id:'U'}],beforeExists:true,afterExists:true,before:{id:'U'},after:{id:'U',name:'B'}}]),true);
 for(const path of [['users'],['users',{id:'U',other:1},'name'],['v12','roleTemplates'],['invoices',{id:'I'}],['v12','notifications'],['settings','schoolName']])assert.equal(selector([user,{path,beforeExists:true,afterExists:true}]),false);
 for(const flags of [[false,true],[true,false]])assert.equal(selector([{path:['users',{id:'U'}],beforeExists:flags[0],afterExists:flags[1]}]),false);
 for(const name of ['roleAudit','roleAudit250','roleAudit292','rolePermissionAudit292','operationLedger','auditChain','operationCount','schoolLicenseUsage'])assert.equal(selector([user,{path:['v12',name]}]),true);
 assert.equal(selector([user,{path:['v6AuditLog']}]),true);assert.equal(selector([]),false);
});
test('mixed financial change remains rejected for the account-specific recovery',async()=>{const h=await fixture({edit:d=>d.invoices.push({id:'I',amount:1})});assert.equal(await h.recover(),0);assert.equal(h.op.status,'Rejected');});
test('new or deleted accounts are not retried through the narrow update repair',async()=>{for(const edit of [d=>d.users.push({id:'NEW',username:'new'}),d=>d.users.splice(1,1)]){const h=await fixture({edit});assert.equal(await h.recover(),0);assert.equal(h.op.status,'Rejected');}});
test('missing server capability is probed at most once during the backoff window',async()=>{const h=await fixture({health:false});assert.equal(await h.recover(),0);assert.equal(await h.recover(),0);assert.equal(h.events.filter(e=>e.action==='health').length,1);});

const appliedReceipt={status:'Applied',phase:'Applied',revision:9};
const recoveryStageStatus={marker:'Pending',receipt:'AppliedButAckLost',ack:'Acknowledged'};
function duringRecoverySave(stage,timing,mutation,index=0){
 let fired=false;
 const hook=context=>{const target=context.accountOps[index];if(fired||context.phase!==timing||target.status!==recoveryStageStatus[stage])return;fired=true;mutation(context,target);};
 hook.fired=()=>fired;return hook;
}
const recoveryMutations={
 operationId:(_context,op)=>{op.operationId='OP-SYNTHETIC-MUTATED-'+op.operationId;},
 createdAt:(_context,op)=>{op.createdAt='2000-01-01T00:00:00.000Z';},
 duplicateGroup:(context,op)=>{context.journal.groups.push(copy(context.journal.groups.find(g=>g.operationIds.includes(op.operationId))));},
 duplicateOperation:(context,op)=>{context.journal.operations.push(copy(op));}
};
function rejectedWithoutRecovery(op){
 assert.equal(op.status,'Rejected');assert.equal(op.lastError.code,'RULE_MEMORY_BUDGET_EXCEEDED');assert.equal(op.lastError.message,message);
 assert.equal(op.accountScopeRecovery460,undefined);assert.equal(op.acknowledgedAt,undefined);assert.equal(op.serverRevision,null);assert.equal(op.serverPhase,undefined);
}
for(const stage of ['marker','receipt','ack'])for(const timing of ['before','after'])for(const [kind,mutation]of Object.entries(recoveryMutations)){
 test('recovery restores rejection after '+kind+' changes '+timing+' '+stage+' save',async()=>{
  const hook=duringRecoverySave(stage,timing,mutation),h=await fixture({row:stage==='marker'?{}:appliedReceipt,onSave:hook}),wire=copy(h.A.wireOperation(h.op));
  assert.equal(await h.recover(),0);assert(hook.fired());rejectedWithoutRecovery(h.op);assert.equal(h.effects(),0);
  const stored=h.disk.at(-1)._localSyncAck317.operations.filter(op=>op.payloadHash===h.op.payloadHash);assert(stored.length>0);for(const op of stored)rejectedWithoutRecovery(op);
  assert(h.events.some(e=>e.action==='event'&&String(e.detail).includes('أثناء الحفظ')));
  if(kind==='operationId')assert.notEqual(h.op.operationId,wire.operationId);else if(kind==='createdAt')assert.notEqual(h.op.createdAt,wire.createdAt);else assert.deepEqual(copy(h.A.wireOperation(h.op)),wire);
  if(kind==='duplicateGroup')assert.equal(h.journal.groups.length,2);if(kind==='duplicateOperation')assert.equal(h.journal.operations.length,2);
 });
}
for(const stage of ['marker','receipt','ack'])for(const kind of ['createdAt','duplicateGroup','duplicateOperation']){
 test('independent invoice continues after '+kind+' changes during '+stage+' save',async()=>{
  const hook=duringRecoverySave(stage,'after',recoveryMutations[kind]),h=await fixture({row:stage==='marker'?{}:appliedReceipt,onSave:hook,independent:true});
  const result=await h.run();assert(hook.fired());assert.equal(result.partial,true);rejectedWithoutRecovery(h.op);assert.equal(h.server().invoices.length,1);assert.equal(h.effects(),1);
  assert(h.events.filter(e=>e.action==='sync_push').flatMap(e=>e.operations).every(op=>op.payloadHash!==h.op.payloadHash));
 });
}
for(const stage of ['marker','receipt','ack']){
 test('group transaction identity change during '+stage+' save invalidates recovery',async()=>{
  const hook=duringRecoverySave(stage,'after',(context,op)=>{context.journal.groups.find(g=>g.operationIds.includes(op.operationId)).transactionId='TX-SYNTHETIC-CHANGED';}),h=await fixture({row:stage==='marker'?{}:appliedReceipt,onSave:hook});
  assert.equal(await h.recover(),0);assert(hook.fired());rejectedWithoutRecovery(h.op);
 });
 test('same-journal school change during '+stage+' save cannot authorize recovery or save into a new scope',async()=>{
  const hook=duringRecoverySave(stage,'after',context=>{context.journal.schoolId='OTHER-SYNTHETIC-SCHOOL';}),h=await fixture({row:stage==='marker'?{}:appliedReceipt,onSave:hook});
  await assert.rejects(h.recover(),error=>error.code==='SESSION_CHANGED');assert(hook.fired());rejectedWithoutRecovery(h.op);
 });
}
test('Applied candidate changed while a preceding retry marker saves is never staged',async()=>{
 const hook=duringRecoverySave('marker','after',context=>{context.accountOps[1].createdAt='changed-while-other-marker-saved';}),h=await fixture({secondAccount:true,statusRows:[{},appliedReceipt],onSave:hook});
 assert.equal(await h.recover(),1);assert(hook.fired());assert.equal(h.accountOps[0].status,'Pending');rejectedWithoutRecovery(h.accountOps[1]);
 assert(h.disk.every(db=>db._localSyncAck317.operations.find(op=>op.operationId===h.accountOps[1].operationId).status==='Rejected'));
});
test('Applied receipts are staged together and a second original changed during their save is rejected',async()=>{
 const hook=duringRecoverySave('receipt','after',context=>{context.accountOps[1].createdAt='changed-during-first-receipt-save';}),h=await fixture({secondAccount:true,row:appliedReceipt,onSave:hook});
 assert.equal(await h.recover(),1);assert(hook.fired());assert.equal(h.accountOps[0].status,'Acknowledged');rejectedWithoutRecovery(h.accountOps[1]);
 const staged=h.disk.find(db=>db._localSyncAck317.operations.every(op=>op.status==='AppliedButAckLost'));assert(staged,'both receipts must be durable before either ACK');
});
for(const stage of ['receipt','ack'])test('prior Pending recovery is rechecked while another account '+stage+' saves',async()=>{
 const hook=duringRecoverySave(stage,'after',context=>{context.accountOps[0].createdAt='changed-while-second-account-saved';},1),h=await fixture({secondAccount:true,statusRows:[{},appliedReceipt],onSave:hook});
 assert.equal(await h.recover(),1);assert(hook.fired());rejectedWithoutRecovery(h.accountOps[0]);assert.equal(h.accountOps[1].status,'Acknowledged');
});
test('a corrective save also checks other receipts and restores their rejection if they change',async()=>{
 let first=false,second=false;const h=await fixture({secondAccount:true,row:appliedReceipt,onSave:context=>{
  if(context.phase!=='after')return;
  if(!first&&context.accountOps.every(op=>op.status==='Acknowledged')){first=true;context.accountOps[0].createdAt='first-mutation';}
  else if(first&&!second&&context.accountOps[0].status==='Rejected'&&context.accountOps[1].status==='Acknowledged'){second=true;context.accountOps[1].createdAt='second-mutation-during-correction';}
 }});
 assert.equal(await h.recover(),0);assert(first&&second);h.accountOps.forEach(rejectedWithoutRecovery);h.disk.at(-1)._localSyncAck317.operations.forEach(rejectedWithoutRecovery);assert(h.saveCount()<=4);
});
test('failed correction reports local failure and still leaves changed originals rejected in memory',async()=>{
 const hook=duringRecoverySave('ack','before',recoveryMutations.createdAt),h=await fixture({row:appliedReceipt,onSave:hook,failSave:3});
 await assert.rejects(h.recover(),error=>error.localSave327===true);assert(hook.fired());rejectedWithoutRecovery(h.op);assert.equal(h.effects(),0);
});
test('an unrelated operation never inherits rollback metadata from a changed original',async()=>{
 const hook=duringRecoverySave('receipt','after',recoveryMutations.createdAt),h=await fixture({row:appliedReceipt,onSave:hook,independent:true}),invoice=h.journal.operations.find(op=>op!==h.op),prior=copy(invoice);
 assert.equal(await h.recover(),0);assert.deepEqual(copy(invoice),prior);rejectedWithoutRecovery(h.op);
});
test('structurally missing group member keeps the existing coordinator guard after identity mutation',async()=>{
 const hook=duringRecoverySave('marker','after',recoveryMutations.operationId),h=await fixture({onSave:hook,independent:true});
 await assert.rejects(h.run(),error=>String(error.message).includes('معرف عملية مفقود'));rejectedWithoutRecovery(h.op);assert.equal(h.effects(),0);
});

test('guardian-phone approval preserves all 18 frozen patches and durably releases only the exact old rejection',async()=>{
 const h=await fixture({contact:true}),wire=copy(h.A.wireOperation(h.op));
 assert.equal(h.op.payload.changes.length,18);assert.equal(h.op.action,'Update');assert.equal(h.op.entityType,'users');
 assert.equal(h.A.__probeAccount460.accountChanges460(h.op.payload.changes),false);
 assert.equal(h.A.__probeAccount460.guardianContactChanges460(h.op.payload.changes),true);
 assert.equal(await h.recover(),1);assert.equal(h.op.status,'Pending');assert(h.op.accountScopeRecovery460);assert.equal(h.op.serverRevision,null);assert.equal(h.effects(),0);
 assert.deepEqual(copy(h.A.wireOperation(h.op)),wire);assert(h.disk.some(d=>d._localSyncAck317.operations.at(-1).accountScopeRecovery460));
});
test('guardian-phone approval receives a real synthetic server ACK for its original identity and complete family',async()=>{
 const h=await fixture({contact:true}),wire=copy(h.A.wireOperation(h.op));const out=await h.run();
 assert.equal(out.partial,false);assert.equal(h.effects(),1);assert.equal(h.op.status,'Acknowledged');assert.equal(h.op.serverRevision,2);
 assert.equal(h.server().users[1].phone,'700000001');assert.equal(h.server().guardians[0].phone,'700000001');
 assert(h.server().students.every(student=>student.guardianPhone==='700000001'));assert.equal(h.server().v12.dataChangeRequests[0].status,'معتمد');
 assert.deepEqual(copy(h.A.wireOperation(h.op)),wire);
});
test('the older users-only capability cannot release a guardian-contact rejection or block an independent invoice',async()=>{
 const h=await fixture({contact:true,guardianHealth:false,independent:true});const out=await h.run();
 assert.equal(out.partial,true);rejectedWithoutRecovery(h.op);assert.equal(h.server().invoices.length,1);assert.equal(h.effects(),1);
});
test('guardian-contact health and failed receipt capabilities must both match the operation family',async()=>{
 const h=await fixture({contact:true,row:{guardianContactScope460Version:0}});assert.equal(await h.recover(),0);rejectedWithoutRecovery(h.op);
 const contact=await fixture({contact:true,health:false});assert.equal(await contact.recover(),1);assert.equal(contact.op.status,'Pending');
 const account=await fixture({guardianHealth:true,health:false});assert.equal(await account.recover(),0);rejectedWithoutRecovery(account.op);
});
test('guardian-contact recovery is attempted once without replacing a rejected operation',async()=>{
 const h=await fixture({contact:true}),error=copy(h.op.lastError);assert.equal(await h.recover(),1);
 h.op.status='Rejected';h.op.lastError=error;assert.equal(await h.recover(),0);assert.equal(h.op.status,'Rejected');assert.equal(h.effects(),0);
});
test('an actual Applied guardian-contact receipt is persisted before its ACK',async()=>{
 const h=await fixture({contact:true,row:{status:'Applied',phase:'Applied',revision:7,guardianContactScope460Version:0}});
 assert.equal(await h.recover(),1);assert.equal(h.op.status,'Acknowledged');assert.equal(h.op.serverRevision,7);assert.equal(h.effects(),0);
 assert(h.disk.some(d=>d._localSyncAck317.operations.at(-1).status==='AppliedButAckLost'));
});
test('guardian-contact marker save failure restores the prior rejection',async()=>{
 const h=await fixture({contact:true,failSave:1});await assert.rejects(h.recover(),error=>error.localSave327===true);rejectedWithoutRecovery(h.op);assert.equal(h.effects(),0);
});
test('guardian-contact changed receipt hash retains rejection while unrelated work completes',async()=>{
 const h=await fixture({contact:true,row:{payloadHash:'e'.repeat(64)},independent:true});const out=await h.run();
 assert.equal(out.partial,true);rejectedWithoutRecovery(h.op);assert.equal(h.effects(),1);assert.equal(h.server().invoices.length,1);
});
test('guardian-contact changed original during a durable marker save cannot inherit recovery',async()=>{
 const hook=duringRecoverySave('marker','after',recoveryMutations.createdAt),h=await fixture({contact:true,onSave:hook,independent:true});
 const out=await h.run();assert(hook.fired());assert.equal(out.partial,true);rejectedWithoutRecovery(h.op);assert.equal(h.effects(),1);
});
const invalidContactEdits460={
 userPermissions:changes=>changes.push({path:['users',{id:'QA-USER'},'permissions'],beforeExists:true,afterExists:true,before:{},after:{all:true}}),
 invoice:changes=>changes.push({path:['invoices',{id:'QA-INVOICE'}],beforeExists:false,afterExists:true,after:{id:'QA-INVOICE'}}),
 grade:changes=>changes.push({path:['grades',{id:'QA-GRADE'},'score'],beforeExists:true,afterExists:true,before:1,after:2}),
 notification:changes=>changes.push({path:['v12','notifications',{id:'QA-NOTICE'}],beforeExists:false,afterExists:true,after:{id:'QA-NOTICE'}}),
 newUser:changes=>changes.push({path:['users',{id:'NEW-USER'}],beforeExists:false,afterExists:true,after:{id:'NEW-USER',phone:'700000001'}}),
 deletePhone:changes=>{changes.find(c=>c.path[0]==='users').afterExists=false;},
 extraSelectorKey:changes=>{changes.find(c=>c.path[0]==='users').path[1].extra=true;},
 newGuardian:changes=>changes.push({path:['guardians',{id:'OTHER-GUARDIAN'},'phone'],beforeExists:true,afterExists:true,before:'0',after:'1'}),
 extraRequest:changes=>changes.push({path:['v12','dataChangeRequests',{id:'OTHER-REQUEST'},'appliedAt'],beforeExists:false,afterExists:true,after:'2026-10-27'}),
 missingDecision:changes=>{const index=changes.findIndex(c=>c.path[1]==='dataChangeRequests'&&c.path[3]==='status');changes.splice(index,1);},
 alreadyApproved:changes=>{changes.find(c=>c.path[1]==='dataChangeRequests'&&c.path[3]==='status').before='approved';},
 rejectedDecision:changes=>{changes.find(c=>c.path[1]==='dataChangeRequests'&&c.path[3]==='status').after='rejected';},
 editedReadReceipt:changes=>{changes.find(c=>c.path[1]==='readReceipts').beforeExists=true;},
 mismatchedAuditId:changes=>{changes.find(c=>c.path[0]==='v6AuditLog').after.id='OTHER-AUDIT';},
 wholeGuardian:changes=>changes.push({path:['guardians',{id:'QA-GUARDIAN'}],beforeExists:true,afterExists:true,before:{id:'QA-GUARDIAN'},after:{id:'QA-GUARDIAN',phone:'1'}}),
 changedRequestValue:changes=>changes.push({path:['v12','dataChangeRequests',{id:'QA-REQUEST'},'newValue'],beforeExists:true,afterExists:true,before:'1',after:'2'})
};
for(const [name,edit]of Object.entries(invalidContactEdits460))test('guardian-contact selector refuses '+name,async()=>{
 const h=await fixture({contact:true}),changes=copy(h.op.payload.changes);edit(changes);assert.equal(h.A.__probeAccount460.guardianContactChanges460(changes),false);
});

test('student document input-budget rejection requires its exact school, operation hash, phase and upgraded server',async()=>{
 for(const options of [{documentHealth:false},{row:{studentDocumentDecision717Version:0}},{row:{revision:3}},{row:{payloadHash:'other'}},{row:{message}},{wrongSchool:true}]){
  const h=await fixture({documents:true,...options});try{await h.recover();}catch(error){if(!options.wrongSchool)throw error;}
  assert.equal(h.op.status,'Rejected');assert.equal(h.effects(),0);
 }
 const h=await fixture({documents:true});const original=copy(h.originals);
 assert.equal(await h.recover(),1);assert.equal(h.op.status,'Pending');assert.equal(h.effects(),0);
 await h.run();assert.equal(h.effects(),1);assert.deepEqual(h.originals,original);
});
