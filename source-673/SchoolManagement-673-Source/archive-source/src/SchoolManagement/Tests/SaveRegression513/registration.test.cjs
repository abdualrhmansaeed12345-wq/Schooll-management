'use strict';
// Synthetic second-year enrollment through the actual management UI/core.
// The wire image deliberately retains an existing pupil's old updatedAt.
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const E=require('../EnrollmentSync477/http-cases.cjs'),A=require('../Sync445/history-actions.cjs');
const Q=require('../SyncMutations470/fixtures.cjs'),S=require('../StaffSync509/fixture.cjs');
const root=path.resolve(__dirname,'../..'),copy=structuredClone;
const approvalAt='2026-11-12T22:26:00.000Z',previousAt='2026-01-01T00:00:00.000Z';
let seed;
function fixture({returning=true,previousClock=true}={}){
 seed??=E.fixture(root);
 const db=copy(seed.db),target=db.classes.find(c=>c.id===seed.target.id),c=A.environment(db),actor=c.currentUser;
 c.Date=class extends Date{constructor(...args){super(...(args.length?args:[approvalAt]));}static now(){return Date.parse(approvalAt);}};
 c.SchoolOnlineRegistration.savePeriod(db,actor,{...copy(seed.policy),open:true,minimumPayment:0});
 const student=db.students.find(s=>s.id==='S1');
 if(previousClock)student.updatedAt=previousAt;else delete student.updatedAt;
 if(returning)Object.assign(student,{status:'منقول',active:false});
 const before=copy(db),out=c.SchoolYearRegistration292.registerStudent('S1',{classId:target.id,registrationType:'returning',entryTerm:'first',registrationDate:db.years.find(y=>y.id===2).start});
 return {db,c,actor,before,out,input:Q.packet({c,u:actor},before,db)};
}
function validate(f){return S.nativeRules().context.SchoolNativeApi337.validate(copy(f.input));}
function reseal(f){f.input=Q.packet({c:f.c,u:f.actor},f.before,f.db);return f;}
function history(f){return f.db.v12.studentStatusHistory.find(h=>h.id==='RETURN-'+f.out.request.id);}

for(const previousClock of [true,false])test('second-year return validates the original wire history when the previous pupil clock is '+(previousClock?'old':'absent'),()=>{
 const f=fixture({previousClock}),before=copy(f.input.before),after=copy(f.input.after);
 assert.equal(f.out.request.returnAfterTransfer,true);
 assert.equal(f.input.after.students.find(s=>s.id==='S1').updatedAt,previousClock?previousAt:undefined);
 assert.equal(history(f).at,approvalAt);
 assert.doesNotThrow(()=>validate(f));
 assert.deepEqual(f.input.before,before);assert.deepEqual(f.input.after,after);
 assert.equal(f.input.after.enrollments.filter(e=>e.studentId==='S1'&&e.yearId===2).length,1);
 assert.equal(f.input.after.invoices.filter(i=>i.registrationRequestId===f.out.request.id).length,1);
 assert.equal(f.out.invoice.total,1000);
});
test('ordinary second-year progression retains result, fee and enrollment checks',()=>{
 const f=fixture({returning:false});assert.equal(f.out.request.returnAfterTransfer,false);assert(!f.db.v12.studentStatusHistory?.length);assert.doesNotThrow(()=>validate(f));
});
test('a valid return history remains valid after a later unrelated local pupil save clock',()=>{
 const f=fixture();f.db.students.find(s=>s.id==='S1').updatedAt='2026-11-13T22:26:00.000Z';reseal(f);assert.doesNotThrow(()=>validate(f));
});
test('a return history may be recorded just after the approval clock',()=>{
 const f=fixture();history(f).at='2026-11-12T22:26:00.001Z';reseal(f);assert.doesNotThrow(()=>validate(f));
});
for(const at of ['not-a-clock','2026-01-01T00:00:00.000Z','2026-11-12T22:25:59.999Z','2026-11-12T22:27:00.001Z','2026-11-12T22:26:00Z'])test('return history rejects an invalid or unrelated clock: '+at,()=>{
 const f=fixture();history(f).at=at;reseal(f);assert.throws(()=>validate(f));
});
for(const [label,mutate] of [
 ['missing return history',f=>{f.db.v12.studentStatusHistory=[];}],
 ['changed prior status',f=>{history(f).fromStatus='نشط';}],
 ['changed prior year',f=>{history(f).fromYearId=2;}],
 ['foreign pupil',f=>{history(f).studentId='S2';}],
 ['foreign actor',f=>{history(f).userId='OTHER513';}],
 ['changed fee',f=>{f.out.request.fees[0].amount++;}],
 ['changed annual result',f=>{f.out.request.priorResult='failed';}],
 ['changed destination class',f=>{f.out.enrollment.classId='MISSING513';}],
 ['missing linked invoice',f=>{f.db.invoices=f.db.invoices.filter(i=>i.id!==f.out.invoice.id);}],
 ['invalid approval clock',f=>{f.out.request.approvedAt='not-a-clock';}],
 ['closed target year',f=>{f.before.settings.closedYearIds=[2];f.db.settings.closedYearIds=[2];}],
 ['undefined private-school fees',f=>{for(const db of [f.before,f.db]){db.settings.schoolType='أهلي';db.v12.registrationPeriods.find(p=>p.yearId===2).fees=[];}}],
 ['filled destination class',f=>{f.before.enrollments.push({id:'OCCUPIED513',studentId:'S2',classId:f.out.request.classId,yearId:2,active:true,status:'active'});f.db.enrollments.push(copy(f.before.enrollments.at(-1)));}]
])test('return enrollment still rejects '+label,()=>{
 const f=fixture();mutate(f);reseal(f);assert.throws(()=>validate(f));
});
test('packaged offline validation accepts the same return and rejects a changed fee before writing',()=>{
 const delta=require('../../Resources/Raw/operation-delta250.js'),rules=require('../../Resources/Raw/local-business-rules512.js');
 const core=require('../../Resources/Raw/local-validation512-core.js').create({delta,rules}),f=fixture();
 const before=copy(f.before),after=copy(f.db),original=copy(after);
 assert.equal(core.assertTransition(before,after,f.actor).ok,true);
 assert.deepEqual(before,f.before);assert.deepEqual(after,original);
 after.v12.registrationRequests.find(r=>r.id===f.out.request.id).fees[0].amount++;
 assert.throws(()=>core.assertTransition(before,after,f.actor),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');
});
module.exports={fixture,reseal,history,approvalAt,previousAt};
