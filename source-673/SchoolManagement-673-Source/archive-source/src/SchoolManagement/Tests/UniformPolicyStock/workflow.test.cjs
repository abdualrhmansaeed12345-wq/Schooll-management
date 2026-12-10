'use strict';
// Public workflows with synthetic records only. The immutable legacy fixture
// was produced by the original 735 implementation and its native replay.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ready,fixture,copy}=require('../Uniform734/fixtures.cjs');
const {scenario}=require('../Update708/accounting-fixture.cjs');
const localRules=require('../../Resources/Raw/local-business-rules512.js');
const legacy=require('./legacy-ready-policy735.fixture.json');

function validateBoth(f,before,after){
 const packet=f.h.packet(before,after);
 f.h.validate(packet);
 localRules.check(copy(packet));
 const groups=f.h.B.batches(packet.changes,after,1).filter(g=>g.some(c=>!c.ensureCollection));
 assert.equal(groups.length,1,'the operation, inventory effect and journal remain one atomic batch');
 const grouped={...packet,changes:groups[0],after:f.h.D.apply(copy(before),groups[0])};
 f.h.validate(grouped);
 localRules.check(copy(grouped));
 return packet;
}
function act(f,fn){const before=copy(f.db),result=fn();validateBoth(f,before,f.db);return result;}
function noMutation(f,fn){const before=copy(f.db);assert.throws(fn);assert.deepEqual(copy(f.db),before);}
function sku(f,id,name='طقم مدرسي',extra={}){
 return act(f,()=>f.I.itemSave(f.db,f.actor,{id,name,sku:id,type:'uniform',uniformSupplyMode671:'readyPurchase',uniformPolicyId734:f.itemId,unit:'قطعة',size:'M',salePrice:1500,...extra}));
}
function purchase(f,id,lines,extra={}){
 return f.E.purchase(f.db,f.actor,{id,date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines,paymentPlan:{cash:0,bank:0,credit:lines.reduce((sum,line)=>sum+line.quantity*line.unitCost,0)},...extra});
}
function line(item,extra={}){return{itemType:'other',itemId:item.id,name:item.name,quantity:2,unit:'قطعة',unitCost:150,...extra};}
function receive(f,purchaseId,itemId,extra={}){
 return f.I.receipt697(f.db,f.actor,{sourceType:'readyUniformPurchase708',sourceId:purchaseId,itemId,warehouseId:'W1',receipt697:{lineIndex:0,factor:1,accounting708:true},...extra});
}
function rejectsBoth(f,before,forged){
 const packet=f.h.packet(before,forged);
 assert.throws(()=>f.h.validate(packet),'the native rule sources reject the forged operation');
 assert.throws(()=>localRules.check(copy(packet)),'the generated offline rules reject the same forged operation');
}

test('a descriptive ready policy keeps its fee identity but is absent from future stock choices',()=>{
 const f=ready('SCH-POLICY-CHOICES735'),policy=f.db.schoolSupplies.find(r=>r.id===f.itemId);
 const before=copy(f.db),invoice=copy(f.invoice),feeId=f.fee.id,serviceCode=f.fee.serviceCode;
 assert.equal(f.I.catalog(f.db).some(row=>row.itemId===policy.id),false);
 assert.equal(f.I.balance(f.db,'supply',policy.id,'W1'),0);
 assert.deepEqual(copy(f.db),before,'opening a catalog does not convert or erase records');
 act(f,()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1500,components:['قميص أزرق','بنطال'],uniformSupplyMode671:'readyPurchase',descriptionOnly734:true}));
 assert.equal(f.U.details(f.db,'LEVEL1').parent.id,policy.id);
 assert.equal(f.fee.id,feeId);assert.equal(f.fee.serviceCode,serviceCode);
 assert.deepEqual(copy(f.invoice),invoice,'an issued fee invoice keeps its original snapshot');
 noMutation(f,()=>purchase(f,'POLICY-NOT-STOCK735',[line(policy)]));
});

