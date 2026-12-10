'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../../Resources/Raw/accounting-v56-core.js'),F=require('../../Resources/Raw/finance-core.js'),Y=require('../Sync445/year-fixture.cjs');
test('scoped financial totals convert each document once, preserve stored transaction rate and do not offset other invoices',()=>{
 const d={settings:{baseCurrency:'YER'},currencies:[{code:'USD',rate:700}]};
 const invoices=[{id:'a',currency:'USD',exchangeRate:500,total:10,paid:4},{id:'b',currency:'YER',total:1000,paid:1100},{id:'c',currency:'USD',exchangeRate:500,total:90,active:false}];
 const vouchers=[{id:'r',type:'receipt',currency:'USD',exchangeRate:500,amount:4},{id:'s',type:'receipt',currency:'USD',baseAmount:900,amount:2},{id:'p',type:'payment',currency:'USD',exchangeRate:500,amount:3}];
 const purchases=[{id:'p1',currency:'USD',exchangeRate:500,total:2}];
 const before=JSON.stringify([d,invoices,vouchers,purchases]);
 assert.deepEqual(F.scopedDocumentTotals595(d,invoices,vouchers,purchases),{invoiceTotal:6000,invoiceCount:2,invoiceRemaining:3000,receiptTotal:2900,receiptCount:2,paymentTotal:1500,purchaseTotal:1000});
 assert.equal(JSON.stringify([d,invoices,vouchers,purchases]),before);
});
test('unknown counterparties stay separate and show reconciliation warnings instead of offsetting unrelated debts',()=>{
 const d=Y.fixture(),u=d.users[0];
 A.postJournal(d,u,{date:'2026-11-01',description:'Unknown debit',lines:[{accountId:'1103-AR',debit:120,credit:0},{accountId:'1101-CASH',debit:0,credit:120,financialAccountId:'CASH1'}]});
 A.postJournal(d,u,{date:'2026-11-02',description:'Unknown credit',lines:[{accountId:'1101-CASH',debit:120,credit:0,financialAccountId:'CASH1'},{accountId:'1103-AR',debit:0,credit:120}]});
 const before=JSON.stringify(d),r=A.debitCredit593(d,{yearId:1,from:'2026-09-01',to:'2026-12-31'}),unknown=r.rows.filter(x=>x.accountId==='1103-AR'&&x.id==='');
 assert.equal(unknown.length,2);assert.equal(unknown.reduce((n,x)=>n+x.receivable,0),120);assert.equal(unknown.reduce((n,x)=>n+x.payable,0),120);assert(r.diagnostics.some(x=>x.includes('طرف غير محدد')));
 assert.equal(r.summaries595.reduce((n,x)=>n+x.receivable,0),r.receivable);assert.equal(r.summaries595.reduce((n,x)=>n+x.payable,0),r.payable);assert.equal(JSON.stringify(d),before);
});
