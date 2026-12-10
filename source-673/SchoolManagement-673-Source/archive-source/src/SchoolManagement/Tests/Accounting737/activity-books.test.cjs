'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {books737,copy}=require('./activity-fixtures.cjs');

test('737 book purchase, invoice, delivery, collection and supplier payment post one cost and replay atomically',()=>{
 const f=books737();f.purchase();assert.equal(f.net('1104-BOOKS'),400);assert.equal(f.net('2101-AP'),-400);
 const invoice=f.bill();assert.equal(f.sources('bookCost').length,1);assert.equal(f.net('1104-BOOKS'),300);assert.equal(f.net('5102-GENERAL'),100);assert.equal(f.net('4102-BOOKS'),-500);assert.equal(f.net('1103-AR'),500);
 f.step(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery(invoice.id)));assert.equal(f.sources('bookCost').length,1);assert.equal(f.net('5102-GENERAL'),100,'physical delivery never posts the same invoice cost twice');
 f.step(()=>f.F.post(f.db,f.actor,{id:'RECEIPT737',number:'RECEIPT737',type:'receipt',invoiceId:invoice.id,accountId:'CASH1',date:'2026-11-05',amount:500,currency:'YER',exchangeRate:1}));
 f.step(()=>f.F.post(f.db,f.actor,{id:'SUPPLIER737',number:'SUPPLIER737',type:'payment',purchaseId:'PUR737',accountId:'CASH1',date:'2026-11-05',amount:200,currency:'YER',exchangeRate:1}));
 assert.equal(f.net('1103-AR'),0);assert.equal(f.net('2101-AP'),-200);assert.equal(f.net('1101-CASH'),300);assert.equal(f.net('4102-BOOKS'),-500);assert.equal(f.net('5102-GENERAL'),100);
 const before=copy(f.db);f.E.invoice(f.db,f.actor,f.request());f.F.postInvoiceJournal(f.db,f.actor,invoice);f.I.deliverStudentItem(f.db,f.actor,f.delivery(invoice.id));assert.deepEqual(copy(f.db),before);f.checkBalanced();
});

test('737 physical book return preserves invoice cost until the invoice is returned, then reverses its frozen original',()=>{
 const f=books737();f.purchase();const invoice=f.bill();f.step(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery(invoice.id)));
 f.step(()=>f.I.returnStudentItem(f.db,f.actor,'DEL737',{reason:'Synthetic physical book return'}));assert.equal(f.net('5102-GENERAL'),100);
 // A subsequent genuine purchase changes today's catalog cost, not this invoice.
 f.purchase({id:'LATER737',date:'2026-11-06',lines:[{itemType:'book',bookId:'B1',quantity:2,unitCost:300}],paymentPlan:{cash:0,bank:0,credit:600}});
 f.step(()=>f.E.returnStudentInvoice(f.db,f.actor,invoice.id,'Synthetic financial book return'));
 assert.equal(f.sources('bookCost-reversal').length,1);assert.equal(f.sources('bookCost-reversal')[0].total,100);assert.equal(f.net('5102-GENERAL'),0);assert.equal(f.net('4102-BOOKS'),0);assert.equal(f.net('1104-BOOKS'),1000);assert.equal(f.net('1103-AR'),0);
 const before=copy(f.db);assert.equal(f.E.cancelInvoice(f.db,f.actor,invoice.id),false);f.F.reverseBookCost737(f.db,f.actor,invoice);assert.deepEqual(copy(f.db),before);f.checkBalanced();
});

test('737 mixed known and unknown book costs post only the known subtotal and keep the incompleteness witness',()=>{
 const f=books737();f.purchase();f.db.schoolBooks.push({id:'B2',name:'Unknown cost book',classId:'C1',subjectId:'SUB1',price:500,active:true});
 const invoice=f.bill({items:[...f.request().items,{type:'book',bookId:'B2',warehouseId:'W1',quantity:1,unitPrice:500}]});
 assert.equal(invoice.items[1].bookCost737.known,false);assert.match(invoice.items[1].bookCost737.reason,/تكلفة/);assert.equal(f.sources('bookCost')[0].total,100);assert.equal(f.sources('bookCost')[0].bookCostIncomplete737,1);assert.equal(f.net('4102-BOOKS'),-1000);f.checkBalanced();
});

test('737 new cost snapshot uses its warehouse and invoice date without altering the legacy cost fields',()=>{
 const f=books737();f.purchase();f.db.schoolWarehouses.push({id:'OTHER737',name:'Other warehouse',active:true});
 f.purchase({id:'OTHER-P737',warehouseId:'OTHER737',date:'2026-11-06',lines:[{itemType:'book',bookId:'B1',quantity:2,unitCost:900}],paymentPlan:{cash:0,bank:0,credit:1800}});
 const invoice=f.bill({date:'2026-11-06'});assert.equal(invoice.items[0].unitCost,900,'legacy fields retain the old snapshot contract');assert.equal(invoice.items[0].bookCost737.purchaseId,'PUR737');assert.equal(invoice.items[0].bookCost737.unitCost,100);assert.equal(f.sources('bookCost')[0].total,100);
 assert.equal(f.E.bookCostSnapshot737(f.db,'B1','W1','2026-11-04').known,false,'later lastPurchasePrice is not evidence for earlier inventory');
});

