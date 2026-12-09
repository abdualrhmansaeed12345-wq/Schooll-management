'use strict';
// Synthetic fixtures run production modules. No sockets, school data or real accounts.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),clone=x=>JSON.parse(JSON.stringify(x));
const D=require(path.join(raw,'operation-delta250.js')),N=require(path.join(raw,'notification-year312-core.js')),P=require(path.join(raw,'grade-policy-core.js')),C=require(path.join(raw,'portal-core.js'));
const stamp='2026-10-29T01:00:00.000Z',term='الفصل الأول';
const {native,database,bookFixture}=require('./notification-fixtures451.cjs');
function publicationFixture(ctx){
 const db=database();ctx.SchoolErpCore.init(db);
 for(const student of db.students)for(const subjectId of ['SUB1','SUB2']){
  const grade={id:'M-'+student.id+'-'+subjectId,studentId:student.id,classId:'C1',subjectId,yearId:'Y1',term,month:'2026-10',mode:'monthly',attendanceScore:18,practical:35,oral:15,assignments:18};db.monthlyAssessments.push(grade);const cycle=ctx.SchoolGradeWorkflowCore.transfer(db,grade,db.users[1],{id:'CYCLE-'+grade.id,at:stamp});
  Object.assign(cycle,{teacherRequestId424:'REQUEST451',teacherRequestCount424:4,submittedBatchId336:'SUBMIT451'});
 }
 for(const row of db.v12.gradeSubmissions){ctx.SchoolGradeWorkflowCore.transition(db,row,db.users[0],'start_review','',{at:stamp});ctx.SchoolGradeWorkflowCore.transition(db,row,db.users[0],'approve','',{at:stamp});}
 return db;
}
function publish(ctx,db,subjectId,batch){const touched=db.v12.gradeSubmissions.filter(row=>row.subjectId===subjectId);for(const row of touched){ctx.SchoolGradeWorkflowCore.transition(db,row,db.users[0],'publish','',{at:stamp});row.publishedBatchId336=batch;}ctx.__notice451.familyPublications404(db,touched,db.users[0]);return touched;}
function input(before,after,id='OP-SYNTH451'){const changes=D.diff(before,after);return {before,after:D.apply(before,changes),actor:before.users[0],changes,operationId:id,compactValidation350:true};}
function validate(ctx,before,after,id){const x=input(before,after,id),proposed=clone(x.after),out=ctx.SchoolNativeApi337.validate(x);return out.canonicalChanges350?D.apply(proposed,clone(out.canonicalChanges350)):out.database;}
test('separately published subjects produce one monthly notice per pupil and keep recipient privacy',()=>{
 const ctx=native(),db=publicationFixture(ctx);publish(ctx,db,'SUB1','BATCH1');const ids=db.v12.notifications.map(row=>row.id),created=db.v12.notifications.map(row=>row.createdAt);publish(ctx,db,'SUB2','BATCH2');
 assert.equal(db.v12.notifications.length,2);assert.deepEqual(db.v12.notifications.map(row=>row.id),ids);assert.deepEqual(db.v12.notifications.map(row=>row.createdAt),created);
 const first=db.v12.notifications.find(row=>row.studentId==='S1');assert.deepEqual([...first.recipients].sort(),['P1','P3','U1']);assert.equal(first.public,false);assert.ok(!first.recipients.includes('ADMIN')&&!first.recipients.includes('T1'));
 const viewed=ctx.SchoolNativeApi337.notificationProject404({database:db,actor:db.users.find(row=>row.id==='P1')});assert.equal(viewed.notifications.filter(row=>row.type==='grade_publication404').length,1);
 const id=first.id;db.users.find(row=>row.id==='P3').v12Permissions={notifications:{view:false}};ctx.__notice451.familyPublications404(db,db.v12.gradeSubmissions,db.users[0]);assert.equal(db.v12.notifications.find(row=>row.id===id).recipients.includes('P3'),false);
});
test('legacy publication keys remain readable and later subjects reuse the existing notice identity',()=>{
 const ctx=native(),db=publicationFixture(ctx),rows=publish(ctx,db,'SUB1','BATCH1');for(const n of db.v12.notifications){const cycle=rows.find(row=>row.studentId===n.studentId);n.publicationKey404=ctx.__notice451.legacyPublicationKey451(cycle);n.id='LEGACY-'+n.studentId;}
 const prior=clone(db.v12.notifications),before=ctx.SchoolNativeApi337.notificationProject404({database:db,actor:db.users[2]});assert.equal(before.notifications.filter(row=>row.type==='grade_publication404').length,1);
 publish(ctx,db,'SUB2','BATCH2');assert.deepEqual(db.v12.notifications.map(row=>row.id),prior.map(row=>row.id));assert.deepEqual(db.v12.notifications.map(row=>row.createdAt),prior.map(row=>row.createdAt));assert.equal(ctx.SchoolNativeApi337.notificationProject404({database:db,actor:db.users[2]}).notifications.filter(row=>row.type==='grade_publication404').length,1);
});
test('legacy teacher approval and publication use stable period identities across separate accepted operations',()=>{
 const ctx=native();let db=publicationFixture(ctx);for(const row of db.v12.gradeSubmissions){delete row.teacherRequestId424;delete row.teacherRequestCount424;delete row.submittedBatchId336;row.status='under_review';delete row.approvedAt;delete row.approvedBy;delete row.approvedByName;}db.v12.operationLedger=db.v12.operationLedger.filter(row=>row.action!=='approve');
 const template=db.monthlyAssessments[0];db.users.push({id:'T2',role:'teacher',staffId:'ST2',active:true});db.staff.push({id:'ST2',name:'Other synthetic teacher',userId:'T2',active:true});db.classSubjects.find(row=>row.subjectId==='SUB3').staffId='ST2';for(const spec of [{id:'NEXT-MONTH',month:'2026-11',subjectId:'SUB1',teacher:'T1'},{id:'OTHER-TEACHER',month:'2026-10',subjectId:'SUB3',teacher:'T2'}]){const grade={...template,...spec};delete grade.teacher;db.monthlyAssessments.push(grade);const cycle=ctx.SchoolGradeWorkflowCore.transfer(db,grade,db.users.find(row=>row.id===spec.teacher),{id:'CYCLE-'+spec.id,at:stamp});ctx.SchoolGradeWorkflowCore.transition(db,cycle,db.users[0],'start_review','',{at:stamp});}
 for(const action of ['approve','publish'])for(const cycle of [...db.v12.gradeSubmissions]){const after=clone(db),row=after.v12.gradeSubmissions.find(r=>r.id===cycle.id);ctx.SchoolGradeWorkflowCore.transition(after,row,after.users[0],action,'',{at:stamp});db=validate(ctx,db,after,'OP-'+action+'-'+cycle.id);}
 for(const action of ['approve','publish']){const notices=db.v12.notifications.filter(row=>row.type==='grade_workflow'&&row.workflowAction326===action);assert.equal(notices.length,3,action);assert.equal(notices.filter(row=>row.recipients.includes('T1')&&row.month==='2026-10').length,1);assert.equal(notices.filter(row=>row.recipients.includes('T1')&&row.month==='2026-11').length,1);assert.equal(notices.filter(row=>row.recipients.includes('T2')).length,1);}
 assert.equal(db.v12.notifications.filter(row=>row.type==='grade_publication404').length,3);
 const notice=db.v12.notifications.find(row=>row.workflowAction326==='approve');assert.equal(notice.studentId,undefined);assert.equal(notice.subjectId,'');assert.match(notice.title,/2026-10/);
});
test('modern teacher request still waits for all pupils and emits one complete approval',()=>{
 const ctx=native(),db=publicationFixture(ctx),rows=db.v12.gradeSubmissions;rows.at(-1).status='under_review';delete rows.at(-1).approvedAt;
 assert.equal(ctx.SchoolGradeNotice416.plan(db,rows.slice(0,-1),db.users[0],'approve').length,0);rows.at(-1).status='approved';rows.at(-1).approvedAt=stamp;
 const notices=ctx.SchoolGradeNotice416.plan(db,[rows.at(-1)],db.users[0],'approve');assert.equal(notices.length,1);assert.equal(notices[0].gradeCount336,4);assert.equal(notices[0].studentCount416,2);
});
function ui(database,file='portal-tabs.js',extra={}){
 const handlers={},window={db:database,currentUser:database.users[0],SchoolPortalCore:C,SchoolNotificationYear312:N,SchoolWorkspaceCore:{admin:u=>u?.isFullAdmin===true},confirm:()=>true,saveDb:()=>true,setContent:(title,body)=>{window.markup=body;},...extra},document={readyState:'loading',addEventListener(type,fn){(handlers[type]??=[]).push(fn);},getElementById(){return null;},querySelector(){return null;}};
 let source=fs.readFileSync(path.join(raw,file),'utf8');if(file==='notification-admin255.js')source=source.replace('w.SchoolNotificationAdmin255={','w.__saveNotice451=saveForm451;w.SchoolNotificationAdmin255={');if(file==='communications-v56.js')source=source.replace('const api={show,compose','w.__saveCommunication451=saveNotification;const api={show,compose');vm.runInNewContext(source,{window,document,console,setTimeout,clearTimeout});
 const click=async(action,id)=>{const button={dataset:{ptAdmin:action,id}},event={target:{closest:s=>s==='[data-pt-admin]'?button:null},preventDefault(){},stopPropagation(){},stopImmediatePropagation(){}};for(const handler of handlers.click||[])await handler(event);};
 return {window,document,handlers,click};
}
function feedbackDatabase(){const db=database();db.v12.portalFeedback=['F1','F2','F3'].map((id,i)=>({id,kind:i===2?'suggestion':'complaint',subject:'Synthetic feedback '+id,message:'Original sender text',studentId:'S1',userId:'P1',guardianId:'G1',staffId:'',yearId:'Y1',status:'قيد المراجعة',createdAt:stamp}));return db;}
test('select all/delete selected affects only the chosen feedback inbox and is one audited server-valid group',async()=>{
 const db=feedbackDatabase(),before=clone(db),screen=ui(db);screen.window.SchoolPortalTabs.showAdmin('complaint');assert.match(screen.window.markup,/تحديد الكل/);assert.match(screen.window.markup,/حذف المحدد/);assert.match(screen.window.markup,/حذف الكل/);
 await screen.click('select-all');await screen.click('delete-selected');assert.ok(db.v12.portalFeedback[0].deletedAt);assert.ok(db.v12.portalFeedback[1].deletedAt);assert.equal(db.v12.portalFeedback[2].deletedAt,undefined);assert.deepEqual([...db.v12.operationLedger[0].after.ids],['F1','F2']);assert.equal(db.v12.operationLedger.length,1);assert.doesNotMatch(screen.window.markup,/Synthetic feedback F1/);
 const ctx=native();assert.doesNotThrow(()=>validate(ctx,before,clone(db)));assert.equal(db.v12.portalFeedback[0].message,'Original sender text');
});
test('feedback rejection rolls back only its exact tombstones and audit, preserving concurrent changes',async()=>{
 const db=feedbackDatabase();let resolve;const screen=ui(db,'portal-tabs.js',{saveDb:()=>new Promise(r=>{resolve=r;})});screen.window.SchoolPortalTabs.showAdmin('suggestion');const pending=screen.window.SchoolPortalTabs.deleteFeedback(true);assert.ok(db.v12.portalFeedback[2].deletedAt);
 db.v12.portalFeedback.push({id:'ARRIVAL',kind:'suggestion',message:'Concurrent arrival'});db.v12.portalFeedback[2].message='Concurrent message preserved';db.v12.operationLedger.push({id:'CONCURRENT'});resolve(false);await assert.rejects(pending,/تعذر حفظ/);
 assert.equal(db.v12.portalFeedback[2].deletedAt,undefined);assert.equal(db.v12.portalFeedback[2].message,'Concurrent message preserved');assert.equal(db.v12.portalFeedback.at(-1).id,'ARRIVAL');assert.deepEqual(db.v12.operationLedger.map(row=>row.id),['CONCURRENT']);
});
test('feedback reply permits only real server statuses, preserves original text and hides deleted items',async()=>{
 const db=feedbackDatabase(),before=clone(db),screen=ui(db);await assert.rejects(screen.window.SchoolPortalTabs.updateFeedback('F1','Reply','معتمد'),/حالة صحيحة/);assert.equal(db.v12.portalFeedback[0].response,undefined);
 assert.equal(await screen.window.SchoolPortalTabs.updateFeedback('F1','Synthetic reply','تم الحل'),true);assert.equal(db.v12.portalFeedback[0].reply,undefined);assert.equal(db.v12.portalFeedback[0].message,before.v12.portalFeedback[0].message);assert.doesNotThrow(()=>validate(native(),before,clone(db)));
 db.v12.portalFeedback[0].deletedAt=stamp;await assert.rejects(screen.window.SchoolPortalTabs.updateFeedback('F1','again','تم الحل'),/حُذف/);
});
test('manual selected-pupil recipients include secondary guardians, respect live denial and clear stale scope fields',()=>{
 const db=database(),screen=ui(db,'notification-admin255.js');assert.deepEqual([...screen.window.SchoolNotificationAdmin255.recipients('student','WRONG-CLASS','S1','P2')].sort(),['P1','P3','U1']);
 db.users.find(row=>row.id==='P3').v12Permissions={notifications:{view:false}};assert.deepEqual([...screen.window.SchoolNotificationAdmin255.recipients('student','C1','S1','')].sort(),['P1','U1']);
 assert.deepEqual(clone(screen.window.SchoolNotificationAdmin255.audienceScope451('all','C1','S1','P1')),{classId:'',studentId:'',userId:''});assert.deepEqual(clone(screen.window.SchoolNotificationAdmin255.audienceScope451('student','WRONG','S1','P1')),{classId:'C1',studentId:'S1',userId:''});
});
test('same-actor financial admin notices are hidden without removing another actor, manual or unattributed notice',()=>{
 const db=database(),actor=db.users[0],base={yearId:'Y1',createdAt:stamp};
 for(const value of [{invoiceId:'I1'},{sourceFinancialId:'V1'},{sourceType:'payments'},{type:'تحديث مالي'}]){
  assert.equal(N.visible(db,{...base,...value,createdBy:actor.id},actor),false);assert.equal(N.visible(db,{...base,...value,createdBy:'OTHER'},actor),true);assert.equal(N.visible(db,{...base,...value},actor),true);
 }
 assert.equal(N.visible(db,{...base,type:'manual',createdBy:actor.id},actor),true);assert.equal(N.visible(db,{...base,type:'invoice',createdBy:'T1'},db.users[1]),true);
});
test('accepted delivery creates one private pupil/batch notice containing received and remaining books',()=>{
 const ctx=native(),x=bookFixture(ctx);ctx.SchoolNativeBooks350.validate(x);const notices=x.after.v12.notifications;assert.equal(notices.length,2);const first=notices.find(row=>row.studentId==='S1');assert.deepEqual([...first.recipients].sort(),['P1','P3','U1']);assert.match(first.body,/المستلمة \(2\).*B1.*B2/);assert.match(first.body,/المتبقية \(1\).*B3/);assert.equal(first.public,false);assert.equal(first.sourceType,'bookDistributions');
 const original=clone(notices);ctx.SchoolNativeBooks350.validate(x);assert.deepEqual(clone(x.after.v12.notifications),original);assert.equal(x.before.v12.notifications.length,0);
});
test('rejected delivery cannot create a family notice and authoritative recipient permissions cannot be erased',()=>{
 const ctx=native(),bad=bookFixture(ctx);bad.after.bookDistributions[0].receivedBy='OTHER';assert.throws(()=>ctx.SchoolNativeBooks350.validate(bad));assert.equal(bad.after.v12.notifications.length,0);
 const x=bookFixture(ctx);x.liveNotificationAccounts451=clone(x.before.users);x.liveNotificationAccounts451.find(row=>row.id==='P1').v12Permissions={notifications:{view:false}};x.liveNotificationAccounts451.find(row=>row.id==='U1').roleTemplateActive=false;x.liveNotificationAccounts451.find(row=>row.id==='P3').roleTemplateScope={branchMode:'selected',branchIds:['OTHER'],dataScope:'all',academicYearMode:'all',financialYearMode:'all',userScope:'all',dataTypes:['communication']};x.before.classes[0].branchId=x.after.classes[0].branchId='BRANCH1';
 const notices=ctx.SchoolNativeBooks350.deliveryNotices451(x);assert.equal(notices.some(row=>row.studentId==='S1'),false);assert.deepEqual([...notices[0].recipients],['P2']);
});
test('a legacy appointment edit and cancellation keep original identity and produce scoped canonical notices',()=>{
 const ctx=native(),before=database(),old={id:'LEGACY-APPT',classId:'C1',studentId:'S1',guardianId:'G1',employeeId:'ST1',date:'2026-10-29',time:'10:00',reason:'Original appointment',status:'مجدول',createdAt:stamp};before.v12.appointments=[old];before.v12.notifications.push({id:'UNRELATED',yearId:'Y1',type:'manual',createdAt:stamp,recipients:['ADMIN']});
 const after=clone(before);Object.assign(after.v12.appointments[0],{reason:'Edited appointment',updatedAt:stamp,updatedBy:'ADMIN'});let accepted=validate(ctx,before,after);assert.equal(accepted.v12.appointments[0].yearId,undefined);assert.equal(accepted.v12.appointments[0].createdBy,undefined);assert.ok(accepted.v12.notifications.some(n=>n.id==='UNRELATED'));
 const edited=accepted.v12.notifications.filter(n=>n.sourceType==='v12.appointments');assert.equal(edited.length,2);assert.deepEqual(edited.flatMap(row=>[...row.recipients]).sort(),['P1','P3','T1','U1']);assert.ok(edited.every(row=>row.sourceId===old.id));assert.equal(edited.find(row=>row.recipients.includes('T1')).studentId,undefined);
 const cancelled=clone(accepted);Object.assign(cancelled.v12.appointments[0],{status:'ملغى',cancelledAt:'2026-10-29T01:01:00.000Z',cancelledBy:'ADMIN',updatedAt:'2026-10-29T01:01:00.000Z',updatedBy:'ADMIN'});accepted=validate(ctx,accepted,cancelled,'OP-CANCEL451');assert.ok(accepted.v12.notifications.some(n=>/إلغاء موعد/.test(n.title)));assert.ok(accepted.v12.notifications.every(n=>n.id==='UNRELATED'||!n.recipients.includes('ADMIN')));
});
test('family grade notices navigate to results, while teacher requests retain the review destination',()=>{const R=require(path.join(raw,'notification-routes255.js'));assert.equal(R.destination({type:'grade_publication404',sourceType:'gradeSubmissions',targetRoute:'grades'}),'grades');assert.equal(R.destination({type:'grade_workflow',sourceType:'gradeSubmissions'}),'workflowApprovalsV121');});

