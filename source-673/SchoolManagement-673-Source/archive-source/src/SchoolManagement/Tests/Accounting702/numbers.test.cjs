'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Q=require('../Update534/fixture.cjs'),E=require('../../Resources/Raw/erp-core.js'),F=require('../../Resources/Raw/finance-core.js'),P=require('../../Resources/Raw/fee-policy250-core.js'),L=require('../../Resources/Raw/ledger250-core.js');
const day='2026-11-21';
test('electricity 30000 recognized once and 10000 paid',()=>{
 const d=Q.fixture(),before=structuredClone(d);
 Q.define(d,{name:'كهرباء',amount:30000});Q.schedule(d,'2026-11-30');Q.recognize(d);Q.pay(d,[['2026-11',10000]]);
 assert.deepEqual(['5102-GENERAL','2104-ACCRUED534'].map(id=>Q.balance(d,id)-Q.balance(before,id)),[30000,-20000]);
});
test('mixed invoice sibling tuition discount and partial collection',()=>{
 const d=Q.fixture(),u=d.users[0];d.students[0].guardianId=d.students[1].guardianId='G702';d.feePlans[0].amount=100000;
 P.save(d,u,{classId:'C1',firstPercent:50,secondPercent:50,firstCount:1,secondCount:1,firstStart:'2026-09-01',secondStart:'2027-01-01',notificationDays:0,minimumPayment:0,siblingDiscount:10,siblingThreshold:2,fullPaymentDiscount:0});
 const input=P.prepareInvoice(d,{id:'MIX702',studentId:'S2',classId:'C1',date:day,term:'الفصل الأول',items:[{type:'fee',feePlanId:'FP1',unitPrice:100000,quantity:1},{type:'book',bookId:'B1',warehouseId:'W1',unitPrice:15000,quantity:1}]});
 assert.equal(input.discount,10000);const inv=E.invoice(d,u,input);F.postInvoiceJournal(d,u,inv);
 F.post(d,u,{id:'RC702',number:'RC702',type:'receipt',date:day,accountId:'CASH1',invoiceId:inv.id,amount:60000});
 const revenue=F.invoiceRevenueLines(inv,inv.total);
 assert.deepEqual(revenue.map(line=>[line.accountId,line.credit]),[['4101-FEES',90000],['4102-BOOKS',15000]]);
 assert.deepEqual([inv.total,inv.paid,inv.total-inv.paid],[105000,60000,45000]);
});
test('supplier purchase, ten sold and five gifts reconcile by inventory and journal',()=>{
 const d=Q.fixture(),u=d.users[0];d.schoolBooks.push({...d.schoolBooks[0],id:'B702',name:'كتاب تجريبي',price:3000});d.financialAccounts[0].openingBalance=100000;
 const purchase=E.purchase(d,u,{id:'BUY702',supplierId:'SUP1',warehouseId:'W1',date:day,currency:'YER',lines:[{bookId:'B702',quantity:100,unitCost:2000,salePrice:3000}]});
 const inv=E.invoice(d,u,{id:'BOOK702',studentId:'S1',classId:'C1',date:day,term:'الفصل الأول',items:[{type:'book',bookId:'B702',warehouseId:'W1',quantity:10,unitPrice:3000}]});F.postInvoiceJournal(d,u,inv);
 for(let i=0;i<5;i++){const id='FREE702-'+i;d.students.push({...d.students[0],id});d.enrollments.push({...d.enrollments[0],id:'EN-'+i,studentId:id,classId:'C1'});E.distribute(d,u,{id:'DEL-'+i,classId:'C1',studentId:id,bookId:'B702',warehouseId:'W1',date:day,received:true,freeDelivery:true,freeReason:'نسخة مجانية معتمدة'});}
 F.post(d,u,{id:'SUP702',number:'SUP702',type:'payment',purchaseId:purchase.id,amount:50000,accountId:'CASH1',date:day});
 const entries=L.book(d).entries,delta=(entry,account)=>entry.lines.filter(l=>l.accountId===account).reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0);
 const cost=-delta(entries.find(e=>e.sourceType==='bookCost'&&e.sourceId===inv.id),'1104-BOOKS');
 const gifts=-entries.filter(e=>e.sourceType==='bookGift392').reduce((n,e)=>n+delta(e,'1104-BOOKS'),0);
 assert.deepEqual([E.stock(d,'B702','W1'),purchase.total-cost-gifts,inv.total,cost,inv.total-cost,gifts,purchase.total-purchase.paid],[85,170000,30000,20000,10000,10000,150000]);
});
