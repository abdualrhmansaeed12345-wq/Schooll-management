(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolAttendanceCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),id=v=>String(v??'');
const yearScope=()=>typeof module==='object'&&module.exports?require('./academic-year-scope326.js'):globalThis.SchoolAcademicYearScope326;
const gradeCore=()=>typeof module==='object'&&module.exports?require('./grade-policy-core.js'):globalThis.SchoolGradePolicyCore;
const gradeWorkflow=()=>typeof module==='object'&&module.exports?require('./grade-workflow-core.js'):globalThis.SchoolGradeWorkflowCore;
const role=u=>({classhead:'classHead','رئيسالفصل':'classHead','ريسالفصل':'classHead','رئيسفصل':'classHead','ريسفصل':'classHead','معلم':'teacher','مدرس':'teacher',floorsupervisor:'floorSupervisor','مشرفالدور':'floorSupervisor','مشرفدور':'floorSupervisor'})[id(u?.role).replace(/[\s_-]/g,'').toLowerCase()]||id(u?.role).replace(/[\s_-]/g,'').toLowerCase();
const admin=u=>!!u&&(u.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role(u)));
const year=d=>d.settings?.academicYearId||rows(d,'years').find(y=>y.active)?.id;
function policy(d){const p=d.settings?.attendancePolicy||{};return {basis:p.basis==='period'?'period':'daily',mode:['classHead','teacher','floorSupervisor','supervisor'].includes(p.mode)?p.mode:'classHead',autoScore:p.autoScore!==false,lateCredit:Number.isFinite(Number(p.lateCredit))?Math.max(0,Math.min(1,Number(p.lateCredit))):.5,excusedCredit:Number.isFinite(Number(p.excusedCredit))?Math.max(0,Math.min(1,Number(p.excusedCredit))):1,excusedExclude:p.excusedExclude===true,supervisors:yearScope()?.supervisors(d)||rows(p,'supervisors')};}
function headClass465(d,u){
 const student=rows(d,'students').find(s=>same(s.id,u?.studentId));
 if(u?.studentId!=null&&id(u.studentId)!==''){
  if(!student)return '';
  const memberships=rows(d,'enrollments').filter(e=>same(e.studentId,student.id)&&same(e.yearId,year(d))&&e.active!==false&&!e.deletedAt&&!e.cancelledAt&&!e.cancelled&&!/^(cancelled|canceled|deleted|withdrawn|ملغى|منسحب)$/i.test(id(e.status)));
  const ids=[...new Set(memberships.map(e=>id(e.classId)).filter(Boolean))];
  if(ids.length)return ids.length===1?ids[0]:'';
  return d.settings?.academicBoundariesVersion?'':u.classId||student.classId||'';
 }
 const staff=rows(d,'staff').find(s=>same(s.id,u?.staffId||u?.teacherId));
 return u?.classId||staff?.classHeadClassId||staff?.classId||'';
}
function classes(d,u){if(!active491(u))return[];const current=yearScope()?.classes(d)||rows(d,'classes').filter(c=>active491(c)&&(!c.yearId||same(c.yearId,year(d))));if(admin(u))return current.filter(c=>active491(c)&&branch491(d,u,c.id)).map(c=>c.id);const p=policy(d),r=role(u);if(!['teacher','classHead','floorSupervisor'].includes(r))return[];const permissions=u.v12Permissions||u.permissionsV1393T||{};if(permissions.attendance?.edit===false)return[];let ids=[];const sid=staff491(d,u);
 if(p.mode==='supervisor')ids=p.supervisors.filter(s=>active491(s)&&same(s.userId,u.id)).flatMap(s=>s.classIds||[]);
 else if(p.mode==='floorSupervisor'&&r==='floorSupervisor')ids=rows(d,'floorAssignments').filter(a=>active491(a)&&same(a.staffId,sid)&&(!a.yearId||same(a.yearId,year(d)))).flatMap(a=>a.classIds||[]);
 else if(p.mode==='teacher'&&r==='teacher')ids=rows(d,'classSubjects').filter(a=>(!a.yearId||same(a.yearId,year(d)))&&active491(a)&&same(a.staffId||a.teacherId,sid)).map(a=>a.classId);
 else if(p.mode==='classHead'&&r==='classHead')ids=[headClass465(d,u)].filter(Boolean);
 return [...new Set(ids.map(id))].filter(cid=>current.some(c=>same(c.id,cid)&&active491(c))&&branch491(d,u,cid));
}
function classId(d,s,y=year(d)){const memberships=rows(d,'enrollments').filter(e=>same(e.yearId,y)&&same(e.studentId,s.id)&&active491(e)),ids=[...new Set(memberships.map(e=>id(e.classId)).filter(Boolean))];return ids.length?ids.length===1?ids[0]:'':d.settings?.academicBoundariesVersion?'':s.classId;}
function students(d,u,cid){
 if(!classes(d,u).some(c=>same(c,cid)))return [];
 const currentYear=year(d), assignments=new Map();
 for(const enrollment of rows(d,'enrollments')){
  if(!same(enrollment.yearId,currentYear)||!active491(enrollment)||!id(enrollment.classId))continue;
  const pupil=id(enrollment.studentId),clazz=id(enrollment.classId);
  if(!assignments.has(pupil))assignments.set(pupil,clazz);
  else if(assignments.get(pupil)!==clazz)assignments.set(pupil,'');
 }
 return rows(d,'students').filter(s=>{
  if(!active491(s))return false;
  const pupil=id(s.id);
  const clazz=assignments.has(pupil)?assignments.get(pupil):(d.settings?.academicBoundariesVersion?'':s.classId);
  return same(clazz,cid)&&!['withdrawn','منسحب','transferred','منقول','stopped','متوقف','graduated','متخرج','historical','تاريخي'].includes(s.status);
 });
}
function active491(r){return !!r&&r.active!==false&&!r.deletedAt&&!r.cancelledAt&&r.cancelled!==true&&!/^(cancelled|canceled|deleted|withdrawn|ملغى|منسحب)$/i.test(id(r.status));}
function staff491(d,u){const explicit=u?.staffId||u?.teacherId||u?.employeeId;if(explicit)return explicit;const linked=rows(d,'staff').filter(s=>active491(s)&&(same(s.userId,u?.id)||same(s.accountUserId,u?.id)));return linked.length===1?linked[0].id:'';}
function branch491(d,u,cid){const c=rows(d,'classes').find(c=>same(c.id,cid));return !!c&&(u?.isFullAdmin===true||!u?.branchId||same(c.branchId,u.branchId));}
function periodSlots491(d,u,cid,date){
 if(!classes(d,u).some(c=>same(c,cid))||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return[];
 const y=year(d),dayIndex=new Date(date+'T12:00:00Z').getUTCDay(),day=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][dayIndex],sid=staff491(d,u),current=r=>!(r.yearId||r.academicYearId)||same(r.yearId||r.academicYearId,y);
 const assigned=(staffId,subjectId)=>rows(d,'classSubjects').some(a=>active491(a)&&current(a)&&same(a.classId,cid)&&same(a.subjectId,subjectId)&&same(a.staffId||a.teacherId,staffId));
 return rows(d,'timetable').filter(r=>active491(r)&&current(r)&&same(r.classId,cid)&&[day,String(dayIndex)].includes(String(r.day??r.weekday??''))&&Number.isInteger(Number(r.period||r.order))&&Number(r.period||r.order)>0&&Number(r.period||r.order)<=Number(d.settings?.lessonCount||8)&&r.subjectId&&rows(d,'subjects').some(s=>active491(s)&&same(s.id,r.subjectId))&&(admin(u)||same(r.staffId||r.teacherId,sid)&&assigned(sid,r.subjectId))).sort((a,b)=>Number(a.period||a.order)-Number(b.period||b.order));
}
function periodSlot491(d,u,p){
 const candidates=periodSlots491(d,u,p.classId,p.date).filter(r=>Number(r.period||r.order)===Number(p.period)),keys=new Set(candidates.map(r=>[r.subjectId,r.staffId||r.teacherId||''].map(id).join('|')));
 if(keys.size!==1||!p.subjectId||!same(candidates[0]?.subjectId,p.subjectId))throw Error('المادة أو الحصة خارج الجدول والتكليف الحالي، أو أن مرجع الحصة ملتبس.');
 return candidates[0];
}
function excuse491(d,sid,cid,date,y=year(d)){
 const found=rows(d,'attendance').filter(r=>active491(r)&&same(r.studentId,sid)&&same(r.classId,cid)&&same(r.yearId||y,y)&&r.date===date&&(r.excused===true||['غائب بعذر','بعذر'].includes(r.status))&&['غائب بعذر','بعذر','متأخر'].includes(r.status));
 return found.length===1?found[0]:null;
}
function periodConflict491(d,slot,date){
 const y=year(d),staffId=slot.staffId||slot.teacherId||'';
 return rows(d,'attendancePeriods').some(r=>same(r.yearId||y,y)&&same(r.classId,slot.classId)&&r.date===date&&Number(r.period)===Number(slot.period||slot.order)&&(!r.subjectId||!same(r.subjectId,slot.subjectId)||r.staffId!=null&&id(r.staffId)!==''&&!same(r.staffId,staffId)));
}
function periodExcuse491(d,slot,sid,date,newId,existing){
 const original=excuse491(d,sid,slot.classId,date);if(!original)return null;
 // Keep the approved reason, source, owner and timestamps byte-for-byte.
 // Only the new period record gets its own identity and lesson dimensions.
 const result={...original,id:newId,yearId:original.yearId??year(d),sourceAttendanceId491:original.id,subjectId:slot.subjectId,period:Number(slot.period||slot.order),staffId:slot.staffId||slot.teacherId||'',submitted:true};
 // Reusing a historical period id also preserves its exact year identity.
 if(existing){if(Object.hasOwn(existing,'yearId'))result.yearId=existing.yearId;else delete result.yearId;}
 return result;
}

