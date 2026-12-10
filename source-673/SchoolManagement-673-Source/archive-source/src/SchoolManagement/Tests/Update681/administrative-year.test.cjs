'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fixtures=require('../Sync445/year-fixture.cjs'),ui=require('../Sync445/year-creation-ui-fixture.cjs');
const delta=require('../../Resources/Raw/operation-delta250.js'),rules=require('../../Resources/Raw/local-business-rules512.js');
for(const [action,target] of [['promote617','C2'],['stay','C1']]){
 test('school manager applies '+action+' without academic results',async()=>{
  const db=fixtures.fixture({withTarget:false});
  db.settings.usagePolicy617='financial-administrative';
  db.grades=[];db.monthlyAssessments=[];db.v12.gradeSubmissions=[];
  Object.assign(db.users.find(u=>u.id==='ADM'),{username:'school-manager-681',role:'manager',branchId:'',isFullAdmin:false});
  const before=(await ui.prepare(db)).after;
  const after=(await ui.create(before,{transitionAction:action,copyStructure449:true})).after;
  assert.ok(after.yearTransitions.length>0);
  assert.ok(after.yearTransitions.every(t=>t.action===action&&t.fromClassId==='C1'&&t.toClassId===target));
  assert.equal(after.grades.length,0);
  const changes=delta.diff(before,after);
  assert.equal(rules.check({before,after:delta.apply(before,changes),changes,actor:before.users.find(u=>u.id==='ADM'),compactValidation350:true,operationId:'QA681'}).ok,true);
 });
}
