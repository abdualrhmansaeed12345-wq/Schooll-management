'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../../Resources/Raw/accounting-v56-core.js'),H=require('../Sync445/financial-management-fixture.cjs');
test('actual financial actions change statements by their economic amounts',async()=>{
 const cases=await require('../FinanceAdmin490/matrix.cjs').cases();
 // Independent deltas: assets, liabilities, revenue, expense. A collection or
 // staff advance moves assets between accounts without creating income/cost.
 const expected={
  'finance.invoice-fee':[1000,0,1000,0],
  'finance.cash-receipt':[0,0,0,0],
  'finance.bank-receipt':[0,0,0,0],
  'finance.expense':[-100,0,0,100],
  'finance.salary':[-100,0,0,100],
  'finance.staff-advance':[0,0,0,0],
  'finance.staff-repayment':[0,0,0,0],
  'finance.supplier-payment':[-100,-100,0,0],
  'finance.cancel-receipt':[0,0,0,0],
  'finance.correct-receipt':[0,0,0,0],
  'books.purchase':[750,750,0,0],
  'books.stock-transfer':[0,0,0,0],
  'books.invoice-and-delivery':[250,0,500,250]
 };
 for(const [name,deltas]of Object.entries(expected)){
  const c=cases.find(c=>c.name===name);assert(c,name);assert(!c.fixtureError,c.fixtureError);
  const before=JSON.stringify(c.input),a=A.statements(c.input.before,{to:'2026-12-31'}),b=A.statements(c.input.after,{to:'2026-12-31'});
  assert.deepEqual([b.totalAssets-a.totalAssets,b.liabilities-a.liabilities,b.totals.revenue-a.totals.revenue,b.totals.expenses-a.totals.expenses],deltas,name);
  assert.equal(b.difference,0,name);assert.equal(JSON.stringify(c.input),before,name+' read is immutable');
 }
});
test('cumulative position preserves the previous totals API for a narrow period',()=>{
 const e=H.environment(),{data}=H.sample(e),s=A.statements(data,{from:'2026-11-01',to:'2026-11-08'});
 assert.equal(s.totals.receivables,10);assert.equal(s.position.receivables,10);assert.equal(s.totals.revenue,0);
});
test('equal net totals never suppress ledger and unlinked-fund review warnings',()=>{
 const e=H.environment(),{data}=H.sample(e);data.financialAccounts.push({id:'CASH2',type:'cash',active:true,currency:'YER'});
 data.v12.journalEntries.push({id:'OLD',sourceType:'manualJournal',status:'posted',yearId:'Y1',date:'2026-10-26'});
 data.v12.journalLines.push({journalId:'OLD',accountId:'1101-CASH',debit:5,credit:0},{journalId:'OLD',accountId:'4103-OTHER',debit:0,credit:5});
 const before=JSON.stringify(data),s=A.statements(data,{to:'2026-12-31'});assert.equal(s.difference,0);assert.equal(s.balanced,false);assert(s.diagnostics.some(x=>x.code==='UNLINKED_CASH_JOURNAL'));assert.equal(JSON.stringify(data),before);
});
test('known book cost is read once, and a real return reverses it on its own date',()=>{
 const Q=require('../Sync445/year-fixture.cjs'),d=Q.fixture(),u=d.users[0],before=A.statements(d,{to:'2026-12-31'});
 const invoice=Q.E.invoice(d,u,{id:'BOOK-504',studentId:'S1',classId:'C1',date:'2026-10-25',term:'الفصل الأول',items:[{type:'book',bookId:'B1',warehouseId:'W1',quantity:1,unitPrice:500}]});Q.F.postInvoiceJournal(d,u,invoice);
 const issued=A.statements(d,{to:'2026-10-26'});assert.equal(issued.totals.expenses-before.totals.expenses,250);assert.equal(issued.inventory,before.inventory-250);
 Q.E.returnStudentInvoice(d,u,invoice.id,'Synthetic return');const history=JSON.stringify(d),past=A.statements(d,{to:'2026-10-26'}),returned=A.statements(d,{to:new Date().toISOString().slice(0,10)});
 assert.equal(past.totals.expenses,issued.totals.expenses);assert.equal(returned.inventory,before.inventory);assert.equal(returned.totals.expenses,before.totals.expenses);assert.equal(returned.totals.revenue,before.totals.revenue);assert.equal(JSON.stringify(d),history);
});
test('explicit cost journals supersede the read fallback and unknown costs stay visible',()=>{
 const Q=require('../Sync445/year-fixture.cjs'),d=Q.fixture(),u=d.users[0],i=Q.E.invoice(d,u,{id:'BOOK-EXPLICIT',studentId:'S1',classId:'C1',date:'2026-10-25',items:[{type:'book',bookId:'B1',warehouseId:'W1',quantity:1,unitPrice:500}]});Q.F.postInvoiceJournal(d,u,i);
 const j=A.postJournal(d,u,{date:i.date,lines:[{accountId:'5102-GENERAL',debit:250},{accountId:'1104-BOOKS',credit:250}]});j.sourceType='bookCost';j.sourceId=i.id;
 assert.equal(A.statements(d,{to:'2026-12-31'}).totals.bookCostOfSales,250);
 d.v12.journalEntries=d.v12.journalEntries.filter(x=>x.id!==j.id);d.v12.journalLines=d.v12.journalLines.filter(x=>x.journalId!==j.id);i.items[0].costKnown=false;
 const s=A.statements(d,{to:'2026-12-31'});assert.equal(s.balanced,false);assert(s.diagnostics.some(x=>x.message.includes('تكلفة كتاب غير محددة')));
});
test('a legacy invoice without journals retains its book revenue and frozen cost',()=>{
 const e=H.environment(),{data}=H.sample(e);data.invoices[0].items=[{type:'book',quantity:1,unitPrice:10,unitCost:4,costKnown:true}];
 const before=JSON.stringify(data),s=A.statements(data,{to:'2026-12-31'});assert.equal(s.totals.bookSales,10);assert.equal(s.totals.bookCostOfSales,4);assert.equal(s.totals.profit,6);assert.equal(s.difference,0);assert.equal(JSON.stringify(data),before);
});
test('a foreign-currency sale does not convert the base-currency purchase cost again',()=>{
 const d=require('../FinanceCorrection490/cases.cjs').build('fx').after,s=A.statements(d,{to:'2026-12-31'});
 assert.equal(s.totals.bookCostOfSales,250);assert.equal(s.inventory,4750);assert.equal(s.difference,0);
});
