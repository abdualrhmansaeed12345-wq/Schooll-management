'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {database,days,copy}=require('./fixtures.cjs');
const {harness448,packet448}=require('../../SyncPeriods448/ui-periods-harness.cjs');
async function build(){
 const cases=[];
 for(const [count,start] of [[6,'07:30'],[8,'08:00']])for(const userId of ['P1','P2','U1']){
  const d=database({count,start});
  cases.push({name:'timetable-'+userId+'-'+count+'-'+start.replace(':',''),method:'project',input:{database:d,actor:copy(d.users.find(u=>u.id===userId))},assertions:[
   {path:'/database/timetable',count:count*5},
   {path:'/database/timetable/0/start',equals:start},
   {path:'/database/settings/schoolDayStart',equals:start},
   {path:'/database/v12/schoolCalendar/dayStart',equals:start},
   {path:'/database/v12/schoolCalendar/weekDays',equals:days},
   {path:'/database/v12/schoolCalendar/lessonsPerDay',equals:count},
   {path:'/database/v12/timetableTeachers',count:2},
   {path:'/database/v12/timetableTeachers/0',keys:['fullName','id','name']},
   {path:'/database/v12/timetableTeachers/0/fullName',equals:'اسم المعلم التجريبي 1'},
   {forbiddenText:'PRIVATE-PHONE-452'},{forbiddenText:'PRIVATE-HASH-452'},{forbiddenText:'PRIVATE-UNRELATED-452'}
  ]});
 }
 const d=database(),row=copy(d.timetable[0]);
 d.timetable.push({...row,id:'DRAFT452',published:false},{...row,id:'CANCELLED452',cancelled:true},{...row,id:'OTHER452',classId:'C2'},{...row,id:'OLD452',yearId:'Y0'},{...row,id:'OLD-ALIAS452',yearId:undefined,academicYearId:'Y0'});
 cases.push({name:'timetable-family-published-scope',method:'project',input:{database:d,actor:copy(d.users.find(u=>u.id==='P1'))},assertions:[{path:'/database/timetable',count:40},...['DRAFT452','CANCELLED452','OTHER452','OLD452','OLD-ALIAS452'].map(forbiddenText=>({forbiddenText}))]});
 for(const start of ['07:30','08:00']){
  const before=database({count:6});before.timetable=[];
  const h=harness448({database:before,weekDays:days,values:{dayStart:start,lessonsPerDay:6,weeklyPeriods:30,lessonMinutes:40,breakAfter:3,breakMinutes:20}}),result=await h.save();
  assert.equal(result.error,null);assert.equal(result.saveCount,1,result.notifications.join(' | '));
  cases.push({name:'calendar-start-'+start.replace(':',''),method:'validate',input:packet448(h.ctx,h.before,result.saved,'START452-'+start.replace(':','')),assertions:[{path:'/canonicalChanges350',type:'array'}]});
 }
 return {format:'synthetic-timetable452',syntheticOnly:true,cases};
}
module.exports={build};
if(require.main===module)build().then(fixtures=>{const file=path.resolve(process.argv[2]||path.join(__dirname,'../../../artifacts/Regression452/Timetable/timetable452-fixtures.json'));fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(fixtures,null,2));console.log(JSON.stringify({file,cases:fixtures.cases.length,syntheticOnly:true}));}).catch(error=>{console.error(error);process.exitCode=1;});
