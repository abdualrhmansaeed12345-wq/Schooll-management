'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,copy}=require('../Inventory495/harness.cjs');

function batch(){
 const f=fixture();
 f.db.schoolSupplies.push({id:'FABRIC-672',type:'supply',name:'Synthetic fabric',active:true},{id:'FINISHED-672',type:'uniform',name:'Synthetic product',active:true,uniformSupplyMode671:'manufactured'},{id:'READY-672',type:'uniform',name:'Synthetic ready',active:true,uniformSupplyMode671:'readyPurchase'});
 f.db.suppliers.push({id:'TAILOR-672',name:'Synthetic tailor',active:true},{id:'OTHER-672',name:'Synthetic other',active:true});
 f.I.postMovement(f.db,f.actor,{itemType:'supply',itemId:'FABRIC-672',warehouseId:'W1',yearId:'Y1',quantity:100,unitCost:1000,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'QA672'});
 const input={id:'CUST585-QA-672',supplyId:'FABRIC-672',warehouseId:'W1',yearId:'Y1',quantity:-25,production672:{reference:'batch-1',productId:'FINISHED-672',supplierId:'TAILOR-672'}};
 return {...f,input};
}

test('manufacturing issue records batch, item and tailor with the frozen materials cost and replays on the server',()=>{
 const f=batch(),before=copy(f.db);
 const issue=f.I.custodyMove585(f.db,f.actor,f.input);
 assert.deepEqual(copy(issue.production672),{reference:'BATCH-1',productId:'FINISHED-672',supplierId:'TAILOR-672'});
 assert.equal(issue.costSnapshot670.totalCost,25000);
 f.validate(f.packet(before,f.db));
 assert.equal(f.I.balance(f.db,'supply','FABRIC-672','W1'),75);
 assert.equal(f.I.balance(f.db,'supply','FINISHED-672','W1'),0);
 assert.deepEqual(copy(f.db.v12.journalEntries),before.v12.journalEntries);
 const second=f.I.custodyMove585(f.db,f.actor,{...f.input,id:'CUST585-QA-672-2',quantity:-10});
 assert.equal(second.production672.reference,issue.production672.reference);
 assert.equal(f.I.balance(f.db,'supply','FABRIC-672','W1'),65);
});

test('wrong mode, conflicting batch supplier and forged source records are rejected',()=>{
 const f=batch(),before=copy(f.db);
 assert.throws(()=>f.I.custodyMove585(f.db,f.actor,{...f.input,production672:{...f.input.production672,productId:'READY-672'}}),/لتصنيع المدرسة/);
 f.I.custodyMove585(f.db,f.actor,f.input);
 assert.throws(()=>f.I.custodyMove585(f.db,f.actor,{...f.input,id:'CUST585-QA-672-2',production672:{...f.input.production672,supplierId:'OTHER-672'}}),/رقم الدفعة مستخدم/);
 const forged=copy(f.db);
 forged.supplyMovements.at(-1).production672.productId='READY-672';
 forged.v12.operationLedger.at(-1).after.production672.productId='READY-672';
 assert.throws(()=>f.validate(f.packet(before,forged)),/لتصنيع المدرسة/);
 assert.equal(f.db.supplyMovements.length,1);
});
