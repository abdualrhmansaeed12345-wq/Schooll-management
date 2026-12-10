'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,copy}=require('../Inventory495/harness.cjs');

for(const external of [false,true])test('purchase to uniform sale and validated replay with '+(external?'supplier':'staff'),()=>{
 const f=fixture({gift:true}),{db,I,actor}=f;
 db.schoolSupplies.push({id:'FAB',type:'supply',name:'قماش وردي',unit:'متر',active:true},{id:'KIT',type:'uniform',name:'زي الصف',uniformGradeId571:'G1',active:true});
 db.staff??=[];db.staff.push({id:'STAFF',name:'خياط',active:true});
 db.suppliers.push({id:'SUP',name:'خياط خارجي',active:true});
 const post=fn=>{const before=copy(db),r=fn();f.validate(f.packet(before,db));return r;};
 const pur=post(()=>f.E.purchase(db,actor,{id:'PUR697',warehouseId:'W1',supplierId:'SUP',date:'2026-11-05',lines:[{itemType:'other',name:'قماش وردي',unit:'لفة',quantity:1,unitCost:5000}]}));
 const raw={sourceType:'fabricPurchase697',sourceId:pur.id,itemId:'FAB',warehouseId:'W1',receipt697:{lineIndex:0,factor:500}};
 const receipt=post(()=>I.receipt697(db,actor,raw));assert.equal(receipt.quantity,500);assert.equal(receipt.totalCost,5000);
 assert.throws(()=>I.receipt697(db,actor,raw));assert.throws(()=>f.E.cancelPurchase(db,actor,pur.id));
 const issue={supplyId:'FAB',quantity:-500,warehouseId:'W1',staffId:external?'':'STAFF',production672:{reference:'B-697',productId:'KIT',...(external?{supplierId:'SUP'}:{staffId:'STAFF'}),agreement:{pieces:50,labor:5000}}};
 assert.equal(post(()=>I.custodyMove585(db,actor,issue)).costSnapshot670.totalCost,5000);
 const finish={sourceType:'uniformBatch697',sourceId:'B-697',warehouseId:'W1',itemId:'KIT',quantity:50,receipt697:{labor:5000}};
 assert.throws(()=>I.receipt697(db,actor,{...finish,quantity:51}));
 const lot=post(()=>I.receipt697(db,actor,finish));assert.equal(lot.unitCost,200);assert.equal(lot.totalCost,10000);
 assert.throws(()=>I.receipt697(db,actor,finish));
 const sale={id:'INV697',yearId:'Y1',date:'2026-11-05',studentId:'S1',itemType:'supply',itemId:'KIT',warehouseId:'W1',quantity:50,unitPrice:150,batchReceipt697:lot.id};
 assert.throws(()=>I.createItemInvoice(db,actor,{...sale,batchReceipt697:''}),/اختر دفعة/);
 const first=post(()=>I.createItemInvoice(db,actor,{...sale,quantity:10}));assert.equal(first.total-10*lot.unitCost,-500);
 const last=post(()=>I.createItemInvoice(db,actor,{...sale,id:'INV697-B',quantity:40}));
 assert.equal(first.total+last.total-lot.totalCost,-2500);
 assert.equal(I.available(db,'supply','KIT','W1'),0);
});
