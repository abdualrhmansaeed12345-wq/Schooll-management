'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Account=require('../../Resources/Raw/accounting-v56-core.js');
function fixture({purchaseCurrency='YER',rate=1,cost=600,known=true}={}){
 const data={settings:{baseCurrency:'YER'},years:[{id:'Y26',start:'2026-09-01',end:'2027-06-30'}],
  invoices:[{id:'INV-1',number:'INV0001',yearId:'Y26',date:'2026-11-22',items:[
   {type:'book',quantity:5,unitPrice:1000,unitCost:cost,costKnown:known,purchaseId:'BUY-1'}]}],
  bookPurchases:[{id:'BUY-1',yearId:'Y26',currency:purchaseCurrency,exchangeRate:rate}],
  v12:{journalEntries:[],journalLines:[]}};
 const sale={id:'SALE-1',sourceType:'invoice',sourceId:'INV-1',date:'2026-11-22',yearId:'Y26',lines:[
  {accountId:'4102-BOOKS',debit:0,credit:5000},{accountId:'1103-AR',debit:5000,credit:0}]};
 const costRow={id:'COGS-1',sourceType:'bookCost',sourceId:'INV-1',date:'2026-11-22',yearId:'Y26',lines:[
  {accountId:'5202-BOOK-COST',debit:3000,credit:0},{accountId:'1104-BOOKS',debit:0,credit:3000}]};
 return {data,book:{entries:[sale,costRow]},totals:{bookSales:5000,bookCostOfSales:3000,unvaluedBookSales:0}};
}
const run=x=>Account.bookMarginProof547(x.data,{yearId:'Y26'},x.book,x.totals);
test('547: five sold books with 5000 net sales and 3000 actual cost yield exactly 2000 YER profit',()=>{
 const x=fixture(),before=structuredClone(x);
 const p=run(x);
 assert.equal(p.verified,true);assert.equal(p.bookSales,5000);
 assert.equal(p.bookCostOfSales,3000);assert.equal(p.bookProfit,2000);
 assert.equal(p.invoiceCount,1);assert.equal(p.bookLineCount,1);
 assert.deepEqual(x,before,'report reads never mutate historical invoice, purchase or journal');
});
test('547: five books really means five sold units (one invoice line), not five invoice rows',()=>{
 const p=run(fixture());assert.equal(p.bookUnitCount,5);assert.equal(p.bookLineCount,1);
});
test('547: a balanced but inflated sales journal is not a confirmed real margin when invoice says 5000',()=>{
 const x=fixture();x.book.entries[0].lines[0].credit=5885.71;
 x.book.entries[0].lines[1].debit=5885.71;x.totals.bookSales=5885.71;
 const p=run(x);assert.equal(p.verified,false);assert.match(p.reasons.join(' '),/صافي قيم الكتب في الفاتورة/);
});
test('547: allocated invoice discount reduces real book sales and resulting margin',()=>{
 const x=fixture();x.data.invoices[0].total=4500;
 x.book.entries[0].lines[0].credit=4500;x.book.entries[0].lines[1].debit=4500;x.totals.bookSales=4500;
 const p=run(x);assert.equal(p.verified,true);assert.equal(p.bookProfit,1500);
});
test('547: mixed student fees and books allocate their shared discount proportionally',()=>{
 const x=fixture();const invoice=x.data.invoices[0];
 invoice.items.push({type:'fee',quantity:1,unitPrice:1000});
 invoice.total=5400; // gross 6000, discounted 600, book share 4500
 x.book.entries[0].lines[0].credit=4500;x.book.entries[0].lines[1].debit=5400;x.book.entries[0].lines.push({accountId:'4101-FEES',credit:900,debit:0});
 x.totals.bookSales=4500;
 const p=run(x);assert.equal(p.verified,true);assert.equal(p.bookProfit,1500);
});
test('547: sale FX uses invoice historical rate, independent from purchase cost FX',()=>{
 const x=fixture();let invoice=x.data.invoices[0];
 invoice.currency='USD';invoice.exchangeRate=2;invoice.total=2500;invoice.items[0].unitPrice=500;
 const p=run(x);assert.equal(p.verified,true);assert.equal(p.bookProfit,2000);
});
test('547: foreign purchase uses its frozen purchase rate, never the sale rate',()=>{
 const x=fixture({purchaseCurrency:'USD',rate:2,cost:300}),p=run(x);
 assert.equal(p.verified,true);assert.equal(p.bookProfit,2000);
});
test('547: unrelated income posted to books account cannot masquerade as five-book profit',()=>{
 const x=fixture();x.totals.bookSales=5885.71;
 const p=run(x);assert.equal(p.verified,false);assert.match(p.reasons.join(' '),/إيراد كتب/);
});
test('547: cost entered in general ledger does not match purchase snapshot, mark result unverified',()=>{
 const x=fixture();x.book.entries[1].lines[0].debit=3885.71;
 x.book.entries[1].lines[1].credit=3885.71;x.totals.bookCostOfSales=3885.71;
 const p=run(x);assert.equal(p.verified,false);assert.match(p.reasons.join(' '),/تكلفة فاتورة الكتب/);
});
test('547: missing or untrusted unit cost never becomes a confirmed zero-margin book sale',()=>{
 const x=fixture({known:false});x.totals.unvaluedBookSales=1;
 const p=run(x);assert.equal(p.verified,false);assert.match(p.reasons.join(' '),/تكلفة شراء/);
});
test('547: documented full book invoice reversal and cost reversal neutralize the profit without losing invoice history',()=>{
 const x=fixture();x.book.entries.push(
 {id:'REV-1',sourceType:'invoice-reversal',sourceId:'INV-1',date:'2026-11-23',yearId:'Y26',lines:[
  {accountId:'4102-BOOKS',debit:5000,credit:0},{accountId:'1103-AR',debit:0,credit:5000}]},
 {id:'REV-COST-1',sourceType:'bookCost-reversal',sourceId:'INV-1',date:'2026-11-23',yearId:'Y26',lines:[
  {accountId:'5202-BOOK-COST',debit:0,credit:3000},{accountId:'1104-BOOKS',debit:3000,credit:0}]}
 );
 x.totals.bookSales=0;x.totals.bookCostOfSales=0;
 const p=run(x);assert.equal(p.verified,true);assert.equal(p.bookProfit,0);assert.equal(p.bookCostOfSales,0);
});
test('547: report never includes unrelated year sales in selected year',()=>{
 const x=fixture();x.book.entries.push({id:'OTHER-1',sourceType:'invoice',sourceId:'INV-OTHER',date:'2025-11-22',yearId:'Y25',lines:[{accountId:'4102-BOOKS',credit:20000,debit:0}]});
 const p=run(x);assert.equal(p.verified,true);assert.equal(p.bookProfit,2000);
});
