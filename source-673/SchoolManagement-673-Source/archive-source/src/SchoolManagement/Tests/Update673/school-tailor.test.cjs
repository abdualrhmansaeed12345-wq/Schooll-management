'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,copy}=require('../Inventory495/harness.cjs');

function setup(){
 const f=fixture();
 f.db.settings.inventoryManagement292.separationOfDuties=false;
 f.db.schoolSupplies.push(
  {id:'FABRIC-673',type:'supply',name:'Synthetic fabric',unit:'متر',active:true},
  {id:'UNIFORM-673',type:'uniform',name:'Synthetic uniform',uniformSupplyMode671:'manufactured',active:true});
 f.db.suppliers.push({id:'SUPPLIER-673',name:'Synthetic supplier',active:true});
 f.db.staff??=[];
 f.db.staff.push({id:'TAILOR-673',name:'Synthetic school tailor',active:true},
  {id:'OTHER-673',name:'Synthetic other tailor',active:true},
  {id:'INACTIVE-673',name:'Synthetic inactive tailor',active:false});
 const check=operation=>{
  const before=copy(f.db),result=operation();
  f.validate(f.packet(before,f.db));
  return result;
 };
 const order=check(()=>f.I.createPurchaseOrder(f.db,f.actor,{
  supplierId:'SUPPLIER-673',warehouseId:'W1',yearId:'Y1',
  lines:[{itemType:'supply',itemId:'FABRIC-673',quantity:100,unitCost:1000}]
 }));
 if(order.status==='pending')check(()=>f.I.decidePurchaseOrder(f.db,f.actor,order.id,true));
 const receipt=check(()=>f.I.receiveGoods(f.db,f.actor,{orderId:order.id,lines:[
  {itemType:'supply',itemId:'FABRIC-673',acceptedQuantity:100,inspectionStatus:'accepted'}
 ]}));
 const input={id:'CUST585-QA-673',supplyId:'FABRIC-673',warehouseId:'W1',yearId:'Y1',quantity:-60,staffId:'TAILOR-673',
  production672:{reference:'school-673',productId:'UNIFORM-673',staffId:'TAILOR-673'}};
 return {...f,input,check,order,receipt};
}

test('school fabric order and receipt fund a real stock issue for a staff tailor, with no new payable or revenue',()=>{
 const f=setup(),before=copy(f.db);
 assert.equal(f.order.total,100000);
 assert.equal(f.receipt.lines[0].acceptedQuantity,100);
 assert.equal(f.I.balance(f.db,'supply','FABRIC-673','W1'),100);
 const issued=f.check(()=>f.I.custodyMove585(f.db,f.actor,f.input));
 assert.deepEqual(copy(issued.production672),{reference:'SCHOOL-673',productId:'UNIFORM-673',staffId:'TAILOR-673'});
 assert.equal(issued.costSnapshot670.totalCost,60000);
 assert.equal(f.I.balance(f.db,'supply','FABRIC-673','W1'),40);
 assert.equal(f.I.balance(f.db,'supply','UNIFORM-673','W1'),0);
 for(const key of ['suppliers','invoices','financialVouchers','salaryTransactions','journalEntries','journalLines'])
  assert.deepEqual(copy(f.db[key]),before[key],key);
 assert.deepEqual(copy(f.db.v12.journalEntries),before.v12.journalEntries);
 const next=f.check(()=>f.I.custodyMove585(f.db,f.actor,{...f.input,id:'CUST585-QA-673-2',quantity:-5}));
 assert.equal(next.costSnapshot670.totalCost,5000);
 assert.throws(()=>f.I.custodyMove585(f.db,f.actor,{...f.input,quantity:-1}),/معرف حركة العهدة/);
});

test('staff tailor must hold custody and stay consistent, and client tampering fails authoritative replay',()=>{
 const f=setup(),before=copy(f.db);
 const issue=(details={})=>f.I.custodyMove585(f.db,f.actor,{...f.input,...details});
 assert.throws(()=>issue({staffId:'OTHER-673'}),/مستلم عهدة المواد/);
 assert.throws(()=>issue({staffId:'INACTIVE-673',production672:{...f.input.production672,staffId:'INACTIVE-673'}}),/غير فعال/);
 assert.throws(()=>issue({production672:{...f.input.production672,supplierId:'SUPPLIER-673'}}),/جهة تفصيل واحدة/);
 issue();
 const followup={id:'CUST585-QA-673-2',quantity:-1};
 assert.throws(()=>issue({...followup,staffId:'OTHER-673',production672:{...f.input.production672,staffId:'OTHER-673'}}),/رقم الدفعة مستخدم/);
 assert.throws(()=>issue({...followup,production672:{reference:'school-673',productId:'UNIFORM-673',supplierId:'SUPPLIER-673'}}),/رقم الدفعة مستخدم/);
 const forged=copy(f.db);
 forged.supplyMovements.at(-1).production672.staffId='OTHER-673';
 forged.v12.operationLedger.at(-1).after.production672.staffId='OTHER-673';
 assert.throws(()=>f.validate(f.packet(before,forged)),/مستلم عهدة المواد/);
 assert.equal(f.db.supplyMovements.length,1);
});