test('a selected physical SKU survives purchase normalization and both rule engines',()=>{
 const f=ready('SCH-BOUND-PURCHASE735'),item=sku(f,'SKU-BOUND735');
 const saved=act(f,()=>purchase(f,'BOUND-PURCHASE735',[line(item)]));
 assert.equal(saved.lines[0].itemId,item.id);
 assert.equal(saved.lines[0].name,item.name);
 assert.equal(saved.lines[0].itemType,'other','the existing financial purchase classification is retained');
 assert.equal(f.I.balance(f.db,'supply',item.id,'W1'),0,'a purchase invoice alone does not invent a physical receipt');
});

test('same-name sizes cannot receive stock for each other when the purchase specifies itemId',()=>{
 const f=ready('SCH-WRONG-SKU735'),small=sku(f,'SKU-S735','طقم مدرسي',{size:'S'}),large=sku(f,'SKU-L735','طقم مدرسي',{size:'L'});
 act(f,()=>purchase(f,'SIZE-PURCHASE735',[line(small)]));
 noMutation(f,()=>receive(f,'SIZE-PURCHASE735',large.id));
 act(f,()=>receive(f,'SIZE-PURCHASE735',small.id));
 assert.equal(f.I.balance(f.db,'supply',small.id,'W1'),2);
 assert.equal(f.I.balance(f.db,'supply',large.id,'W1'),0);
});

test('different explicit SKU IDs may share a name; duplicate identities or ambiguous mixed lines cannot',()=>{
 const f=ready('SCH-PURCHASE-LINES735'),a=sku(f,'SKU-LINES-A735'),b=sku(f,'SKU-LINES-B735','طقم مدرسي',{size:'L'});
 const saved=act(f,()=>purchase(f,'TWO-SIZES735',[line(a),line(b)]));
 assert.deepEqual(saved.lines.map(row=>row.itemId),[a.id,b.id]);
 noMutation(f,()=>purchase(f,'DUPLICATE-ID735',[line(a),line(a,{name:'اسم عرض آخر'})]));
 noMutation(f,()=>purchase(f,'AMBIGUOUS-MIX735',[line(a),line(a,{itemId:undefined})]));
});

test('renaming the SKU preserves the purchase snapshot and still allows its exact stock receipt',()=>{
 const f=ready('SCH-RENAMED-SKU735'),item=sku(f,'SKU-RENAME735','اسم الصنف عند الشراء');
 const saved=act(f,()=>purchase(f,'RENAME-PURCHASE735',[line(item)])),original=copy(saved);
 act(f,()=>f.I.itemSave(f.db,f.actor,{...item,name:'اسم الصنف بعد الشراء'}));
 act(f,()=>receive(f,saved.id,item.id));
 assert.deepEqual(copy(saved),original);
 assert.equal(f.I.balance(f.db,'supply',item.id,'W1'),2);
});

test('receipt guards retain the purchase warehouse, unit and one-receipt identity',()=>{
 const f=ready('SCH-RECEIPT-GUARDS735'),item=sku(f,'SKU-GUARDS735','طقم محدد المخزن',{warehouseId:'W1'});
 f.db.schoolWarehouses.push({id:'W-OTHER735',name:'مخزن تجريبي آخر',active:true});
 noMutation(f,()=>purchase(f,'BAD-WAREHOUSE735',[line(item)],{warehouseId:'W-OTHER735'}));
 noMutation(f,()=>purchase(f,'BAD-UNIT735',[line(item,{unit:'متر'})]));
 act(f,()=>purchase(f,'GUARDED-PURCHASE735',[line(item)]));
 noMutation(f,()=>receive(f,'GUARDED-PURCHASE735',item.id,{warehouseId:'W-OTHER735'}));
 noMutation(f,()=>receive(f,'GUARDED-PURCHASE735',item.id,{receipt697:{lineIndex:0,factor:2,accounting708:true}}));
 act(f,()=>receive(f,'GUARDED-PURCHASE735',item.id));
 noMutation(f,()=>receive(f,'GUARDED-PURCHASE735',item.id));
 assert.equal(f.I.balance(f.db,'supply',item.id,'W1'),2);
});

