'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const S=process.env.SCHOOL_REVIEW518_ROOT||path.resolve(__dirname,'../..'),B=require(path.join(S,'Resources/Raw/local-business-rules512.js')),D=require(path.join(S,'Resources/Raw/operation-delta250.js')),C=require('./cycle518.cjs');
const run=(before,after,changes)=>B.check({before,after,changes,actor:before.users[0],compactValidation350:true,operationId:'SYNTHETIC-CYCLE518'});
test('three strict academic years preserve balances and original history across actual wizard, promotion, close, reopen and reclose',async()=>{
 const proofs=[];
 const {result}=await C.cycle({step:async(label,before,after,changes)=>{const wire=D.apply(before,changes);if(label.includes('year2 create'))proofs.push({before:structuredClone(before),after:structuredClone(wire),changes:structuredClone(changes)});const reply=run(before,wire,changes);return reply.canonicalChanges?.length?D.apply(after,reply.canonicalChanges):after;},negative:async(label,before,after,changes)=>assert.throws(()=>run(before,after,changes),label)});
 assert.equal(result.completedAcademicYears,3);assert.equal(result.postedClosings,3);assert.equal(result.uniqueEnrollmentCount,6);assert.equal(result.steps.length,24);assert(result.assertions>=130);assert.equal(proofs.length,1);
 const item=proofs[0],original=structuredClone(item.before),after=structuredClone(item.after);
 assert.equal(item.before.v12.notifications.find(x=>x.id==='YEAR-OPEN312-2')?.updatedAt,undefined);
 assert.equal(item.after.v12.notifications.find(x=>x.id==='YEAR-OPEN312-2')?.updatedAt,undefined);
 const forged=structuredClone(after);forged.invoices[0].total+=77;assert.throws(()=>run(original,forged,D.diff(original,forged)));
 const missing=structuredClone(after);const y=missing.years.find(x=>String(x.id)==='3');delete y.createdAt;assert.throws(()=>run(original,missing,D.diff(original,missing)));
 const wrongActor={...original.users[0],id:'MISSING518'};assert.throws(()=>B.check({before:original,after,changes:item.changes,actor:wrongActor,compactValidation350:true}));
 if(process.env.SCHOOL_CYCLE518_REPORT)fs.writeFileSync(process.env.SCHOOL_CYCLE518_REPORT,JSON.stringify({...result,localBusinessGuardPassed:true,negativeFinancialAndActorChecks:true},null,2));
});
