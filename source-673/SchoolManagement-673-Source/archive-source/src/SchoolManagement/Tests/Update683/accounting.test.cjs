'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const finance=require('../../Resources/Raw/finance-core.js');
const reports=require('../../Resources/Raw/financial-management292-core.js');
const {fixture}=require('../Sync445/year-fixture.cjs');

test('discounted invoices distribute exactly the available cents without negative revenue lines',()=>{
 for(let count=2;count<=12;count++)for(let cents=1;cents<=50;cents++){
  const items=Array.from({length:count},(_,i)=>({quantity:1,unitPrice:1,revenueAccountId:'F'+i}));
  const lines=finance.invoiceRevenueLines({items},cents/100);
  assert.ok(lines.every(l=>l.credit>0));
  assert.equal(lines.reduce((sum,l)=>sum+Math.round(l.credit*100),0),cents);
 }
});
test('supplier payments clear only their linked payable at the recorded book value',()=>{
 const db={settings:{baseCurrency:'YER'},bookPurchases:[{id:'P',supplierId:'S',currency:'USD',total:10,exchangeRate:500},{id:'Q',supplierId:'OTHER',total:100}],
  financialVouchers:[{id:'A',type:'payment',purchaseId:'P',currency:'USD',amount:4,baseAmount:2300,settledBaseAmount326:2000},
  {id:'B',type:'payment',purchaseId:'P',amount:200,cancelledAt:'2026-01-01'},{id:'C',type:'payment',purchaseId:'Q',amount:99}]};
 const r=reports.statement(db,'supplier','S');
 assert.deepEqual([r.totalDebit,r.totalCredit,r.balance,r.items.length],[2000,5000,-3000,2]);
});
test('guardian statement excludes cancelled documents and uses the original posting and settlement amounts',()=>{
 const db={students:[{id:'S',guardianId:'G'}],invoices:[{id:'I',studentId:'S',currency:'USD',total:10},{id:'X',studentId:'S',total:900,status:'cancelled'}],
  v12:{journalEntries:[{sourceType:'invoice',sourceId:'I',total:5000,status:'posted'}]},
  financialVouchers:[{id:'V',type:'receipt',studentId:'S',amount:2,settledBaseAmount326:1000,baseAmount:1100},{id:'X',type:'receipt',studentId:'S',amount:700,cancelled:true}]};
 const r=reports.statement(db,'guardian','G');
 assert.deepEqual([r.totalDebit,r.totalCredit,r.balance],[5000,1000,4000]);
});
test('insufficient cash on the second supplier installment leaves the full original transaction intact',()=>{
 const d=fixture(),p=d.bookPurchases[0];
 d.bookPurchases.push({...p,id:'SECOND',date:'2026-10-02'});
 d.financialAccounts[0].openingBalance=5500;
 const before=structuredClone(d);
 assert.throws(()=>finance.settleSupplier(d,d.users[0],{id:'BATCH683',number:'PV683',supplierId:p.supplierId,
  date:'2026-10-25',accountId:'CASH1',method:'cash',currency:'YER',amount:9000}),/رصيد/);
 assert.deepEqual(d,before);
});
test('purchasing never reads student media, including when a late book pricing error rolls back the journal',()=>{
 const d=fixture(),erp=require('../../Resources/Raw/erp-core.js'),actor=d.users[0];
 erp.init(d);
 d.studentAttachments292=[{get dataUrl(){throw Error('unrelated media read');}}];
 const warehouse=d.schoolWarehouses[0],supplier=d.suppliers[0],book=d.schoolBooks[0];
 const request={id:'BUY683',supplierId:supplier.id,warehouseId:warehouse.id,date:'2026-10-25',markupPercent:-1,lines:[{itemType:'book',bookId:book.id,quantity:2,unitCost:200}]};
 const before=JSON.stringify([d.bookPurchases,d.v12.journalEntries,d.v12.journalLines,d.schoolBooks]);
 const students=d.students;
 assert.throws(()=>erp.purchase(d,actor,request),/نسبة الربح/);
 assert.equal(d.students,students);
 assert.equal(JSON.stringify([d.bookPurchases,d.v12.journalEntries,d.v12.journalLines,d.schoolBooks]),before);
 const saved=erp.purchase(d,actor,{...request,markupPercent:10});
 assert.equal(saved.total,400);
});
test('financial dashboard uses one base currency and drops cancelled documents',()=>{
 const d={settings:{baseCurrency:'YER'},invoices:[{currency:'USD',exchangeRate:500,grandTotal:10,paid:2},{total:200},{total:1000,status:'voided'}],
  financialAccounts:[{id:'USD',currency:'USD',exchangeRate:500}],
  financialVouchers:[{type:'receipt',currency:'USD',amount:2,baseAmount:1100}],bookPurchases:[{currency:'USD',exchangeRate:500,total:2}]};
 const r=reports.dashboard(d,{}, {balance:()=>3});
 assert.deepEqual([r.invoiceTotal,r.remaining,r.collected,r.purchaseTotal,r.cashBalance],[5200,4200,1100,1000,1500]);
});
test('a changed cash balance invalidates closing approval until a second review',async()=>{
 const {fixture}=require('../YearSync477/year-ui-fixture.cjs');
 const h=fixture();h.preview();let confirmations=0;h.w.confirm=()=>{confirmations++;return true;};
 const first=h.api.__commit477();h.database.financialAccounts[0].openingBalance+=500;
 await h.flush();await first;
 assert.equal(confirmations,0);assert.equal(h.saves.length,0);
 const second=h.api.__commit477();await h.flush();await second;
 assert.equal(confirmations,1);assert.equal(h.saves.length,1);
});
