'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../Resources/Raw/finance-core.js');
const A=require('../../Resources/Raw/accounting-v56-core.js');
const L=require('../../Resources/Raw/ledger250-core.js');
const copy=x=>structuredClone(x);
function fixture(){
 const actor={id:'ADMIN737',name:'Synthetic manager',role:'admin',isFullAdmin:true,active:true};
 const data={settings:{academicYearId:'Y737',baseCurrency:'YER'},years:[{id:'Y737',start:'2026-01-01',end:'2026-12-31',financialYearId:'FY737'}],financialYears:[{id:'FY737',start:'2026-01-01',end:'2026-12-31',status:'active'}],students:[{id:'S737'}],invoices:[],bookPurchases:[],v12:{journalEntries:[],journalLines:[]}};
 A.init(data);
 const invoice={id:'INV737',number:'INV-737',studentId:'S737',yearId:'Y737',date:'2026-10-25',total:2000,currency:'YER',accountingVersion737:737,items:[
  {type:'book',bookId:'BK737',warehouseId:'WH737',quantity:2,unitPrice:500,unitCost:0.6,costKnown:true,purchaseId:'PUR737',bookCost737:{version:737,known:true,baseCurrency:'YER',unitCost:300,sourceCurrency:'USD',exchangeRate:500,purchaseId:'PUR737'}},
  {type:'fee',feePlanId:'TUITION737',quantity:1,unitPrice:1000}
 ]};
 data.invoices.push(invoice);return {data,actor,invoice};
}
function amount(data,type,account){const entries=new Set(data.v12.journalEntries.filter(e=>e.sourceType===type).map(e=>e.id));return Math.round(data.v12.journalLines.filter(l=>entries.has(l.journalId)&&l.accountId===account).reduce((n,l)=>n+l.debit-l.credit,0)*100)/100;}
function balanced(data){for(const e of data.v12.journalEntries){const rows=data.v12.journalLines.filter(l=>l.journalId===e.id);assert(rows.length>=2);assert.equal(Math.round(rows.reduce((n,l)=>n+l.debit-l.credit,0)*100),0,e.sourceType);}}

