'use strict';
const assert=require('node:assert/strict');
const {fixture,copy}=require('../Update708/uniform-fixture.cjs');
function ready(school='SCH-UNIFORM734',username=''){
 const f=fixture('readyPurchase',school);
 if(username)f.actor.username=username;
 f.policy=()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1500,components:['قميص','بنطال'],uniformSupplyMode671:'readyPurchase',descriptionOnly734:true});
 f.setup();
 f.step=fn=>{const before=copy(f.db),result=fn(),packet=f.h.packet(before,f.db);f.h.validate(packet);const groups=f.h.B.batches(packet.changes,f.db,1).filter(g=>g.some(c=>!c.ensureCollection));assert.equal(groups.length,1);f.h.validate({...packet,changes:groups[0],after:f.h.D.apply(before,groups[0])});return result;};
 f.sku=(id,size)=>f.step(()=>f.I.itemSave(f.db,f.actor,{id,name:'طقم كامل '+size,sku:id,type:'uniform',uniformSupplyMode671:'readyPurchase',uniformPolicyId734:f.itemId,size,unit:'قطعة',salePrice:1500,reorderLevel:0}));
 f.receive=(sku,purchaseId,quantity=2,unitCost=150)=>{
  f.step(()=>f.E.purchase(f.db,f.actor,{id:purchaseId,date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines:[{itemType:'other',name:sku.name,quantity,unit:'قطعة',unitCost}],paymentPlan:{cash:0,bank:0,credit:quantity*unitCost}}));
  return f.step(()=>f.I.receipt697(f.db,f.actor,{sourceType:'readyUniformPurchase708',sourceId:purchaseId,itemId:sku.id,warehouseId:'W1',receipt697:{lineIndex:0,factor:1,accounting708:true}}));
 };
 f.deliver=(sku,id)=>f.step(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id,itemId:sku.id}));
 return f;
}
module.exports={ready,fixture,copy};
