'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const cycle=require('./cycle518.cjs');
const rules=require('../../Resources/Raw/local-business-rules512.js');
const delta=require('../../Resources/Raw/operation-delta250.js');

test('ten consecutive academic and financial closings preserve balances and audited history',async()=>{
 const validate=(before,after,changes)=>rules.check({before,after,changes,actor:before.users[0],compactValidation350:true,operationId:'QA-DECADE'});
 const {result}=await cycle.cycle({
  years:10,keepSnapshots:false,
  step(label,before,after,changes){
   const reply=validate(before,delta.apply(before,changes),changes);
   return reply.canonicalChanges.length?delta.apply(after,reply.canonicalChanges):after;
  },
  negative(label,before,after,changes){assert.throws(()=>validate(before,after,changes),label);}
 });
 assert.equal(result.postedClosings,10);
 assert.equal(result.uniqueEnrollmentCount,20);
 assert.equal(result.steps.length,87);
 if(process.env.SCHOOL_DECADE_REPORT)require('node:fs').writeFileSync(process.env.SCHOOL_DECADE_REPORT,JSON.stringify(result,null,2));
});