test('737 real invoice saves one balanced revenue journal and one frozen base-currency book cost journal',()=>{
 const {data,actor,invoice}=fixture();F.postInvoiceJournal(data,actor,invoice);
 assert.equal(data.v12.journalEntries.length,2);assert.equal(amount(data,'invoice','1103-AR'),2000);
 assert.equal(amount(data,'invoice','4102-BOOKS'),-1000);assert.equal(amount(data,'invoice','4101-FEES'),-1000);
 assert.equal(amount(data,'bookCost','5102-GENERAL'),600);assert.equal(amount(data,'bookCost','1104-BOOKS'),-600);
 assert.equal(data.v12.journalEntries.find(e=>e.sourceType==='bookCost').invoiceId,invoice.id);
 balanced(data);
 const before=JSON.stringify(data),book=L.book(copy(data));
 assert.equal(book.entries.filter(e=>e.sourceType==='bookCost'&&e.sourceId===invoice.id).length,1,'legacy report must not synthesize the same cost again');assert.equal(JSON.stringify(data),before);
});
test('737 retry of invoice and book cost remains idempotent and does not mutate historical journals',()=>{
 const {data,actor,invoice}=fixture();F.postInvoiceJournal(data,actor,invoice);const before=JSON.stringify(data.v12);
 F.postInvoiceJournal(data,actor,invoice);F.postBookCost737(data,actor,invoice);assert.equal(JSON.stringify(data.v12),before);
});
test('737 reversal uses original posted cost despite later purchase, catalog and currency changes',()=>{
 const {data,actor,invoice}=fixture();F.postInvoiceJournal(data,actor,invoice);
 const originals=copy(data.v12.journalEntries),originalLines=copy(data.v12.journalLines);
 data.bookPurchases=[{id:'PUR737',currency:'USD',exchangeRate:9999,lines:[{bookId:'BK737',quantity:2,unitCost:9999}]}];
 data.currencies=[{code:'USD',rate:9999}];invoice.items[0].bookCost737.unitCost=9999;
 F.reverseBookCost737(data,actor,invoice,{date:'2026-10-26',reason:'Synthetic return'});
 assert.equal(amount(data,'bookCost-reversal','1104-BOOKS'),600);assert.equal(amount(data,'bookCost-reversal','5102-GENERAL'),-600);
 assert.deepEqual(data.v12.journalEntries.slice(0,2),originals);assert.deepEqual(data.v12.journalLines.slice(0,originalLines.length),originalLines);
 const before=JSON.stringify(data.v12);F.reverseBookCost737(data,actor,invoice,{date:'2026-10-26'});assert.equal(JSON.stringify(data.v12),before);balanced(data);
});
test('737 legacy invoice replay remains byte-compatible and never backfills a historical cost journal',()=>{
 const {data,actor,invoice}=fixture();delete invoice.accountingVersion737;delete invoice.items[0].bookCost737;
 F.postInvoiceJournal(data,actor,invoice);assert.equal(data.v12.journalEntries.length,1);assert.equal(F.postBookCost737(data,actor,invoice),null);
 invoice.accountingVersion737=737;invoice.items[0].bookCost737={version:737,known:true,baseCurrency:'YER',unitCost:300};
 const before=JSON.stringify(data.v12);F.postInvoiceJournal(data,actor,invoice);assert.equal(JSON.stringify(data.v12),before,'reading or retrying an existing invoice must not repair old accounting silently');
});
test('737 missing cost is explicit while known lines post once without inventing cost for the other book',()=>{
 const {data,actor,invoice}=fixture();invoice.items.push({type:'book',bookId:'UNKNOWN737',quantity:1,unitPrice:100,bookCost737:{version:737,known:false,baseCurrency:'YER',reason:'Missing original purchase exchange rate'}});invoice.total=2100;
 F.postInvoiceJournal(data,actor,invoice);const e=data.v12.journalEntries.find(e=>e.sourceType==='bookCost');
 assert.equal(e.total,600);assert.equal(e.bookCostIncomplete737,1);assert.equal(data.v12.journalLines.filter(l=>l.activity737==='books').length,2);balanced(data);
});
test('737 malformed snapshot fails before writing either invoice or cost journal',()=>{
 for(const change of [line=>delete line.bookCost737,line=>line.bookCost737.baseCurrency='USD',line=>line.bookCost737.unitCost=-1,line=>line.bookCost737.unitCost=Infinity,line=>line.bookCost737.unitCost=null,line=>line.bookCost737.unitCost='',line=>line.bookCost737.unitCost=true,line=>line.quantity=Infinity]){
  const {data,actor,invoice}=fixture();change(invoice.items[0]);const entries=copy(data.v12.journalEntries),lines=copy(data.v12.journalLines);
  assert.throws(()=>F.postInvoiceJournal(data,actor,invoice),/تكلفة|الكتاب/);assert.deepEqual(data.v12.journalEntries,entries);assert.deepEqual(data.v12.journalLines,lines);
 }
});
test('737 pending and rejected invoices do not post until an approved decision is supplied',()=>{
 for(const state of ['pending','rejected']){
  const {data,actor,invoice}=fixture();invoice.approvalStatus=state;const before=JSON.stringify(data.v12);
  assert.equal(F.postInvoiceJournal(data,actor,invoice),null);assert.equal(F.postBookCost737(data,actor,invoice),null);assert.equal(JSON.stringify(data.v12),before);
  F.postInvoiceJournal(data,actor,{...invoice,approvalStatus:'approved'});assert.equal(data.v12.journalEntries.length,2);balanced(data);
 }
});
test('737 disabled inventory or expense posting account blocks cost and revenue atomically',()=>{
 for(const id of ['5102-GENERAL','1104-BOOKS']){
  const {data,actor,invoice}=fixture();data.v12.accounts.find(a=>a.id===id).posting=false;
  assert.throws(()=>F.postInvoiceJournal(data,actor,invoice),/دليل الحسابات/);assert.equal(data.v12.journalEntries.length,0);assert.equal(data.v12.journalLines.length,0);
 }
});
test('737 documented zero book cost produces no invalid zero-value journal',()=>{
 const {data,actor,invoice}=fixture();invoice.items[0].bookCost737.unitCost=0;
 F.postInvoiceJournal(data,actor,invoice);assert.equal(data.v12.journalEntries.length,1);assert.equal(F.reverseBookCost737(data,actor,invoice,{date:'2026-10-26'}),null);balanced(data);
});
test('737 posting rounds each frozen quantity cost to cents and balances both legs',()=>{
 const {data,actor,invoice}=fixture();invoice.items[0].quantity=3;invoice.items[0].bookCost737.unitCost=0.005;
 F.postInvoiceJournal(data,actor,invoice);assert.equal(amount(data,'bookCost','5102-GENERAL'),0.02);balanced(data);
});
test('737 closed date rejects a new cost reversal without altering original accounting',()=>{
 const {data,actor,invoice}=fixture();F.postInvoiceJournal(data,actor,invoice);
 data.v12.ledger250={periods:[{status:'closed',from:'2026-10-26',to:'2026-10-31'}]};const before=JSON.stringify(data.v12);
 assert.throws(()=>F.reverseBookCost737(data,actor,invoice,{date:'2026-10-26'}),/مقفل|مغلق/);assert.equal(JSON.stringify(data.v12),before);
});
