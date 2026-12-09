'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const sourceRoot=path.resolve(process.env.RADIO_NOTICE_ROOT482||path.join(__dirname,'../..')),base=path.join(__dirname,'fixtures'),raw=path.resolve(process.env.RADIO_NOTICE_RAW482||path.join(sourceRoot,'Resources/Raw'));
const clone=value=>JSON.parse(JSON.stringify(value));
function database(size=3){
 const d={settings:{academicYearId:'Y1',schoolCode:'SYNTHETIC482',academicBoundariesVersion:1},years:[{id:'Y1',name:'Synthetic year',start:'2026-09-01',end:'2027-06-30',active:true}],classes:[{id:'C1',name:'Synthetic class',yearId:'Y1',active:true},{id:'C2',name:'Other class',yearId:'Y1',active:true}],users:[{id:'ADMIN',username:'admin',role:'admin',isFullAdmin:true,active:true}],staff:[{id:'T1',name:'Synthetic teacher',active:true}],students:[],enrollments:[],guardians:[],guardianLinks:[],studentGuardians292:[],classSubjects:[],invoices:[],announcements:[],radioPrograms:[],radioSegments:[{id:'SEG1',name:'Synthetic segment',content:'Synthetic contents',active:true}],v12:{notifications:[],morningAssembly:[]}};
 for(let i=1;i<=size;i++){const sid='S'+i,gid='G'+i,cid=i%2?'C1':'C2';d.students.push({id:sid,name:'Synthetic pupil '+i,classId:cid,guardianId:gid,active:true});d.enrollments.push({id:'E'+i,yearId:'Y1',studentId:sid,classId:cid,active:true});d.guardians.push({id:gid,name:'Synthetic family '+i,active:true});d.users.push({id:'P'+i,username:'parent'+i,role:'parent',guardianId:gid,active:true},{id:'U'+i,username:'student'+i,role:'student',studentId:sid,active:true});d.invoices.push({id:'I'+i,studentId:sid,total:1500+i,paid:200,active:true});}
 d.users.push({id:'TEACHER',role:'teacher',staffId:'T1',active:true},{id:'CASHIER',role:'cashier',active:true},{id:'DENIED',role:'parent',guardianId:'G1',active:true,v12Permissions:{notifications:{view:false}}});
 d.classSubjects.push({id:'CS1',yearId:'Y1',classId:'C1',staffId:'T1',subjectId:'SUB1',active:true});
 return d;
}
function context(data){
 const handlers={},fields={},metrics={family:0,addressed:0,rights:0,previewWrites:0},c=vm.createContext({console,structuredClone,crypto:crypto.webcrypto,CSS:{escape:String},setTimeout:()=>0,clearTimeout(){},queueMicrotask(){},Date});c.window=c;c.db=data;c.currentUser=data.users[0];c.__workspaceEpoch='SYNTHETIC-EPOCH482';
 const d={readyState:'loading',addEventListener:(name,fn)=>(handlers[name]||=[]).push(fn),getElementById:id=>fields[id]||null,querySelector:()=>null,querySelectorAll:()=>[],body:{appendChild(){}},documentElement:{}};c.document=d;
 for(const file of ['portal-core.js','erp-core.js'])vm.runInContext(fs.readFileSync(path.join(sourceRoot,'Resources/Raw',file),'utf8'),c,{filename:file});
 const P=c.SchoolPortalCore;for(const [name,key]of [['familyRecipients402','family'],['addressed','addressed'],['can','rights']]){const original=P[name];P[name]=function(...args){metrics[key]++;return original.apply(this,args);};}
 c.SchoolWorkspaceCore={admin:user=>user?.isFullAdmin===true};c.setContent=()=>{};c.closeDrawer=()=>{};c.closeModal=()=>{};c.requestAnimationFrame=fn=>fn();c.scrollTo=()=>{};c.toast=()=>{};
 return {c,d,data,fields,handlers,metrics,resetMetrics(){for(const key of Object.keys(metrics))metrics[key]=0;}};
}
function activity(options={}){
 const env=context(database()),{c,d,data,fields}=env,saves=[];let commitCount=0;
 const index=fs.readFileSync(path.join(sourceRoot,'Resources/Raw/index.html'),'utf8'),nativeSource=index.match(/window\.v139NativeSaveDatabase403=function\(database\)\{[\s\S]*?\r?\n\};/)?.[0];if(!nativeSource)throw Error('Current native save entry point is missing');
 vm.runInContext("var native=true,generation=0,saveTimer=0,pendingDatabase403=null,localSnapshotProof403=null,pendingJson='',preparedJson='',savedJson='',compressionTicket335=0;function blockedBaseline428(){return false;}"+nativeSource,c,{filename:'index.html#v139NativeSaveDatabase403'});
 c.__schoolNativeHost=true;c.SchoolOfficeSync={saved(){}};
 c.saveDb=reason=>{if(options.failSave)return false;saves.push({reason,data:clone(data)});return c.v139NativeSaveDatabase403(data);};
 c.SchoolOfflineData={committed:async()=>{commitCount++;if(options.failCommit)throw Error('Synthetic disk failure');c.__schoolNativeSavePending=false;return true;}};
 d.querySelector=selector=>selector.includes('data-radio-student=')?{value:'S1'}:null;
 d.querySelectorAll=selector=>selector==='[data-radio-segment]:checked'?(options.participants?[{value:'SEG1'}]:[]):selector==='[data-radio-student]'?[{dataset:{radioStudent:'SEG1'},value:'S1',set innerHTML(value){}}]:[];
 let source=fs.readFileSync(path.join(raw,'erp.js'),'utf8');
 const modal=source.split(/\r?\n/).find(line=>/^\s*function modal\(/.test(line));if(!modal)throw Error('Actual ERP modal missing');
 source=source.replace(modal,'function modal(title,html,commit){w.__activityModal482={title,html,commit};}');
 source=source.replace('w.SchoolErp={show,','w.SchoolErp={__route482:value=>{route=value;},__activity482:activityForm,__segment482:segmentForm,show,');
 vm.runInContext(source,c,{filename:'erp.js'});
 function open(kind='segment',values={}){
  for(const [id,value]of Object.entries({erpDate:'2026-11-02',erpTime:'07:00',erpEnd:'07:15',erpClass:'C1',erpStaff:'T1',erpTopics:'Synthetic programme',erpName:'New synthetic segment',erpContent:'New synthetic contents',...values}))fields[id]={value};
  c.SchoolErp.__route482(kind==='assembly'?'morningAssembly':'schoolRadio');
  if(kind==='segment')c.SchoolErp.__segment482();else c.SchoolErp.__activity482();
  return c.__activityModal482;
 }
 return {...env,open,saves,options,get commitCount(){return commitCount;}};
}
function communication(options={}){
 const env=context(options.database||database(options.size)),{c,d,fields,handlers,metrics}=env;
 const form={};for(const [key,value]of Object.entries({type:'تعميم عام',scope:'all',classId:'',studentId:'',title:'Synthetic circular',message:'Synthetic text',scheduledAt:'2026-11-02T09:00',...options.values}))form[key]={name:key,value};
 form.querySelector=selector=>selector==='[type="submit"]'?button:{hidden:false};const button={disabled:false};form.elements=form;
 fields.v56NotifForm=form;fields.v56CommsError={textContent:''};fields.v56NotifContext={_html:'',get innerHTML(){return this._html;},set innerHTML(value){metrics.previewWrites++;this._html=value;}};
 const mask={innerHTML:'',querySelector:selector=>selector==='form'?form:selector==='#v56CommsError'?fields.v56CommsError:null,remove(){delete fields.v56CommsModal;}};
 fields.v56CommsModal=mask;d.createElement=()=>mask;d.body.appendChild=()=>{fields.v56CommsModal=mask;};
 let saves=0;c.saveDb=()=>{saves++;return true;};c.SchoolOfflineData={committed:async()=>true};
 const source=fs.readFileSync(path.join(raw,'communications-v56.js'),'utf8').replace('const api={show,compose','w.__saveCommunication482=saveNotification;const api={show,compose');
 vm.runInContext(source,c,{filename:'communications-v56.js'});
 function event(name,target){for(const fn of handlers[name]||[])fn({target,preventDefault(){}});}
 function edit(name,value){form[name].value=value;event('input',{name,value,closest:selector=>selector==='#v56NotifForm'?form:null,matches:()=>false});}
 function change(name,value){form[name].value=value;const target={matches:selector=>selector.split(',').some(s=>s==='[data-v56-notif="'+({classId:'class',studentId:'student'}[name]||name)+'"]')};event('change',target);}
 return {...env,form,mask,edit,change,open:()=>c.SchoolCommunicationsV56.compose(),save:()=>c.__saveCommunication482(form),get saves(){return saves;}};
}
module.exports={activity,communication,context,database,clone,base,raw};
