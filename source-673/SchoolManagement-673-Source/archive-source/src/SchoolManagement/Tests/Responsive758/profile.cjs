'use strict';
const inventory=require('../../Resources/Raw/inventory-management292-core.js');
const transport=require('../../Resources/Raw/transport-management292-core.js');
const {createHash}=require('node:crypto');
const list=(length,make)=>Array.from({length},(_,i)=>make(i));
const db={
 schoolBooks:list(100,i=>({id:'B'+i})),schoolSupplies:list(300,i=>({id:'S'+i})),
 schoolWarehouses:list(4,i=>({id:'W'+i})),
 inventoryMovements292:list(20000,i=>({itemType:i%4?'supply':'book',itemId:i%4?'S'+(i%300):'B'+(i%100),warehouseId:'W'+(Math.floor(i/100)%4),status:'posted',signedQuantity:i%7?2:-1})),
 inventoryReservations292:list(5000,i=>({itemType:'supply',itemId:'S'+(i%300),warehouseId:'W'+(i%4),status:'active',quantity:1})),
 routes:list(200,i=>({id:'R'+i,busId:'V'+i,capacity:30})),
 buses:list(200,i=>({id:'V'+i,capacity:30})),
 transportAssignments:list(20000,i=>({routeId:'R'+(i%200),busId:'V'+(i%200),studentId:i}))
};
inventory.init(db);transport.init(db);
for(const [name,fn] of Object.entries({inventory:()=>inventory.forecast(db),transport:()=>transport.controlIssues(db)})){
 const start=performance.now(),out=fn(),elapsed=performance.now()-start;
 console.log(JSON.stringify({name,ms:Math.round(elapsed*10)/10,count:out.length,sha256:createHash('sha256').update(JSON.stringify(out)).digest('hex')}));
}