test('forged purchase bindings to a missing item or descriptive policy fail both rule engines',()=>{
 for(const bad of ['missing','policy']){
  const f=ready('SCH-FORGED-BINDING735-'+bad),item=sku(f,'SKU-FORGE735'),before=copy(f.db);
  purchase(f,'FORGED-BINDING735',[line(item)]);
  const forged=copy(f.db);
  forged.bookPurchases.find(p=>p.id==='FORGED-BINDING735').lines[0].itemId=bad==='missing'?'UNKNOWN-ITEM735':f.itemId;
  rejectsBoth(f,before,forged);
 }
});

test('legacy name-only purchase receipts remain available when the physical identity is unique',()=>{
 const f=ready('SCH-LEGACY-NAME735'),item=sku(f,'SKU-UNIQUE735','طقم مميز قديم');
 const saved=act(f,()=>purchase(f,'LEGACY-NAME735',[line(item,{itemId:undefined})])),original=copy(saved);
 assert.equal(Object.hasOwn(saved.lines[0],'itemId'),false);
 act(f,()=>receive(f,saved.id,item.id));
 assert.deepEqual(copy(saved),original);
 assert.equal(f.I.balance(f.db,'supply',item.id,'W1'),2);
});

test('an ambiguous legacy physical name rejects the receipt without choosing a size or adding stock',()=>{
 const f=ready('SCH-LEGACY-AMBIGUOUS735'),a=sku(f,'SKU-AMB-A735'),b=sku(f,'SKU-AMB-B735','طقم مدرسي',{size:'L'});
 act(f,()=>purchase(f,'AMBIGUOUS-LEGACY735',[line(a,{itemId:undefined})]));
 noMutation(f,()=>receive(f,'AMBIGUOUS-LEGACY735',a.id));
 assert.equal(f.I.balance(f.db,'supply',a.id,'W1'),0);assert.equal(f.I.balance(f.db,'supply',b.id,'W1'),0);
});

test('a legacy policy-name purchase can receive only into an explicitly linked complete ready kit',()=>{
 const f=ready('SCH-LEGACY-POLICY735'),policy=f.db.schoolSupplies.find(r=>r.id===f.itemId),item=sku(f,'SKU-POLICY-M735','طقم كامل مقاس M');
 const other=act(f,()=>f.I.itemSave(f.db,f.actor,{id:'SKU-UNLINKED735',name:'طقم غير مرتبط',sku:'SKU-UNLINKED735',type:'uniform',uniformSupplyMode671:'readyPurchase',unit:'قطعة',salePrice:1500}));
 const saved=act(f,()=>purchase(f,'POLICY-NAME735',[line(policy,{itemId:undefined})])),original=copy(saved);
 noMutation(f,()=>receive(f,saved.id,other.id));
 act(f,()=>receive(f,saved.id,item.id));
 assert.equal(f.I.balance(f.db,'supply',item.id,'W1'),2);assert.equal(f.I.balance(f.db,'supply',policy.id,'W1'),0);
 assert.deepEqual(copy(saved),original,'recovering the receipt adds a new stock record and never relabels the old invoice');
});

