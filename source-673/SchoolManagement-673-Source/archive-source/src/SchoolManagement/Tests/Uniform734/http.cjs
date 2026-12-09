'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{ready,fixture,copy}=require('./fixtures.cjs');
const cases=[],verifyTables=[['schoolSupplies'],['feePlans'],['invoices'],['bookPurchases'],['inventoryMovements292'],['studentItemDeliveries292'],['v12','operationLedger'],['v12','journalEntries'],['v12','journalLines']];
const school=()=> 'SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
const seed=()=>ready(school(),'registrationadmin510');
function append(name,f,input,accepted=true){if(accepted)f.h.validate(input);else assert.throws(()=>f.h.validate(input));cases.push({name:'uniform734.'+name,accepted,input,verifyTables});}
function add(name,f,act){const before=copy(f.db);act();append(name,f,f.h.packet(before,f.db));}
{
 const f=fixture('readyPurchase',school());f.actor.username='registrationadmin510';
 add('descriptive-policy',f,()=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1500,components:['قميص','بنطال'],uniformSupplyMode671:'readyPurchase',descriptionOnly734:true}));
}
{
 const f=seed();add('linked-ready-sku',f,()=>f.sku('KIT-HTTP734','M'));
}
for(const target of ['purchase','receipt','delivery','return']){
 const f=seed(),sku=f.sku('KIT-HTTP734','M');
 const purchase=()=>f.E.purchase(f.db,f.actor,{id:'PUR-HTTP734',date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines:[{itemType:'other',name:sku.name,quantity:2,unit:'قطعة',unitCost:150}],paymentPlan:{cash:0,bank:0,credit:300}});
 const receive=()=>f.I.receipt697(f.db,f.actor,{sourceType:'readyUniformPurchase708',sourceId:'PUR-HTTP734',itemId:sku.id,warehouseId:'W1',receipt697:{lineIndex:0,factor:1,accounting708:true}});
 const delivery=()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id:'DEL-HTTP734',itemId:sku.id});
 const actions={purchase,receipt:receive,delivery,return:()=>f.I.returnStudentItem(f.db,f.actor,'DEL-HTTP734',{reason:'إرجاع طقم لتغيير المقاس'})};
 for(const stage of ['purchase','receipt','delivery','return']){if(stage===target)break;actions[stage]();}
 add(target,f,actions[target]);
}
{
 const f=seed(),sku=f.sku('KIT-USED734','M');f.receive(sku,'PUR-USED734');f.deliver(sku,'DEL-USED734');f.step(()=>f.I.returnStudentItem(f.db,f.actor,'DEL-USED734',{reason:'استعادة الطقم إلى المخزن'}));
 const before=copy(f.db),isolated=copy(f.db);isolated.invoices=[];isolated.studentItemDeliveries292=[];const original=copy(isolated);
 f.I.itemSave(isolated,f.actor,{...sku,uniformPolicyId734:''});
 const changes=copy(f.h.D.diff(original,isolated));append('returned-delivery-still-locks-policy',f,{...f.h.packet(before,before),changes,after:f.h.D.apply(copy(before),changes)},false);
}
{
 const f=seed(),a=f.sku('KIT-A734','M'),b=f.sku('KIT-B734','L');f.receive(a,'PUR-A734');f.receive(b,'PUR-B734');f.deliver(a,'DEL-A734');
 const before=copy(f.db),isolated=copy(f.db);isolated.studentItemDeliveries292=[];const original=copy(isolated);
 f.I.deliverStudentItem(isolated,f.actor,{...f.delivery(),id:'DEL-B734',itemId:b.id});
 const changes=copy(f.h.D.diff(original,isolated));append('alternative-size-cannot-repeat-fee-entitlement',f,{...f.h.packet(before,before),changes,after:f.h.D.apply(copy(before),changes)},false);
}
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
console.log(JSON.stringify({suite:'Uniform734',cases:cases.length,accepted:cases.filter(c=>c.accepted).length,rejected:cases.filter(c=>!c.accepted).length}));
