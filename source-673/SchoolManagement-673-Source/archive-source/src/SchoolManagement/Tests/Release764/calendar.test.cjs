'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const H=require('../SyncPeriods448/ui-periods-harness.cjs'),B=require('../../Resources/Raw/operation-batch305.js');
for(const failSave of [false,true])test('calendar '+(failSave?'rollback':'commit')+' never edits an unrelated roster or leaves a write flag',async()=>{
 const h=H.harness448({failSave}),d=h.db;
 assert(d.students.length>0);delete d.guardians;delete d.students[0].fullName;
 h.before=H.copy(d);
 let runs=0;const reconcile=h.ctx.SchoolStudentConsistency.reconcile;
 h.ctx.SchoolStudentConsistency.reconcile=function(...args){runs++;return reconcile.apply(this,args)};
 const result=await h.save();
 assert.equal(runs,0);assert.deepEqual(H.copy(d.students),h.before.students);assert(!Object.hasOwn(d,'guardians'));
 assert.equal(h.ctx.SchoolSettings.writingCalendar764(d,'حفظ إعدادات المدرسة — calendar'),false);
 if(failSave){assert(result.error);assert.equal(result.saveCount,0);}
 else{
  assert.equal(result.error,null);assert.equal(result.saveCount,1);
  const p=H.packet448(h.ctx,h.before,result.saved,'calendar-764');
  assert.equal(H.validate448(h.ctx,p).accepted,true);
  assert.equal(B.batches(p.changes,p.after).length,1);
  assert(!p.changes.some(c=>['students','guardians'].includes(c.path[0])));
 }
 h.ctx.schoolV8Persist('تعديل طالب');
 assert.equal(runs,1);assert.equal(d.students[0].fullName,d.students[0].name);
});
