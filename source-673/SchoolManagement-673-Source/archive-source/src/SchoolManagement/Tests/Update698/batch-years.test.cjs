const {test}=require('node:test'),assert=require('node:assert/strict');
const {batchSales}=require('../../Resources/Raw/uniform-production-estimate669');
const lots=[{id:'spring',quantity:3,totalCost:100},{id:'autumn',quantity:5,totalCost:100}];
function invoice(id,yearId,date,total,lot){return {id,yearId,date,total,source:'inventory292',items:[{batchReceipt697:lot,quantity:1}]};}
test('carry unsold pieces forward, report each invoice in its own year and conserve the last cent',()=>{
 const first=invoice(1,'old','2026-07-01',40,'spring'),second=invoice(2,'new','2026-09-01',35,'spring');
 const db={years:[{id:'old',start:'2025-09-01'},{id:'new',start:'2026-09-01'}],invoices:[first,second,{...second,id:3},{...second,id:4,cancelled:true},invoice(5,'new','2026-09-02',30,'autumn')]};
 const prev=batchSales(db,'old',lots).get('spring'),current=batchSales(db,'new',lots);
 assert.deepEqual([prev.periodUnits,prev.periodRevenue,prev.periodCost],[1,40,33.33]);
 assert.deepEqual([current.get('spring').periodUnits,current.get('spring').periodRevenue,current.get('spring').periodCost,current.get('spring').remaining],[2,70,66.67,0]);
 assert.equal(current.get('autumn').remaining,4);
});
