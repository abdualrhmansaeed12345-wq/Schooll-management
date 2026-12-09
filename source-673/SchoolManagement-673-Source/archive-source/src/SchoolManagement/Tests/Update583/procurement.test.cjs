'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Q=require('../Sync445/year-fixture.cjs'),S=require('../StaffSync509/fixture.cjs');
const I=require('../../Resources/Raw/inventory-management292-core.js'),U=require('../../Resources/Raw/school-uniform555-core.js'),D=require('../../Resources/Raw/operation-delta250.js');
const copy=structuredClone;
function setup(){const db=Q.fixture({withTarget:false});I.init(db);db.users[0].isFullAdmin=true;return{db,u:db.users[0],native:S.nativeRules().context};}
function op(f,fn){const before=copy(f.db),result=fn(),changes=D.diff(before,f.db),after=D.apply(before,changes);const packet={before,after,changes,actor:copy(f.u),compactValidation350:true,operationId:'OP-QA583'};f.native.SchoolNativeInventory463.validate(copy(packet));return{result,packet};}
test('supplier price create and exact update replay; invalid money and altered audit rejected',()=>{
 const f=setup(),input={supplierId:'SUP1',itemType:'book',itemId:'B1',price:100,minimumQuantity:1,leadDays:2};
 const r=op(f,()=>I.supplierPriceSave(f.db,f.u,input));
 const r2=op(f,()=>I.supplierPriceSave(f.db,f.u,{...input,price:200}));
 assert.equal(r2.result.id,r.result.id);assert.equal(f.db.v12.operationLedger.at(-1).before.price,100);
 assert.throws(()=>I.supplierPriceSave(f.db,f.u,{...input,price:'invalid'}),/سعر/);
 const bad=copy(r2.packet);bad.after.supplierItemPrices292[0].price=999;assert.throws(()=>f.native.SchoolNativeInventory463.validate(bad));
});
test('request, approval, order, receipt replay; no duplicate lines or over-receipt',()=>{
 const f=setup();f.db.settings.inventoryManagement292.separationOfDuties=false;
 const req=op(f,()=>I.purchaseRequestSave(f.db,f.u,{warehouseId:'W1',submit:false,lines:[{itemType:'book',itemId:'B1',quantity:2,unitCost:100}]})).result;
 op(f,()=>I.purchaseRequestSave(f.db,f.u,{...req,submit:true}));
 op(f,()=>I.approvePurchaseRequest(f.db,f.u,req.id,true));
 const order=op(f,()=>I.createPurchaseOrder(f.db,f.u,{requestId:req.id,supplierId:'SUP1'})).result;
 op(f,()=>I.decidePurchaseOrder(f.db,f.u,order.id,true));
 const line={itemType:'book',itemId:'B1',acceptedQuantity:1,rejectedQuantity:0,inspectionStatus:'accepted'};
 assert.throws(()=>I.receiveGoods(f.db,f.u,{orderId:order.id,lines:[line,line]}),/تكرر/);
 const receipt=op(f,()=>I.receiveGoods(f.db,f.u,{orderId:order.id,lines:[line]}));
 assert.equal(receipt.result.lines[0].acceptedQuantity,1);
 assert.equal(f.db.inventoryMovements292.filter(m=>m.sourceId===receipt.result.id).length,1);
 const bad=copy(receipt.packet);bad.after.inventoryMovements292.at(-1).quantity=2;assert.throws(()=>f.native.SchoolNativeInventory463.validate(bad));
 assert.throws(()=>I.receiveGoods(f.db,f.u,{orderId:order.id,lines:[{...line,acceptedQuantity:2}]}),/تتجاوز/);
 op(f,()=>I.receiveGoods(f.db,f.u,{orderId:order.id,lines:[line]}));
 assert.equal(f.db.purchaseOrders292.find(p=>p.id===order.id).status,'received');
});
test('official grade copies collapse to one choice but keep saved policy id',()=>{
 const f=setup(),g=f.db.gradeLevels292[0];g.officialGradeCode489='YE-G01';
 const p=U.save(f.db,f.u,{gradeId:g.id,price:30000,tailorCost571:20000,tailorSupplierId:'SUP1',components:['قميص','بنطال']});
 f.db.gradeLevels292.push({...g,id:'COPY-LEVEL1',yearId:1});
 f.db.classes.push({...f.db.classes[0],id:'COPY-C1',gradeLevelId:'COPY-LEVEL1'});
 assert.equal(U.grades(f.db).filter(x=>x.id===g.id||x.id==='COPY-LEVEL1').length,1);
 assert.equal(U.details(f.db,g.id).parent.id,p.parent.id);
 assert(U.classMatchesGrade583(f.db,f.db.classes.at(-1),g.id));
 assert(U.feeLink(f.db,f.u,{gradeId:g.id,classId:'COPY-C1',dueDate:'2026-11-01'}));
});
