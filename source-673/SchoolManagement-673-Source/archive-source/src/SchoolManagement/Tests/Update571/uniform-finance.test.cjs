'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../Inventory495/harness.cjs'),Q=require('../Sync445/year-fixture.cjs');
const U=require('../../Resources/Raw/school-uniform555-core.js'),F=require('../../Resources/Raw/fee-settings292-core.js'),E=require('../../Resources/Raw/erp-core.js'),Finance=require('../../Resources/Raw/finance-core.js');
const copy=structuredClone;
function fixture(){
 const h=H.fixture(),d=Q.fixture({withTarget:false}),u=d.users[0];
 d.v12.tenant??={};d.settings.schoolCode=d.v12.tenant.schoolId='SCH-QAUNIF571';
 d.suppliers.push({id:'TAILOR571',name:'Synthetic tailor',active:true});
 h.I.init(d);
 return{h,d,u,gradeId:'LEVEL1'};
}
function policy(f){return U.save(f.d,f.u,{gradeId:f.gradeId,price:30000,tailorCost571:20000,tailorSupplierId:'TAILOR571',components:['قميص','بنطال'],measurementAddress:'Synthetic shop',measurementInstructions:'Synthetic measurement instructions'});}
function guarded(f,mutate){const before=copy(f.d),result=mutate();f.h.validate(f.h.packet(before,f.d));return result;}
function linked(f){return U.feeLink(f.d,f.u,{gradeId:f.gradeId,classId:'C1',dueDate:'2026-11-01'});}
function invoice(f,fee){const row=E.invoice(f.d,f.u,{id:'QA571-INVOICE',studentId:'S1',classId:'C1',date:'2026-10-25',term:'السنة كاملة',items:[{type:'fee',feePlanId:fee.id,quantity:1,unitPrice:30000}],discount:0});Finance.postInvoiceJournal(f.d,f.u,row);return row;}
test('official policy archive retains records and immutable prior audit, supports reactivation and price/cost edit',()=>{
 const f=fixture(),p=guarded(f,()=>policy(f)),old=copy(f.d.v12.operationLedger),invoiceRows=copy(f.d.invoices);
 assert.equal(p.parent.salePrice,30000);assert.equal(p.parent.tailorCost571,20000);
 guarded(f,()=>U.archive(f.d,f.u,f.gradeId));
 assert.equal(U.details(f.d,f.gradeId).parent,null);
 assert.equal(f.d.schoolSupplies.filter(r=>r.id===p.parent.id||r.parentItemId===p.parent.id).length,3);
 assert.equal(JSON.stringify(f.d.v12.operationLedger.slice(0,old.length)),JSON.stringify(old));assert.deepEqual(f.d.invoices,invoiceRows);
 const next=guarded(f,()=>policy(f));assert.equal(next.parent.id,p.parent.id);
});
test('linked fee creates one genuine invoice with frozen cost, real supplier liability and partial payment',()=>{
 const f=fixture();guarded(f,()=>policy(f));const fee=guarded(f,()=>linked(f));
 assert.equal(fee.feeType,'uniform');assert.equal(fee.amount,30000);
 assert.throws(()=>U.archive(f.d,f.u,f.gradeId),/رسوم/);
 assert.throws(()=>linked(f),/مكرر|تعريف/);
 const row=guarded(f,()=>invoice(f,fee));const line=row.items.find(i=>i.uniform571);
 assert.equal(line.uniform571.unitCost,20000);assert.equal(row.total,30000);
 let report=U.financialRows571(f.d);assert.equal(report.length,1);assert.equal(report[0].expectedMargin,10000);assert.equal(report[0].recognizedCost,null);
 assert.throws(()=>E.invoice(f.d,f.u,{id:'QA571-DUP',studentId:'S1',classId:'C1',date:'2026-10-25',term:'الفصل الأول',items:[{type:'fee',feePlanId:fee.id,quantity:1,unitPrice:30000}]}),/مكرر/);
 const cost=guarded(f,()=>U.recognizeCost571(f.d,f.u,{invoiceId:row.id,feePlanId:fee.id,date:'2026-10-25',warehouseId:'W1'}));
 assert.equal(cost.supplierId,'TAILOR571');assert.equal(cost.total,20000);assert.equal(cost.paid,0);
 const journal=f.d.v12.journalEntries.find(j=>j.sourceType==='purchase'&&j.sourceId===cost.id);
 const jl=f.d.v12.journalLines.filter(l=>l.journalId===journal.id);
 assert.equal(jl.find(l=>l.accountId==='5102-GENERAL').debit,20000);assert.equal(jl.find(l=>l.accountId==='2101-AP').credit,20000);
 assert.equal(U.recognizeCost571(f.d,f.u,{invoiceId:row.id,feePlanId:fee.id}).id,cost.id);
 report=U.financialRows571(f.d);assert.equal(report[0].recognizedCost,20000);assert.equal(report[0].margin,10000);assert.equal(report[0].remaining,20000);
 // Receive actual student tuition into the cash account before paying the supplier.
 guarded(f,()=>Finance.post(f.d,f.u,{id:'QA571-RECEIVE',number:'QA571-R-1',type:'receipt',date:'2026-10-25',method:'cash',accountId:'CASH1',invoiceId:row.id,studentId:'S1',amount:30000,currency:'YER',exchangeRate:1,description:'Synthetic uniform fee receipt'}));
 guarded(f,()=>Finance.post(f.d,f.u,{id:'QA571-PAY',number:'QA571-PAY-1',type:'payment',date:'2026-10-25',method:'cash',accountId:'CASH1',purchaseId:cost.id,amount:8000,currency:'YER',exchangeRate:1,description:'Synthetic supplier payment'}));
 report=U.financialRows571(f.d);assert.equal(report[0].paid,8000);assert.equal(report[0].remaining,12000);
 guarded(f,()=>U.save(f.d,f.u,{gradeId:f.gradeId,price:35000,tailorCost571:25000,tailorSupplierId:'TAILOR571',components:['قميص','بنطال']}));
 assert.equal(row.items[0].uniform571.unitCost,20000);assert.equal(row.total,30000);assert.equal(U.financialRows571(f.d)[0].margin,10000);
});
test('fake price, cross-grade link and altered supplier cost fail before saving',()=>{
 const f=fixture();policy(f);assert.throws(()=>U.feeLink(f.d,f.u,{gradeId:f.gradeId,classId:'C2',dueDate:'2026-11-01'}),/صف/);
 const fee=linked(f);assert.throws(()=>E.invoice(f.d,f.u,{id:'INVALID571',studentId:'S1',classId:'C1',date:'2026-10-25',term:'السنة كاملة',items:[{type:'fee',feePlanId:fee.id,quantity:1,unitPrice:1000}]}),/سعر/);
 const before=copy(f.d);const r=invoice(f,fee);r.items[0].uniform571.unitCost=1;
 assert.throws(()=>f.h.validate(f.h.packet(before,f.d)),/تكلفة|لقطة/);
});

