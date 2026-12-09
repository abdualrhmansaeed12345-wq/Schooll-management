'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const E=require('../EnrollmentSync477/http-cases.cjs'),A=require('../Sync445/history-actions.cjs'),S=require('../StaffSync509/fixture.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
const copy=structuredClone;
function fixture({explicit=true}={}){
 const {db,target,policy,R}=E.fixture(root);
 const prior=db.classes.find(c=>c.id==='C1'),year=db.years.find(y=>y.id===1);
 Object.assign(year,{historical:true,archived:true});
 for(const c of db.classes.filter(c=>c.yearId===1))Object.assign(c,{active:false,historicalOnly:true,status:'archived'});
 R.savePeriod(db,db.users[0],{...policy,open:true,minimumPayment:0,promotionClassMap:explicit?{C1:'C2'}:{}});
 const parent=db.users.find(u=>u.id==='PARENT-EN477');
 return {db,target,prior,parent,R};
}
for(const explicit of [true,false])test('archived source: parent quote and server submission agree, explicit='+explicit,()=>{
 const {db,target,parent,R}=fixture({explicit}),original=JSON.stringify(db.classes);
 const c=S.nativeRules().context,server=c.SchoolNativeRegistration392;
 const projected={students:copy(db.students.filter(s=>s.guardianId===parent.guardianId)),settings:copy(db.settings),years:copy(db.years),v12:{}};
 server.project399(db,parent,projected);
 const quote=R.quote(projected,parent,'S1',2,[],undefined,'first');
 assert.equal(quote.previousClassId,'C1');assert.equal(quote.classId,target.id);assert.equal(quote.result,'passed');
 const id='REG-582-HISTORY-'+String(explicit),at=new Date().toISOString();
 const payload={requestId:id,studentId:'S1',yearId:2,entryTerm:'first',expectedClassId403:target.id,selectedFeeIds:[],paidAmount:0};
 const op={id:'P-582-'+String(explicit),type:'registration_request',userId:parent.id,createdAt:at,payload};
 assert.equal(server.apply399(db,parent,op,null),true);
 const request=db.v12.registrationRequests.find(x=>x.id===id);
 assert.equal(request.status,'pending');assert.equal(request.previousClassId,'C1');assert.equal(request.classId,target.id);
 assert.throws(()=>server.apply399(db,parent,{...op,id:op.id+'-duplicate'},null));
 const before=copy(db),env=A.environment(db),actor=env.currentUser;
 const approval=env.SchoolOnlineRegistration.approveRegistration(db,actor,id,{transferVerified:true});
 assert.equal(approval.request.status,'approved');assert.equal(approval.enrollment.classId,target.id);
 assert.equal(db.enrollments.filter(e=>e.studentId==='S1'&&e.yearId===2).length,1);
 assert.equal(db.invoices.filter(i=>i.id===approval.invoice.id).length,1);
 const retry=env.SchoolOnlineRegistration.approveRegistration(db,actor,id,{transferVerified:true});
 assert.equal(retry.invoice.id,approval.invoice.id);
 c.SchoolNativeApi337.validate(Q.packet({c:env,u:actor},before,db));
 assert.equal(JSON.stringify(db.classes),original);
});
test('deleted source and inactive current destination remain blocked',()=>{
 const {db,target,parent,R,prior}=fixture();prior.deletedAt='2026-01-01';
 assert.throws(()=>R.quote(db,parent,'S1',2,[],undefined,'first'));
 delete prior.deletedAt;target.active=false;
 assert.throws(()=>R.quote(db,parent,'S1',2,[],undefined,'first'));
});