function term(d,date,yid){const y=rows(d,'years').find(y=>same(y.id,yid))||{},s=same(yid,year(d))?d.settings||{}:{};for(const n of [1,2]){const start=y['term'+n+'Start']||s['term'+n+'Start'],end=y['term'+n+'End']||s['term'+n+'End'];if(start&&end&&date>=start&&date<=end)return n===1?'الفصل الأول':'الفصل الثاني';}if(y.start&&y.end&&date>=y.start&&date<=y.end){const middle=new Date((Date.parse(y.start)+Date.parse(y.end))/2).toISOString().slice(0,10);return date<=middle?'الفصل الأول':'الفصل الثاني';}return '';}
function index(d,scope={}){const within=x=>(!scope.yearId||same(x.yearId||year(d),scope.yearId))&&(!scope.classId||same(x.classId,scope.classId))&&(!scope.month||String(x.date||'').slice(0,7)===scope.month),p=policy(d),map=new Map(),seen=new Set(),periodBased=p.basis==='period',locks=new Set(rows(d,periodBased?'attendancePeriodLocks':'attendanceLocks').filter(x=>x.locked&&within(x)).map(x=>[x.yearId||year(d),x.classId,x.date,...(periodBased?[x.period]:[])].join('|')));const add=(key,credit)=>{const a=map.get(key)||{days:0,earned:0};a.days++;a.earned+=credit;map.set(key,a);};
 for(const a of rows(d,periodBased?'attendancePeriods':'attendance')){if(!within(a))continue;const y=a.yearId||year(d),unique=[y,a.studentId,a.classId,a.date,...(periodBased?[a.period]:[])].join('|');if(seen.has(unique)||!/^\d{4}-\d{2}-\d{2}$/.test(a.date||''))continue;if(!a.submitted&&!a.excused&&!a.locked&&!locks.has([y,a.classId,a.date,...(periodBased?[a.period]:[])].join('|')))continue;const excused=a.excused||['غائب بعذر','بعذر'].includes(a.status);if(!excused&&!['حاضر','غائب','متأخر'].includes(a.status))continue;seen.add(unique);if(excused&&p.excusedExclude)continue;const credit=excused?p.excusedCredit:a.status==='حاضر'?1:a.status==='متأخر'?p.lateCredit:0;const prefix=[y,a.classId,a.studentId].join('|');add(prefix+'|monthly|'+a.date.slice(0,7),credit);const t=a.term||term(d,a.date,y);if(t)add(prefix+'|term|'+t,credit);}
 // Finalized compact rosters store exceptions only. Use the recorded roster,
 // never today's enrollment, to reconstruct presence without adding rows.
 if(!periodBased)for(const lock of rows(d,'attendanceLocks')){
  if(!within(lock)||!lock.locked||lock.active===false||lock.deletedAt||!/^\d{4}-\d{2}-\d{2}$/.test(lock.date||''))continue;
  const y=lock.yearId||year(d),roster=Array.isArray(lock.rosterIds)?lock.rosterIds:Array.isArray(lock.studentIds)?lock.studentIds:[];
  for(const sid of roster){const unique=[y,sid,lock.classId,lock.date].join('|');if(seen.has(unique))continue;seen.add(unique);const prefix=[y,lock.classId,sid].join('|');add(prefix+'|monthly|'+lock.date.slice(0,7),1);const t=lock.term||term(d,lock.date,y);if(t)add(prefix+'|term|'+t,1);}
 }
 return map;
}
function score(d,g,map,field){
 const P=gradeCore(),p=P?.policy?.(d,g.yearId||year(d),g),component=field||p?.monthlyComponents.find(x=>x.key==='attendanceScore');
 if(component?P.componentSource326(d,g,component)!=='attendance':!policy(d).autoScore)return null;map=map||index(d,g);const mode=g.mode||(g.month?'monthly':'term'),a=map.get([g.yearId||year(d),g.classId,g.studentId,mode,mode==='monthly'?g.month:g.term].join('|')),assessment=gradeCore()?.policy?.(d,g.yearId||year(d),g),attendance=assessment?.strictWorkflow?assessment.monthlyComponents.find(x=>x.key==='attendanceScore')?.max:null,max=Number(field?.max??attendance??d.settings?.attendanceMax??5);return a?.days?Math.round(max*a.earned/a.days*100)/100:null;}
