'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{fixture,copy}=require('./uniform-fixture.cjs'),{scenario}=require('./accounting-fixture.cjs');
const cases=[],verifyTables=[['schoolSupplies'],['feePlans'],['invoices'],['bookPurchases'],['financialVouchers'],['inventoryMovements292'],['supplyMovements'],['inventoryReservations292'],['studentItemDeliveries292'],['v12','operationLedger'],['v12','journalEntries'],['v12','journalLines']];
const school=()=> 'SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
function add(name,f,run,damage){f.actor.username='registrationadmin510';const before=copy(f.db),result=run();if(damage)damage(f.db);const input=f.h.packet(before,f.db);if(!damage){try{f.h.validate(input);}catch(e){throw Error(name+': '+e.message);}}else assert.throws(()=>f.h.validate(input));cases.push({name:'uniform708.'+name,accepted:!damage,input,verifyTables});return result;}
for(const mode of ['manufactured','readyPurchase'])for(const action of ['policy','fee','invoice']){
 const f=fixture(mode,school());f.actor.username='registrationadmin510';
 if(action!=='policy'){f.saved=f.policy();f.itemId=f.saved.parent.id;}
 if(action==='invoice')f.fee=f.link();
 add(mode+'.'+action,f,action==='policy'?f.policy:action==='fee'?f.link:f.bill);
}
function operations(f){const {db,I,F,actor}=f;let stockInvoice;
 const delivery=()=>({...f.delivery(),id:'DELIVERY708-PART1',studentId:'S2',invoiceId:stockInvoice.id});
 return [
  ['fabric.purchase',f.rawPurchase],['fabric.receipt.capitalized',f.rawReceipt],['material.issue.wip',f.issue],
  ['tailor.contract.before.finish',()=>f.purchase=f.cost()],
  ['school.funding',()=>F.post(db,actor,{id:'FUND708',number:'R708-F',type:'receipt',date:'2026-11-05',method:'cash',accountId:'CASH1',amount:200,currency:'YER',partyName:'Synthetic school funding',description:'Synthetic cash funding'})],
  ['tailor.advance.200',f.payment],['production.finish.10',f.finish],
  ['sale.reserves.two.only',()=>stockInvoice=I.createItemInvoice(db,actor,{id:'SCHOOL-STOCK708',date:'2026-11-05',studentId:'S2',itemType:'supply',itemId:f.itemId,warehouseId:'W1',quantity:2,unitPrice:250,batchReceipt697:db.inventoryMovements292.find(r=>r.sourceType==='uniformBatch697').id},F)],
  ['deliver.first.of.two',()=>I.deliverStudentItem(db,actor,delivery())],
  ['deliver.remaining.one',()=>I.deliverStudentItem(db,actor,{...delivery(),id:'DELIVERY708-PART2'})],
  ['return.one.of.two',()=>I.returnStudentItem(db,actor,'DELIVERY708-PART1',{reason:'Synthetic return one complete receipt'})]
 ];
}
for(let target=0;target<11;target++){
 const f=scenario('manufactured',school());f.actor.username='registrationadmin510';const steps=operations(f);
 for(const [,run] of steps.slice(0,target))run();const [name,run]=steps[target];add(name,f,run);
}
for(const step of ['receipt','delivery']){
 const f=scenario('readyPurchase',school());f.rawPurchase();if(step==='delivery')f.rawReceipt();add('ready.'+step,f,step==='receipt'?f.rawReceipt:()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery()));
}
for(const kind of ['missing.journal','forged.cost','forged.contract']){
 const t=scenario('manufactured',school());t.rawPurchase();t.rawReceipt();
 if(kind==='forged.contract'){t.issue();add(kind,t,t.cost,d=>{d.bookPurchases.at(-1).uniformProduction708.labor+=1;});continue;}
 t.issue();t.purchase=t.cost();t.finish();
 add(kind,t,()=>t.I.deliverStudentItem(t.db,t.actor,t.delivery()),d=>{if(kind==='missing.journal'){const entry=d.v12.journalEntries.find(j=>j.sourceType==='uniformStock708-delivery');d.v12.journalEntries=d.v12.journalEntries.filter(j=>j!==entry);d.v12.journalLines=d.v12.journalLines.filter(l=>l.journalId!==entry.id);}else d.v12.journalLines.find(l=>l.id.startsWith('JF-uniformStock708-delivery-')&&l.debit>0).debit+=1;});
}
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
console.log('uniform708 HTTP cases: '+cases.length);
