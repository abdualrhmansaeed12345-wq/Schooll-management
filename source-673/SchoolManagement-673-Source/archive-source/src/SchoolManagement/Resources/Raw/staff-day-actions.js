/* Pure preparation of a single day's attendance actions. Real data is committed by the UI. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolStaffDayActions=api;})(typeof window!=='undefined'?window:globalThis,function(){'use strict';
const list=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),copy=d=>globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(d):JSON.parse(JSON.stringify(d));
const role=u=>String(u?.role||'').replace(/[\s_-]/g,'').toLowerCase();
const permissionsCore=()=>typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;
const enabled=u=>{
 const permissions=permissionsCore();
 return permissions?.activeUser?permissions.activeUser(u):!!u&&u.active!==false&&!u.disabled&&!u.deletedAt&&u.roleTemplateActive!==false&&!['disabled','deleted'].includes(u.accountStatus)&&!(Date.parse(u.blockedUntil||'')>Date.now());
};
const manager=u=>enabled(u)&&(u.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role(u)));
const staffRole=u=>manager(u)||enabled(u)&&['viceprincipal','وكيل','وكيلالمدرسة','وكيلالمدرسه'].includes(role(u));
function scopedRole(d,u){const p=permissionsCore();return !!d&&!p?.isSystemAdmin?.(u)&&!!(p?.template?.(d,u?.role,true)||u?.roleTemplatePermissions);}
function canSave(u,d,action='edit'){
 if(!staffRole(u))return false;
 return !scopedRole(d,u)||permissionsCore()?.can(d,u,'attendance',action)===true;
}
function staffScope(d,u){
 if(!scopedRole(d,u))return ()=>true;
 const p=permissionsCore();if(!canSave(u,d)||!p?.createReadScopeChecker)return ()=>false;
 const check=p.createReadScopeChecker(d,u);return person=>!!person&&check({...person,staffId:person.id,yearId:d.settings?.academicYearId},{module:'attendance'});
}
const inYear=(d,r)=>!r.yearId||same(r.yearId,d.settings?.academicYearId);
const protectedRow=r=>!!r&&(r.excused===true||r.leaveDecision==='approved'||r.status==='إجازة معتمدة'&&!!r.leaveRequestId);
function checkDate(date){const parsed=new Date(date+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||Number.isNaN(parsed.valueOf())||parsed.toISOString().slice(0,10)!==date)throw Error('حدد تاريخ حافظة صحيحاً.');}
function day(d,date){return list(d,'staffAttendanceDays').find(r=>r.date===date&&inYear(d,r));}
function locked(d,date){return list(d,'staffAttendanceDays').some(r=>r.date===date&&inYear(d,r)&&(r.locked||r.finalized));}
function clearEffect(d,row,at,user){Object.assign(row,{deductionAmount:0,absenceDeduction:0,lateDeduction:0,lateMinutes:0,finalized:false,submitted:false,locked:false,postingState:'draft',updatedAt:at,updatedBy:user.id});
 const key='STAFF-ATT-'+row.date+'-'+row.staffId;for(const ded of list(d,'staffDeductions'))if(inYear(d,ded)&&(same(ded.attendanceId,row.id)||ded.sourceKey===key))Object.assign(ded,{active:false,status:'reversed',reversedAt:at,reversedBy:user.id,updatedAt:at});
}
function updateDay(d,u,date,at){let row=day(d,date);if(!row){row={id:'SAT-DAY-'+date+'-'+(d.settings?.academicYearId||'CURRENT'),date,yearId:d.settings?.academicYearId||'',createdAt:at};d.staffAttendanceDays.push(row);}Object.assign(row,{locked:false,finalized:false,postingState:'draft',savedAt:at,savedBy:u.id,updatedAt:at,updatedBy:u.id});return row;}
// Preparation and rollback own exactly the tables committed by apply; sibling school data is read-only.
function snapshot(d){return{staffAttendance:copy(list(d,'staffAttendance')),staffAttendanceDays:copy(list(d,'staffAttendanceDays')),staffDeductions:copy(list(d,'staffDeductions')),v12:{operationLedger:copy(list(d?.v12,'operationLedger'))}};}
function prepare(d,u,date,inputs,action,deps={}){
 checkDate(date);if(!canSave(u,d)||['post','unpost'].includes(action)&&!canSave(u,d,'approve'))throw Error('حافظة الدوام متاحة للإدارة المخولة فقط.');if(['reset','unpost'].includes(action)&&!manager(u))throw Error('التصفير وإلغاء الترحيل متاحان للمدير فقط.');
 const yearId=d.settings?.academicYearId,year=list(d,'years').find(r=>same(r.id,yearId));if(year?.closed||year?.locked||/closed|مغلق|مقفل/.test(year?.status||'')||list(d.settings,'closedYearIds').some(id=>same(id,yearId))||list(d.v12,'yearClosings').some(r=>same(r.fromYearId,yearId)&&r.status==='posted'))throw Error('لا تعدل حافظة سنة مقفلة.');if((year?.start||year?.startDate)&&date<(year.start||year.startDate)||(year?.end||year?.endDate)&&date>(year.end||year.endDate))throw Error('الحافظة خارج فترة السنة.');
 if(!['save','post','reset','unpost'].includes(action))throw Error('إجراء حافظة غير صالح.');const K=deps.attendance,S=deps.safety;if(!K||!S)throw Error('خدمات الحافظة غير مكتملة.');
 if(scopedRole(d,u)){
  const allowed=staffScope(d,u),people=new Map(list(d,'staff').map(s=>[String(s.id),s]));
  const ids=action==='save'?(inputs||[]).map(r=>r.staffId):[...K.roster532(d).map(r=>r.id),...list(d,'staffAttendance').filter(r=>r.date===date&&inYear(d,r)).map(r=>r.staffId)];
  if(ids.some(id=>!allowed(people.get(String(id)))))throw Error('تتضمن حافظة الدوام موظفًا خارج نطاق صلاحيتك.');
 }
 const state=snapshot(d),next={...d,...state,v12:{...d.v12,...state.v12}};K.init(next);const at=new Date().toISOString(),scope=list(next,'staffAttendance').filter(r=>r.date===date&&inYear(next,r));
 if(action==='unpost'){const result=S.unpostStaff(next,u,date,String(deps.reason||''));for(const row of list(next,'staffAttendanceDays').filter(r=>r.date===date&&inYear(next,r)))Object.assign(row,{updatedAt:at,updatedBy:u.id,postingState:'draft'});return{database:next,...result,action};}
 if(locked(next,date))throw Error('ألغِ ترحيل الحافظة أولاً قبل الحفظ أو التصفير.');
 if(action==='reset'){
  const snapshot=copy(scope);let count=0,preserved=0;for(const row of scope){if(protectedRow(row)){preserved++;continue;}clearEffect(next,row,at,u);Object.assign(row,{status:'',checkIn:'',checkOut:'',note:'',resetAt:at,resetBy:u.id});count++;}
  const marker=updateDay(next,u,date,at);Object.assign(marker,{resetAt:at,resetBy:u.id,staffCount:0});S.audit(next,u,'resetStaffAttendanceDay',{at,date,yearId:next.settings?.academicYearId,count,preserved,previousRows:snapshot});return{database:next,count,preserved,action};
 }
 if(!Array.isArray(inputs))throw Error('بيانات الحافظة غير صالحة.');if(deps.rosterPolicy532!==undefined&&deps.rosterPolicy532!==1)throw Error('إصدار سياسة كوادر الحافظة غير صالح.');const roster=deps.rosterPolicy532===1?K.roster532(next):list(next,'staff').filter(r=>r.active!==false&&!r.deletedAt),allowed=new Set(roster.map(r=>String(r.id))),seen=new Set();let saved=0;
 for(const input of inputs){const id=String(input.staffId||'');if(!allowed.has(id)||seen.has(id)){const person=list(next,'staff').find(r=>same(r.id,id)),label=person?.fullName||person?.name||id||'بلا رقم';throw Object.assign(Error('حافظة الدوام — '+label+' ['+id+']: '+(seen.has(id)?'رقم الموظف مكرر في الحافظة.':person?'الموظف غير نشط أو غير محدد في كوادر السنة الحالية.':'رقم الموظف غير موجود في بيانات المدرسة.')),{code:seen.has(id)?'STAFF_DAY_DUPLICATE532':'STAFF_DAY_UNAVAILABLE532',staffId:id});}seen.add(id);const status=String(input.status||''),checkIn=String(input.checkIn||''),checkOut=String(input.checkOut||'');
  if(!['','حاضر','غائب','متأخر','إجازة معتمدة','مهمة رسمية'].includes(status))throw Error('حالة دوام غير صالحة.');
  if([checkIn,checkOut].some(t=>t&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))throw Error('وقت حضور أو انصراف غير صالح.');if(checkIn&&checkOut&&checkOut<checkIn)throw Error('الانصراف يجب أن يكون بعد الحضور.');if(status==='متأخر'&&!checkIn)throw Error('وقت الحضور مطلوب عند تسجيل التأخر.');
  let row=K.record(next,id,date);if(protectedRow(row)){if(status!==row.status||checkIn!==String(row.checkIn||'')||checkOut!==String(row.checkOut||'')||String(input.note||'')!==String(row.note||''))throw Error('الإذن المعتمد محمي؛ لا يمكن تغييره من الحافظة.');continue;}
  if(status)row=K.upsert(next,u,{...input,staffId:id,date},at);else{if(!row){row={id:'SAT-'+date+'-'+id+'-'+(next.settings?.academicYearId||'CURRENT'),staffId:id,date,yearId:next.settings?.academicYearId||'',createdAt:at,createdBy:u.id};next.staffAttendance.push(row);}Object.assign(row,{status:'',checkIn:'',checkOut:'',note:String(input.note||'').trim()});}
  clearEffect(next,row,at,u);saved++;
 }
 const marker=updateDay(next,u,date,at);marker.staffCount=list(next,'staffAttendance').filter(r=>r.date===date&&inYear(next,r)&&r.status).length;
 if(action==='post'){if(!roster.length)throw Error('لا يوجد موظفون لترحيل الحافظة.');if(K.policy(next).requireCheckOut&&roster.some(s=>{const r=K.record(next,s.id,date);return /حاضر|متأخر/.test(r?.status||'')&&!r?.checkOut;}))throw Error('سجل وقت الانصراف قبل الترحيل.');K.finalizeDay(next,u,date,{at,rosterPolicy532:deps.rosterPolicy532});Object.assign(marker,{updatedAt:at,updatedBy:u.id,postingState:'posted'});}
 S.audit(next,u,action==='post'?'postStaffAttendanceDay':'saveStaffAttendanceDay',{at,date,yearId:next.settings?.academicYearId,count:saved,...(deps.rosterPolicy532===1?{rosterPolicy532:1}:{}),inputs406:inputs.map(x=>({staffId:String(x.staffId),status:String(x.status||''),checkIn:String(x.checkIn||''),checkOut:String(x.checkOut||''),note:String(x.note||'')}))});return{database:next,count:saved,preserved:0,action};
}
function apply(target,next){const prepared={};for(const key of ['staffAttendance','staffAttendanceDays','staffDeductions'])if(Array.isArray(next[key]))prepared[key]=copy(next[key]);const ledger=copy(list(next.v12,'operationLedger'));for(const key of Object.keys(prepared))target[key]=prepared[key];target.v12=target.v12||{};target.v12.operationLedger=ledger;}
return{manager,canSave,scopedRole,staffScope,protectedRow,day,locked,snapshot,prepare,apply};
});
