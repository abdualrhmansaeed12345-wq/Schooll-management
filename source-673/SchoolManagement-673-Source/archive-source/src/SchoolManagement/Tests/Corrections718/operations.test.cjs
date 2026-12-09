'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fixture}=require('../Update688/fixture.cjs');
const R=require('../../Resources/Raw/online-registration-core.js');
const delta=require('../../Resources/Raw/operation-delta250.js');
const {native}=require('../Regression451/notification-fixtures451.cjs');
const {environment}=require('../Sync445/history-actions.cjs');
const S=native().SchoolNativeApi337;
const stamp='2026-01-10T09:30:00.000Z';
const clerk={id:'CLERK718',username:'office718',role:'registrar',active:true,staffId:'F718',dataScope:'school'};
function corrected(){
 const f=fixture(),{db,up,stay}=f,e=db.enrollments[0],actor=db.users[0];
 const first=R.approvedDecision688(db,actor,e,'promote617',up,stamp);db.yearTransitions.push(first);
 const before=structuredClone(db);
 const correction=R.approvedDecision688(db,actor,e,'stay',stay,stamp,{previousId:first.id,reason:'مراجعة قرار اللجنة'});
 db.yearTransitions.push(correction);return {...f,e,actor,first,before,correction};
}
test('reviewer and family use the effective decision and a replay preserves the first entry',async()=>{
 const {db,e,actor,first,before,correction,stay}=corrected();
 const changes=delta.diff(before,db);
 S.validate({before,after:db,actor,changes,compactValidation350:true});
 S.validate({before:db,after:db,actor,changes,compactValidation350:true});
 assert.deepEqual(db.yearTransitions[0],first);
 assert.equal(R.administrativeTarget635(db,e,2).id,stay);
 const parent=db.users.find(u=>u.role==='parent'),family=S.project({database:db,actor:parent}).database;
 assert.equal(R.quote(family,parent,'S1',2,[],db.years[1].start,'first').classId,stay);
 const c=environment(db);c.setTimeout=setTimeout;
 const review=await c.SchoolYearRegistration292.previewPromotion489();
 const row=review.items.find(x=>x.studentId===e.studentId);
 assert.equal(row.baseDecision,correction.id);assert.equal(row.canCorrect,true);assert.equal(row.targetId,stay);
 const result=c.SchoolYearRegistration292.registerStudent(e.studentId,{classId:stay,entryTerm:'first',registrationDate:db.years[1].start});
 assert.equal(result.invoice.total,900);
 assert.throws(()=>R.approvedDecision688(db,actor,e,'promote617',first.toClassId,stamp,{previousId:correction.id,reason:'تغيير بعد القيد'}),/قيد|طلب/);
});
test('stale revisions, unscoped accounts, unchanged choices and pending applications cannot overwrite a decision',()=>{
 const {db,e,actor,first,up,correction}=corrected();
 const make=(user,id,reason='تدقيق إداري')=>R.approvedDecision688(db,user,e,'promote617',up,stamp,{previousId:id,reason});
 assert.throws(()=>make(actor,first.id),/تغير/);assert.throws(()=>make(clerk,correction.id),/مدير/);assert.throws(()=>make(actor,correction.id,'x'),/سبب/);
 db.v12.registrationRequests.push({id:'req',yearId:2,studentId:e.studentId,status:'pending'});
 assert.throws(()=>make(actor,correction.id),/طلب/);
});
function office(f){
 const {db,up}=f,student=db.students[0];db.users.push({...clerk});
 db.yearTransitions.push(R.approvedDecision688(db,db.users[0],db.enrollments[0],'promote617',up,stamp));
 const c={id:'MREG718-'+'a'.repeat(32),actorId:clerk.id,schoolId:'SCHOOL',studentId:student.id,yearId:2,classId:up,entryTerm:'first',registrationDate:db.years[1].start,source:'registrar718'};
 return {db,c};
}
test('an isolated registrar admission recalculates the invoice and its journal; direct financial input requires its own right',()=>{
 const {db,c}=office(fixture()),before=structuredClone(db);
 const result=S.registrarAdmission718({before:db,actor:clerk,command:c,schoolId:'SCHOOL'}),changes=result.changes;
 const after=delta.apply(before,changes);
 const input={before,after,actor:clerk,changes,compactValidation350:true};
 assert.throws(()=>S.validate(input));
 S.validate({...input,generatedAdmission718:c.id});
 assert.equal(after.invoices.find(i=>i.registrationRequestId===c.id).total,1100);
 assert.equal(after.enrollments.filter(e=>e.sourceRequestId===c.id).length,1);
 assert.equal(after.v12.registrationRequests.find(r=>r.id===c.id).approvedBy,clerk.id);
 assert.throws(()=>S.registrarAdmission718({before:after,actor:clerk,command:c,schoolId:'SCHOOL'}),/مسجل|تسجيل/);
});
test('direct admission rechecks account grants, live template, school, branch and command fields',()=>{
 const {db,c}=office(fixture());
 for(const actor of [{...clerk,disabled:true},{...clerk,officePermissions:{students:{view:true,add:false}}},{...clerk,branchId:'another'},db.users.find(u=>u.role==='parent')])
  assert.throws(()=>S.registrarAdmission718({before:structuredClone(db),actor,command:c,schoolId:'SCHOOL'}));
 assert.throws(()=>S.registrarAdmission718({before:db,actor:clerk,command:{...c,amount:0},schoolId:'SCHOOL'}));
 assert.throws(()=>S.registrarAdmission718({before:db,actor:clerk,command:c,schoolId:'OTHER'}));
 db.v12.roleTemplates250=[{id:'registrar',active:true,routes:{yearRegistration292:false},permissions:{students:{view:true,add:true}}}];
 assert.equal(R.canRegisterManagement718(db,clerk),false);
});