test('a legacy policy name shared by two grade policies cannot silently select either stock identity',()=>{
 const f=ready('SCH-AMBIGUOUS-POLICY735'),policy=f.db.schoolSupplies.find(r=>r.id===f.itemId),item=sku(f,'SKU-AMB-POLICY735','طقم مرتبط بسياسة واحدة');
 const grade=f.db.gradeLevels292.find(row=>row.id==='LEVEL1');
 f.db.gradeLevels292.push({...copy(grade),id:'LEVEL-AMBIGUOUS735'});
 const second=act(f,()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL-AMBIGUOUS735',price:1500,components:['قميص','بنطال'],uniformSupplyMode671:'readyPurchase',descriptionOnly734:true}));
 assert.equal(second.parent.name,policy.name);assert.notEqual(second.parent.id,policy.id);
 const saved=act(f,()=>purchase(f,'AMBIGUOUS-POLICY735',[line(policy,{itemId:undefined})])),original=copy(saved);
 noMutation(f,()=>receive(f,saved.id,item.id));
 assert.equal(f.I.balance(f.db,'supply',item.id,'W1'),0);assert.deepEqual(copy(saved),original);
});

test('legacy policy recovery still requires the policy warehouse and the physical kit unit',()=>{
 const f=ready('SCH-POLICY-UNIT-WAREHOUSE735'),policy=f.db.schoolSupplies.find(r=>r.id===f.itemId),item=sku(f,'SKU-POLICY-GUARDS735','طقم مرتبط بمخزن الصف',{warehouseId:'W1'});
 act(f,()=>purchase(f,'POLICY-BAD-UNIT735',[line(policy,{itemId:undefined,unit:'متر'})]));
 noMutation(f,()=>receive(f,'POLICY-BAD-UNIT735',item.id));
 f.db.schoolWarehouses.push({id:'W-POLICY735',name:'مخزن تجريبي للسياسة',active:true});
 act(f,()=>f.I.itemSave(f.db,f.actor,{...policy,warehouseId:'W-POLICY735'}));
 const saved=act(f,()=>purchase(f,'POLICY-BAD-WAREHOUSE735',[line(policy,{itemId:undefined})])),original=copy(saved);
 noMutation(f,()=>receive(f,saved.id,item.id));
 assert.equal(f.I.balance(f.db,'supply',item.id,'W1'),0);assert.deepEqual(copy(saved),original);
});

test('historical ready-policy stock remains valued and readable after hiding future policy choices',()=>{
 const f=fixture('readyPurchase');f.db=copy(legacy.db);f.actor=f.db.users[0];
 const before=copy(f.db),policyId=legacy.policyId;
 assert.equal(f.I.catalog(f.db).some(row=>row.itemId===policyId),false);
 assert.equal(f.I.catalog(f.db,{includePolicyHistory:true}).some(row=>row.itemId===policyId),true);
 assert.equal(f.I.balance(f.db,'supply',policyId,legacy.warehouseId),legacy.stockBeforeReturn);
 const row=f.I.valuation(f.db,{warehouseId:legacy.warehouseId},f.actor).items.find(item=>item.itemId===policyId);
 assert.ok(row,'hiding a selector must not erase an inventory asset from valuation');
 assert.equal(row.quantity,1);assert.equal(row.value,legacy.stockValueBeforeReturn);
 assert.equal(f.I.itemCard(f.db,'supply',policyId,legacy.warehouseId).length,2);
 assert.deepEqual(copy(f.db),before,'history and valuation are read-only');
});

test('returning a historical descriptor delivery restores its original item and cost without rewriting history',()=>{
 const f=fixture('readyPurchase');f.db=copy(legacy.db);f.actor=f.db.users[0];
 const purchaseBefore=copy(f.db.bookPurchases),invoicesBefore=copy(f.db.invoices),ledgerBefore=copy(f.db.v12.operationLedger);
 act(f,()=>f.I.returnStudentItem(f.db,f.actor,legacy.deliveryId,{reason:'مرتجع تجريبي يحافظ على الصنف الأصلي'}));
 assert.equal(f.I.balance(f.db,'supply',legacy.policyId,legacy.warehouseId),2);
 const value=f.I.valuation(f.db,{warehouseId:legacy.warehouseId},f.actor).items.find(item=>item.itemId===legacy.policyId);
 assert.equal(value.value,300);assert.equal(value.quantity,2);
 assert.deepEqual(copy(f.db.bookPurchases),purchaseBefore);assert.deepEqual(copy(f.db.invoices),invoicesBefore);
 assert.deepEqual(copy(f.db.v12.operationLedger.slice(0,ledgerBefore.length)),ledgerBefore);
 const returned=f.db.studentItemDeliveries292.find(row=>row.id===legacy.deliveryId);
 assert.equal(returned.itemId,legacy.policyId);assert.equal(returned.status,'returned');
});

test('known zero delivered margin is distinct from a legacy delivery with unknown posted cost',()=>{
 const f=ready('SCH-ZERO-MARGIN735'),item=sku(f,'SKU-ZERO735');
 act(f,()=>purchase(f,'ZERO-MARGIN735',[line(item,{unitCost:1500})]));
 act(f,()=>receive(f,'ZERO-MARGIN735',item.id));
 act(f,()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id:'DEL-ZERO735',itemId:item.id}));
 const report=f.U.stockFinance708(f.db,f.actor);
 assert.equal(report.totals.deliveredRevenue,1500);assert.equal(report.totals.postedCost,1500);assert.equal(report.totals.margin,0);assert.equal(report.missingCostQuantity,0);
 const old=fixture('readyPurchase','SCH-UNKNOWN-COST735').setup();old.stock();
 act(old,()=>old.I.deliverStudentItem(old.db,old.actor,old.delivery()));
 const unknown=old.U.stockFinance708(old.db,old.actor);
 assert.equal(unknown.totals.deliveredQuantity,1);assert.equal(unknown.rows[0].postedCost,null);assert.equal(unknown.totals.margin,null);assert.equal(unknown.missingCostQuantity,1);
});

