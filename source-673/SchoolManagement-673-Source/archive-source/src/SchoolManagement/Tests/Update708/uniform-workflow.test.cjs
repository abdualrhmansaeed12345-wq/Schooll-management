'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{fixture,copy}=require('./uniform-fixture.cjs');
for(const mode of ['manufactured','readyPurchase'])test(mode+' policy links and bills without any student-tailor payable or stock deduction',()=>{
 const f=fixture(mode).setup(),{db,I,U}=f;
 assert.equal(f.saved.parent.tailorSupplierId,'');assert.equal(f.saved.parent.tailorCost571,null);
 assert.equal(f.invoice.items[0].uniform571.stockManaged708,true);
 assert.equal('supplierId' in f.invoice.items[0].uniform571,false);
 assert.equal(db.bookPurchases.length,0);assert.equal(U.financialRows571(db).length,0);
 assert.equal(I.balance(db,'supply',f.itemId,'W1'),0);
 assert.throws(()=>U.recognizeCost571(db,f.actor,{invoiceId:f.invoice.id,feePlanId:f.fee.id}),/اختر فاتورة/);
 assert.throws(()=>f.E.invoice(db,f.actor,{id:'DUPLICATE708',studentId:'S1',classId:'C1',date:'2026-11-05',term:'السنة كاملة',items:[{type:'fee',feePlanId:f.fee.id,quantity:1,unitPrice:1500}]}),/مكرر/);
});
test('school uniform fee delivery and return replay exactly, consume stock once and preserve invoice',()=>{
 const f=fixture().setup();f.stock();const {db,I,actor}=f,original=copy(f.invoice),input=f.delivery(),before=copy(db);
 const delivery=I.deliverStudentItem(db,actor,input);f.h.validate(f.h.packet(before,db));
 assert.equal(I.balance(db,'supply',f.itemId,'W1'),4);const saved=JSON.stringify(db);
 assert.equal(I.deliverStudentItem(db,actor,input).id,delivery.id);assert.equal(JSON.stringify(db),saved);
 assert.throws(()=>f.E.cancelInvoice(db,actor,f.invoice.id),/مرتجع/);
 const groups=f.h.B.batches(f.h.D.diff(before,db),db,1).filter(g=>g.some(c=>c.ensureCollection!==true));
 assert.equal(groups.length,1);f.h.validate({before,after:f.h.D.apply(before,groups[0]),actor,changes:groups[0],compactValidation350:true});
 f.check(()=>I.returnStudentItem(db,actor,delivery.id,{reason:'Synthetic return to school stock'}));
 assert.equal(I.balance(db,'supply',f.itemId,'W1'),5);assert.deepEqual(copy(f.invoice),original);
});
test('delivery rejects wrong quantity, year, warehouse, forged movement and missing audit',()=>{
 const f=fixture().setup();f.stock();
 assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),quantity:2}),/كمية/);
 assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),yearId:'OTHER-YEAR'}),/الفاتورة/);
 const before=copy(f.db);f.I.deliverStudentItem(f.db,f.actor,f.delivery());
 for(const damage of [d=>d.inventoryMovements292.at(-1).signedQuantity=-3,d=>d.studentItemDeliveries292.at(-1).invoiceId='FORGED',d=>d.v12.operationLedger.splice(-1,1)]){
  const forged=copy(f.db);damage(forged);assert.throws(()=>f.h.validate(f.h.packet(before,forged)));
 }
});
test('external school tailor gets one batch invoice and partial settlement without a student link',()=>{
 const f=fixture().setup();f.production();f.purchase=f.check(f.cost);
 assert.equal(f.purchase.supplierId,'TAILOR708');assert.equal(f.purchase.total,500);assert.equal(f.purchase.uniformInvoiceId571,undefined);
 const count=f.db.bookPurchases.length,entryCount=f.db.v12.journalEntries.length;
 assert.equal(f.cost().id,f.purchase.id);assert.equal(f.db.bookPurchases.length,count);assert.equal(f.db.v12.journalEntries.length,entryCount);
 f.check(()=>f.F.post(f.db,f.actor,{id:'RECEIPT708',number:'R-708',type:'receipt',date:'2026-11-05',method:'cash',accountId:'CASH1',invoiceId:f.invoice.id,studentId:'S1',amount:1500,currency:'YER',exchangeRate:1}));
 f.check(f.payment);const row=f.U.productionFinance708(f.db)[0];assert.equal(row.paid,200);assert.equal(row.remaining,300);
 f.check(()=>f.I.receipt697(f.db,f.actor,{sourceType:'uniformBatch697',sourceId:'BATCH-708',itemId:f.itemId,warehouseId:'W1',quantity:10,receipt697:{labor:500}}));
 assert.equal(f.I.balance(f.db,'supply',f.itemId,'W1'),10);assert.equal(f.db.bookPurchases.length,1);
 const before=copy(f.db),forged={...f.purchase,uniformProduction708:{...f.purchase.uniformProduction708,labor:501}};
 assert.throws(()=>f.U.validateProductionPurchase708(f.db,forged),/اتفاق/);
 assert.deepEqual(copy(f.db),before);
});
test('uniform delivery cannot forge receipt branch to escape authoritative student and invoice scope',()=>{
 const f=fixture().setup();f.stock();const {db,I,actor}=f;
 db.schoolWarehouses[0].branchId='B1';db.students.find(r=>r.id==='S1').branchId='B2';f.invoice.branchId='B2';
 const allowed={...actor};Object.assign(actor,{role:'scopeaudit708',branchId:'',isFullAdmin:false,roleTemplatePermissions:{inventory:{view:true,viewCost:true,edit:true,add:true}},roleTemplateScope:{branchMode:'selected',branchIds:['B1'],dataTypes:['academic','financial'],academicYearMode:'all',financialYearMode:'all',dataScope:'school'}});
 const before=copy(db),input={...f.delivery(),branchId:'B1'};assert.throws(()=>I.deliverStudentItem(db,actor,input),/نطاق/);assert.deepEqual(copy(db),before);
 // Produce the otherwise-valid operation as the manager, then impersonate a
 // restricted origin in its receipt/audits: replay must bind actual sources.
 I.deliverStudentItem(db,allowed,input);const delivery=db.studentItemDeliveries292.at(-1);delivery.deliveredBy=actor.id;
 assert.throws(()=>f.h.validate(f.h.packet(before,db)),/نطاق/);
});
