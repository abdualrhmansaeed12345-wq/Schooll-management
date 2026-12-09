'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,copy}=require('../Inventory495/harness.cjs');
test('a configured unit and ready-made uniform definition replay independently',()=>{
 const f=fixture(),save=operation=>{const before=copy(f.db);const result=operation();f.validate(f.packet(before,f.db));return result;};
 const unit=save(()=>f.I.referenceSave(f.db,f.actor,'unit',{name:'لفة',code:'ROLL'}));
 const item=save(()=>f.I.itemSave(f.db,f.actor,{name:'زي جاهز',type:'uniform',unitId:unit.id,unit:unit.name,uniformSupplyMode671:'readyPurchase'}));
 assert.deepEqual(Array.from(f.I.unitNames681(f.db)),['قطعة','درزن','متر','لتر','لفة']);assert.equal(item.unit,'لفة');
});
test('purchase keeps the unit snapshot, amount, and original ledger transaction',()=>{
 const f=fixture();f.db=require('../Sync445/year-fixture.cjs').fixture();f.actor=f.db.users[0];f.I.init(f.db);f.db.suppliers.push({id:'SUP681',name:'مورد تجريبي',active:true});
 const original=copy(f.db);
 const purchase=f.E.purchase(f.db,f.actor,{id:'PUR681',supplierId:'SUP681',warehouseId:'W1',date:'2026-11-05',lines:[{itemType:'other',name:'قماش',unit:'متر',quantity:5,unitCost:750}]});
 assert.equal(purchase.total,3750);assert.equal(purchase.lines[0].unit,'متر');
 f.validate(f.packet(original,f.db));
 assert.deepEqual(Object.keys(f.E.purchaseUnit681({itemType:'other'})),[]);
 assert.throws(()=>f.E.purchaseUnit681({itemType:'other',unit:'X'.repeat(81)}));
});
