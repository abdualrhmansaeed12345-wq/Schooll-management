'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('../Inventory495/harness.cjs');
function school(){
 const f=fixture(),input={id:'SALE694',yearId:'Y1',date:'2026-11-05',studentId:'S1',itemType:'supply',itemId:'UNIFORM694',warehouseId:'W1',quantity:1,unitPrice:1500};
 f.db.schoolSupplies.push({id:input.itemId,type:'uniform',active:true,name:'Synthetic uniform'});
 f.I.postMovement(f.db,f.actor,{...input,quantity:1,unitCost:1000,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'QA694'});
 return {...f,input};
}
test('repeat of last available piece returns its invoice without doubling reservation or journal',()=>{
 const f=school(),sale=input=>f.I.createItemInvoice(f.db,f.actor,input);
 const before=JSON.parse(JSON.stringify(f.db));
 const invoice=sale(f.input),saved=JSON.stringify(f.db);
 f.validate(f.packet(before,f.db));
 assert.equal(sale(f.input),invoice);
 assert.throws(()=>sale({...f.input,unitPrice:1550}),/بيانات مختلفة/);
 assert.throws(()=>sale({...f.input,id:'OTHER'}),/لا يكفي/);
 assert.equal(JSON.stringify(f.db),saved);
 const entries=f.db.v12.journalLines.filter(l=>l.journalId==='JF-invoice-SALE694');
 assert.equal(entries.reduce((n,l)=>n+l.debit,0),1500);
 assert.equal(entries.reduce((n,l)=>n+l.credit,0),1500);
});
test('failed posting rolls back appended effects without serializing 8000 historical invoices',()=>{
 const f=school();
 for(let i=0;i<8000;i++)f.db.invoices.push({id:'OLD-'+i,toJSON(){throw Error('history was cloned');}});
 const invoices=f.db.invoices,count=invoices.length,held=f.db.inventoryReservations292.length,audits=f.db.v12.operationLedger.length;
 const finance={postInvoiceJournal(){throw Error('synthetic interrupted posting');}};
 assert.throws(()=>f.I.createItemInvoice(f.db,f.actor,f.input,finance),/synthetic interrupted/);
 assert.equal(f.db.invoices,invoices);assert.equal(invoices.length,count);
 assert.equal(f.db.inventoryReservations292.length,held);assert.equal(f.db.v12.operationLedger.length,audits);
});
test('warehouse sale rejects a forged cost account, a missing reservation or a reservation from a different warehouse',()=>{
 for(const corrupt of [d=>{d.v12.journalLines.at(-1).accountId='OTHER';},d=>{d.inventoryReservations292.pop();},d=>{d.inventoryReservations292.at(-1).warehouseId='W2';}]){
  const f=school(),before=JSON.parse(JSON.stringify(f.db));
  f.I.createItemInvoice(f.db,f.actor,f.input);corrupt(f.db);
  assert.throws(()=>f.validate(f.packet(before,f.db)));
 }
});
test('financial stock valuation excludes other branches and warehouses with cost denied',()=>{
 const f=school(),db=f.db;
 db.schoolWarehouses.find(w=>w.id==='W1').branchId='B1';
 db.schoolWarehouses.push({id:'PRIVATE',branchId:'B2',active:true});
 db.schoolSupplies.push({id:'SECRET',type:'uniform',warehouseId:'PRIVATE',active:true,name:'branch stock'});
 f.I.postMovement(db,f.actor,{itemType:'supply',itemId:'SECRET',warehouseId:'PRIVATE',yearId:'Y1',quantity:2,unitCost:999,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'QA694-B2'});
 const restricted={...f.actor,branchId:'B1',isFullAdmin:false};
 assert.equal(f.I.valuation(db,{warehouseId:'PRIVATE'},restricted).hidden,true);
 assert.ok(!f.I.valuation(db,{},restricted).items.some(r=>r.itemId==='SECRET'));
 f.I.warehousePermissionSave(db,f.actor,{warehouseId:'PRIVATE',userId:f.actor.id,rights:{view:true,viewCost:false}});
 assert.equal(f.I.valuation(db,{warehouseId:'PRIVATE'},f.actor).hidden,true);
});
