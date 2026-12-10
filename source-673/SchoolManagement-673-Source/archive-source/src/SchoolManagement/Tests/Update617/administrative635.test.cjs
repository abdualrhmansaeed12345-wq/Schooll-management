'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const E=require('../EnrollmentSync477/http-cases.cjs'),N=require('../Regression451/notification-fixtures451.cjs');
const root=path.resolve(__dirname,'../..'),R=require('../../Resources/Raw/online-registration-core.js'),A=require('../../Resources/Raw/student-attachments292-core.js');
function administrative(){const {db,policy,target}=E.fixture(root),parent=db.users.find(u=>u.id==='PARENT-EN477');
 db.settings.usagePolicy617='financial-administrative';db.grades=[];db.monthlyAssessments=[];db.v12.gradeSubmissions=[];
 db.yearTransitions=[{id:'T1',studentId:'S1',sourceYearId:1,targetYearId:2,fromClassId:'C1',toClassId:'C2',action:'promote617',note:'Private administrative note'},{id:'T2',studentId:'S2',sourceYearId:1,targetYearId:2,fromClassId:'C1',toClassId:'C2',action:'promote617'}];
 db.students.find(s=>s.id==='S2').guardianId='OTHER635';R.savePeriod(db,db.users[0],{...policy,open:true,minimumPayment:0});return{db,parent,target};}
test('family receives own approved administrative decision and exact next-year class without grades',()=>{
 const {db,parent,target}=administrative(),ctx=N.native();
 const out=ctx.SchoolNativeApi337.project({database:db,actor:parent}).database;
 assert.equal(out.settings.usagePolicy617,'financial-administrative');
 assert.equal(out.yearTransitions.length,1);assert.equal(out.yearTransitions[0].studentId,'S1');assert.equal(out.yearTransitions[0].note,undefined);
 assert.equal(out.v12.registrationAnnualResults.length,0);
 const q=R.quote(out,out.users.find(u=>u.id===parent.id)||parent,'S1',2,[],'2026-11-29','first');
 assert.equal(q.result,'administrative-promote');assert.equal(q.classId,target.id);assert.equal(q.total,1000);
 assert.equal(db.grades.length,0);assert.throws(()=>R.quote(out,parent,'S2',2,[],'2026-11-29','first'),/نطاق/);
});
test('missing, duplicated or wrong-grade administrative decision never grants electronic registration',()=>{
 const {db,parent}=administrative();const original=structuredClone(db.yearTransitions);
 db.yearTransitions=[];assert.throws(()=>R.quote(db,parent,'S1',2,[],'2026-11-29','first'),/قرار انتقال/);
 db.yearTransitions=[original[0],{...original[0],id:'duplicate'}];assert.throws(()=>R.quote(db,parent,'S1',2,[],'2026-11-29','first'),/مكررة/);
 db.yearTransitions=[{...original[0],toClassId:'C1'}];assert.throws(()=>R.quote(db,parent,'S1',2,[],'2026-11-29','first'));
});
for(const count of [100,500,1000])test('offline metadata matching '+count+' selected files with existing slots safely excluded',()=>{
 const actor={id:'A',role:'admin',username:'admin',active:true},students=Array.from({length:count},(_,i)=>({id:'S'+i,studentNo:String(i).padStart(6,'0'),name:'Synthetic '+i,active:true})),db={settings:{academicYearId:1},students,v12:{},studentAttachments292:[]};
 const files=students.map(s=>({name:s.studentNo+'.pdf'})),before=JSON.stringify(db),plan=A.bulkPlan597(db,actor,files,'birthCertificate');
 assert.equal(plan.filter(i=>!i.error).length,count);assert.equal(JSON.stringify(db),before);
 const first=A.bulkCreate597(db,actor,plan[0],{name:files[0].name,mime:'application/pdf',data:'data:application/pdf;base64,'+Buffer.from('%PDF-1.4 synthetic').toString('base64')});
 assert(first.id);const retried=A.bulkPlan597(db,actor,files,'birthCertificate');assert(retried[0].error);assert.equal(retried.filter(i=>!i.error).length,count-1);
 assert.equal(db.studentAttachments292.length,1);
});

