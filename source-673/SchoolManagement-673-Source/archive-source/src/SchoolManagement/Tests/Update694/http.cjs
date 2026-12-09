'use strict';
const fs=require('node:fs'),{fixture,copy}=require('../Inventory495/harness.cjs');
const cases=[];
for(const mode of ['create','edit','missing audit','forged rights']){
 const f=fixture(),d=f.db,u=f.actor;
 d.v12.tenant??={};
 d.settings.schoolCode=d.v12.tenant.schoolId='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
 u.username='registrationadmin510';
 const grant={id:'WPERM-694',warehouseId:'W1',role:'storekeeper',rights:{view:true}};
 if(mode==='edit')f.I.warehousePermissionSave(d,u,grant);
 const before=copy(d);
 f.I.warehousePermissionSave(d,u,{...grant,rights:{view:true,viewCost:mode==='edit'}});
 if(mode==='missing audit')d.v12.operationLedger=before.v12.operationLedger;
 if(mode==='forged rights')d.warehousePermissions292.at(-1).rights.remove=true;
 const upgrade=mode==='create'?{baselineCode:'DOMAIN_GUARD_NOT_PORTED',baselineRejected:'warehouse permission missing guard',baselinePathPrefix:'حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: warehousePermissions292.',upgradeCapability:'inventoryCatalog495Version'}:{};
 cases.push({...upgrade,name:'warehouse '+mode,accepted:['create','edit'].includes(mode),input:f.packet(before,d),verifyTables:[['warehousePermissions292']]});
}
{
 const f=fixture(),db=f.db;db.v12.tenant??={};db.users[0].username='registrationadmin510';
 db.v12.tenant.schoolId=db.settings.schoolCode='SCH-REGISTRATION510-CURRENT-004';
 const before=copy(db);
 // Save legitimately on a second replica before its first stock movement arrives.
 db.bookPurchases=[];db.inventoryMovements292=[];db.supplyMovements=[];
 f.I.saveSettings(db,f.actor,{...f.I.policy(db),costingMethod:'fifo'});
 const changes=f.D.diff(before,db).filter(c=>!['bookPurchases','inventoryMovements292','supplyMovements'].includes(c.path[0]));
 before.inventoryMovements292=[{id:'RECEIPT-694',status:'posted',quantity:1,unitCost:100}];
 cases.push({name:'offline costing method change after server stock receipt',accepted:false,input:{before,after:f.D.apply(before,changes),changes},verifyTables:[['inventoryMovements292'],['inventoryPolicies292']]});
}
for(const mode of ['user grant','prior client edit']){
 const f=fixture(),db=f.db;db.users[0].username='registrationadmin510';
 db.users.push({id:'STORE-694',name:'Synthetic store employee',role:'storekeeper',active:true});
 db.v12.tenant??={};db.v12.tenant.schoolId=db.settings.schoolCode='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
 const input={warehouseId:'W1',userId:'STORE-694',rights:{view:true}};
 if(mode==='prior client edit')f.I.warehousePermissionSave(db,f.actor,input);
 const before=copy(db);
 f.I.warehousePermissionSave(db,f.actor,{...input,rights:{view:true,approve:true}});
 if(mode==='prior client edit'){
  const witness=db.v12.operationLedger.at(-1);
  witness.before=copy(witness.after);
 }
 cases.push({name:mode,accepted:true,input:f.packet(before,db),verifyTables:[['warehousePermissions292']]});
}
for(const mode of ['stock sale','competing offline sale','incorrect stock journal']){
 const f=fixture(),db=f.db;db.users[0].username='registrationadmin510';
 db.v12.tenant??={};db.v12.tenant.schoolId=db.settings.schoolCode='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
 const input={id:'SALE-UNIFORM694',yearId:'Y1',date:'2026-11-05',studentId:'S1',itemType:'supply',itemId:'U694',warehouseId:'W1',quantity:1,unitPrice:1500};
 db.schoolSupplies.push({id:input.itemId,type:'uniform',active:true,name:'Synthetic uniform',salePrice:1500});
 f.I.postMovement(db,f.actor,{...input,quantity:1,unitCost:1000,movementType:'receipt',sourceType:'goodsReceipt292',sourceId:'QA694'});
 const before=copy(db);f.I.createItemInvoice(db,f.actor,input);
 if(mode==='incorrect stock journal')db.v12.journalLines.at(-1).credit+=200;
 const packet=f.packet(before,db);
 if(mode==='competing offline sale')packet.before.inventoryReservations292.push({id:'OTHER-RES',itemType:'supply',itemId:'U694',warehouseId:'W1',status:'active',quantity:1});
 cases.push({name:mode,accepted:mode==='stock sale',input:packet,verifyTables:[['inventoryReservations292'],['invoices'],['v12','journalLines']]});
}
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
