'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,copy}=require('../Inventory495/harness.cjs');
function stock(){
 const f=fixture();
 f.db.schoolSupplies.push({id:'FABRIC-670',type:'supply',name:'Synthetic fabric',active:true});
 const receipt=(quantity,unitCost)=>f.I.postMovement(f.db,f.actor,{itemType:'supply',itemId:'FABRIC-670',warehouseId:'W1',yearId:'Y1',quantity,unitCost,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'QA670'});
 receipt(100,1000);
 return {...f,receipt,input:{id:'CUST585-QA-670',supplyId:'FABRIC-670',warehouseId:'W1',yearId:'Y1',quantity:-60,notes:'Synthetic fabric issue',freezeCost670:true}};
}
test('posted costed custody uses stock, replays on the server and freezes the issue cost',()=>{
 const f=stock(),before=copy(f.db);
 const issue=f.I.custodyMove585(f.db,f.actor,f.input);
 assert.deepEqual(copy(issue.costSnapshot670),{version:670,method:'average',currency:'YER',quantity:60,totalCost:60000});
 const packet=f.packet(before,f.db);
 f.validate(packet);
 assert.equal(f.I.balance(f.db,'supply','FABRIC-670','W1'),40);
 assert.throws(()=>f.I.custodyMove585(f.db,f.actor,f.input),/رصيد|مستخدم سابقًا/);
 assert.equal(f.db.supplyMovements.length,1);
 assert.deepEqual(f.db.v12.journalEntries,before.v12.journalEntries);
 const altered=copy(f.db);
 altered.supplyMovements[0].costSnapshot670.totalCost=1;
 altered.v12.operationLedger.at(-1).after.costSnapshot670.totalCost=1;
 assert.throws(()=>f.validate(f.packet(before,altered)),/أثر المشتريات لا يطابق/);
 f.receipt(10,2000);
 assert.equal(issue.costSnapshot670.totalCost,60000);
});
test('stale cost snapshots are rejected if a concurrent receipt changes the cost basis',()=>{
 const f=stock(),old=copy(f.db);
 f.I.custodyMove585(f.db,f.actor,f.input);
 const packet=f.packet(old,f.db);
 const concurrent=stock();
 concurrent.receipt(100,2000);
 packet.before=copy(concurrent.db);
 packet.after=copy(f.D.apply(packet.before,packet.changes));
 assert.throws(()=>f.validate(packet),/لا يطابق|السلسلة المدققة/);
});
test('legacy custody stays uncosted and costed receipt cannot mutate stock',()=>{
 const f=stock();
 assert.throws(()=>f.I.custodyMove585(f.db,f.actor,{...f.input,quantity:1}),/صرف المواد فقط/);
 const before=copy(f.db),record=f.I.custodyMove585(f.db,f.actor,{...f.input,quantity:-1,freezeCost670:false});
 assert.equal('costSnapshot670' in record,false);
 f.validate(f.packet(before,f.db));
});
