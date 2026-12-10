'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {scenario}=require('../Update708/accounting-fixture.cjs');
const {fixture,copy}=require('../Update708/uniform-fixture.cjs');
const {finance}=require('../Transport709/finance-fixture.cjs');
const {books737}=require('./activity-fixtures.cjs');
function summary(f,filter={}){return f.ctx.SchoolAccountingV56Core.managerSummary737(f.db,{yearId:f.db.settings.academicYearId,...filter},f.actor);}
function activity(f,key,filter={}){return summary(f,filter).activities.find(row=>row.key===key);}

for(const mode of ['readyPurchase','manufactured'])test('actual '+mode+' uniform journals capitalize stock and expose one delivered cost without expensing supplier payment twice',()=>{
 const f=scenario(mode);f.step(f.rawPurchase);f.step(f.rawReceipt);
 if(mode==='manufactured'){f.step(f.issue);f.purchase=f.step(f.cost);f.step(f.finish);}
 assert.equal(activity(f,'uniform').expenses,0,'purchase expense is offset by actual stock capitalization');assert.equal(f.net('1104-BOOKS'),1500);
 f.step(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery()));let r=activity(f,'uniform');assert.deepEqual([r.revenue,r.expenses,r.margin,r.complete],[1500,150,1350,true]);
 f.step(()=>f.F.post(f.db,f.actor,{id:'COLLECT737-'+mode,number:'COLLECT737-'+mode,type:'receipt',invoiceId:f.invoice.id,accountId:'CASH1',date:'2026-11-05',amount:500,currency:'YER',exchangeRate:1}));
 f.step(()=>f.F.post(f.db,f.actor,{id:'TAILOR737-'+mode,number:'TAILOR737-'+mode,type:'payment',purchaseId:mode==='manufactured'?f.purchase.id:'RAW-P708',accountId:'CASH1',date:'2026-11-05',amount:200,currency:'YER',exchangeRate:1}));
 r=activity(f,'uniform');assert.deepEqual([r.revenue,r.expenses,r.margin],[1500,150,1350]);assert.equal(f.net('1104-BOOKS'),1350);assert.equal(summary(f).totals.balanceDifference,0);
 const before=copy(f.db);summary(f);assert.deepEqual(copy(f.db),before,'management reads never create journal entries');
 f.step(()=>f.I.returnStudentItem(f.db,f.actor,f.delivery().id,{reason:'Synthetic physical uniform return737'}));r=activity(f,'uniform');assert.equal(r.expenses,0);assert.equal(f.net('1104-BOOKS'),1500);assert.equal(r.complete,false,'outstanding billed uniform needs a new delivered cost or a financial return');
});

test('direct tailor invoice posts supplier cost once and paying the tailor settles a liability rather than another expense',()=>{
 const f=fixture('manufactured','SYNTHETIC-DIRECT737');f.policy=()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1500,components:['قميص','بنطال'],tailorSupplierId:'SUP1',tailorCost571:1000,directTailor584:true});f.setup();
 let r=activity(f,'uniform');assert.deepEqual([r.revenue,r.expenses,r.margin,r.complete],[1500,1000,500,true]);const purchase=f.db.bookPurchases.find(p=>p.uniformInvoiceId571===f.invoice.id);assert(purchase);
 f.check(()=>f.F.post(f.db,f.actor,{id:'DIRECT-PAY737',number:'DIRECT-PAY737',type:'payment',purchaseId:purchase.id,accountId:'CASH1',date:'2026-11-05',amount:300,currency:'YER',exchangeRate:1}));
 r=activity(f,'uniform');assert.deepEqual([r.revenue,r.expenses,r.margin],[1500,1000,500]);assert.equal(purchase.paid,300);assert.equal(summary(f).totals.supplierPayableNet,700);
});

