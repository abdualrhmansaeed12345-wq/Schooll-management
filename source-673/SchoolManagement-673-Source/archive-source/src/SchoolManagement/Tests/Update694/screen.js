(async()=>{
 const db=await (await fetch('data.json')).json(),user=db.users[0],I=SchoolInventoryManagement292Core;
 const grant={id:'WPERM-694',warehouseId:'W1',role:'storekeeper',rights:{view:true}};
 I.warehousePermissionSave(db,user,grant);
 I.warehousePermissionSave(db,user,{...grant,rights:{view:true,viewCost:true}});
 if(db.warehousePermissions292.length!==1||db.v12.operationLedger.at(-1).before.rights.viewCost!==false)throw Error('Warehouse grant history');
 if(I.inScope({warehouseId:'W2'},{warehouseId:'W1'}))throw Error('Warehouse filter');
 db.schoolSupplies.push({id:'FAB',type:'supply',active:true,name:'fabric'});
 I.postMovement(db,user,{itemType:'supply',itemId:'FAB',warehouseId:'W1',yearId:'Y1',quantity:100,unitCost:1000,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'QA694'});
 let locked=false;
 try{I.saveSettings(db,user,{costingMethod:'fifo'});}catch(error){locked=error.message.includes('تثبتت');}
 if(!locked)throw Error('Posted stock costing method');
 const result=SchoolUniformProductionEstimate669.estimate(db,user,{materials:[{itemId:'FAB',quantity:60}],warehouseId:'W1',pieces:100,sold:60,price:1500,labor:37000,packaging:1000,freight:2000,operating:5000,targetMargin:30});
 if(result.productionCost!==100000||result.remainingInventory!==80000||result.netProfit!==25000||result.suggestedPrice!==1428.58)throw Error(JSON.stringify(result));
 const input={id:'SALE694',yearId:'Y1',date:'2026-11-05',studentId:'S1',itemType:'supply',itemId:'FAB',warehouseId:'W1',quantity:100,unitPrice:1500};
 const invoice=I.createItemInvoice(db,user,input);
 if(I.createItemInvoice(db,user,input)!==invoice||db.inventoryReservations292.filter(r=>r.sourceId===invoice.id).length!==1)throw Error('Repeated last stock sale');
 await fetch('/result',{method:'POST',body:'PASS warehouse grant history, scoped inventory, costs, target margin and idempotent sale'});
})().catch(e=>fetch('/result',{method:'POST',body:'FAIL '+e.stack}));
