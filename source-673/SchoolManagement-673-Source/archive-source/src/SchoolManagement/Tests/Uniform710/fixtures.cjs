'use strict';
const assert=require('node:assert/strict');
const {scenario}=require('../Update708/accounting-fixture.cjs'),{fixture,copy}=require('../Update708/uniform-fixture.cjs');
function examples(school){
 const ready=()=>scenario('readyPurchase',school),manufactured=()=>scenario('manufactured',school);
 const stocking=f=>{f.rawPurchase();f.rawReceipt();};
 const gift=f=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id:'GIFT710',studentId:'S2',invoiceId:'',freeDelivery:true,reason:'منحة ملابس مدرسية'});
 const raw=f=>{f.rawPurchase();f.rawReceipt();f.db.staff.push({id:'STAFF710',name:'Internal tailor',active:true});};
 const issue=f=>f.I.custodyMove585(f.db,f.actor,{supplyId:'FAB708',warehouseId:'W1',quantity:-100,staffId:'STAFF710',production672:{reference:'BATCH-710',productId:f.itemId,staffId:'STAFF710',agreement:{pieces:10,labor:0}}});
 const sku=f=>f.db.schoolSupplies.push({id:'SKU710',name:'طقم إضافي',salePrice:200,type:'uniform',uniformSupplyMode671:'readyPurchase',active:true});
 const line={type:'inventory',catalogUniform710:true,itemId:'SKU710',quantity:2,unitPrice:200,warehouseId:'W1'};
 const bill=f=>{const inv=f.E.invoice(f.db,f.actor,{id:'MIXED710',studentId:'S2',classId:'C1',date:'2026-11-05',term:'السنة كاملة',items:[{type:'fee',feePlanId:f.fee.id,quantity:1,unitPrice:1500},line]});return inv;};
 return [
  {name:'grade-policy-create',make:()=>fixture('readyPurchase',school),act:f=>f.policy()},
  {name:'grade-policy-edit',make:ready,act:f=>f.U.save(f.db,f.actor,{gradeId:'LEVEL1',price:1600,components:['قميص','بنطال','سترة'],uniformSupplyMode671:'manufactured'})},
  {name:'linked-student-invoice',make:ready,prepare:sku,act:bill,check:(f,r)=>{assert.equal(r.total,1900);assert.equal(f.I.balance(f.db,'supply','SKU710','W1'),0);assert.equal(r.source,'erp');assert.equal(f.db.v12.journalEntries.filter(j=>j.sourceType==='invoice'&&j.sourceId===r.id).length,1);}},
  {name:'grade-uniform-gift',make:ready,prepare:stocking,act:gift,check:(f,r)=>{assert.equal(r.uniformAccounting708.totalCost,150);assert.equal(r.invoiceId,'');assert.equal(f.stages().cogs,0);assert.equal(f.net('1104-BOOKS'),1350);}},
  {name:'gift-return',make:ready,prepare:f=>{stocking(f);gift(f);},act:f=>f.I.returnStudentItem(f.db,f.actor,'GIFT710',{reason:'إعادة الطقم إلى المخزن'}),check:f=>{assert.equal(f.net('5102-GENERAL'),0);assert.equal(f.I.balance(f.db,'supply',f.itemId,'W1'),10);}},
  {name:'internal-issue',make:manufactured,prepare:raw,act:issue,check:f=>assert.equal(f.stages().wip,1000)},
  {name:'internal-finish',make:manufactured,prepare:f=>{raw(f);issue(f);},act:f=>f.I.receipt697(f.db,f.actor,{sourceType:'uniformBatch697',sourceId:'BATCH-710',itemId:f.itemId,warehouseId:'W1',quantity:10,receipt697:{labor:0}}),check:f=>{assert.equal(f.stages().finished,1000);assert.equal(f.stages().wip,0);assert.equal(f.db.bookPurchases.length,1);}},
  {name:'original-unvalued-receipt',make:manufactured,prepare:f=>f.rawPurchase(),act:f=>f.I.receipt697(f.db,f.actor,{sourceType:'fabricPurchase697',sourceId:'RAW-P708',itemId:'FAB708',warehouseId:'W1',receipt697:{lineIndex:0,factor:1}}),check:f=>assert.equal(f.I.balance(f.db,'supply','FAB708','W1'),100)},
  {name:'gift-ledger-mismatch',make:ready,prepare:stocking,act:gift,damage:f=>{const journal=f.db.v12.journalEntries.find(j=>j.sourceType==='uniformStock708-gift');f.db.v12.journalLines.find(l=>l.journalId===journal.id&&l.debit>0).debit+=1;}},
  {name:'catalog-price-mismatch',make:ready,prepare:sku,act:bill,damage:f=>{f.db.invoices.at(-1).items.at(-1).warehouseId='W2';}}
 ];
}
function perform(c){
 const f=c.make();f.actor.username='registrationadmin510';c.prepare?.(f);
 const before=copy(f.db),result=c.act(f);c.check?.(f,result);
 if(c.damage)c.damage(f);
 const input=f.h.packet(before,f.db);
 if(c.damage)assert.throws(()=>f.h.validate(input));else{
  f.h.validate(input);const groups=f.h.B.batches(input.changes,f.db,1).filter(g=>g.some(ch=>!ch.ensureCollection));assert.equal(groups.length,1,c.name+' must queue as one bundle');
  f.h.validate({...input,changes:groups[0],after:f.h.D.apply(before,groups[0]),compactValidation350:true});
 }
 return {f,input,result};
}
module.exports={examples,perform,copy};
