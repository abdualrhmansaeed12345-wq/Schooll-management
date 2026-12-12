(function (root) {
'use strict';
const C=root.SchoolPortalCore,G=root.SchoolGradeWorkflowCore,P=root.SchoolGradePolicyCore,D=root.SchoolDelta250;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??''),copy=x=>JSON.parse(JSON.stringify(x));
function account(d,u){const live=rows(d,'users').find(x=>same(x.id,u.id));if(!live||live.active===false||live.deletedAt)throw Error('الحساب معطل أو غير موجود.');return live;}
function safeUser(u){const x=copy(u);for(const k of ['password','temporaryPassword','passwordHash','passwordSalt','hash','salt','syncToken','fixedSecurityCode','notificationToken','notificationSession','pin','otpSecret','resetToken','activationToken'])delete x[k];return x;}
function project(x){
 return C.withProjectionScope355(x.database,()=>projectScoped355(x));
}
// Only the read projection gains a display image. The attachment remains
// the sole source of truth; the canonical pupil record and audit are untouched.
function projectFamilyPhotos598(d,role,out){
 if(!['parent','student'].includes(role)||!Array.isArray(d.profilePhotoRows598))return;
 const index=new Map(out.students.map(p=>[String(p.id),[]]));
 for(const r of d.profilePhotoRows598){const group=index.get(String(r?.studentId));if(group)group.push(r);}
 for(const p of out.students){
  const resolved=root.SchoolStudentAttachments292.profilePhotoState599(d,p,index.get(String(p.id)));
  if(!resolved.managed)continue;
  for(const key of ['photo','photoData','photoUrl','image','avatar'])delete p[key];
  if(resolved.photo)p.photo=resolved.photo;
 }
}
function projectScoped355(x){
 const d=x.database,u=account(d,x.actor),role=C.profileRole(u);
 if(role==='tailor'){
  const pick=(r,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(r||{},k)).map(k=>[k,copy(r[k])]));
  const active=r=>!!r&&r.active!==false&&!r.deletedAt&&!r.cancelledAt;
  const supplier=rows(d,'suppliers').find(r=>same(r.id,u.tailorSupplierId)&&active(r));
  const settings=pick(d.settings,['schoolName','schoolNameEn','schoolCode','academicYearId','timezone']);
  const own=!!supplier&&!!u.tailorSupplierId&&u.isFullAdmin!==true&&u.dataScope==='assigned';
  const parents=own?rows(d,'schoolSupplies').filter(r=>active(r)&&r.type==='uniform'&&!r.parentItemId&&same(r.tailorSupplierId,u.tailorSupplierId)):[];
  const child=rows(d,'schoolSupplies').filter(r=>active(r)&&r.type==='uniform'&&parents.some(p=>same(p.id,r.parentItemId)));
  const assigned=new Map([...parents,...child].map(r=>[String(r.id),r]));
  const policies=parents.map(p=>({...pick(p,['id','name','measurementAddress','measurementInstructions']),components:Array.isArray(p.uniformComponents584)?p.uniformComponents584.map(name=>({name})):child.filter(c=>same(c.parentItemId,p.id)).map(c=>pick(c,['id','name']))}));
  const students=new Map(rows(d,'students').filter(active).map(r=>[String(r.id),r]));
  const orders=rows(d,'inventoryRequests292').filter(r=>active(r)&&['parent_size','student_order'].includes(r.kind)&&r.itemType==='supply'&&assigned.has(String(r.itemId))&&same(r.yearId,settings.academicYearId)&&['approved','ready','completed'].includes(r.status)&&students.has(String(r.studentId))).map(r=>({...pick(r,['id','quantity','size','status','requestedAt']),itemName:String(assigned.get(String(r.itemId)).name||''),studentName:String(students.get(String(r.studentId)).fullName||students.get(String(r.studentId)).name||'')}));
  const billedStudents587=new Set();
  const billedOrders571=own?rows(d,'invoices').filter(r=>active(r)&&!r.cancelled&&same(r.yearId,settings.academicYearId)&&students.has(String(r.studentId))).flatMap(r=>(r.items||[]).filter(i=>i.uniform571?.version===571&&same(i.uniform571.supplierId,u.tailorSupplierId)).map(i=>{
   billedStudents587.add(String(r.studentId));
   const p=rows(d,'bookPurchases').find(b=>active(b)&&!b.cancelled&&same(b.supplierId,u.tailorSupplierId)&&same(b.uniformInvoiceId571,r.id)&&same(b.uniformFeePlanId571,i.feePlanId)&&same(b.uniformPolicyId571,i.uniform571.policyId));
   const events=rows(d.v12,'tailorProgress591').filter(e=>same(e.invoiceId,r.id)&&same(e.feePlanId,i.feePlanId)&&same(e.supplierId,u.tailorSupplierId)&&same(e.yearId,r.yearId));
   return {invoiceId:String(r.id),feePlanId:String(i.feePlanId||''),progress591:events.some(e=>e.stage==='ready')?'ready':events.some(e=>e.stage==='measured')?'measured':'pending',invoiceNumber:r.number,studentName:String(students.get(String(r.studentId)).fullName||students.get(String(r.studentId)).name||''),itemName:i.name,quantity:i.quantity,agreedCost:i.uniform571.unitCost,currency:i.uniform571.currency,recognized:p?Number(p.total):null,paid:p?Number(p.paid||0):0,remaining:p?Math.max(0,Number(p.total)-Number(p.paid||0)):null};
  })):[];
  const alerts584=billedOrders571.filter(r=>r.recognized==null).map(r=>({invoiceNumber:r.invoiceNumber,studentName:r.studentName,itemName:r.itemName,agreedCost:r.agreedCost,currency:r.currency}));
  const user=pick(u,['id','username','name','role','tailorSupplierId','active','dataScope','passwordVersion','passwordChangedAt','passwordResetAt','passwordSetupVersion','mustChangePassword','forcePasswordChange','sessionVersion']);
  return {database:{settings,users:[user],students:[],years:[],classes:[],v12:{scopedBootstrap:true,notifications:[]},tailorWork568:{version568:1,supplierId:u.tailorSupplierId,policies,orders,billedOrders571,alerts584,studentCount587:billedStudents587.size,supplierContact591:own?pick(supplier,['name','phone','address']):null,progressEnabled591:own&&rows(d,'years').some(y=>same(y.id,settings.academicYearId))&&!C.yearClosed(d,settings.academicYearId)}},user,role,financeAvailable:false};
 }
 if(role==='driver'){
  const view=root.SchoolTransportManagement292Core.driverView509(d,u),pick=(row,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(row||{},k)).map(k=>[k,copy(row[k])])),settings=pick(d.settings,['schoolName','schoolNameEn','schoolCode','academicYearId','financialYearId','timezone','transportDate509']);
  const out={settings,users:[safeUser(u)],students:view.students,staff:rows(d,'staff').filter(s=>same(s.id,u.staffId)).map(s=>pick(s,['id','name','fullName','branchId','active','status'])),years:rows(d,'years').filter(y=>same(y.id,settings.academicYearId)).map(y=>pick(y,['id','name','start','end','financialYearId','active','closed','locked','status'])),classes:[],transportAssignments:view.assignments,routes:view.routes,buses:view.buses,routeStops292:view.stops,transportTrips292:view.trips,driverTransport509:{version509:1,date:view.date,staffPassengers:view.staffPassengers},v12:{leaveRequests:view.leaves,notifications:view.notifications,roleTemplates250:rows(d.v12,'roleTemplates250').filter(r=>same(r.id,u.role)).map(copy)}};
  const personal525=root.SchoolTransportManagement292Core.driverFinance525(d,u);if(personal525)out.driverFinance525=personal525;
  return {database:out,user:safeUser(u),role,financeAvailable:false};
 }
 const students=C.personalStudents(d,u),ids=new Set(students.map(s=>String(s.id))),classIds=new Set(students.map(s=>String(C.classId(d,s))));
 const assignments=C.assignments(d,u),settings={};
 for(const k of ['schoolName','schoolNameEn','schoolCode','academicYearId','financialYearId','baseCurrency','legacyCurrency','academicBoundariesVersion','closedYearIds','currency','timezone','homeworkMax','homeworkScoringMode','homeworkPointsPerSubmission','activeTerm','term1Start','term1End','term2Start','term2End','lessonCount','monitoringMax','attendanceMax','monthlyTestMax','termExamMax','attendancePolicy'])if(Object.hasOwn(d.settings||{},k))settings[k]=copy(d.settings[k]);
 const out={settings,users:[safeUser(u)],students:copy(students),classes:rows(d,'classes').filter(r=>classIds.has(String(r.id))),years:rows(d,'years'),subjects:rows(d,'subjects'),classSubjects:assignments,
  financialYears:rows(d,'financialYears'),guardians:rows(d,'guardians').filter(r=>same(r.id,u.guardianId)),staff:rows(d,'staff').filter(r=>same(r.id,u.staffId||u.teacherId)),v12:{}};
 projectFamilyPhotos598(d,role,out);
 Object.assign(out,C.scopedStudentRows(d,u,['enrollments','grades','monthlyAssessments','academicHistory','certificates','attendance','invoices','payments','financialVouchers']));
 out.invoices=rows(out,'invoices').map(row=>{
  if(!row.items?.some(i=>i.uniform571))return row;
  const view=copy(row);delete view.request;
  for(const line of view.items)if(line.uniform571){const p=line.uniform571;line.uniform571={version:571,policyId:p.policyId,unitPrice:p.unitPrice,currency:p.currency,measurementAddress:p.measurementAddress,measurementInstructions:p.measurementInstructions,components:p.components};}
  return view;
 });
 if(!C.can(d,u,'grades','view'))for(const table of ['grades','monthlyAssessments','academicHistory','certificates'])out[table]=[];
 // A secondary guardian link must survive the scoped download so the same
 // child remains visible locally; other guardians' links stay private.
 if(role==='parent')for(const table of ['guardianLinks','studentGuardians292'])out[table]=rows(d,table).filter(link=>link.active!==false&&!link.deletedAt&&same(link.guardianId,u.guardianId)&&ids.has(String(link.studentId))).map(link=>Object.fromEntries(['id','studentId','guardianId','active','yearId','academicYearId'].filter(key=>Object.hasOwn(link,key)).map(key=>[key,copy(link[key])])));
 // Return current semester locks in this account's existing class/student scope.
 // A school-wide lock has no class/student ID; it must remain visible locally.
 out.termStates=rows(d,'termStates').filter(r=>C.inYear(d,r)&&(!r.classId||classIds.has(String(r.classId)))&&(!r.studentId||ids.has(String(r.studentId)))&&(role!=='teacher'||!r.subjectId||assignments.some(a=>same(a.subjectId,r.subjectId)&&(!r.classId||same(a.classId,r.classId))))).map(copy);
 const termFields373=['id','name','title','yearId','academicYearId','order','start','end','startDate','endDate','active','status'];
 out.terms=rows(d,'terms').filter(r=>C.inYear(d,r)).map(r=>Object.fromEntries(termFields373.filter(k=>Object.hasOwn(r,k)).map(k=>[k,copy(r[k])])));
 if(role==='teacher'){
  for(const key of ['grades','monthlyAssessments'])out[key]=out[key].filter(r=>assignments.some(a=>same(a.classId,r.classId)&&same(a.subjectId,r.subjectId)));
  const staffIds361=new Set([u.staffId,u.teacherId,u.employeeId].filter(v=>v!=null&&v!=='').map(String));
  const userIds361=new Set([String(u.id)]);
  const people361=[...rows(d,'staff'),...rows(d,'teachers')];
  for(let pass=0;pass<3;pass++)for(const s of people361){
   const ids=['id','staffId','teacherId','employeeId'].map(k=>s[k]).filter(v=>v!=null&&v!=='').map(String),users=['userId','accountUserId','loginUserId','teacherUserId','employeeUserId'].map(k=>s[k]).filter(v=>v!=null&&v!=='').map(String);
   if(ids.some(id=>staffIds361.has(id))||users.some(id=>userIds361.has(id))){ids.forEach(id=>staffIds361.add(id));users.forEach(id=>userIds361.add(id));}
  }
  const owned361=r=>{
   const explicit=['staffId','teacherId','employeeId','userStaffId','payeeStaffId','beneficiaryStaffId','recipientStaffId'].map(k=>r[k]).filter(v=>v!=null&&v!=='').map(String);
   if(r.partyId!=null&&/staff|teacher|employee|معلم|موظف/.test(String(r.partyType||r.partyKind||r.partyRole||'')))explicit.push(String(r.partyId));
   return explicit.length?explicit.some(id=>staffIds361.has(id)):['userId','accountUserId','loginUserId','teacherUserId','employeeUserId'].some(k=>r[k]!=null&&userIds361.has(String(r[k])));
  };
  out.staff=people361.filter(s=>staffIds361.has(String(s.id))).map(copy);
  for(const key of ['financialVouchers','salaryTransactions','salaryPayments','staffPayments','employeePayments','teacherPayments','payroll','payrolls','salaryDeductions','staffDeductions','payrollDeductions','employeeDeductions','expenses','staffAttendance'])out[key]=rows(d,key).filter(r=>C.inYear(d,r)&&owned361(r)).map(copy);
  const openingFields361=['id','number','date','yearId','sourceYearId','partyId','partyType','staffId','amount','side','description','currency','status','active','closingBatchId','carryForwardId'];
  out.openingBalances=rows(d,'openingBalances').filter(r=>C.inYear(d,r)&&r.active!==false&&!r.deletedAt&&!r.cancelledAt&&owned361(r)).map(r=>Object.fromEntries(openingFields361.filter(k=>Object.hasOwn(r,k)).map(k=>[k,copy(r[k])])));
  settings.staffAttendancePolicy=Object.fromEntries(['workStart','workEnd','lateGraceMinutes','absenceDeductionAmount','lateDeductionPerMinute','maxLateDeduction','requireCheckOut'].filter(k=>Object.hasOwn(d.settings?.staffAttendancePolicy||{},k)).map(k=>[k,copy(d.settings.staffAttendancePolicy[k])]));
 }
 const gradeIds=new Set([...out.grades,...out.monthlyAssessments].map(r=>P.naturalKey({...r,mode:r.month?'monthly':'term'})));
 if(role!=='teacher')out.openingBalances=C.can(d,u,'finance','view')?students.flatMap(s=>C.partyOpeningBalances(d,'student',s.id)).map(copy):[];
 out.v12.onlinePaymentRequests=['parent','student'].includes(role)?rows(d.v12,'onlinePaymentRequests').filter(r=>ids.has(String(r.studentId))&&same(r.userId,u.id)).map(copy):[];
 out.v12.roleTemplates250=rows(d.v12,'roleTemplates250').filter(r=>same(r.id,u.role)).map(copy);
 out.v12.gradeSubmissions=rows(d.v12,'gradeSubmissions').filter(r=>ids.has(String(r.studentId))&&(role==='teacher'?same(r.by,u.id):r.published===true&&gradeIds.has(P.naturalKey(r)))).map(r=>{
  const projected=copy(r);
  if(['parent','student'].includes(role)&&r.mode==='term'){
   const grade=out.grades.find(g=>P.naturalKey({...g,mode:'term'})===P.naturalKey(r)),parts=grade&&P.termParts(d,grade);
   if(parts?.complete)projected.result330={assessment:parts.assessment,exam:parts.exam,total:parts.total};
  }
  return projected;
 });
 out.v12.gradeReopenGrants=role==='teacher'?rows(d.v12,'gradeReopenGrants').filter(r=>ids.has(String(r.studentId))):[];
 // notices() takes a single optional student filter, not a list.
 const visiblePublication404=new Set(out.v12.gradeSubmissions.filter(row=>row.status==='published'&&row.published===true).flatMap(publicationKeys451));
 out.v12.notifications=uniquePublicationNotices451(C.notices(d,u).filter(notice=>notice.type!=='grade_publication404'||C.can(d,u,'grades','view')&&visiblePublication404.has(notice.publicationKey404))).map(notice=>notice.type==='grade_publication404'?{...notice,recipients:[u.id]}:notice);out.announcements=[];
 const invoiceIds355=new Set(rows(out,'invoices').map(i=>String(i.id)));
 out.v12.installmentPlans=C.can(d,u,'finance','view')?rows(d.v12,'installmentPlans').filter(p=>p.active!==false&&!p.deletedAt&&!p.cancelledAt&&ids.has(String(p.studentId))&&invoiceIds355.has(String(p.invoiceId))).map(copy):[];
 // Bank details are public payment instructions; balances and GL links remain private.
 const branches360=new Set(students.flatMap(s=>[s.branchId,rows(d,'classes').find(c=>same(c.id,C.classId(d,s)))?.branchId]).filter(Boolean).map(String));
 const bankFields360=['id','name','type','active','currency','bankName','accountNo','accountNumber','iban','branchId','showToParents','showInParentPortal'];
 out.financialAccounts=['parent','student'].includes(role)&&C.can(d,u,'finance','view')?rows(d,'financialAccounts').filter(a=>a.type==='bank'&&a.active!==false&&!a.deletedAt&&!a.cancelled&&a.showToParents!==false&&a.showInParentPortal!==false&&(!a.branchId||branches360.has(String(a.branchId)))).map(a=>Object.fromEntries(bankFields360.filter(k=>Object.hasOwn(a,k)).map(k=>[k,copy(a[k])]))):[];
 out.homeworks=rows(d,'homeworks').filter(r=>classIds.has(String(r.classId)));out.homeworkSubmissions=rows(d,'homeworkSubmissions').filter(r=>ids.has(String(r.studentId)));
 out.timetable=rows(d,'timetable').filter(r=>classIds.has(String(r.classId)));
 // Family portal reads only published exam dates for the current classes; never
 // download unpublished schedules, classmates, private users or invigilator IDs.
 const examClasses538=role==='teacher'?new Set(assignments.map(a=>String(a.classId))):classIds;
 const seenExams538=new Set(),publishedFields538=['id','classId','subjectId','yearId','academicYearId','date','start','end','room','term','published','notes'];
 out.v12.examSchedules=[...rows(d.v12,'examSchedules'),...rows(d,'examSchedules')].filter(r=>{
  const key=String(r?.id||'');if(!key||seenExams538.has(key)||r.active===false||r.deletedAt||r.published!==true||!C.inYear(d,r)||!examClasses538.has(String(r.classId)))return false;
  seenExams538.add(key);return true;
 }).map(r=>Object.fromEntries(publishedFields538.filter(k=>Object.hasOwn(r,k)).map(k=>[k,copy(r[k])])));

 out.transportAssignments=rows(d,'transportAssignments').filter(r=>ids.has(String(r.studentId)));
 out.transportRequests292=rows(d,'transportRequests292').filter(r=>ids.has(String(r.studentId)));
 if(role==='teacher'){
  const T=root.SchoolTransportManagement292Core,staff=T.staffIdentity509(d,u),own=r=>r.passengerKind==='staff'&&staff&&same(r.staffId,staff.id)&&C.inYear(d,r),pick=(row,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(row,k)).map(k=>[k,copy(row[k])]));
  out.transportRequests292.push(...rows(d,'transportRequests292').filter(own).map(copy));out.transportAssignments.push(...rows(d,'transportAssignments').filter(own).map(copy));
  // Missing legacy roster and an explicitly empty annual selection have distinct
  // payroll semantics. Never manufacture an empty roster while projecting a teacher.
  if(Object.hasOwn(d,'staffYears'))out.staffYears=rows(d,'staffYears').filter(r=>staff&&same(r.staffId||r.teacherId,staff.id)&&C.inYear(d,r)).map(copy);
  out.routes=rows(d,'routes').filter(r=>T.active(r)&&C.inYear(d,r)&&(!staff?.branchId||!r.branchId||same(r.branchId,staff.branchId))).map(r=>pick(r,['id','name','title','code','yearId','busId','vehicleId','branchId','fee','monthlyFee','currency','active','status']));
  const routeIds=new Set(out.routes.map(r=>String(r.id))),busIds=new Set(out.routes.map(r=>String(r.busId||r.vehicleId)));
  out.buses=rows(d,'buses').filter(b=>busIds.has(String(b.id))&&T.active(b)).map(b=>pick(b,['id','name','plate','number','branchId','active','status']));out.routeStops292=rows(d,'routeStops292').filter(r=>routeIds.has(String(r.routeId))&&T.active(r)).map(r=>pick(r,['id','name','routeId','direction','order','scheduledTime','active']));
  settings.transportManagement292=pick(d.settings?.transportManagement292||{},['enabled','allowMorningOnly','allowReturnOnly','blockSensitiveOffline']);
 }

 root.SchoolNativePortal362?.project(d,u,out);
 root.SchoolNativeRegistration392?.project399(d,u,out);
 // A student appointed class head keeps a private personal profile, while
 // its attendance roster needs classmates' identities and current enrollment.
 // Classmates' grades, money, guardian contacts and photos stay private.
 if(C.role(u)==='classHead'&&role==='student'&&(C.can(d,u,'students','view')||C.can(d,u,'attendance','view'))){
  const roster=C.students(d,u),rosterIds=new Set(roster.map(s=>String(s.id))),fields=['id','name','fullName','studentName','studentNo','studentNumber','number','code','classId','yearId','academicYearId','active','status'];
  const pick465=(row,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(row,k)).map(k=>[k,copy(row[k])]));
  out.students=roster.map(s=>ids.has(String(s.id))?copy(s):pick465(s,fields));
  out.enrollments=rows(d,'enrollments').filter(e=>rosterIds.has(String(e.studentId))&&same(e.yearId,C.year(d).id)&&e.active!==false&&!e.deletedAt&&!e.cancelledAt&&!e.cancelled).map(e=>pick465(e,['id','studentId','classId','yearId','academicYearId','active','status']));
  if(C.can(d,u,'attendance','view'))for(const key of ['attendance','attendancePeriods'])out[key]=rows(d,key).filter(r=>rosterIds.has(String(r.studentId))&&C.inYear(d,r)&&classIds.has(String(r.classId))).map(r=>pick465(r,['id','studentId','classId','yearId','date','term','period','subjectId','staffId','status','submitted','locked','excused','createdAt','updatedAt']));
 }
 return {database:out,user:safeUser(u),role,financeAvailable:C.can(d,u,'finance','view')};
}
function notice(d,row,title,recipients,id,extra={}){
 d.v12=d.v12||{};d.v12.notifications=rows(d.v12,'notifications');
 if(!d.v12.notifications.some(n=>same(n.id,id)))d.v12.notifications.push({id,title,message:title,recipients,public:false,type:'grade_workflow',sourceType:'gradeSubmissions',sourceId:extra.batch||row.id,targetRoute:'workflowApprovalsV121',createdAt:new Date().toISOString(),yearId:row.yearId,classId:row.classId,subjectId:row.subjectId,studentId:extra.batch?undefined:row.studentId,term:row.term,mode:row.mode,month:row.month||'',workflowAction326:extra.action||'submit',gradeBatchId336:extra.batch||'',...extra});
}
// Publication is validated before this function is reached. Build a private
// recipient view once per pupil, using the existing live family, permission and
// published-result predicates. No school-wide audience or draft grade is sent.
// A pupil's monthly result is one notification even when subjects arrive in
// separate publication operations. Keep the old key readable for stored notices.
function publicationKey404(row){return JSON.stringify(['period451',row.yearId,row.classId,row.studentId,row.term,row.mode,row.mode==='monthly'?row.month||'':''].map(value=>String(value??'')));}
function legacyPublicationKey451(row){return JSON.stringify([row.publishedBatchId336||row.id,Number(row.workflowRevision326||0),row.publishedAt||'',row.yearId,row.classId,row.studentId,row.term,row.mode,row.month||''].map(value=>String(value??'')));}
function publicationKeys451(row){return [publicationKey404(row),legacyPublicationKey451(row)];}
function uniquePublicationNotices451(notices){
 const selected=new Map();for(const notice of notices){if(notice.type!=='grade_publication404')continue;const key=publicationKey404(notice),old=selected.get(key);if(!old||notice.publicationKey404===key&&old.publicationKey404!==key||notice.publicationKey404===old.publicationKey404&&String(notice.createdAt||'')<String(old.createdAt||''))selected.set(key,notice);}
 return notices.filter(notice=>notice.type!=='grade_publication404'||selected.get(publicationKey404(notice))===notice);
}
function familyPublications404(d,published,actor,livePublicationAccounts404){
 const liveAccounts=Array.isArray(livePublicationAccounts404)?new Map(livePublicationAccounts404.filter(a=>a&&a.id!=null).map(a=>[String(a.id),a])):null;
 if(!published.length)return;
 const incoming=new Map(),students=new Map(rows(d,'students').map(s=>[String(s.id),s])),parents=new Map(),studentUsers=new Map(),indexes=[];
 for(const row of published){const sid=String(row.studentId);if(!incoming.has(sid))incoming.set(sid,new Map());incoming.get(sid).set(publicationKey404(row),row);}
 const append=(map,key,value)=>{key=String(key??'');if(!key)return;if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
 for(const u of rows(d,'users')){if(u.active===false||u.deletedAt)continue;const role=C.profileRole(u);if(role==='parent')append(parents,u.guardianId,u);else if(role==='student')append(studentUsers,u.studentId,u);}
 for(const [table,parent]of [['enrollments',d],['guardianLinks',d],['studentGuardians292',d],['grades',d],['monthlyAssessments',d],['termStates',d],['gradeSubmissions',d.v12],['gradeReopenGrants',d.v12]]){
  const map=new Map(),general=[];rows(parent,table).forEach((row,order)=>{const item={row,order};if(!row.studentId)general.push(item);else append(map,row.studentId,item);});indexes.push({table,map,general});
 }
 d.v12=d.v12||{};const notifications=d.v12.notifications=rows(d.v12,'notifications'),existing=new Map(notifications.map(n=>[String(n.id),n])),periods=new Map();
 for(const n of notifications)if(n.type==='grade_publication404'){const key=publicationKey404(n),old=periods.get(key);if(!old||String(n.createdAt||'')<String(old.createdAt||''))periods.set(key,n);}
 for(const [sid,groups]of incoming){
  const student=students.get(sid);if(!student)continue;const view={...d,students:[student],v12:{...d.v12}};
  for(const {table,map,general}of indexes)(['gradeSubmissions','gradeReopenGrants'].includes(table)?view.v12:view)[table]=general.concat(map.get(sid)||[]).sort((a,b)=>a.order-b.order).map(item=>item.row);
  const guardians=new Set([String(student.guardianId||'')]);for(const table of ['guardianLinks','studentGuardians292'])for(const link of rows(view,table))if(link.active!==false&&!link.deletedAt&&same(link.studentId,sid))guardians.add(String(link.guardianId||''));
  const members=new Map((studentUsers.get(sid)||[]).map(u=>[String(u.id),u]));for(const guardian of guardians)for(const u of parents.get(guardian)||[])members.set(String(u.id),u);view.users=[...members.values()].flatMap(user=>{if(!liveAccounts)return [user];const trusted=liveAccounts.get(String(user.id));return trusted&&trusted.active!==false&&!trusted.deletedAt?[{...user,...trusted}]:[];});
  const family=new Set(C.familyRecipients402(view,student).map(String)),candidates=view.users.filter(u=>family.has(String(u.id))&&C.can(view,u,'grades','view')&&C.can(view,u,'notifications','view'));
  if(!candidates.length)continue;
  P.withPolicyScope371(view,()=>P.withReadScope377(view,()=>{for(const [key,row]of groups){
   const cycles=rows(view.v12,'gradeSubmissions').filter(cycle=>cycle.status==='published'&&cycle.published===true&&publicationKey404(cycle)===key),records=cycles.map(cycle=>({cycle,grade:G.gradeRecord(view,cycle)})).filter(item=>item.grade);
   const recipients=candidates.filter(u=>C.addressed(view,u,{yearId:row.yearId,classId:row.classId,studentId:row.studentId,recipients:[u.id]},student)&&records.some(({cycle,grade})=>P.visible(view,grade,cycle.mode,C.profileRole(u)))).map(u=>u.id);
   if(!recipients.length)continue;
   const periodId='N404-GRADE-'+encodeURIComponent(key),old=existing.get(periodId)||periods.get(key),id=old?.id||periodId,title=row.mode==='monthly'?'نُشرت نتائج المتابعة الشهرية':'نُشرت نتيجة الفصل الدراسي',value={id,title,message:title+' — '+row.term+(row.mode==='monthly'?' — '+row.month:''),recipients,public:false,active:true,type:'grade_publication404',sourceType:'gradeSubmissions',sourceId:old?.sourceId||row.publishedBatchId336||row.id,targetRoute:'grades',createdAt:old?.createdAt||row.publishedAt,updatedAt:[old?.updatedAt||old?.createdAt||'',row.publishedAt||''].sort().at(-1),createdBy:old?.createdBy||actor.id,yearId:row.yearId,classId:row.classId,studentId:row.studentId,term:row.term,mode:row.mode,month:row.month||'',workflowAction326:'publish',gradeBatchId336:old?.gradeBatchId336||row.publishedBatchId336||'',publicationKey404:key};
   if(old){if(old.type!=='grade_publication404'||publicationKey404(old)!==key)throw Error('هوية إشعار النشر مستخدمة لسجل آخر.');Object.assign(old,value);}else{notifications.push(value);existing.set(id,value);periods.set(key,value);}
  }}));
 }
}
// Native polling uses the same current account and inbox predicates without
// building a full portal database. Grade values are not read: scoped record
// metadata, publication cycles and reopen grants are sufficient for visibility.
function notificationActor404(x){if(x.actor?.id==null||String(x.actor.id)==='')return null;const u=rows(x.database,'users').find(row=>same(row.id,x.actor.id));if(!u||u.active===false||u.deletedAt||['deleted','disabled'].includes(String(u.accountStatus||'').trim().toLowerCase()))return null;const until=Date.parse(String(u.blockedUntil||''));return Number.isFinite(until)&&until>Date.now()?null:u;}
function notificationAccess404(x){
 const d=x.database,u=notificationActor404(x);if(!u)return {allowed:false};
 return {allowed:root.SchoolNotificationYear312.mayReceive(d,u,root)};
}
function notificationOfficeRow404(d,u,n,index){
 const R=root.SchoolRolePermissions292Core,E=root.SchoolErpCore,W=root.SchoolWorkspaceCore;
 if(!R||!C.inYear(d,n)||n.active===false)return false;
 let addressed=false,own=false;
 if(Array.isArray(n.recipients)){if(!n.recipients.some(id=>same(id,u.id)))return false;addressed=own=true;}
 if(n.userId||n.recipientUserId){if(!same(n.userId||n.recipientUserId,u.id))return false;addressed=own=true;}
 if(n.targetRole&&!['all','عام','الجميع'].includes(n.targetRole)){if((W?.role({role:n.targetRole})||E?.role({role:n.targetRole})||C.role({role:n.targetRole}))!==(W?.role(u)||E?.role(u)||C.role(u)))return false;addressed=true;}
 if(!addressed&&n.public!==true&&!['all','عام','الجميع','public'].includes(n.target||n.audience||n.targetRole||n.type))return false;
 // A class/student reference narrows an explicit audience; it never grants
 // an office account every private notice attached to that class or pupil.
 const record=own?{...n,recipientUserId:u.id}:n,assigned=String(u.branchId||''),branches=new Set(),context={module:'notifications',dataType:'communication'};
 if(!R.recordAllowed(d,u,record,context))return false;
 const direct=R.recordBranch(d,record);if(direct)branches.add(direct);
 for(const [field,table]of [['classId','classes'],['studentId','students'],['staffId','staff'],['teacherId','staff']]){
  if(!n[field])continue;const linked=index(table).get(String(n[field]));if(!linked)return false;
  const branch=R.recordBranch(d,linked);if(branch)branches.add(branch);
  if(!R.recordAllowed(d,u,{...record,branchId:branch,academicYearId:linked.academicYearId||linked.yearId||record.academicYearId||record.yearId},context))return false;
 }
 if(branches.size>1||assigned&&[...branches].some(branch=>branch!==assigned))return false;
 const financial=!!n.invoiceId||!!n.sourceFinancialId||['invoice','invoices','invoice250','installmentPlan250','installment250','payments','financialVouchers'].includes(n.sourceType)||['invoice','installment','installmentDue','تحديث مالي'].includes(n.type);
 if(financial){
  if(!E?.can(d,u,'finance','view'))return false;
  const table=({invoice:'invoices',invoice250:'invoices',installmentPlan250:'v12.installmentPlans',installment250:'v12.installmentPlans'})[n.sourceType]||n.sourceType,source=n.invoiceId?index('invoices').get(String(n.invoiceId)):table&&n.sourceId?index(table).get(String(n.sourceId)):null;
  const finance={...record,...(source||{}),...(own?{recipientUserId:u.id}:{})},scope=R.effectiveScope(d,u);
  if(scope.financialYearMode!=='all'&&!finance.financialYearId&&!finance.fiscalYearId){
   const day=String(finance.date||finance.createdAt||'').slice(0,10),matching=rows(d,'financialYears').filter(year=>year.start&&year.end&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&year.start<=day&&day<=year.end);
   if(matching.length!==1)return false;finance.financialYearId=matching[0].id;
  }
  if(!R.recordAllowed(d,u,finance,{module:'finance',dataType:'financial'}))return false;
  const branch=R.recordBranch(d,finance);if(branch&&branches.size&&!branches.has(branch)||assigned&&branch&&branch!==assigned)return false;
 }
 return true;
}
function notificationProject404(x){
 const d=x.database,access=notificationAccess404(x);if(!access.allowed)return {allowed:false,notifications:[],nextChangeAt404:null};
 const u=notificationActor404(x),N=root.SchoolNotificationYear312,now=Date.now(),candidates=[...rows(d.v12,'notifications'),...rows(d,'announcements')],future=candidates.map(n=>Date.parse(n.scheduledAt||'')).filter(at=>Number.isFinite(at)&&at>now),nextChangeAt404=future.length?new Date(Math.min(...future)).toISOString():null;
 return C.withProjectionScope355(d,()=>P.withPolicyScope371(d,()=>P.withReadScope377(d,()=>G.withReadScope381(d,()=>{
  let notices;
  if(C.isPortal(u)){
   notices=C.notices(d,u);const keys=new Set(notices.filter(n=>n.type==='grade_publication404').map(n=>n.publicationKey404)),visible=new Set();
   if(keys.size&&C.can(d,u,'grades','view'))for(const cycle of rows(d.v12,'gradeSubmissions')){
    if(cycle.status!=='published'||cycle.published!==true)continue;const cycleKeys=publicationKeys451(cycle).filter(key=>keys.has(key));if(!cycleKeys.length)continue;
    const grade=G.gradeRecord(d,cycle);if(grade&&P.visible(d,grade,cycle.mode,C.profileRole(u)))for(const key of cycleKeys)visible.add(key);
   }
   notices=uniquePublicationNotices451(notices.filter(n=>n.type!=='grade_publication404'||visible.has(n.publicationKey404)));
  }else{
   const scope=N?.context(d,u),indexes=new Map(),index=table=>{if(!indexes.has(table)){const keys=String(table).split('.');let list=d;for(const key of keys)list=list?.[key];indexes.set(table,new Map((Array.isArray(list)?list:[]).map(row=>[String(row.id),row])));}return indexes.get(table);};
   notices=[...rows(d.v12,'notifications').filter(n=>!same(n.createdBy,u.id)).map(n=>({...n,_readKey:'n:'+n.id})),...rows(d,'announcements').filter(n=>!/واجب/.test(n.type||'')).map(n=>({...n,_readKey:'a:'+n.id}))].filter(n=>n.type!=='grade_publication404'&&(!N||N.visible(d,n,u,n._readKey.startsWith('a:')?'a:':'n:',scope))&&(!n.scheduledAt||Date.parse(n.scheduledAt)<=now)&&notificationOfficeRow404(d,u,n,index));
  }
  const fields=['id','title','body','message','type','priority','sourceType','sourceId','targetRoute','createdAt','updatedAt','scheduledAt','yearId','academicYearId','classId','studentId','staffId','term','mode','month','workflowAction326','gradeBatchId336','publicationKey404','_readKey','active','sound','invoiceId'];
  return {allowed:true,nextChangeAt404,notifications:notices.map(n=>{const out=Object.fromEntries(fields.filter(key=>Object.hasOwn(n,key)&&n[key]!==undefined).map(key=>[key,copy(n[key])]));out.title=String(n.title||'إشعار المدرسة');out.body=String(n.body||n.message||out.title);out.message=String(n.message||n.body||out.title);out.recipients=[u.id];out.public=false;return out;})};
 }))));
}
// Generate only when a verified roster is finalized, never from draft marks or polling.
function familyAbsences503(before,after,actor){
 if(after.settings?.absenceNotify===false)return;
 const pending=[],students=new Map(rows(after,'students').map(s=>[String(s.id),s]));
 for(const [table,locks]of [['attendance','attendanceLocks'],['attendancePeriods','attendancePeriodLocks']]){
  const prior=new Map(rows(before,locks).map(r=>[String(r.id),r]));
  const finalized=rows(after,locks).filter(r=>r.locked===true&&r.active!==false&&!r.deletedAt&&!r.cancelledAt&&prior.get(String(r.id))?.locked!==true);
  if(!finalized.length)continue;
  for(const row of rows(after,table)){
   if(row.submitted!==true||row.status!=='غائب'||row.excused||row.active===false||row.deletedAt||row.cancelledAt)continue;
   const lock=finalized.find(r=>same(r.yearId,row.yearId)&&same(r.classId,row.classId)&&r.date===row.date&&(table==='attendance'||same(r.period,row.period)&&same(r.subjectId,row.subjectId)));
   if(lock)pending.push({table,row,lock});
  }
 }
 if(!pending.length)return;
 after.v12=after.v12||{};const notices=after.v12.notifications=rows(after.v12,'notifications'),existing=new Map(notices.map(n=>[String(n.id),n]));
 const recipients=new Map(),now=new Date().toISOString();
 for(const {table,row,lock}of pending){
  const student=students.get(String(row.studentId));if(!student)continue;
  if(!recipients.has(String(student.id))){
   const family=new Set(C.familyRecipients402(after,student).map(String));
   recipients.set(String(student.id),rows(after,'users').filter(u=>family.has(String(u.id))&&C.profileRole(u)==='parent'&&u.active!==false&&!u.deletedAt&&!['deleted','disabled'].includes(String(u.accountStatus||''))&&C.can(after,u,'attendance','view')&&C.can(after,u,'notifications','view')&&C.addressed(after,u,{studentId:student.id,recipients:[u.id]},student)).map(u=>String(u.id)));
  }
  const to=recipients.get(String(student.id));if(!to.length)continue;
  const key=JSON.stringify([table,row.yearId,row.classId,row.studentId,row.date,table==='attendancePeriods'?row.period:'',table==='attendancePeriods'?row.subjectId:''].map(x=>String(x??''))),id='N503-ABSENCE-'+encodeURIComponent(key),old=existing.get(id);
  if(old){if(old.type!=='attendance_absence503'||!same(old.studentId,row.studentId)||!same(old.yearId,row.yearId)||old.sourceType!==table)throw Error('هوية إشعار الغياب مستخدمة لسجل آخر.');continue;}
  const message='سُجل غياب '+String(student.name||student.fullName||'الطالب')+' بتاريخ '+row.date+(table==='attendancePeriods'?' — الحصة '+row.period:'');
  const notice={id,type:'attendance_absence503',title:'إشعار غياب الطالب',body:message,message,recipients:[...new Set(to)],public:false,active:true,createdAt:now,createdBy:actor.id,yearId:row.yearId,classId:row.classId,studentId:row.studentId,sourceType:table,sourceId:row.id,targetRoute:'attendance'};
  notices.push(notice);existing.set(id,notice);
 }
}
// Append-only tailor fulfillment events. Only authenticated portal commands
// can create them; invoice, inventory, user and payment rows are never touched.
function tailorProgress591(d,u,op){
 const p=op.payload;
 if(C.role(u)!=='tailor'||u.isFullAdmin===true||u.active===false||u.deletedAt||u.dataScope!=='assigned'||!u.tailorSupplierId||!same(op.userId,u.id))throw Error('لا توجد صلاحية لتسجيل حالة التفصيل.');
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['invoiceId','feePlanId','stage'].includes(k))||!['measured','ready'].includes(p.stage)||typeof p.invoiceId!=='string'||typeof p.feePlanId!=='string'||!p.invoiceId||!p.feePlanId||p.invoiceId.length>240||p.feePlanId.length>240)throw Error('طلب حالة التفصيل غير صالح.');
 const active=r=>!!r&&r.active!==false&&!r.deletedAt&&!r.cancelled&&!r.cancelledAt&&!['cancelled','deleted','disabled','ملغاة'].includes(String(r.status||''));
 const supplier=rows(d,'suppliers').find(s=>active(s)&&same(s.id,u.tailorSupplierId));
 const yearId=d.settings?.academicYearId,year=rows(d,'years').find(y=>same(y.id,yearId));
 if(!supplier||!year||C.yearClosed(d,yearId))throw Error('المورد أو السنة الحالية غير متاحة لتسجيل التفصيل.');
 const invoice=rows(d,'invoices').find(r=>active(r)&&same(r.id,p.invoiceId)&&same(r.yearId,yearId));
 const items=(invoice?.items||[]).filter(i=>same(i.feePlanId,p.feePlanId)&&i.uniform571?.version===571&&same(i.uniform571.supplierId,supplier.id));
 const student=rows(d,'students').find(s=>active(s)&&same(s.id,invoice?.studentId));
 if(!invoice||items.length!==1||!student)throw Error('فاتورة الزي خارج نطاق هذا الخياط أو غير فعالة.');
 const item=items[0],events=rows(d.v12,'tailorProgress591'),matching=events.filter(e=>same(e.invoiceId,invoice.id)&&same(e.feePlanId,item.feePlanId)&&same(e.supplierId,supplier.id)&&same(e.yearId,yearId));
 if(matching.some(e=>e.stage===p.stage))return false;
 if(p.stage==='ready'&&!matching.some(e=>e.stage==='measured'))throw Error('سجل أخذ القياس أولًا قبل تجهيز الزي.');
 const id='TAILOR591-'+root.SchoolAuditLog527.sha256(JSON.stringify([String(invoice.id),String(item.feePlanId),String(supplier.id),String(yearId),p.stage]));
 if(events.some(e=>same(e.id,id)))throw Error('معرف حالة التفصيل مستخدم.');
 const at=new Date().toISOString(),event={id,invoiceId:invoice.id,feePlanId:item.feePlanId,supplierId:supplier.id,studentId:student.id,yearId,branchId:invoice.branchId||'',classId:invoice.classId||'',stage:p.stage,createdAt:at,createdBy:u.id,operationId:op.id};
 const family=new Set(C.familyRecipients402(d,student).map(String));
 const recipients=rows(d,'users').filter(active).filter(a=>['student','parent'].includes(C.profileRole(a))&&family.has(String(a.id))||a.isFullAdmin===true&&a.branchManager!==true||!a.branchId&&G.administrator(a)).map(a=>String(a.id));
 const title=p.stage==='ready'?'تم تجهيز الزي المدرسي':'تم أخذ قياس الزي المدرسي',contact=[item.uniform571.measurementAddress||supplier.address,supplier.phone].filter(Boolean).map(String).join(' — ');
 const message=title+' للطالب '+String(student.fullName||student.name||'')+' — '+String(item.name||'الزي المدرسي')+(p.stage==='ready'?'؛ يمكنك الاستلام من '+String(supplier.name||'الخياط')+(contact?' — '+contact:''):'');
 d.v12=d.v12||{};d.v12.tailorProgress591=events;events.push(event);
 const notices=d.v12.notifications=rows(d.v12,'notifications'),noticeId='N-'+id;
 if(notices.some(n=>same(n.id,noticeId)))throw Error('معرف إشعار التفصيل مستخدم.');
 if(recipients.length)notices.push({id:noticeId,type:'uniform_progress591',sourceType:'tailorProgress591',sourceId:id,title,body:message,message,recipients:[...new Set(recipients)],public:false,active:true,yearId,branchId:event.branchId,classId:event.classId,studentId:student.id,createdBy:u.id,createdAt:at,targetRoute:'notifications'});
 return true;
}
function portal(x){
 root.__nativeToday362=x.serverDate362;
 const d=x.database,u=account(d,x.actor),op=x.operation,role=C.profileRole(u),p=op.payload||{},at=op.createdAt||new Date().toISOString();
 const attendanceBefore503=op.type==='finalize'||op.type==='finalize_period'?{attendanceLocks:copy(rows(d,'attendanceLocks')),attendancePeriodLocks:copy(rows(d,'attendancePeriodLocks'))}:null;
 if(role==='tailor'&&op.type!=='tailor_progress591')throw Error('حساب الخياط لا يملك صلاحية هذه العملية.');
 if(op.type==='tailor_progress591'){
  tailorProgress591(d,u,op);
 }else if(op.type==='staff_transport_request509'){
  if(role!=='teacher'||!C.can(d,u,'dataRequests','add'))throw Error('طلب اشتراك النقل يحتاج حساب المعلم وصلاحية الطلبات.');
  root.SchoolTransportManagement292Core.requestStaffTransport509(d,u,{...p,id:'TRN-ST509-'+op.id,at});
 }else if(root.SchoolNativeRegistration392?.apply399(d,u,op,x.proofVerified361)){
 }else if(root.SchoolNativePortal362?.apply(d,u,op,x.proofVerified362,x.attendanceLeaseVerified362)){
 }else if(op.type==='online_payment_request'){
  root.SchoolNativePayments361.submit(d,u,op,x.proofVerified361);
 }else if(op.type==='grade_unlock'){
  if(role!=='teacher'||!C.can(d,u,'grades','edit'))throw Error('طلب فتح الدرجات متاح للمعلم المكلف فقط.');
  const g=Object.fromEntries(['yearId','classId','subjectId','studentId','term','mode','month'].map(k=>[k,p[k]])),student=C.personalStudents(d,u).find(s=>same(s.id,g.studentId));
  if(!student||!same(C.classId(d,student),g.classId)||!C.assignments(d,u).some(a=>same(a.classId,g.classId)&&same(a.subjectId,g.subjectId))||!same(g.yearId,C.year(d).id))throw Error('الطالب أو المادة خارج التكليف الحالي.');
  if(!['monthly','term'].includes(g.mode)||!['الفصل الأول','الفصل الثاني'].includes(g.term)||g.mode==='monthly'&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(g.month||'')||g.mode==='term'&&g.month)throw Error('فترة الدرجات غير صالحة.');
  P.assertWritable(d,g);G.assertRequestReopen503(d,g);
  if(typeof p.reason!=='string'||Array.from(p.reason.trim()).length<3||Array.from(p.reason.trim()).length>1000)throw Error('سبب إعادة الفتح مطلوب من3 إلى1000حرف.');
  d.v12=d.v12||{};d.v12.unlockRequests=rows(d.v12,'unlockRequests');if(d.v12.unlockRequests.some(r=>G.scope(r,g)&&r.status==='pending'))throw Error('يوجد طلب لهذه الفترة قيد المراجعة.');
  const value={...g,month:g.mode==='monthly'?g.month:'',id:op.id,type:'grade',createdAt:new Date().toISOString(),reason:p.reason.trim(),requestedBy:u.id,requestedByName:u.name||u.username,status:'pending',clientRequestId:op.id};
  d.v12.unlockRequests.push(value);notice(d,value,'طلب فتح درجات جديد',rows(d,'users').filter(G.administrator).map(r=>r.id),'N337-'+op.id,{type:'grade_unlock',sourceType:'unlockRequests',action:'reopen_requested',createdBy:u.id});
 }else if(op.type==='grade_submit_batch336'||op.type==='grade_submit'){
  if(role!=='teacher')throw Error('إرسال الدرجات متاح للمعلم المكلف فقط.');
  const entries=op.type==='grade_submit_batch336'?p.entries:[p];
  if(!Array.isArray(entries)||!entries.length||entries.length>1000)throw Error('دفعة الدرجات غير صالحة.');
  root.__nativeRulePhase350?.('grade-submit-index');
  if(p.teacherRequestId424!==undefined&&(!/^[A-Za-z0-9_-]{8,160}$/.test(p.teacherRequestId424)||!Number.isInteger(p.teacherRequestCount424)||p.teacherRequestCount424<entries.length||p.teacherRequestCount424>10000))throw Error('هوية طلب المعلم أو عدد درجاته غير صالح.');
  const signatures=new Set(),submittedScopes360=new Map();
  // Grade guards inspect this student's history and wildcard school/class locks.
  // Index once; keep the original predicates, ordering and shared definitions.
  // All entries still commit as one immutable operation in the host transaction.
  const indexes364=[],views364=new Map(),removedSubmissions364=new Set(),removedGrants364=new Set(),submitted364=[];
  d.v12=d.v12||{};d.v12.operationLedger=rows(d.v12,'operationLedger');
  for(const [key,parent]of [['students',d],['enrollments',d],['grades',d],['monthlyAssessments',d],['termStates',d],['gradeSubmissions',d.v12],['gradeReopenGrants',d.v12]]){
   const index=new Map();rows(parent,key).forEach((row,order)=>{const student=String((key==='students'?row.id:row.studentId)||'');if(!index.has(student))index.set(student,[]);index.get(student).push({row,order});});indexes364.push({key,index});
  }
  // Retain every month, year and wildcard lock for this student/subject.
  // Other subjects cannot match any grade guard, but repeatedly scanning their
  // history allocates large temporary arrays in the bounded rules engine.
  const view364=g=>{
   const student=String(g.studentId||''),scope419=JSON.stringify([student,String(g.subjectId??'')]);
   if(!views364.has(scope419)){
    const view={...d,v12:{...d.v12}};
    for(const {key,index}of indexes364){
     const records=(index.get('')||[]).concat(student?index.get(student)||[]:[]).sort((a,b)=>a.order-b.order).map(x=>x.row);
     (['gradeSubmissions','gradeReopenGrants'].includes(key)?view.v12:view)[key]=['students','enrollments'].includes(key)?records:records.filter(row=>!row.subjectId||same(row.subjectId,g.subjectId));
    }
    views364.set(scope419,view);
   }
   return views364.get(scope419);
  };
  root.__nativeRulePhase350?.('grade-submit-entries');
  P.withPolicyScope371(d,()=>C.withGradeCheckScope371(d,u,()=>G.withAuditScope371(d,()=>entries.forEach((entry,i)=>{
   const mode=entry.mode||'term',g={...entry,mode},data=entry.gradeData,view=view364(g);
   if(data){const table=mode==='monthly'?'monthlyAssessments':'grades',key=P.naturalKey(g);if(signatures.has(key))throw Error('تكررت درجة الطالب والمادة في الدفعة.');signatures.add(key);
    for(const k of ['studentId','yearId','classId','subjectId','term','month'])if(Object.hasOwn(data,k)&&!same(data[k],g[k]??''))throw Error('بيانات الدرجة لا تطابق نطاق الطلب.');
    // Check the old record's locks before replacing it. transfer below still
    // checks permissions, scope, limits, completeness and current locks once.
    if(G.locked(view,g))throw Error('الدرجة مقفلة وتحتاج طلب فتح.');
    d[table]=rows(d,table);const prior=view[table].find(r=>P.naturalKey({...r,mode})===key);
    const value={...data,...Object.fromEntries(['studentId','yearId','classId','subjectId','term','month','mode'].map(k=>[k,g[k]])),id:prior?.id||'GR337-'+op.id+'-'+i,workflowVersion326:1,updatedAt:at};
    if(prior)Object.assign(prior,value);else{d[table].push(value);view[table].push(value);}
   }
   const oldSubmissions=rows(view.v12,'gradeSubmissions'),oldGrants=rows(view.v12,'gradeReopenGrants');
   const submitted=G.transfer(view,g,u,{id:'GS337-'+op.id+'-'+i,at});submitted.teacherBatchId336=p.id||op.id;submitted.submittedBatchId336=typeof p.submittedBatchId336==='string'&&p.submittedBatchId336.length<=160?p.submittedBatchId336:p.id||op.id;if(p.teacherRequestId424){submitted.teacherRequestId424=p.teacherRequestId424;submitted.teacherRequestCount424=p.teacherRequestCount424;}submitted364.push(submitted);
   for(const row of oldSubmissions)if(G.scope(row,g))removedSubmissions364.add(row);
   for(const row of oldGrants)if(G.scope(row,g))removedGrants364.add(row);
   const scope360=JSON.stringify([submitted.yearId,submitted.classId,submitted.term,submitted.mode,submitted.month||'']);
   if(!submittedScopes360.has(scope360))submittedScopes360.set(scope360,submitted);
  }))));
  root.__nativeRulePhase350?.('grade-submit-output');
  d.v12.gradeSubmissions=rows(d.v12,'gradeSubmissions').filter(row=>!removedSubmissions364.has(row)).concat(submitted364);
  d.v12.gradeReopenGrants=rows(d.v12,'gradeReopenGrants').filter(row=>!removedGrants364.has(row));
  let noticeIndex360=0;for(const row of submittedScopes360.values())notice(d,row,'أُرسلت الدرجات للتدقيق',rows(d,'users').filter(G.administrator).map(r=>r.id),'N337-'+op.id+(noticeIndex360++?'-'+noticeIndex360:''),{batch:p.id||op.id,action:'submit',createdBy:u.id});
 }else if(op.type==='grade'){
  if(role!=='teacher')throw Error('حفظ الدرجة متاح للمعلم المكلف فقط.');const g=p.gradeData||p,mode=g.mode||(g.month?'monthly':'term');
  P.assertWritable(d,g);C.gradeCheck(d,u,g);if(G.locked(d,{...g,mode}))throw Error('الدرجة مقفلة.');const table=mode==='monthly'?'monthlyAssessments':'grades';d[table]=rows(d,table);
  const key=P.naturalKey({...g,mode}),old=d[table].find(r=>P.naturalKey({...r,mode})===key),value={...g,id:old?.id||'GR337-'+op.id,workflowVersion326:1,updatedAt:at};if(old)Object.assign(old,value);else d[table].push(value);
  const checked=G.complete(d,{...value,mode});if(!checked)throw Error('الدرجة غير صالحة.');
 }else if(op.type==='notice_read'||op.type==='notice_dismiss'){
  const key=String(p.key||p.id||'');if(!C.notices(d,u,C.personalStudents(d,u)).some(n=>same(n._readKey,key)||same(n.id,key)))throw Error('الإشعار خارج نطاق الحساب.');
  u.noticeRead=u.noticeRead||{};u.noticeRead[key]=at;
 }else throw Error('نوع العملية يحتاج حارسًا معتمدًا قبل التحويل: '+String(op.type));
 if(attendanceBefore503)familyAbsences503(attendanceBefore503,d,u);
 return {database:d};
}
function* validateSteps484(x){
  if(x.yearLifecycleAfter391)x={...x,after:root.SchoolNativeYearCreate388.composeAfter389(x.before,x.yearLifecycleAfter391)};
  if(x.yearCreationAfter389)x={...x,after:root.SchoolNativeYearCreate388.composeAfter389(x.before,x.yearCreationAfter389),compactYearCreation389:true};
 const gender404=root.SchoolNativeGender404.prepare(x);x=gender404.input;
 const d=x.before,after=x.after,u=account(d,x.actor),changes=x.changes||[];
 root.SchoolNativeExams538.validateSeats({...x,actor:u});
 root.SchoolGuardianProvision292.validateContacts682(d,after,changes);
 const beforeUsage617=d.settings?.usagePolicy617,afterUsage617=after.settings?.usagePolicy617;
 if(!D.equal(beforeUsage617,afterUsage617)){
  const full617=u.active!==false&&!u.deletedAt&&(u.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة'].includes(String(u.role||'').replace(/[\s_-]/g,'').toLowerCase()));
  if(!full617||d.settings?.branchScoped||d.settings?.officeScoped||d.settings?.portalScoped||u.branchId&&u.isFullAdmin!==true&&String(u.username||'').toLowerCase()!=='admin')throw Error('سياسة استخدام النظام متاحة لمدير النظام العام فقط.');
  if(!['integrated','financial-administrative'].includes(afterUsage617))throw Error('سياسة استخدام النظام غير صالحة.');
  const old617=new Set(rows(d.v12,'operationLedger').map(r=>String(r.id)));
  const audit617=rows(after.v12,'operationLedger').filter(r=>!old617.has(String(r.id))&&r.kind==='settings'&&r.action==='update'&&r.section==='usage'&&r.recordId==='school-settings:usage');
  if(audit617.length!==1||!same(audit617[0].userId,u.id)||!Number.isFinite(Date.parse(audit617[0].at))||audit617[0].before?.usagePolicy617!==(beforeUsage617??null)||audit617[0].after?.usagePolicy617!==afterUsage617)throw Error('تغيير سياسة استخدام النظام يحتاج سجل التدقيق المطابق.');
  if(!D.equal(rows(d,'years'),rows(after,'years'))||!D.equal(rows(d.v12,'yearClosings'),rows(after.v12,'yearClosings')))throw Error('اعتمد سياسة الاستخدام في عملية مستقلة قبل إنشاء السنة أو إقفالها.');
 }

 if(changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='tailorProgress591'))throw Error('سجل حالة التفصيل لا يُعدل إلا من خدمة الخياط المعتمدة.');
 root.SchoolBranchesGuard415?.validate({...x,actor:u});
 root.SchoolNotificationYear312.validateClear461({...x,actor:u});
 const attachmentValidation454=root.SchoolNativeAttachments454.validate({...x,actor:u}),attachmentCorrections454=attachmentValidation454?.canonicalChanges454||[];
 const cancellations=changes.filter(c=>c.path?.[0]==='enrollments'&&c.path.length===3&&c.path[2]==='cancelReason718');
 if(cancellations.length){
  if(cancellations.length!==1)throw Error('صحح قيد طالب واحد في العملية.');
  const entry=rows(after,'enrollments').find(e=>same(e.id,cancellations[0].path[1]?.id));
  if(!entry)throw Error('القيد المطلوب تصحيحه غير موجود.');
  const proof=root.SchoolOnlineRegistration.cancellation718(d,u,entry.id,entry.cancelReason718,entry.cancelledAt);
  const canonical=D.diff(proof.old,proof.next);
  const match=(a,b)=>D.equal(a.path,b.path)&&a.beforeExists===b.beforeExists&&a.afterExists===b.afterExists&&(!a.beforeExists||D.equal(a.before,b.before))&&(!a.afterExists||D.equal(a.after,b.after));
  if(canonical.length!==changes.length||!canonical.every(c=>changes.filter(q=>match(c,q)).length===1))throw Error('إلغاء القيد يحتاج التغييرات المطابقة وحدها.');
  return x.compactValidation350===true?{canonicalChanges350:[]}:{database:after};
 }
 const decisions=changes.filter(c=>c.path?.[0]==='yearTransitions'&&String(c.path?.[1]?.id||'').startsWith('ADM688:'));
 if(decisions.length){
  const R=root.SchoolOnlineRegistration;
  for(const c of changes){
   if(c.path?.[0]==='yearTransitions'&&c.path.length===1&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&!c.after.length)continue;
   if(!decisions.includes(c)||c.path.length!==2||c.beforeExists!==false||c.afterExists!==true||!c.after||!same(c.path[1].id,c.after.id))throw Error('قرار الإدارة يقبل إضافة مستقلة فقط.');
   const t=c.after,existing=rows(d,'yearTransitions').filter(r=>same(r.id,t.id));
   // An original append may be retried after its registration has already arrived.
   // Authorize the original actor and exact immutable row; never re-create or amend it.
   if(existing.length){
    const source=rows(d,'classes').find(r=>same(r.id,t.fromClassId)),student=rows(d,'students').find(r=>same(r.id,t.studentId)),target=rows(d,'classes').find(r=>same(r.id,t.toClassId));
    if(existing.length!==1||!D.equal(existing[0],t)||!same(t.approvedBy,u.id)||!R.manager(u)||u.branchId&&!u.isFullAdmin&&(!same(source?.branchId||student?.branchId,u.branchId)||t.toClassId&&!same(target?.branchId,u.branchId)))throw Error('إعادة قرار الإدارة تحتاج السجل الكامل وهوية المنفذ الأصلي ونطاقه.');
    continue;
   }
   const prior=rows(d,'enrollments').filter(e=>same(e.studentId,t.studentId)&&same(e.yearId,t.sourceYearId)&&same(e.classId,t.fromClassId)&&!e.deletedAt&&e.active!==false);
   if(prior.length!==1||!D.equal(t,R.approvedDecision688(d,u,prior[0],t.action,t.toClassId,t.createdAt,t.supersedesDecisionId718?{previousId:t.supersedesDecisionId718,reason:t.correctionReason718}:null)))throw Error('قرار الإدارة لا يطابق القيد أو المنفذ.');
  }
  return x.compactValidation350===true?{canonicalChanges350:[]}:{database:after};
 }
 const yearCreation510=root.SchoolNativeYearCreate388.validation510({...x,actor:u});
 if(yearCreation510){
  if(attachmentValidation454)throw Error('معاملة السنة والمرفق المختلطة تحتاج نطاق التحقق الكامل.');
  // The canonical replay checked the whole business image, including term
  // audits and immutable year history. Keep independent infrastructure guards.
  root.SchoolNativeInfrastructure338.validate({...x,actor:u,changes:changes.filter(c=>c.path?.[0]==='v6AuditLog'||c.path?.[0]==='v6StudentClassSnapshot'||c.path?.[0]==='v12'&&c.path[1]==='auditChain')});
  return x.compactValidation350===true?{canonicalChanges350:yearCreation510.canonicalChanges350,lifecycle349:true,yearCreate388:true}:{database:D.apply(after,yearCreation510.canonicalChanges350),lifecycle349:true,yearCreate388:true};
 }
 if(yield* root.SchoolNativeHistorical452.steps635(x)){if(attachmentValidation454)throw Error('معاملة الاستيراد والمرفق المختلطة تحتاج نطاق التحقق الكامل.');return x.compactValidation350===true?{canonicalChanges350:[],historicalImport452:true}:{database:x.after,historicalImport452:true};}
  const registrationBefore397=changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='registrationPeriods')?copy(after.v12?.registrationPeriods):null;
  if(root.SchoolNativeMetadata347.registrationPeriod391({...x,actor:u})){
   if(attachmentValidation454)throw Error('معاملة فترة التسجيل والمرفق المختلطة تحتاج نطاق التحقق الكامل.');
   root.SchoolNativeInfrastructure338.validate({...x,actor:u,changes:changes.filter(c=>c.path?.[0]==='v6AuditLog'||c.path?.[0]==='v12'&&c.path[1]==='auditChain')});
   const canonicalChanges350=D.diff({v12:{registrationPeriods:registrationBefore397}},{v12:{registrationPeriods:after.v12.registrationPeriods}});
   return x.compactValidation350===true?{canonicalChanges350,registrationPeriod391:true,registrationRevision397:canonicalChanges350.length===1}:{database:after,registrationPeriod391:true};
  }
  x={...x,verifiedPaymentInvoices393:root.SchoolNativePayments361?.validate(x)||[]};
 const portalDecision362=changes.some(c=>c.path?.[0]==='v12'&&['dataChangeRequests','leaveRequests','portalFeedback'].includes(c.path[1])||['schoolActivities','studentBehaviors'].includes(c.path?.[0]));
  const yearLinks391=changes.some(c=>c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path[1]));
  const canonicalImage350=()=>({teachers:after.teachers,classSubjects:after.classSubjects,classCurricula:after.classCurricula,transportTripEvents292:after.transportTripEvents292,transportGps292:after.transportGps292,
   ...(portalDecision362?Object.fromEntries(['students','guardians','users','staff','attendance','leaves','earlyLeave','staffAttendance','staffAttendanceDays','staffDeductions','countries','governorates','directorates','uzlas'].map(k=>[k,after[k]])):{}),v12:{notifications:after.v12?.notifications,...(yearLinks391?{yearClosings:after.v12?.yearClosings,yearClosingReports:after.v12?.yearClosingReports,journalLines:after.v12?.journalLines}:{})}});
 const captureCanonical432=x.verifiedYearLifecycle431===true&&x.captureCanonical432===true,canonicalBefore350=x.compactValidation350===true&&!captureCanonical432?copy(canonicalImage350()):null;
 root.SchoolNativePortal362?.validate(x);
 // The complete geographic replay is checked above. Retain the same bounded
 // engine and all following guards, starting their temporary allocation budget
 // at this trusted boundary, as existing financial document checkpoints do.
 if(changes.some(c=>c.after?.kind==='geography534'))yield 'geography-finish534';
 root.SchoolNativeAdministration451.validate(x);
 root.SchoolNativeExams538.validate({...x,actor:u});
 root.SchoolNativeStaff406.validate(x);
 x={...x,verifiedRegistrationInvoices392:(yield* root.SchoolNativeRegistration392.registrationSteps700(x))||[]};
 const lifecycle349=x.verifiedYearLifecycle431===true||root.SchoolNativeYears349?.validate(x)||false;
 root.__nativeRulePhase350?.('metadata');
 const metadata=root.SchoolNativeMetadata347.validate(x,lifecycle349),archivedClasses350=metadata?.archivedClasses350||[],gradeMigration349=metadata?.gradeMigration349===true||gender404.gradeCreated;
 root.SchoolNativeGender404.validateIntakes({...x,actor:u});
 yield 'infrastructure-start618';
 root.__nativeRulePhase350?.('infrastructure');
 yield* root.SchoolNativeInfrastructure338.steps618({...x,archivedClasses350:metadata?.archivedClasses350||[]},lifecycle349);
 yield 'infrastructure-finish618';
 root.__nativeRulePhase350?.('financial');
 if(!lifecycle349){if(root.SchoolNativeFinancial346.steps484)yield* root.SchoolNativeFinancial346.steps484(x);else root.SchoolNativeFinancial346.validate(x);}
 yield 'financial-finish';
 root.SchoolNativeBooks350.validate(x);
 root.__nativeRulePhase350?.('transport');
 root.SchoolNativeTransport337.validate(d,after,u,changes);
 root.__nativeRulePhase350?.('grades');
 const notices=new Map(),published404=[],checkedCycles=new Set(),checkedGrades=new Set();
 // Manager transitions retain the original complete()/permission guards. Read
 // the student's records once, and isolate only mutable workflow/audit rows.
 let transitionIndexes365;const transitionViews365=new Map();let ledgerById369;const auditIndex729=()=>ledgerById369??=new Map(rows(d.v12,'operationLedger').map(r=>[String(r.id),r]));
 const transitionIndex729=()=>{if(transitionIndexes365)return transitionIndexes365;transitionIndexes365=new Map();
 for(const [key,list]of [['grades',rows(d,'grades')],['monthlyAssessments',rows(d,'monthlyAssessments')],['termStates',rows(d,'termStates')],['gradeSubmissions',rows(d.v12,'gradeSubmissions')],['gradeReopenGrants',rows(d.v12,'gradeReopenGrants')]]){
  const index=new Map();list.forEach((row,order)=>{const id=String(row.studentId||'');if(!index.has(id))index.set(id,[]);index.get(id).push({row,order});});transitionIndexes365.set(key,index);
 }return transitionIndexes365;};
 const transitionView365=cycle=>{
  const id=String(cycle.studentId||'');if(transitionViews365.has(id))return transitionViews365.get(id);
  const view={...d,v12:{...d.v12,operationLedger:[]}};
  for(const [key,index]of transitionIndex729()){const list=(index.get('')||[]).concat(id?index.get(id)||[]:[]).sort((a,b)=>a.order-b.order).map(x=>['gradeSubmissions','gradeReopenGrants'].includes(key)?copy(x.row):x.row);(['gradeSubmissions','gradeReopenGrants'].includes(key)?view.v12:view)[key]=list;}
  // The core's audit checks a deterministic ID. Preserve every matching old
  // witness, including malformed recordId values, without rescanning thousands
  // of unrelated historical audits for each student's transition.
  for(const cycle of view.v12.gradeSubmissions)for(const action of ['submit','start_review','approve','publish','return']){const prior=auditIndex729().get('GRADE-WORKFLOW326-'+cycle.id+'-'+Number(cycle.workflowRevision326||0)+'-'+action);if(prior)view.v12.operationLedger.push(prior);}
  transitionViews365.set(id,view);return view;
 };
 // Starting review only changes the selected workflow row. Its core does not
 // read sibling cycles or grade components; retain the same definitions,
 // permissions and deterministic audit witnesses without cloning siblings.
 const reviewView369=cycle=>({ ...d,v12:{...d.v12,gradeSubmissions:[copy(cycle)],operationLedger:['submit','start_review','approve','publish','return'].map(action=>auditIndex729().get('GRADE-WORKFLOW326-'+cycle.id+'-'+Number(cycle.workflowRevision326||0)+'-'+action)).filter(Boolean)}});
 // Lock matching can include whole-term and student-specific scopes. Retain
 // the wildcard rows and all original matching predicates, but avoid scanning
 // every other student's grade history for each grade in a large transaction.
 let lockIndexes;const lockViews=new Map();
 const lockIndex729=()=>{if(lockIndexes)return lockIndexes;lockIndexes=new Map();
 for(const [key,list]of [['grades',rows(d,'grades')],['monthlyAssessments',rows(d,'monthlyAssessments')],['termStates',rows(d,'termStates')],['gradeSubmissions',rows(d.v12,'gradeSubmissions')],['gradeReopenGrants',rows(d.v12,'gradeReopenGrants')]]){
  const byStudent=new Map();for(const row of list){
   if(['grades','monthlyAssessments'].includes(key)&&!(row.approved===true||row.published===true||['approved','published','معتمد','منشور'].includes(row.status)))continue;
   const id=String(row.studentId||''),group=byStudent.get(id)||[];group.push(row);byStudent.set(id,group);
  }lockIndexes.set(key,byStudent);
 }return lockIndexes;};
 const lockView=g=>{
  if(!g.studentId)return d;const id=String(g.studentId);if(lockViews.has(id))return lockViews.get(id);
  const view={...d,v12:{...d.v12}};for(const [key,index]of lockIndex729()){const list=[...(index.get('')||[]),...(index.get(id)||[])];if(['gradeSubmissions','gradeReopenGrants'].includes(key))view.v12[key]=list;else view[key]=list;}
  lockViews.set(id,view);return view;
 };
 const oldCycles=new Map(rows(d.v12,'gradeSubmissions').map(r=>[String(r.id),r])),newCycles=new Map(rows(after.v12,'gradeSubmissions').map(r=>[String(r.id),r]));
 // Offline saves can contain review, approval and publication together. Replay
 // their original audit chain through the same permission/completeness guards;
 // the final status alone never authorizes an omitted transition.
 const workflowAudits369=new Map();
 for(const c of changes){if(c.path?.length!==3||c.path[0]!=='v12'||c.path[1]!=='operationLedger'||c.beforeExists!==false||c.afterExists!==true||c.after?.kind!=='gradeWorkflow326')continue;const a=c.after,id=String(a.recordId),list=workflowAudits369.get(id)||[];list.push(a);workflowAudits369.set(id,list);}
 const replayWorkflow369=(view,row,next)=>{
  const audits=(workflowAudits369.get(String(row.id))||[]).slice(),used=new Set();
  for(let step=0;!D.equal(G.state(row),G.state(next));step++){
   if(step>=3)throw Error('انتقال دورة الدرجات غير صالح؛ اتبع التدقيق ثم الاعتماد ثم النشر.');
   const candidates=audits.filter(a=>!used.has(a)&&D.equal(a.before,G.state(row)));if(candidates.length!==1)throw Error('انتقال دورة الدرجات غير صالح؛ اتبع التدقيق ثم الاعتماد ثم النشر.');
   const a=candidates[0],id='GRADE-WORKFLOW326-'+row.id+'-'+Number(row.workflowRevision326||0)+'-'+a.action;
   if(!same(a.id,id)||!same(a.operationId,id)||a.table!=='v12.gradeSubmissions'||!same(a.userId,u.id)||!Number.isFinite(Date.parse(a.at))||Date.parse(a.at)<Date.parse(row.updatedAt)||!['start_review','approve','publish','return'].includes(a.action)||!['yearId','classId','subjectId','studentId','term','month','mode'].every(k=>D.equal(a[k]??null,row[k]??null))||auditIndex729().has(id))throw Error('تدقيق انتقال الدرجة لا يطابق أصلها أو منفذها.');
   G.transition(view,row,u,a.action,a.reason||'',{at:a.at});if(!D.equal(G.state(row),a.after))throw Error('تدقيق انتقال الدرجة لا يطابق حالتها المتحققة.');used.add(a);
  }
  const stamp={under_review:'reviewedAt',approved:'approvedAt',published:'publishedAt',returned:'returnedAt'}[next.status];
  // updatedAt is intentionally omitted by the historic delta protocol. The
  // immutable decision timestamp, present in both the audit and row, is proof.
  if(used.size!==audits.length||!stamp||row.updatedAt!==next[stamp])throw Error('تدقيق انتقال الدرجة زائد أو لا يطابق وقت القرار.');
 };
 // A manager may decide only an existing teacher request. Replay the original
 // core decision and require the same audit, lock signatures and scoped grant.
 const reopenIds376=new Set(changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='unlockRequests'&&c.path[2]&&typeof c.path[2]==='object').map(c=>String(c.path[2].id))),reopenNotices376=[],replacements376=new Map();
 const grantScope376=g=>JSON.stringify(['yearId','classId','subjectId','studentId','term','mode','month'].map(k=>String(g[k]??'')));
 const oldRequests376=new Map(rows(d.v12,'unlockRequests').map(r=>[String(r.id),r])),nextRequests376=new Map(rows(after.v12,'unlockRequests').map(r=>[String(r.id),r]));
 for(const id of reopenIds376){const old=oldRequests376.get(id),next=nextRequests376.get(id),audits=(workflowAudits369.get(id)||[]).filter(a=>/^reopen_/.test(a.action));
  if(!old||!next||old.type!=='grade'||old.status!=='pending'||!['approved','rejected'].includes(next.status))throw Error('قرار الفتح يحتاج طلب المعلم الأصلي المعلق؛ لا تنشئ أو تحذف طلباً من الإدارة.');
  const stamp=next.decidedAt;if(!Number.isFinite(Date.parse(stamp))||Date.parse(stamp)<Date.parse(old.createdAt)||audits.length!==1||auditIndex729().has(String(audits[0].id)))throw Error('تدقيق قرار الفتح مفقود أو وقته غير صالح.');
  const view=transitionView365(old),expected=copy(old),RealDate=root.Date;
  try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};G.decide(view,expected,u,next.status==='approved');}finally{root.Date=RealDate;}
  const audit=rows(view.v12,'operationLedger').find(a=>a.action==='reopen_'+next.status&&same(a.recordId,id));
  if(!D.equal(expected,next)||!audit||!D.equal(audit,audits[0]))throw Error('قرار الفتح أو تدقيقه لا يطابق الطلب والنطاق والمنفذ.');
  if(next.status==='approved'){const grant=rows(view.v12,'gradeReopenGrants').find(g=>same(g.requestId,id));if(!grant)throw Error('تصريح الفتح المتحقق غير موجود.');replacements376.set(grantScope376(grant),grant);}
  reopenNotices376.push(next);
 }
 for(const [id,list]of workflowAudits369)if(list.some(a=>/^reopen_/.test(a.action))&&!reopenIds376.has(id))throw Error('تدقيق الفتح يحتاج قرار طلبه الأصلي في الدفعة نفسها.');
 if(reopenIds376.size||changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='gradeReopenGrants')){
  const expected=rows(d.v12,'gradeReopenGrants').filter(g=>!replacements376.has(grantScope376(g))).concat([...replacements376.values()]),next=rows(after.v12,'gradeReopenGrants'),map=new Map(expected.map(g=>[String(g.id),g]));
  if(map.size!==expected.length||new Set(next.map(g=>String(g.id))).size!==next.length||map.size!==next.length||next.some(g=>!map.has(String(g.id))||!D.equal(map.get(String(g.id)),g)))throw Error('تصريح الفتح يحتاج قراراً وتدقيقاً وبصمات إقفال مطابقة؛ لا تضف أو تعدّل تصريحاً منفرداً.');
 }
 const gradeMaps=new Map(),gradeMap729=table=>{if(!gradeMaps.has(table))gradeMaps.set(table,{before:new Map(rows(d,table).map(r=>[String(r.id),r])),after:new Map(rows(after,table).map(r=>[String(r.id),r]))});return gradeMaps.get(table);};
 const importScopeCounts393=new Map(),importScope393=r=>JSON.stringify(['yearId','classId','subjectId','studentId','term','mode'].map(k=>String(r[k]??'')).concat(String(r.month||'')));
 for(const row of rows(after.v12,'gradeSubmissions')){const key=importScope393(row);importScopeCounts393.set(key,(importScopeCounts393.get(key)||0)+1);}
 // Import ownership only consults teacher profiles. Resolve that unchanged
 // candidate list once; retain full account rows and the core's active,
 // assignment and duplicate-account checks for every imported grade.
 const importTeachers393=rows(d,'users').filter(user=>root.SchoolPortalCore.profileRole(user)==='teacher');
 const importOwners394=new Map();
 const importAccounts394=g=>{
  const key=JSON.stringify([g.classId,g.subjectId,g.yearId,g.staffId]);if(importOwners394.has(key))return importOwners394.get(key);
  // Preserve all matching accounts, including disabled/duplicate identities;
  // approveImported387 remains responsible for eligibility and uniqueness.
  const assigned=new Set(rows(d,'classSubjects').concat(rows(d,'teacherClassAssignments')).filter(a=>a.active!==false&&!a.deletedAt&&same(a.classId,g.classId)&&(!a.subjectId||same(a.subjectId,g.subjectId))&&(!a.yearId&&!a.academicYearId||same(a.yearId||a.academicYearId,g.yearId))).map(a=>String(a.staffId||a.teacherId||a.employeeId||'')).filter(Boolean));
  if(!assigned.size&&g.staffId)assigned.add(String(g.staffId));
  const candidates=importTeachers393.filter(user=>['staffId','teacherId','employeeId'].some(k=>user[k]!=null&&assigned.has(String(user[k]))));importOwners394.set(key,candidates);return candidates;
 };
 // The after-image is read-only while decisions replay in per-student views.
 // Reuse bounded lookup/policy indexes for this call; nothing survives it.
 G.withReadScope381(after,()=>P.withPolicyScope371(d,()=>{
 for(const change of changes){const path=change.path||[];
  if(path[0]==='v12'&&path[1]==='gradeSubmissions'&&typeof path[2]==='object'){
   const cycleId=String(path[2].id);if(checkedCycles.has(cycleId))continue;checkedCycles.add(cycleId);
   const old=oldCycles.get(cycleId),next=newCycles.get(cycleId);
   if(!old&&next?.approvalSource==='manager_import387'){
    if(importScopeCounts393.get(importScope393({...next,month:next.mode==='term'?'':next.month||''}))!==1)throw Error('دورة اعتماد الاستيراد مكررة لنفس الطالب والمادة والفترة.');
    const view=transitionView365(next),table=next.mode==='monthly'?'monthlyAssessments':'grades',incomingRecord=G.gradeRecord(after,next),auditId='GRADE-WORKFLOW326-'+next.id+'-1-import_approve387';
    if(!incomingRecord)throw Error('مسودة الاستيراد المرتبطة مفقودة.');
    // Offline import and approval may arrive in one atomic group. Only this
    // identified record is replayed; normal grade/year/lock guards still run.
    view[table]=rows(view,table).filter(r=>!same(r.id,incomingRecord.id)).concat(copy(incomingRecord));
    // This replay reads one subject's grade evidence. Keep wildcard witnesses
    // and every matching historical row; other subjects cannot supply its
    // monthly evidence or lock. Audits stay shared with the student replay.
    const subjectRows394=list=>!next.subjectId?list:list.filter(row=>!row?.subjectId||same(row.subjectId,next.subjectId));
    const importView394={...view,users:importAccounts394(incomingRecord),grades:subjectRows394(rows(view,'grades')),monthlyAssessments:subjectRows394(rows(view,'monthlyAssessments')),v12:{...view.v12,gradeSubmissions:subjectRows394(rows(view.v12,'gradeSubmissions'))}};
    const record=G.gradeRecord(importView394,next),expected=G.approveImported387(importView394,record,u,{id:next.id,at:next.importedAt387,batchId:next.approvedBatchId336}),proof=(workflowAudits369.get(String(next.id))||[]);
    view.v12.gradeSubmissions=rows(view.v12,'gradeSubmissions').concat(expected);
    if(proof.length!==1||proof[0].id!==auditId||auditIndex729().has(auditId)||!D.equal(proof[0],view.v12.operationLedger.find(a=>a.id===auditId)))throw Error('سجل اعتماد الاستيراد لا يطابق المدير والقرار المتحقق.');
    const clean=r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['createdAt','updatedAt'].includes(k)));if(!D.equal(clean(expected),clean(next)))throw Error('اعتماد الاستيراد يغير هوية أو نطاقًا أو درجة خارج القرار المتحقق.');
    const group=['approve',next.by,next.yearId,next.classId,next.term,next.mode,next.month||''].join('|');if(!notices.has(group))notices.set(group,{row:next,action:'approve',group});
    continue;
   }
   if(!old||!next)throw Error('إنشاء أو حذف طلب ترحيل خارج بروتوكول المعلم غير مسموح.');
   if(old.status===next.status){if(D.equal(old,next))continue;throw Error('تغيير دورة الدرجة خارج الانتقال المعتمد.');}
   const action={under_review:'start_review',approved:'approve',published:'publish',returned:'return'}[next.status];
   if(!action||old.status===next.status)throw Error('تغيير دورة الدرجة خارج الانتقال المعتمد.');
   const expectedDb=old.status==='submitted'&&next.status==='under_review'?reviewView369(old):transitionView365(old),expected=rows(expectedDb.v12,'gradeSubmissions').find(r=>same(r.id,old.id));
   const adjacent={submitted:['under_review','returned'],under_review:['approved','returned'],approved:['published']}[old.status]?.includes(next.status);
   // Publication completeness reads this pupil/subject's marks and workflow.
   // Retain every wildcard and historical witness, and share the student's
   // mutable audit/row objects. Other subjects cannot supply this result's
   // monthly evidence. The original transition and all its guards still run.
   let decisionView499=expectedDb;
   if(adjacent&&old.status==='approved'&&action==='publish'&&old.subjectId){
    const subjectRows499=list=>list.filter(row=>!row?.subjectId||same(row.subjectId,old.subjectId));
    decisionView499={...expectedDb,grades:subjectRows499(rows(expectedDb,'grades')),monthlyAssessments:subjectRows499(rows(expectedDb,'monthlyAssessments')),termStates:subjectRows499(rows(expectedDb,'termStates')),v12:{...expectedDb.v12,gradeSubmissions:subjectRows499(rows(expectedDb.v12,'gradeSubmissions')),gradeReopenGrants:subjectRows499(rows(expectedDb.v12,'gradeReopenGrants'))}};
   }
   if(adjacent)G.transition(decisionView499,expected,u,action,next.returnReason||'',{at:next.updatedAt});else replayWorkflow369(expectedDb,expected,next);
   for(const k of ['studentId','yearId','classId','subjectId','term','month','mode','by','status','locked','published','workflowRevision326','reviewedBy','approvedBy','publishedBy','returnedBy','returnReason','submittedBatchId336','teacherBatchId336','teacherRequestId424','teacherRequestCount424'])if(!D.equal(expected[k]??null,next[k]??null))throw Error('حقول انتقال الدرجة لا تطابق التدقيق المعتمد: '+k);
   if(action==='publish')published404.push(next);
   const group=root.SchoolGradeNotice416.key(next,action)||(action==='return'?String(next.id):[action,next.by,next.yearId,next.classId,next.term,next.mode,next.month||''].join('|'));
   if(!notices.has(group))notices.set(group,{row:next,action,group});
  }
  if(['grades','monthlyAssessments'].includes(path[0])){
   const key=path[0]+'|'+String(path.find(p=>p&&typeof p==='object')?.id||'');if(checkedGrades.has(key))continue;checkedGrades.add(key);
   const gradeId=path.find(p=>p&&typeof p==='object')?.id,index=gradeMap729(path[0]),g=gradeId!=null?index.after.get(String(gradeId))||index.before.get(String(gradeId)):change.after||change.before;
   if(!g||typeof g!=='object')throw Error('لا يمكن استبدال مجموعة الدرجات دون نطاق سجلات متحقق.');
   P.assertWritable(d,{...g,mode:path[0]==='grades'?'term':'monthly'});
   if(G.locked(lockView(g),{...g,mode:path[0]==='grades'?'term':'monthly'}))throw Error('الدرجة مرحّلة أو معتمدة؛ يلزم طلب إعادة فتح متحقق قبل تغييرها.');
  }
 }
 }));
  // Only teacher workflow notices are grouped. Family publications below retain pupil scopes.
  for(const action444 of ['start_review','approve','return','publish']){
   if(action444==='publish'&&x.gradePublicationPartition425===true)continue;
   const touched444=action444==='publish'?published404:[...notices.values()].filter(n=>n.action===action444).map(n=>n.row),planned444=root.SchoolGradeNotice416.plan(after,touched444,u,action444);
   if(planned444.length){after.v12=after.v12||{};const list444=after.v12.notifications=rows(after.v12,'notifications'),indices444=new Map(list444.map((n,i)=>[String(n.id),i]));for(const n of planned444){const index=indices444.get(String(n.id));if(index===undefined){indices444.set(String(n.id),list444.length);list444.push(n);}else list444[index]=n;}}
  }
  for(const {row,action,group} of notices.values()){
   if(same(row.by,u.id)&&action!=='return')continue;
   if(root.SchoolGradeNotice416.key(row,action))continue;
  const titles={start_review:'بدأ تدقيق الدرجات',approve:'اعتُمدت الدرجات وهي بانتظار النشر',publish:'نُشرت الدرجات',return:'أُعيدت الدرجات للمعلم'};
  if(['approve','publish'].includes(action)){
   // Old submissions have no complete request identity. Announce the period's
   // verified progress once, without claiming that every pupil is complete.
   const period=JSON.stringify([action,row.by,row.yearId,row.classId,row.term,row.mode,row.month||''].map(value=>String(value??''))),title=(action==='approve'?'تحديث اعتماد الدرجات':'تحديث نشر الدرجات')+(row.mode==='monthly'&&row.month?' لشهر '+row.month:' — '+row.term);
   notice(after,row,title,[row.by],'GRADE-LEGACY451-'+encodeURIComponent(period),{action,batch:'LEGACY-PERIOD451-'+encodeURIComponent(period),createdBy:u.id,message:title,subjectId:'',...(action==='publish'?{gradePublication427:true}:{gradeApproval416:true})});
  }else notice(after,row,titles[action],[row.by],'N337-'+x.operationId+'-'+group,{action,batch:action==='return'?'':x.operationId,createdBy:u.id,message:action==='return'?row.returnReason:titles[action]});
 }
 familyPublications404(after,published404,u,x.livePublicationAccounts404);
 familyAbsences503(d,after,u);
 for(const row of reopenNotices376)notice(after,row,'قرار طلب فتح الدرجات — '+(row.status==='approved'?'موافقة':'رفض'),[row.requestedBy],'N337-'+x.operationId+'-reopen-'+row.id,{type:'grade_unlock',sourceType:'unlockRequests',action:'reopen_'+row.status,createdBy:u.id});
 root.__nativeRulePhase350?.('output');
  if(x.compactValidation350===true){if(captureCanonical432){if(attachmentValidation454)throw Error('نطاق التصحيح المجمع لا يقبل معاملة مرفق مختلطة.');return {canonicalImage432:canonicalImage350(),lifecycle349,gradeMigration349,archivedClasses350,yearLinkCorrection391:lifecycle349&&yearLinks391};}const canonical=canonicalDiff432({before:canonicalBefore350,after:canonicalImage350(),lifecycle349,yearLinks391});canonical.canonicalChanges350.push(...attachmentCorrections454);return {...canonical,lifecycle349,gradeMigration349,archivedClasses350,yearLinkCorrection391:lifecycle349&&yearLinks391,attachmentCorrection454:attachmentCorrections454.length>0};}
 for(const correction of attachmentCorrections454){const row=rows(after,'studentAttachments292').find(r=>same(r.id,correction.path[1].id));if(correction.afterExists)row.updatedAt=correction.after;else delete row.updatedAt;}
 return {database:after,lifecycle349,gradeMigration349,archivedClasses350};
}
function canonicalDiff432(x){const before432=x.before,after432=x.after,lifecycle349=x.lifecycle349,yearLinks391=x.yearLinks391;let canonicalChanges350=D.diff(before432,after432);if(lifecycle349&&yearLinks391){
   const reports=new Set(canonicalChanges350.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='yearClosingReports'&&c.path[3]==='openingBalances').map(c=>String(c.path[2]?.id)));
   canonicalChanges350=canonicalChanges350.filter(c=>!(c.path?.[0]==='v12'&&c.path[1]==='yearClosingReports'&&c.path[3]==='openingBalances'));
   for(const id of reports){const before=rows(before432.v12,'yearClosingReports').find(r=>same(r.id,id)),afterReport=rows(after432.v12,'yearClosingReports').find(r=>same(r.id,id));canonicalChanges350.push({path:['v12','yearClosingReports',{id},'openingBalances'],beforeExists:true,before:copy(before.openingBalances),afterExists:true,after:copy(afterReport.openingBalances)});}
  }return {canonicalChanges350};}
