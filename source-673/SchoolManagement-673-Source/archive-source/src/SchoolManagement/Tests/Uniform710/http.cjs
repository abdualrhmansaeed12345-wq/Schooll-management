'use strict';
const fs=require('node:fs'),{examples,perform}=require('./fixtures.cjs');
const verifyTables=[['schoolSupplies'],['invoices'],['bookPurchases'],['inventoryMovements292'],['supplyMovements'],['studentItemDeliveries292'],['v12','operationLedger'],['v12','journalEntries'],['v12','journalLines']];
const cases=examples('').map((_,i)=>{
 const c=examples('SCH-REGISTRATION510-CURRENT-'+String(i).padStart(3,'0'))[i],{input}=perform(c);
 return {name:'uniform710.'+c.name,accepted:!c.damage,input,verifyTables};
});
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
