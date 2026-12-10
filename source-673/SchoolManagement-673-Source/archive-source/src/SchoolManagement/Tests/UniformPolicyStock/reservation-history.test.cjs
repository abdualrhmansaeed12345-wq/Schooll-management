'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {ready,copy}=require('../Uniform734/fixtures.cjs');

for(const status of ['active','approved'])test('historical '+status+' reservation keeps a descriptive policy visible only for inventory review',()=>{
 const f=ready('RESERVATION-POLICY-'+status),policy=f.db.schoolSupplies.find(r=>r.id===f.itemId);
 // An existing reservation is a read fixture, not a new reservation operation.
 f.db.inventoryReservations292.push({id:'HISTORICAL-RESERVATION-'+status,itemType:'supply',itemId:f.itemId,warehouseId:'W1',quantity:3,consumedQuantity:0,status,active:true});
 const before=copy(f.db);
 assert.equal(f.I.uniformPolicyStockHistory735(f.db,policy),true);
 assert.equal(f.I.catalog(f.db).some(row=>row.itemId===f.itemId),false);
 assert.equal(f.I.catalog(f.db,{includePolicyHistory:true}).some(row=>row.itemId===f.itemId),true);
 assert.equal(f.I.reserved(f.db,'supply',f.itemId,'W1'),3);
 assert.equal(f.I.balance(f.db,'supply',f.itemId,'W1'),0);
 assert.throws(()=>f.I.postMovement(f.db,f.actor,{itemType:'supply',itemId:f.itemId,warehouseId:'W1',quantity:1,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'FORBIDDEN-NEW-STOCK'}),/سياسة الزي/);
 assert.deepEqual(copy(f.db),before);
});

for(const status of ['cancelled','consumed'])test('a '+status+' reservation alone does not turn a descriptive policy into inventory',()=>{
 const f=ready('RESERVATION-POLICY-'+status),policy=f.db.schoolSupplies.find(r=>r.id===f.itemId);
 f.db.inventoryReservations292.push({id:'HISTORICAL-RESERVATION-'+status,itemType:'supply',itemId:f.itemId,warehouseId:'W1',quantity:3,consumedQuantity:status==='consumed'?3:0,status,active:true});
 const before=copy(f.db);
 assert.equal(f.I.uniformPolicyStockHistory735(f.db,policy),false);
 assert.equal(f.I.catalog(f.db,{includePolicyHistory:true}).some(row=>row.itemId===f.itemId),false);
 assert.equal(f.I.reserved(f.db,'supply',f.itemId,'W1'),0);
 assert.deepEqual(copy(f.db),before);
});