function yearInput394(x){return {...x,actor:account(x.before,x.actor),after:root.SchoolNativeYearCreate388.composeAfter389(x.before,x.yearCreationAfter389),compactYearCreation389:true};}
function yearReplay394(x){const plan=root.SchoolNativeYearCreate388.capture394(yearInput394(x));if(!plan)throw Error('نطاق إنشاء السنة غير صالح.');return plan;}
function yearVerify394(envelope){const x=yearInput394(envelope.input);root.SchoolNativeYearCreate388.verify394(x,envelope.plan);root.SchoolNativeInfrastructure338.validate({...x,changes:(x.changes||[]).filter(c=>c.path?.[0]==='v6AuditLog'||c.path?.[0]==='v6StudentClassSnapshot'||c.path?.[0]==='v12'&&c.path[1]==='auditChain')});return {canonicalChanges350:envelope.plan.canonicalChanges350||[],lifecycle349:true,yearCreate388:true,yearComparison394:true};}
function yearAudit431(input){const x=yearInput394(input);root.SchoolNativeInfrastructure338.validate({...x,changes:(x.changes||[]).filter(c=>c.path?.[0]==='v6AuditLog'||c.path?.[0]==='v6StudentClassSnapshot'||c.path?.[0]==='v12'&&c.path[1]==='auditChain')});return {ok:true};}
function validate(x){const iterator=validateSteps484(x);let next;do{next=iterator.next();}while(!next.done);return next.value;}
root.SchoolNativeApi337={validateSteps484,yearDefinitionPrelude453:x=>root.SchoolNativeMetadata347.yearDefinitionPrelude453({...x,actor:account(x.before,x.actor)}),canonicalDiff432,gradeNotices427:x=>({notifications:root.SchoolGradeNotice416.plan(x.database,x.touched,x.actor,'publish')}),notificationAccess404,notificationProject404,project,portal,validate,yearReplay394,yearVerify394,yearAudit431,yearCloseReplay431:x=>root.SchoolNativeYears349.capture431({...x,actor:account(x.before,x.actor),after:root.SchoolNativeYearCreate388.composeAfter389(x.before,x.yearLifecycleAfter391)}),yearCloseCompare431:x=>root.SchoolNativeYears349.compare431(x),yearCloseAliases432:x=>root.SchoolNativeYears349.aliases432(x),yearCloseValues432:x=>root.SchoolNativeYears349.values432(x),yearAliases431:x=>root.SchoolNativeYearCreate388.aliases431(x),yearCompare431:x=>root.SchoolNativeYearCreate388.values431(x),yearEvidence389:x=>root.SchoolNativeYearCreate388.evidence389(x),yearCloseEvidence391:x=>root.SchoolNativeYears349.evidence391(x)};
// Only the authenticated registrar's intent enters this method. All student,
 // enrollment, invoice and journal changes are derived from the school records.
 root.SchoolNativeApi337.registrarAdmission718=function(x){
  const db=x.before,actor=x.actor,c=x.command;
  const allowed=['actorId','classId','entryTerm','id','registrationDate','schoolId','source','studentId','yearId'];
  if(!c||Object.keys(c).sort().join()!==allowed.join()||c.source!=='registrar718'||
     !/^MREG718-[0-9a-f]{32}$/.test(c.id)||String(actor.role).toLowerCase()!=='registrar'||
     String(c.actorId)!==String(actor.id)||c.schoolId!==x.schoolId||!(c.entryTerm==='first'||c.entryTerm==='second')||
     !c.registrationDate||!Number.isFinite(Date.parse(c.registrationDate))||
     String(c.yearId)!==String(db.settings.academicYearId))throw Error('بيانات طلب موظف التسجيل أو المدرسة غير صالحة.');
  const R=root.SchoolOnlineRegistration,M=root.SchoolManagementRegistration392;
  const student=(db.students||[]).find(s=>String(s.id)===String(c.studentId)&&!s.deletedAt&&s.active!==false);
  const target=(db.classes||[]).find(row=>String(row.id)===String(c.classId)&&row.active!==false&&!row.deletedAt);
  if(!student||!target||!R.canRegisterManagement718(db,actor,{...student,studentId:student.id,yearId:c.yearId})||
     !R.canRegisterManagement718(db,actor,{studentId:student.id,classId:target.id,yearId:c.yearId,branchId:target.branchId||student.branchId||''}))throw Error('تسجيل الطالب أو الشعبة خارج صلاحية الموظف.');
  const original=root.SchoolDelta250.clone?root.SchoolDelta250.clone(db):JSON.parse(JSON.stringify(db));
  const built=M.buildRequest(db,student,{classId:target.id,entryTerm:c.entryTerm},actor);
  built.request.id=c.id;built.request.registrationDate=R.managementRegistrationDate331(db,c.yearId,c.registrationDate);
  M.applyManagement718(db,actor,student,built);
  const roots=new Set(['students','enrollments','invoices','transportAssignments','v12.registrationRequests','v12.journalEntries','v12.journalLines','v12.installmentPlans','v12.notifications','v12.operationLedger','v12.studentStatusHistory']);
  const changes=root.SchoolDelta250.diff(original,db).filter(row=>{
   const name=row.path[0]==='v12'?'v12.'+row.path[1]:row.path[0];
   if(roots.has(name))return true;
   // Domain initializers supply defaults on older school images. A registration
   // command never persists those definitions or blank unrelated collections.
   if(row.beforeExists===false&&(row.path[0]==='settings'||Array.isArray(row.after)&&!row.after.length))return false;
   throw Error('تحتاج هذه الرسوم إلى اعتماد الإدارة قبل تسجيل الطالب.');
  });
  return {changes};
 };
})(globalThis);
