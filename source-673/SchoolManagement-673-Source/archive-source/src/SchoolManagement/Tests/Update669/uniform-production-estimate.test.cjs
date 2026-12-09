'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('../Inventory495/harness.cjs');
const production=require('../../Resources/Raw/uniform-production-estimate669.js');
function stock(method='average'){
 const f=fixture();
 f.db.schoolSupplies.push({id:'FABRIC-669',type:'supply',name:'Synthetic fabric',active:true});
 f.db.settings.inventoryManagement292.costingMethod=method;
 const movement=(quantity,unitCost,movementType='receipt')=>f.I.postMovement(f.db,f.actor,{itemType:'supply',itemId:'FABRIC-669',warehouseId:'W1',yearId:'Y1',quantity,unitCost,movementType,sourceType:'goodsReceipt292',sourceId:'QA669'});
 return {...f,movement};
}
function request(values={}){
 return {warehouseId:'W1',materials:[{itemId:'FABRIC-669',quantity:60}],pieces:100,sold:60,price:1500,labor:37000,overhead:3000,operating:5000,...values};
}
test('production estimate uses posted stock cost and expenses only the units expected to sell',()=>{
 const f=stock();f.movement(100,1000);
 const original=JSON.stringify(f.db);
 const {materials,method,...result}=production.estimate(f.db,f.actor,request());
 assert.deepEqual(result,{materialCost:60000,remainingRaw:40000,productionCost:100000,unitCost:1000,sales:90000,costOfSales:60000,remainingFinished:40000,remainingInventory:80000,grossProfit:30000,netProfit:25000,marginPercent:33.33,markupPercent:50});
 assert.equal(method,'average');
 assert.equal(materials.length,1);
 assert.equal(JSON.stringify(f.db),original);
});
test('FIFO consumes the earliest remaining receipt and preserves the other lots',()=>{
 const f=stock('fifo');f.movement(40,10);f.movement(60,20);f.movement(10,0,'issue');
 const result=production.estimate(f.db,f.actor,request({materials:[{itemId:'FABRIC-669',quantity:45}],labor:0,overhead:0,operating:0}));
 assert.equal(result.materialCost,600);
 assert.equal(result.remainingRaw,900);
});
test('production estimate rejects forbidden costs, legacy uncosted stock, excessive stock use and duplicate material lines',()=>{
 const f=stock();f.movement(100,1000);
 assert.throws(()=>production.estimate(f.db,{...f.actor,role:'tailor',isFullAdmin:false},request()),/صلاحية/);
 assert.throws(()=>production.estimate(f.db,{...f.actor,isFullAdmin:false,branchId:'OTHER'},request()),/المخزن/);
 assert.throws(()=>production.estimate(f.db,f.actor,request({materials:[{itemId:'FABRIC-669',quantity:101}]})),/الرصيد/);
 assert.throws(()=>production.estimate(f.db,f.actor,request({materials:[{itemId:'FABRIC-669',quantity:1},{itemId:'FABRIC-669',quantity:2}]})),/سطر واحد/);
 f.db.supplyMovements.push({supplyId:'FABRIC-669',warehouseId:'W1',quantity:2});
 assert.throws(()=>production.estimate(f.db,f.actor,request()),/لا يملك تكلفة/);
});
test('unsold production retains all factory cost and never divides by zero',()=>{
 const f=stock();f.movement(100,1000);
 const result=production.estimate(f.db,f.actor,request({sold:0}));
 assert.equal(result.costOfSales,0);
 assert.equal(result.remainingFinished,100000);
 assert.equal(result.marginPercent,null);
 assert.equal(result.markupPercent,null);
});

test('direct freight and packaging enter unit cost and target margin rounds up to the cent',()=>{
 const f=stock();f.movement(100,1000);
 const result=production.estimate(f.db,f.actor,request({freight:1200,packaging:800,targetMargin:33.33}));
 assert.equal(result.productionCost,102000);
 assert.equal(result.suggestedPrice,1529.93);
 assert.equal(result.costOfSales,61200);
 assert.equal(result.netProfit,23800);
 assert.throws(()=>production.estimate(f.db,f.actor,request({targetMargin:100})),/هامش/);
});

test('warehouse filter includes both transfer endpoints and excludes unrelated single warehouses',()=>{
 const {I}=stock();
 for(const row of [{warehouseId:'W1'},{fromId:'W1',toId:'W2'},{fromId:'W2',toId:'W1'}])assert.ok(I.inScope(row,{warehouseId:'W1'}));
 for(const row of [{warehouseId:'W2'},{fromId:'W3',toId:'W2'}])assert.equal(I.inScope(row,{warehouseId:'W1'}),false);
});

test('posted stock locks the valuation method while allowing unrelated settings',()=>{
 const f=stock('fifo');f.movement(100,1000);
 assert.throws(()=>f.I.saveSettings(f.db,f.actor,{costingMethod:'average'}),/تثبتت/);
 assert.equal(f.I.saveSettings(f.db,f.actor,{reorderLeadDays:3}).costingMethod,'fifo');
});
