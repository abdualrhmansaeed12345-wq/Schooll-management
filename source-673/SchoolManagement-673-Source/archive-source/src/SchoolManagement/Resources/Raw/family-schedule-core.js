/* Published family timetable and exam-schedule projection. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolFamilyScheduleCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],vrows=(d,k)=>Array.isArray(d?.v12?.[k])?d.v12[k]:[],active=x=>!!x&&x.active!==false&&!x.deletedAt&&x.cancelled!==true&&x.status!=='cancelled';
const text=value=>String(value??'').trim(),termName=value=>{const raw=text(value);if(/الثاني|second|term\s*2|^2$/i.test(raw))return'الفصل الثاني';if(/الأول|الاول|first|term\s*1|^1$/i.test(raw))return'الفصل الأول';return raw;};
function year(d){const id=d?.settings?.academicYearId;return rows(d,'years').find(x=>same(x.id,id))||rows(d,'years').find(x=>x.active===true)||{};}
function inYear(row,id){const selected=row?.yearId||row?.academicYearId;return !selected||!id||same(selected,id);}
function activeTerm(d,at=new Date().toISOString().slice(0,10)){
 const y=year(d),yearId=y.id||d?.settings?.academicYearId,settings=d?.settings||{},states=rows(d,'termStates').filter(x=>inYear(x,yearId)),isOpen=term=>{const state=states.find(x=>termName(x.term||x.name||x.termName||x.number)===term);return !state||!(state.closed===true||state.locked===true||/closed|مغلق|مقفل/.test(text(state.status||state.state)));},explicit=termName(settings.activeTerm||settings.currentTerm||settings.openTerm||'');
 if(explicit&&isOpen(explicit))return explicit;
 if(settings.term2Start&&at>=text(settings.term2Start)&&(!settings.term2End||at<=text(settings.term2End))&&isOpen('الفصل الثاني'))return'الفصل الثاني';
 if(settings.term1Start&&at>=text(settings.term1Start)&&(!settings.term1End||at<=text(settings.term1End))&&isOpen('الفصل الأول'))return'الفصل الأول';
 const terms=rows(d,'terms').filter(x=>active(x)&&inYear(x,yearId));
 const dated=terms.find(x=>(!x.start&&!x.startDate||text(x.start||x.startDate)<=at)&&(!x.end&&!x.endDate||text(x.end||x.endDate)>=at));
 if(dated){const value=termName(dated.name||dated.term||dated.number);if(value&&isOpen(value))return value;}
 const open=states.find(x=>x.open===true||x.activeTerm===true||x.current===true||/open|active|current|مفتوح|نشط|حالي/i.test(text(x.status||x.state)));
 if(open){const value=termName(open.term||open.name||open.termName||open.number);if(value)return value;}
 return isOpen('الفصل الأول')?'الفصل الأول':'الفصل الثاني';
}
function classId(d,student){const yearId=year(d).id||d?.settings?.academicYearId,enrollments=rows(d,'enrollments').filter(x=>active(x)&&same(x.studentId,student?.id)),enrollment=enrollments.find(x=>same(x.yearId||x.academicYearId,yearId))||enrollments.find(x=>!x.yearId&&!x.academicYearId);return enrollment?.classId||student?.classId||'';}
function dayName(value){const raw=text(value),normalized=raw.replace(/[إأآ]/g,'ا').replace(/ة/g,'ه').replace(/\s/g,'').toLowerCase(),names={الاحد:'الأحد',الاثنين:'الاثنين',الاثنان:'الاثنين',الثلاثاء:'الثلاثاء',الاربعاء:'الأربعاء',الخميس:'الخميس',الجمعه:'الجمعة',السبت:'السبت',sunday:'الأحد',monday:'الاثنين',tuesday:'الثلاثاء',wednesday:'الأربعاء',thursday:'الخميس',friday:'الجمعة',saturday:'السبت'};if(names[normalized])return names[normalized];const n=Number(raw);return Number.isInteger(n)&&n>=0&&n<7?DAYS[n]:raw;}
function calendar(d){const c=d?.v12?.schoolCalendar||{},s=d?.settings||{},weekDays=(Array.isArray(c.weekDays)&&c.weekDays.length?c.weekDays:DAYS.slice(0,5)).map(dayName),lessonsPerDay=Number(c.lessonsPerDay||s.lessonCount)||8,lessonMinutes=Number(c.lessonMinutes||s.lessonDurationMinutes||s.periodDuration||s.classDuration)||40,breakAfter=Number(c.breakAfter||s.breakAfterPeriod)||3,breakMinutes=Number(c.breakMinutes??s.breakMinutes??0)||0;return {weekDays,lessonsPerDay,dayStart:text(c.dayStart||s.schoolDayStart||s.dayStart||'07:30'),lessonMinutes,breakAfter,breakMinutes};}
const minutes=value=>{const parts=text(value).split(':').map(Number);return parts.length===2&&parts[0]>=0&&parts[0]<24&&parts[1]>=0&&parts[1]<60?parts[0]*60+parts[1]:NaN;},clock=value=>Number.isFinite(value)?String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0'):'';
function slots(d){const c=calendar(d),result=[];let start=minutes(c.dayStart);for(let period=1;period<=c.lessonsPerDay;period++){result.push({period,start:clock(start),end:clock(start+c.lessonMinutes)});start+=c.lessonMinutes;if(period===c.breakAfter)start+=c.breakMinutes;}return result;}
function named(source,id){return source.find(x=>same(x.id,id));}
function people(d){const seen=new Set();return [...rows(d,'staff'),...rows(d,'teachers'),...rows(d,'employees'),...vrows(d,'timetableTeachers')].filter(x=>{const key=text(x?.id);if(!key||seen.has(key))return false;seen.add(key);return true;});}
function matchesTerm(row,term){const value=termName(row?.term||row?.termName||row?.semester||'');return !value||value===term;}
function timetable(d,student,at){
 const y=year(d),yearId=y.id||d?.settings?.academicYearId,cid=classId(d,student),term=activeTerm(d,at),subjectRows=rows(d,'subjects'),staff=people(d),slotRows=slots(d),seen=new Set();
 const lessons=rows(d,'timetable').filter(x=>active(x)&&x.published===true&&inYear(x,yearId)&&same(x.classId,cid)&&matchesTerm(x,term)).filter(x=>{const key=text(x.id)||[x.classId,x.day||x.weekday,x.period,x.subjectId].join('|');if(seen.has(key))return false;seen.add(key);return true;}).map(x=>{const period=Number(x.period||x.order)||0,slot=slotRows.find(s=>s.period===period),teacher=named(staff,x.staffId||x.teacherId),subject=named(subjectRows,x.subjectId);return {id:x.id||'',day:dayName(x.day||x.weekday||x.dayName),period,start:text(x.start||x.startTime||slot?.start),end:text(x.end||x.endTime||slot?.end),subjectId:x.subjectId||'',subject:text(subject?.name||subject?.title||x.subject||x.subjectName||'—'),teacherId:x.staffId||x.teacherId||'',teacher:text(teacher?.fullName||teacher?.name||x.teacherName||x.staffName||'—')};}).sort((a,b)=>DAYS.indexOf(a.day)-DAYS.indexOf(b.day)||a.period-b.period||a.start.localeCompare(b.start));
 const configured=calendar(d).weekDays,extra=lessons.map(x=>x.day).filter(x=>x&&!configured.includes(x)),days=[...configured,...new Set(extra)].map(name=>({name,lessons:lessons.filter(x=>x.day===name)}));
 return {lessons,days,configuredPeriodsPerDay:calendar(d).lessonsPerDay};
}
function exams(d,student,at){
 const y=year(d),yearId=y.id||d?.settings?.academicYearId,cid=classId(d,student),term=activeTerm(d,at),subjectRows=rows(d,'subjects'),seen=new Set();
 return [...vrows(d,'examSchedules'),...rows(d,'examSchedules')].filter(x=>{const key=text(x?.id);if(!key||seen.has(key)||!active(x)||x.published!==true||!inYear(x,yearId)||x.classId&&!same(x.classId,cid)||!matchesTerm(x,term))return false;seen.add(key);return true;}).map(x=>({id:x.id,date:text(x.date),day:x.date?new Date(text(x.date)+'T12:00:00').toLocaleDateString('ar',{weekday:'long'}):dayName(x.day),start:text(x.start||x.startTime),end:text(x.end||x.endTime),subject:text(named(subjectRows,x.subjectId)?.name||x.subject||x.subjectName||x.title||'—'),room:text(x.room||x.hall||''),notes:text(x.notes||x.note||'')})).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
}
function model(d,student,at){const y=year(d),cid=classId(d,student),schedule=timetable(d,student,at),term=activeTerm(d,at),classRow=named(rows(d,'classes'),cid);return {yearId:y.id||d?.settings?.academicYearId||'',yearName:text(y.name||y.title||y.id),classId:cid,className:text(classRow?.name||classRow?.title||student?.className||''),term,dayStart:calendar(d).dayStart,days:schedule.days,lessons:schedule.lessons,periodCount:schedule.lessons.length,configuredPeriodsPerDay:schedule.configuredPeriodsPerDay,exams:exams(d,student,at)};}
return {DAYS,termName,activeTerm,classId,dayName,calendar,slots,timetable,exams,model};
});
