'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
module.exports=async function runRevalidation490(built,auth,{root,onSync,confirm=true,user,beforeRun,prepareOnly=false}={}){
 const w=built.w,priorUser=w.currentUser,saves=[],confirmations=[],messages=[],calls={sync:0,pause:0,resume:0};let sequence=0,replies=null;
 if(user)w.currentUser=user;w.db._localSyncAck317=built.j;
 const document={readyState:'loading',addEventListener(){},getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],activeElement:null};
 Object.assign(w,{document,__schoolNativeHost:true,__schoolDesktopHost:true,__schoolNativeInstallationId:auth.installationId,__workspaceEpoch:'QA490-REVALIDATION',__schoolUiGeneration313:1,__v113SessionPassword:auth.password,addEventListener(){},SchoolSetupCore:require(path.join(root,'Resources/Raw/school-setup-core.js')),confirm:message=>{confirmations.push(message);return confirm;},toast:message=>messages.push(message),SchoolAutoSync:{state:()=>({paused:false,running:false}),pause:()=>{calls.pause++;},resume:()=>{calls.resume++;}},SchoolOfflineData:{committed:async()=>{if(!saves.length)throw Error('No synthetic committed image');}},v139NativeSaveJson:json=>{saves.push(JSON.parse(json));w.__schoolNativeSaveGeneration=++sequence;return true;},SchoolSyncActions:{sync:async()=>{calls.sync++;replies=await onSync();return replies;}}});
 const source=fs.readFileSync(path.join(root,'Resources/Raw/school-sync-center.js'),'utf8');
 if(!source.includes("retry.textContent='إعادة الفحص بعد تصحيح الخدمة'"))throw Error('Existing revalidation UI entry changed');
 vm.runInNewContext(source,{window:w,document,console,Date,URL,setTimeout:()=>++sequence,clearTimeout(){},queueMicrotask},{filename:'school-sync-center.js'});
 if(beforeRun)await beforeRun();const result=prepareOnly?true:await w.SchoolSyncCenter.run('revalidate:'+built.j.operations.at(-1).operationId);w.currentUser=priorUser;
 return {result,replies,saves,confirmations,messages,calls,nativeStorageBoundary:'synthetic acknowledged save; actual SQLite is outside this test'};
};