function submit640(db,parent,target,id='REG-640-TEST01'){
 return R.submitRegistration(db,parent,{requestId:id,studentId:'S1',yearId:2,entryTerm:'first',expectedClassId403:target.id,selectedFeeIds:[],paidAmount:0,onDate:'2026-11-29'});
}
test('financial-only second-year family approval retains identity, one invoice, one enrollment and no grades',()=>{
 const {db,parent,target}=administrative(),before=JSON.stringify(db.students.map(s=>[s.id,s.guardianId,s.academicRecordNo])),carry=JSON.stringify(db.openingBalances||[]);
 const request=submit640(db,parent,target);assert.equal(request.priorResult,'administrative-promote');
 const result=R.approveRegistration(db,db.users[0],request.id);
 assert.equal(result.request.status,'approved');assert.equal(result.invoice.total,1000);assert.equal(result.enrollment.classId,target.id);
 assert.equal(db.grades.length,0);assert.equal(db.monthlyAssessments.length,0);
 assert.equal(JSON.stringify(db.students.map(s=>[s.id,s.guardianId,s.academicRecordNo])),before);assert.equal(JSON.stringify(db.openingBalances||[]),carry);
 const count=db.invoices.length;assert.equal(R.approveRegistration(db,db.users[0],request.id).invoice.id,result.invoice.id);assert.equal(db.invoices.length,count);
 assert.equal(db.enrollments.filter(e=>String(e.yearId)==='2'&&e.studentId==='S1').length,1);
});
test('changed administrative decision or usage mode cannot create fees for a pending family renewal',()=>{
 for(const change of [d=>d.yearTransitions=[],d=>d.yearTransitions[0].action='graduate617',d=>d.settings.usagePolicy617='integrated']){
  const {db,parent,target}=administrative(),r=submit640(db,parent,target);change(db);
  const before=JSON.stringify({enrollments:db.enrollments,invoices:db.invoices,financialVouchers:db.financialVouchers});
  assert.throws(()=>R.approveRegistration(db,db.users[0],r.id),/انتقال|مراجعة|سياسة/);
  assert.equal(r.status,'pending');assert.equal(JSON.stringify({enrollments:db.enrollments,invoices:db.invoices,financialVouchers:db.financialVouchers}),before);
 }
});
test('financial-only stay accepts copied same-grade class but not an incorrect grade',()=>{
 const {db,parent,target}=administrative(),prior=db.enrollments.find(e=>String(e.yearId)==='1'&&e.studentId==='S1');
 const copy=db.classes.find(c=>String(c.yearId)==='2'&&c.copiedFromClassId===prior.classId);assert(copy,'copied first grade required');
 db.yearTransitions[0].action='stay';db.yearTransitions[0].toClassId=copy.id;
 assert.equal(R.registrationResult617(db,prior,2),'administrative-stay');
 const p=R.period(db,2);R.savePeriod(db,db.users[0],{...p,allowedClassIds:[copy.id],classPolicies:[{classId:copy.id,open:true,capacity:20}]});
 const quote=R.quote(db,parent,'S1',2,[],'2026-11-29','first');assert.equal(quote.classId,copy.id);assert.equal(quote.result,'administrative-stay');
 db.yearTransitions[0].toClassId=target.id;assert.throws(()=>R.registrationResult617(db,prior,2),/الصف المعتمد/);
});
test('integrated second-year registration still follows verified academic result and duplicate approval is idempotent',()=>{
 const {db,parent,target}=administrative();db.settings.usagePolicy617='integrated';
 // Use the original genuine academic fixture instead of the no-grades database.
 const genuine=E.fixture(root);R.savePeriod(genuine.db,genuine.db.users[0],{...genuine.policy,open:true,minimumPayment:0});
 const guardian=genuine.db.users.find(u=>u.id==='PARENT-EN477'),r=submit640(genuine.db,guardian,genuine.target,'REG-640-ACADEMIC');
 assert.equal(r.priorResult,'passed');const result=R.approveRegistration(genuine.db,genuine.db.users[0],r.id);assert.equal(result.invoice.total,1000);
 assert.equal(R.approveRegistration(genuine.db,genuine.db.users[0],r.id).invoice.id,result.invoice.id);
});
