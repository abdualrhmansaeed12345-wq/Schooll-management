'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,copy}=require('../Inventory495/harness.cjs');
test('metre and litre purchases post fractional quantities; counted goods stay whole',()=>{
 const f=fixture();f.db=require('../Sync445/year-fixture.cjs').fixture();f.actor=f.db.users[0];f.I.init(f.db);
 f.db.suppliers.push({id:'QA-SUP',name:'Supplier',active:true});
 for(const unit of ['متر','لتر']){
  const before=copy(f.db),p=f.E.purchase(f.db,f.actor,{id:'P-'+unit,supplierId:'QA-SUP',warehouseId:'W1',date:'2026-11-05',lines:[{itemType:'other',name:'Material',unit,quantity:12.5,unitCost:100}]});
  assert.equal(p.total,1250);f.validate(f.packet(before,f.db));
 }
 const before=copy(f.db),p=f.E.purchase(f.db,f.actor,{id:'MIXED',supplierId:'QA-SUP',warehouseId:'W1',date:'2026-11-05',lines:['a','b'].map(name=>({itemType:'other',name,unit:'متر',quantity:0.5,unitCost:1.01}))});
 assert.equal(p.total,1.01);f.validate(f.packet(before,f.db));
 assert.throws(()=>f.E.measuredQuantity(1.5,'قطعة'));assert.throws(()=>f.E.measuredQuantity(1.001,'متر'));
});
test('two 50-metre receipts then successive production issues of 50 and 12.5 preserve 37.5 and create no revenue',()=>{
 const f=fixture(),d=f.db;
 d.schoolSupplies.push({id:'RAW',name:'Fabric',unit:'متر',type:'supply',active:true},{id:'READY',name:'Uniform',type:'uniform',uniformSupplyMode671:'manufactured',active:true});
 d.suppliers.push({id:'TAILOR',name:'Contractor',active:true});
 for(let i=0;i<2;i++)f.I.postMovement(d,f.actor,{itemType:'supply',itemId:'RAW',warehouseId:'W1',yearId:'Y1',quantity:50,unitCost:100,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'QA-'+i});
 const entries=copy(d.v12.journalEntries);
 for(const [i,quantity] of [-50,-12.5].entries()){
  const before=copy(d),movement=f.I.custodyMove585(d,f.actor,{id:'CUST585-QA690-'+i,supplyId:'RAW',warehouseId:'W1',yearId:'Y1',quantity,production672:{reference:'RUN690',productId:'READY',supplierId:'TAILOR'}});
  assert.equal(movement.costSnapshot670.totalCost,-quantity*100);f.validate(f.packet(before,d));
 }
 assert.equal(f.I.balance(d,'supply','RAW','W1'),37.5);
 assert.equal(d.supplyMovements.filter(x=>x.production672?.reference==='RUN690').reduce((n,r)=>n-r.quantity,0),62.5);
 assert.deepEqual(d.v12.journalEntries,entries);
});
