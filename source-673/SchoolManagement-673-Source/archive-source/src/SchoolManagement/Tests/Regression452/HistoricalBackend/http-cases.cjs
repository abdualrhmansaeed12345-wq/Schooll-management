'use strict';
// Standalone scenarios for the owned loopback PostgreSQL/API fixture. This
// module never starts a process, reads an installed school or obtains secrets.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),F=require('./fixtures.cjs'),J=require('../../SyncIntake450/fixtures.cjs');
const sha=value=>crypto.createHash('sha256').update(value).digest('hex'),clone=F.clone;
async function run({seed,post,runJournal,note}){
 for(const method of [seed,post,runJournal,note])assert.equal(typeof method,'function');
 let checks=0;const scenarios=[],context=J.context();function proved(name){note(name);checks++;}
 async function fresh(s,user=s.database.users[0],tag='manager'){
  const device='HIST452-'+tag+'-'+crypto.randomBytes(12).toString('hex');
  const response=(await post({action:'account_login',schoolId:s.school,username:user.username,password:s.first.auth.password,deviceId:device,installationId:device,passwordOnlyLogin461Version:1,managerCredential375Version:1},s.name+' fresh '+tag+' password login')).body;
  assert.equal(response.ok,true,response.code||response.message);assert(response.database);return response;
 }
 async function oneWire(s,after){
  const journal=await J.journal(context,s.database,after,s.first.auth,s.revision);assert(journal.operations.length);
  const original=context.SchoolSyncAck317.wireOperation(journal.operations[0]),payload={changes:F.D.diff(s.database,after)},payloadJson=JSON.stringify(context.SchoolSyncAck317.canonical(payload));
  return {...original,operationId:'OP-'+new Date().toISOString().slice(0,10).replaceAll('-','')+'-'+crypto.randomBytes(16).toString('hex'),payload,payloadJson,payloadHash:sha(payloadJson)};
 }
 async function unchanged(s,before,label){
  const pull=(await post({...s.second.auth,action:'sync_pull',after:s.revision},label+' no partial effect')).body;
  assert.equal(pull.ok,true);assert.equal(pull.changes.length,0);assert.equal(pull.revision,s.revision);
  const stored=(await fresh(s)).database;
  for(const key of ['students','guardians','users','years','enrollments','grades','academicHistory','historicalResultImports','invoices'])assert(F.D.operationEqual(stored[key],before[key]),label+' persisted '+key);
 }
 {
  const original=F.base();original.users.push({id:'UNCHANGED-TEACHER',username:'synthetic-teacher452',role:'teacher',staffId:'ST1',active:true,branchId:'MAIN',permissions:{secretUnchangedModule:{view:true}},privateOpaque452:{keep:'teacher'}});
  original.students.push({id:'UNCHANGED-SIBLING',name:'أخت حالية محفوظة',fullName:'أخت حالية محفوظة',guardianId:'G1',classId:'C2026',status:'active',active:true,photo:'data:image/png;base64,SYNTHETIC-SIBLING-PHOTO',privateOpaque452:{keep:'sibling'}});
  original.guardians[0].studentIds.push('UNCHANGED-SIBLING');original.guardians[0].childrenIds.push('UNCHANGED-SIBLING');original.guardians[0].childNames.push('أخت حالية محفوظة');original.users[1].studentIds.push('UNCHANGED-SIBLING');
  original.staff=[{id:'ST1',name:'معلم اختبار اصطناعي',active:true,branchId:'MAIN'}];
  const s=await seed(original,'historical452-new-year-family-mirrors'),prepared=F.execute(s.database),proof=await runJournal(s,prepared.after,{multipart:true});
  const stored=(await fresh(s)).database;
  for(const key of ['invoices','payments','financialVouchers','expenses','salaryTransactions','financialYears','settings'])assert.deepEqual(stored[key],s.database[key]);
  assert.deepEqual(stored.grades.find(row=>row.id==='G2026'),s.database.grades.find(row=>row.id==='G2026'));
  assert.deepEqual(stored.enrollments.find(row=>row.id==='E2026'),s.database.enrollments.find(row=>row.id==='E2026'));
  assert.equal(stored.students.find(row=>row.id==='S1').photo,s.database.students.find(row=>row.id==='S1').photo);
  assert.equal(stored.students.find(row=>row.id==='S1').privateMedicalNote,s.database.students.find(row=>row.id==='S1').privateMedicalNote);
  assert.equal(stored.guardians.find(row=>row.id==='G1').photo,s.database.guardians.find(row=>row.id==='G1').photo);
  const guardian=stored.guardians.find(row=>row.id==='G1');assert.equal(guardian.studentIds.length,3);assert.equal(guardian.childrenIds.length,3);assert.equal(guardian.childNames.length,3);
  assert.deepEqual(stored.students.find(row=>row.id==='UNCHANGED-SIBLING'),s.database.students.find(row=>row.id==='UNCHANGED-SIBLING'));
  const pupilEffects=F.D.diff(s.database,prepared.after).filter(change=>change.path[0]==='students'&&change.path[1]?.id==='S1');assert(pupilEffects.length>=2,'exercise multiple existing pupil field changes');
  proved('historical452 fresh authoritative read preserves photos/custom fields/current results/all finance after multiple family field writes');
  for(const [id,label]of [['P1','parent'],['U1','student'],['UNCHANGED-TEACHER','untouched-teacher']]){
   const originalUser=s.database.users.find(user=>user.id===id),currentUser=stored.users.find(user=>user.id===id);assert(originalUser&&currentUser);
   for(const field of ['permissions','privateOpaque452','role','active','branchId','passwordHash','passwordSalt','isFullAdmin'])assert.deepEqual(currentUser[field],originalUser[field]);
   const login=await fresh(s,originalUser,label);assert.equal(String(login.user?.id||login.database.users.find(user=>user.username===originalUser.username)?.id),id);
  }
  proved('historical452 existing parent/student and untouched teacher still authenticate with their original password and permissions');
  scenarios.push({name:s.name,...proof.record,authoritativeRead:true,originalPasswordLogins:3});
 }
 {
  const s=await seed(F.base(),'historical452-two-terms-offline-correction'),one=F.execute(s.database),two=F.execute(one.after,{yearId:one.receipt.yearId,commandId:'HIST452-HTTP452-SECONDTERM',term:'الفصل الثاني',at:'2026-10-28T12:01:00.000Z'}),three=F.execute(two.after,{yearId:one.receipt.yearId,commandId:'HIST452-HTTP452-CORRECTION',total:49,final:29,at:'2026-10-28T12:02:00.000Z'});
  const proof=await runJournal(s,three.after,{multipart:true});assert.equal(proof.received.v12.operationLedger.filter(row=>row.kind==='historicalResults452').length,3);
  assert.equal(proof.received.historicalResultImports.length,2);assert.equal(proof.received.academicHistory.length,2);assert(proof.received.academicHistory.every(row=>row.avg===99));
  proved('historical452 dependent first/second semester and correction commit together then immutable retry keeps every ID and complete annual total');scenarios.push({name:s.name,...proof.record,commands:3});
 }
 {
  const original=F.base();original.students[0].active=false;original.students[0].status='archived';
  const s=await seed(original,'historical452-inactive-existing-pupil'),prepared=F.execute(s.database),proof=await runJournal(s,prepared.after),stored=(await fresh(s)).database;
  const pupil=stored.students.find(row=>row.id==='S1');assert.equal(pupil.active,false);assert.equal(pupil.status,'archived');assert.equal(pupil.photo,s.database.students[0].photo);
  assert(stored.academicHistory.some(row=>row.studentId==='S1'));assert(stored.studentGuardians292.some(row=>row.studentId==='S1'&&row.guardianId==='G1'));
  for(const key of ['invoices','payments','financialVouchers','expenses','salaryTransactions'])assert.deepEqual(stored[key],s.database[key]);
  proved('historical452 existing inactive pupil receives old results and verified family links without reactivation or financial changes');scenarios.push({name:s.name,...proof.record,inactivePreserved:true});
 }
 {
  const s=await seed(F.base(),'historical452-thousand-grades-multipart'),names=Array.from({length:100},(_,i)=>'طالب تاريخي تجريبي رقم '+String(i).padStart(4,'0')),subjects=Array.from({length:10},(_,i)=>'مادة تجريبية '+i),prepared=F.execute(s.database,{names,subjects,commandId:'HIST452-HTTP452-LARGE0001'});
  const proof=await runJournal(s,prepared.after,{multipart:true});assert(proof.record.changes>200);assert(proof.record.operationCount>1);assert.equal(proof.received.grades.length,1001);assert.equal(proof.received.academicHistory.length,100);
  proved('historical452 more than 200 exact effects and 1000 marks expose no Prepared business effect and commit once across parts');scenarios.push({name:s.name,...proof.record,students:100,grades:1000});
 }
 {
  const original=F.base();original.years.push({id:'OLD2024',name:'2024 / 2025',start:'2024-09-01',end:'2025-06-30',active:false,archived:true,historical:true});original.classes.push({id:'OLD-C',name:'صف آخر محفوظ',yearId:'OLD2024',active:false,archived:true});
  original.students.push({id:'OTHER-ARCHIVED',name:'طالب آخر غير مستورد',fullName:'طالب آخر غير مستورد',guardianId:'G1',status:'historical',historicalOnly:true});
  original.grades.push(...Array.from({length:4000},(_,i)=>({id:'PRESERVED-ARCHIVE-'+i,yearId:'OLD2024',studentId:'OTHER-ARCHIVED',classId:'OLD-C',subjectId:'ARCHIVE-SUBJECT-'+i,term:i%2?'الفصل الأول':'الفصل الثاني',total:40,approved:true,privateArchiveText:'synthetic immutable archive '+i})));
  const s=await seed(original,'historical452-narrow-existing-year'),prepared=F.execute(s.database,{yearId:'OLD2024',commandId:'HIST452-HTTP452-SCOPED0001'}),proof=await runJournal(s,prepared.after);
  const timing=proof.record.serverTiming||'',match=timing.match(/scoped_rows_read;desc="(\d+)"/);assert(match,'native aggregate read counters required');assert(Number(match[1])<1000,'unrelated old-year grade bodies must not be loaded');
  const stored=(await fresh(s)).database;assert.deepEqual(stored.grades.filter(row=>String(row.id).startsWith('PRESERVED-ARCHIVE-')),s.database.grades.filter(row=>String(row.id).startsWith('PRESERVED-ARCHIVE-')));
  proved('historical452 existing-year import reads only relevant pupil history and preserves 4000 official unrelated grades');scenarios.push({name:s.name,...proof.record,unrelatedGrades:4000,scopedRowsRead:Number(match[1])});
 }
 const failures=[
  ['forged-grade',after=>{after.grades.find(row=>row.yearId!=='Y2026').total=1;}],
  ['mixed-invoice',after=>{after.invoices[0].total+=1;}],
  ['mixed-permissions',after=>{after.users.find(user=>user.id==='P1').permissions.untouched.view=false;}],
  ['foreign-school',after=>{after.v12.operationLedger.at(-1).request.schoolId='OTHER-SCHOOL';}],
  ['current-year',after=>{const request=after.v12.operationLedger.at(-1).request;request.yearId='Y2026';request.newYearLabel='';}],
  ['missing-command',after=>{after.v12.operationLedger=[];}],
  ['forged-receipt',after=>{after.v12.operationLedger.at(-1).affected=[];}]
 ];
 for(const [name,edit]of failures){
  const s=await seed(F.base(),'historical452-reject-'+name),after=F.execute(s.database).after;edit(after);const op=await oneWire(s,after);
  const reply=(await post({...s.first.auth,action:'sync_push',operations:[op]},s.name+' expected rejection')).body;assert(reply.rejectedOperations.some(row=>row.operationId===op.operationId));assert(!reply.acknowledgedOperationIds?.includes(op.operationId));
  const status=(await post({...s.first.auth,action:'sync_status',operationIds:[op.operationId]},s.name+' durable Failed receipt')).body;
  assert(status.operations.some(row=>row.operationId===op.operationId&&row.payloadHash===op.payloadHash&&row.phase==='Failed'&&row.status!=='Applied'));
  await unchanged(s,s.database,s.name);proved('historical452 '+name+' remains Failed with original hash and zero persisted academic/account/financial effects');scenarios.push({name:s.name,rejected:true,operationId:op.operationId,payloadHash:op.payloadHash});
 }
 {
  const s=await seed(F.base(),'historical452-rejected-neighbor'),bad=F.execute(s.database).after;bad.grades.find(row=>row.yearId!=='Y2026').total=1;
  const good=F.execute(s.database,{newYearLabel:'2023 / 2024',commandId:'HIST452-HTTP452-VALIDNEIGHBOR'}),badOp=await oneWire(s,bad),goodOp=await oneWire(s,good.after);
  const response=(await post({...s.first.auth,action:'sync_push',operations:[badOp,goodOp]},s.name+' rejected then independent valid')).body;
  assert(response.rejectedOperations.some(row=>row.operationId===badOp.operationId));assert(response.acknowledgedOperationIds.includes(goodOp.operationId));
  const stored=(await fresh(s)).database;assert.equal(stored.years.length,2);assert.equal(stored.years.at(-1).name,'2023 / 2024');assert.equal(stored.v12.operationLedger.filter(row=>row.kind==='historicalResults452').length,1);
  proved('historical452 rejected import never blocks an independent valid import in the same request');scenarios.push({name:s.name,rejectedOperation:badOp.operationId,appliedOperation:goodOp.operationId});
 }
 return {syntheticOnly:true,checks,scenarios};
}
module.exports={run};
