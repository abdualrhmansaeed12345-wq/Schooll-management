(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SchoolUniformProductionEstimate669=api;
})(globalThis,function(){
'use strict';
const inventory=()=>typeof module==='object'&&module.exports?require('./inventory-management292-core.js'):globalThis.SchoolInventoryManagement292Core;
const list=(db,key)=>Array.isArray(db[key])?db[key]:[];
function decimal(value,label,limit){
 if((typeof value!=='number'&&typeof value!=='string')||String(value).trim()==='')throw Error(label+' مطلوب.');
 const amount=Number(value);
 if(!Number.isFinite(amount)||amount<0||amount>limit||Math.abs(amount*100-Math.round(amount*100))>0.0001)throw Error(label+' غير صالح.');
 return amount;
}
function estimate(db,user,input){
 const core=inventory(),warehouse=list(db,'schoolWarehouses').find(row=>core.active(row)&&core.same(row.id,input.warehouseId));
 if(!warehouse||user?.branchId&&user.isFullAdmin!==true&&!core.same(user.branchId,warehouse.branchId))throw Error('المخزن غير متاح لهذا الحساب.');
 const copy={...db,settings:{...db.settings,inventoryManagement292:{...db.settings?.inventoryManagement292}},v12:{...db.v12}};
 core.requirePermission(copy,user,'view',warehouse.id);
 core.requirePermission(copy,user,'viewCost',warehouse.id);
 const pieces=decimal(input.pieces,'عدد القطع المنتجة',1000000),sold=decimal(input.sold,'عدد القطع المتوقع بيعها',pieces);
 if(pieces<1||!Number.isSafeInteger(pieces)||!Number.isSafeInteger(sold))throw Error('أدخل عددًا صحيحًا للقطع المنتجة والمباعة.');
 const price=decimal(input.price,'سعر بيع القطعة',1e9),labor=decimal(input.labor??0,'أجرة الخياطة',1e12);
 const overhead=decimal(input.overhead??0,'تكاليف الإنتاج الأخرى',1e12),operating=decimal(input.operating??0,'المصاريف التشغيلية',1e12);
 if(!Array.isArray(input.materials)||!input.materials.length||input.materials.length>12)throw Error('اختر من مادة واحدة إلى 12 مادة.');
 const ids=new Set(input.materials.map(line=>String(line.itemId)));
 if(ids.size!==input.materials.length)throw Error('اجمع الكمية المطلوبة للصنف الواحد في سطر واحد.');
 const materials=input.materials.map(line=>{
  const quantity=decimal(line.quantity,'كمية المادة',1e6);
  const cost=core.custodyCost670(copy,user,{itemId:line.itemId,warehouseId:warehouse.id,quantity});
  return {itemId:cost.itemId,name:cost.name,quantity,consumed:cost.totalCost,remaining:cost.remainingValue,method:cost.method};
 });
 const materialCost=core.round(materials.reduce((total,row)=>total+row.consumed,0));
 const remainingRaw=core.round(materials.reduce((total,row)=>total+row.remaining,0));
 const freight=decimal(input.freight??0,'نقل الإنتاج المباشر',1e12);
 const packaging=decimal(input.packaging??0,'تكلفة التغليف',1e12);
 const productionCost=core.round(materialCost+labor+overhead+freight+packaging);
 let pricing={};
 if(input.targetMargin!=null&&input.targetMargin!==''){
  const target=decimal(input.targetMargin,'هامش الربح المستهدف',99.99);
  const cents=Math.round(productionCost*100);
  if(!Number.isSafeInteger(cents))throw Error('تكلفة الدفعة تتجاوز دقة التسعير.');
  const divisor=BigInt(pieces)*BigInt(10000-Math.round(target*100));
  const priceCents=(BigInt(cents)*10000n+divisor-1n)/divisor;
  if(priceCents>100000000000n)throw Error('سعر القطعة المقترح يتجاوز نطاق التسعير.');
  pricing={suggestedPrice:Number(priceCents)/100};
 }
 const costOfSales=core.round(productionCost*(sold/pieces)),remainingFinished=core.round(productionCost-costOfSales);
 const sales=core.round(price*sold),grossProfit=core.round(sales-costOfSales);
 return {...pricing,materials,method:materials[0].method,materialCost,remainingRaw,productionCost,unitCost:core.round(productionCost/pieces),
  sales,costOfSales,remainingFinished,remainingInventory:core.round(remainingRaw+remainingFinished),grossProfit,
  netProfit:core.round(grossProfit-operating),marginPercent:sales>0?core.round(100*grossProfit/sales):null,markupPercent:costOfSales>0?core.round(100*grossProfit/costOfSales):null};
}
// Posted inventory invoices have one stock line; the invoice total includes its discount.
function batchSales(db,yearId,lots){
 const core=inventory(),result=new Map(lots.map(lot=>[String(lot.id),{lot,sold:0,soldBefore:0,periodUnits:0,periodRevenue:0}]));
 if(!result.size)return result;
 const yearStart=list(db,'years').find(y=>core.same(y.id,yearId));
 const start=yearStart?.start||yearStart?.startDate;
 for(const bill of list(db,'invoices')){
  if(!core.active(bill)||bill.cancelled||bill.source!=='inventory292')continue;
  const line=bill.items?.[0],batch=result.get(String(line?.batchReceipt697));
  if(!batch||!line?.batchReceipt697)continue;
  const units=Number(line.quantity);
  batch.sold+=units;
  if(core.same(bill.yearId,yearId)){
   batch.periodUnits+=units;
   batch.periodRevenue+=Math.round(Number(bill.total)*100);
  }else if(start&&bill.date<start)batch.soldBefore+=units;
 }
 for(const batch of result.values()){
  const {lot,soldBefore,periodUnits}=batch;
  const costTo=units=>Math.round(lot.totalCost*100*(units/lot.quantity));
  batch.periodCost=(costTo(soldBefore+periodUnits)-costTo(soldBefore))/100;
  batch.periodRevenue/=100;
  batch.remaining=lot.quantity-batch.sold;
 }
 return result;
}
return {estimate,batchSales};
});
