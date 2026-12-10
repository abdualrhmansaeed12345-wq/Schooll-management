'use strict';
// Synthetic, reproducible inputs for the actual shared import and production
// NativeRules registry. No installed school, credential or network is read.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../..'),raw=path.join(root,'Resources/Raw');
const D=require(path.join(raw,'operation-delta250.js')),H=require(path.join(raw,'historical-import452-core.js'));
const clone=value=>structuredClone(value),stamp='2026-10-28T12:00:00.000Z';
function base(){return {
 settings:{schoolCode:'SYNTHETIC452',academicYearId:'Y2026',financialYearId:'F2026',passMark:50,closedYearIds:[]},
 users:[{id:'A1',username:'admin',role:'admin',isFullAdmin:true,active:true,branchId:'MAIN'},
  {id:'P1',username:'synthetic-parent452',role:'parent',active:true,guardianId:'G1',studentIds:['S1'],permissions:{untouched:{view:true}},passwordHash:'synthetic-hash-not-a-credential'},
  {id:'U1',username:'synthetic-student452',role:'student',active:true,studentId:'S1',guardianId:''}],
 years:[{id:'Y2026',name:'2026 / 2027',start:'2026-09-01',end:'2027-06-30',active:true,archived:false}],
 financialYears:[{id:'F2026',name:'2026',start:'2026-01-01',end:'2026-12-31',active:true}],
 classes:[{id:'C2026',name:'الصف السادس أ',yearId:'Y2026',gradeOrder:6,active:true}],
 subjects:[{id:'SUB1',name:'اللغة العربية',active:true}],
 classSubjects:[{id:'CS2026',yearId:'Y2026',classId:'C2026',subjectId:'SUB1',weeklyPeriods:8,active:true}],
 students:[{id:'S1',name:'محمد عبدالرحمن سعيد علي',fullName:'محمد عبدالرحمن سعيد علي',classId:'C2026',status:'active',active:true,guardianId:'',guardianName:'',guardianPhone:'',guardianRelation:'',userId:'U1',photo:'data:image/png;base64,SYNTHETIC-UNCHANGED-PHOTO',privateMedicalNote:'synthetic unchanged medical record'}],
 guardians:[{id:'G1',name:'عبدالرحمن سعيد علي',fullName:'عبدالرحمن سعيد علي',phone:'',relation:'أب',active:true,studentIds:['S1'],childrenIds:['S1'],childNames:['محمد عبدالرحمن سعيد علي'],userId:'P1',photo:'data:image/png;base64,SYNTHETIC-GUARDIAN-PHOTO'}],
 studentGuardians292:[{id:'SG1',studentId:'S1',guardianId:'G1',active:true,isPrimary:true,relation:'أب'}],
 enrollments:[{id:'E2026',studentId:'S1',classId:'C2026',yearId:'Y2026',status:'active'}],
 grades:[{id:'G2026',studentId:'S1',subjectId:'SUB1',classId:'C2026',yearId:'Y2026',term:'الفصل الأول',assessment:18,termExam:29,total:47,approved:true}],
 academicHistory:[],historicalResultImports:[],termStates:[],v6AuditLog:[],
 invoices:[{id:'UNCHANGED-INVOICE',studentId:'S1',yearId:'Y2026',number:'SYN-001',total:100,paid:0,status:'unpaid'}],payments:[],financialVouchers:[],expenses:[],salaryTransactions:[],
 v12:{tenant:{schoolId:'SYNTHETIC452'},operationLedger:[],gradeSubmissions:[],auditChain:[],operationCount:2,schoolLicenseUsage:{trialUsed:2,licenseUsed:0},journalEntries:[],journalLines:[]}
};}
function request(database,options={}){
 const subjects=options.subjects||['اللغة العربية'];
 const names=options.names||['محمد عبدالرحمن سعيد علي','أحمد عبدالرحمن سعيد علي'];
 return {version:1,commandId:options.commandId||'HIST452-SYNTHETIC-00000001',at:options.at||stamp,schoolId:database.settings.schoolCode,
  yearId:options.yearId??null,newYearLabel:options.yearId?'':options.newYearLabel||'2024 / 2025',term:options.term||'الفصل الأول',fileName:options.fileName||'synthetic-history452.xlsx',createMissing:true,confirmYearMismatch:false,
  sheets:[{name:options.sheetName||'الصف الرابع أ',className:options.className||'الصف الرابع أ',academicYear:options.academicYear||options.newYearLabel||'2024 / 2025',subjects:subjects.map(name=>({name})),students:names.map((name,index)=>({name,number:String(index+1),result:'ناجح',grades:subjects.map(subject=>({subject,assessment:options.assessment??20,final:options.final??30,total:options.total??50}))}))}]
 };
}
function input(before,after,options={}){
 const changes=options.changes||D.diff(before,after);return {before:clone(before),after:D.apply(before,changes),actor:clone(options.actor||before.users[0]),changes:clone(changes),operationId:'OP-SYNTHETIC452-HISTORICAL',compactValidation350:true,schoolId452:before.settings.schoolCode,schoolAdmin452:true,serverTime451:'2026-10-29T12:00:00.000Z'};
}
function execute(before,options={}){return H.prepare(before,before.users[0],request(before,options));}
function sample(options={}){const before=options.before||base(),prepared=execute(before,options);return {before,prepared,input:input(before,prepared.after)};}
function nativeRules(){
 const context=vm.createContext({console,TextEncoder,TextDecoder});vm.runInContext('globalThis.window=globalThis;globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=f=>__nativeMicrotasks346.push(f);globalThis.structuredClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));',context);
 const registry=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8').match(/_sources = new\[\] \{([\s\S]*?)\}\.Select/);if(!registry)throw Error('Missing production NativeRules registry');
 for(const [,name]of registry[1].matchAll(/"([^"]+)"/g)){const native=path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js'),file=fs.existsSync(native)?native:path.join(raw,name+'.js');vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:name+'.js'});}
 return value=>{context.__historical452=JSON.stringify(value);return JSON.parse(vm.runInContext('JSON.stringify(SchoolNativeApi337.validate(JSON.parse(__historical452)))',context));};
}
function negative(){
 const items=[],add=(name,edit)=>{const s=sample(),b=clone(s.before),a=clone(s.prepared.after);edit(b,a);items.push({name,input:input(b,a)});};
 add('mixed_invoice',(b,a)=>{a.invoices[0].total=101;});
 add('mixed_settings',(b,a)=>{a.settings.academicYearId=a.years.at(-1).id;});
 add('mixed_current_grade',(b,a)=>{a.grades[0].total=1;});
 add('mixed_current_enrollment',(b,a)=>{a.enrollments[0].classId=a.classes.at(-1).id;});
 add('mixed_user_permission',(b,a)=>{a.users[1].permissions.untouched.view=false;});
 add('new_user',(b,a)=>{a.users.push({id:'FORGED-USER',username:'forged',role:'admin',active:true});});
 add('foreign_student_reference',(b,a)=>{a.grades.find(g=>g.yearId!=='Y2026').studentId='OTHER-SCHOOL-STUDENT';});
 add('foreign_guardian_reference',(b,a)=>{a.students.at(-1).guardianId='OTHER-SCHOOL-GUARDIAN';});
 add('forged_grade_amount',(b,a)=>{a.grades.find(g=>g.yearId!=='Y2026').total=1;});
 add('forged_generated_id',(b,a)=>{a.grades.find(g=>g.yearId!=='Y2026').id=999999;});
 add('forged_created_timestamp',(b,a)=>{a.grades.find(g=>g.yearId!=='Y2026').createdAt='2020-01-01T00:00:00.000Z';});
 add('forged_request_clock',(b,a)=>{a.v12.operationLedger.at(-1).request.at='2030-01-01T00:00:00.000Z';});
 add('forged_request_school',(b,a)=>{a.v12.operationLedger.at(-1).request.schoolId='OTHER-SCHOOL';});
 add('forged_receipt_summary',(b,a)=>{a.v12.operationLedger.at(-1).summary.gradeCount++;});
 add('forged_receipt_affected',(b,a)=>{a.v12.operationLedger.at(-1).affected=[];});
 add('forged_receipt_references',(b,a)=>{a.v12.operationLedger.at(-1).references=[];});
 add('forged_request_unknown_field',(b,a)=>{a.v12.operationLedger.at(-1).request.permissions={all:true};});
 add('missing_command',(b,a)=>{a.v12.operationLedger=[];});
 add('delete_record',(b,a)=>{a.students=a.students.filter(s=>s.id!=='S1');});
 for(const role of ['teacher','parent','student','accountant']){const s=sample();for(const side of [s.input.before,s.input.after])Object.assign(side.users[0],{role,isFullAdmin:false,username:'scoped-'+role});s.input.actor={...s.input.actor,role:'admin',isFullAdmin:true};items.push({name:'forged_actor_'+role,input:s.input});}
 {const s=sample();s.input.schoolAdmin452=false;items.push({name:'host_not_admin',input:s.input});}
 {const s=sample();s.input.schoolId452='OTHER-SCHOOL';items.push({name:'host_school_mismatch',input:s.input});}
 {const s=sample();delete s.input.serverTime451;items.push({name:'missing_host_clock',input:s.input});}
 {const s=sample();for(const side of [s.input.before,s.input.after])side.settings.branchScoped=true;items.push({name:'branch_scoped_snapshot',input:s.input});}
 // Make the before authoritative lock visible while retaining the original
 // command and attempted effects, proving imported:true cannot bypass it.
 for(const [name,table,row]of [
  ['old_year_submission','gradeSubmissions',{id:'WF1',yearId:null,classId:false,subjectId:0,studentId:'',term:'الفصل الأول',mode:'term',status:'draft'}],
  ['wildcard_term_lock','termStates',{id:'LOCK1',yearId:false,classId:0,subjectId:'',studentId:null,term:'الفصل الأول',status:'draft',approvalStatus:'approved'}]
 ]){const s=sample();for(const side of [s.input.before,s.input.after]){const parent=table==='gradeSubmissions'?side.v12:side;parent[table].push(clone(row));}items.push({name,input:s.input});}
 // Normal archived edits still take the ordinary policy path, without an
 // import command. They must never inherit the historical replay allowance.
 {const first=sample(),before=D.apply(first.before,first.input.changes),after=clone(before);after.grades.find(g=>g.yearId!=='Y2026').total=1;items.push({name:'ordinary_archived_grade_edit',input:input(before,after)});}
 {const first=sample(),before=D.apply(first.before,first.input.changes),after=clone(before);after.academicHistory[0].avg=1;items.push({name:'ordinary_history_edit',input:input(before,after)});}
 {const first=sample(),before=D.apply(first.before,first.input.changes),after=clone(before);after.v12.operationLedger=[];items.push({name:'delete_historical_command',input:input(before,after)});}
 {const first=sample(),before=D.apply(first.before,first.input.changes),after=clone(before);after.v12.operationLedger=[];const value=input(before,after);value.changes=[{path:['v12','operationLedger'],beforeExists:true,before:clone(before.v12.operationLedger),afterExists:true,after:[]}];items.push({name:'replace_historical_command_collection',input:value});}
 for(const [name,mutate]of [
  ['official_approved_timestamp',d=>{d.grades.find(g=>g.yearId!=='Y2026').approvedAt='2025-06-30T12:00:00.000Z';}],
  ['official_published_timestamp',d=>{d.grades.find(g=>g.yearId!=='Y2026').publishedAt='2025-06-30T12:00:00.000Z';}],
  ['official_dual_grade_status',d=>{Object.assign(d.grades.find(g=>g.yearId!=='Y2026'),{status:'draft',approvalStatus:'approved'});}],
  ['official_dual_history_status',d=>{Object.assign(d.academicHistory[0],{status:'draft',approvalStatus:'approved'});}],
  ['foreign_import_owner',d=>{d.grades.find(g=>g.yearId!=='Y2026').importSource='other-authoritative-file.xlsx';}],
  ['ambiguous_existing_student',d=>{const old=d.students.find(s=>s.id==='S1');d.students.push({...clone(old),id:'DUPLICATE-NAME',name:'مُحَمّد عبدالرَّحمن سعيد علي',fullName:'مُحَمّد عبدالرَّحمن سعيد علي'});}],
  ['ambiguous_existing_class',d=>{const old=d.classes.find(c=>c.yearId!=='Y2026');d.classes.push({...clone(old),id:'DUPLICATE-CLASS',name:'الرابع أ'});}]
 ]){
  const first=sample(),before=D.apply(first.before,first.input.changes),after=execute(before,{yearId:first.prepared.receipt.yearId,commandId:'HIST452-SYNTHETIC-LOCKEDCASE',total:49,final:29}).after;
  mutate(before);mutate(after);items.push({name,input:input(before,after)});
 }
 return items;
}
function fixtures(){
 const basic=sample(),current=base();Object.assign(current.users[0],{isFullAdmin:false,branchId:'MAIN',username:'admin'});
 const first=execute(base()),second=execute(first.after,{yearId:first.receipt.yearId,commandId:'HIST452-SYNTHETIC-00000002',term:'الفصل الثاني',at:'2026-10-28T12:01:00.000Z'}),third=execute(second.after,{yearId:first.receipt.yearId,commandId:'HIST452-SYNTHETIC-00000003',at:'2026-10-28T12:02:00.000Z',total:49,final:29});
 const cases={create_old_year:basic.input,bootstrap_admin_branch:sample({before:current}).input,
  two_semesters_offline:input(base(),second.after),correction_offline:input(base(),third.after),
  repeated_import_new_command:input(D.apply(base(),input(base(),first.after).changes),execute(D.apply(base(),input(base(),first.after).changes),{yearId:first.receipt.yearId,commandId:'HIST452-SYNTHETIC-00000004',at:'2026-10-28T12:03:00.000Z'}).after)};
 const names=Array.from({length:100},(_,i)=>'طالب تاريخي تجريبي رقم '+String(i).padStart(4,'0')),
  subjects=Array.from({length:10},(_,i)=>'مادة تجريبية '+i),large=sample({names,subjects,commandId:'HIST452-SYNTHETIC-LARGE0001'}).input;
 cases.hundred_pupils_thousand_grades=large;
 const inactive=base();inactive.students[0].active=false;inactive.students[0].status="archived";cases.inactive_existing_pupil=sample({before:inactive}).input;
 const negativeCases=negative();
 {const reversed=clone(cases.two_semesters_offline);reversed.after.v12.operationLedger.reverse();const receipts=reversed.changes.filter(c=>c.path[0]==='v12'&&c.path[1]==='operationLedger');const others=reversed.changes.filter(c=>!receipts.includes(c));reversed.changes=[...others,...receipts.reverse()];negativeCases.push({name:'reordered_dependency_commands',input:reversed});}
 return {format:'synthetic-historical-backend452',syntheticOnly:true,productionTouched:false,expectedChecks:Object.keys(cases).length*3+negativeCases.length*2+7,cases,negative:negativeCases};
}
if(require.main===module){if(!process.argv[2])throw Error('Usage: fixtures.cjs <fixture.json>');const file=path.resolve(process.argv[2]);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(fixtures()));console.log(JSON.stringify({fixture:file,syntheticOnly:true}));}
module.exports={root,raw,D,H,clone,stamp,base,request,input,execute,sample,nativeRules,negative,fixtures};