test('the existing manufacturing path still recognizes raw, work-in-progress, finished and delivery cost',()=>{
 const f=scenario('manufactured','SCH-MANUFACTURE-COMPAT735');
 const saved=act(f,()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1500,components:['قميص','بنطال'],uniformSupplyMode671:'manufactured',descriptionOnly734:true}));
 assert.equal(saved.parent.id,f.itemId);assert.ok(Array.isArray(saved.parent.uniformComponents734));
 assert.equal(f.I.catalog(f.db).some(row=>row.itemId===f.itemId),true,'the descriptive manufactured parent remains the finished good');
 act(f,f.rawPurchase);act(f,f.rawReceipt);act(f,f.issue);f.purchase=act(f,f.cost);act(f,f.finish);
 assert.deepEqual(f.stages(),{raw:0,wip:0,finished:1500,cogs:0});
 act(f,()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery()));
 assert.equal(f.stages().finished,1350);assert.equal(f.stages().cogs,150);
 const report=f.U.stockFinance708(f.db,f.actor);
 assert.equal(report.totals.deliveredRevenue,1500);assert.equal(report.totals.postedCost,150);assert.equal(report.totals.margin,1350);
});

test('direct tailoring remains a fee and supplier-cost flow without a stock identity',()=>{
 const f=fixture('manufactured','SCH-DIRECT-COMPAT735');
 const saved=act(f,()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1500,components:['قميص','بنطال'],directTailor584:true,tailorSupplierId:'SUP1',tailorCost571:900}));
 f.itemId=saved.parent.id;f.fee=act(f,f.link);f.invoice=act(f,f.bill);
 assert.equal(f.I.catalog(f.db).some(row=>row.itemId===f.itemId),false);
 assert.equal(f.invoice.items[0].uniform571.directTailor584,true);
 const before=copy(f.db),cost=f.U.recognizeCost571(f.db,f.actor,{invoiceId:f.invoice.id,feePlanId:f.fee.id,date:'2026-11-05'});
 assert.deepEqual(copy(f.db),before,'direct tailoring already recognized the supplier cost at invoice issuance');
 assert.equal(cost.total,900);assert.equal(cost.uniformInvoiceId571,f.invoice.id);
 assert.equal(f.db.inventoryMovements292.length,0);
});
