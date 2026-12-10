'use strict';
// Reference expectation for the one post-validation notice in the import+attendance case.
const assert=require('node:assert/strict'),N=require('../SyncPeriods448/ui-periods-harness.cjs');
module.exports=function({before,after,actual,actor,changes,operationId,day,requestStartedAt,requestFinishedAt,D}){
 const ids=new Set((after.v12?.notifications||[]).map(n=>String(n.id)));
 const added=(actual.v12?.notifications||[]).filter(n=>!ids.has(String(n.id)));
 assert.equal(added.length,1,'The server creates exactly one new grouped workflow notice');
 const createdAt=added[0].createdAt,clock=Date.parse(createdAt);
 assert(Number.isFinite(clock)&&new Date(clock).toISOString()===createdAt,'Canonical notice uses a valid UTC timestamp');
 assert(Number.isFinite(requestStartedAt)&&Number.isFinite(requestFinishedAt)&&requestStartedAt<=requestFinishedAt&&clock>=requestStartedAt&&clock<=requestFinishedAt,'Canonical notice timestamp is inside the final real HTTP request interval');
 const c=N.context448();
 c.Date=class ReferenceDate491 extends Date{constructor(...args){super(...(args.length?args:[clock]));}static now(){return clock;}};
 c.SchoolPortalCore.today=()=>day;
 const result=c.SchoolNativeApi337.validate({before:N.copy(before),after:N.copy(after),actor:N.copy(actor),changes:N.copy(changes),operationId,compactValidation350:true});
 const canonicalChanges350=N.copy(result.canonicalChanges350);
 assert.equal(canonicalChanges350.length,1,'The official validator produces exactly one canonical change');
 const one=canonicalChanges350[0];
 assert.deepEqual(one.path.slice(0,2),['v12','notifications']);
 assert.equal(one.beforeExists,false);assert.equal(one.afterExists,true);
 assert.equal(one.after.type,'grade_workflow');assert.equal(one.after.gradeApproval416,true);assert.equal(one.after.workflowAction326,'approve');
 // Only the checked clock instant came from the server. The full record and
 // every business value are recomputed by the unchanged official validator.
 const expected=D.apply(N.copy(after),canonicalChanges350);
 assert.equal(D.diff(expected,actual).length,0,'Full independently derived business image including every notification field matches B');
 return {expected,canonicalChanges350,clock:{requestStartedAt:new Date(requestStartedAt).toISOString(),requestFinishedAt:new Date(requestFinishedAt).toISOString(),createdAt,insideFinalRequest:true}};
};
