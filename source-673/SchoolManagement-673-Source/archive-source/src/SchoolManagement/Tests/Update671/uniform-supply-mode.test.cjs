'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {copy,fixture}=require('../Inventory495/harness.cjs');

test('one school keeps ready-purchase and manufactured uniform products separate',()=>{
 const f=fixture();f.db.suppliers.push({id:'S-671',name:'Synthetic supplier',active:true});
 const save=(id,mode)=>{
  const before=copy(f.db);
  const item=f.I.itemSave(f.db,f.actor,{id,name:id,type:'uniform',uniformSupplyMode671:mode});
  f.validate(f.packet(before,f.db));
  return item;
 };
 const purchased=save('READY-671','readyPurchase'),manufactured=save('FACTORY-671','manufactured');
 const request=item=>({warehouseId:'W1',yearId:'Y1',supplierId:f.db.suppliers[0].id,lines:[{itemType:'supply',itemId:item.id,quantity:5,unitCost:1000}]});
 assert.throws(()=>f.I.purchaseRequestSave(f.db,f.actor,request(manufactured)),/نتاج المدرسة/);
 assert.throws(()=>f.I.createPurchaseOrder(f.db,f.actor,request(manufactured)),/نتاج المدرسة/);
 const before=copy(f.db),order=f.I.createPurchaseOrder(f.db,f.actor,request(purchased));
 f.validate(f.packet(before,f.db));
 f.db.settings.inventoryManagement292.separationOfDuties=false;
 const beforeApproval=copy(f.db);
 f.I.decidePurchaseOrder(f.db,f.actor,order.id,true);
 f.validate(f.packet(beforeApproval,f.db));
 const beforeReceipt=copy(f.db);
 f.I.receiveGoods(f.db,f.actor,{orderId:order.id,lines:[{itemType:'supply',itemId:purchased.id,acceptedQuantity:5,inspectionStatus:'accepted'}]});
 f.validate(f.packet(beforeReceipt,f.db));
 assert.equal(f.I.balance(f.db,'supply',purchased.id,'W1'),5);
 assert.equal(f.I.balance(f.db,'supply',manufactured.id,'W1'),0);
});

test('supply methods cannot be attached to direct tailoring or changed by branch managers',()=>{
 const f=fixture();
 assert.throws(()=>f.I.itemSave(f.db,f.actor,{id:'RAW-671',name:'Fabric',type:'supply',uniformSupplyMode671:'readyPurchase'}),/مخزنيًا مستقلاً/);
 assert.throws(()=>f.I.itemSave(f.db,f.actor,{id:'UNIFORM555-DIRECT',name:'Direct',type:'uniform',uniformComponents584:['Top'],uniformSupplyMode671:'manufactured'}),/مخزنيًا مستقلاً/);
 assert.throws(()=>f.I.assertUniformSupplyMode671(f.db,{...f.actor,isFullAdmin:false,branchId:'BRANCH'},null,{type:'uniform',uniformSupplyMode671:'readyPurchase'}),/مدير العام/);
});