test('737 foreign purchase uses only its saved rate and an unknown rate produces no zero-cost profit posting',()=>{
 for(const rate of [250,undefined]){
  const f=books737();f.db.bookPurchases.push({id:'FOREIGN737',warehouseId:'W1',supplierId:'SUP1',yearId:f.db.settings.academicYearId,date:'2026-11-04',status:'posted',currency:'USD',...(rate?{exchangeRate:rate}:{}),total:8,paid:0,lines:[{itemType:'book',bookId:'B1',quantity:4,unitCost:2}]});
  const invoice=f.bill(),snap=invoice.items[0].bookCost737;assert.equal(snap.sourceCurrency,'USD');assert.equal(snap.known,!!rate);assert.equal(snap.exchangeRate,rate||null);
  if(rate){assert.equal(snap.unitCost,500);assert.equal(f.sources('bookCost')[0].total,500);}else{assert.match(snap.reason,/صرف/);assert.equal(f.sources('bookCost').length,0);}
 }
});

test('737 native replay rejects forged snapshots, cost dimensions, headers and an omitted cost journal',()=>{
 const f=books737();f.purchase();const before=copy(f.db);f.E.invoice(f.db,f.actor,f.request());const after=copy(f.db),entry=after.v12.journalEntries.find(j=>j.sourceType==='bookCost');
 const cases=[
  d=>{d.invoices[0].items[0].bookCost737.unitCost=1;},
  d=>{d.invoices[0].items[0].bookCost737.known=false;},
  d=>{d.v12.journalEntries.find(j=>j.id===entry.id).bookCostIncomplete737=1;},
  ...['bookId','warehouseId','invoiceId','activity737'].map(key=>d=>{d.v12.journalLines.find(l=>l.journalId===entry.id)[key]='FORGED737';}),
  d=>{d.v12.journalEntries=d.v12.journalEntries.filter(j=>j.id!==entry.id);d.v12.journalLines=d.v12.journalLines.filter(l=>l.journalId!==entry.id);},
  d=>{d.v12.journalLines.find(l=>l.journalId===entry.id&&l.debit).debit=1;d.v12.journalLines.find(l=>l.journalId===entry.id&&l.credit).credit=1;}
 ];
 for(const change of cases){const forged=copy(after);change(forged);assert.throws(()=>f.h.validate(f.h.packet(before,forged)));}
});

test('737 marked invoice rolls back its document and journals when the actual cost account is unusable',()=>{
 const f=books737();f.purchase();f.db.v12.accounts.find(a=>a.id==='5102-GENERAL').posting=false;const before=copy(f.db);assert.throws(()=>f.E.invoice(f.db,f.actor,f.request()),/تكلفة|الحساب/);assert.deepEqual(copy(f.db),before);
});

test('legacy book requests and cancellation replay unchanged without posting or backfilling cost',()=>{
 const f=books737();f.purchase();const request=f.request();delete request.accountingVersion737;
 const invoice=f.step(()=>{const result=f.E.invoice(f.db,f.actor,request);f.F.postInvoiceJournal(f.db,f.actor,result);return result;});assert.equal(invoice.accountingVersion737,undefined);assert.equal(invoice.items[0].bookCost737,undefined);assert.equal(f.sources('bookCost').length,0);
 f.step(()=>f.E.returnStudentInvoice(f.db,f.actor,invoice.id,'Synthetic legacy return'));assert.equal(f.sources('bookCost-reversal').length,0);assert.equal(f.net('1104-BOOKS'),400);
});

test('737 inventory book sale freezes cost, holds stock and replays exact revenue plus cost journals',()=>{
 const f=books737();f.purchase();const input={id:'STOCK737',accountingVersion737:737,date:'2026-11-05',studentId:'S1',classId:'C1',itemType:'book',itemId:'B1',warehouseId:'W1',quantity:1,unitPrice:500};
 const before=copy(f.db),invoice=f.step(()=>f.I.createItemInvoice(f.db,f.actor,input));assert.equal(invoice.items[0].costKnown,true);assert.equal(invoice.items[0].bookCost737.unitCost,100);assert.equal(f.sources('bookCost').length,1);assert.equal(f.db.inventoryReservations292.at(-1).sourceId,invoice.id);
 const steady=copy(f.db);f.I.createItemInvoice(f.db,f.actor,input);assert.deepEqual(copy(f.db),steady);
 const forged=copy(f.db);forged.invoices[0].items[0].bookCost737.unitCost=1;assert.throws(()=>f.h.validate(f.h.packet(before,forged)));f.checkBalanced();
});

