'use strict';
// Public synthetic school data only. The fixtures exercise the same trusted
// projection registry and calendar form used by the shipped applications.
const path=require('node:path');
const root=path.resolve(__dirname,'../../..');
const F=require('../../Regression451/backend-fixtures.cjs');
const core=require('../../../Resources/Raw/family-schedule-core.js');
const academic=require('../../../Resources/Raw/academic-core.js');
const days=['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء'];
const copy=x=>JSON.parse(JSON.stringify(x));
function database({count=8,start='08:00'}={}){
 const d=F.base();
 Object.assign(d.settings,{schoolCode:'SCH-SYNTHETIC452',activeTerm:'الفصل الأول',lessonCount:count,schoolDayStart:start,lessonDurationMinutes:40,periodDuration:40,classDuration:40,breakAfterPeriod:3,breakMinutes:20,weeklyPeriods:count*days.length,maxSubjectPerDay:2});
 d.v12.schoolCalendar={weekDays:days.slice(),dayStart:start,lessonsPerDay:count,lessonMinutes:40,breakAfter:3,breakMinutes:20,weekStart:'السبت',weekend:['الخميس','الجمعة']};
 d.subjects=Array.from({length:4},(_,i)=>({id:'SUB'+(i+1),name:'مادة تجريبية '+(i+1),active:true}));
 d.classSubjects=d.subjects.map((s,i)=>({id:'CS'+i,yearId:'Y1',classId:'C1',subjectId:s.id,staffId:i%2?'ST2':'ST1',weeklyPeriods:10,active:true}));
 d.staff.forEach((s,i)=>Object.assign(s,{name:'معلم تجريبي '+(i+1),fullName:'اسم المعلم التجريبي '+(i+1),salary:987654,phone:'PRIVATE-PHONE-452',passwordHash:'PRIVATE-HASH-452'}));
 d.staff.push({id:'PRIVATE-STAFF',name:'PRIVATE-UNRELATED-452',salary:999999,active:true});
 const slots=academic.slots(d);
 d.timetable=days.flatMap((day,di)=>slots.map((slot,i)=>({id:'TT452-'+di+'-'+slot.period,yearId:'Y1',classId:'C1',day,period:slot.period,start:slot.start,end:slot.end,subjectId:d.subjects[i%4].id,staffId:i%2?'ST2':'ST1',published:true,publishedAt:F.stamp,publishedBy:'ADMIN',active:true})));
 d.lessonPeriods=slots.map(s=>({id:String(s.period),number:s.period,start:s.start,end:s.end,duration:40}));
 d.termStates=[];d.terms=[];
 return d;
}
function project(d,userId='P1'){
 return F.F.nativeRules()('project',{database:copy(d),actor:copy(d.users.find(u=>u.id===userId))}).database;
}
module.exports={root,F,core,academic,days,copy,database,project};
