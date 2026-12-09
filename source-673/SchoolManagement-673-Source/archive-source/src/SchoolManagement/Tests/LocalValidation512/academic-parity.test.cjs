'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../../Resources/Raw/operation-delta250.js');
const core=require('../../Resources/Raw/local-validation512-core.js').create({delta:D,rules:require('../../Resources/Raw/local-business-rules512.js')});
const {generate}=require('../AcademicSync510/cases510.cjs');
// The actual year wizard, class editor and durable planner generate these
// existing fixtures. Validate each local stage before any server ACK arrives.
test('offline checks retain new-year and curriculum repair510',async t=>{
 for(const item of (await generate()).cases)await t.test(item.name,()=>{
  let before=structuredClone(item.before),proof=null;
  const original=structuredClone(item.before);
  for(const stage of item.stages){
   let after=structuredClone(before);
   for(const operation of stage.operations)after=D.apply(after,operation.payload.changes);
   const immutable=structuredClone(after),actor=before.users[0];
   if(stage.accepted){const accepted=core.assertTransition(before,after,actor,{previousProof:proof,reason:stage.name});assert.equal(accepted.ok,true);proof=accepted.proof;before=after;}
   else assert.throws(()=>core.assertTransition(before,after,actor,{previousProof:proof,reason:stage.name}),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');
   assert.deepEqual(after,immutable);
  }
  assert.deepEqual(item.before,original);
 });
});
