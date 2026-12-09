'use strict';
// Public synthetic fixtures produced by the active floor and salary UI cores.
// These inputs are shared by Node, compiled NativeRules and isolated HTTP tests.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const T=require('../TeacherNotifications461/fixtures.cjs'),M=require('../Sync445/financial-management-fixture.cjs'),H=require('../Regression451/backend-fixtures.cjs');
const D=T.D,clone=x=>structuredClone(x),stamp='2026-10-28T11:00:00.000Z';
function input(before,after,id='OP-SYNTHETIC452-BACKEND',actor=before.users[0]){const changes=D.diff(before,after);return {before:clone(before),after:D.apply(before,changes),actor:clone(actor),changes,operationId:id,compactValidation350:true};}
function floorBase(){const d=H.base();d.floorAssignments=[];d.staff.forEach(s=>{s.active=true;});return d;}
function floorUi(database,actor=database.users[0]){
 const fields={floorAssignmentFloor:{value:'الدور الأول'},floorAssignmentStaff:{value:'ST1'},floorAssignmentActive:{checked:true}},listeners={};let classIds=['C1'];
 const document={getElementById:id=>fields[id]||null,querySelectorAll:selector=>selector==='[data-floor-class]:checked'?classIds.map(id=>({dataset:{floorClass:id}})):[],addEventListener:(event,handler)=>{listeners[event]=handler;}};
 const window={db:database,currentUser:actor,SchoolWorkspaceCore:require(path.join(raw,'workspace-core.js')),SchoolAcademicYearScope326:require(path.join(raw,'academic-year-scope326.js')),saveDb:()=>true,SchoolSettings:{show:()=>{}},toast:()=>{}};
 const context=vm.createContext({window,document,Date:class extends Date{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return Date.parse(stamp);}}});
 vm.runInContext(fs.readFileSync(path.join(raw,'floor-supervisors-v51.js'),'utf8'),context,{filename:'floor-supervisors-v51.js'});window.SchoolFloorSupervisors.bindSettings();
 function click(selector,dataset){listeners.click({preventDefault(){},target:{closest:key=>key===selector?{dataset}:null}});}
 return {save:()=>window.SchoolFloorSupervisors.saveSettings(),edit:id=>click('[data-floor-edit]',{floorEdit:id}),toggle:id=>click('[data-floor-toggle]',{floorToggle:id}),set(values={}){if(values.floor!==undefined)fields.floorAssignmentFloor.value=values.floor;if(values.staffId!==undefined)fields.floorAssignmentStaff.value=values.staffId;if(values.active!==undefined)fields.floorAssignmentActive.checked=values.active;if(values.classIds!==undefined)classIds=values.classIds;}};
}
function floorFixture(action='create'){
 let before=floorBase();if(action!=='create'){floorUi(before).save();}
 const after=clone(before),ui=floorUi(after);
 if(action==='create')ui.save();
 else if(action==='edit'){ui.edit(after.floorAssignments[0].id);ui.set({floor:'الدور الثاني',staffId:'ST2',classIds:['C2']});ui.save();}
 else if(action==='disable')ui.toggle(after.floorAssignments[0].id);
 else throw Error('Unknown synthetic floor action');
 return input(before,after,'OP-SYNTHETIC452-FLOOR-'+action);
}
function salaryFixture(history=0,staffCount=2){
 const e=M.environment(),{data:d,actor}=M.sample(e);Object.assign(actor,{username:'synthetic-admin452'});d.settings.schoolCode='SYNTHETIC452';d.settings.offlineSalesBackorder=true;d.settings.allowNegativeFinancialBalance=false;d.invoices=[];d.financialAccounts[0].openingBalance=1000000;
 d.staff=Array.from({length:staffCount},(_,i)=>({id:'ST452-'+i,name:'Synthetic staff '+i,salary:100,active:true}));
 e.setClock('2026-10-01T10:00:00.000Z');const journal=e.A.postJournal(d,actor,{number:'SYNTHETIC452-LEDGER',date:'2026-10-01',yearId:'Y1',description:'Synthetic funding',lines:[{accountId:'1101-CASH',financialAccountId:'CASH',debit:1,credit:0},{accountId:'3101-CAPITAL',debit:0,credit:1}]});
 const initial=clone(journal),lines=clone(d.v12.journalLines.filter(l=>String(l.journalId)===String(journal.id)));d.v12.journalEntries=[];d.v12.journalLines=[];
 for(let i=0;i<history;i++){const id='JM452-'+i;d.v12.journalEntries.push({...clone(initial),id,sourceId:id,number:'SYN452-M-'+i});for(const [n,l]of lines.entries())d.v12.journalLines.push({...clone(l),id:id+'-'+n,journalId:id});}
 const before=clone(d),salary=require(path.join(raw,'salary-handover413-core.js'));let plan,result;
 T.fixedTime(()=>{plan=salary.plan(d,actor,{batchId:'PB413-'+('a'.repeat(32)),month:'2026-10',date:'2026-10-28',accountId:'CASH',staffIds:d.staff.map(s=>s.id),accountExchangeRate:1,reference:'Synthetic payroll452'});result=salary.execute(d,actor,plan,()=>true);},stamp);
 const value=input(before,d,'OP-SYNTHETIC452-PAYROLL'),batches=require(path.join(raw,'operation-batch305.js')).batches(value.changes,value.after,20),groups=[];let current=clone(before);
 for(const changes of batches){const after=D.apply(current,changes);groups.push({...input(current,after),changes:clone(changes)});current=after;}
 return {input:value,result,groups,plan,history,staffCount};
}
function nativeRules({accountingSource}={}){
 const context=vm.createContext({console,TextEncoder,TextDecoder});vm.runInContext('globalThis.window=globalThis;globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=f=>__nativeMicrotasks346.push(f);globalThis.structuredClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));',context);
 const registry=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8').match(/_sources = new\[\] \{([\s\S]*?)\}\.Select/);if(!registry)throw Error('Production rule registry missing');
 for(const [,name]of registry[1].matchAll(/"([^"]+)"/g)){const local=path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js'),file=fs.existsSync(local)?local:path.join(raw,name+'.js');vm.runInContext(name==='accounting-v56-core'&&accountingSource!==undefined?accountingSource:fs.readFileSync(file,'utf8'),context,{filename:name+'.js'});}
 return value=>{context.__synthetic452=JSON.stringify(value);return JSON.parse(vm.runInContext('JSON.stringify(SchoolNativeApi337.validate(JSON.parse(__synthetic452)))',context));};
}
function negativeCases({salaryStaffCount=2}={}){
 const values=[];
 const floor=(name,mutate,pattern)=>{const source=floorFixture(),before=clone(source.before),after=clone(source.after);mutate(before,after);values.push({name,input:input(before,after,'OP-SYNTHETIC452-NEG-'+name),pattern});};
 floor('floor_missing_staff',(b,a)=>{a.floorAssignments[0].staffId='OTHER-SCHOOL-STAFF';},'الموظف');
 floor('floor_missing_class',(b,a)=>{a.floorAssignments[0].classIds=['OTHER-SCHOOL-CLASS'];},'فصول');
 floor('floor_duplicate_class',(b,a)=>{a.floorAssignments[0].classIds=['C1','C1'];},'دون تكرار');
 floor('floor_duplicate_active',(b,a)=>{const row={...clone(a.floorAssignments[0]),id:'FLOOR-OLD'};b.floorAssignments.push(row);a.floorAssignments.push(clone(row));},'مشرف نشط');
 floor('floor_closed_year',(b,a)=>{b.years[0].closed=true;a.years[0].closed=true;},'المفتوحة');
 floor('floor_closed_lifecycle',(b,a)=>{b.v12.yearClosings=[{id:'YC1',fromYearId:'Y1',status:'posted'}];a.v12.yearClosings=clone(b.v12.yearClosings);},'المفتوحة');
 floor('floor_other_year',(b,a)=>{a.floorAssignments[0].yearId='Y0';},'السنوات');
 floor('floor_creator_spoof',(b,a)=>{a.floorAssignments[0].createdBy='TU1';},'منشئ');
 floor('floor_unknown_field',(b,a)=>{a.floorAssignments[0].permissions={all:true};},'عقده');
 floor('floor_inactive_staff',(b,a)=>{b.staff[0].active=false;a.staff[0].active=false;},'الموظف');
 floor('floor_inactive_class',(b,a)=>{b.classes[0].active=false;a.classes[0].active=false;},'فصول');
 floor('floor_cross_branch_manager',(b,a)=>{for(const d of [b,a]){Object.assign(d.users[0],{isFullAdmin:false,role:'manager',branchId:'B1'});d.staff[0].branchId='B1';d.classes[0].branchId='B2';}},'خارج نطاق');
 for(const role of ['teacher','floorsupervisor','parent']){const value=floorFixture();Object.assign(value.before.users[0],{isFullAdmin:false,role});value.after.users[0]=clone(value.before.users[0]);value.actor=clone(value.before.users[0]);values.push({name:'floor_denied_'+role,input:value,pattern:'إدارة المدرسة'});}
 {const value=floorFixture();Object.assign(value.before.users[0],{isFullAdmin:false,role:'teacher'});value.after.users[0]=clone(value.before.users[0]);values.push({name:'floor_forged_actor_role',input:value,pattern:'إدارة المدرسة'});}
 {const value=floorFixture('disable'),after=clone(value.before);after.floorAssignments=[];values.push({name:'floor_hard_delete',input:input(value.before,after),pattern:'أوقف التكليف'});}
 {const value=floorFixture('edit');value.after.floorAssignments[0].createdBy='TU1';values.push({name:'floor_historical_creator',input:input(value.before,value.after),pattern:'عقده'});}
 {const value=floorFixture('edit');value.after.floorAssignments[0].updatedBy='TU1';values.push({name:'floor_editor_spoof',input:input(value.before,value.after),pattern:'منشئ'});}
 {const value=floorFixture('edit');value.changes=[{path:['floorAssignments'],beforeExists:true,before:clone(value.before.floorAssignments),afterExists:true,after:clone(value.after.floorAssignments)}];values.push({name:'floor_whole_collection',input:value,pattern:'قائمة التكليفات'});}
 const salary=(name,mutate,pattern)=>{const value=salaryFixture(3,salaryStaffCount).input,before=clone(value.before),after=clone(value.after);mutate(before,after);values.push({name,input:input(before,after,'OP-SYNTHETIC452-NEG-'+name),pattern});};
 salary('salary_closed_year',(b,a)=>{b.years[0].closed=true;a.years[0].closed=true;},'مقفلة|مقفل');
 salary('salary_insufficient_balance',(b,a)=>{b.financialAccounts[0].openingBalance=0;a.financialAccounts[0].openingBalance=0;},'رصيد الحساب');
 salary('salary_bound_account',(b,a)=>{for(const d of [b,a])Object.assign(d.users[0],{isFullAdmin:false,role:'accountant',financialAccountId:'BANK'});},'صندوق|حساب مستخدم آخر');
 salary('salary_imbalance',(b,a)=>{a.v12.journalLines.find(l=>String(l.journalId).startsWith('JF-expense-')).debit+=1;},'سطور القيد');
 salary('salary_amount_tamper',(b,a)=>{a.financialVouchers[0].amount=999;},'السند لا يطابق');
 salary('salary_duplicate_source',(b,a)=>{const row=a.v12.journalEntries.find(j=>j.sourceType==='expense');a.v12.journalEntries.push({...clone(row),id:'FORGED-JOURNAL452'});},'مفقود أو مكرر');
 return values;
}
function all(){const cases={floor_create:floorFixture(),floor_edit:floorFixture('edit'),floor_disable:floorFixture('disable'),salary:salaryFixture(6).input};return {format:'synthetic-backend452',cases,negative:negativeCases(),salary:salaryFixture(1000)};}
module.exports={root,raw,D,T,M,H,clone,stamp,input,floorBase,floorUi,floorFixture,salaryFixture,nativeRules,negativeCases,all};
if(require.main===module){if(!process.argv[2])throw Error('Explicit synthetic output file required');const file=path.resolve(process.argv[2]);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(all()));console.log(JSON.stringify({ok:true,syntheticOnly:true,file}));}
