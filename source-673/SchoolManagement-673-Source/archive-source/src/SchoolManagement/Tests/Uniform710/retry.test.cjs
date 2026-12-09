'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const {examples,perform,copy}=require('./fixtures.cjs'),{raw,D}=require('../Transport709/fixture.cjs');
async function create(kind){
 const c=examples('SCH-UNIFORM710').find(x=>x.name===kind),{input,f}=perform(c),saves=[];
 const {before,after,actor}=input,schoolId=before.settings.schoolCode,endpoint='https://synthetic.invalid/api/sync';
 const window={db:after,currentUser:actor,crypto:webcrypto,SchoolDelta250:D,SchoolSyncProfileCore:{config:()=>({schoolId,endpoint})},localStorage:{setItem:(_key,text)=>saves.push(JSON.parse(text))}};
 vm.runInNewContext(fs.readFileSync(raw+'/sync-ack317.js','utf8'),{window,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout});
 const A=window.SchoolSyncAck317,j=await A.createJournal(endpoint,{schoolId,userId:f.actor.id},{database:before,revision:9},after);window.db._localSyncAck317=j;
 const op=j.operations.at(-1),movement=kind==='original-unvalued-receipt';
 const message=movement?'حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: inventoryMovements292.':'طريقة التوفير تخص صنف زي مخزنيًا مستقلاً.';
 const code=movement?'DOMAIN_GUARD_NOT_PORTED':'BUSINESS_RULE_REJECTED';
 op.status='Rejected';op.lastError={code,message};
 const row={operationId:op.operationId,payloadHash:op.payloadHash,status:'Failed',phase:'Failed',revision:0,errorCode:code,message,retryable:true,uniformReplay710Version:1};
 const health={runtime:'ASP.NET Core',financialContracts346Version:1,uniformReplay710Version:1};
 const send=async q=>q.action==='health'?health:{ok:true,schoolId,operations:[copy(row)]};
 return {op,row,health,run:()=>A.recoverGuardRejections346(j,send),wires:()=>JSON.stringify(j.operations.map(A.wireOperation)),saves};
}
for(const kind of ['grade-policy-create','grade-policy-edit','original-unvalued-receipt'])test(kind+' failed receipt revalidates the identical operation once after an authenticated upgrade',async()=>{
 const f=await create(kind),wires=f.wires(),error=copy(f.op.lastError);assert.equal(await f.run(),1);
 assert.equal(f.op.status,'RetryWaiting');assert.equal(f.wires(),wires);assert.deepEqual(copy(f.op.uniformRecovery710.previousError),error);
 assert.equal(f.op.acknowledgedAt,undefined);f.op.status='Rejected';f.op.lastError=error;assert.equal(await f.run(),0);
});
test('stale server, Applied receipt, hash mismatch and unrelated invoices cannot retry an inventory rejection',async()=>{
 const f=await create('grade-policy-edit');delete f.health.uniformReplay710Version;assert.equal(await f.run(),0);
 f.health.uniformReplay710Version=1;f.row.phase='Applied';assert.equal(await f.run(),0);
 f.row.phase='Failed';f.row.payloadHash='0'.repeat(64);await assert.rejects(f.run(),/لا يطابق/);assert.equal(f.op.status,'Rejected');
 const g=await create('linked-student-invoice');assert.equal(await g.run(),0);assert.equal(g.op.status,'Rejected');
});
