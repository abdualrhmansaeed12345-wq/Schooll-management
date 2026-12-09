'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const accounting=require('../../Resources/Raw/accounting-v56-core.js');
const {fixture}=require('../Sync445/year-fixture.cjs');
const {environment,clone}=require('../Sync445/financial-management-fixture.cjs');

test('school year only includes depreciation incurred within the period',()=>{
 const db=fixture();
 db.schoolAssets=[{id:'A',acquisitionDate:'2026-01-01',cost:1200,usefulLifeMonths:12}];
 const before=JSON.stringify(db);
 const report=accounting.statements(db,{yearId:1,to:'2026-11-30',monthly:true});
 assert.equal(report.from,'2026-09-01');
 assert.equal(report.totals.depreciationExpense,300);
 assert.deepEqual(report.months.map(m=>[m.month,m.accrual.revenue,m.accrual.expenses,m.cash.revenue]),[
  ['2026-09',0,100,0],['2026-10',1000,100,400],['2026-11',0,100,0]
 ]);
 for(const [side,total] of [['accrual',report.totals],['cash',report.cashTotals]])
  for(const key of ['revenue','expenses','profit'])
   assert.equal(report.months.reduce((sum,m)=>sum+m[side][key],0),total[key]);
 assert.equal(JSON.stringify(db),before);
});

test('legacy journal year aliases take precedence over overlapping calendar dates',()=>{
 const db=fixture();
 db.years[1].start='2026-10-01';
 const receiptJournal=db.v12.journalEntries.find(j=>j.sourceId==='P-V445');
 assert.ok(receiptJournal);
 const invoiceJournal=db.v12.journalEntries.find(j=>j.sourceType==='invoice');
 assert.ok(invoiceJournal);
 for(const journal of [receiptJournal,invoiceJournal]){
  delete journal.yearId;
  journal.academicYearId=2;
 }
 const second=accounting.statements(db,{from:'2026-10-01',to:'2026-10-31',yearId:2,monthly:true});
 assert.equal(second.cashTotals.revenue,400);
 assert.equal(second.totals.revenue,1000);
 delete receiptJournal.academicYearId;
 delete invoiceJournal.academicYearId;
 const ambiguous=accounting.statements(db,{from:'2026-10-01',to:'2026-10-31',yearId:2,monthly:true});
 assert.equal(ambiguous.cashTotals.revenue,0);
 assert.equal(ambiguous.totals.revenue,0);
 assert.equal(ambiguous.months[0].cash.revenue,0);
});

test('partial months report the same results after sending and applying the sync delta',()=>{
 const db=fixture(),snapshot=clone(db);
 const {D}=environment({native:false});
 accounting.postJournal(db,db.users[0],{date:'2026-11-01',description:'Synthetic electricity expense',lines:[
  {accountId:'5102-GENERAL',debit:125.25},
  {accountId:'1101-CASH',financialAccountId:'CASH1',credit:125.25}
 ]});
 const changes=clone(D.diff(snapshot,db));
 const restored=D.apply(clone(snapshot),changes);
 const scope={from:'2026-10-25',to:'2026-11-02',yearId:1,monthly:true};
 const report=accounting.statements(db,scope);
 assert.deepEqual(accounting.statements(restored,scope),report);
 assert.deepEqual(report.months.map(m=>[m.from,m.to,m.accrual.profit,m.cash.profit]),[
  ['2026-10-25','2026-10-31',1000,400],['2026-11-01','2026-11-02',-125.25,-125.25]
 ]);
});
