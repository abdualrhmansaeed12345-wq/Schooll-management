'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {native,D,clone,validate,registration,captureClassMirror}=require('./fixture.cjs');
const {finance}=require('./finance-fixture.cjs');
const {fixture}=require('../TransportRepair512/ui-fixture.cjs');
const {harness}=require('../AcademicSync510/harness510.cjs');
async function cases(){
 const out=[];
 function add(name,before,changes,accepted=true,actor=before.users[0],verifyTables=[]){
  let after;try{after=D.apply(before,changes);}catch(error){after=clone(before);}
  if(accepted)validate(before,changes,actor);else assert.throws(()=>validate(before,changes,actor));
  out.push({name,accepted,input:{before:clone(before),after:clone(after),actor:clone(actor),changes:clone(changes)},verifyTables});
 }
 for(const mode of ['owned','monthly','perRider'])for(const step of finance(mode).steps){
  const tables=[['buses'],['transportAssignments'],['invoices'],['financialVouchers'],['v12','journalEntries'],['v12','journalLines']];
  if(step.after.recurringDues534)tables.push(['recurringDues534'],['recurringPayments534'],['recurringAllocations534']);
  add(step.name,step.before,step.changes,true,step.before.users[0],tables);
 }
 const f=registration(),tables=[['yearTransitions'],['enrollments'],['invoices'],['v12','registrationRequests'],['v6AuditLog']];
 add('original decision append',f.before,f.decisionChanges,true,f.actor,[['yearTransitions']]);
 add('original registration with audit',f.approved,f.registrationChanges,true,f.actor,tables);
 add('original decision replay after enrollment',f.db,f.decisionChanges,true,f.actor,tables);
 add('complete original registration replay',f.db,f.registrationChanges,true,f.actor,tables);
 const changed=clone(f.decisionChanges);changed.find(c=>c.after?.approvedBy).after.toClassId=f.stay;
 add('changed decision same identity rejected',f.db,changed,false,f.actor,tables);out.at(-1).expectedErrorCodes=['OPERATION_CONFLICT'];
 const tampered=clone(f.registrationChanges);tampered.find(c=>c.path[0]==='v6AuditLog'&&c.after?.id==='REG709-AUDIT').after.details='ALTERED ORIGINAL';
 add('changed registration audit same identity rejected',f.db,tampered,false,f.actor,tables);out.at(-1).expectedErrorCodes=['OPERATION_CONFLICT'];
 const another={...f.actor,id:'OTHER709',username:'other709'},other=clone(f.db);other.users.push(another);
 add('decision retry from another manager rejected',other,f.decisionChanges,false,another,tables);
 add('registration retry from another manager rejected',other,f.registrationChanges,false,another,tables);
 const newDecision=clone(f.decisionChanges);newDecision.find(c=>c.after?.approvedBy).after.id='ADM688:2:DIFFERENT709';newDecision.find(c=>c.after?.approvedBy).path[1].id='ADM688:2:DIFFERENT709';
 add('second decision cannot enroll the pupil twice',f.db,newDecision,false,f.actor,tables);
 for(const kind of ['driver','vehicle']){
  const db=fixture(),ctx=native();ctx.db=db;db.v6StudentClassSnapshot=Object.fromEntries(db.students.map(s=>[s.id,'STALE709']));const before=clone(db),actor=db.users[0];
  if(kind==='driver')ctx.SchoolTransportManagement292Core.saveDriver313(db,actor,{name:'Synthetic driver709',phone:'700000709'});
  else ctx.SchoolTransportManagement292Core.saveVehicle(db,actor,{name:'Synthetic optional plate709',studentCapacity:24,contractMode692:'owned'});
  captureClassMirror(ctx);add(kind+' save repairs only class cache',before,D.diff(before,db),true,actor,[['staff'],['buses'],['v6StudentClassSnapshot']]);
 }
 // The current client planner must deliver decisions before their dependent
 // management registration and keep all original IDs/bytes for the HTTP retry.
 const schoolId='SCH-SYNTHETIC451',endpoint='https://synthetic.invalid/api/sync',h=harness({database:clone(f.before)}),journal=await h.A.createJournal(endpoint,{schoolId,deviceId:'SYNTHETIC-DEVICE510',userId:f.actor.id},{database:f.before,revision:0},f.db);
 const operations=journal.operations.map(op=>clone(h.A.wireOperation(op)));
 out.push({name:'current planner decision then registration',accepted:true,input:{before:clone(f.before),after:clone(f.db),actor:f.actor,changes:D.diff(f.before,f.db)},operations,verifyTables:tables});
 for(const c of out){
  for(const image of [c.input.before,c.input.after]){image.v12=image.v12||{};image.v12.tenant=image.v12.tenant||{schoolId:image.settings.schoolCode,endpoint:'https://synthetic.invalid/api/sync',registered:true,revision:0};image.users.sort((a,b)=>(a.id===c.input.actor.id?-1:b.id===c.input.actor.id?1:0));}
  // Match the live client's count-limited transaction, including the original
  // canonical bytes and final commit. The HTTP runner's single-operation
  // fallback is only valid for at most 50 changes.
  if(c.accepted&&!c.operations&&c.input.changes.length>50){
   const h=harness({database:clone(c.input.before)});h.w.currentUser=clone(c.input.actor);
   const journal=await h.A.createJournal(endpoint,{schoolId:c.input.before.settings.schoolCode,deviceId:'SYNTHETIC-DEVICE510',userId:c.input.actor.id},{database:c.input.before,revision:0},c.input.after);
   c.operations=journal.operations.map(op=>clone(h.A.wireOperation(op)));
  }
 }
 return out;
}
if(require.main===module)cases().then(cases=>{fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));console.log(JSON.stringify({transport709HttpCases:cases.length}));}).catch(error=>{console.error(error);process.exitCode=1;});
module.exports={cases};
