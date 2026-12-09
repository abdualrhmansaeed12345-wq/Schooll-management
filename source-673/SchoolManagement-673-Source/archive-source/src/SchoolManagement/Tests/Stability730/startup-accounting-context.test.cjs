'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module');

const raw=process.env.SCHOOL_SOURCE489||path.resolve(__dirname,'../../Resources/Raw');
const source=name=>fs.readFileSync(path.join(raw,name),'utf8'),index=source('index.html');
const helper=path.resolve(raw,'../../Tests/ServerRestore512/session.test.cjs');
const fixtureModule=new Module(helper,module);
fixtureModule.filename=helper;fixtureModule.paths=Module._nodeModulePaths(path.dirname(helper));
const fixtureRequire=fixtureModule.require.bind(fixtureModule);
fixtureModule.require=name=>name==='node:test'?()=>{}:fixtureRequire(name);
fixtureModule._compile(fs.readFileSync(helper,'utf8')+'\nmodule.exports={environment};',helper);
const {environment}=fixtureModule.exports;
function actual(marker){
 const start=index.lastIndexOf(marker);assert(start>=0,marker);let end=start;
 for(;;){end=index.indexOf('\n',end+1);if(end<0)end=index.length;const text=index.slice(start,end);
  try{new vm.Script('('+text+')');return text;}catch(error){if(end===index.length)throw error;}}
}

async function scenario(t){
 // Real password login, validator, accounting, ledger, V8/V9 persistence and
 // rollback run together. DOM/timers and final native admission are synthetic;
 // this test neither generates an ACK nor proves whole-app timer ordering.
 const e=await environment({native:true,review:false,normalYear:true}),w=e.w,c=e.ctx;
 t.after(()=>e.api.pause());w.__workspaceSchoolReady=true;
 const original=w.db,operations=JSON.stringify(original._localSyncAck317),approval=JSON.stringify(original.settings.managerCredential375);
 const baseline=e.api.baseline(),baselineBytes=JSON.stringify(baseline.database);
 let live=original,rootChanges=0,pendingDatabase=null,nativeAdmissions=0,persistError=null;
 Object.defineProperty(w,'db',{configurable:true,get:()=>live,set:value=>{if(value!==live)rootChanges++;live=value;}});
 Object.defineProperty(c,'db',{configurable:true,get:()=>w.db,set:value=>{w.db=value;}});
 const native=w.v139NativeSaveDatabase403;
 w.v139NativeSaveDatabase403=database=>{assert.equal(database,w.db);nativeAdmissions++;pendingDatabase=database;w.__schoolNativeSavePending=true;return native(database);};
 for(const file of ['record-ids302.js','local-checkpoint403.js','student-consistency.js','operation-usage413-core.js','accounting-v56-core.js','ledger250-core.js'])vm.runInContext(source(file),c,{filename:file});
 // A browser's window is its global object; the existing VM separates them.
 w.SchoolRecordIds302=c.SchoolRecordIds302;
 Object.assign(c,{schoolV8ApplyBrand:()=>{},schoolV8Toast:()=>{},schoolV9ReadLicense:()=>({})});
 w.SchoolSaveFeedback={...w.SchoolSaveFeedback,saved:()=>{}};
 for(const marker of ['function schoolV8Now(','function schoolV8Array(','function schoolV8NextId(','function schoolV8Norm(','function schoolV8UserName(','function schoolV8Role(','function schoolV8RoleLabel(','function schoolV8Audit(','function schoolV8Persist(','function schoolV9ScopedDb(','function schoolV9RestoreDb(','function schoolV9Persist('])vm.runInContext(actual(marker),c,{filename:'index.html#'+marker.split('(')[0]});
 assert(index.includes('schoolV8Persist.scopedCheckpoint403=true;'));
 vm.runInContext('schoolV8Persist.scopedCheckpoint403=true;',c);
 w.schoolV8Persist=c.schoolV8Persist;w.saveDb=c.schoolV8Persist;w.SchoolLocalValidation512.install();
 // Preserve the actual post-DOM installation order: the validator has already
 // captured the signed-out owner; V9 captures the wrapped V8 persister at80ms.
 c.schoolV9BasePersist=w.schoolV8Persist;assert.equal(c.schoolV9BasePersist.scopedCheckpoint403,true);
 w.SchoolOperationUsage413.seed(w.db);w.schoolV8Persist=c.schoolV9Persist;
 w.saveDb=function(...args){try{return c.schoolV9Persist.apply(this,args);}catch(error){persistError=error;throw error;}};
 const callbacks=[],add=w.document.addEventListener;
 w.document.addEventListener=(name,callback,...rest)=>{if(name==='DOMContentLoaded')callbacks.push(callback);return add(name,callback,...rest);};
 vm.runInContext(source('accounting-chart-repair292.js'),c,{filename:'accounting-chart-repair292.js'});
 w.document.addEventListener=add;assert.equal(callbacks.length,1);callbacks[0]();
 const tasks=[...e.timers.values()].filter(task=>task.n===160&&String(task.f).includes('queued=false;run(reason)'));
 assert.equal(tasks.length,1,'Use the actual scheduled startup callback, not a replacement repair');
 return{e,w,original,baseline,baselineBytes,operations,approval,
  repair:()=>tasks[0].f(),state:()=>({rootChanges,pendingDatabase,nativeAdmissions,persistError}),
  originals(){assert.equal(JSON.stringify(w.db._localSyncAck317),operations);assert.equal(JSON.stringify(w.db.settings.managerCredential375),approval);assert.equal(JSON.stringify(baseline.database),baselineBytes);assert.equal(e.requests.length,0);assert.equal(w.__schoolNativeSaveAck,undefined);}};
}

