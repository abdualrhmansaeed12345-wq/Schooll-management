/* Server-side portal commands. Caller identity, recipients and status are derived
   from stored school definitions; client payloads never grant permissions. */
(function(root){
'use strict';
const C=root.SchoolPortalCore,A=root.SchoolAttendanceCore,P=root.SchoolTeacherPublishing,R=root.SchoolDataRequests,D=root.SchoolDelta250,H=root.SchoolTeacherHomeworkScores;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),copy=x=>JSON.parse(JSON.stringify(x));
const active=x=>x&&x.active!==false&&!x.deletedAt&&!x.cancelledAt;
const types=new Set(['request','portalFeedback','attendance','finalize','attendance_period','finalize_period','homework','homework_edit','homework_delete','homework_submission','lesson_plan','teacher_notice','classResponsibilityRecord','classResponsibilityReview','notice_read','notice_dismiss']);
const list=(d,k)=>d[k]=rows(d,k),vlist=(d,k)=>{d.v12=d.v12||{};return list(d.v12,k);};
function text(v,max,label,required=false){if(v!=null&&typeof v!=='string'&&typeof v!=='number')throw Error(label+' غير صالح.');const s=String(v??'').trim();if(s.length>max||required&&!s)throw Error(label+' مطلوب وبطول مسموح.');return s;}
function date(v){const s=text(v,10,'التاريخ',true);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s+'T12:00:00Z'))||new Date(s+'T12:00:00Z').toISOString().slice(0,10)!==s)throw Error('التاريخ غير صالح.');return s;}
function identity(v,fallback){const s=String(v??fallback);if(!/^[A-Za-z0-9][A-Za-z0-9_-]{0,239}$/.test(s))throw Error('معرف السجل غير صالح.');return v??fallback;}
function year(d,p){const y=C.year(d);if(!y||p.yearId!=null&&!same(p.yearId,y.id)||p.academicYearId!=null&&!same(p.academicYearId,y.id))throw Error('العملية لا تخص السنة الحالية.');if(C.yearClosed(d))throw Error('السنة مقفلة؛ لا تنشئ عملية فيها.');return y.id;}
function permission(d,u,module,action='add'){if(!C.can(d,u,module,action))throw Error('لا توجد صلاحية لهذه العملية.');}
function staff(d,u){return u.staffId||u.teacherId||u.employeeId||rows(d,'staff').find(s=>same(s.userId,u.id)||same(s.accountUserId,u.id))?.id||'';}
function teacher(d,u,cid,sid,module){if(C.role(u)!=='teacher'||!staff(d,u)||!P.pairAllowed(d,u,cid,sid))throw Error('الفصل أو المادة خارج تكليف المعلم.');if(module)permission(d,u,module);}
function pupil(d,u,sid,cid){const s=C.personalStudents(d,u).find(s=>same(s.id,sid)&&active(s));if(!s||cid!=null&&cid!==''&&!same(C.classId(d,s),cid))throw Error('الطالب خارج نطاق الحساب أو الفصل.');return s;}
function administrators(d){return rows(d,'users').filter(active).filter(u=>A.admin(u)).map(u=>u.id);}
function family(d,cid,sid='',audience='both'){
 const students=rows(d,'students').filter(s=>active(s)&&same(C.classId(d,s),cid)&&(!sid||same(s.id,sid))),ids=new Set(students.map(s=>String(s.id))),guardians=new Set(students.map(s=>String(s.guardianId??'')).filter(Boolean));
 for(const table of ['guardianLinks','studentGuardians292'])for(const link of rows(d,table))if(link&&link.active!==false&&!link.deletedAt&&ids.has(String(link.studentId??''))&&String(link.guardianId??''))guardians.add(String(link.guardianId));
 // Invert only the existing family relationship first. Every candidate still
 // passes the original account/enrollment/year predicate below; unrelated
 // parents need not repeatedly allocate the school's relationship/history sets.
 return rows(d,'users').filter(active).filter(u=>{
  const role=C.profileRole(u);if(!['parent','student'].includes(role)||audience==='parents'&&role!=='parent'||audience==='students'&&role!=='student')return false;
  if(role==='parent'?!guardians.has(String(u.guardianId??'')):!ids.has(String(u.studentId??'')))return false;
  return C.personalStudents(d,u).some(s=>ids.has(String(s.id)));
 }).map(u=>u.id);
}
function notify(d,op,title,message,recipients,extra={}){const id='N362-'+op.id+(extra.suffix||'');const all=vlist(d,'notifications');if(!all.some(n=>same(n.id,id)))all.push({id,title,message,body:message,recipients:[...new Set(recipients.map(String))],public:false,active:true,createdAt:new Date().toISOString(),createdBy:op.userId,yearId:C.year(d).id,...extra});}
function decisionNotify(before,after,op,title,message,recipients,extra){const old=new Set(rows(before.v12,'notifications').map(n=>String(n.id))),candidate=rows(after.v12,'notifications').find(n=>!old.has(String(n.id))&&same(n.createdBy,op.userId)&&n.sourceType===extra.sourceType&&same(n.sourceId,extra.sourceId));notify(after,op,title,message,recipients,extra);if(candidate){const all=after.v12.notifications,id='N362-'+op.id+(extra.suffix||''),canonical=all.find(n=>same(n.id,id));if(canonical&&canonical!==candidate){Object.assign(candidate,canonical,{id:candidate.id});all.splice(all.indexOf(canonical),1);}}}
function ownPut(d,key,value,predicate){const all=list(d,key),old=all.find(predicate||((x)=>same(x.id,value.id)));if(!old&&all.some(x=>same(x.id,value.id)))throw Error('معرف السجل مستخدم.');if(old)Object.assign(old,value,{id:old.id});else all.push(value);return old||value;}
function reviewers(d,token,creator){const parts=String(token).split(':'),prefix=parts.length>1?parts[0]:'',id=parts.at(-1);return rows(d,'users').filter(active).filter(u=>!same(u.id,creator)).filter(u=>prefix==='user'?same(u.id,id):prefix==='staff'?same(staff(d,u),id):prefix==='student'?same(u.studentId,id):[u.id,staff(d,u),u.studentId].some(x=>same(x,id))).map(u=>u.id);}
function request(d,u,op,p,verified){
 const kind=p.kind;if(!['data','leave'].includes(kind))throw Error('نوع الطلب غير صالح.');permission(d,u,kind==='data'?'dataRequests':'leaveRequests');
 // A first school upload may already contain this locally reviewed request.
 // Acknowledge only its exact original proposal and authenticated owner. Keep
 // the stored decision/effects; never replay approval or replace its target.
 const imported406=rows(d.v12,kind==='leave'?'leaveRequests':'dataChangeRequests').find(r=>same(r.id,p.id)&&same(r.clientRequestId,op.id)&&same(r.userId,u.id));
 if(imported406){
  const proposalKeys=['id','userId','kind','yearId','targetType','targetId','studentId','staffId','classId','from','to','date','fromTime','toTime','reason','leaveType','requestType','fieldCode','field','requestedValue','previousValue','previousAddress','previousStudentAddresses','addressValues','addressStudentIds','attachments','description','guardianId','createdAt','clientRequestId'];
  if(proposalKeys.some(key=>Object.hasOwn(imported406,key)&&!Object.hasOwn(p,key)))throw Error('أصل الطلب المرسل غير مكتمل؛ لم يتغير القرار.');
  const matches=Object.entries(p).every(([key,value])=>{
   if(key==='status')return true;
   if(key==='attachments')return Array.isArray(value)&&value.length===(imported406.attachments||[]).length&&value.every((a,i)=>verified?.includes(a.proofId)&&D.operationEqual({kind:a.kind,name:a.name,proofId:a.proofId},imported406.attachments[i]));
   return /Id$/.test(key)||key==='id'?same(value,imported406[key]):D.operationEqual(value,imported406[key]);
  });
  if(!matches||!same(p.userId,u.id)||p.kind!==imported406.kind)throw Error('محتوى الطلب لا يطابق أصله المحفوظ؛ لم يتغير القرار.');return;
 }
 const y=year(d,p),at=new Date().toISOString(),record={id:identity(p.id,'REQ362-'+op.id),clientRequestId:op.id,kind,userId:u.id,userName:u.name||u.username,guardianId:u.guardianId||'',yearId:y,status:'قيد المراجعة',createdAt:at,reason:text(p.reason,2000,'السبب'),description:text(p.description,2000,'التفاصيل')};
 if(kind==='data'){
  Object.assign(record,{targetType:p.targetType,targetId:p.targetId,studentId:p.studentId||'',fieldCode:p.fieldCode||p.field,requestedValue:p.requestedValue??p.newValue,previousValue:p.previousValue,addressValues:p.addressValues,attachments:p.attachments});
  const t=R.target(d,record),checked=R.validate(record,t);record.targetType=t.type;record.targetId=t.id;record.studentId=t.type==='student'?t.id:'';record.classId=t.type==='student'?C.classId(d,t.record):'';record.fieldCode=checked.key;record.field=R.labels[checked.key];record.previousValue=R.value(t,checked.key);record.requestedValue=checked.key==='fullAddress'?R.addressKeys.map(k=>checked.next[k]).filter(Boolean).join(' — '):checked.next;
  if(checked.key==='fullAddress'){record.addressValues=checked.next;record.previousAddress=R.addressValue(d,t);record.addressStudentIds=copy(p.addressStudentIds||[]);const children=R.addressChildren(d,record,t);record.previousStudentAddresses=Object.fromEntries(children.map(s=>[String(s.id),R.addressValue(d,{record:s})]));}
  if(checked.key==='name'&&rows(d.v12,'dataChangeRequests').some(r=>same(r.targetId,t.id)&&r.targetType===t.type&&R.field(r)==='name'&&['معتمد','approved','موافق','مقبول'].includes(r.status)))throw Error('تم تصحيح الاسم سابقاً؛ راجع الإدارة.');
  if(p.attachments?.length){if(!Array.isArray(p.attachments)||p.attachments.length>5||p.attachments.some(a=>!['birthCertificate','guardianId','studentId','studentPhoto','other'].includes(a.kind)||!verified?.includes(a.proofId)))throw Error('مرفقات تعديل البيانات تحتاج إثبات تخزينها المعتمد قبل الإقرار.');record.attachments=p.attachments.map(a=>({kind:a.kind,name:text(a.name,200,'اسم المرفق'),proofId:a.proofId}));}
 }else if(C.profileRole(u)==='teacher'){
  record.staffId=staff(d,u);if(!record.staffId||p.staffId&&!same(p.staffId,record.staffId)||p.studentId)throw Error('طلب الموظف لا يخص هذا الحساب.');record.targetType='staff';record.from=date(p.from||p.date);record.to=date(p.to||record.from);record.leaveType=text(p.leaveType||'إذن مرضي',80,'نوع الإذن');record.reason=text(p.reason||p.description,2000,'سبب الإذن',true);
 }else{
  const s=pupil(d,u,p.studentId,p.classId);record.studentId=s.id;record.guardianId=s.guardianId||'';record.classId=C.classId(d,s);record.date=date(p.date||p.from);record.from=record.date;record.to=date(p.to||record.date);record.reason=text(p.reason||p.description,2000,'سبب الإذن',true);record.requestType=p.requestType||'absenceExcuse';if(!['absenceExcuse','earlyLeave','lateArrival'].includes(record.requestType))throw Error('نوع إذن الطالب غير صالح.');record.leaveType=({absenceExcuse:'عذر غياب',earlyLeave:'خروج مبكر',lateArrival:'تأخر بعذر'})[record.requestType];record.fromTime=text(p.fromTime,5,'وقت الإذن');record.toTime=text(p.toTime,5,'وقت نهاية الإذن');if(record.requestType!=='absenceExcuse'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(record.fromTime)||record.toTime&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(record.toTime)||record.toTime<record.fromTime))throw Error('وقت الإذن غير صالح.');
 }
 if(kind==='leave'&&(record.to<record.from||Date.parse(record.to)-Date.parse(record.from)>31*86400000))throw Error('فترة الطلب لا تتجاوز 31 يوماً.');
 if(kind==='leave'&&record.staffId)C.assertStaffLeaveAvailable461(d,record);
 const key=kind==='leave'?'leaveRequests':'dataChangeRequests',all=vlist(d,key);if(all.some(r=>same(r.id,record.id)||same(r.clientRequestId,op.id)))throw Error('معرف الطلب مستخدم؛ أعد محاولة العملية الأصلية.');all.push(record);
 notify(d,op,kind==='data'?'طلب تعديل بيانات':'طلب إذن أو عذر',record.reason||record.requestedValue,administrators(d),{type:'request',sourceType:key,sourceId:record.id,requestKind:kind,requestId:record.id,targetRoute:kind==='data'?'dataRequestsV12':'leaveRequestsV12'});
}
function attendance(d,u,op,p,offline){
 const y=year(d,p),day=date(p.date),periodBased=op.type.endsWith('_period'),final=op.type.startsWith('finalize'),period=text(p.period||'',80,'الحصة');
 permission(d,u,'attendance',final?'finalize':'edit');if(!A.classes(d,u).some(id=>same(id,p.classId)))throw Error('الفصل خارج مسؤولية التحضير.');
 if(day!==(root.__nativeToday362||C.today(d))&&offline!==true)throw Error('الحضور خارج يوم الخادم يحتاج تصريح الحضور المؤجل المتحقق.');
 if(periodBased!== (A.policy(d).basis==='period')||periodBased&&(!Number.isInteger(Number(period))||Number(period)<1||Number(period)>Number(d.settings?.lessonCount||8)))throw Error('نوع التحضير أو الحصة لا يطابق إعدادات المدرسة.');
 const slot491=periodBased?A.periodSlot491(d,u,p):null;
 if(periodBased&&A.periodConflict491(d,slot491,day))throw Error('يوجد تحضير محفوظ للحصة بمرجع مادة مفقود أو مختلف؛ بقي محفوظًا للمراجعة.');
 const key=periodBased?'attendancePeriods':'attendance',lockKey=periodBased?'attendancePeriodLocks':'attendanceLocks',all=list(d,key),locks=list(d,lockKey),scope=r=>same(r.yearId||y,y)&&same(r.classId,p.classId)&&r.date===day&&(!periodBased||same(r.period,period));
 if(locks.some(r=>scope(r)&&r.locked&&r.active!==false))throw Error('التحضير مرحّل ومغلق.');
 const roster=A.students(d,u,p.classId).filter(active);if(!roster.length)throw Error('لا يوجد طلاب نشطون في الفصل.');
 const at=new Date().toISOString();
 if(!final){const s=roster.find(s=>same(s.id,p.studentId));if(!s)throw Error('الطالب خارج الفصل.');if(C.protectedAttendance(d,s.id,day))throw Error('الحضور محمي بعذر معتمد.');const status=text(p.status,30,'حالة الحضور');if(!['','حاضر','غائب','متأخر'].includes(status))throw Error('حالة الحضور غير صالحة.');const old=all.find(r=>scope(r)&&same(r.studentId,s.id));if(old?.locked||old?.excused)throw Error('الحضور محمي.');if(periodBased&&old?.subjectId&&!same(old.subjectId,slot491.subjectId))throw Error('مرجع المادة المخزن لا يطابق الحصة.');ownPut(d,key,{id:old?.id||'ATT362-'+op.id,studentId:s.id,classId:p.classId,yearId:y,date:day,...(periodBased?{period,subjectId:slot491.subjectId,staffId:slot491.staffId||slot491.teacherId||''}:{}),status,note:text(p.note,2000,'الملاحظة'),source:C.role(u),submitted:false,updatedAt:at,updatedBy:u.id},r=>scope(r)&&same(r.studentId,s.id));
 }else{if(periodBased)for(const [i,s]of roster.entries()){const old=all.find(r=>scope(r)&&same(r.studentId,s.id)),excuse=A.periodExcuse491(d,slot491,s.id,day,old?.id||'EXC491-'+op.id+'-'+i,old);if(excuse)ownPut(d,key,excuse,r=>scope(r)&&same(r.studentId,s.id));}
 const records=roster.map(s=>all.find(r=>scope(r)&&same(r.studentId,s.id)));if(records.some(r=>!r||!['حاضر','غائب','متأخر','غائب بعذر','بعذر'].includes(r.status)))throw Error('حدد حضور جميع طلاب الفصل قبل الترحيل.');records.forEach(r=>{r.submitted=true;if(!r.excused&&!r.locked&&!r.sourceAttendanceId491)Object.assign(r,{updatedAt:at,updatedBy:u.id});});locks.push({id:'LOCK362-'+op.id,classId:p.classId,yearId:y,date:day,...(periodBased?{period,subjectId:slot491.subjectId,staffId:slot491.staffId||slot491.teacherId||''}:{}),locked:true,rosterIds:roster.map(s=>s.id),rosterCount:roster.length,finalizedAt:at,finalizedBy:u.id});A.refresh(d,{classId:p.classId,date:day});notify(d,op,'تم ترحيل حضور الفصل',day,administrators(d),{type:'attendance',attendanceClassId:p.classId,sourceType:lockKey,sourceId:'LOCK362-'+op.id,targetRoute:'attendanceSubmissionsV12'});}
}
function homework(d,u,op,p){
 const y=year(d,p);teacher(d,u,p.classId,p.subjectId,'homeworks');if(p.staffId&&!same(p.staffId,staff(d,u)))throw Error('هوية المعلم غير مطابقة.');
 const due=date(p.dueDate),score=Number(p.maxScore??p.score??0);if(!Number.isFinite(score)||score<0||score>1000)throw Error('درجة الواجب غير صالحة.');
 const id=identity(p.clientId||p.id,'HW362-'+op.id);if(rows(d,'homeworks').some(r=>same(r.id,id)||same(r.clientId,id)))throw Error('معرف الواجب مستخدم؛ أعد محاولة العملية الأصلية.');
 const record={id,clientId:id,classId:p.classId,subjectId:p.subjectId,staffId:staff(d,u),yearId:y,title:text(p.title,4000,'عنوان الواجب',true),description:text(p.description,2500,'وصف الواجب'),dueDate:due,date:p.date?date(p.date):(root.__nativeToday362||C.today(d)),term:A.term(d,due,y)||text(p.term,80,'الفصل الدراسي'),maxScore:score,score,submissionType:text(p.submissionType||'manual',60,'نوع التسليم'),createdBy:u.id,createdAt:new Date().toISOString(),active:true};
 if(H.policy(d,record).mode==='proportional'&&(!(p.maxScore>0)||p.maxScore>1000))throw Error('حدد الدرجة الكبرى للواجب حسب سياسة المدرسة.');
 list(d,'homeworks').push(record);H.refreshSource(d,record);notify(d,op,'واجب جديد: '+record.title,record.description,family(d,p.classId),{type:'homework',sourceType:'homeworks',sourceId:id,classId:p.classId,subjectId:p.subjectId});
}
function homeworkChange(d,u,op,p){
 year(d,p);permission(d,u,'homeworks','edit');const h=rows(d,'homeworks').find(r=>same(r.id,p.homeworkId||p.id)||same(r.clientId,p.homeworkId||p.id));if(!h||!same(h.staffId,staff(d,u)))throw Error('الواجب خارج نطاق المعلم.');teacher(d,u,h.classId,h.subjectId);if(!C.inYear(d,h))throw Error('الواجب لا يخص السنة الحالية.');
 const at=new Date().toISOString();
 if(op.type==='homework_submission'){
  if(h.deletedAt)throw Error('الواجب محذوف.');const s=pupil(d,u,p.studentId,h.classId);if(typeof p.received!=='boolean')throw Error('حالة استلام الواجب غير صالحة.');const policy=H.policy(d,h),score=p.received?(policy.mode==='on_receipt'?policy.points:p.score??0):0,value={id:'HWS362-'+op.id,homeworkId:h.id,studentId:s.id,classId:h.classId,subjectId:h.subjectId,staffId:staff(d,u),yearId:h.yearId||C.year(d).id,received:p.received,score,receivedAt:p.received?at:null,markedBy:u.id,updatedAt:at};
  H.score(d,h,value);const old=rows(d,'homeworkSubmissions').find(r=>same(r.homeworkId,h.id)&&same(r.studentId,s.id)&&same(r.yearId,value.yearId)),prior=old&&copy(old);ownPut(d,'homeworkSubmissions',value,r=>same(r.homeworkId,h.id)&&same(r.studentId,s.id)&&same(r.yearId,value.yearId));H.apply(d,s.id,h);
  if(!prior||prior.received!==value.received||prior.score!==value.score)notify(d,op,p.received?'تم استلام الواجب':'تم تحديث حالة الواجب',h.title,family(d,h.classId,s.id),{type:'homework_submission',sourceType:'homeworkSubmissions',sourceId:h.id,classId:h.classId,studentId:s.id});return;
 }
 if(h.deletedAt){if(op.type==='homework_delete')return;throw Error('الواجب محذوف.');}if(!p.expected||p.expected.title!==h.title||p.expected.dueDate!==h.dueDate)throw Error('تغير الواجب منذ فتحه؛ راجع التعديل بعد التنزيل.');
 const prior=copy(h);if(op.type==='homework_delete')Object.assign(h,{deletedAt:at,deletedBy:u.id});else Object.assign(h,{title:text(p.title,4000,'عنوان الواجب',true),dueDate:date(p.dueDate)});Object.assign(h,{updatedAt:at,updatedBy:u.id});H.refreshSource(d,prior);H.refreshSource(d,h);list(d,'homeworkAudit').push({id:op.id,homeworkId:h.id,yearId:h.yearId,action:op.type,by:u.id,at,previous:{title:prior.title,dueDate:prior.dueDate}});
}
function lesson(d,u,op,p){
 const y=year(d,p);teacher(d,u,p.classId,p.subjectId);permission(d,u,'dailyPlan','view');if(p.staffId&&!same(p.staffId,staff(d,u)))throw Error('هوية المعلم غير مطابقة.');
 const day=date(p.date),period=text(p.period,80,'الحصة',true),old=rows(d,'lessonPlans').find(r=>same(r.staffId||r.teacherId,staff(d,u))&&same(r.classId,p.classId)&&same(r.subjectId,p.subjectId)&&same(r.yearId,y)&&r.date===day&&String(r.period)===period);
 const status=p.status||'draft';if(!['draft','published'].includes(status)||old?.status==='published'&&status==='draft')throw Error('حالة التحضير غير صالحة.');
 const value={id:old?.id||identity(p.id,'LP362-'+op.id),clientId:old?.clientId||identity(p.clientId||p.id,'LP362-'+op.id),classId:p.classId,subjectId:p.subjectId,staffId:staff(d,u),teacherId:staff(d,u),yearId:y,date:day,period,title:text(p.title,200,'عنوان الدرس'),status,active:true,createdBy:old?.createdBy||u.id,createdAt:old?.createdAt||new Date().toISOString(),updatedBy:u.id,updatedAt:new Date().toISOString()};
 for(const k of ['objectives','lessonSteps','resources','activities','homework','publicNote','notes'])value[k]=text(p[k],k==='notes'?1500:2500,k);
 if(!value.title&&!value.homework&&!value.publicNote&&!old)throw Error('اكتب عنوان التحضير أو الواجب أو الملاحظة.');
 if(status==='published'){value.sentAudience=p.sentAudience||'both';if(!['both','parents','students'].includes(value.sentAudience))throw Error('المستلمون غير صالحين.');value.sentStudentId=p.sentStudentId||'';if(value.sentStudentId)pupil(d,u,value.sentStudentId,p.classId);value.sentAt=value.updatedAt;}
 ownPut(d,'lessonPlans',value,r=>old&&same(r.id,old.id));
}
function teacherNotice(d,u,op,p){
 year(d,p);teacher(d,u,p.classId,p.subjectId);permission(d,u,'notifications','view');if(p.studentId)pupil(d,u,p.studentId,p.classId);const audience=p.audience||'both';if(!['both','parents','students'].includes(audience))throw Error('المستلمون غير صالحين.');
 const title=text(p.title,200,'العنوان',true),message=text(p.message||p.body,12000,'نص التنبيه',true),id=identity(p.id||p.clientId,'N362-'+op.id),all=vlist(d,'notifications');
 const old=all.find(r=>same(r.id,id));if(old){if(same(old.createdBy,u.id)&&same(old.classId,p.classId)&&same(old.subjectId||'',p.subjectId||'')&&same(old.studentId||'',p.studentId||'')&&old.title===title&&old.message===message&&old.audience===audience)return;throw Error('معرف التنبيه مستخدم بمحتوى آخر.');}
 all.push({id,type:p.type==='daily_lesson'?'daily_lesson':'teacher_notice',title,message,body:message,yearId:C.year(d).id,classId:p.classId,subjectId:p.subjectId||'',studentId:p.studentId||'',staffId:staff(d,u),audience,recipients:family(d,p.classId,p.studentId||'',audience).map(String),public:false,active:true,lessonPlanId:text(p.lessonPlanId,240,'مرجع التحضير'),createdAt:new Date().toISOString(),createdBy:u.id});
}
function development(d,u,op,p){
 const y=year(d,p),kind=p.responsibilityKind==='activity'?'activities':p.responsibilityKind;if(!['activities','behavior','monitoring'].includes(kind)||!P.canDevelop(d,u,kind,p.classId))throw Error('المهمة خارج تكليف المعلم.');teacher(d,u,p.classId);permission(d,u,kind==='behavior'?'behaviors':kind==='monitoring'?'excellence':'activities','view');if(kind!=='activities'&&!p.studentId)throw Error('حدد الطالب.');if(p.studentId)pupil(d,u,p.studentId,p.classId);
 const id=identity(p.clientId||p.id,'DEV362-'+op.id),table=kind==='activities'?'schoolActivities':'studentBehaviors',token=String(d.settings?.classResponsibilityReviewers?.[String(p.classId)]?.[kind]||''),recipients=reviewers(d,token,u.id);if(token&&!recipients.length)throw Error('مسؤول التدقيق غير مرتبط بحساب مستقل فعال.');if(rows(d,table).some(r=>same(r.id,id)||same(r.clientId,id)))throw Error('معرف التقييم مستخدم.');
 const description=text(p.description||p.details||p.note,2000,'التفاصيل',true),at=new Date().toISOString(),record={id,clientId:id,responsibilityKind:kind,type:kind==='activities'?'نشاط مدرسي':kind==='behavior'?'سلوك':'متابعة',classId:p.classId,studentId:p.studentId||'',date:date(p.date),title:text(p.title,160,'العنوان',true),description,details:description,note:description,staffId:staff(d,u),teacherId:staff(d,u),userId:u.id,yearId:y,createdAt:at,updatedAt:at,createdBy:u.id,reviewStatus:token?'pending':'approved',reviewerToken:token,active:true};list(d,table).push(record);
 notify(d,op,record.title,description,token?recipients:family(d,p.classId,p.studentId||''),{type:record.type,sourceType:table,sourceId:id,classId:token?'':p.classId,studentId:token?'':record.studentId,audience:token?'reviewer':'both',targetRoute:token?'classResponsibilitiesV61':''});
}
function review(d,u,op,p){
 year(d,p);const table=rows(d,'schoolActivities').some(r=>same(r.id,p.id||p.recordId))?'schoolActivities':'studentBehaviors',record=rows(d,table).find(r=>same(r.id,p.id||p.recordId));if(!record||record.reviewStatus!=='pending'||same(record.createdBy,u.id)||!A.admin(u)&&!reviewers(d,record.reviewerToken,record.createdBy).some(id=>same(id,u.id)))throw Error('القرار خارج تكليف مسؤول التدقيق أو سبق حسمه.');if(!['approved','rejected'].includes(p.decision))throw Error('القرار غير صالح.');Object.assign(record,{reviewStatus:p.decision,reviewedBy:u.id,reviewedAt:new Date().toISOString(),reviewNote:text(p.note,1000,'ملاحظة التدقيق'),updatedAt:new Date().toISOString()});notify(d,op,p.decision==='approved'?record.title:'أعيد التقييم للتصحيح',record.description,p.decision==='approved'?family(d,record.classId,record.studentId):[record.createdBy],{type:record.type,sourceType:table,sourceId:record.id,classId:record.classId,studentId:p.decision==='approved'?record.studentId:''});
}
function receipts(d,u,op,p){
 permission(d,u,'notifications','view');const visible=C.notices(d,u),keys=p.keys||[p.key||p.id];if(!Array.isArray(keys)||!keys.length||keys.length>200)throw Error('قائمة الإشعارات غير صالحة.');
 const all=vlist(d,'readReceipts');
 for(const supplied of [...new Set(keys.map(String))]){
  // Compatibility for immutable reads queued by the older live-feed UI.
  // SQL supplies collision witnesses; an existing n: ID never aliases a:.
  const legacy=supplied.startsWith('n:')&&!rows(d.v12,'notifications').some(n=>same(n.id,supplied.slice(2)))&&rows(d,'announcements').some(n=>same(n.id,supplied.slice(2))),key=legacy?'a:'+supplied.slice(2):supplied;
  const old=all.find(r=>same(r.userId,u.id)&&r.noticeKey===key);
  // Another device may have dismissed an already-read notice. Its durable,
  // server-owned receipt proves this no-op; never recreate or clear dismissal.
  if(old&&(old.dismissedAt||op.type==='notice_read'&&old.readAt))continue;
  const n=visible.find(n=>same(n._readKey,key)||same(n.id,key));if(!n)throw Error('الإشعار خارج نطاق الحساب.');
  const at=new Date().toISOString();if(old)Object.assign(old,{readAt:old.readAt||at,...(op.type==='notice_dismiss'?{dismissedAt:at}:{})});else all.push({id:'READ362-'+op.id+'-'+all.length,userId:u.id,noticeKey:key,yearId:C.year(d).id,readAt:at,...(op.type==='notice_dismiss'?{dismissedAt:at}:{})});
 }
}

