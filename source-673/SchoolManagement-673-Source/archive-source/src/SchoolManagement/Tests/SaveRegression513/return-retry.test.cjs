'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('../RegistrationSync510/ui-fixture.cjs');
async function fixture(){
 const h=F.harness(),request=h.database.v12.registrationRequests[0];h.w.SchoolOnlineRegistration.approveRegistration(h.database,h.w.currentUser,request.id,{transferVerified:true});h.following();
 const schoolId=h.database.settings.schoolCode,j=await h.A.createJournal(h.database.settings.syncUrl,{schoolId},h.known(),h.D.uploadSnapshot346(h.database));h.database._localSyncAck317=j;assert.equal(j.operations.length,1);
 const op=j.operations[0],message='التسجيل لا يطابق النتيجة والرسوم والسعة والطالب والمستندات المرتبطة.';op.status='Rejected';op.lastError={code:'BUSINESS_RULE_REJECTED',message,retryable:false};
 const wire=JSON.stringify(h.A.wireOperation(op)),row={operationId:op.operationId,payloadHash:op.payloadHash,status:'Failed',phase:'Failed',revision:0,errorCode:'BUSINESS_RULE_REJECTED',message,retryable:true,guardRetryVersion346:1,feeMutation470Version:1};
 const send=async packet=>packet.action==='health'?{runtime:'ASP.NET Core',financialContracts346Version:1}:{ok:true,schoolId,operations:[row]};
 return{h,j,op,row,wire,run:()=>h.A.recoverGuardRejections346(j,send)};
}
test('repaired server capability schedules the exact failed approval original without manufacturing an ACK',async()=>{
 const f=await fixture();assert.equal(await f.run(),1);assert.equal(f.op.status,'RetryWaiting');assert.equal(JSON.stringify(f.h.A.wireOperation(f.op)),f.wire);assert.equal(f.op.acknowledgedAt,undefined);assert.equal(await f.run(),0);
});
for(const invalid of ['changed-hash','prepared-phase','already-applied','missing-capability'])test('failed approval retry requires exact server proof: '+invalid,async()=>{
 const f=await fixture();if(invalid==='changed-hash')f.row.payloadHash='0'.repeat(64);if(invalid==='prepared-phase')f.row.phase='Prepared';if(invalid==='already-applied')f.row.phase='Applied';if(invalid==='missing-capability')delete f.row.guardRetryVersion346;
 if(invalid==='changed-hash')await assert.rejects(f.run());else assert.equal(await f.run(),0);
 assert.equal(f.op.status,'Rejected');assert.equal(JSON.stringify(f.h.A.wireOperation(f.op)),f.wire);assert.equal(f.op.acknowledgedAt,undefined);
});
test('failed local persistence of approval retry restores Rejected and preserves the exact original',async()=>{
 const f=await fixture();f.h.w.SchoolAutoSync.saveLocal370=async()=>{throw Error('Synthetic retry persistence failure510');};
 await assert.rejects(f.run(),/Synthetic retry persistence failure510/);assert.equal(f.op.status,'Rejected');assert.equal(JSON.stringify(f.h.A.wireOperation(f.op)),f.wire);assert.equal(f.op.acknowledgedAt,undefined);
});