test('authenticated native login lets deferred accounting save retain the pending database root',async t=>{
 const h=await scenario(t),{e,w,original}=h;
 assert.equal(await e.login(),true,e.elements.get('loginError').textContent);
 assert.equal(w.currentUser,e.account);assert.equal(h.state().nativeAdmissions,1);assert.equal(h.state().pendingDatabase,original);
 h.repair();
 assert.equal(h.state().persistError,null,'The authenticated actor must own its validation context before this automatic save');
 assert.equal(h.state().rootChanges,0,'A valid startup repair must not replace the root owned by a pending native save');
 assert.equal(w.db,original);assert.equal(h.state().pendingDatabase,w.db);assert.equal(h.state().nativeAdmissions,2);
 assert.equal(w.db.settings.accountingChartUnified292Reason,'تحميل النظام');
 assert(w.db.v12.accounts.some(row=>row.id==='1101-CASH'&&row.level===5));
 assert(w.db.v12.accounts.some(row=>row.id==='2103-PARTNERS'));
 assert.equal(w.db.v6AuditLog.length,1,'The actual V8 audit remains part of the verified repair');
 assert.equal(e.api.baseline(),h.baseline);assert.equal(w.__schoolNativeSavePending,true);
 h.originals();
});

test('accounting startup cannot authorize a substituted actor or waive the V9 root rollback',async t=>{
 const h=await scenario(t),{e,w,original}=h;
 assert.equal(await e.login(),true,e.elements.get('loginError').textContent);
 // No authentication boundary adopts this actor. The original context guard
 // and persistence rollback must still reject it before another native write.
 w.currentUser={...e.account,id:'SYNTHETIC-UNADOPTED-ACTOR730'};
 h.repair();
 assert.equal(h.state().persistError?.code,'LOCAL_VALIDATION_CONTEXT_REQUIRED');
 assert.equal(h.state().rootChanges,1);assert.notEqual(w.db,original);
 assert.equal(h.state().pendingDatabase,original);assert.notEqual(h.state().pendingDatabase,w.db);
 assert.equal(h.state().nativeAdmissions,1);assert.equal(w.__schoolNativeSavePending,true);
 h.originals();
});
