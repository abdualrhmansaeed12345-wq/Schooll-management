'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const {D,clone,raw,registration}=require('./fixture.cjs');
const source=fs.readFileSync(raw+'/sync-ack317.js','utf8');
// Preserve the production journal's whole-packet fallback, used by older saved
// groups; the current planner is covered by the HTTP generator separately.
function client(database,actor,saves=[]){
 const schoolId=database.settings.schoolCode,endpoint='https://synthetic.invalid/api/sync';
 const window={db:database,currentUser:actor,crypto:webcrypto,SchoolDelta250:D,SchoolSyncProfileCore:{config:()=>({schoolId,endpoint})},localStorage:{setItem:(_key,text)=>saves.push(JSON.parse(text))}};
 vm.runInNewContext(source,{window,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout},{filename:'sync-ack317.js'});
 return {window,A:window.SchoolSyncAck317,saves,schoolId,endpoint};
}
async function fixture(kind='registration',options={}){
 const f=registration(),before=kind==='decision'?f.before:f.approved,after=clone(kind==='decision'?f.approved:f.db);
 if(options.otherAudit)after.v6AuditLog[0].userId='OTHER709';
 if(options.multipart)for(let i=0;i<55;i++)after.v6AuditLog.push({...after.v6AuditLog[0],id:'RETRY709-'+i,details:'Synthetic full audit part '+i});
 const c=client(after,f.actor),j=await c.A.createJournal(c.endpoint,{schoolId:c.schoolId,userId:f.actor.id},{database:before,revision:7},after);c.window.db._localSyncAck317=j;
 const op=j.operations.at(-1),message=kind==='decision'?'للطالب قيد أو طلب تسجيل قائم.':'سجل التدقيق لا يطابق هوية المنفذ أو بنيته.';
 op.status='Rejected';op.lastError={code:'BUSINESS_RULE_REJECTED',message,retryable:false};
 const wires=j.operations.map(o=>JSON.stringify(c.A.wireOperation(o))),row={operationId:op.operationId,payloadHash:op.payloadHash,status:'Failed',phase:'Failed',revision:0,errorCode:'BUSINESS_RULE_REJECTED',message,retryable:true,registrationReplay709Version:1};
 let replies=[row],networkFailure=false;
 const send=async packet=>{
  if(packet.action==='health')return {runtime:'ASP.NET Core',financialContracts346Version:1,registrationReplay709Version:1};
  if(networkFailure)throw Error('Synthetic lost status response709');
  return {ok:true,schoolId:c.schoolId,operations:clone(replies)};
 };
 return {...c,j,op,row,wires,send,run:()=>c.A.recoverGuardRejections346(j,send),reply:value=>{replies=value;},failNetwork:()=>{networkFailure=true;}};
}
for(const kind of ['decision','registration'])test(kind+' failed original retries once after a versioned authenticated receipt, without changing any wire bytes or creating an ACK',async()=>{
 const f=await fixture(kind);assert.equal(await f.run(),1);assert.equal(f.op.status,'RetryWaiting');assert.equal(f.op.acknowledgedAt,undefined);assert.ok(f.op.serverRevision==null);
 assert.deepEqual(f.j.operations.map(o=>JSON.stringify(f.A.wireOperation(o))),f.wires);assert.equal(f.saves.at(-1)._localSyncAck317.operations.at(-1).status,'RetryWaiting');
 const stored=clone(f.saves.at(-1)),again=client(stored,stored.users.find(u=>u.id===f.j.userId)),journal=stored._localSyncAck317,op=journal.operations.at(-1);
 op.status='Rejected';op.lastError={code:f.row.errorCode,message:f.row.message,retryable:false};assert.equal(await again.A.recoverGuardRejections346(journal,f.send),0);assert.equal(op.status,'Rejected');assert.equal(again.saves.length,0);
});
for(const kind of ['prepared','revision','missing-capability','missing','duplicate'])test('709 retry keeps the original rejection for '+kind,async()=>{
 const f=await fixture();if(kind==='prepared')f.row.phase='Prepared';if(kind==='revision')f.row.revision=1;if(kind==='missing-capability')delete f.row.registrationReplay709Version;if(kind==='missing')f.reply([]);if(kind==='duplicate')f.reply([f.row,f.row]);
 assert.equal(await f.run(),0);assert.equal(f.op.status,'Rejected');assert.equal(f.op.registrationRecovery709,undefined);assert.deepEqual(f.j.operations.map(o=>JSON.stringify(f.A.wireOperation(o))),f.wires);assert.equal(f.op.acknowledgedAt,undefined);
});
test('709 retry rejects a different saved hash or changed original body and retains all original records',async()=>{
 const f=await fixture();f.row.payloadHash='0'.repeat(64);await assert.rejects(f.run(),/لا يطابق أصل/);assert.equal(f.op.status,'Rejected');assert.equal(f.op.registrationRecovery709,undefined);
 const g=await fixture();g.op.payload.changes[0].syntheticChanged709=true;await assert.rejects(g.run(),/تغير أصل/);assert.equal(g.op.status,'Rejected');assert.equal(g.op.registrationRecovery709,undefined);
});
test('709 retry restores rejection on local save failure and can retry after the storage failure is resolved',async()=>{
 const f=await fixture(),save=f.window.localStorage.setItem;f.window.localStorage.setItem=()=>{throw Error('Synthetic failed write709');};
 await assert.rejects(f.run(),/Synthetic failed write709/);assert.equal(f.op.status,'Rejected');assert.equal(f.op.registrationRecovery709,undefined);assert.deepEqual(f.j.operations.map(o=>JSON.stringify(f.A.wireOperation(o))),f.wires);
 f.window.localStorage.setItem=save;assert.equal(await f.run(),1);
});
test('lost status response and another account never authorize a retry',async()=>{
 const f=await fixture();f.failNetwork();await assert.rejects(f.run(),/Synthetic lost status/);assert.equal(f.op.status,'Rejected');assert.equal(f.op.registrationRecovery709,undefined);
 const g=await fixture();g.window.currentUser={...g.window.currentUser,id:'OTHER709'};await assert.rejects(g.run());assert.equal(g.op.status,'Rejected');assert.equal(g.op.registrationRecovery709,undefined);
 await assert.rejects(()=>fixture('registration',{otherAudit:true}),/تدقيق معلّقة لحساب آخر/);
});
test('a multipart registration retry proves every original part; a missing part remains rejected',async()=>{
 const f=await fixture('registration',{multipart:true});assert.ok(f.op.payload.transactionId);assert.ok(f.op.payload.partCount>1);
 assert.equal(await f.run(),1);assert.deepEqual(f.j.operations.map(o=>JSON.stringify(f.A.wireOperation(o))),f.wires);
 const g=await fixture('registration',{multipart:true});g.j.operations.splice(0,1);assert.equal(await g.run(),0);assert.equal(g.op.status,'Rejected');assert.equal(g.op.registrationRecovery709,undefined);
});