function apply(d,u,op,verified,offline){if(!types.has(op.type))return false;const p=op.payload;if(!p||typeof p!=='object'||Array.isArray(p))throw Error('محتوى العملية غير صالح.');if(op.type==='request')request(d,u,op,p,verified);else if(op.type==='portalFeedback'){const y=year(d,p);permission(d,u,'notifications','view');if(p.studentId)pupil(d,u,p.studentId);const id=identity(p.id,'FB362-'+op.id),all=vlist(d,'portalFeedback');if(all.some(r=>same(r.id,id)))throw Error('معرف الشكوى مستخدم.');const r={id,clientRequestId:op.id,userId:u.id,userName:u.name||u.username,guardianId:u.guardianId||'',studentId:p.studentId||'',kind:p.kind==='suggestion'?'suggestion':'complaint',subject:text(p.subject,160,'الموضوع',true),message:text(p.message,2500,'الرسالة',true),status:'قيد المراجعة',yearId:y,createdAt:new Date().toISOString()};all.push(r);notify(d,op,r.subject,r.message,administrators(d),{type:'portal_feedback',sourceType:'portalFeedback',sourceId:id,targetRoute:'complaintsV12'});}else if(['attendance','finalize','attendance_period','finalize_period'].includes(op.type))attendance(d,u,op,p,offline);else if(op.type==='homework')homework(d,u,op,p);else if(['homework_edit','homework_delete','homework_submission'].includes(op.type))homeworkChange(d,u,op,p);else if(op.type==='lesson_plan')lesson(d,u,op,p);else if(op.type==='teacher_notice')teacherNotice(d,u,op,p);else if(op.type==='classResponsibilityRecord')development(d,u,op,p);else if(op.type==='classResponsibilityReview')review(d,u,op,p);else receipts(d,u,op,p);return true;}
// A scoped device needs the public school calendar and the names belonging to
// its visible lessons. Staff contracts, contact details and unrelated teachers
// are not timetable data and never enter these reference rows.
function projectTimetable452(d,u,out){
 const family=['parent','student'].includes(C.profileRole(u));
 if(family)out.timetable=rows(out,'timetable').filter(r=>active(r)&&r.cancelled!==true&&r.status!=='cancelled'&&r.published===true&&C.inYear(d,r)).map(copy);
 for(const key of ['schoolDayStart','dayStart','lessonCount','lessonDurationMinutes','periodDuration','classDuration','breakAfterPeriod','breakMinutes','weeklyPeriods','maxSubjectPerDay'])if(Object.hasOwn(d.settings||{},key))out.settings[key]=copy(d.settings[key]);
 const source=d.v12?.schoolCalendar;
 if(source&&typeof source==='object'&&!Array.isArray(source))out.v12.schoolCalendar=Object.fromEntries(['weekDays','weekStart','weekend','dayStart','lessonsPerDay','lessonMinutes','breakAfter','breakMinutes'].filter(key=>Object.hasOwn(source,key)).map(key=>[key,copy(source[key])]));
 const teacherIds=new Set(rows(out,'timetable').flatMap(r=>[r.staffId,r.teacherId]).filter(id=>id!=null&&id!=='').map(String)),seen=new Set();
 out.v12.timetableTeachers=[...rows(d,'staff'),...rows(d,'teachers'),...rows(d.v12,'timetableTeachers')].filter(r=>{const id=String(r.id??'');if(!teacherIds.has(id)||seen.has(id))return false;seen.add(id);return true;}).map(r=>Object.fromEntries(['id','name','fullName'].filter(key=>Object.hasOwn(r,key)).map(key=>[key,copy(r[key])])));
}
function project(d,u,out){
 projectTimetable452(d,u,out);
 const role=C.profileRole(u),ids=new Set(out.students.map(s=>String(s.id))),classes=new Set(out.students.map(s=>String(C.classId(d,s)))),isTeacher=role==='teacher',assigned=r=>P.pairAllowed(d,u,r.classId,r.subjectId),own=r=>same(r.userId,u.id),inYear=r=>C.inYear(d,r),canView=(module)=>C.can(d,u,module,'view');
 for(const key of ['dataChangeRequests','leaveRequests','portalFeedback'])out.v12[key]=rows(d.v12,key).filter(r=>own(r)&&inYear(r)).map(copy);
 out.v12.readReceipts=rows(d.v12,'readReceipts').filter(own).map(copy);
 out.lessonPlans=canView('dailyPlan')?rows(d,'lessonPlans').filter(r=>inYear(r)&&(isTeacher?assigned(r)&&same(r.staffId||r.teacherId,staff(d,u)):r.status==='published'&&classes.has(String(r.classId))&&(!r.sentStudentId||ids.has(String(r.sentStudentId)))&&(r.sentAudience!=='parents'||role==='parent')&&(r.sentAudience!=='students'||role==='student'))).map(r=>{const value=copy(r);if(!isTeacher)delete value.notes;return value;}):[];
 for(const key of ['schoolActivities','studentBehaviors'])out[key]=rows(d,key).filter(r=>inYear(r)&&(reviewers(d,r.reviewerToken,r.createdBy).some(id=>same(id,u.id))||isTeacher&&same(r.createdBy,u.id)||!isTeacher&&canView(key==='schoolActivities'?'activities':r.responsibilityKind==='monitoring'?'excellence':'behaviors')&&r.reviewStatus==='approved'&&classes.has(String(r.classId))&&(!r.studentId||ids.has(String(r.studentId))))).map(r=>{const value=copy(r);if(!isTeacher&&!reviewers(d,r.reviewerToken,r.createdBy).some(id=>same(id,u.id)))for(const field of ['reviewerToken','reviewNote','reviewedBy'])delete value[field];return value;});
 out.homeworks=canView('homeworks')?rows(d,'homeworks').filter(r=>inYear(r)&&active(r)&&(isTeacher?assigned(r):classes.has(String(r.classId)))).map(copy):[];
 out.homeworkSubmissions=canView('homeworks')?rows(d,'homeworkSubmissions').filter(r=>inYear(r)&&ids.has(String(r.studentId))&&out.homeworks.some(h=>same(h.id,r.homeworkId)||same(h.clientId,r.homeworkId))).map(copy):[];
 out.homeworkAudit=isTeacher?rows(d,'homeworkAudit').filter(r=>inYear(r)&&same(r.by,u.id)).map(copy):[];
 for(const key of ['attendanceLocks','attendancePeriodLocks'])out[key]=canView('attendance')?rows(d,key).filter(r=>inYear(r)&&classes.has(String(r.classId))).map(r=>{const value=copy(r);if(!isTeacher&&C.role(u)!=='classHead'){for(const field of ['rosterIds','studentIds'])if(Array.isArray(value[field]))value[field]=value[field].filter(id=>ids.has(String(id)));delete value.rosterCount;}return value;}):[];
 out.attendancePeriods=canView('attendance')?rows(d,'attendancePeriods').filter(r=>inYear(r)&&ids.has(String(r.studentId))&&(!isTeacher||(r.subjectId?assigned(r)&&(!r.staffId||same(r.staffId,staff(d,u))):same(r.updatedBy,u.id)||same(r.staffId,staff(d,u))))).map(copy):[];
 if(isTeacher){
  for(const field of ['classResponsibilities','classResponsibilityReviewers'])if(d.settings?.[field])out.settings[field]=Object.fromEntries(Object.entries(d.settings[field]).filter(([cid])=>P.pairAllowed(d,u,cid)).map(([cid,value])=>[cid,copy(value)]));
  for(const field of ['activitiesResponsibleId','behaviorResponsibleId','monitoringResponsibleId'])if(d.settings?.[field]!=null)out.settings[field]=copy(d.settings[field]);
  const reviewerIds=new Set(Object.values(out.settings.classResponsibilityReviewers||{}).flatMap(kinds=>Object.values(kinds||{}).flatMap(token=>reviewers(d,token,u.id))).map(String));
  for(const value of rows(d,'users').filter(active).filter(r=>reviewerIds.has(String(r.id))))out.users.push(Object.fromEntries(['id','name','fullName','active','staffId','teacherId','studentId'].filter(k=>value[k]!=null).map(k=>[k,copy(value[k])])));
 }
 return out;
}
const approved=r=>['معتمد','approved','موافق','مقبول'].includes(r.status),resolved=r=>approved(r)||['مرفوض','rejected'].includes(r.status),equal=(a,b)=>D.operationEqual(a,b);
function leaveDecision(d,r,u,at){
 const from=r.date||r.from,to=r.date||r.to||from;date(from);date(to);if(to<from||Date.parse(to)-Date.parse(from)>31*86400000)throw Error('فترة الإذن غير صالحة.');
 if(r.staffId){if(!rows(d,'staff').some(s=>same(s.id,r.staffId)))throw Error('الموظف غير موجود.');const all=list(d,'leaves');if(!all.some(x=>same(x.leaveRequestId,r.id)))all.push({id:'TEACHER-LEAVE-'+r.id,leaveRequestId:r.id,staffId:r.staffId,yearId:r.yearId,from,to,reason:r.reason,type:r.leaveType||'إذن مرضي',status:'معتمد',approvedBy:u.id});return;}
 const s=rows(d,'students').find(s=>same(s.id,r.studentId));if(!s)throw Error('الطالب غير موجود.');const cid=r.classId||C.classId(d,s),name=u.fullName||u.name||u.username||'';
 if(r.requestType==='earlyLeave'){const all=list(d,'earlyLeave');let value=all.find(v=>same(v.permissionRequestId,r.id));if(!value){value={id:'PERMISSION-'+r.id,permissionRequestId:r.id};all.push(value);}Object.assign(value,{studentId:s.id,classId:cid,yearId:r.yearId,date:from,time:r.fromTime||'',toTime:r.toTime||'',reason:r.reason,status:'موافق',approvedBy:u.id,approvedByName:name,approvedAt:at});return;}
 for(let t=Date.parse(from+'T12:00:00Z');t<=Date.parse(to+'T12:00:00Z');t+=86400000){const day=new Date(t).toISOString().slice(0,10),all=list(d,'attendance');let a=all.find(a=>same(a.studentId,s.id)&&same(a.classId,cid)&&same(a.yearId||C.year(d).id,r.yearId)&&a.date===day);if(!a){a={id:'EXCUSE-'+r.id+'-'+day,studentId:s.id,classId:cid,yearId:r.yearId,date:day};all.push(a);}Object.assign(a,{status:r.requestType==='lateArrival'?'متأخر':'غائب بعذر',excused:true,locked:true,leaveRequestId:r.id,note:r.requestType==='lateArrival'?'تأخر بعذر معتمد من الإدارة':'عذر معتمد من الإدارة',recordedByName:name,updatedBy:u.id});}
}
// Manager decisions replay their authoritative request, never a client-supplied
// target or recipient. Other writes to these new domains remain fail closed.
function feedbackDeletion451(x){
 const before=rows(x.before.v12,'operationLedger'),after=rows(x.after.v12,'operationLedger');
 if(D.equal(before,after))return null;
 const old=new Map(before.map(r=>[String(r.id),r])),is=r=>r?.kind==='portalFeedbackLifecycle451';
 for(const r of before.filter(is))if(!equal(r,after.find(n=>same(n.id,r.id))))throw Error('سجل حذف الشكاوى السابق ثابت.');
 const added=after.filter(r=>is(r)&&!old.has(String(r.id)));if(!added.length)return null;
 if(added.length!==1||!A.admin(x.actor)||!root.SchoolBranchesGuard415.central(x.actor))throw Error('حذف الشكاوى متاح لمدير النظام العام مع تدقيق مطابق.');
 const audit=added[0],ids=audit.after?.ids,at=audit.at;if(typeof at!=='string'||!Number.isFinite(Date.parse(at))||new Date(at).toISOString()!==at||audit.id!=='FEEDBACK451-delete-'+at+'-'+String(x.actor.id)||audit.action!=='delete'||audit.table!=='v12.portalFeedback'||!same(audit.userId,x.actor.id)||!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length||!equal(ids,[...ids].sort())||audit.after?.count!==ids.length)throw Error('سجل حذف الشكاوى لا يطابق المدير أو السجلات.');
 return {audit,ids:new Set(ids),found:[]};
}
// Direct manager attendance uses the same roster, timetable and day locks as
// the UI. A compact day and its derived marks must arrive as one transaction.
function managerAttendance491(x){
 const roots=['attendance','attendancePeriods','attendanceLocks','attendancePeriodLocks'],changes=x.changes||[];
 if(!changes.some(c=>roots.includes(c.path?.[0])&&c.ensureCollection!==true)||changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='leaveRequests'))return [];
 const {before:b,after:a,actor:u}=x,y=year(b,{}),today=C.today(b),changed=[],finals=new Map(),rosters=new Map();
 if(!A.admin(u))throw Error('تحضير الإدارة يحتاج حساب المدير المخول.');
 const key=(r,period)=>JSON.stringify([String(r.yearId||y),String(r.classId),r.date,period?Number(r.period):'']);
 const roster=r=>{const k=String(r.classId);if(!rosters.has(k))rosters.set(k,A.students(b,u,r.classId).filter(active));return rosters.get(k);};
 const locked=(r,period)=>rows(b,period?'attendancePeriodLocks':'attendanceLocks').some(l=>key(l,period)===key(r,period)&&l.locked&&l.active!==false);
 function scope(r,period){
  if(!r||!same(r.yearId,y)&&!(r.yearId==null&&C.inYear(b,r))||date(r.date)>today||!A.classes(b,u).some(c=>same(c,r.classId)))throw Error('التحضير خارج السنة أو اليوم أو الفصل المخول.');
  const yy=C.year(b);if(yy.start&&r.date<yy.start||yy.end&&r.date>yy.end)throw Error('تاريخ التحضير خارج السنة.');
  if(period!== (A.policy(b).basis==='period'))throw Error('نوع التحضير لا يطابق سياسة المدرسة.');
  const slot=period?A.periodSlot491(b,u,r):null;if(slot&&A.periodConflict491(b,slot,r.date))throw Error('مرجع التحضير المحفوظ لا يطابق مادة الحصة أو معلمها.');return slot;
 }
 for(const table of roots){
  const old=new Map(rows(b,table).map(r=>[String(r.id),r])),next=new Map(rows(a,table).map(r=>[String(r.id),r]));if(next.size!==rows(a,table).length)throw Error('معرف تحضير مكرر.');
  for(const id of new Set([...old.keys(),...next.keys()])){const prior=old.get(id),value=next.get(id);if(equal(prior,value))continue;changed.push({table,prior,value});}
 }
 for(const item of changed.filter(c=>c.table.endsWith('Locks'))){
  const {table,prior,value}=item,period=table==='attendancePeriodLocks';
  if(prior?.locked||prior&&!value)throw Error('قفل التحضير المحفوظ ثابت؛ لا تحذفه أو تستبدله.');
  if(!value||prior||value.yearId==null)throw Error('ترحيل التحضير يحتاج قفلًا جديدًا مستقلًا وسنة محددة.');
  scope(value,period);identity(value.id,'');
  if(locked(value,period)||value.locked!==true||!Number.isFinite(Date.parse(value.finalizedAt))||Date.parse(value.finalizedAt)>Date.now()+300000||![String(u.id),String(u.username)].includes(String(value.finalizedBy)))throw Error('قفل التحضير أو منفذه غير صالح.');
  const fields=['id','classId','yearId','date','locked','rosterIds','rosterCount','presentCount','exceptionCount','storageMode','finalizedAt','finalizedBy',...(period?['subjectId','staffId','period']:[])];
  if(Object.keys(value).some(k=>!fields.includes(k)))throw Error('حقول قفل التحضير غير معتمدة.');
  const pupils=roster(value),ids=pupils.map(s=>String(s.id)).sort();if(!ids.length||value.rosterCount!==ids.length)throw Error('عدد طلاب القفل لا يطابق الفصل المسجل.');
  if(!period||value.rosterIds!==undefined){const actual=value.rosterIds;if(!Array.isArray(actual)||new Set(actual.map(String)).size!==actual.length||!equal(actual.map(String).sort(),ids))throw Error('قائمة طلاب القفل ناقصة أو خارج الفصل.');}
  if(period){const slot=A.periodSlot491(b,u,value);if(value.staffId!==undefined&&!same(value.staffId,slot.staffId||slot.teacherId||''))throw Error('موظف قفل الحصة لا يطابق الجدول.');}
  else if(value.storageMode!=='exceptions-only')throw Error('قفل اليوم يحتاج قائمة الحضور المختصرة.');
  const token=key(value,period);if(finals.has(token)||rows(a,table).filter(l=>key(l,period)===token&&l.locked&&l.active!==false).length!==1)throw Error('قفل متكرر للتحضير.');finals.set(token,{value,period,pupils});
 }
 for(const {table,prior,value}of changed.filter(c=>!c.table.endsWith('Locks'))){
  const period=table==='attendancePeriods',r=value||prior,slot=scope(r,period),token=key(r,period),final=finals.get(token);
  if(!roster(r).some(s=>same(s.id,r.studentId)))throw Error('الطالب غير مسجل في الفصل الحالي.');
  if(locked(r,period))throw Error('التحضير مرحّل ومغلق.');
  if(!value){if(period||!final||prior.excused||prior.locked||rows(a,table).some(n=>key(n,period)===token&&same(n.studentId,prior.studentId)))throw Error('حذف التحضير لا يطابق اختصار يوم مرحّل.');continue;}
  identity(value.id,'');if(!prior&&value.yearId==null)throw Error('سجل التحضير الجديد يحتاج سنة محددة.');
  if(rows(a,table).filter(n=>key(n,period)===token&&same(n.studentId,value.studentId)).length!==1)throw Error('تحضير الطالب مكرر في اليوم أو الحصة.');
  if(prior&&['id','studentId','classId','yearId','date',...(period?['period']:[])].some(k=>prior[k]!==value[k]&&!same(prior[k],value[k])))throw Error('لا تنقل هوية التحضير إلى طالب أو نطاق آخر.');
  if(period&&prior?.subjectId&&!same(prior.subjectId,value.subjectId))throw Error('مرجع مادة التحضير ثابت.');
  const excuse=period&&A.periodExcuse491(b,slot,value.studentId,value.date,value.id,prior);
  if(excuse){if(!final||!equal(excuse,value))throw Error('حضور العذر يجب أن يطابق أصل الإدارة المحمي.');continue;}
  if(prior&&(prior.excused||prior.locked)){if(!final||!equal({...prior,submitted:true},value))throw Error('العذر والحضور المحمي ثابتان.');continue;}
  const protectedDay=C.protectedAttendance(b,value.studentId,value.date);if(protectedDay)throw Error('الطالب لديه عذر محمي.');
  if(!['','حاضر','غائب','متأخر'].includes(value.status)||(typeof value.note!=='string'&&(!prior||!equal(prior.note,value.note)))||(typeof value.note==='string'&&value.note.length>2000)||typeof value.submitted!=='boolean')throw Error('حالة أو ملاحظة التحضير غير صالحة.');
  if(value.submitted!==!!final)throw Error('حالة ترحيل الطالب تحتاج قفل اليوم الكامل.');
  const fields=['id','studentId','classId','yearId','date','status','note','source','submitted','updatedAt','updatedBy',...(period?['period','subjectId','staffId']:[])];
  if(Object.keys(value).some(k=>!fields.includes(k)&&(!prior||!equal(prior[k],value[k]))))throw Error('حقل متسلل في التحضير.');
  const edit=!prior||['status','note'].some(k=>!equal(prior[k],value[k]));
  if(edit&&(!same(value.updatedBy,u.id)||!period&&value.source!==C.role(u)))throw Error('منفذ تعديل التحضير غير مطابق.');
  if(!prior&&(!Number.isFinite(Date.parse(value.updatedAt))||Date.parse(value.updatedAt)>Date.now()+300000))throw Error('تاريخ تعديل التحضير غير صالح.');
  if(prior){const expected={...prior};for(const k of ['status','note','source','submitted','updatedAt','updatedBy',...(period?['subjectId','staffId']:[])]){if(Object.hasOwn(value,k))expected[k]=copy(value[k]);else delete expected[k];}if(!equal(expected,value))throw Error('تغيير الحضور لا يطابق الحقول المسموحة.');}
  if(period&&(!same(value.subjectId,slot.subjectId)||(value.staffId!=null?!same(value.staffId,slot.staffId||slot.teacherId||''):!prior||prior.staffId!=null||edit)))throw Error('المادة أو موظف الحصة غير مطابق للجدول.');
 }
 for(const {value:l,period,pupils}of finals.values()){
  const selected=rows(a,period?'attendancePeriods':'attendance').filter(r=>key(r,period)===key(l,period)&&pupils.some(s=>same(s.id,r.studentId)));
  if(selected.some(r=>!r.submitted||!['حاضر','غائب','متأخر','غائب بعذر','بعذر'].includes(r.status)))throw Error('ترحيل التحضير غير مكتمل.');
  if(period){if(selected.length!==pupils.length||pupils.some(s=>selected.filter(r=>same(r.studentId,s.id)).length!==1))throw Error('حدد حضور جميع الطلاب قبل قفل الحصة.');}
  else if(selected.some(r=>r.status==='حاضر')||l.exceptionCount!==selected.length||l.presentCount!==pupils.length-selected.length)throw Error('عدادات قائمة اليوم المختصرة لا تطابق الطلاب والاستثناءات.');
 }
 if(finals.size){
  // Only trusted definitions and prior workflow locks decide which marks are
  // automatic. Carry permitted manual components into that before-image, then
  // replay attendance and compare the complete affected grade rows.
  const Grade=root.SchoolGradePolicyCore,expected=copy(b),checked491=[],manualChanged491=[];
  for(const table of roots)expected[table]=copy(rows(a,table));
  const cohort491=(g,table)=>[...finals.values()].filter(({value:l})=>same(g.yearId||y,l.yearId)&&same(g.classId,l.classId)&&(table==='monthlyAssessments'?g.month===l.date.slice(0,7):g.term===A.term(b,l.date,g.yearId||y)));
  const spec491=(g,table)=>{const mode=table==='grades'?'term':'monthly',policy=Grade.policy(b,g.yearId||y,g),automatic=policy.strictWorkflow?(mode==='term'?[]:policy.monthlyComponents.filter(f=>Grade.componentSource326(b,g,f)==='attendance')):A.policy(b).autoScore?[{key:'attendanceScore',max:Number(b.settings?.attendanceMax??5)}]:[],manual=policy.monthlyComponents.filter(f=>Grade.componentSource326(b,g,f)==='manual');if(!policy.strictWorkflow&&mode==='term')manual.push(policy.finalExam);return {mode,policy,automatic,manual};};
  const validComponent491=(value,field)=>{if(value==null||typeof value==='string'&&!value.trim())return;if(!['string','number'].includes(typeof value))throw Error('قيمة مكون الدرجة غير صالحة.');const n=Grade.num(value);if(n===null||n<0||n>Number(field.max))throw Error('قيمة مكون الدرجة خارج حدود سياسة الدرجات المحفوظة.');};
  const total491=(g,s)=>s.policy.strictWorkflow?Grade.monthlyTotal(g,s.policy):['homework','monitoring','attendanceScore','monthlyTest',...(s.mode==='term'?['termExam']:[])].reduce((n,k)=>n+(Number(g[k])||0),0);
  // The before-image is immutable here. Dispose its read indexes before
  // refreshing drafts or replaying any approval in the separate expected image.
  const readBefore491=()=>{
  for(const table of ['grades','monthlyAssessments']){
   const old=new Map(rows(b,table).map(g=>[String(g.id),g])),next=new Map(rows(a,table).map(g=>[String(g.id),g])),expectedRows=expected[table]=rows(expected,table);
   if(next.size!==rows(a,table).length)throw Error('معرف درجة مكرر في معاملة التحضير.');
   for(const prior of rows(b,table)){
    if(!cohort491(prior,table).length)continue;const s=spec491(prior,table);if(!s.automatic.length)continue;
    const actual=next.get(String(prior.id)),draft=expectedRows.find(g=>same(g.id,prior.id));if(!actual)throw Error('درجة الحضور الموجودة لا تحذف داخل معاملة ترحيلها.');
    if(Grade.automaticFrozen(b,prior,s.mode)){if(!equal(actual,prior))throw Error('الدرجة المرحّلة أو المعتمدة ثابتة أثناء ترحيل الحضور.');continue;}
    let manualChanged=false;
    for(const field of s.manual)for(const fieldKey of [...new Set([field.key,field.legacyKey].filter(Boolean))]){
     if(equal(prior[fieldKey],actual[fieldKey]))continue;validComponent491(actual[fieldKey],field);
     if(Object.hasOwn(actual,fieldKey))draft[fieldKey]=copy(actual[fieldKey]);else delete draft[fieldKey];manualChanged=true;
    }
    if(manualChanged)manualChanged491.push({draft,s});checked491.push({draft,actual});
   }
   for(const actual of rows(a,table)){
    if(old.has(String(actual.id)))continue;const cohorts=cohort491(actual,table),s=spec491(actual,table);
    if(!cohorts.length){if(actual.attendanceSource==='attendance')throw Error('الدرجة المشتقة الجديدة لا تخص الحضور المرحّل في هذه المعاملة.');continue;}
    if(!s.automatic.length){if(actual.attendanceSource==='attendance')throw Error('السياسة المحفوظة لا تنشئ درجة حضور مشتقة لهذا السجل.');continue;}
    if(!same(actual.yearId,y)||actual.academicYearId!=null&&!same(actual.academicYearId,y)||actual.mode!=null&&actual.mode!==s.mode||!cohorts.some(c=>c.pupils.some(p=>same(p.id,actual.studentId)))||!rows(b,'subjects').some(subject=>active(subject)&&same(subject.id,actual.subjectId)))throw Error('نطاق الدرجة المشتقة الجديدة لا يطابق السنة والطلاب والمادة المحفوظة.');
    identity(actual.id,'');Grade.assertWritable(b,{...actual,mode:s.mode});
    const natural=Grade.naturalKey({...actual,mode:s.mode});if(rows(a,table).filter(g=>Grade.naturalKey({...g,mode:s.mode})===natural).length!==1)throw Error('درجة مشتقة مكررة لنفس الطالب والمادة والفترة.');
    if(['approved','published','locked','submitted'].some(k=>actual[k]!=null&&actual[k]!==false)||actual.status!=null&&!['','draft','مسودة'].includes(actual.status))throw Error('الدرجة المشتقة الجديدة تبدأ مسودة؛ اعتمادها يحتاج دورة الدرجات الأصلية.');
    const draft=copy(actual);expectedRows.push(draft);
    if(Grade.automaticFrozen(expected,draft,s.mode))throw Error('نطاق الدرجة المشتقة الجديدة مقفل بدورة درجات محفوظة.');
    for(const field of [...s.policy.monthlyComponents,...(s.mode==='term'?[s.policy.finalExam]:[])])for(const fieldKey of [...new Set([field.key,field.legacyKey].filter(Boolean))])if(Object.hasOwn(draft,fieldKey))validComponent491(draft[fieldKey],field);
    for(const field of s.automatic){const value=A.score(expected,{...draft,mode:s.mode},null,field);draft[field.key]=value===null?(s.policy.strictWorkflow?null:0):value;}
    draft.attendanceSource='attendance';draft.total=total491(draft,s);checked491.push({draft,actual});
   }
  }
  };
  const withBeforeWorkflow491=()=>root.SchoolGradeWorkflowCore?.withReadScope381?root.SchoolGradeWorkflowCore.withReadScope381(b,readBefore491):readBefore491();
  if(Grade.withReadScope377)Grade.withReadScope377(b,withBeforeWorkflow491);else withBeforeWorkflow491();
  for(const {value:l}of finals.values())A.refresh(expected,{classId:l.classId,date:l.date});
  for(const {draft,s}of manualChanged491)draft.total=total491(draft,s);
  // Replay the one proven mixed workflow through its original core. No grade
  // metadata or approval flags are copied from the proposed after-image.
  const Workflow=root.SchoolGradeWorkflowCore,priorCycles491=new Set(rows(b.v12,'gradeSubmissions').map(c=>String(c.id))),priorAudits491=new Set(rows(b.v12,'operationLedger').map(e=>String(e.id))),imports491=rows(a.v12,'gradeSubmissions').filter(c=>!priorCycles491.has(String(c.id))&&c.approvalSource==='manager_import387'),gradeKey491=g=>Grade.naturalKey(g,g.mode||(g.month?'monthly':'term'));
  // Only natural identities are indexed. The original workflow API still
  // checks the current locks and evidence after each approval mutation.
  const checkedByKey491=new Map(),importCounts491=new Map();
  for(const item of checked491){const key=gradeKey491(item.draft),matches=checkedByKey491.get(key)||[];matches.push(item);checkedByKey491.set(key,matches);}
  for(const cycle of imports491){const key=gradeKey491(cycle);importCounts491.set(key,(importCounts491.get(key)||0)+1);}
  for(const cycle of imports491){
   const key=gradeKey491(cycle),matches=checkedByKey491.get(key)||[];if(!matches.length)continue;
   if(matches.length!==1||importCounts491.get(key)!==1)throw Error('اعتماد الاستيراد لا يطابق درجة مشتقة واحدة.');
   identity(cycle.id,'');const canonical=Workflow.approveImported387(expected,matches[0].draft,u,{id:cycle.id,at:cycle.importedAt387,batchId:cycle.approvedBatchId336});
   const auditId='GRADE-WORKFLOW326-'+cycle.id+'-1-import_approve387',expectedAudit=rows(expected.v12,'operationLedger').find(e=>same(e.id,auditId)),actualAudits=rows(a.v12,'operationLedger').filter(e=>!priorAudits491.has(String(e.id))&&e.kind==='gradeWorkflow326'&&same(e.recordId,cycle.id));
   if(!D.equal(canonical,cycle)||!expectedAudit||actualAudits.length!==1||!D.equal(expectedAudit,actualAudits[0]))throw Error('اعتماد الاستيراد المختلط بالتحضير يحتاج دورته وتدقيقه الأصليين المطابقين.');
  }
  for(const audit of rows(a.v12,'operationLedger'))if(!priorAudits491.has(String(audit.id))&&audit.kind==='gradeWorkflow326'&&audit.action==='import_approve387'&&!imports491.some(c=>same(c.id,audit.recordId)))throw Error('تدقيق اعتماد الاستيراد الجديد بلا دورة أصلية مطابقة.');
  for(const {draft,actual}of checked491)if(!equal(actual,draft))throw Error('درجات الحضور المشتقة تحتاج قيمها ومكوناتها اليدوية المتحققة دون تغيير هويتها أو حالة اعتمادها.');
 }
 return [...new Set(changed.map(c=>c.table))];
}

