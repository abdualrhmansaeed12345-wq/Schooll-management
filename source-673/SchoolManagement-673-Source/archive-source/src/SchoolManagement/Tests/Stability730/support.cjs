'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const app=path.resolve(process.env.SCHOOL_TEST_APP||path.join(__dirname,'../..'));
const raw=path.join(app,'Resources/Raw');
const origin='https://stability730.invalid',endpoint=origin+'/qa-sync';
const DB_KEY='school.management.full.v1',PREFIX='school.official234.';
const STUDENTS=1200,HISTORY=8193;

// One safe read route for every department in the actual authorized catalog.
// A new/renamed department fails coverage until reviewed explicitly.
const sections=[
 {group:'الرئيسية',route:'dashboard',title:'الرئيسية'},
 {group:'إدارة الطلاب',route:'students',title:'الطلاب',selector:'.sm292-page'},
 {group:'الحسابات والأمان',route:'usersV8',title:'المستخدم|الحساب',selector:'#swAccountRows'},
 {group:'المعلمون والموظفون',route:'staffHubV16',title:'الموظف|المعلم'},
 {group:'الإدارة الأكاديمية',route:'academicHub293',title:'الأكاديمي',selector:'#acPage.ah-page'},
 {group:'الحضور',route:'attendanceHubV15',title:'الحضور'},
 {group:'إدارة التواصل والإشعارات',route:'notificationsV12',title:'التواصل|الإشعار'},
 {group:'التسجيل الإلكتروني',route:'onlineRegistrationReview275',title:'التسجيل|طلبات'},
 {group:'الكتب والمكتبة والمخزون',route:'booksInventoryHubV16',title:'المخزون|الكتب',selector:'.im292-page'},
 {group:'الإدارة المالية',route:'feesHubV15',title:'المالي'},
 {group:'إدارة المواصلات',route:'transportHubV16',title:'المواصلات|النقل',selector:'.tm292'},
 {group:'السنوات الدراسية',route:'yearsArchiveV1393R',title:'السنوات|الأرشيف'},
 {group:'التقارير',route:'reportsV1393R',title:'التقارير',selector:'.r292-page'},
 {group:'إعدادات النظام',route:'settingsHub293',title:'إعدادات',selector:'#schoolSettingsDepartments326'}
];
const syncSection={group:'الحسابات والأمان',route:'syncTenantV12',title:'المزامنة|الاتصال'};
// Measure actual route changes. Login already mounts dashboard, and its current
// renderer deliberately reuses that DOM when its school/year has not changed.
const sectionVisits=[...sections.filter(section=>section.route!=='dashboard'),sections.find(section=>section.route==='dashboard')];
function school(){
 const {fixture}=require(path.join(app,'Tests/StaffSync509/fixture.cjs'));
 const db=fixture(),user=db.users.find(x=>x.id==='ADM');
 const password='Synthetic-'+crypto.randomBytes(18).toString('hex')+'!',salt=crypto.randomBytes(16).toString('hex');
 const installationId='APP-SYNTHETIC-STABILITY730',schoolId=db.settings.schoolCode;
 Object.assign(user,{name:'مدير الاختبار',passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',passwordChangedAt:'2026-10-01T08:00:00Z',mustChangePassword:false,forcePasswordChange:false});
 delete user.password;delete user.temporaryPassword;
 const binding={username:user.username,userId:user.id,schoolId,endpoint,installationId,downloadedAt:'2026-10-01T08:00:00Z'};
 Object.assign(db.settings,{schoolName:'مدرسة اختبار الاستقرار',firstRunSetupRequired:false,autoSync:false,syncEnabled:false,syncPolicyConfigured:true,demoOffline:false,workspaceOfficialAuthenticated:true,syncApiUrl:endpoint,syncUrl:endpoint,syncToken:'Synthetic-'+crypto.randomBytes(18).toString('hex'),offlineAccount:binding,managerCredential375:{...binding,credential:'MG375-'+crypto.randomBytes(32).toString('hex')},schoolProfile:{configured:true,name:'مدرسة اختبار الاستقرار'},studentCenter292:{columns:['name','number','class','status']}});
 Object.assign(db.v12.tenant,{endpoint,registered:true,revision:1,schoolId});
 db.v12.schoolProfile={...db.settings.schoolProfile};
 for(let i=3;i<=STUDENTS;i++){
  db.students.push({id:'S'+i,studentNo:'QA'+i,name:'طالب تجريبي '+String(i).padStart(4,'0'),classId:i%2?'C1':'C2',active:true,status:'active',gender:i%2?'ذكر':'أنثى'});
  db.enrollments.push({id:'E'+i,studentId:'S'+i,classId:i%2?'C1':'C2',yearId:1,active:true,status:'مسجل'});
 }
 for(let i=0;i<HISTORY;i++)db.v12.operationLedger.push({id:'HISTORY-QA-'+i,action:'synthetic-history',at:'2026-10-01T08:00:00Z',actorId:user.id});
 return {db,credentials:{username:user.username,password,schoolId},installationId};
}
function seedStorage(storage,data){
 storage.setItem('school.workspace.official-locked.v1','1');
 storage.setItem(PREFIX+DB_KEY,JSON.stringify(data.db));
 storage.setItem(PREFIX+'school.v1393.installation.id',data.installationId);
}
// Serialized into the isolated browser before password login. This is explicit
// fixture setup for a previously approved synthetic snapshot, not a response to
// any operation. Keep the real baseline ownership/signature checks intact.
function establishApprovedBaseline(){
 const w=window,data=w.db,api=w.SchoolAutoSync,delta=w.SchoolDelta250;
 if(w.currentUser||w.__schoolNativeHost===true||!data||data.settings?.schoolName!=='مدرسة اختبار الاستقرار')throw Error('Synthetic baseline setup requires the isolated signed-out browser fixture.');
 const journalBefore=JSON.stringify(data._localSyncAck317??null),journal=data._localSyncAck317;
 if((journal?.operations||[]).length||(journal?.groups||[]).length||(journal?.history||[]).length)throw Error('Fixture baseline must not acknowledge or replace existing operations.');
 const config=w.SchoolSyncProfileCore.config(data),revision=data.v12?.tenant?.revision;
 if(config.endpoint!=='https://stability730.invalid/qa-sync'||!Number.isSafeInteger(revision)||revision<0||api.baseline())throw Error('Synthetic baseline identity or initial state is unexpected.');
 const snapshot=delta.uploadSnapshot346(data),image=JSON.stringify(snapshot);
 if(snapshot===data||snapshot.students===data.students||snapshot.users===data.users)throw Error('Fixture baseline must be a detached snapshot.');
 api.rememberLogin(snapshot,revision,config);
 const known=api.baseline();
 if(!known||known.revision!==revision||!api.ownsBaseline431(known.database)||known.database===snapshot||known.database===data||JSON.stringify(known.database)!==image||known.signature!==api.signature(snapshot))throw Error('Production API did not retain the exact owned fixture baseline.');
 if(JSON.stringify(data._localSyncAck317??null)!==journalBefore||delta.diff(snapshot,data).length)throw Error('Fixture setup changed an operation or business row.');
 return {syntheticSetup:true,provenance:'detached normalized fixture before password login',revision,signature:known.signature,owned:true,detached:true,operationsAcknowledged:0,journalUnchanged:true};
}
function resolveAsset(url){
 const parsed=new URL(url);if(parsed.origin!==origin||parsed.pathname==='/qa-sync')return null;
 let name;try{name=decodeURIComponent(parsed.pathname==='/'?'index.html':parsed.pathname.slice(1));}catch{return null;}
 const file=path.resolve(raw,name);
 return file.startsWith(raw+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?file:null;
}
// The production update notice sends this read-only public health probe after
// login. Accept only its exact endpoint, verb and one-field payload; never
// classify a school upload or an authenticated/mutating packet as that probe.
function readOnlyHealthRequest({url,method,body}){
 if(url!==endpoint||method!=='POST'||typeof body!=='string')return false;
 let value;try{value=JSON.parse(body);}catch{return false;}
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===1&&value.action==='health';
}
function sourceManifest(){
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
 const scripts=[...index.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]);
 const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 return {indexSha256:digest(path.join(raw,'index.html')),scripts:scripts.map(src=>{const file=resolveAsset(new URL(src,origin).href);return {src,sha256:file?digest(file):null};})};
}
module.exports={app,raw,origin,endpoint,DB_KEY,PREFIX,STUDENTS,HISTORY,sections,sectionVisits,syncSection,school,seedStorage,establishApprovedBaseline,resolveAsset,readOnlyHealthRequest,sourceManifest};