for(const mode of ['owned','monthly','perRider'])test('actual '+mode+' transport journals reconcile service revenue, driver obligation, its settlement and fuel',()=>{
 const f=finance(mode),filter={yearId:'Y1',from:'2026-10-01',to:'2026-10-31'},r=activity(f,'transport',filter),operational=f.report();
 const expected=mode==='owned'?{cost:300,margin:2700,payable:0}:{cost:2300,margin:700,payable:1500};
 assert.deepEqual([r.revenue,r.expenses,r.margin,r.complete],[3000,expected.cost,expected.margin,true]);assert.equal(r.margin,operational.profit);assert.equal(summary(f,filter).totals.payable,expected.payable);
 assert.equal(summary(f,filter).activities.find(a=>a.key==='unallocated').expenses,0,'both real sides of driver payment clearing belong to transport');
 assert.equal(summary(f,filter).totals.balanceDifference,0);
 const before=copy(f.db);for(const command of f.commands)f.ctx.SchoolRecurringExpenses534.apply(f.db,f.actor,command);summary(f,filter);assert.deepEqual(copy(f.db),before);
});

test('manager book activity reads actual cost while unknown partial cost remains explicitly incomplete',()=>{
 const f=books737();f.purchase();f.db.schoolBooks.push({id:'B2',name:'Unvalued book737',classId:'C1',subjectId:'SUB1',price:500,active:true});
 f.bill({items:[...f.request().items,{type:'book',bookId:'B2',warehouseId:'W1',quantity:1,unitPrice:500}]});
 const before=copy(f.db),r=summary(f),books=r.activities.find(a=>a.key==='books');assert.equal(books.expenses,100);assert.equal(books.complete,false);assert(r.issues.some(i=>i.code==='UNKNOWN_BOOK_COST'&&i.activity==='books'));assert.deepEqual(copy(f.db),before);
});

for(const decision of ['approved','rejected'])test('737 pending direct-tailor invoice '+decision+' creates only authorized revenue and supplier cost and replays',()=>{
 const f=fixture('manufactured','SYNTHETIC-TAILOR-APPROVAL737-'+decision),M=f.ctx.SchoolFinancialManagement292Core;M.init(f.db);Object.assign(f.db.settings.financeManagement292,{requireApproval:true,separationOfDuties:false});
 f.policy=()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1500,components:['قميص','بنطال'],tailorSupplierId:'SUP1',tailorCost571:1000,directTailor584:true});
 f.bill=()=>{const invoice=f.E.invoice(f.db,f.actor,{id:'DIRECT-APR737',accountingVersion737:737,date:'2026-11-05',studentId:'S1',classId:'C1',term:'السنة كاملة',items:[{type:'fee',feePlanId:f.fee.id,quantity:1,unitPrice:1500}]});f.approval=M.requestApproval(f.db,f.actor,{kind:'invoice',recordId:invoice.id,reason:'Synthetic direct-tailor review737'});return invoice;};
 f.setup();const purchase=()=>f.db.bookPurchases.filter(p=>p.uniformInvoiceId571===f.invoice.id),issue=()=>f.db.v12.journalEntries.filter(j=>j.sourceType==='invoice'&&j.sourceId===f.invoice.id);assert.equal(purchase().length,0);assert.equal(issue().length,0);
 const pending=copy(f.db);f.check(()=>M.decideApproval(f.db,f.actor,f.approval.id,decision,'Synthetic manager decision737'));
 assert.equal(purchase().length,decision==='approved'?1:0);assert.equal(issue().length,decision==='approved'?1:0);
 if(decision==='approved'){
  assert.equal(purchase()[0].total,1000);const r=activity(f,'uniform');assert.deepEqual([r.revenue,r.expenses,r.margin],[1500,1000,500]);
  const forged=copy(f.db);forged.invoices.find(i=>i.id===f.invoice.id).items[0].uniform571.unitCost=1;assert.throws(()=>f.h.validate(f.h.packet(pending,forged)));
  const steady=copy(f.db);assert.throws(()=>f.E.updateInvoice(f.db,f.actor,f.invoice.id,{...f.invoice.request,items:[{...f.invoice.request.items[0],unitPrice:1}]}));assert.deepEqual(copy(f.db),steady);
 }
 const steady=copy(f.db);M.decideApproval(f.db,f.actor,f.approval.id,decision,'Synthetic manager decision737');assert.deepEqual(copy(f.db),steady);
});