test('737 converted book unit cost retains precision until the invoice quantity is rounded',()=>{
 const f=books737();f.db.bookPurchases.push({id:'SMALL-FX737',warehouseId:'W1',supplierId:'SUP1',yearId:f.db.settings.academicYearId,date:'2026-11-04',status:'posted',currency:'USD',exchangeRate:0.5,total:0.04,paid:0,lines:[{itemType:'book',bookId:'B1',quantity:4,unitCost:0.01}]});
 const invoice=f.bill({items:[{...f.request().items[0],quantity:3}]});assert.equal(invoice.items[0].bookCost737.unitCost,0.005);assert.equal(f.sources('bookCost')[0].total,0.02);f.checkBalanced();
});

test('737 null, blank and Boolean source costs or FX are unknown instead of manufactured zero cost',()=>{
 const f=books737();
 for(const invalid of [null,'',true,false,[],{}]){
  f.db.bookPurchases=[{id:'BAD737',warehouseId:'W1',date:'2026-11-04',status:'posted',currency:'YER',lines:[{bookId:'B1',quantity:1,unitCost:invalid}]}];assert.equal(f.E.bookCostSnapshot737(f.db,'B1','W1','2026-11-05').known,false,JSON.stringify(invalid));
  f.db.bookPurchases[0].currency='USD';f.db.bookPurchases[0].lines[0].unitCost=2;f.db.bookPurchases[0].exchangeRate=invalid;assert.equal(f.E.bookCostSnapshot737(f.db,'B1','W1','2026-11-05').known,false,'FX '+JSON.stringify(invalid));
 }
 f.db.bookPurchases=[];for(const invalid of [null,'',true,false]){f.db.schoolBooks[0].unitCost=invalid;assert.equal(f.E.bookCostSnapshot737(f.db,'B1','W1','2026-11-05').known,false);}
 f.db.schoolBooks[0].unitCost=0;assert.equal(f.E.bookCostSnapshot737(f.db,'B1','W1','2026-11-05').known,true,'an explicit numeric zero is a real known cost');
});

for(const decision of ['approved','rejected'])test('737 pending book invoice '+decision+' has exactly the authorized journal effects and native replay',()=>{
 const f=books737();f.purchase();const M=f.ctx.SchoolFinancialManagement292Core;M.init(f.db);Object.assign(f.db.settings.financeManagement292,{requireApproval:true,separationOfDuties:false});
 const pair=f.step(()=>{const invoice=f.E.invoice(f.db,f.actor,f.request());return {invoice,approval:M.requestApproval(f.db,f.actor,{kind:'invoice',recordId:invoice.id,reason:'Synthetic manager review737'})};});assert.equal(f.sources('invoice').length,0);assert.equal(f.sources('bookCost').length,0);
 f.step(()=>M.decideApproval(f.db,f.actor,pair.approval.id,decision,'Synthetic decision737'));assert.equal(f.sources('invoice').length,decision==='approved'?1:0);assert.equal(f.sources('bookCost').length,decision==='approved'?1:0);
 const before=copy(f.db);M.decideApproval(f.db,f.actor,pair.approval.id,decision,'Synthetic decision737');assert.deepEqual(copy(f.db),before);f.checkBalanced();
});

test('737 forged pending status cannot suppress mandatory invoice and book-cost posting',()=>{
 const f=books737();f.purchase();const before=copy(f.db);f.E.invoice(f.db,f.actor,f.request());const forged=copy(f.db);forged.invoices[0].approvalStatus='pending';const ids=new Set(forged.v12.journalEntries.filter(j=>['invoice','bookCost'].includes(j.sourceType)).map(j=>j.id));forged.v12.journalEntries=forged.v12.journalEntries.filter(j=>!ids.has(j.id));forged.v12.journalLines=forged.v12.journalLines.filter(l=>!ids.has(l.journalId));
 assert.throws(()=>f.h.validate(f.h.packet(before,forged)),/اعتماد|موثق|مصدر/);
});

test('737 canceled pending invoice cannot be approved into new revenue or cost after its audited return',()=>{
 const f=books737();f.purchase();const M=f.ctx.SchoolFinancialManagement292Core;M.init(f.db);Object.assign(f.db.settings.financeManagement292,{requireApproval:true,separationOfDuties:false});
 const pair=f.step(()=>{const invoice=f.E.invoice(f.db,f.actor,f.request());return {invoice,approval:M.requestApproval(f.db,f.actor,{kind:'invoice',recordId:invoice.id,reason:'Synthetic cancellation review737'})};});
 f.step(()=>f.E.returnStudentInvoice(f.db,f.actor,pair.invoice.id,'Synthetic cancellation before approval737'));const before=copy(f.db);assert.throws(()=>M.decideApproval(f.db,f.actor,pair.approval.id,'approved'),/ملغ|مردود|غير متاح|رفض/);assert.deepEqual(copy(f.db),before);assert.equal(f.sources('invoice').length,0);assert.equal(f.sources('bookCost').length,0);
});
