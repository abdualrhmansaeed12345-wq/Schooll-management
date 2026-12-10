'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),changed=[];
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function edit(name,fn){
 const file=path.join(root,name),before=fs.readFileSync(file,'utf8'),after=fn(before);
 assert.notEqual(before,after,name);fs.writeFileSync(file,after);
 changed.push({path:name,beforeSha256:sha(before),afterSha256:sha(after)});
}
function replaceOne(source,old,next){assert.equal(source.split(old).length-1,1,old.slice(0,150));return source.replace(old,next);}
const helper=fs.readFileSync(path.join(__dirname,'calendar-ui448.fragment.js'),'utf8');
edit('Resources/Raw/school-settings.js',source=>{
 const nl=source.includes('\r\n')?'\r\n':'\n';
 source=replaceOne(source,'async function save(tab=active){',helper.replace(/\r?\n/g,nl)+nl+'async function save(tab=active){');
 source=replaceOne(source,"if(key==='admission')loadLoginSecurity();","if(key==='calendar')bindCalendar448();"+nl+" if(key==='admission')loadLoginSecurity();");
 source=replaceOne(source,"c.dayStart||'07:30'","c.dayStart||s.schoolDayStart||'07:30'");
 source=replaceOne(source,"previousCalendar=db.v12?.schoolCalendar,","previousCalendar=db.v12?.schoolCalendar,previousLessonPeriods=db.lessonPeriods,");
 source=replaceOne(source,"let changes={},profile,assessmentPolicyInput,capacityBefore403=null,applyCapacity403=false;","let changes={},profile,assessmentPolicyInput,calendarDraft448,capacityBefore403=null,applyCapacity403=false;");
 source=replaceOne(source,"const currentYear=(db.years||[]).find(year=>String(year.id)===String(s.academicYearId));","const currentYear=(db.years||[]).find(year=>String(year.id)===String(s.academicYearId)),previousTermIds448=currentYear?.termIds;");
 const legacy="  if(num('breakAfter')>num('lessonsPerDay'))throw Error('موعد الاستراحة خارج عدد الحصص.');"+nl+
 "  const weekDays=Array.from(d.querySelectorAll('[data-cfg-day]:checked'),e=>e.dataset.cfgDay);if(!weekDays.length)throw Error('حدد يوماً دراسياً واحداً على الأقل.');if(num('weeklyPeriods')>num('lessonsPerDay')*weekDays.length||num('maxSubjectPerDay')>num('lessonsPerDay'))throw Error('عدد الحصص يتجاوز الأيام أو الحصص اليومية.');if(w.SchoolAcademicCore.slots({settings:s,v12:{schoolCalendar:{dayStart:val('dayStart'),lessonsPerDay:num('lessonsPerDay'),lessonMinutes:num('lessonMinutes'),breakAfter:num('breakAfter'),breakMinutes:num('breakMinutes')}}}).some(t=>Number(t.end.split(':')[0])>=24))throw Error('الحصص تتجاوز نهاية اليوم.');Object.assign(changes,{weeklyPeriods:num('weeklyPeriods'),maxSubjectPerDay:num('maxSubjectPerDay'),lessonCount:num('lessonsPerDay'),lessonDurationMinutes:num('lessonMinutes'),breakAfterPeriod:num('breakAfter'),breakMinutes:num('breakMinutes')});";
 const plan="  calendarDraft448=calendarPlan448(db,Object.fromEntries(['dayStart','lessonsPerDay','lessonMinutes','breakAfter','breakMinutes','weeklyPeriods','maxSubjectPerDay'].map(key=>[key,val(key)])),Array.from(d.querySelectorAll('[data-cfg-day]:checked'),e=>e.dataset.cfgDay));Object.assign(changes,calendarDraft448.changes);";
 source=replaceOne(source,legacy,plan);
 source=replaceOne(source,"if(active==='calendar')db.v12.schoolCalendar=Object.assign({},db.v12.schoolCalendar||{},{weekDays:Array.from(d.querySelectorAll('[data-cfg-day]:checked'),e=>e.dataset.cfgDay),dayStart:val('dayStart'),lessonsPerDay:s.lessonCount,lessonMinutes:s.lessonDurationMinutes,breakAfter:s.breakAfterPeriod,breakMinutes:s.breakMinutes});","if(active==='calendar'){db.v12.schoolCalendar=calendarDraft448.calendar;db.lessonPeriods=calendarDraft448.periods;}");
 source=replaceOne(source," if(active==='calendar')w.SchoolAcademicStructure292Core.saveTermPair", " try{"+nl+" if(active==='calendar')w.SchoolAcademicStructure292Core.saveTermPair");
 source=replaceOne(source," try{"+nl+"  if(applyCapacity403)","  if(applyCapacity403)");
 source=replaceOne(source,"  for(const old of previousYearPolicies)","  if(active==='calendar'){if(previousLessonPeriods===undefined)delete db.lessonPeriods;else db.lessonPeriods=previousLessonPeriods;if(currentYear){if(previousTermIds448===undefined)delete currentYear.termIds;else currentYear.termIds=previousTermIds448;}}"+nl+"  for(const old of previousYearPolicies)");
 return source;
});
edit('Resources/Raw/index.html',source=>{
 const duration="db.settings.lessonDurationMinutes=40;db.settings.periodDuration=40;db.settings.classDuration=40;";
 assert.equal(source.split(duration).length-1,3);
 const normalize="db.settings.lessonDurationMinutes=schoolV6LessonDuration448();db.settings.periodDuration=db.settings.lessonDurationMinutes;db.settings.classDuration=db.settings.lessonDurationMinutes;";
 source=source.split(duration).join(normalize);
 source=replaceOne(source,"db.settings.breakMinutes=schoolV6Number(db.settings.breakMinutes)||20;","db.settings.breakMinutes=db.settings.breakMinutes==null?20:schoolV6Number(db.settings.breakMinutes);");
 const oldStart=source.indexOf('function schoolV6BuildLessonPeriods(save=true){'),oldEnd=source.indexOf('\n',oldStart);assert(oldStart>0);
 const old=source.slice(oldStart,oldEnd).replace(/\r$/,'');
 const next="function schoolV6LessonDuration448(){const n=Number(db?.settings?.lessonDurationMinutes??db?.v12?.schoolCalendar?.lessonMinutes??40);return Number.isInteger(n)&&n>=5&&n<=180?n:40;}\n"+
 "function schoolV6BuildLessonPeriods(save=true){if(typeof db==='undefined'||!db||!db.settings)return[];const start=schoolV6TimeToMinutes(db.settings.schoolDayStart||'07:30'),count=Math.max(1,Math.min(12,schoolV6Number(db.settings.lessonCount)||8)),breakAfter=Math.max(0,schoolV6Number(db.settings.breakAfterPeriod)||4),breakMinutes=Math.max(0,db.settings.breakMinutes==null?20:schoolV6Number(db.settings.breakMinutes)),duration=schoolV6LessonDuration448();let cursor=start;const rows=[];for(let i=1;i<=count;i++){const from=cursor,to=cursor+duration;if(to>=1440)throw Error('الحصص تتجاوز نهاية اليوم؛ راجع إعدادات أوقات الحصص.');rows.push({id:i,number:i,start:schoolV6MinutesToTime(from),end:schoolV6MinutesToTime(to),duration});cursor=to;if(i===breakAfter)cursor+=breakMinutes;}db.lessonPeriods=rows;db.settings.lessonDurationMinutes=duration;db.settings.periodDuration=duration;db.settings.classDuration=duration;if(save)schoolV6Save('ضبط أوقات الحصص');return rows;}";
 source=replaceOne(source,old,next.replace(/\n/g,source.includes('\r\n')?'\r\n':'\n'));
 return source;
});
fs.writeFileSync(path.join(root,'artifacts/SyncPeriods448-20261028/ui-source-changes.json'),JSON.stringify({at:new Date().toISOString(),changed},null,2));
console.log(JSON.stringify({changed}));
