/* Academic-year boundaries, curricula and collision-free timetable operations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolAcademicCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),uid=()=> 'A-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const year=d=>rows(d,'years').find(y=>same(y.id,d.settings?.academicYearId))||rows(d,'years').find(y=>y.active)||{};
function requireOpenYear(d){
 const selected=year(d),id=selected.id;
 const portal=typeof module==='object'&&module.exports?require('./portal-core.js'):globalThis.SchoolPortalCore;
 if(!id||portal?.yearClosed?.(d,id)||selected.closed||selected.locked||selected.archived||rows(d.settings,'closedYearIds').some(y=>same(y,id))||rows(d.v12,'yearClosings').some(r=>same(r.fromYearId,id)&&r.status==='posted'))throw Error('السنة الدراسية مقفلة أو غير متاحة للتعديل.');
}
const inYear=(r,y)=>same(r.yearId,y),days=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const operational=['enrollments','classSubjects','teacherAssignments','staffYears','classCurricula','timetable','grades','monthlyAssessments','attendance','attendanceLocks','staffAttendance','termStates','classFees','invoices','payments','expenses','homeworks','examSchedules','academicHistory','certificates'];
const observed=new WeakMap();
function init(d){
 d.settings=d.settings||{};d.v12=d.v12||{};if(d.settings.portalScoped||d.settings.isScopedDevice||d.v12.scopedBootstrap)return;
 operational.concat(['deletedYears']).forEach(k=>{if(!Array.isArray(d[k]))d[k]=[];});
 const y=year(d).id;if(!y)return;
 if(!d.settings.academicBoundariesVersion){
  for(const k of operational)for(const r of d[k])if(!r.yearId){const date=String(r.date||r.startDate||'').slice(0,10);r.yearId=(date&&rows(d,'years').find(x=>x.start<=date&&x.end>=date)?.id)||y;}
  for(const k of ['gradeSubmissions','unlockRequests','generatedSchedule','examSchedules','leaveRequests','dataChangeRequests'])for(const r of rows(d.v12,k))if(!r.yearId)r.yearId=y;
  for(const s of rows(d,'students'))if(year(d).requiresEnrollment!==true&&!d.enrollments.some(e=>same(e.studentId,s.id))&&!['historical','تاريخي','graduated','متخرج','transferred','منقول','notCopied'].includes(s.status))d.enrollments.push({id:uid(),studentId:s.id,classId:s.classId,yearId:y,status:s.status||'active'});
  for(const s of rows(d,'staff').filter(s=>s.active!==false))d.staffYears.push({id:uid(),staffId:s.id,yearId:y,active:true});
  for(const snap of rows(d,'yearSnapshots'))for(const s of rows(snap,'staff'))if(!d.staffYears.some(x=>same(x.yearId,snap.yearId)&&same(x.staffId,s.id)))d.staffYears.push({id:uid(),staffId:s.id,yearId:snap.yearId,active:s.active!==false});
  for(const a of d.classSubjects)if(!d.classCurricula.some(x=>same(x.classId,a.classId)&&same(x.subjectId,a.subjectId)&&same(x.yearId,a.yearId)))d.classCurricula.push({id:uid(),classId:a.classId,subjectId:a.subjectId,yearId:a.yearId,weeklyPeriods:Number(a.weeklyPeriods)||4});
  d.settings.academicBoundariesVersion=1;
 }
 prune(d);if(!observed.has(d))observed.set(d,{staff:new Set(rows(d,'staff').map(s=>String(s.id)))});return d;
}
function saved(d){init(d);const prior=observed.get(d);if(!prior)return;const y=year(d).id;for(const s of rows(d,'staff'))if(!prior.staff.has(String(s.id))){prior.staff.add(String(s.id));if(y&&!rows(d,'staffYears').some(r=>same(r.staffId,s.id)&&inYear(r,y)))d.staffYears.push({id:uid(),staffId:s.id,yearId:y,active:s.active!==false});}}
function students(d,y=year(d).id){const ids=new Set(rows(d,'enrollments').filter(e=>inYear(e,y)&&!['excluded','notCopied','غير منسوخ'].includes(e.status)).map(e=>String(e.studentId)));return rows(d,'students').filter(s=>ids.has(String(s.id)));}
function staff(d,y=year(d).id){const ids=new Set(rows(d,'staffYears').filter(e=>inYear(e,y)&&liveAcademic404(e)).map(e=>String(e.staffId)));return rows(d,'staff').filter(s=>liveAcademic404(s)&&ids.has(String(s.id)));}
// Read the annual cadre without migrating or modifying any historical row.
// Missing legacy selection retains the old roster; an initialized empty one
// deliberately selects nobody, matching payroll's annual selection policy.
function staffForYear532(d,y=year(d).id,teachersOnly=false,options={}){
 const inactive=new Set(['withdrawn','inactive','cancelled','notcopied','excluded','terminated','resigned','retired','suspended','draft','rejected','pending','منسحب','غير منسوخ','مستبعد','منتهي الخدمة','منتهية خدماته','مفصول','مستقيل','متقاعد','معلق','موقوف','غير معتمد']);
 const live=r=>liveAcademic404(r)&&r.cancelled!==true&&!r.terminatedAt&&!r.serviceEndedAt&&!r.suspendedAt&&r.approved!==false&&![r.status,r.employmentStatus,r.serviceStatus,r.approvalStatus].some(v=>inactive.has(String(v||'').trim().toLowerCase()));
 const selected=rows(d,'staffYears').filter(r=>same(r.yearId||r.academicYearId,y)),bounded=Array.isArray(d.staffYears)&&(!!d.settings?.academicBoundariesVersion||selected.length>0),members=new Map();
 for(const r of selected.filter(live)){const id=String(r.staffId||r.teacherId||r.employeeId||'');if(id&&!members.has(id))members.set(id,r);}
 const actor=options.actor,system=actor&&(actor.isFullAdmin===true||String(actor.username||'').toLowerCase()==='admin'),forced=actor?.branchId&&!system?String(actor.branchId):'',branch=forced||String(options.branchId||''),seen=new Set(),result=[];
 for(const s of rows(d,'staff')){
  const id=String(s.id??''),member=members.get(id);if(!id||seen.has(id)||!live(s)||bounded&&!member||teachersOnly&&!/معلم|مدرس|teacher|instructor/i.test(s.type||'معلم'))continue;
  const branchId=String(member?.branchId||s.branchId||'');
  const assigned=branch&&!branchId&&rows(d,'classSubjects').some(a=>live(a)&&same(a.yearId||a.academicYearId,y)&&same(a.staffId||a.teacherId,s.id)&&rows(d,'classes').some(c=>live(c)&&same(c.id,a.classId)&&same(c.branchId,branch)));
  if(branch&&branchId!==branch&&!assigned)continue;
  seen.add(id);result.push(s);
 }
 return result;
}
function classes(d,y=year(d).id){
 const available=rows(d,'classes').filter(c=>c.active!==false&&!c.deletedAt),scoped=available.filter(c=>same(c.yearId||c.academicYearId,y));
 const selected=scoped.length||rows(d,'years').some(row=>same(row.id,y)&&row.structureMode449==='manual')?scoped:available.filter(c=>!c.yearId&&!c.academicYearId);
 const seen=new Set();return selected.filter(c=>{if(c.id==null)return true;const id=String(c.id);if(seen.has(id))return false;seen.add(id);return true;});
}
function counts(d,y=year(d).id){return {students:students(d,y).length,staff:staff(d,y).length,grades:rows(d,'grades').filter(r=>inYear(r,y)).length,attendance:rows(d,'attendance').filter(r=>inYear(r,y)).length,classes:new Set(rows(d,'enrollments').filter(r=>inYear(r,y)).map(r=>String(r.classId))).size};}
function stage(c){const raw=String(c?.stage||c?.stageName||c?.level||''),order=Number(c?.gradeOrder||c?.order||c?.grade);if(/ثانوي|secondary|high/i.test(raw)||order>=10)return'secondary';if(/إعدادي|اعدادي|متوسط|preparatory|middle/i.test(raw)||order>=7)return'preparatory';return'primary';}
// Shared read scope for new exams, lessons, book choices and academic gaps.
// A saved curriculum (including an empty one) supersedes legacy assignments.
const liveAcademic404=r=>!!r&&r.active!==false&&r.deleted!==true&&!r.deletedAt&&!r.archived&&!r.cancelledAt&&!['archived','deleted','cancelled','stopped','مؤرشف','محذوف','موقوف'].includes(String(r.status||'').toLowerCase());
const scopeYear404=(r,y)=>[r.yearId,r.academicYearId].filter(v=>v!=null&&v!=='').every(v=>same(v,y));
function subjectScope404(d,cid,y=year(d).id,index=null){
 const clazz=index?index.classes.get(String(cid)):classes(d,y).find(c=>same(c.id,cid)&&liveAcademic404(c)&&scopeYear404(c,y));
 if(!clazz)return {classroom:null,entries:[],assignments:[]};
 const inScope=r=>r&&same(r.classId,cid)&&scopeYear404(r,y),all=index?(index.curricula.get(String(cid))||[]):rows(d,'classCurricula').filter(inScope),tagged=all.filter(r=>r.yearId!=null&&r.yearId!==''||r.academicYearId!=null&&r.academicYearId!==''),explicit=index?index.configured.has(String(y)+'|'+String(cid)):(d.settings?.curriculumConfiguredScopes||[]).includes(String(y)+'|'+String(cid));
 const curricula=tagged.length||explicit?tagged:all;
 const assignments=index?(index.assignments.get(String(cid))||[]):['classSubjects','teacherClassAssignments','teacherAssignments'].flatMap(key=>rows(d,key).filter(r=>inScope(r)&&liveAcademic404(r)));
 const source=explicit||tagged.length||curricula.length?curricula.filter(liveAcademic404):assignments,subjects=index?.subjects||new Map(rows(d,'subjects').filter(liveAcademic404).map(s=>[String(s.id),s])),seen=new Set(),entries=[];
 for(const item of source){const key=String(item.subjectId);if(!subjects.has(key)||seen.has(key))continue;seen.add(key);entries.push({classId:clazz.id,subjectId:subjects.get(key).id,subject:subjects.get(key),entry:item});}
 return {classroom:clazz,entries,assignments};
}
function subjectsForClass(d,cid,y=year(d).id){return subjectScope404(d,cid,y).entries.map(x=>x.subject);}
function assignmentTeacher404(d,row,index=null){
 const id=row.staffId||row.teacherId||row.employeeId;if(id==null||id==='')return null;
 const staffRow=index?index.staff.get(String(id)):rows(d,'staff').find(s=>same(s.id,id));if(staffRow)return liveAcademic404(staffRow)?staffRow:null;
 const legacy=index?index.legacy.get(String(id)):rows(d,'teachers').concat(rows(d,'employees')).find(s=>same(s.id,id));if(!liveAcademic404(legacy))return null;
 const linked=legacy.staffId&&(index?index.staff.get(String(legacy.staffId)):rows(d,'staff').find(s=>same(s.id,legacy.staffId)));return linked?(liveAcademic404(linked)?linked:null):legacy;
}
function assignmentsForClass(d,cid,y=year(d).id){
 const scope=subjectScope404(d,cid,y),ids=new Set(scope.entries.map(x=>String(x.subjectId))),seen=new Set(),out=[];
 for(const row of scope.assignments){if(!ids.has(String(row.subjectId)))continue;const teacher=assignmentTeacher404(d,row);if(!teacher)continue;
  const key=String(row.subjectId)+'|'+String(teacher.id);if(seen.has(key))continue;seen.add(key);out.push({...row,classId:scope.classroom.id,staffId:teacher.id});
 }
 return out;
}
function missingAssignments(d,classIds,y=year(d).id){
 const selected=classes(d,y),wanted=new Set((classIds||selected.map(c=>c.id)).map(String)),out=[];
 const firstById=list=>{const byId=new Map();for(const row of list){if(row?.id==null)continue;const id=String(row.id);if(!byId.has(id))byId.set(id,row);}return byId;};
 const groupByClass=(keys,activeOnly)=>{
  const groups=new Map();
  for(const key of keys)for(const row of rows(d,key)){
   if(row?.classId==null||!wanted.has(String(row.classId))||!scopeYear404(row,y)||(activeOnly&&!liveAcademic404(row)))continue;
   const id=String(row.classId);if(!groups.has(id))groups.set(id,[]);groups.get(id).push(row);
  }
  return groups;
 };
 const index={classes:firstById(selected.filter(c=>liveAcademic404(c)&&scopeYear404(c,y))),configured:new Set(d.settings?.curriculumConfiguredScopes||[]),
  curricula:groupByClass(['classCurricula'],false),assignments:groupByClass(['classSubjects','teacherClassAssignments','teacherAssignments'],true),
  subjects:new Map(rows(d,'subjects').filter(liveAcademic404).map(s=>[String(s.id),s])),staff:firstById(rows(d,'staff')),legacy:firstById([...rows(d,'teachers'),...rows(d,'employees')])};
 for(const clazz of selected){if(clazz.id==null||!wanted.has(String(clazz.id)))continue;const scope=subjectScope404(d,clazz.id,y,index),assigned=new Set(scope.assignments.filter(a=>assignmentTeacher404(d,a,index)).map(a=>String(a.subjectId)));
  for(const entry of scope.entries)if(!assigned.has(String(entry.subjectId)))out.push({classId:clazz.id,subjectId:entry.subjectId});
 }
 return out;
}
function curriculum(d,cid,y=year(d).id){return rows(d,'classCurricula').filter(a=>same(a.classId,cid)&&inYear(a,y)&&a.active!==false);}
function setCurriculum(d,cid,entries){init(d);const y=year(d).id;if(!classes(d,y).some(c=>same(c.id,cid)))throw Error('اختر فصلاً من السنة الدراسية الحالية.');const seen=new Set();
 for(const e of entries){if(seen.has(String(e.subjectId))||!rows(d,'subjects').some(s=>same(s.id,e.subjectId)))throw Error('المادة مكررة أو غير موجودة.');seen.add(String(e.subjectId));if(!Number.isInteger(Number(e.weeklyPeriods))||e.weeklyPeriods<1||e.weeklyPeriods>60)throw Error('عدد حصص المادة من 1 إلى 60.');}
 const total=entries.reduce((s,e)=>s+Number(e.weeklyPeriods),0);if(total>calendar(d).weeklyPeriods)throw Error('مجموع حصص المواد يتجاوز الحصص الأسبوعية للفصل.');
 const removed=curriculum(d,cid).filter(a=>!seen.has(String(a.subjectId)));if(removed.some(a=>rows(d,'timetable').some(t=>inYear(t,y)&&same(t.classId,cid)&&same(t.subjectId,a.subjectId))||rows(d,'classSubjects').some(t=>inYear(t,y)&&same(t.classId,cid)&&same(t.subjectId,a.subjectId)&&t.staffId)))throw Error('أزل تكليفات وحصص المادة قبل حذفها من مواد الفصل.');
 d.settings=d.settings||{};const configured=String(y)+'|'+String(cid);d.settings.curriculumConfiguredScopes=[...new Set([...(d.settings.curriculumConfiguredScopes||[]),configured])];const old=curriculum(d,cid);d.classCurricula=rows(d,'classCurricula').filter(a=>!same(a.classId,cid)||!inYear(a,y)).concat(entries.map(e=>{const prior=old.find(a=>same(a.subjectId,e.subjectId));return {...prior,id:prior?.id||uid(),classId:cid,yearId:y,subjectId:e.subjectId,weeklyPeriods:Number(e.weeklyPeriods),active:true};}));
 for(const a of rows(d,'classSubjects').filter(a=>same(a.classId,cid)&&inYear(a,y))){const e=entries.find(e=>same(e.subjectId,a.subjectId));if(e)a.weeklyPeriods=Number(e.weeklyPeriods);}
}
function assign(d,cid,sids,staffId){init(d);const y=year(d).id,list=curriculum(d,cid);if(!classes(d,y).some(c=>same(c.id,cid)))throw Error('اختر فصلاً من السنة الدراسية الحالية.');if(!rows(d,'staff').some(s=>same(s.id,staffId)&&s.active!==false))throw Error('اختر معلماً نشطاً.');if(!sids.length||sids.some(id=>!list.some(a=>same(a.subjectId,id))))throw Error('اختر من مواد الفصل المحدد.');
 const revised=d.timetable.map(t=>inYear(t,y)&&same(t.classId,cid)&&sids.some(sid=>same(sid,t.subjectId))?{...t,staffId,teacherId:staffId}:t);for(const t of revised)if(inYear(t,y)&&same(t.classId,cid)&&sids.some(sid=>same(sid,t.subjectId))&&clash(d,t,revised))throw Error('تكليف هذا المعلم يتعارض مع حصة موجودة في الجدول.');
 for(const sid of sids){const c=list.find(a=>same(a.subjectId,sid));let a=d.classSubjects.find(a=>inYear(a,y)&&same(a.classId,cid)&&same(a.subjectId,sid));if(!a){a={id:uid(),classId:cid,subjectId:sid,yearId:y};d.classSubjects.push(a);}Object.assign(a,{staffId,teacherId:staffId,active:true,weeklyPeriods:c.weeklyPeriods,mode:sids.length>1?'معلم صف':'مادة تخصصية'});}d.timetable=revised;
 if(!d.staffYears.some(a=>inYear(a,y)&&same(a.staffId,staffId)))d.staffYears.push({id:uid(),yearId:y,staffId,active:true});
}
function calendar(d){const c=d.v12?.schoolCalendar||{},s=d.settings||{},weekDays=Array.isArray(c.weekDays)&&c.weekDays.length?c.weekDays:days.slice(0,5),lessonsPerDay=Number(c.lessonsPerDay||s.lessonCount)||8;return {...c,weekDays,lessonsPerDay,dayStart:c.dayStart||s.schoolDayStart||s.dayStart||'07:30',lessonMinutes:Number(c.lessonMinutes||s.lessonDurationMinutes||s.periodDuration||s.classDuration)||40,breakAfter:Number(c.breakAfter||s.breakAfterPeriod)||3,breakMinutes:Number(c.breakMinutes??s.breakMinutes??0)||0,weeklyPeriods:Number(s.weeklyPeriods)||lessonsPerDay*weekDays.length,maxSubjectPerDay:Number(s.maxSubjectPerDay)||2};}
const mins=t=>{const a=String(t).split(':').map(Number);return a.length===2&&a[0]>=0&&a[0]<24&&a[1]>=0&&a[1]<60?a[0]*60+a[1]:NaN;},time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
function slots(d){const c=calendar(d),out=[];let m=mins(c.dayStart);for(let p=1;p<=c.lessonsPerDay;p++){out.push({period:p,start:time(m),end:time(m+c.lessonMinutes)});m+=c.lessonMinutes;if(p===c.breakAfter)m+=c.breakMinutes;}return out;}
function clash(d,row,existing=rows(d,'timetable')){const start=mins(row.start),end=mins(row.end);return existing.find(t=>!same(t.id,row.id)&&inYear(t,row.yearId)&&t.day===row.day&&(same(t.staffId||t.teacherId,row.staffId)||same(t.classId,row.classId))&&((Number.isFinite(mins(t.start||t.startTime))&&Number.isFinite(mins(t.end||t.endTime)))?start<mins(t.end||t.endTime)&&end>mins(t.start||t.startTime):Number(t.period)===Number(row.period)));}
function validateLesson(d,row,existing=rows(d,'timetable')){const c=calendar(d);if(!rows(d,'staff').some(s=>same(s.id,row.staffId)&&s.active!==false)||!classes(d,row.yearId).some(s=>same(s.id,row.classId)))throw Error('المعلم أو الفصل غير موجود أو لا يتبع السنة الحالية.');if(!inYear(row,year(d).id)||!c.weekDays.includes(row.day)||!Number.isInteger(Number(row.period))||row.period<1||row.period>c.lessonsPerDay||!Number.isFinite(mins(row.start))||!Number.isFinite(mins(row.end))||mins(row.end)<=mins(row.start))throw Error('اليوم أو وقت الحصة غير صالح.');if(!assignmentsForClass(d,row.classId,row.yearId).some(a=>same(a.subjectId,row.subjectId)&&same(a.staffId,row.staffId)))throw Error('المادة والمعلم غير مكلفين لهذا الفصل في السنة الحالية.');if(clash(d,row,existing))throw Error('تعارض: المعلم أو الفصل لديه حصة في هذا الوقت، ولو في مرحلة أخرى.');const others=existing.filter(t=>!same(t.id,row.id)&&inYear(t,row.yearId)&&same(t.classId,row.classId));if(others.length>=c.weeklyPeriods)throw Error('وصل الفصل إلى الحد الأسبوعي للحصص.');if(others.filter(t=>t.day===row.day&&same(t.subjectId,row.subjectId)).length>=c.maxSubjectPerDay)throw Error('وصلت المادة إلى الحد اليومي للحصص.');const quota=curriculum(d,row.classId).find(a=>same(a.subjectId,row.subjectId));if(quota&&others.filter(t=>same(t.subjectId,row.subjectId)).length>=quota.weeklyPeriods)throw Error('اكتمل نصاب هذه المادة الأسبوعي.');return row;}
function saveLesson(d,row){requireOpenYear(d);init(d);const candidate={...row,published:false,yearId:year(d).id,id:row.id||uid()},cls=rows(d,'classes').find(c=>same(c.id,row.classId));candidate.stage=stage(cls);validateLesson(d,candidate);const i=d.timetable.findIndex(t=>same(t.id,candidate.id));if(i<0)d.timetable.push(candidate);else d.timetable[i]=candidate;return candidate;}
function generate(d,group){requireOpenYear(d);init(d);const y=year(d).id,classList=classes(d,y).filter(c=>stage(c)===group),ids=new Set(classList.map(c=>String(c.id))),keep=d.timetable.filter(t=>!inYear(t,y)||!ids.has(String(t.classId))),out=keep.slice(),issues=[],c=calendar(d);
 const assignments=d.classSubjects.filter(a=>inYear(a,y)&&ids.has(String(a.classId))&&a.active!==false&&a.staffId),remaining=new Map(assignments.map(a=>[a.id,Number(curriculum(d,a.classId).find(x=>same(x.subjectId,a.subjectId))?.weeklyPeriods||a.weeklyPeriods)||1]));
 // Reserve existing valid lessons first, including manually placed lessons. Never silently discard a published slot.
 const candidatesBefore=d.timetable.filter(row=>inYear(row,y)&&ids.has(String(row.classId)));
 const reserved=new Set();
 for(const old of candidatesBefore.slice().sort((a,b)=>Number(!!b.published)-Number(!!a.published))){
  const assignment=assignments.find(a=>same(a.classId,old.classId)&&same(a.subjectId,old.subjectId)&&same(a.staffId,old.staffId||old.teacherId));
  try{
   if(!assignment||remaining.get(assignment.id)<=0||reserved.has(String(old.id)))throw Error('التكليف أو النصاب مختلف.');
   const normalized={...old,yearId:y,staffId:old.staffId||old.teacherId,start:old.start||old.startTime,end:old.end||old.endTime};
   validateLesson(d,normalized,out);out.push(old);reserved.add(String(old.id));remaining.set(assignment.id,remaining.get(assignment.id)-1);
  }catch(error){if(old.published)throw Error('راجع الحصة المنشورة قبل إعادة إنشاء الجدول: '+error.message);}
 }
 for(const day of c.weekDays)for(const slot of slots(d))for(const cls of classList){const candidates=assignments.filter(a=>same(a.classId,cls.id)&&remaining.get(a.id)>0).sort((a,b)=>remaining.get(b.id)-remaining.get(a.id));for(const a of candidates){const row={id:uid(),published:false,classId:cls.id,subjectId:a.subjectId,staffId:a.staffId,yearId:y,stage:group,day,...slot};try{validateLesson(d,row,out);out.push(row);remaining.set(a.id,remaining.get(a.id)-1);break;}catch(_){}}}
 for(const cls of classList)for(const a of curriculum(d,cls.id))if(!assignments.some(x=>same(x.classId,cls.id)&&same(x.subjectId,a.subjectId)))issues.push({classId:cls.id,subjectId:a.subjectId,remaining:a.weeklyPeriods,reason:'لم يحدد معلم'});
 for(const a of assignments)if(remaining.get(a.id)>0)issues.push({classId:a.classId,subjectId:a.subjectId,remaining:remaining.get(a.id),reason:'لا يوجد وقت متاح يحقق القيود'});
 return {timetable:out,added:out.length-keep.length,issues};
}
function generateAll(d){requireOpenYear(d);init(d);const original=d.timetable,groups=['primary','preparatory','secondary'];let current=original,added=0,issues=[];try{for(const group of groups){d.timetable=current;const result=generate(d,group);current=result.timetable;added+=result.added;issues=issues.concat(result.issues);}}finally{d.timetable=original;}return {timetable:current,added,issues};}
function teacherSchedule(d,staffId,day){const c=calendar(d),dayName=typeof day==='number'?days[day]:String(day||'');if(!staffId||!c.weekDays.includes(dayName))return [];const actual=rows(d,'timetable').filter(t=>same(t.staffId||t.teacherId,staffId)&&inYear(t,year(d).id)&&(String(t.day)===dayName||String(t.day)===String(days.indexOf(dayName))));const used=new Set();const planned=slots(d).map(slot=>{const lesson=actual.find(t=>Number(t.period)===slot.period);if(lesson)used.add(lesson);return {day:dayName,period:slot.period,start:lesson?.start||lesson?.startTime||slot.start,end:lesson?.end||lesson?.endTime||slot.end,classId:lesson?.classId||'',subjectId:lesson?.subjectId||'',empty:!lesson};});return planned.concat(actual.filter(t=>!used.has(t)).map(t=>({day:dayName,period:Number(t.period)||0,start:t.start||t.startTime||'',end:t.end||t.endTime||'',classId:t.classId||'',subjectId:t.subjectId||'',empty:false}))).sort((a,b)=>a.period-b.period);} 
function copyYear(d,from,to,copyTeachers=true){init(d);const targetClasses=classes(d,to),classMap=new Map(rows(d,'classes').filter(c=>same(c.yearId||c.academicYearId,from)).map(source=>[String(source.id),targetClasses.find(target=>same(target.copiedFromClassId,source.id))]).filter(x=>x[1]));if(copyTeachers)for(const k of ['staffYears','classSubjects','classCurricula'])for(const r of rows(d,k).filter(r=>inYear(r,from)&&(k!=='staffYears'||r.active!==false&&!r.deletedAt&&!r.cancelledAt))){const mapped=k==='staffYears'?null:classMap.get(String(r.classId)),classId=mapped?.id||(!r.classId||targetClasses.some(c=>same(c.id,r.classId))?r.classId:'');if(k!=='staffYears'&&!classId)continue;if(rows(d,k).some(x=>inYear(x,to)&&(k==='staffYears'?same(x.staffId,r.staffId):same(x.classId,classId)&&same(x.subjectId,r.subjectId))))continue;d[k].push({...r,id:uid(),yearId:to,academicYearId:to,...(k==='staffYears'?{}:{classId,branchId:mapped?.branchId||r.branchId||''}),sourceId:r.id});}const source=rows(d,'years').find(y=>same(y.id,from)),target=rows(d,'years').find(y=>same(y.id,to));if(source?.gradePolicy&&target&&!target.gradePolicy){target.gradePolicy=JSON.parse(JSON.stringify(source.gradePolicy));target.gradePolicySource='copied-definition-from-'+String(from);}}
function yearImpact(d,id){const counts={},fields=['yearId','academicYearId','sourceYearId','targetYearId','fromYearId','toYearId'],linked=row=>row&&typeof row==='object'&&fields.some(field=>same(row[field],id));for(const [key,value]of Object.entries(d))if(Array.isArray(value)&&!['years','deletedYears'].includes(key)){const n=value.filter(linked).length;if(n)counts[key]=n;}for(const [key,value]of Object.entries(d.v12||{}))if(Array.isArray(value)){const n=value.filter(linked).length;if(n)counts['v12.'+key]=n;}return counts;}
// 674: extra references and lifecycle restrictions apply only to new physical deletion.
function deletionImpact674(d,id){
 const counts=yearImpact(d,id),fields=['previousYearId','lastEnrollmentYearId','copiedFromYearId','financialYearId','linkedAcademicYearId'];
 const linked=row=>row&&typeof row==='object'&&fields.some(field=>same(row[field],id));
 for(const [key,list]of [...Object.entries(d||{}),...Object.entries(d.v12||{}).map(([k,v])=>['v12.'+k,v])]){
  if(!Array.isArray(list)||key==='deletedYears')continue;
  const n=list.filter(row=>!(key==='years'&&same(row?.id,id))&&linked(row)).length;
  if(n)counts[key]=Math.max(counts[key]||0,n);
 }
 const y=rows(d,'years').find(r=>same(r.id,id));
 if(same(d.settings?.academicYearId,id)||y?.active===true)counts.activeYear=1;
 if(y?.closed===true||y?.locked===true||y?.archived===true||/^(closed|archived|locked|مغلق|مقفلة)$/i.test(String(y?.status||''))||(d.settings?.closedYearIds||[]).some(v=>same(v,id)))counts.closedYear=1;
 return counts;
}
function prune(d){const ids=new Set(rows(d,'deletedYears').map(r=>String(r.id)));if(!ids.size)return;for(const id of ids){const impact=yearImpact(d,id),total=Object.values(impact).reduce((sum,count)=>sum+count,0);if(total){d.deletedYears=d.deletedYears.filter(r=>!same(r.id,id));continue;}d.years=rows(d,'years').filter(y=>!same(y.id,id));}}
function deleteYear(d,id,actor){init(d);if(same(id,year(d).id))throw Error('فعّل سنة أخرى قبل حذف هذه السنة.');if(rows(d,'years').length<2)throw Error('لا يمكن حذف السنة الوحيدة.');if(!rows(d,'years').some(y=>same(y.id,id)))throw Error('السنة غير موجودة.');const impact=deletionImpact674(d,id),total=Object.values(impact).reduce((sum,count)=>sum+count,0);if(total)throw Error('لا يمكن حذف سنة تحتوي '+total+' سجلاً مرتبطاً بها. احتفظ بالسنة للرجوع إلى درجاتها وفواتيرها وتفاصيلها السابقة.');const record=rows(d,'years').find(y=>same(y.id,id));d.deletedYears.push({id:record.id,deletedBy:actor?.id||'',deletedAt:new Date().toISOString()});prune(d);}
 return {rows,same,uid,year,inYear,requireOpenYear,init,saved,students,staff,staffForYear532,classes,counts,stage,subjectsForClass,assignmentsForClass,missingAssignments,curriculum,setCurriculum,assign,calendar,slots,clash,validateLesson,saveLesson,generate,generateAll,teacherSchedule,copyYear,yearImpact,deletionImpact674,deleteYear,prune,days};
});