test('manager cancellation of mistaken admission keeps the original IDs and permits one corrected enrollment',()=>{
 const {db,actor,e,stay,up,before}=corrected(),host=environment(db);
 const reg=host.SchoolYearRegistration292.registerStudent(e.studentId,{classId:stay,registrationDate:db.years[1].start,entryTerm:'first',academicOnly674:true});
 const beforeCancel=structuredClone(db),reason='تسجيل طالب غير مقصود',proof=R.cancellation718(db,actor,reg.enrollment.id,reason,new Date().toISOString());
 assert.throws(()=>R.cancellation718(db,clerk,reg.enrollment.id,reason,new Date().toISOString()));
 for(const key of ['grades','attendance','invoices','transportAssignments']){
  const marked={...db,[key]:[...(db[key]||[]),{id:'MARK',studentId:e.studentId,yearId:2}]};
  assert.throws(()=>R.cancellation718(marked,actor,reg.enrollment.id,reason,new Date().toISOString()),/مرتبطة/);
 }
 assert.throws(()=>R.cancellation718({...db,settings:{...db.settings,closedYearIds:[2]}},actor,reg.enrollment.id,reason,new Date().toISOString()));
 Object.assign(proof.old.students[0],proof.next.students[0]);Object.assign(reg.enrollment,proof.next.enrollments[0]);Object.assign(reg.request,proof.next.v12.registrationRequests[0]);
 const changes=delta.diff(beforeCancel,db),B=require('../../Resources/Raw/operation-batch305.js');
 assert.equal(B.batches(changes,db).length,1);
 S.validate({before:beforeCancel,after:db,actor,changes,compactValidation350:true});
 assert.throws(()=>S.validate({before:{...beforeCancel,registrationCancellationWitness718:true},after:db,actor,changes,compactValidation350:true}));
 assert.equal(db.students[0].classId,e.classId);assert.equal(reg.request.cancelledBy,actor.id);assert.equal(db.invoices.length,before.invoices.length);
 const invalid=structuredClone(db);invalid.settings.schoolName='غير مصرح';assert.throws(()=>S.validate({before:beforeCancel,after:invalid,actor,changes:delta.diff(beforeCancel,invalid),compactValidation350:true}));
 const redo=host.SchoolYearRegistration292.registerStudent(e.studentId,{classId:stay,entryTerm:'first',registrationDate:db.years[1].start,academicOnly674:true});
 assert.notEqual(reg.enrollment.id,redo.enrollment.id);assert.equal(db.enrollments.filter(x=>x.studentId===e.studentId&&x.yearId===2&&x.active!==false).length,1);
 assert.equal(reg.enrollment.cancelReason718,reason);
});
test('manager must reverse a billed registration before correcting the enrollment',()=>{
 const {db,actor,e,stay}=corrected(),out=environment(db).SchoolYearRegistration292.registerStudent(e.studentId,{classId:stay,entryTerm:'first',registrationDate:db.years[1].start});
 assert.throws(()=>R.cancellation718(db,actor,out.enrollment.id,'إلغاء قيد خاطئ',new Date().toISOString()),/فاتورة التسجيل/);
 const E=require('../../Resources/Raw/erp-core.js');
 assert.equal(E.cancelInvoice(db,actor,out.invoice.id),true);
 const journals=JSON.stringify(db.v12.journalEntries);
 const checked=R.cancellation718(db,actor,out.enrollment.id,'إلغاء قيد بعد عكس الفاتورة',new Date().toISOString());
 assert.equal(checked.next.enrollments[0].active,false);assert.equal(JSON.stringify(db.v12.journalEntries),journals);
});
