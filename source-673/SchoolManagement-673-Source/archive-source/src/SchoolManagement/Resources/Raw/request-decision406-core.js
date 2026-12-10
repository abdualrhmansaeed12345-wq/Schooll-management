(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolRequestDecision406=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),name=x=>x?.fullName||x?.name||x?.username||'';
function dates(from,to){const a=new Date(from+'T12:00:00Z'),b=new Date(to+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(from||'')||!/^\d{4}-\d{2}-\d{2}$/.test(to||'')||!Number.isFinite(+a)||!Number.isFinite(+b)||a.toISOString().slice(0,10)!==from||b.toISOString().slice(0,10)!==to||b<a||b-a>31*86400000)throw Error('فترة الطلب غير صالحة.');const out=[];for(let t=+a;t<=+b;t+=86400000)out.push(new Date(t).toISOString().slice(0,10));return out;}
function prepare(d,actor,kind,id,accept,deps){
 if(!deps.admin(actor)||actor.active===false||actor.deletedAt)throw Error('هذه العملية متاحة للإدارة فقط.');if(!['leave','data'].includes(kind))throw Error('نوع الطلب غير صالح.');
 const table=kind==='leave'?'leaveRequests':'dataChangeRequests',old=rows(d.v12,table).find(x=>same(x.id,id));if(!old||['معتمد','approved','موافق','مقبول','مرفوض','rejected'].includes(old.status))throw Error('الطلب غير موجود أو سبق حسمه.');
 const r={...old},next={...d,v12:{...d.v12,[table]:rows(d.v12,table).map(x=>x===old?r:x)}},changed=[];
 const own=(key,predicate=()=>false,transform=x=>({...x}))=>{next[key]=rows(d,key).map(x=>predicate(x)?transform(x):x);changed.push(key);};
 if(kind==='leave'){
  const yearId=r.yearId||d.settings?.academicYearId,year=rows(d,'years').find(x=>same(x.id,yearId));if(!same(yearId,d.settings?.academicYearId))throw Error('انتقل إلى سنة الطلب قبل اتخاذ القرار.');if(year?.closed||year?.locked||/closed|مغلق|مقفل/i.test(year?.status||'')||rows(d.settings,'closedYearIds').some(x=>same(x,yearId))||rows(d.v12,'yearClosings').some(x=>same(x.fromYearId,yearId)&&x.status==='posted'))throw Error('سنة الطلب مقفلة.');
  const from=r.date||r.from,to=r.date||r.to||from,days=dates(from,to),set=new Set(days),inYear=x=>!x.yearId||same(x.yearId,yearId);
  if(year?.start&&from<year.start||year?.end&&to>year.end)throw Error('فترة الطلب خارج السنة الدراسية.');
  if(r.staffId){
   if(!rows(d,'staff').some(s=>same(s.id,r.staffId)&&s.active!==false&&!s.deletedAt))throw Error('المعلم غير موجود أو موقوف.');if(!deps.staff||!deps.actions)throw Error('خدمة ربط الإذن بالدوام غير متاحة.');
   if(days.some(date=>deps.actions.locked(d,date))||rows(d,'staffAttendance').some(x=>same(x.staffId,r.staffId)&&inYear(x)&&set.has(x.date)&&(x.finalized||x.locked||x.officialHoliday||deps.actions.protectedRow(x)&&!same(x.leaveRequestId,r.id))))throw Error('الحافظة مرحّلة أو لها إذن معتمد أو إجازة رسمية؛ راجعها قبل قرار الإذن.');
   own('leaves');own('staffAttendance',x=>same(x.staffId,r.staffId)&&inYear(x)&&set.has(x.date));const affectedIds=new Set(next.staffAttendance.filter(x=>same(x.staffId,r.staffId)&&inYear(x)&&set.has(x.date)).map(x=>String(x.id))),keys=new Set(days.map(date=>'STAFF-ATT-'+date+'-'+r.staffId));own('staffDeductions',x=>inYear(x)&&(affectedIds.has(String(x.attendanceId))||keys.has(x.sourceKey)));
   if(accept&&!next.leaves.some(x=>same(x.leaveRequestId,r.id)))next.leaves.push({id:'TEACHER-LEAVE-'+r.id,leaveRequestId:r.id,staffId:r.staffId,yearId,from,to,reason:r.reason,type:r.leaveType||'إذن مرضي',status:'معتمد',approvedBy:actor.id});
   deps.staff.applyLeaveDecision(next,actor,r,accept);
  }else if(accept){
   const student=rows(d,'students').find(s=>same(s.id,r.studentId));if(!student)throw Error('الطالب غير موجود.');const classId=r.classId||deps.portal.classId(d,student),type=r.requestType||'absenceExcuse';
   if(type==='earlyLeave'){own('earlyLeave',x=>same(x.permissionRequestId,r.id));let permission=next.earlyLeave.find(x=>same(x.permissionRequestId,r.id));if(!permission){permission={id:'PERMISSION-'+r.id,permissionRequestId:r.id};next.earlyLeave.push(permission);}Object.assign(permission,{studentId:student.id,classId,yearId,date:from,time:r.fromTime||'',toTime:r.toTime||'',reason:r.reason,status:'موافق',approvedBy:actor.id,approvedByName:name(actor),approvedAt:new Date().toISOString()});}
   else{own('attendance',x=>same(x.studentId,student.id)&&same(x.classId,classId)&&inYear(x)&&set.has(x.date));for(const date of days){let row=next.attendance.find(x=>same(x.studentId,student.id)&&same(x.classId,classId)&&inYear(x)&&x.date===date);if(!row){row={id:'EXCUSE-'+r.id+'-'+date,studentId:student.id,classId,yearId,date};next.attendance.push(row);}Object.assign(row,{status:type==='lateArrival'?'متأخر':'غائب بعذر',excused:true,locked:true,leaveRequestId:r.id,note:type==='lateArrival'?'تأخر بعذر معتمد من الإدارة':'عذر معتمد من الإدارة',recordedByName:name(actor),updatedBy:actor.id});}}
  }
 }
 if(kind==='data'&&accept){
  const target=deps.data.target(d,r),children=new Set((r.addressStudentIds||[]).map(String));
  own('students',x=>same(x.id,target.id)&&target.type==='student'||target.type==='guardian'&&same(x.guardianId,target.id)||children.has(String(x.id)),x=>({...x,...(Array.isArray(x.portalDocuments313)?{portalDocuments313:x.portalDocuments313.slice()}: {})}));
  own('guardians',x=>target.type==='guardian'&&same(x.id,target.id));own('staff',x=>target.type==='staff'&&same(x.id,target.id));
  own('users',x=>target.type==='student'?same(x.studentId,target.id):target.type==='guardian'?same(x.guardianId,target.id):target.type==='staff'?same(x.staffId||x.teacherId,target.id):same(x.id,target.id));
  if(deps.data.field(r)==='fullAddress')for(const key of ['countries','governorates','directorates','uzlas'])own(key);
  deps.data.apply(next,r,actor);
 }
 Object.assign(r,{status:accept?'معتمد':'مرفوض',approvedBy:actor.id,approvedByName:name(actor),decidedAt:new Date().toISOString()});return{database:next,changed,table,request:r};
}
function apply(d,plan){for(const key of plan.changed)d[key]=plan.database[key];d.v12=d.v12||{};d.v12[plan.table]=plan.database.v12[plan.table];}
return{prepare,apply,dates};
});
