'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),read=n=>fs.readFileSync(path.join(raw,n),'utf8');
// Reuse the existing synthetic transport/DOM fixture without running or changing
// its tests. Add the real remote-login and bootstrap controllers it originally mocked.
const helper=path.join(root,'Tests/ShortSchoolLogin490/short-login.test.cjs'),source=fs.readFileSync(helper,'utf8'),cut=source.indexOf("\ntest('actual portal and index");
assert(cut>0);const box={require:createRequire(helper),__dirname:path.dirname(helper),process,console,Buffer,URL,URLSearchParams,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout,setImmediate,queueMicrotask,module:{exports:{}}};
vm.runInNewContext(source.slice(0,cut)+'\nmodule.exports={fixture};',box,{filename:helper});
const school='SCH-BBBBBB';
function harness(desktop=false,role='teacher',options={}){
 const h=box.module.exports.fixture({native:true,desktop,role,currentSchool:school,configured:true,...options}),{w,context:c,fields}=h;
 delete w.db._localSyncAck317;w.__workspaceAccount495='person';w.__workspaceSchool=school;
 w.SchoolSchoolSetup.localSession=()=>false;w.SchoolWorkspaceEntry.requiresOfficialVerification=()=>true;w.SchoolWorkspaceEntry.completeOfficial=async()=>true;
 w.__schoolNativeInstallationId=w.SchoolOfflineData.installationId();w.__schoolNativeSaveGeneration=0;w.__schoolNativeSaveSeq=0;
 const saves=[];let disk=null;
 const remembered=[];w.SchoolAutoSync.rememberLogin=(...args)=>{remembered.push(args);};
 const navigate=w.schoolAppNavigate;w.schoolAppNavigate=url=>{if(url==='schoolapp://session-set'){assert(disk,'Native session follows durable save');h.calls.sessionWrites=(h.calls.sessionWrites||0)+1;return true;}return navigate(url);};
 w.v139NativeSaveDatabase403=data=>{w.__schoolNativeSavePending=true;const generation=++w.__schoolNativeSaveGeneration,seq=++w.__schoolNativeSaveSeq;w.__schoolNativeSaveDispatchedGeneration=generation;saves.push({seq,generation,data:JSON.parse(JSON.stringify(data))});return true;};
 w.v139FlushNativeSave=()=>true;w.v1392SyncRequest=async()=>{throw Error('Unexpected general sync');};
 Object.assign(c,{localStorage:w.localStorage,performance,JSON,Date,queueMicrotask,roleKey:x=>String(x),rows:key=>w.db[key]||[],markBound(){},validConfig:()=>false,applySyncConfig:cfg=>Object.assign(w.db.settings,{schoolCode:cfg.schoolId,syncUrl:cfg.endpoint,syncApiUrl:cfg.endpoint}),
  maybeStashAdminDatabase121(){},isAdmin:a=>['admin','manager'].includes(a?.role),role:a=>a.role,markBootstrapReferencesSynced121(){},ensureData(){if(options.cloneNormalizer)w.db=JSON.parse(JSON.stringify(w.db));},cleanupSyncedDirty121(){},n:Number,now:()=>new Date().toISOString()});
 for(const name of ['school-identity.js','login-school-link.js','offline-data.js'])vm.runInContext(read(name),c,{filename:name});
 const html=read('index.html'),start=html.indexOf('function administrativeLogin495('),end=html.indexOf('\nfunction canLinkSchoolHere(',start),bootstrap=html.split('\n').find(line=>line.startsWith('function applyBootstrapDatabase121('));
 assert(start>0&&end>start&&bootstrap);vm.runInContext(html.slice(start,end)+'\n'+bootstrap+'\nwindow.applyBootstrapDatabase121=applyBootstrapDatabase121;',c,{filename:'index.html#actual-remote-bootstrap'});
 w.SchoolLoginLink.install();
 function ack(ok=true){const save=saves.at(-1);assert(save);if(ok)disk=save.data;w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=!ok;w.v138NativeDbSaveComplete(save.seq,ok,ok?'':'Synthetic498 disk rejection',save.generation);}
 async function saved(){for(let i=0;i<100&&saves.length===0&&w.SchoolLogin.isBusy();i++)await new Promise(r=>setImmediate(r));assert(saves.length>0,fields.spLoginError.textContent);}
 return{...h,saves,ack,saved,disk:()=>disk};
}
for(const desktop of [false,true])for(const role of ['teacher','parent','student','admin'])test((desktop?'Windows':'Android')+' actual authenticated '+role+' bootstrap finishes after durable save',async()=>{
 const h=harness(desktop,role),before=h.w.db;let finished=false;const pending=h.login().then(ok=>{finished=true;return ok;});await h.saved();
 assert.notEqual(h.w.db,before);assert.equal(h.w.currentUser,null);assert.equal(finished,false);h.ack();assert.equal(await pending,true,h.fields.spLoginError.textContent);assert.equal(h.w.currentUser.username,'person');assert.equal(h.disk().settings.schoolCode,school);assert.equal(h.calls.network.length,1);
});
test('normalizer may clone the accepted database without changing workspace identity',async()=>{const h=harness(false,'teacher',{cloneNormalizer:true}),pending=h.login();await h.saved();h.ack();assert.equal(await pending,true,h.fields.spLoginError.textContent);});
for(const key of ['school','username','password','database','epoch','generation','actor'])test('real change during authenticated-save wait still rejects '+key,async()=>{
 const h=harness(),pending=h.login();await h.saved();
 if(key==='school')h.fields.spLoginSchoolCode.value='SCH-CCCCCC';if(key==='username')h.fields.spLoginUsername.value='other';if(key==='password')h.fields.spLoginPassword.value='changed';if(key==='database')h.w.db={settings:{schoolCode:school}};if(key==='epoch')h.w.__workspaceEpoch='OTHER498';if(key==='generation')h.w.__schoolUiGeneration313++;if(key==='actor')h.w.currentUser={id:'OTHER498'};
 h.ack();assert.equal(await pending,false);assert.notEqual(h.w.currentUser?.username,'person');assert.equal(h.calls.network.length,1);
});
test('failed durable save never opens an authenticated account',async()=>{const h=harness(),pending=h.login();await h.saved();h.ack(false);assert.equal(await pending,false);assert.equal(h.w.currentUser,null);assert.equal(h.disk(),null);assert.match(h.fields.spLoginError.textContent,/Synthetic498 disk rejection/);});
for(const key of ['school','username','password','database','epoch','generation','actor'])test('context changed while server responds is rejected before bootstrap: '+key,async()=>{
 const h=harness(false,'teacher',{onPost:async(w,fields)=>{
  if(key==='school')fields.spLoginSchoolCode.value='SCH-CCCCCC';if(key==='username')fields.spLoginUsername.value='other';if(key==='password')fields.spLoginPassword.value='changed';if(key==='database')w.db={settings:{schoolCode:school}};if(key==='epoch')w.__workspaceEpoch='OTHER498';if(key==='generation')w.__schoolUiGeneration313++;if(key==='actor')w.currentUser={id:'OTHER498'};
 }});const prior=h.w.db;assert.equal(await h.login(),false);assert.equal(h.saves.length,0);assert.equal(h.calls.network.length,1);if(key!=='database')assert.equal(h.w.db,prior);
});
for(const key of ['school','password','epoch','generation','actor','returned-account','database-school'])test('authenticated bootstrap cannot authorize an unrelated synchronous change: '+key,async()=>{
 const h=harness(),apply=h.w.applyBootstrapDatabase121;h.w.applyBootstrapDatabase121=function(...args){const account=apply(...args);
  if(key==='school')h.fields.spLoginSchoolCode.value='SCH-CCCCCC';if(key==='password')h.fields.spLoginPassword.value='changed';if(key==='epoch')h.w.__workspaceEpoch='OTHER498';if(key==='generation')h.w.__schoolUiGeneration313++;if(key==='actor')h.w.currentUser={id:'OTHER498'};if(key==='database-school')h.w.db.settings.schoolCode='SCH-CCCCCC';return key==='returned-account'?{...account}:account;
 };assert.equal(await h.login(),false);assert.equal(h.saves.length,0);assert.equal(h.calls.network.length,1);
});
