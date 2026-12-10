'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {ready}=require('../Uniform734/fixtures.cjs');
const code=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/query326.js'),'utf8');
function query(f){
 const window={db:f.db,currentUser:f.actor,SchoolErpCore:f.E,SchoolInventoryManagement292Core:f.I,
  addEventListener(){},document:{addEventListener(){}}};
 vm.runInNewContext(code,{window,console,setTimeout,clearTimeout,Intl,Map,Set,JSON,Date},{filename:'query326.js'});
 return options=>window.SchoolQuery326.view349({purpose:'inventoryCatalog326',collection:'schoolBooks',itemType:'supply',warehouseId:'W1',...options});
}
test('catalog live view hides empty policy before calculating totals and pages',async()=>{
 const f=ready('SCH-POLICY-CATALOG735');f.sku('KIT22','22');f.sku('KIT24','24');
 const page=query(f),first=await page({limit:1,offset:0}),second=await page({limit:1,offset:1});
 assert.equal(first.total,2);assert.equal(second.total,2);
 assert.equal(first.rows.length,1);assert.equal(second.rows.length,1);
 assert.deepEqual([first.rows[0].id,second.rows[0].id].sort(),['KIT22','KIT24']);
 assert.equal(first.physicalTotal,0);assert.equal(first.availableTotal,0);
 assert.equal(f.db.schoolSupplies.some(r=>r.id===f.itemId),true,'fee policy storage is retained');
});
test('catalog live view retains positive legacy policy stock and its value',async()=>{
 const f=ready('SCH-POLICY-HISTORY735');
 // Synthetic persisted history: the fix must not hide balances recorded by old clients.
 f.db.inventoryMovements292.push({id:'LEGACY-MOV',itemType:'supply',itemId:f.itemId,warehouseId:'W1',
  movementType:'receipt',quantity:2,signedQuantity:2,direction:1,unitCost:100,totalCost:200,status:'posted',active:true});
 const result=await query(f)({});
 assert.equal(result.total,1);assert.equal(result.rows[0].id,f.itemId);
 assert.equal(result.physicalTotal,2);assert.equal(result.availableTotal,2);
 assert.equal(f.I.valuation(f.db,{warehouseId:'W1'},f.actor).items.find(r=>r.itemId===f.itemId).value,200);
});
