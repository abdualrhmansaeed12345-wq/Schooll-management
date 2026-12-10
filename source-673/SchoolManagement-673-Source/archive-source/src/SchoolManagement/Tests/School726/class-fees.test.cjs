'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../Resources/Raw/fee-settings292-core.js');
const user={id:'manager',role:'admin',active:true};
const tuition={name:'رسوم دراسية',feeType:'tuition',yearId:'y1',fromClassId:'1',toClassId:'3',term:'السنة كاملة',amount:100,dueDate:'2026-12-10',active:true};
function school(){
 return F.init({settings:{academicYearId:'y1'},years:[{id:'y1'},{id:'y2'}],
  classes:[1,2,3].map(i=>({id:String(i),name:'صف '+i,gradeOrder:i,yearId:'y1',branchId:'north'})).concat([{id:'old',yearId:'y2',gradeOrder:2},{id:'off',gradeOrder:2,active:false}])});
}
test('a range creates editable class items and matching individual audit and ledger images',()=>{
 const d=school(),items=F.saveClassRange(d,user,tuition);
 assert.deepEqual(items.map(x=>x.classId),['1','2','3']);
 assert.equal(d.feeRangePlans.length,0);
 for(const row of items){
  assert.ok(!('fromClassId' in row));const audit=d.v12.feeSettingsAudit292.find(x=>x.recordId===row.id);
  assert.deepEqual(audit.after,row);assert.equal(d.v12.operationLedger.find(x=>x.id===audit.id).recordId,row.id);
 }
 F.saveDefinition(d,user,{...items[1],amount:75});
 assert.deepEqual(d.feePlans.map(x=>x.amount),[100,75,100]);
 assert.throws(()=>F.saveDefinition(d,user,{...tuition,classId:'2',name:'اسم مختلف',serviceCode:'OTHER'}),/يوجد تعريف رسوم/);
 assert.ok(F.saveDefinition(d,user,{...tuition,classId:'2',name:'كتب',feeType:'books'}));
});
test('duplicate at the end cancels the entire batch and leaves historical invoices unmodified',()=>{
 const d=school();F.saveDefinition(d,user,{...tuition,classId:'3',term:'الفصل الأول'});
 d.invoices=[{id:'posted',amount:100}];const before=JSON.stringify(d);
 assert.throws(()=>F.saveClassRange(d,user,tuition),/يوجد تعريف رسوم/);assert.equal(JSON.stringify(d),before);
});
test('historical ranges prevent overlap, inactive duplicates cannot be reactivated',()=>{
 const d=school(),old=F.saveDefinition(d,user,tuition,true);
 assert.throws(()=>F.saveDefinition(d,user,{...tuition,classId:'2'}),/يوجد تعريف رسوم/);
 F.setActive(d,user,'feeRangePlans',old.id,false);
 F.saveClassRange(d,user,tuition);
 assert.throws(()=>F.setActive(d,user,'feeRangePlans',old.id,true),/يوجد تعريف رسوم/);
 assert.equal(d.feeRangePlans[0].active,false);
});
