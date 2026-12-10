'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'artifacts/SyncPeriods448-20261028/ServerRules');
const source=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8');
const group=/private readonly Prepared<Acornima.Ast.Script>\[\] _sources = new\[\] \{([\s\S]*?)\}\.Select/.exec(source);assert(group);
const names=[...group[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]),microtasks=[];
const context=vm.createContext({structuredClone,console,queueMicrotask:f=>microtasks.push(f),setTimeout:f=>microtasks.push(f)});
context.window=context;
for(const name of names){const options=[path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js'),path.join(root,'Resources/Raw',name+'.js')],file=options.find(fs.existsSync);assert(file,name);vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});}
const D=context.SchoolDelta250,A=context.SchoolAcademicCore,copy=x=>JSON.parse(JSON.stringify(x));
const old=JSON.parse(fs.readFileSync(path.join(root,'artifacts/SyncRepair461-20261027/OperationalScope461/fixtures.json'),'utf8'));
function periods(count=8,start='07:30',minutes=40,pause=20,after=4){
 const first=start.split(':').map(Number),clock=x=>String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0');let cursor=first[0]*60+first[1];
 return Array.from({length:count},(_,i)=>{const row={id:i+1,number:i+1,start:clock(cursor),end:clock(cursor+minutes),duration:minutes};cursor+=minutes;if(i+1===after)cursor+=pause;return row;});
}
function seed(){
 const b=copy(old.profile.before);Object.assign(b.settings,{lessonCount:8,weeklyPeriods:40,maxSubjectPerDay:2,schoolDayStart:'07:30',lessonDurationMinutes:40,periodDuration:40,classDuration:40,breakAfterPeriod:4,breakMinutes:20});
 b.v12.schoolCalendar={weekDays:A.days.slice(0,5),lessonsPerDay:8,dayStart:'07:30',lessonMinutes:40,breakAfter:4,breakMinutes:20};
 b.lessonPeriods=periods();b.classes=[{id:'C1',name:'Synthetic one',yearId:'Y1',active:true},{id:'C2',name:'Synthetic two',yearId:'Y1',active:true}];b.subjects=[{id:'SUB1',name:'Synthetic first',active:true},{id:'SUB2',name:'Synthetic second',active:true}];
 b.staff=[{id:'TEACHER1',name:'Synthetic teacher',type:'معلم',active:true}];b.staffYears=[{id:'MEMBER1',staffId:'TEACHER1',yearId:'Y1',active:true}];
 b.classCurricula=[{id:'CUR1',classId:'C1',subjectId:'SUB1',yearId:'Y1',weeklyPeriods:8,active:true},{id:'CUR2',classId:'C1',subjectId:'SUB2',yearId:'Y1',weeklyPeriods:4,active:true},{id:'OTHER-CUR',classId:'C2',subjectId:'SUB1',yearId:'Y1',weeklyPeriods:40,active:true}];
 b.classSubjects=[{id:'ASSIGN1',classId:'C1',subjectId:'SUB1',yearId:'Y1',staffId:'TEACHER1',teacherId:'TEACHER1',weeklyPeriods:8,active:true}];b.timetable=[];A.init(b);return b;
}
function packet(before,after,name){return {before,after,actor:copy(before.users[0]),changes:copy(D.diff(before,after)),compactValidation350:true,operationId:'OP-SYNTHETIC-PERIODS448-'+name};}
function calendarChange(b,count=6,regenerate=true){const a=copy(b);Object.assign(a.settings,{lessonCount:count,weeklyPeriods:count*5});a.v12.schoolCalendar.lessonsPerDay=count;if(regenerate)a.lessonPeriods=periods(count);return a;}
const b=seed(),cases={};
cases.calendar_stale=packet(copy(b),calendarChange(b,6,false),'stale');
cases.calendar_six=packet(copy(b),calendarChange(b,6,true),'six');
cases.calendar_eight=packet(copy(cases.calendar_six.after),calendarChange(cases.calendar_six.after,8,true),'eight');
const six=copy(cases.calendar_six.after),after=copy(six);A.setCurriculum(after,'C1',[{subjectId:'SUB1',weeklyPeriods:6},{subjectId:'SUB2',weeklyPeriods:4}]);cases.curriculum_six=packet(six,after,'curriculum6');
const eight=seed(),eightAfter=copy(eight);A.setCurriculum(eightAfter,'C1',[{subjectId:'SUB1',weeklyPeriods:10},{subjectId:'SUB2',weeklyPeriods:6}]);cases.curriculum_eight=packet(eight,eightAfter,'curriculum8');
const excess=copy(cases.curriculum_six);excess.after.classCurricula.find(x=>x.id==='CUR1').weeklyPeriods=31;excess.after.classSubjects[0].weeklyPeriods=31;excess.changes=copy(D.diff(excess.before,excess.after));cases.curriculum_excess=excess;
const missing=copy(cases.curriculum_six);missing.after.classCurricula[0].subjectId='MISSING';missing.changes=copy(D.diff(missing.before,missing.after));cases.curriculum_missing_subject=missing;
const closed=copy(cases.curriculum_six);for(const side of ['before','after'])closed[side].settings.closedYearIds=['Y1'];cases.curriculum_closed=closed;
const withLesson=seed();withLesson.timetable.push({id:'LESSON7',yearId:'Y1',classId:'C1',subjectId:'SUB1',staffId:'TEACHER1',day:A.days[0],period:7,start:'11:50',end:'12:30'});
cases.calendar_existing_seventh=packet(withLesson,calendarChange(withLesson,6,true),'seventh');
const historical=seed();historical.timetable.push({id:'OLD-LESSON8',yearId:'OLD',classId:'OLD-C1',subjectId:'OLD-SUB1',staffId:'OLD-T1',day:A.days[0],period:8,start:'12:30',end:'13:10'});cases.calendar_historical_eighth=packet(historical,calendarChange(historical,6,true),'old8');
const results=[];for(const[name,input]of Object.entries(cases)){try{const result=context.SchoolNativeApi337.validate(copy(input));results.push({name,accepted:true,changes:input.changes.length,result:copy(result)});}catch(e){results.push({name,accepted:false,error:String(e.message),code:e.code||null,changes:input.changes.length});}}
fs.writeFileSync(path.join(out,'fixtures-baseline.json'),JSON.stringify(cases));
fs.writeFileSync(path.join(out,'node-baseline.json'),JSON.stringify({at:new Date().toISOString(),sources:names.length,results},null,2));
console.log(JSON.stringify({fixture:path.join(out,'fixtures-baseline.json'),sources:names.length,results}));
