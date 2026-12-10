'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {fixture,copy}=require('../Inventory495/harness.cjs');
const delta=require('../../Resources/Raw/operation-delta250.js');
const rules=require('../../Resources/Raw/local-business-rules512.js');
const validator=require('../../Resources/Raw/local-validation512-core.js').create({delta,rules});
const stamp='2026-11-05T02:00:00.000Z';
function setup(options){
 const f=fixture(options);f.actor.username='stock716';
 f.db.v12.schoolLicenseUsage={version:2,schoolId:f.db.settings.schoolCode,licenseId:'',trialUsed:7,licenseUsed:0,history:[]};
 f.db.v12.operationCount=6;
 return f;
}
function item(f,id='ITEM716'){
 return f.I.itemSave(f.db,f.actor,{id,name:'قميص المدرسة',sku:id,type:'uniform',salePrice:100});
}
function check(f,before,options={}){
 return validator.assertTransition(before,f.db,f.actor,{reason:'حفظ تعريفات المخزون',...options});
}
test('a stock item saves alongside the exact shared usage total and both wire groups pass the original rules',()=>{
 const f=setup({actor:{role:'storekeeper',isFullAdmin:false}}),before=copy(f.db);
 item(f);f.db.v12.operationCount=7;
 assert.throws(()=>rules.check(f.packet(before,f.db)),/v12\.operationCount/);
 const first=check(f,before);assert.equal(first.ok,true);
 const changes=f.D.diff(before,f.db),groups=f.B.batches(changes,f.db);
 let applied=before;
 assert.ok(groups.length>=2);
 for(const group of groups){
  const after=f.D.apply(applied,group);
  f.validate({...f.packet(applied,after),changes:group});applied=after;
 }
 assert.equal(applied.v12.operationCount,7);
 assert.equal(applied.schoolSupplies.filter(row=>row.id==='ITEM716').length,1);
 assert.deepEqual(applied.inventoryMovements292,before.inventoryMovements292);
 assert.deepEqual(applied.warehousePermissions292,before.warehousePermissions292);
 const retry=check(f,copy(f.db),{previousProof:first.proof});assert.equal(retry.count,0);
 const prior=copy(f.db);
 f.I.itemSave(f.db,f.actor,{...f.db.schoolSupplies.find(r=>r.id==='ITEM716'),salePrice:120});
 assert.equal(check(f,prior,{previousProof:retry.proof}).ok,true);
 assert.equal(f.db.schoolSupplies.filter(row=>row.id==='ITEM716').length,1);
 assert.deepEqual(f.db.v12.schoolLicenseUsage,before.v12.schoolLicenseUsage);
});
test('a missing legacy counter initializes to zero and a measuring unit retains its single audit entry',()=>{
 const f=setup();delete f.db.v12.schoolLicenseUsage;delete f.db.v12.operationCount;
 const before=copy(f.db);f.I.referenceSave(f.db,f.actor,'unit',{id:'UNIT716',name:'علبة اختبار',code:'U716'});f.db.v12.operationCount=0;
 assert.equal(check(f,before).ok,true);
 assert.equal(f.db.v12.operationLedger.filter(r=>r.recordId==='UNIT716').length,1);
});
test('the first item can initialize the operation ledger and append one genuine witness in the same save',()=>{
 for(const reconcile of [false,true]){
  const f=setup({actor:{role:'storekeeper',isFullAdmin:false}});delete f.db.v12.operationLedger;
  if(!reconcile)f.db.v12.operationCount=7;
  const before=copy(f.db);item(f);f.db.v12.operationCount=7;
  assert.equal(check(f,before).ok,true);
  assert.equal(f.db.v12.operationLedger.length,1);assert.equal(f.db.v12.operationLedger[0].recordId,'ITEM716');
  const tampered=copy(f.db.v12.operationLedger[0]);tampered.id='rogue';tampered.recordId='another-item';
  f.db.v12.operationLedger.unshift(tampered);assert.throws(()=>check(f,before));
 }
});
test('an inventory definition cannot carry a new total unsupported by the stored school usage',()=>{
 const f=setup(),before=copy(f.db);item(f);
 for(const value of [0,5,8,'7',-1,7.5]){f.db.v12.operationCount=value;assert.throws(()=>check(f,before));}
});
test('an untouched license history is preserved and a catalog definition cannot charge a new operation',()=>{
 const f=setup(),usage=f.db.v12.schoolLicenseUsage;
 usage.licenseId='epoch-1';usage.trialUsed=80;usage.licenseUsed=7;
 usage.history=Array.from({length:80},(_,i)=>({id:'USE-'+String(80-i).padStart(32,'0'),action:'إضافة طالب'}));f.db.v12.operationCount=86;
 const before=copy(f.db);item(f);f.db.v12.operationCount=87;
 assert.equal(check(f,before).ok,true);const valid=copy(f.db);
 for(const change of [u=>u.history.pop(),u=>u.history[0].action='changed',u=>u.licenseId='other',u=>u.schoolId='other',
  u=>{u.trialUsed++;f.db.v12.operationCount++;},u=>{u.trialUsed--;u.licenseUsed++;}]){
  f.db=copy(valid);change(f.db.v12.schoolLicenseUsage);assert.throws(()=>check(f,before));
 }
});
function firstUse(mode,options={}){
 const f=setup(options),usage={version:2,schoolId:f.db.settings.schoolCode,licenseId:'',trialUsed:0,licenseUsed:0,history:[],updatedAt:stamp};
 delete f.db.v12.operationCount;
 if(mode==='bind')f.db.v12.schoolLicenseUsage={...usage,schoolId:''};else delete f.db.v12.schoolLicenseUsage;
 const before=copy(f.db);item(f);f.db.v12.operationCount=0;f.db.v12.schoolLicenseUsage=usage;
 return {f,before};
}
test('a new school administrator can initialize or bind its unused zero marker when saving an item',()=>{
 for(const mode of ['new','bind']){
  const {f,before}=firstUse(mode);assert.equal(check(f,before).ok,true);
  assert.equal(f.db.v12.schoolLicenseUsage.history.length,0);
 }
});
test('initialization cannot change entitlement, a used counter, another school, or the saved role',()=>{
 for(const mode of ['new','bind']){
  for(const mutate of [(a,b)=>a.v12.schoolLicenseUsage.schoolId='other',a=>a.v12.schoolLicenseUsage.extra=true,(_,b)=>b.v12.operationCount=1,
    (_,b)=>b.v12.schoolLicense={code:'existing'},(_,b)=>{b.users[0].role='storekeeper';b.users[0].isFullAdmin=false;},(_,b)=>b.users[0].active=false,(_,b)=>b.users[0].disabled=true]){
   const {f,before}=firstUse(mode);mutate(f.db,before);assert.throws(()=>check(f,before));
  }
 }
});
test('a correct counter never authorizes a movement, financial document, old audit edit or permission change',()=>{
 const f=setup({actor:{role:'storekeeper',isFullAdmin:false}}),before=copy(f.db);item(f);f.db.v12.operationCount=7;const valid=copy(f.db);
 for(const modify of [d=>d.inventoryMovements292.push({id:'M716',quantity:2}),d=>d.invoices.push({id:'INV716'}),d=>d.warehousePermissions292.push({id:'P716',rights:{approve:true}}),d=>d.users[0].isFullAdmin=true,d=>d.v12.schoolLicense={code:'changed'},d=>d.v12.operationLedger.at(-1).userId='other']){
  f.db=copy(valid);modify(f.db);assert.throws(()=>check(f,before));
 }
});
