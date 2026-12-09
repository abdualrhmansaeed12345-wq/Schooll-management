'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../RegistrationSync505/fixtures.cjs'),A=require('../Sync445/history-actions.cjs');
function pending(){
 const db=structuredClone(F.electronic({autoInstallments:true,parentIds:true}).before),c=A.environment(db),r=db.v12.registrationRequests[0];
 Object.assign(r,{paidAmount:1000,bankAccountId:'BANK-EN477',transferDate:db.years.find(y=>y.id===2).start,proofId:'PROOF-SYNTHETIC510',transferReference:'SYNTHETIC510'});
 return {db,c,r};
}
test('failed approval removes the generated installment plan with its invoice and enrollment',()=>{
 const {db,c,r}=pending(),before=structuredClone(db);
 assert.throws(()=>c.SchoolOnlineRegistration.approveRegistration(db,c.currentUser,r.id,{transferVerified:true}),/المبلغ المحول أكبر/);
 assert.deepEqual(F.copy(db),F.copy(before));assert.equal(r.status,'pending');
});
test('failed approval preserves unrelated prior installment history exactly',()=>{
 const {db,c,r}=pending();db.v12.installmentPlans.push({id:'SYNTHETIC-OLD-PLAN510',invoiceId:'I445',studentId:'S1',active:false,version:7,schedule:[{id:'OLD510',dueDate:'2026-10-25',amountCents:100000,term:'الفصل الأول'}]});
 const before=structuredClone(db);
 assert.throws(()=>c.SchoolOnlineRegistration.approveRegistration(db,c.currentUser,r.id,{transferVerified:true}),/المبلغ المحول أكبر/);
 assert.deepEqual(F.copy(db),F.copy(before));
});
test('failed approval preserves a legacy document without an installment collection',()=>{
 const {db,c,r}=pending();delete db.v12.installmentPlans;const before=structuredClone(db);
 assert.throws(()=>c.SchoolOnlineRegistration.approveRegistration(db,c.currentUser,r.id,{transferVerified:true}),/المبلغ المحول أكبر/);
 assert.deepEqual(F.copy(db),F.copy(before));assert.equal(Object.hasOwn(db.v12,'installmentPlans'),false);
});
test('correcting the uncommitted transfer after failure creates only one fresh plan',()=>{
 const {db,c,r}=pending();assert.throws(()=>c.SchoolOnlineRegistration.approveRegistration(db,c.currentUser,r.id,{transferVerified:true}),/المبلغ المحول أكبر/);
 r.paidAmount=500;const out=c.SchoolOnlineRegistration.approveRegistration(db,c.currentUser,r.id,{transferVerified:true});
 assert.equal(out.invoice.total,900);assert.equal(out.invoice.paid,500);assert.equal(db.v12.installmentPlans.length,1);assert.equal(db.v12.installmentPlans[0].version,1);
 const snapshot=JSON.stringify(db);c.SchoolOnlineRegistration.approveRegistration(db,c.currentUser,r.id,{transferVerified:true});assert.equal(JSON.stringify(db),snapshot);
});
