'use strict';
// Invoked only by the separately owned loopback PostgreSQL/API fixture.
// This module starts/stops no process and obtains no endpoint or credentials.
const assert=require('node:assert/strict'),F=require('./Backend452-fixtures.cjs'),J=require('../SyncIntake450/fixtures.cjs');
const clone=x=>structuredClone(x);
async function run({seed,post,runJournal,note}){
 for(const fn of [seed,post,runJournal,note])assert.equal(typeof fn,'function');
 const summaries=[];
 for(const action of ['create','edit','disable']){
  const value=F.floorFixture(action),s=await seed(value.before,'floor452-'+action),proof=await runJournal(s,F.D.apply(s.database,value.changes));
  const expected=value.after.floorAssignments[0],actual=proof.received.floorAssignments.find(r=>r.id===expected.id);
  for(const field of ['floor','staffId','classIds','active','yearId'])assert.deepEqual(actual[field],expected[field]);
  note('floor452 '+action+' reaches second device with exact class/staff/year scope');summaries.push(proof.record);
 }
 for(const history of [0,1000]){
  const value=F.salaryFixture(history),s=await seed(value.input.before,'salary452-'+history),proof=await runJournal(s,F.D.apply(s.database,value.input.changes));
  const cash=require('../../Resources/Raw/finance-core.js').balance(proof.received,'CASH');assert.equal(cash,1000000+history-200);
  assert.equal(proof.received.financialVouchers.length,2);assert.equal(proof.received.salaryTransactions.length,2);assert.equal(proof.received.v12.journalEntries.length,history+2);
  for(const old of value.input.before.v12.journalEntries)assert.deepEqual(proof.received.v12.journalEntries.find(r=>r.id===old.id),old);
  note('salary452 '+history+' retains every old journal and exact paid cash after Applied retry');summaries.push(proof.record);
 }
 const selected=F.negativeCases({salaryStaffCount:1}).filter(c=>['floor_missing_staff','floor_missing_class','floor_duplicate_active','floor_closed_year','salary_closed_year','salary_insufficient_balance','salary_imbalance'].includes(c.name));
 const context=J.context();
 async function operations(s,after){return(await J.journal(context,s.database,after,s.first.auth,s.revision)).operations.map(context.SchoolSyncAck317.wireOperation);}
 for(const value of selected){
  const s=await seed(value.input.before,'negative452-'+value.name),ops=await operations(s,F.D.apply(s.database,value.input.changes));assert(ops.length);
  const replies=[];for(let i=0;i<ops.length;i+=20)replies.push((await post({...s.first.auth,action:'sync_push',operations:ops.slice(i,i+20)},value.name+' expected rejection')).body);
  const financial=ops.filter(op=>op.payload.changes.some(c=>['floorAssignments','financialVouchers'].includes(c.path[0]))),rejected=replies.flatMap(r=>r.rejectedOperations||[]);
  assert(financial.length&&financial.every(op=>rejected.some(r=>r.operationId===op.operationId)));
  const status=(await post({...s.first.auth,action:'sync_status',operationIds:financial.map(o=>o.operationId)},value.name+' failed originals')).body;
  for(const op of financial)assert(status.operations.some(r=>r.operationId===op.operationId&&r.payloadHash===op.payloadHash&&r.phase==='Failed'&&r.status!=='Applied'));
  const pull=(await post({...s.second.auth,action:'sync_pull',after:s.revision},value.name+' unchanged business records')).body;assert.equal(pull.ok,true);const after=F.D.apply(s.database,pull.changes);
  for(const key of ['floorAssignments','financialVouchers','expenses','salaryTransactions'])assert.deepEqual(after[key],s.database[key]);
  assert.deepEqual(after.v12.journalEntries,s.database.v12.journalEntries);assert.deepEqual(after.v12.journalLines,s.database.v12.journalLines);
  note(value.name+' has durable Failed identity/hash and zero floor/financial effect');
 }
 {
  const original=F.floorFixture(),s=await seed(original.before,'floor452-rejected-neighbor'),bad=F.D.apply(s.database,original.changes),good=F.D.apply(s.database,original.changes);
  bad.floorAssignments[0].id='FLOOR-BAD452';bad.floorAssignments[0].staffId='OTHER-SCHOOL-STAFF';
  const badOps=await operations(s,bad),goodOps=await operations(s,good);assert.equal(badOps.length,1);assert.equal(goodOps.length,1);
  const response=(await post({...s.first.auth,action:'sync_push',operations:[badOps[0],goodOps[0]]},'floor452 failed neighbor then valid assignment')).body;
  assert(response.rejectedOperations.some(r=>r.operationId===badOps[0].operationId&&r.errorCode==='BUSINESS_RULE_REJECTED'));assert(response.acknowledgedOperationIds.includes(goodOps[0].operationId));
  const pull=(await post({...s.second.auth,action:'sync_pull',after:s.revision},'floor452 neighbor independent pull')).body,after=F.D.apply(s.database,pull.changes);
  assert.equal(after.floorAssignments.length,1);assert.equal(after.floorAssignments[0].id,'FLOOR-1');
  const again=(await post({...s.first.auth,action:'sync_push',operations:[badOps[0],goodOps[0]]},'floor452 exact neighbor replay')).body;assert(again.acknowledgedOperationIds.includes(goodOps[0].operationId));
  const tail=(await post({...s.second.auth,action:'sync_pull',after:pull.revision},'floor452 replay adds no effect')).body;assert.equal(tail.revision,pull.revision);assert.equal(tail.changes.length,0);
  note('rejected floor operation never blocks its valid neighbor or duplicates Applied replay');
 }
 return {syntheticOnly:true,scenarioSummaries:summaries};
}
module.exports={run};
