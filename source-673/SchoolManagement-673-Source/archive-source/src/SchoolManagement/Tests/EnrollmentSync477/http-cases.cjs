'use strict';
// Included by the root-owned isolated HTTP/PostgreSQL runner. This module never
// starts/stops services, opens a production database, or changes credentials.
const assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto');
const same=(a,b)=>String(a)===String(b),copy=structuredClone;
function fixture(root){
 const Q=require(path.join(root,'Tests/Sync445/year-fixture.cjs')),R=require(path.join(root,'Resources/Raw/online-registration-core.js')),db=Q.fixture();
 db.v12.branches250=[{id:'BR-EN477',name:'Synthetic enrollment branch477',active:true}];
 for(const c of db.classes)c.branchId='BR-EN477';for(const s of db.students){s.branchId='BR-EN477';s.guardianId='G-EN477';}
 Q.close(db);
 db.guardians=[{id:'G-EN477',name:'Synthetic enrollment guardian477',active:true}];
 db.users.push({id:'PARENT-EN477',username:'synthetic-enrollment-parent477',name:'Synthetic enrollment parent477',guardianId:'G-EN477',role:'parent',active:true});
 db.financialAccounts.push({id:'BANK-EN477',name:'Synthetic enrollment bank477',type:'bank',currency:'YER',branchId:'BR-EN477',active:true,showToParents:true});
 const target=db.classes.find(c=>same(c.yearId,2)&&c.copiedFromClassId==='C2');assert(target);
 const policy={yearId:2,previousYearId:1,start:'2026-01-01',end:'2029-12-31',open:false,minimumPayment:200,allowedClassIds:[target.id],allowedBranchIds:['BR-EN477'],classPolicies:[{classId:target.id,open:true,capacity:1}],termPolicies:{first:true,second:false},promotionClassMap:{C1:'C2'},fees:[{id:'F-EN477',name:'Synthetic enrollment tuition477',amount:1000}],reviewerUserIds:['ADM']};
 R.init(db);R.savePeriod(db,db.users[0],policy);
 return{db,target,policy,R};
}
async function run(h){
 const {root,post,check,D,wires,imported,secure,password}=h,{db,target,policy,R}=fixture(root),school='SCH-ENROLL477';
 db.users=db.users.map(u=>u.id==='PARENT-EN477'?secure(u):u);
 const auth=await imported(db,school);let adminDb=copy(db),revision=1;
 const parent=adminDb.users.find(u=>u.id==='PARENT-EN477'),family={schoolId:school,token:auth.a.token,username:parent.username,password,installationId:'SYNTHETIC477-PARENT',deviceId:'SYNTHETIC477-PARENT',managerCredential375Version:1,passwordOnlyLogin461Version:1};
 const login=await post({...family,action:'account_login'});check(login.ok,'enrollment477 parent authenticates its existing school account');
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ1sAAAAASUVORK5CYII=','base64'),proofId='PROOF-'+crypto.createHash('sha256').update(image).digest('hex');
 const input={requestId:'REG-ENROLL477-01',studentId:'S1',yearId:2,entryTerm:'first',expectedClassId403:target.id,selectedFeeIds:[],paidAmount:500,bankAccountId:'BANK-EN477',transferDate:db.years.find(y=>same(y.id,2)).start,transferReference:'SYNTHETIC-TRANSFER477',proofId,proofData:'data:image/png;base64,'+image.toString('base64')};
 const operation=(payload,type='registration_request')=>({id:'P-'+crypto.randomUUID(),type,userId:parent.id,createdAt:new Date().toISOString(),payload});
 const familyRead=()=>post({...family,action:'portal_sync',protocolVersion:2,operations:[]});
 async function pull(){const out=await post({...auth.b,action:'sync_pull',after:revision});check(out.ok,'enrollment477 second manager device receives authoritative delta');adminDb=D.apply(adminDb,out.changes||[]);revision=out.revision;return out;}
 async function mutate(label,fn){const before=copy(adminDb);fn(adminDb);const operations=wires(D.diff(before,adminDb),revision);assert(operations.length);const out=await post({...auth.a,action:'sync_push',operations});check(out.ok&&!out.rejectedOperations?.length&&operations.every(o=>out.acknowledgedOperationIds?.includes(o.operationId)),'enrollment477 '+label+' persists with immutable ACK: '+JSON.stringify({code:out.code,message:out.message,rejected:out.rejectedOperations}));adminDb=before;await pull();return operations;}
 async function rejected(op,label){const out=await post({...family,action:'portal_sync',protocolVersion:2,revision,operations:[op]});check(out.ok&&out.rejected?.some(r=>r.id===op.id)&&!out.acknowledged?.includes(op.id),'enrollment477 '+label);return out;}
 check(same(adminDb.settings.academicYearId,2)&&adminDb.years.find(y=>same(y.id,1)).status==='closed','enrollment477 uses the genuine year-close result and copied year2 classes');
 const first=await familyRead();check(first.ok&&first.database&&R.availablePeriods(first.database).length===0,'enrollment477 closed period is unavailable on parent device');
 await rejected(operation({...input,requestId:'REG-ENROLL477-CLOSED'}),'server refuses a registration prepared while the period is closed');
 await mutate('opening period / branch / class / term / fee settings',d=>R.savePeriod(d,auth.admin,{...policy,open:true}));
 const opened=await familyRead();check(opened.ok&&opened.database,'enrollment477 parent downloads opened registration context');
 const quote=R.quote(opened.database,opened.user||parent,'S1',2,[],undefined,'first');
 check(same(quote.yearId,2)&&same(quote.previousYearId,1)&&quote.classId===target.id&&quote.branchId==='BR-EN477'&&quote.total===1000&&quote.minimumPayment===200&&quote.seatsRemaining===1,'enrollment477 parent quote agrees on year, branch, class, capacity and real fee');
 await rejected(operation({...input,requestId:'REG-ENROLL477-TERM',entryTerm:'second'}),'server refuses closed second term despite an open period');
 const request=operation(input),submitted=await post({...family,action:'portal_sync',protocolVersion:2,revision,operations:[request]});
 check(submitted.ok&&submitted.acknowledged?.includes(request.id)&&!submitted.rejected?.length,'enrollment477 paid registration is accepted through the actual portal HTTP endpoint: '+JSON.stringify(submitted.rejected));
 const replay=await post({...family,action:'portal_sync',protocolVersion:2,revision,operations:[request]});
 check(replay.ok&&replay.acknowledged?.includes(request.id)&&replay.revision===submitted.revision,'enrollment477 lost-reply retry retains the portal id and creates no new revision');
 await pull();
 check(adminDb.v12.registrationRequests.filter(r=>r.id===input.requestId).length===1&&adminDb.v12.registrationRequests.find(r=>r.id===input.requestId).status==='pending','enrollment477 one pending request reaches both manager devices');
 await rejected(operation({...input,requestId:'REG-ENROLL477-CAPACITY',studentId:'S2'}),'pending request reserves the last seat for the authoritative capacity check');
 const identityBefore=JSON.stringify({students:adminDb.students.map(s=>[s.id,s.guardianId]),guardians:adminDb.guardians.map(g=>g.id),users:adminDb.users.map(u=>[u.id,u.guardianId,u.studentId])}),carryBefore=JSON.stringify(adminDb.openingBalances||[]);
 const approval=await mutate('approval and financial records',d=>R.approveRegistration(d,auth.admin,input.requestId,{transferVerified:true}));
 const row=adminDb.v12.registrationRequests.find(r=>r.id===input.requestId),invoice=adminDb.invoices.find(i=>i.id===row.invoiceId),voucher=adminDb.financialVouchers.find(v=>v.id===row.voucherId);
 check(row.status==='approved'&&same(row.yearId,2)&&adminDb.enrollments.filter(e=>e.studentId==='S1'&&same(e.yearId,2)).length===1&&invoice.total===1000&&invoice.paid===500&&voucher.amount===500,'enrollment477 approval converges as one enrollment, one invoice and one partial bank receipt');
 check(identityBefore===JSON.stringify({students:adminDb.students.map(s=>[s.id,s.guardianId]),guardians:adminDb.guardians.map(g=>g.id),users:adminDb.users.map(u=>[u.id,u.guardianId,u.studentId])})&&carryBefore===JSON.stringify(adminDb.openingBalances||[]),'enrollment477 approval preserves student/guardian/account identities and prior-year carry');
 const stableRevision=revision,retried=await post({...auth.a,action:'sync_push',operations:approval});
 check(retried.ok&&!retried.rejectedOperations?.length&&approval.every(o=>retried.acknowledgedOperationIds.includes(o.operationId)),'enrollment477 approval retries reuse the original ids and hashes');
 const unchanged=await pull();check(revision===stableRevision&&unchanged.changes.length===0,'enrollment477 approval retry produces no extra financial change');
 const parentApproved=await familyRead();check(parentApproved.ok&&parentApproved.database?.v12?.registrationRequests?.find(r=>r.id===input.requestId)?.status==='approved'&&parentApproved.database.invoices?.find(i=>i.id===invoice.id)?.paid===500,'enrollment477 parent sees the approved result and the same paid amount');
 await mutate('reopening another seat with existing settings',d=>R.savePeriod(d,auth.admin,{...policy,open:true,minimumPayment:0,classPolicies:[{classId:target.id,open:true,capacity:2}]}));
 const rejectedInput={requestId:'REG-ENROLL477-REJECT',studentId:'S2',yearId:2,entryTerm:'first',expectedClassId403:target.id,selectedFeeIds:[],paidAmount:0},rejectionOp=operation(rejectedInput),submitted2=await post({...family,action:'portal_sync',protocolVersion:2,revision,operations:[rejectionOp]});
 check(submitted2.ok&&submitted2.acknowledged?.includes(rejectionOp.id),'enrollment477 next pupil submits after capacity and minimum payment propagate');await pull();
 await mutate('rejection reason',d=>R.reject(d,auth.admin,'registration',rejectedInput.requestId,'Synthetic eligibility review rejected477'));
 const parentRejected=await familyRead();check(parentRejected.ok&&parentRejected.database?.v12?.registrationRequests?.find(r=>r.id===rejectedInput.requestId)?.rejectionReason==='Synthetic eligibility review rejected477'&&!adminDb.enrollments.some(e=>e.studentId==='S2'&&same(e.yearId,2))&&!adminDb.invoices.some(i=>i.registrationRequestId===rejectedInput.requestId),'enrollment477 rejection reaches the family without creating enrollment or fees');
 await mutate('closing the electronic period',d=>R.savePeriod(d,auth.admin,{...R.period(d,2),open:false}));
 const closed=await familyRead();check(closed.ok&&R.availablePeriods(closed.database).length===0&&closed.database.v12.registrationRequests.find(r=>r.id===input.requestId).status==='approved','enrollment477 closing is visible on the parent while prior approvals remain intact');
 await rejected(operation({...rejectedInput,requestId:'REG-ENROLL477-CLOSED2'}),'a new submission after closing is rejected by the server');
 return{ok:true,schoolId:school,fromYear:1,toYear:2,classId:target.id,branchId:'BR-EN477',requestId:input.requestId,portalOperationId:request.id,approvalOperations:approval.map(o=>({id:o.operationId,payloadHash:o.payloadHash})),revision,invoiceTotal:invoice.total,paid:invoice.paid,existingAccountPathOnly:true,productionTouched:false};
}
module.exports=run;module.exports.fixture=fixture;
if(require.main===module){const root=process.env.SCHOOL_TEST_ROOT||path.resolve(__dirname,'../..'),{db,R,policy,target}=fixture(root),parent=db.users.find(u=>u.id==='PARENT-EN477');R.savePeriod(db,db.users[0],{...policy,open:true});const q=R.quote(db,parent,'S1',2,[],undefined,'first');R.submitRegistration(db,parent,{requestId:'REG-ENROLL477-LOCAL',studentId:'S1',yearId:2,entryTerm:'first',expectedClassId403:target.id,selectedFeeIds:[],paidAmount:500,bankAccountId:'BANK-EN477',transferDate:db.years.find(y=>same(y.id,2)).start,transferReference:'SYNTHETIC-LOCAL477',proofId:'PROOF-SYNTHETIC-LOCAL477'});const approved=R.approveRegistration(db,db.users[0],'REG-ENROLL477-LOCAL',{transferVerified:true});console.log(JSON.stringify({preflight:true,year:q.yearId,total:approved.invoice.total,paid:approved.invoice.paid,bank:approved.voucher.amount}));}
