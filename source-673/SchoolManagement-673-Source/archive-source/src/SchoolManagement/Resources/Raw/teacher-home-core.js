/* Pure teacher-home selectors shared by the portal UI and automated tests. */
(function(root){
'use strict';
const text=value=>String(value==null?'':value),same=(a,b)=>a!=null&&b!=null&&text(a)===text(b);
const rows=(db,key)=>Array.isArray(db&&db[key])?db[key]:[];
const active=value=>!!value&&value.active!==false&&!value.deletedAt&&!value.cancelled&&!value.cancelledAt&&value.status!=='cancelled';
const yearId=db=>db&&db.settings&&db.settings.academicYearId||db&&db.academicYearId||rows(db,'years').find(x=>x&&x.active)?.id||'';
const inYear=(db,value)=>!value||!value.yearId||same(value.yearId,yearId(db));
const teacherId=(db,user)=>user&&(user.staffId||user.teacherId)||rows(db,'staff').find(x=>same(x.userId,user&&user.id))?.id||'';
const normDay=value=>text(value).trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/\s+/g,'');
const arabicDays=['الاحد','الاثنين','الثلاثاء','الاربعاء','الخميس','الجمعه','السبت'];
const englishDays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
function dayMatches(value,date){if(value==null||text(value)==='')return true;const day=new Date(text(date)+'T12:00:00').getDay(),candidate=normDay(value);return candidate===arabicDays[day]||candidate===englishDays[day]||candidate===text(day)||candidate===text(day+1);}
function assignments(db,user){const staff=teacherId(db,user),year=yearId(db);return rows(db,'classSubjects').filter(x=>active(x)&&same(x.staffId||x.teacherId,staff)&&(!x.yearId||same(x.yearId,year)));}
function todaySlots(db,user,date){
 const staff=teacherId(db,user),allowed=new Set(assignments(db,user).map(x=>text(x.classId)+'|'+text(x.subjectId))),plans=rows(db,'lessonPlans').filter(x=>active(x)&&inYear(db,x)&&same(x.staffId||x.teacherId,staff)&&text(x.date).slice(0,10)===date),used=new Set();
 const schedule=rows(db,'timetable').filter(x=>active(x)&&inYear(db,x)&&same(x.staffId||x.teacherId,staff)&&(!allowed.size||allowed.has(text(x.classId)+'|'+text(x.subjectId)))&&dayMatches(x.day||x.weekday,date)).sort((a,b)=>Number(a.period||a.order||0)-Number(b.period||b.order||0));
 const slots=schedule.map((row,index)=>{const exact=plans.find(p=>!used.has(p)&&same(p.classId,row.classId)&&same(p.subjectId,row.subjectId)&&same(p.period||'',row.period||row.order||'')),plan=exact||plans.find(p=>!used.has(p)&&same(p.classId,row.classId)&&same(p.subjectId,row.subjectId));if(plan)used.add(plan);return{classId:row.classId,subjectId:row.subjectId,period:text(row.period||row.order||index+1),time:row.time||[row.start,row.end].filter(Boolean).join(' - '),plan:plan||null};});
 plans.filter(plan=>!used.has(plan)).forEach(plan=>slots.push({classId:plan.classId,subjectId:plan.subjectId,period:text(plan.period||slots.length+1),time:plan.time||'',plan}));
 return slots;
}
function teacherNotifications(db,user,limit=5){
 const staff=teacherId(db,user),userKey=text(user&&user.id),seen=new Set(),sources=[...rows(db,'notifications'),...rows(db&&db.v12,'notifications'),...rows(db,'announcements')];
 return sources.filter(row=>{if(!active(row)||!inYear(db,row))return false;const key=text(row.id||[row.createdAt,row.date,row.title,row.message].join('|'));if(seen.has(key))return false;const recipients=Array.isArray(row.recipients)?row.recipients.map(text):[],targeted=recipients.includes(userKey)||recipients.includes(text(staff))||same(row.userId||row.targetUserId,userKey)||same(row.staffId||row.teacherId,staff)||same(row.createdBy||row.createdByUserId||row.submittedBy,userKey),general=!recipients.length&&!row.userId&&!row.targetUserId&&!row.staffId&&!row.teacherId&&(!row.targetRole||['all','teacher','معلم','الجميع','عام'].includes(text(row.targetRole).toLowerCase()));if(!targeted&&!general)return false;seen.add(key);return true;}).sort((a,b)=>text(b.createdAt||b.date).localeCompare(text(a.createdAt||a.date))).slice(0,Math.max(0,Number(limit)||0));
}
function model(db,user,date){return{date,teacherId:teacherId(db,user),slots:todaySlots(db,user,date),notifications:teacherNotifications(db,user,5)};}
const api={text,same,active,yearId,teacherId,dayMatches,assignments,todaySlots,teacherNotifications,model};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SchoolTeacherHomeCore=api;
})(typeof window!=='undefined'?window:globalThis);
