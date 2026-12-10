'use strict';
// The shipped historical handler, persistence wrappers, identity reconciler
// and import engine execute together. Only DOM and disk/native IO are synthetic.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {raw,copy,fixture,request}=require('./fixtures.cjs');
const source=fs.readFileSync(path.join(raw,'index.html'),'utf8').replace(/\r\n/g,'\n');
function script(id){const found=source.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)<\\/script>'));if(!found)throw Error('Missing active script '+id);return found[1];}
function declaration(name){const multiline=source.match(new RegExp('^function '+name+'\\([^]*?^\\}','m'));if(!multiline)throw Error('Missing persistence function '+name);return multiline[0];}
function create(input=fixture(),{native=false,warm=true}={}){
 const database=copy(input),disk=[],messages=[],notifications=[],control={failDisk:false,confirmation:Promise.resolve(),renders:0};
 const nodes=Object.fromEntries(['Year','NewYear','Term','Sheet','CreateMissing','YearOverride','Commit'].map(key=>['v1393tHistorical'+key,{value:'',checked:key==='CreateMissing',disabled:false}]));
 const document={readyState:'loading',body:{classList:{toggle(){}}},getElementById:id=>nodes[id]||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},documentElement:{classList:{contains:()=>false}}};
 const storage=new Map(),context=vm.createContext({document,console,Date,crypto:crypto.webcrypto,TextEncoder,TextDecoder,Uint8Array,Uint32Array,queueMicrotask,setTimeout,clearTimeout,db:database,currentUser:database.users[0],APP_VERSION:'13.10.260',navigator:{},location:{},DB_KEY:'SYNTHETIC-HISTORICAL452',v11LastDbSnapshot:null,
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>{if(key==='SYNTHETIC-HISTORICAL452'){if(control.failDisk)throw Error('SYNTHETIC_DISK_FAILURE');disk.push(JSON.parse(value));}else storage.set(key,value);}},
  schoolV8ApplyBrand(){},schoolV8Toast:text=>messages.push({title:'toast',message:String(text)}),schoolV8Array:key=>context.db[key]||(context.db[key]=[]),schoolV8NextId:rows=>rows.length+1,schoolV8Now:()=>new Date().toISOString(),schoolV8UserName:user=>user.name,schoolV8RoleLabel:role=>role,
  v11Db:()=>context.db,v11User:()=>context.currentUser,v11Now:()=>new Date().toISOString(),v11IsFullAdmin:()=>true,v11Sha256:text=>crypto.createHash('sha256').update(text).digest('hex'),v11Clone:copy,v11NotifyTeacherChange:(row,table,changes)=>notifications.push(copy({row,table,changes})),
  SchoolWorkflow:{refresh(){}},confirm:()=>true,alert:text=>messages.push({title:'alert',message:String(text)}),SchoolOfflineData:{committed:()=>control.confirmation},__schoolNativeHost:native,
  v139NativeSaveDatabase403:db=>{if(control.failDisk)return false;disk.push(copy(db));return true;}
 });context.window=context;context.globalThis=context;context.addEventListener=()=>{};
 for(const name of ['operation-delta250','record-ids302','historical-results-v72','guardian-provision292','historical-import452-core','student-consistency','local-checkpoint403','operation-usage413-core','audit-policy390-core'])vm.runInContext(fs.readFileSync(path.join(raw,name+'.js'),'utf8'),context,{filename:name+'.js'});
 for(const name of ['schoolV8Audit','schoolV8Persist','v11Audit','v11CollectionMap','v11RecordKey','v11SensitiveFields','v11AuditSensitiveDiff','v11InstallSaveAudit'])vm.runInContext(declaration(name),context,{filename:'index.html#'+name});
 // v9 has two legacy definitions; execute its complete active script so the
 // final shared-school counter and rollback implementations are the real ones.
 const v9At=source.indexOf('var SCHOOL_V9_VERSION=APP_VERSION;'),v9Start=source.lastIndexOf('<script>',v9At)+8,v9End=source.indexOf('</script>',v9At);
 vm.runInContext(source.slice(v9Start,v9End),context,{filename:'index.html#school-v9-trial'});
 context.schoolV9BasePersist=context.schoolV8Persist;context.saveDb=context.schoolV9Persist;
 context.v11InstallSaveAudit();
 // Export closure-owned startup/save hooks only inside this test isolate.
 const v12=script('school-v12-script').replace('function install(){','V12.warmHistorical452=()=>{ensure();ensureAccounting();reconcileAccounting(false);};V12.wrapHistorical452=wrapSave;\nfunction install(){');
 vm.runInContext(v12,context,{filename:'index.html#school-v12-script'});
 if(warm){context.SchoolV12.warmHistorical452();context.schoolV9License=context.schoolV9ReadLicense();context.schoolV9ReconcileSharedLicense();context.SchoolStudentConsistency.reconcile(context.db);context.SchoolStudentConsistency.capture(context.db);}
 context.SchoolOperationUsage413.seed(context.db);context.SchoolV12.wrapHistorical452();context.v11InstallSaveAudit();
 const API=context.API={},body=source.slice(source.indexOf('    API.commitHistoricalResults = async function () {'),source.indexOf('    const baseWorkbookHandler',source.indexOf('    API.commitHistoricalResults = async function () {')));
 Object.assign(context,{D:()=>context.db,U:()=>context.currentUser,byId:id=>nodes[id]||null,resultImportDialog:(title,message,success)=>messages.push({title,message,success:!!success}),showHistoricalImport:()=>control.renders++});
 vm.runInContext(source.split('\n').find(line=>line.trim().startsWith('function selectedHistoricalSheets()')),context,{filename:'index.html#selectedHistoricalSheets'});
 const confirmStart=source.indexOf('    function confirmResultImportSaved(){'),confirmEnd=source.indexOf('    function showHistoricalImport()',confirmStart);
 vm.runInContext(source.slice(confirmStart,confirmEnd)+body,context,{filename:'index.html#commitHistoricalResults'});
 function preview(r=request()){
  nodes.v1393tHistoricalYear.value=r.yearId==null?'new':String(r.yearId);nodes.v1393tHistoricalNewYear.value=r.newYearLabel;nodes.v1393tHistoricalTerm.value=r.term;nodes.v1393tHistoricalSheet.value='';nodes.v1393tHistoricalCreateMissing.checked=r.createMissing;nodes.v1393tHistoricalYearOverride.checked=r.confirmYearMismatch;
  API.historicalState={workbook:{fileName:r.fileName},sheets:copy(r.sheets),selectedTerm:r.term};nodes.v1393tHistoricalCommit.disabled=false;return r;
 }
 return{context,API,nodes,disk,messages,notifications,control,preview,commit:()=>API.commitHistoricalResults(),database:()=>context.db,normalSave:(reason='تصحيح بيانات الطالب')=>context.saveDb(reason),sourceFunctions:['commitHistoricalResults','schoolV8Persist','schoolV9Persist','schoolV9RestoreDb','v11InstallSaveAudit','school-v12-script.wrapSave','SchoolStudentConsistency.reconcile']};
}
module.exports={create};