function refresh(d,scope={}){
 if(!d)return 0;
 const P=gradeCore(),W=gradeWorkflow(),plans=[],selectedYear=year(d);let map=null;
 // Resolve policy and lock indexes once while planning synchronously. Apply
 // values only after the read scopes close; no cache survives this refresh.
 const plan=()=>{
  for(const key of ['grades','monthlyAssessments'])for(const g of rows(d,key)){
   const mode=key==='grades'?'term':'monthly';
   if(scope.classId&&!same(scope.classId,g.classId)||scope.date&&(mode==='monthly'?g.month!==String(scope.date).slice(0,7):g.term!==term(d,scope.date,g.yearId||selectedYear)))continue;
   if(!same(g.yearId||selectedYear,selectedYear)||P.automaticFrozen(d,g,mode))continue;
   const assessment=P.policy(d,g.yearId||selectedYear,g);
   if(assessment.strictWorkflow&&mode==='term')continue;
   const fields=assessment.strictWorkflow?assessment.monthlyComponents.filter(f=>P.componentSource326(d,g,f)==='attendance'):
    policy(d).autoScore?[{key:'attendanceScore',max:Number(d.settings?.attendanceMax??5)}]:[];
   const values={};let touched=false;
   for(const field of fields){
    map=map||index(d,{yearId:selectedYear});
    let value=score(d,{...g,mode},map,field);
    if(value===null){if(g.attendanceSource!=='attendance')continue;value=assessment.strictWorkflow?null:0;}
    const prior=assessment.strictWorkflow?P.num(g[field.key]):Number(g[field.key]);
    if(prior!==value||g.attendanceSource!=='attendance'){values[field.key]=value;touched=true;}
   }
   if(touched){const draft={...g,...values,attendanceSource:'attendance'},total=assessment.strictWorkflow?P.monthlyTotal(draft,assessment):['homework','monitoring','attendanceScore','monthlyTest',...(mode==='term'?['termExam']:[])].reduce((n,k)=>n+(Number(draft[k])||0),0);plans.push({row:g,values,total});}
  }
 };
 const withWorkflow=()=>W?.withReadScope381?W.withReadScope381(d,plan):plan();
 if(P.withReadScope377)P.withReadScope377(d,withWorkflow);else withWorkflow();
 for(const item of plans)Object.assign(item.row,item.values,{attendanceSource:'attendance',total:item.total});
 return plans.length;
}
return {policy,classes,students,classId,term,index,score,refresh,admin,role,year,headClass465,periodSlots491,periodSlot491,periodConflict491,excuse491,periodExcuse491};
});
