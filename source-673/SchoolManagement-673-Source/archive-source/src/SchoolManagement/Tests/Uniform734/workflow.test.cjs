'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {ready,fixture,copy}=require('./fixtures.cjs');
test('new grade policy descriptions do not create pretend component stock and snapshot exact descriptions',()=>{
 const f=ready(),parent=f.db.schoolSupplies.find(r=>r.id===f.itemId);
 assert.deepEqual(copy(parent.uniformComponents734),['قميص','بنطال']);
 assert.equal(f.db.schoolSupplies.filter(r=>r.parentItemId===f.itemId).length,0);
 assert.deepEqual(copy(f.invoice.items[0].uniform571.components),['قميص','بنطال']);
 assert.equal(f.I.balance(f.db,'supply',f.itemId,'W1'),0);
});
test('editing an existing policy preserves all historical component definitions and prior audit rows',()=>{
 const f=fixture('readyPurchase','SCH-LEGACY734').setup(),children=copy(f.db.schoolSupplies.filter(r=>r.parentItemId===f.itemId)),audits=copy(f.db.v12.operationLedger),old=copy(f.saved.parent);
 f.check(()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1700,components:['قميص أزرق','بنطال'],uniformSupplyMode671:'readyPurchase',descriptionOnly734:true}));
 assert.deepEqual(copy(f.db.schoolSupplies.filter(r=>r.parentItemId===f.itemId)),children);
 assert.deepEqual(copy(f.db.v12.operationLedger.slice(0,audits.length)),audits);
 const audit=f.db.v12.operationLedger.at(-1);assert.equal(audit.before.salePrice,old.salePrice);assert.equal(audit.after.salePrice,1700);
});
test('ready kit SKU purchase, stock receipt, fee delivery and return conserve quantities, cost and margin',()=>{
 const f=ready(),sku=f.sku('KIT-M734','M'),invoice=copy(f.invoice),audits=copy(f.db.v12.operationLedger);
 f.receive(sku,'PUR-M734');assert.equal(f.I.balance(f.db,'supply',f.itemId,'W1'),0);
 assert.equal(f.I.balance(f.db,'supply',sku.id,'W1'),2);
 const receipt=f.deliver(sku,'DEL-M734');assert.equal(receipt.itemId,sku.id);assert.equal(receipt.uniformPolicyId734,f.itemId);assert.equal(receipt.uniformAccounting708.totalCost,150);
 assert.equal(f.I.balance(f.db,'supply',sku.id,'W1'),1);
 const report=f.U.stockFinance708(f.db,f.actor,{yearId:f.db.settings.academicYearId});
 assert.equal(report.rows.length,1);assert.equal(report.totals.billed,1500);assert.equal(report.totals.deliveredRevenue,1500);assert.equal(report.totals.postedCost,150);assert.equal(report.totals.margin,1350);
 assert.deepEqual(copy(f.invoice),invoice);assert.deepEqual(copy(f.db.v12.operationLedger.slice(0,audits.length)),audits);
 f.step(()=>f.I.returnStudentItem(f.db,f.actor,receipt.id,{reason:'إعادة الطقم لتغيير المقاس'}));
 assert.equal(f.I.balance(f.db,'supply',sku.id,'W1'),2);assert.equal(f.U.stockFinance708(f.db,f.actor).totals.postedCost,0);
});
test('parent kit and alternative sizes share one fee entitlement; returning releases it once',()=>{
 const f=ready(),small=f.sku('KIT-S734','S'),large=f.sku('KIT-L734','L');f.receive(small,'PUR-S734');f.receive(large,'PUR-L734');
 f.deliver(small,'DEL-S734');const before=copy(f.db);
 assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id:'DEL-L734',itemId:large.id}),/تتجاوز/);
 assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id:'DEL-P734'}),/تتجاوز/);assert.deepEqual(copy(f.db),before);
 f.step(()=>f.I.returnStudentItem(f.db,f.actor,'DEL-S734',{reason:'تغيير مقاس الطقم'}));f.deliver(large,'DEL-L734');
 assert.equal(f.U.stockFinance708(f.db,f.actor).totals.deliveredQuantity,1);
});
test('fabric, a component, unknown policies and policy cycles cannot be mapped as a complete kit',()=>{
 const f=ready();
 for(const fields of [{type:'supply',unit:'متر'},{type:'uniform',unit:'متر'},{parentItemId:f.itemId},{uniformPolicyId734:'UNKNOWN734'},{uniformPolicyId734:'BAD734'}]){
  const before=copy(f.db);
  assert.throws(()=>f.I.itemSave(f.db,f.actor,{id:'BAD734',name:'قطعة غير كاملة',type:'uniform',uniformSupplyMode671:'readyPurchase',uniformPolicyId734:f.itemId,...fields}),/مخزنيًا مستقلاً|طقمًا جاهزًا/);
  assert.deepEqual(copy(f.db),before);
 }
 const unlinked=f.step(()=>f.I.itemSave(f.db,f.actor,{id:'SHIRT734',name:'قميص مستقل',type:'uniform',uniformSupplyMode671:'readyPurchase',salePrice:300}));
 assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id:'DEL-SHIRT734',itemId:unlinked.id}),/الفاتورة المحددة/);
});
test('mapped kit cannot create another standalone student invoice or switch policy after a delivery',()=>{
 const f=ready(),sku=f.sku('KIT-LOCK734','M');f.receive(sku,'PUR-LOCK734');f.deliver(sku,'DEL-LOCK734');const before=copy(f.db);
 assert.throws(()=>f.E.invoice(f.db,f.actor,{id:'INV-EXTRA734',studentId:'S2',classId:'C1',date:'2026-11-05',term:'السنة كاملة',items:[{type:'inventory',catalogUniform710:true,itemId:sku.id,warehouseId:'W1',quantity:1,unitPrice:1500}]}),/قطعة زي مستقلة/);
 assert.throws(()=>f.I.itemSave(f.db,f.actor,{...sku,uniformPolicyId734:''}),/بفاتورة طالب أو سند/);
 assert.deepEqual(copy(f.db),before);
});
test('server replays and rejects a forged linked policy or prior audit image',()=>{
 const f=ready(),before=copy(f.db);f.I.itemSave(f.db,f.actor,{id:'FORGE734',name:'طقم كامل',type:'uniform',uniformSupplyMode671:'readyPurchase',uniformPolicyId734:f.itemId});
 const forged=copy(f.db);forged.schoolSupplies.at(-1).uniformPolicyId734='OTHER-SCHOOL';forged.v12.operationLedger.at(-1).after.uniformPolicyId734='OTHER-SCHOOL';assert.throws(()=>f.h.validate(f.h.packet(before,forged)));
 const sku=f.db.schoolSupplies.at(-1),old=copy(f.db);f.I.itemSave(f.db,f.actor,{...sku,name:'طقم كامل معدل'});f.db.v12.operationLedger.at(-1).before.name='not the previous value';assert.throws(()=>f.h.validate(f.h.packet(old,f.db)),/تدقيق المخزون/);
});
test('compact authoritative history witnesses prevent changing a mapping without loading invoice bodies',()=>{
 const f=ready(),sku=f.sku('KIT-HISTORY734','M'),before=copy(f.db);
 before._nativeUniformMappingHistory734=[sku.id];before.invoices=[];before.studentItemDeliveries292=[];
 const altered=copy(f.db);altered.invoices=[];altered.studentItemDeliveries292=[];
 f.I.itemSave(altered,f.actor,{...sku,uniformPolicyId734:''});
 const packet=f.h.packet(before,altered);packet.after._nativeUniformMappingHistory734=[sku.id];packet.changes=packet.changes.filter(c=>c.path[0]!=='_nativeUniformMappingHistory734');
 assert.throws(()=>f.h.validate(packet),/بفاتورة طالب أو سند/);
 assert.throws(()=>f.I.createItemInvoice(f.db,f.actor,{id:'ALT734',studentId:'S2',itemType:'supply',itemId:sku.id,warehouseId:'W1',quantity:1,unitPrice:1500}),/رسوم صف/);
});
test('legacy delivery without posted cost stays visible and reports unknown profit instead of zero delivery',()=>{
 const f=fixture('readyPurchase','SCH-LEGACY-COST734').setup();f.stock();f.check(()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery()));
 const before=copy(f.db),report=f.U.stockFinance708(f.db,f.actor);
 assert.equal(report.totals.deliveredQuantity,1);assert.equal(report.totals.deliveredRevenue,1500);assert.equal(report.missingCostQuantity,1);assert.equal(report.totals.margin,null);assert.equal(report.rows[0].postedCost,null);assert.equal(report.rows[0].margin,null);assert.deepEqual(copy(f.db),before);
});