test('uniform margin spans the selected years without changing posted invoices or supplier liabilities',()=>{
 const f=fixture(),A=require('../../Resources/Raw/accounting-v56-core.js');
 policy(f);const fee=linked(f),sale=invoice(f,fee);
 U.recognizeCost571(f.d,f.u,{invoiceId:sale.id,feePlanId:fee.id,date:'2026-10-25',warehouseId:'W1'});
 const historical=copy(sale);
 Object.assign(historical,{id:'HISTORICAL-UNIFORM',yearId:'OLDER-YEAR',date:'2025-10-25',number:'OLD-UNIFORM'});
 f.d.invoices.push(historical);
 const before=copy(f.d);
 assert.equal(U.financialRows571(f.d).length,1);
 assert.equal(U.financialRows571(f.d,'*').length,2);
 const all=A.profitDetail592(f.d,{yearId:'*'}).uniform[0];
 assert.deepEqual(all,{currency:'YER',sales:30000,cost:20000,margin:10000,pending:1,marginPercent:33.33,markupPercent:50});
 assert.equal(A.profitDetail592(f.d,{yearId:'*',from:'2026-10-26'}).uniform.length,0);
 for(const key of ['invoices','bookPurchases','financialVouchers'])assert.deepEqual(f.d[key],before[key]);
 for(const key of ['journalEntries','journalLines','operationLedger'])assert.deepEqual(f.d.v12[key],before.v12[key]);
});

test('uniform reports allocate cents across all saved lines and keep original quantities and prices',()=>{
 const f=fixture();
 const uniform571={version:571,currency:'YER',unitCost:0.01};
 const items=[{quantity:2,unitPrice:0.01,feePlanId:'A',uniform571},{quantity:1,unitPrice:0.02,feePlanId:'B',uniform571},{quantity:1,unitPrice:0.02,feePlanId:'C',uniform571}];
 f.d.invoices.push({id:'CENTS-668',yearId:f.d.settings.academicYearId,discount:0.02,items});
 const result=U.financialRows571(f.d);
 assert.deepEqual(result.map(r=>r.billed),[0.02,0.02,0.02]);
 assert.deepEqual(result.map(r=>r.netBilled),[0.01,0.02,0.01]);
 assert.equal(result.reduce((n,r)=>n+Math.round(r.netBilled*100),0),4);
});
