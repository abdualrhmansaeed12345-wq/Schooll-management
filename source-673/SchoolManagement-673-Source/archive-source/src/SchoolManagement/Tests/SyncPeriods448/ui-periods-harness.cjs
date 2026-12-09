'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const copy=value=>JSON.parse(JSON.stringify(value));
function context448(){
 const native=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8');
 const group=/private readonly Prepared<Acornima.Ast.Script>\[\] _sources = new\[\] \{([\s\S]*?)\}\.Select/.exec(native);assert(group);
 const names=[...group[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]);
 const ctx=vm.createContext({structuredClone,console,queueMicrotask(){},setTimeout(){},clearTimeout(){},CSS:{escape:String}});
 ctx.window=ctx;
 for(const name of names){
  const paths=[path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js'),path.join(raw,name+'.js')];
  const file=paths.find(fs.existsSync);assert(file,name);vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
 }
 return ctx;
}
function seed448(ctx){
 const calendarFile=path.join(root,'artifacts/SyncPeriods448-20261028/ServerRules/fixtures-baseline.json');
 // The recorded inventory fixture was generated from this calendar seed before its first unit.
 // Source-only checkouts omit the generated calendar artifacts.
 const db=fs.existsSync(calendarFile)
  ? copy(JSON.parse(fs.readFileSync(calendarFile,'utf8')).calendar_six.before)
  : copy(require('../SyncAudit463/inventory-fixtures463.json').unit_create.before);
 db.classes.forEach((row,i)=>Object.assign(row,{gradeOrder:i+1,section:'A',capacity:30}));
 // Opening the real calendar form calls termPair/init before the user submits.
 ctx.SchoolAcademicStructure292Core.termPair(db,db.settings.academicYearId);
 ctx.SchoolAcademicStructure292Core.saveTermPair(db,db.users[0],{yearId:db.settings.academicYearId,firstStart:'2026-09-01',firstEnd:'2026-12-31',secondStart:'2027-01-01',secondEnd:'2027-06-30'});
 db.v12.academicStructureAudit292=[];db.v12.operationLedger=[];db.v6AuditLog=[];
 return db;
}
function inlineFunction448(html,name){
 const start=html.lastIndexOf('function '+name+'(');assert(start>=0,name);
 const lineEnd=html.indexOf('\n',start),line=html.slice(start,lineEnd);
 if(line.trim().endsWith('}'))return line;
 const end=html.indexOf('\n}',start);assert(end>start,name);
 return html.slice(start,end+2);
}
function harness448(options={}){
 const ctx=context448(),db=options.database?copy(options.database):seed448(ctx);
 const fields={},listeners={},notifications=[],saves=[];
 const values={term1Start:'2026-09-01',term1End:'2026-12-31',term2Start:'2027-01-01',term2End:'2027-06-30',
  weeklyPeriods:30,maxSubjectPerDay:2,dayStart:'07:30',lessonsPerDay:6,lessonMinutes:40,breakAfter:4,breakMinutes:20,...options.values};
 for(const [key,value]of Object.entries(values))fields['cfg_'+key]={value:String(value)};
 const document={readyState:'loading',getElementById:id=>fields[id]||null,
  querySelectorAll:selector=>selector==='[data-cfg-day]:checked'?(options.weekDays||ctx.SchoolAcademicCore.days.slice(0,5)).map(day=>({dataset:{cfgDay:day}})):[],
  querySelector:()=>null,addEventListener:(type,fn)=>(listeners[type]||=[]).push(fn),documentElement:{setAttribute(){}}};
 Object.assign(ctx,{db,currentUser:db.users[0],document,SchoolWorkspaceCore:{admin:user=>user?.role==='admin'},
  SchoolPortal:{notify:message=>notifications.push(String(message))},__schoolNativeHost:true,
  v139NativeSaveDatabase403:database=>{if(options.failSave)return false;saves.push(copy(database));return true;},
  SchoolSaveFeedback:{saved(){}},SchoolAutoSync:{},
  schoolV8ApplyBrand(){},schoolV8Toast:message=>notifications.push(String(message)),refreshHeader(){}});
 if(!ctx.SchoolRecordIds302)ctx.SchoolRecordIds302={next:list=>Math.max(0,...list.map(x=>Number(x.id)||0))+1};
 const html=fs.readFileSync(path.join(raw,'index.html'),'utf8');
 for(const name of ['schoolV8Now','schoolV8Array','schoolV8NextId','schoolV8Norm','schoolV8UserName','schoolV8Role','schoolV8RoleLabel','schoolV8Audit','schoolV8Persist'])
  vm.runInContext(inlineFunction448(html,name),ctx,{filename:'index.html#'+name});
 ctx.saveDb=ctx.schoolV8Persist;
 // Load the same native save-confirmation service as index.html. The harness'
 // synchronous in-memory persistence has no pending native transaction.
 vm.runInContext(fs.readFileSync(path.join(raw,'offline-data.js'),'utf8'),ctx,{filename:'offline-data.js'});
 const settings=fs.readFileSync(path.join(raw,'school-settings.js'),'utf8');
 // A VM-only export exposes the unchanged closure; product source stays unchanged.
 assert(settings.includes('w.SchoolSettings={show,mount,'));
 vm.runInContext(settings.replace('w.SchoolSettings={show,mount,','w.SchoolSettings={__save448:save,show,mount,'),ctx,{filename:'school-settings.js'});
 const before=copy(db);
 return {ctx,db,fields,listeners,notifications,saves,before,async save(){let error=null;try{await ctx.SchoolSettings.__save448('calendar');}catch(e){error=String(e.message);}return {error,after:copy(db),saved:saves.length?saves[saves.length-1]:null,saveCount:saves.length,notifications};}};
}
function packet448(ctx,before,after,name){
 return {before:copy(before),after:copy(after),actor:copy(before.users[0]),changes:copy(ctx.SchoolDelta250.diff(before,after)),compactValidation350:true,operationId:'OP-SYNTHETIC-UI-PERIODS448-'+name};
}
function validate448(ctx,packet){try{return {accepted:true,result:copy(ctx.SchoolNativeApi337.validate(copy(packet)))}}catch(e){return {accepted:false,error:String(e.message),code:e.code||null}}}
module.exports={root,raw,copy,context448,seed448,harness448,packet448,validate448,inlineFunction448};
