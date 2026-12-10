'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),copy=x=>JSON.parse(JSON.stringify(x));
function context(){
 const text=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8'),group=/private readonly Prepared<Acornima.Ast.Script>\[\] _sources = new\[\] \{([\s\S]*?)\}\.Select/.exec(text);
 assert(group);const names=[...group[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]),microtasks=[];
 const ctx=vm.createContext({structuredClone,console,queueMicrotask:f=>microtasks.push(f),setTimeout,clearTimeout,crypto:crypto.webcrypto,TextEncoder,Intl,Date});ctx.window=ctx;
 for(const name of names){const f=[path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js'),path.join(root,'Resources/Raw',name+'.js')].find(fs.existsSync);assert(f);vm.runInContext(fs.readFileSync(f,'utf8'),ctx,{filename:f});}
 for(const name of ['record-ids302','student-identity-core','guardian-provision292','student-import-core','workspace-core','operation-batch305','sync-ack317'])vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw',name+'.js'),'utf8'),ctx,{filename:name+'.js'});
 return ctx;
}
function seed(count=1,modules=30){
 const db={settings:{academicYearId:'Y1',academicBoundariesVersion:1,baseCurrency:'YER',schoolName:'Synthetic Intake450',studentNumbering:{prefix:'ST',start:1,digits:5},schoolProfile:{name:'Synthetic Intake450',educationGender:'mixed',educationLayout306:'shared'}},users:[],years:[{id:'Y1',name:'Synthetic current year',active:true,status:'active',start:'2026-09-01',end:'2027-08-31',structureMode449:'manual'}],financialYears:[],classes:[{id:'C1',name:'Synthetic class1',yearId:'Y1',academicYearId:'Y1',gradeOrder:1,order:1,active:true,gender:'mixed'}],gradeLevels292:[],subjects:[],classSubjects:[],classCurricula:[],staff:[],teachers:[],employees:[],students:[],enrollments:[],guardians:[],studentGuardians292:[],countries:[{id:1,name:'اليمن',active:true}],governorates:[],directorates:[],uzlas:[],v6AuditLog:[],v12:{schoolProfile:{name:'Synthetic Intake450',educationGender:'mixed',educationLayout306:'shared'},branches250:[],academicStructureAudit292:[],operationLedger:[],auditChain:[],notifications:[],readReceipts:[],roleTemplates250:[]}};
 const tree=()=>Object.fromEntries(Array.from({length:modules},(_,i)=>['syntheticModule'+i,{view:true,add:false,edit:false,delete:false,approve:false,print:true,export:false}]));
 for(let i=0;i<count;i++){db.users.push({id:'U'+i,username:'synthetic'+i,name:'Synthetic user '+i,role:i===0?'admin':'parent',active:true,...(i===0?{isFullAdmin:true}:{guardianId:'OLD-G'+i}),permissions:tree(),v12Permissions:tree(),permissionsV1393T:tree()});if(i)db.guardians.push({id:'OLD-G'+i,name:'Synthetic old guardian '+i,active:true,phone:'+1000'+String(i).padStart(7,'0')});}
 return db;
}
async function profile(ctx,before,gender,options={}){
 const db=copy(before),values={name:db.settings.schoolName||'Synthetic Intake450',timezone:'Asia/Riyadh',countryDialCode:'967',defaultLanguage:'ar',dateFormat:'yyyy-MM-dd',schoolType:'حكومية',educationGender:gender,educationLayout306:options.layout||'shared',duplicateNameScope:'class',...options.values};
 const fields=new Map();const doc={getElementById(id){if(!fields.has(id)){const name=id.replace(/^cfg_/,''),value=values[name]??'';fields.set(id,{value:String(value),checked:name==='autoCreateSections404'?options.autoCreate===true:['printHeaderEnabled','printFooterEnabled','absenceNotify','lowGradeNotify'].includes(name)});}return fields.get(id);},addEventListener(){},querySelector(){return null;},documentElement:{setAttribute(){}}};
 ctx.db=db;ctx.currentUser=db.users[0];ctx.document=doc;ctx.SchoolPortal={notify(){}};ctx.saveDb=()=>true;ctx.SchoolAutoSync={saved(){}};
 const f=path.join(root,'Resources/Raw/school-settings.js'),text=fs.readFileSync(f,'utf8'),anchor='w.SchoolSettings={show,mount,';assert.equal(text.split(anchor).length,2);
 vm.runInContext(text.replace(anchor,'w.SchoolSettings={save450:save,genderHtml450:genderPolicyHtml404,show,mount,'),ctx,{filename:f});ctx.SchoolSettings.genderHtml450(db.v12.schoolProfile||db.settings.schoolProfile||{});await ctx.SchoolSettings.save450('profile');return copy(db);
}
async function intake(ctx,before,gender,count=3,tag=''){
 const db=copy(before),source=Array.from({length:count},(_,i)=>({name:(gender==='girls'?'فاطمة':'محمد')+' عبدالرحمن صالح '+String(i+1)+(tag?' '+tag:''),studentNo:'TEST450-'+gender+'-'+tag+'-'+i,gender:gender==='girls'?'female':'male',classId:'C1',guardianName:'عبدالرحمن صالح محمد '+i+(tag?' '+tag:''),guardianPhone:'+967700'+String(Number(tag||0)*100+i).padStart(6,'0')}));
 const result=await ctx.SchoolStudentImportCore.prepare(db,source,{actor:db.users[0],mode:'existing',duplicates:'skip'},{yield:()=>Promise.resolve()});assert.equal(result.stats.invalid,0,JSON.stringify(result.preview));assert.equal(result.stats.added,count);
 for(const key of ['students','guardians','studentGuardians292','enrollments','countries','governorates','directorates','uzlas'])db[key]=result[key];
 if(result.genderStructure404){for(const key of ['classes','gradeLevels292','classCurricula'])db[key]=result.genderStructure404[key];for(const key of ['academicStructureAudit292','operationLedger'])db.v12[key]=result.genderStructure404[key];}
 return copy(db);
}
async function accounts(ctx,before,tag=''){
 const db=copy(before),C=ctx.SchoolWorkspaceCore,jobs=C.candidates(db,'parent').slice(-16).map((x,i)=>({...x,username:'newparent450'+tag+i,value:'SyntheticPassword450-'+i}));
 const created=await C.prepareAccounts390(db.users,jobs,crypto.webcrypto,{});db.users=db.users.concat(created.map(x=>x.u));db.settings.accountPasswordPrefix='AaBb';db.settings.autoCreateAccounts=false;return copy(db);
}
function packet(ctx,before,after,name){const changes=copy(ctx.SchoolDelta250.diff(before,after));return {before:copy(before),after:copy(ctx.SchoolDelta250.apply(before,changes)),actor:copy(before.users[0]),changes,compactValidation350:true,operationId:'OP-SYNTHETIC450-'+name};}
async function make(count=1){
 const ctx=context(),base=seed(count),cases={},results=[];
 for(const gender of ['boys','girls','mixed']){
  const p=await profile(ctx,base,gender);cases['profile_'+gender]=packet(ctx,base,p,'profile-'+gender);
  const imported=await intake(ctx,p,gender==='girls'?'girls':'boys');cases['import_'+gender]=packet(ctx,p,imported,'import-'+gender);
  if(gender==='mixed'){const withAccounts=await accounts(ctx,imported);cases.guardian_accounts=packet(ctx,imported,withAccounts,'guardian-accounts');}
 }
 for(const [name,input]of Object.entries(cases)){try{const response=ctx.SchoolNativeApi337.validate(copy(input));results.push({name,accepted:true,changes:input.changes.length,canonicalChanges:response.canonicalChanges350?.length});}catch(e){results.push({name,accepted:false,message:e.message,changes:input.changes.length});}}
 return {cases,results};
}
async function journal(ctx,before,after,auth,revision=0){ctx.currentUser=before.users[0];ctx.db=after;return ctx.SchoolSyncAck317.createJournal('http://127.0.0.1/api/sync',auth,{database:before,revision},after);}
module.exports={context,seed,profile,intake,accounts,packet,make,journal};
if(require.main===module)(async()=>{
 const output=path.resolve(process.argv[2]||'');assert(output.startsWith(path.join(root,'artifacts/Regression450-20261028/Sync')));assert(!fs.existsSync(output));fs.mkdirSync(output,{recursive:true});
 for(const [name,count]of [['small',1],['load',346]]){const {cases,results}=await make(count);fs.writeFileSync(path.join(output,name+'.json'),JSON.stringify(cases));console.log(JSON.stringify({name,accounts:count,results}));}
})().catch(e=>{console.error(e);process.exitCode=1;});
