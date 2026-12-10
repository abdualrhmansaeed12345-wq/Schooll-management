'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../Inventory495/harness.cjs'),Q=require('../Sync445/year-fixture.cjs');
const U=require('../../Resources/Raw/school-uniform555-core.js'),F=require('../../Resources/Raw/fee-settings292-core.js'),E=require('../../Resources/Raw/erp-core.js'),I=require('../../Resources/Raw/inventory-management292-core.js'),Finance=require('../../Resources/Raw/finance-core.js');
const A=require('../../Resources/Raw/account-management292.js'),W=require('../../Resources/Raw/workspace-core.js'),{webcrypto}=require('node:crypto');
const copy=structuredClone;
function fixture(){const h=H.fixture(),d=Q.fixture({withTarget:false}),u=d.users[0];d.v12.tenant??={};d.settings.schoolCode=d.v12.tenant.schoolId='SCH-QA584';d.suppliers.push({id:'TAILOR584',name:'Synthetic supplier',active:true});I.init(d);return{h,d,u,gradeId:'LEVEL1'};}
function guarded(f,mutate){const before=copy(f.d),result=mutate();f.h.validate(f.h.packet(before,f.d));return result;}
function input(f,extra={}){return{gradeId:f.gradeId,price:30000,tailorCost571:20000,tailorSupplierId:'TAILOR584',components:['قميص','بنطال'],directTailor584:true,...extra};}
test('direct tailoring policy creates a single guarded record, no stock components, snapshots names',()=>{
 const f=fixture(),before=f.d.schoolSupplies.length,p=guarded(f,()=>U.save(f.d,f.u,input(f)));
 assert.equal(f.d.schoolSupplies.length,before+1);
 assert.deepEqual(p.parent.uniformComponents584,['قميص','بنطال']);
 assert.equal(f.d.schoolSupplies.filter(r=>r.parentItemId===p.parent.id).length,0);
 assert(!I.catalog(f.d).some(x=>x.itemId===p.parent.id));
 assert.throws(()=>I.item(f.d,'supply',p.parent.id),/تفصيل مباشر/);
 const fee=guarded(f,()=>U.feeLink(f.d,f.u,{gradeId:f.gradeId,classId:'C1',dueDate:'2026-11-01'}));
 const inv=guarded(f,()=>{let r=E.invoice(f.d,f.u,{id:'QA584-INVOICE',studentId:'S1',classId:'C1',date:'2026-10-25',term:'السنة كاملة',items:[{type:'fee',feePlanId:fee.id,quantity:1,unitPrice:30000}],discount:0});Finance.postInvoiceJournal(f.d,f.u,r);return r;});
 assert.deepEqual(inv.items[0].uniform571.components,['قميص','بنطال']);
 assert.equal(inv.total,30000);
 assert.equal(U.financialRows571(f.d)[0].expectedCost,20000);
 assert.equal(U.financialRows571(f.d)[0].expectedMargin,10000);
 assert.equal(U.financialRows571(f.d)[0].recognizedCost,20000,'cost must be recognized immediately at authorized invoice issuance');
 assert.equal(f.d.bookPurchases.filter(p=>p.uniformInvoiceId571===inv.id).length,1);
 assert.equal(f.d.bookPurchases.find(p=>p.uniformInvoiceId571===inv.id).warehouseId,'');
 assert.throws(()=>E.cancelInvoice(f.d,f.u,inv.id),/الخياط/);
 const cost=guarded(f,()=>U.recognizeCost571(f.d,f.u,{invoiceId:inv.id,feePlanId:fee.id,date:'2026-10-25',warehouseId:'W1'}));
 assert.equal(cost.total,20000);assert.equal(U.financialRows571(f.d)[0].remaining,20000);
 assert.equal(f.d.inventoryMovements292.length,0);
});
test('direct policy cannot silently convert or delete legacy components',()=>{
 const f=fixture();const p=guarded(f,()=>U.save(f.d,f.u,input(f,{directTailor584:false})));const old=copy(f.d.schoolSupplies);
 assert.throws(()=>U.save(f.d,f.u,input(f)),/السياسة القديمة/);
 assert.deepEqual(f.d.schoolSupplies,old);
 assert.equal(f.d.schoolSupplies.filter(x=>x.parentItemId===p.parent.id).length,2);
});
test('direct policy validates component names, cannot be physical stock or tampered',()=>{
 const f=fixture();assert.throws(()=>U.save(f.d,f.u,input(f,{components:['قميص','قميص']})),/تكرر/);
 assert.throws(()=>U.save(f.d,f.u,input(f,{tailorSupplierId:''})),/مورد/);
 const before=copy(f.d);let p=U.save(f.d,f.u,input(f));let row=f.d.schoolSupplies.find(x=>x.id===p.parent.id);
 row.uniformComponents584=['forged'];assert.throws(()=>f.h.validate(f.h.packet(before,f.d)));
});
test('supplier login uses existing supplier, no new staff and no plaintext credential',async()=>{
 const f=fixture(),n=f.d.staff.length,ns=f.d.suppliers.length,creds={};await W.securePassword(creds,'SyntheticQA584',webcrypto);
 const prepared527={};for(const k of ['passwordHash','passwordSalt','passwordAlgorithm','passwordVersion','passwordResetAt'])prepared527[k]=creds[k];
 const x=A.save(f.d,f.u,null,{name:'Synthetic supplier',username:'synthetictailor584',role:'tailor',tailorSupplierId:'TAILOR584',dataScope:'assigned',active:true,prepared527}).user;
 assert.equal(x.tailorSupplierId,'TAILOR584');assert.equal(x.role,'tailor');assert.equal(x.staffId,undefined);assert.equal(x.password,undefined);assert.equal(x.isFullAdmin,false);assert.equal(f.d.staff.length,n);assert.equal(f.d.suppliers.length,ns);
 assert.throws(()=>A.save(f.d,f.u,null,{name:'Synthetic supplier',username:'duplicate584',role:'tailor',tailorSupplierId:'TAILOR584',active:true,prepared527}),/حساب فعال/);
});