// Match the native504 first-run geography proof for local preflight as well.
// This recognizes only append-only, source-defined defaults in an empty school.
// Ordinary address proposals keep the original portal decision guard below.
function sourceGeography520({before,after,actor,changes=[]}){
 const approved=new Set(),empty=(d,k)=>!Object.hasOwn(d||{},k)||Array.isArray(d[k])&&d[k].length===0;
 const noRows=(d,k)=>empty(d,k)&&(!Object.hasOwn(d,'v12')||d.v12&&typeof d.v12==='object'&&!Array.isArray(d.v12)&&empty(d.v12,k));
 const business=['students','staff','teachers','classes','classSubjects','timetable','grades','monthlyAssessments','attendance','staffAttendance','gradeSubmissions','gradeReopenGrants','yearClosings','yearReopenings','yearSnapshots','yearTransitions','invoices','payments','expenses','financialVouchers','salaryTransactions','salaryPayments','salaryDeductions','bookPurchases','purchaseReturns','studentInvoiceReturns','openingBalances','journalEntries','journalLines','academicHistory','officialResultImports','historicalResultImports','gradeChangeLog','examResults','attendanceLocks','attendancePeriodLocks'];
 if(!actor||!A.admin(actor)||actor.active===false||actor.deletedAt||before.settings?.branchScoped===true||actor.branchId&&actor.isFullAdmin!==true||business.some(k=>!noRows(before,k)||!noRows(after,k)))return approved;
 if(changes.some(c=>!c||typeof c!=='object'||!Array.isArray(c.path)))return approved;
 const country=c=>D.equal(c,{id:1,name:'اليمن',code:'YE',dialCode:'967',active:true})||D.equal(c,{id:1,name:'اليمن',active:true});
 const governors=['أمانة العاصمة','صنعاء','عدن','تعز','الحديدة','إب','ذمار','حضرموت','لحج','أبين','شبوة','مأرب','الجوف','صعدة','عمران','المحويت','حجة','البيضاء','الضالع','ريمة','المهرة','أرخبيل سقطرى'];
 const districts=[['مدينة مأرب',12],['مأرب الوادي',12],['صرواح',12],['الجوبة',12],['حريب',12],['رحبة',12],['المظفر',4],['القاهرة',4],['صالة',4],['مقبنة',4],['جبل حبشي',4],['الشمايتين',4],['المواسط',4],['سنحان وبني بهلول',2],['بني حشيش',2],['الوحدة',1],['السبعين',1],['شعوب',1],['المنصورة',3],['الشيخ عثمان',3],['خور مكسر',3]];
 const valid=(r,table)=>{
  if(!r||typeof r!=='object'||Array.isArray(r)||!Number.isSafeInteger(r.id))return false;
  if(table==='countries')return country(r);
  if(table==='governorates')return r.id>=1&&r.id<=22?D.equal(r,{id:r.id,countryId:1,name:governors[r.id-1],active:true}):r.id>=23&&D.equal(r,{id:r.id,countryId:1,name:'سقطرى',code:'YE32',active:true});
  const item=districts[r.id-1];return !!item&&D.equal(r,{id:r.id,governorateId:item[1],name:item[0],active:true});
 };
 const validList=(list,table)=>Array.isArray(list)&&list.length<=(table==='countries'?1:table==='governorates'?23:21)&&list.every(r=>valid(r,table))&&new Set(list.map(r=>String(r.id))).size===list.length&&new Set(list.map(r=>r.name)).size===list.length;
 for(const table of ['countries','governorates','directorates']){
  const selected=changes.filter(c=>c.path[0]===table);if(!selected.length)continue;
  const old=before[table]===undefined?[]:before[table],next=after[table];
  if(!validList(old,table)||!validList(next,table)||next.length<=old.length||old.some((r,i)=>!D.equal(r,next[i]))||!empty(before.v12,table)||!empty(after.v12,table))continue;
  if(table==='countries'&&(old.length!==0||next.length!==1))continue;
  if(table!=='countries'&&(!validList(after.countries,'countries')||after.countries.length!==1))continue;
  if(table==='directorates'&&(!validList(after.governorates,'governorates')||next.some(r=>after.governorates.filter(p=>p.id===r.governorateId).length!==1)))continue;
  const added=new Map(next.slice(old.length).map(r=>[String(r.id),r])),declared=new Set();let initialized=false,ok=true;
  for(const c of selected){
   if(c.beforeExists!==false||c.afterExists!==true){ok=false;break;}
   const p=c.path;
   if(p.length===1&&!Object.hasOwn(before,table)&&!initialized&&c.ensureCollection===true&&Array.isArray(c.after)&&c.after.length===0){initialized=true;continue;}
   if(p.length!==2||!p[1]||typeof p[1]!=='object'||Array.isArray(p[1])||Object.keys(p[1]).length!==1||!['string','number'].includes(typeof p[1].id)||!added.has(String(p[1].id))||declared.has(String(p[1].id))||!D.equal(c.after,added.get(String(p[1].id)))){ok=false;break;}
   declared.add(String(p[1].id));
  }
  if(ok&&declared.size>0&&declared.size===added.size)approved.add(table);
 }
 return approved;
}

