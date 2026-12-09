'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources','Raw'),beforeRoot=path.join(root,'artifacts','SyncRepair461-20261027','Before');
const C=require(path.join(raw,'portal-core.js')),N=require(path.join(raw,'notification-year312-core.js')),A=require(path.join(raw,'attendance-core.js')),P=require(path.join(raw,'grade-policy-core.js')),D=require(path.join(raw,'operation-delta250.js'));
const stamp='2026-10-27T17:27:00.000Z';
function database(){
 const teacher={id:'TU1',username:'synthetic-teacher',name:'Synthetic teacher',role:'teacher',staffId:'ST1',active:true};
 return {settings:{academicYearId:'Y1',financialYearId:'FY1',timeZone:'Asia/Aden',attendanceMax:5,attendancePolicy:{basis:'daily',autoScore:true,lateCredit:0.5,excusedCredit:1}},years:[{id:'Y1',name:'Synthetic current year',active:true,status:'active',start:'2026-09-01',end:'2027-08-31',term1Start:'2026-09-01',term1End:'2027-01-31',term2Start:'2027-02-01',term2End:'2027-08-31'},{id:'Y0',start:'2025-09-01',end:'2026-08-31'}],users:[{id:'ADMIN',username:'synthetic-admin',name:'Synthetic administrator',role:'admin',active:true,isFullAdmin:true},teacher,{...teacher,id:'TU2',username:'synthetic-teacher-2'},{...teacher,id:'TU3',username:'synthetic-other-teacher',staffId:'ST2'}],staff:[{id:'ST1',userId:'TU1',name:'Synthetic teacher'},{id:'ST2',userId:'TU3',name:'Synthetic other teacher'}],classes:[],classSubjects:[],subjects:[],students:[],enrollments:[],guardians:[],grades:[],monthlyAssessments:[],termStates:[],attendance:[],attendanceLocks:[],attendancePeriods:[],attendancePeriodLocks:[],announcements:[],v6AuditLog:[],v12:{leaveRequests:[],dataChangeRequests:[],notifications:[],readReceipts:[],operationLedger:[],auditChain:[],gradeSubmissions:[],gradeReopenGrants:[]}};
}
function request(overrides={}){return {id:'REQ-SYNTH461',kind:'leave',userId:'TU1',yearId:'Y1',targetType:'staff',staffId:'ST1',from:'2026-10-27',to:'2026-10-27',reason:'Synthetic leave fixture',leaveType:'إذن مرضي',status:'قيد المراجعة',...overrides};}
function operation(overrides={}){return {id:'P-SYNTH461-01',type:'request',userId:'TU1',createdAt:stamp,payload:request(),...overrides};}
function fixedTime(action,at=stamp){const RealDate=global.Date;class FixedDate extends RealDate{constructor(...args){super(...(args.length?args:[at]));}static now(){return RealDate.parse(at);}}try{global.Date=FixedDate;return action();}finally{global.Date=RealDate;}}
function nativeRules(){
 const ctx=vm.createContext({console,TextEncoder,TextDecoder});
 vm.runInContext('globalThis.window=globalThis;globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=f=>__nativeMicrotasks346.push(f);globalThis.structuredClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));',ctx);
 const source=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8'),list=source.match(/_sources = new\[\] \{([\s\S]*?)\}\.Select/);
 if(!list)throw Error('Production trusted-rule registry missing');
 for(const m of list[1].matchAll(/"([^"]+)"/g)){const name=m[1]+'.js',server=path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name),file=fs.existsSync(server)?server:path.join(raw,name);vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:name});}
 return (method,input)=>{ctx.__input461=JSON.stringify(input);return JSON.parse(vm.runInContext('JSON.stringify(SchoolNativeApi337.'+method+'(JSON.parse(__input461)))',ctx));};
}
function notificationDatabase(count=5){
 const d=database();d.v12.notifications=Array.from({length:count},(_,i)=>({id:'N461-'+i,yearId:'Y1',createdAt:'2026-10-26T10:00:00.000Z',title:'Synthetic notice '+i,body:'Synthetic test only',recipients:['ADMIN','TU1'],active:true}));
 return d;
}
function clearInput(count=5){return clearInputFrom(notificationDatabase(count));}
function clearInputFrom(before,core=N){
 const after=structuredClone(before);
 fixedTime(()=>core.clearAll(after,after.users[0]));
 const changes=D.diff(before,after);
 return {before,after:D.apply(before,changes),actor:structuredClone(before.users[0]),changes,operationId:'OP-SYNTH461-CLEAR',compactValidation350:true};
}
function attendanceDatabase(count=8,strict=false,period=false){
 const d=database();d.settings.attendancePolicy.basis=period?'period':'daily';
 if(strict)d.years[0].gradePolicy={assessmentPolicy:P.defaults()};
 d.classes=[{id:'C1',yearId:'Y1',active:true},{id:'C2',yearId:'Y1',active:true}];
 d.subjects=[{id:'SUB1',name:'Synthetic subject'}];
 for(let i=0;i<count;i++){
  const studentId='S'+i,classId=i%2?'C1':'C2',scope={studentId,classId,subjectId:'SUB1',yearId:'Y1',term:'الفصل الأول'};
  d.students.push({id:studentId,classId,yearId:'Y1',name:'Synthetic pupil '+i,active:true});
  d.monthlyAssessments.push({...scope,id:'M'+i,month:'2026-10',homework:3,monitoring:2,monthlyTest:4,practical:15,oral:10,assignments:10,attendanceScore:i%3===0?null:0});
  d.grades.push({...scope,id:'G'+i,homework:3,monitoring:2,monthlyTest:4,termExam:12,attendanceScore:0});
  for(let day=26;day<=27;day++){
   const row={...scope,id:'A'+i+'-'+day,date:'2026-10-'+day,status:day===26?'حاضر':i%3===0?'غائب':i%3===1?'متأخر':'غائب بعذر',submitted:true,period:'P1'};
   d[period?'attendancePeriods':'attendance'].push(row);
  }
 }
 return d;
}
module.exports={root,raw,beforeRoot,C,N,A,P,D,stamp,database,request,operation,fixedTime,nativeRules,notificationDatabase,clearInput,clearInputFrom,attendanceDatabase};
if(require.main===module){
 const out=path.join(root,'artifacts','SyncRepair461-20261027','TeacherNotifications','Fixtures');fs.mkdirSync(out,{recursive:true});
 for(const [name,count]of [['clear-small',6],['clear-load',8000]])fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({format:'synthetic-teacher-notifications461',input:clearInput(count)}));
 const future=notificationDatabase(6);future.v12.notifications.push({id:'FUTURE-NOTICE',yearId:'Y1',createdAt:'2026-12-01T00:00:00.000Z',title:'Synthetic future notice',body:'Retain this complete body',recipients:['ADMIN'],custom:{proof:'preserved'}});future.announcements=[{id:'ORDINARY-ANNOUNCEMENT',yearId:'Y1',createdAt:'2026-10-26T00:00:00.000Z'},{id:'FUTURE-ANNOUNCEMENT',yearId:'Y1',createdAt:'2026-12-01T00:00:00.000Z',body:'Retain future announcement'}];
 fs.writeFileSync(path.join(out,'clear-future.json'),JSON.stringify({format:'synthetic-teacher-notifications461',input:clearInputFrom(future)}));
 fs.writeFileSync(path.join(out,'clear-legacy.json'),JSON.stringify({format:'synthetic-teacher-notifications461',input:clearInputFrom(notificationDatabase(6),require(path.join(beforeRoot,'Resources/Raw/notification-year312-core.js')))}));
 const d=database();fs.writeFileSync(path.join(out,'teacher-request.json'),JSON.stringify({format:'synthetic-teacher-notifications461',input:{database:d,actor:d.users[1],operation:operation(),serverDate362:'2026-10-27'}}));
 console.log('Synthetic native fixtures: '+out);
}
