'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const H=require('./ui-periods-harness.cjs'),{root,copy,context448,seed448,packet448,validate448}=H;
const out=path.join(root,'artifacts/SyncPeriods448-20261028/ServerRules'),ctx=context448();
const cases=JSON.parse(fs.readFileSync(path.join(out,'fixtures-baseline.json'),'utf8'));
const expectations=Object.fromEntries(Object.keys(cases).map(name=>[name,['calendar_six','calendar_eight','curriculum_six','curriculum_eight','calendar_historical_eighth'].includes(name)]));
function periods(count,start,minutes,pause,breakAfter){
 const [h,m]=start.split(':').map(Number),clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');let cursor=h*60+m;
 return Array.from({length:count},(_,i)=>{const value={id:i+1,number:i+1,start:clock(cursor),end:clock(cursor+minutes),duration:minutes};cursor+=minutes;if(i+1===breakAfter)cursor+=pause;return value;});
}
function calendar(before,values={}){
 const after=copy(before),v={count:6,start:'07:30',minutes:40,pause:20,breakAfter:4,...values};
 Object.assign(after.settings,{lessonCount:v.count,weeklyPeriods:v.count*after.v12.schoolCalendar.weekDays.length,schoolDayStart:v.start,lessonDurationMinutes:v.minutes,periodDuration:v.minutes,classDuration:v.minutes,breakAfterPeriod:v.breakAfter,breakMinutes:v.pause});
 Object.assign(after.v12.schoolCalendar,{lessonsPerDay:v.count,dayStart:v.start,lessonMinutes:v.minutes,breakAfter:v.breakAfter,breakMinutes:v.pause});
 after.lessonPeriods=periods(Math.max(0,Math.floor(v.count)),v.start,v.minutes,v.pause,v.breakAfter);return after;
}
function add(name,before,after,expected){cases[name]=packet448(ctx,before,after,name);expectations[name]=expected;}
const base=copy(cases.calendar_six.before);
for(const [name,values,expected]of [
 ['calendar_custom45_zero',{start:'08:10',minutes:45,pause:0,breakAfter:3},true],
 ['calendar_duration_min5',{minutes:5},true],['calendar_duration_max180',{start:'05:00',minutes:180,pause:0},true],
 ['calendar_break120',{pause:120},true],['calendar_minutes_under',{minutes:4},false],
 ['calendar_minutes_over',{minutes:181},false],['calendar_break_negative',{pause:-1},false],
 ['calendar_break_over',{pause:121},false],['calendar_midnight_overflow',{start:'20:00',minutes:45},false],
 ['calendar_count_zero',{count:0},false],['calendar_count_over',{count:13},false],
 ['calendar_break_after_count',{breakAfter:7},false]
])add(name,base,calendar(base,values),expected);
const aliases=calendar(base,{minutes:45});aliases.settings.periodDuration=40;add('calendar_alias_mismatch',base,aliases,false);
const rows=calendar(base);rows.lessonPeriods[0].end='08:11';add('calendar_row_mismatch',base,rows,false);
const calOnly=copy(base);calOnly.v12.schoolCalendar.lessonMinutes=45;add('calendar_only_mismatch',base,calOnly,false);
const parent=copy(base);Object.assign(parent.users[0],{role:'parent',isFullAdmin:false});add('calendar_parent_denied',parent,calendar(parent),false);
const dates=seed448(ctx),dateAfter=calendar(dates);
ctx.SchoolAcademicStructure292Core.saveTermPair(dateAfter,dateAfter.users[0],{yearId:'Y1',firstStart:'2026-09-02',firstEnd:'2026-12-31',secondStart:'2027-01-01',secondEnd:'2027-06-30'});
add('calendar_term_dates',dates,dateAfter,true);
const freshTerms=seed448(ctx);freshTerms.terms=[];freshTerms.termStates=[];freshTerms.years.find(y=>y.id==='Y1').termIds=[];
const freshAfter=calendar(freshTerms);
ctx.SchoolAcademicStructure292Core.saveTermPair(freshAfter,freshAfter.users[0],{yearId:'Y1',firstStart:'2026-09-01',firstEnd:'2026-12-31',secondStart:'2027-01-01',secondEnd:'2027-06-30'});
add('calendar_term_creation',freshTerms,freshAfter,true);
const uiPath=path.join(root,'artifacts/SyncPeriods448-20261028/ui-fixtures-native448.json');
if(fs.existsSync(uiPath)){
 const ui=JSON.parse(fs.readFileSync(uiPath,'utf8'));
 for(const[name,value]of Object.entries(ui)){const packet=value.input||value.packet||value;if(packet.before&&packet.after&&Array.isArray(packet.changes)){cases['ui_'+name]=packet;expectations['ui_'+name]=value.expectedAccepted??value.expected??true;}}
}
const exclusionPaths={
 users:['users',{id:'OTHER'},'active'],roles:['roles',{id:'OTHER'},'permissions'],portal:['v12','portalRequests',{id:'OTHER'}],
 unknownSetting:['settings','unapprovedPeriodFlag448'],yearBody:['years',{id:'Y1'}],yearName:['years',{id:'Y1'},'name'],
 wholeSettings:['settings'],wholeCalendar:['v12','schoolCalendar'],wholePeriods:['lessonPeriods'],wholeV12:['v12']
};
const exclusions={};for(const[name,path448]of Object.entries(exclusionPaths)){const input=copy(cases.calendar_six);input.changes.push({path:path448,beforeExists:false,before:null,afterExists:true,after:'SYNTHETIC'});exclusions[name]=input;}
const marker=copy(cases.calendar_six);marker.changes.push({path:['settings','curriculumConfiguredScopes'],beforeExists:false,before:null,afterExists:true,after:['Y1|C1']});exclusions.markerWithoutAcademic=marker;
const termOnly=copy(cases.calendar_term_dates);termOnly.changes=termOnly.changes.filter(c=>c.path[0]==='terms'||c.path[0]==='termStates'||c.path[0]==='years');exclusions.termWithoutCalendar=termOnly;
const results=[];let failed=0;
for(const[name,input]of Object.entries(cases)){const result=validate448(ctx,input),pass=result.accepted===expectations[name];if(!pass)failed++;results.push({name,accepted:result.accepted,expectedAccepted:expectations[name],error:result.error||null,changes:input.changes.length,pass});}
for(const [name,value]of Object.entries({'fixtures-final.json':cases,'fixture-expectations-final.json':expectations,'scope-exclusions-final.json':exclusions,'node-final.json':{at:new Date().toISOString(),results,failed}}))fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2));
console.log(JSON.stringify({cases:results.length,failed,results}));process.exitCode=failed?1:0;