function validate(x){
 const provenGeography520=sourceGeography520(x);
 for(const table of root.SchoolGeography534.validate(x))provenGeography520.add(table);
 for(const table of root.SchoolStudentImportGeography528.validate(x))provenGeography520.add(table);
 const deletion451=feedbackDeletion451(x);
 const guarded=new Set(['homeworks','lessonPlans','schoolActivities','studentBehaviors','attendance','attendancePeriods','attendanceLocks','attendancePeriodLocks','homeworkSubmissions','homeworkAudit','leaves','earlyLeave','countries','governorates','directorates','uzlas','dataChangeRequests','leaveRequests','portalFeedback']),changes=(x.changes||[]).filter(c=>{const p=c.path||[],name=p[0]==='v12'?p[1]:p[0];return guarded.has(name)&&!provenGeography520.has(name)&&!(c.beforeExists===false&&Array.isArray(c.after)&&!c.after.length);});if(!changes.length){if(deletion451)throw Error('تدقيق حذف الشكاوى بلا سجلات مطابقة.');return;}
 const {before,after,actor}=x;if(!A.admin(actor))throw Error('قرار الطلبات متاح لمدير النظام فقط.');const expected=copy(before),touched=new Set(),op={id:x.operationId,userId:actor.id};
 // ACK317 sends definition records before their dependent request decision.
 // Only append the exact geography proposed by a stored, unresolved request;
 // a definition receipt alone does not approve the request or its address.
 for(const [field,table,idKey,parent]of R.geography)if(changes.some(c=>c.path[0]===table)){
  const prior=rows(before,table),next=rows(after,table);
  if(prior.some(r=>!equal(r,next.find(n=>same(n.id,r.id)))))throw Error('لا تعدل أو تحذف موقعاً تاريخياً أثناء اعتماد العنوان.');
  for(const row of next.filter(r=>!prior.some(p=>same(p.id,r.id)))){
   identity(row.id,'');if(row.active!==true||!row.name||String(row.name).trim()!==row.name||row.name.length>250||Object.keys(row).some(k=>!['id','name','active',parent].includes(k))||next.filter(n=>n.active!==false&&n.name===row.name&&(!parent||same(n[parent],row[parent]))).length!==1)throw Error('تعريف موقع زائد أو مكرر.');
   const proposal=rows(before.v12,'dataChangeRequests').some(r=>!resolved(r)&&R.field(r)==='fullAddress'&&r.addressValues?.[field]===row.name&&(!parent||R.geography.some(([parentField,parentTable,parentId])=>parentId===parent&&rows(after,parentTable).some(p=>active(p)&&same(p.id,row[parent])&&p.name===r.addressValues[parentField]))));
   if(!proposal)throw Error('الموقع الجديد لا يخص طلب عنوان محفوظاً.');list(expected,table).push(copy(row));
  }
  touched.add(table);
 }
 for(const key of ['dataChangeRequests','leaveRequests','portalFeedback']){
  const old=new Map(rows(before.v12,key).map(r=>[String(r.id),r])),next=rows(after.v12,key);if(next.length!==old.size)throw Error('لا تنشئ أو تحذف طلبات الحسابات ضمن قرار الإدارة.');
  for(const value of next){const prior=old.get(String(value.id));if(!prior)throw Error('الطلب غير موجود.');if(equal(prior,value))continue;const record=rows(expected.v12,key).find(r=>same(r.id,value.id));
   if(key==='portalFeedback'&&deletion451?.ids.has(String(value.id))){
    if(prior.deletedAt)throw Error('الشكوى محذوفة مسبقًا.');const at=deletion451.audit.at;Object.assign(record,{deletedAt:at,deletedBy:actor.id,updatedAt:at,updatedBy:actor.id});if(!equal(record,value))throw Error('حذف الشكوى لا يغير نصها أو صاحبها أو ردها.');deletion451.found.push(String(value.id));continue;
   }
   year(before,prior);
   if(key==='portalFeedback'){
    if(prior.deletedAt||value.deletedAt)throw Error('الشكوى المحذوفة ثابتة؛ الحذف يحتاج تدقيقه المطابق.');
    if(!['قيد المراجعة','تم الحل','مرفوض'].includes(value.status)||!same(value.updatedBy,actor.id))throw Error('قرار الشكوى غير صالح.');Object.assign(record,{response:text(value.response,2500,'رد الإدارة'),status:value.status,updatedAt:value.updatedAt,updatedBy:actor.id});if(!equal(record,value))throw Error('لا تعدل صاحب الشكوى أو نصها التاريخي.');
    decisionNotify(before,after,op,'رد الإدارة على الشكوى',record.response||record.status,[record.userId],{suffix:'-'+record.id,sourceType:key,sourceId:record.id,type:'portal_feedback'});continue;
   }
   if(resolved(prior)||!resolved(value)||!same(value.approvedBy,actor.id)||!Number.isFinite(Date.parse(value.decidedAt))||value.approvedByName!==(actor.fullName||actor.name||actor.username))throw Error('قرار الطلب غير صالح أو سبق حسمه.');
   if(approved(value)){
    if(key==='dataChangeRequests'){
     // Existing geographic records are immutable; newly referenced names must
     // be exactly those required by this approved address and its hierarchy.
     if(R.field(record)==='fullAddress'){
      const address=copy(R.target(expected,record).record);
      for(const [field,table,idKey,parent]of R.geography){
       const name=record.addressValues[field],match=r=>r.active!==false&&String(r.name||'').trim()===name&&(!parent||same(r[parent],address[parent]));
       if(!name){address[idKey]='';touched.add(table);continue;}
       let place=rows(expected,table).find(match);
       if(!place){const candidates=rows(after,table).filter(r=>!rows(before,table).some(p=>same(p.id,r.id))&&match(r));
        if(candidates.length!==1)throw Error('الموقع الجغرافي الجديد لا يطابق طلب العنوان.');
        place=candidates[0];identity(place.id,'');if(place.active!==true||Object.keys(place).some(k=>!['id','name','active',parent].includes(k)))throw Error('حقول الموقع الجغرافي غير صالحة.');list(expected,table).push(copy(place));
       }
       address[idKey]=place.id;touched.add(table);
      }
     }
     const RealDate=root.Date,stamp=value.appliedAt;try{if(!Number.isFinite(Date.parse(stamp)))throw Error('تاريخ تطبيق الطلب غير صالح.');root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};R.apply(expected,record,actor);}finally{root.Date=RealDate;}
     for(const key of ['students','guardians','users','staff'])touched.add(key);
    }else{leaveDecision(expected,record,actor,value.decidedAt);for(const key of ['attendance','leaves','earlyLeave'])touched.add(key);}
   }
   Object.assign(record,{status:value.status,approvedBy:actor.id,approvedByName:value.approvedByName,decidedAt:value.decidedAt});if(!equal(record,value))throw Error('حقول قرار الطلب لا تطابق تطبيقه الأصلي.');
   decisionNotify(before,after,op,approved(value)?'اعتُمد طلبك':'رُفض طلبك',record.reason||record.requestedValue||'',[record.userId],{suffix:'-'+record.id,sourceType:key,sourceId:record.id,type:'request',studentId:record.studentId||'',requestKind:record.kind,requestId:record.id});
  }
 }
 if(deletion451&&!equal(deletion451.found.sort(),deletion451.audit.after.ids))throw Error('حذف الشكاوى لا يطابق العدد والسجلات المحددة.');
 // Direct staff administration has its own guarded contract. A request-linked
 // leave still replays only from the original teacher request above.
 if(changes.some(c=>c.path[0]==='leaves')&&!changes.some(c=>c.path[0]==='v12'&&c.path[1]==='leaveRequests')){root.SchoolNativeAdministration451.validateLeaves(x);expected.leaves=copy(rows(after,'leaves'));touched.add('leaves');}
 for(const key of ['schoolActivities','studentBehaviors']){
  const old=new Map(rows(before,key).map(r=>[String(r.id),r]));for(const value of rows(after,key)){const prior=old.get(String(value.id));if(!prior||equal(prior,value))continue;if(prior.reviewStatus!=='pending'||same(prior.createdBy,actor.id)||!['approved','rejected'].includes(value.reviewStatus)||!same(value.reviewedBy,actor.id)||!Number.isFinite(Date.parse(value.reviewedAt)))throw Error('قرار تقييم الطالب غير صالح.');const record=rows(expected,key).find(r=>same(r.id,value.id));Object.assign(record,{reviewStatus:value.reviewStatus,reviewedBy:actor.id,reviewedAt:value.reviewedAt,reviewNote:text(value.reviewNote,1000,'ملاحظة التدقيق'),updatedAt:value.updatedAt});if(!equal(record,value))throw Error('لا تغير أصل التقييم عند التدقيق.');touched.add(key);decisionNotify(before,after,op,value.reviewStatus==='approved'?record.title:'أعيد التقييم للتصحيح',record.description,value.reviewStatus==='approved'?family(before,record.classId,record.studentId):[record.createdBy],{suffix:'-'+record.id,type:record.type,sourceType:key,sourceId:record.id,classId:record.classId,studentId:value.reviewStatus==='approved'?record.studentId:''});}
 }
 for(const key of managerAttendance491(x)){expected[key]=copy(rows(after,key));touched.add(key);}
 for(const key of guarded)if(!['dataChangeRequests','leaveRequests','portalFeedback'].includes(key)&&changes.some(c=>c.path[0]===key)&&(!touched.has(key)||!equal(rows(expected,key),rows(after,key))))throw Error('تغيير هذا السجل لا يطابق القرار المتحقق: '+key);
 for(const key of touched){if(['countries','governorates','directorates','uzlas'].includes(key)){if(!equal(rows(expected,key),rows(after,key)))throw Error('تغيير المواقع لا يطابق الطلب.');continue;}const prior=new Map(rows(before,key).map(r=>[String(r.id),r]));for(const row of rows(expected,key))if(!equal(prior.get(String(row.id)),row)){const actual=rows(after,key).find(r=>same(r.id,row.id));if(!equal(actual,row)){if(!equal(actual,prior.get(String(row.id))))throw Error('تعديل القيمة لا يطابق قرار الطلب: '+key);ownPut(after,key,copy(row));}}}
}
root.SchoolNativePortal362={apply,project,validate};
})(globalThis);
