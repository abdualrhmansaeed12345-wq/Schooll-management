'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {fixture}=require('../Sync445/history-fixture.cjs');
const {environment}=require('../Sync445/history-actions.cjs');
const {nativeRules}=require('../StaffSync509/fixture.cjs');
const {batches}=require('../../Resources/Raw/operation-batch305.js');
const delta=require('../../Resources/Raw/operation-delta250.js');

for(const academicOnly674 of [true,false]){
 test('registration journals replay on the server, academicOnly='+academicOnly674,()=>{
  const db=fixture(1).database;
  const client=environment(db);
  const input={classId:'C1',registrationType:'returning',entryTerm:'first',registrationDate:'2026-10-25',overrideReason:'Synthetic current-year placement',academicOnly674};
  let server=structuredClone(db);
  const result=client.SchoolYearRegistration292.registerStudent('HIST-00000',input);
  const changes=delta.diff(server,db);
  const groups=batches(changes,db,1);
  const rules=nativeRules().context.SchoolNativeApi337;
  const requestGroup=groups.find(g=>g.some(c=>c.path[1]==='registrationRequests'&&c.path[2]?.id===result.enrollment.sourceRequestId));
  assert.ok(requestGroup?.some(c=>c.path[0]==='enrollments'&&c.path[1]?.id===result.enrollment.id));
  for(const group of groups){
   const after=delta.apply(server,group);
   rules.validate({before:server,after,changes:group,actor:client.currentUser,compactValidation350:true,operationId:'OP-TEST-679'});
   server=after;
  }
  assert.equal(server.enrollments.filter(e=>e.id===result.enrollment.id).length,1);
  assert.equal(server.invoices.filter(i=>i.registrationRequestId===result.enrollment.sourceRequestId).length,academicOnly674?0:1);
  assert.throws(()=>client.SchoolYearRegistration292.registerStudent('HIST-00000',input),/مسجل/);
 });
}