function noticeForm(values){const fields=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}]));return {elements:fields,...fields,querySelector(){return {disabled:false};}};}
test('selected-pupil notice saved by the real form passes full validation and rejects forged recipients, actor or stale scope',async()=>{
 const db=database(),before=clone(db),screen=ui(db,'notification-admin255.js'),form=noticeForm({title:'Synthetic selected-pupil notice',body:'Private message',type:'إشعار عام',audience:'student',classId:'STALE-CLASS',studentId:'S1',userId:'P2',scheduledAt:'',targetRoute:''});
 assert.equal(await screen.window.__saveNotice451(form,{}, {remove(){}}),true);const ctx=native(),accepted=validate(ctx,before,clone(db));assert.equal(accepted.v12.notifications.length,1);assert.deepEqual(accepted.v12.notifications[0].recipients.sort(),['P1','P3','U1']);assert.equal(accepted.v12.notifications[0].classId,'C1');assert.equal(accepted.v12.notifications[0].userId,'');assert.equal(accepted.v12.notifications[0].public,false);
 for(const change of [row=>row.recipients=['P2'],row=>row.recipients=['UNKNOWN'],row=>row.createdBy='T1',row=>row.yearId='OTHER-YEAR',row=>row.userId='P2',row=>row.classId='OTHER-CLASS']){const after=clone(db);change(after.v12.notifications[0]);assert.throws(()=>validate(ctx,before,after));}
 const denied=clone(before);denied.users.find(row=>row.id==='U1').v12Permissions={notifications:{view:false}};assert.throws(()=>validate(ctx,denied,{...clone(db),users:clone(denied.users)}));
 const edited=clone(accepted);Object.assign(edited.v12.notifications[0],{type:'تعميم',updatedAt:stamp,updatedBy:'ADMIN'});const updated=validate(ctx,accepted,edited);const archived=clone(updated);Object.assign(archived.v12.notifications[0],{active:false,archivedAt:stamp,archivedBy:'ADMIN',updatedAt:stamp,updatedBy:'ADMIN'});assert.doesNotThrow(()=>validate(ctx,updated,archived));
});
test('circular creation and audited deletion use the real composer and preserve original content',async()=>{
 const db=database(),before=clone(db),screen=ui(db,'communications-v56.js'),form=noticeForm({type:'تعميم عام',scope:'all',classId:'C1',studentId:'S1',title:'Synthetic circular',message:'Original school circular',scheduledAt:'2026-10-29T10:00'});
 assert.equal(await screen.window.__saveCommunication451(form),true);assert.equal(db.v12.notifications.length,1);assert.equal(db.announcements.length,1);assert.equal(db.announcements[0].classId,'');assert.equal(db.announcements[0].studentId,'');assert.equal(db.announcements[0].notificationId,db.v12.notifications[0].id);
 const ctx=native(),accepted=validate(ctx,before,clone(db)),prior=clone(accepted),screen2=ui(accepted,'communications-v56.js');assert.equal(await screen2.window.SchoolCommunicationsV56.deleteNotification(accepted.v12.notifications[0].id),true);assert.equal(accepted.v12.operationLedger.length,1);assert.equal(accepted.v12.operationLedger[0].after.count,2);assert.ok(accepted.announcements[0].deletedAt&&accepted.v12.notifications[0].deletedAt);assert.equal(accepted.announcements[0].message,'Original school circular');assert.doesNotThrow(()=>validate(ctx,prior,clone(accepted)));
 const tampered=clone(accepted);tampered.announcements[0].message='Forged historical edit';assert.throws(()=>validate(ctx,prior,tampered));const noAudit=clone(accepted);noAudit.v12.operationLedger=[];assert.throws(()=>validate(ctx,prior,noAudit));const wrongActor=input(prior,clone(accepted));wrongActor.actor=prior.users[1];assert.throws(()=>ctx.SchoolNativeApi337.validate(wrongActor));
});
test('native-query fixture has independent expected sets matching JavaScript visibility',()=>{
 const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'notification-financial-sql451.json'),'utf8'));
 for(const item of fixture.cases){const user=fixture.database.users.find(row=>row.id===item.userId);assert.deepEqual(fixture.database.v12.notifications.filter(row=>N.visible(fixture.database,row,user)).map(row=>row.id).sort(),[...item.expected].sort());}
});
