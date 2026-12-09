'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness,Event,copy}=require('../AutoSync493/harness.cjs');
const pending=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
function context(h){const c=h.w.SchoolSyncProfileCore.config(h.w.db);return{database:h.w.db,user:h.w.currentUser,epoch:h.w.__workspaceEpoch,installationId:h.w.__schoolNativeInstallationId,endpoint:c.endpoint,schoolId:c.schoolId};}
function progress(h,message,owner){const e=new Event('school-sync-progress',{detail:message});if(owner)e.syncContext730=owner;h.doc.dispatchEvent(e);}
async function flight(h){const gate=pending();h.transport(()=>gate.promise);const done=h.api.run(true);await h.drain();assert.equal(h.requests.length,1);return{done,finish:()=>gate.resolve({ok:true,revision:1,schoolId:h.db.settings.schoolCode})};}
test('unowned idle progress cannot replace settled status or imply work',()=>{
 const h=harness();h.db.v12.tenant.status='حالة محفوظة';const before=JSON.stringify(h.db);
 progress(h,'جارٍ فحص تغييرات الخادم');
 assert.equal(h.db.v12.tenant.status,'حالة محفوظة');assert.equal(JSON.stringify(h.db),before);assert.notEqual(h.badge.dataset.syncState,'busy');
});
test('identical live progress is painted once while unique progress remains current',async()=>{
 const h=harness(),live=await flight(h);let paints=0;const original=h.badge.setAttribute;
 h.badge.setAttribute=function(k,v){if(k==='aria-label')paints++;return original.call(this,k,v);};
 progress(h,'جارٍ استقبال جزء مؤكد',context(h));await h.advance(200);
 for(let i=0;i<4;i++){progress(h,'جارٍ استقبال جزء مؤكد',context(h));await h.advance(250);}
 assert.equal(paints,1,'identical notifications do not repaint the same indicator');
 progress(h,'جارٍ استقبال الجزء التالي',context(h));await h.advance(200);assert.equal(h.doc.getElementById('schoolAutoSyncStatus').textContent,'جارٍ استقبال الجزء التالي');assert.notEqual(h.db.v12.tenant.status,'جارٍ استقبال الجزء التالي');
 live.finish();assert.equal(await live.done,true);
});
test('settled local commit retires transient save text without inventing a server ACK',async()=>{
 const h=harness({native:true}),gate=pending();h.api.pause();h.commitHook(()=>gate.promise);
 const done=h.api.commitLocal327(async()=>h.w.v139NativeSaveJson(JSON.stringify(h.db)));await h.drain();
 assert.equal(h.w.__schoolNativeSavePending,true);assert.match(h.doc.getElementById('schoolAutoSyncStatus').textContent,/جارٍ/);assert.doesNotMatch(String(h.db.v12.tenant.status||''),/جارٍ/);
 await h.advance(1000);gate.resolve();assert(await done);await h.advance(250);
 assert.equal(h.w.__schoolNativeSavePending,false);assert.equal(h.jobs.size,0);
 assert.equal(h.badge.dataset.syncState,'pending');assert.doesNotMatch(h.doc.getElementById('schoolAutoSyncStatus').textContent,/جارٍ|استكمال إقرارات/);
});
test('local durability progress never claims an active server confirmation',async()=>{
 const h=harness({native:true}),gate=pending(),messages=[];h.api.pause();h.commitHook(()=>gate.promise);
 h.doc.addEventListener('school-sync-progress',event=>messages.push(event.detail));
 const done=h.api.commitLocal327(async()=>h.w.v139NativeSaveJson(JSON.stringify(h.db)));await h.drain();await h.advance(1000);
 h.emit('document','school-native-save-progress',{seq:h.w.__schoolNativeSaveSeq,generation:h.w.__schoolNativeSaveGeneration,phase:'complete'});
 await h.advance(250);gate.resolve();assert(await done);await h.advance(250);
 assert(messages.length>=2);for(const message of messages)assert.doesNotMatch(message,/الخادم|المزامنة/);
 assert.equal(h.requests.length,0);assert.equal(h.badge.dataset.syncState,'pending');
});
test('a final repaint error cannot reject an accepted durable commit or strand its waiter',async()=>{
 const h=harness({native:true}),gate=pending();h.api.pause();h.commitHook(()=>gate.promise);
 const done=h.api.commitLocal327(async()=>h.w.v139NativeSaveJson(JSON.stringify(h.db)));await h.drain();await h.advance(1000);
 const set=h.badge.setAttribute;let failedPaints=0;
 h.badge.setAttribute=function(key,value){if(key==='aria-label'&&String(value).startsWith('بانتظار')){failedPaints++;throw Object.assign(Error('Synthetic final presentation failure730'),{code:'SYNTHETIC_PAINT730'});}return set.call(this,key,value);};
 gate.resolve();const proof=await done;assert(proof);assert.equal(failedPaints,1);assert.equal(h.w.__schoolNativeSavePending,false);assert.equal(h.w.__schoolNativeSaveFailed,false);
 assert.equal(proof.generation,h.w.__schoolNativeSaveAck.generation);assert.equal(proof.sequence,h.w.__schoolNativeSaveAck.seq);
 await h.api.waitForIdle465();assert.equal(h.jobs.size,0);h.badge.setAttribute=set;
});
test('progress captured in a departed epoch cannot overwrite a current real flight',async()=>{
 const h=harness(),old=context(h);h.w.__workspaceEpoch='CURRENT730';const live=await flight(h);
 const before=h.db.v12.tenant.status;progress(h,'جارٍ استقبال نسخة الجلسة السابقة',old);await h.advance(250);
 assert.equal(h.db.v12.tenant.status,before);live.finish();assert.equal(await live.done,true);
});
test('unowned progress cannot hide the last real error or change rejected originals',async()=>{
 const h=harness();h.db._localSyncAck317={operations:[{operationId:'ORIGINAL730',payloadHash:'a'.repeat(64),status:'Rejected'}],groups:[],history:[]};
 h.transport(async()=>{throw Object.assign(Error('Synthetic server rejection730'),{code:'SERVER_UNAVAILABLE'});});
 assert.equal(await h.api.run(true),false);const original=JSON.stringify(h.db._localSyncAck317),diagnostic=copy(h.db.v12.tenant.lastDiagnostic),message=h.db.v12.tenant.status;
 progress(h,'جارٍ حفظ العمليات');await h.advance(250);
 assert.equal(h.db.v12.tenant.status,message);assert.deepEqual(copy(h.db.v12.tenant.lastDiagnostic),diagnostic);assert.equal(JSON.stringify(h.db._localSyncAck317),original);assert.equal(h.badge.dataset.syncState,'problem');
});
test('late progress after authenticated completion cannot resurrect a transfer',async()=>{
 const h=harness(),live=await flight(h),owner=context(h);progress(h,'جارٍ استقبال التغييرات',owner);live.finish();assert.equal(await live.done,true);const message=h.db.v12.tenant.status;
 progress(h,'جارٍ استقبال التغييرات',owner);await h.advance(250);
 assert.equal(h.db.v12.tenant.status,message);assert.equal(h.badge.dataset.syncState,'synced');assert.doesNotMatch(h.doc.getElementById('schoolAutoSyncStatus').textContent,/جارٍ/);
});
test('a durable foreground snapshot during live progress stores only settled metadata',async()=>{
 const h=harness({native:true});h.db.v12.tenant.status='حالة مستقرة محفوظة';const live=await flight(h);
 progress(h,'جارٍ نقل نسخة ضخمة إلى الخادم',context(h));await h.advance(200);
 const proof=await h.api.commitLocal327(async()=>h.w.v139NativeSaveJson(JSON.stringify(h.db)));assert(proof);
 assert.equal(h.writes.at(-1).v12.tenant.status,'حالة مستقرة محفوظة');
 assert.equal(JSON.stringify(h.writes.at(-1)).includes('syncContext730'),false);
 const reopened=harness({native:true,remember:false});reopened.w.db=copy(h.writes.at(-1));reopened.w.currentUser=reopened.w.db.users[0];reopened.api.refreshIndicator328();
 assert.equal(reopened.badge.dataset.syncState,'pending');assert.doesNotMatch(reopened.badge.title,/جارٍ/);
 live.finish();assert.equal(await live.done,true);
});
test('nested activity phases end independently and zero pending is not a verified ACK',()=>{
 const h=harness(),outer=h.api.beginActivity730('preparing'),inner=h.api.beginActivity730('receiving');
 assert.match(h.badge.title,/استقبال/);assert.equal(h.api.endActivity730(inner),true);assert.match(h.badge.title,/تجهيز/);
 assert.equal(h.api.endActivity730(inner),false);assert.equal(h.badge.dataset.syncState,'busy');
 assert.equal(h.api.endActivity730(outer),true);assert.equal(h.badge.dataset.syncState,'pending');
});
test('quiet checks preserve only an already verified durable idle checkpoint',async()=>{
 const h=harness({native:true});const unknown=h.api.beginActivity730('checking',{quiet:true});assert.equal(h.badge.dataset.syncState,'busy');h.api.endActivity730(unknown);
 assert.equal(await h.api.run(),true);const quiet=h.api.beginActivity730('checking',{quiet:true});assert.equal(h.badge.dataset.syncState,'synced');
 const receive=h.api.beginActivity730('receiving');assert.equal(h.badge.dataset.syncState,'busy');h.api.endActivity730(receive);assert.equal(h.badge.dataset.syncState,'synced');
 h.w.__schoolNativeSaveAck={ok:true,current:false,generation:0,seq:0};h.api.refreshIndicator328();assert.notEqual(h.badge.dataset.syncState,'synced');h.api.endActivity730(quiet);assert.equal(h.badge.dataset.syncState,'pending');
});
for(const field of ['database','user','epoch','installationId','endpoint','schoolId'])test('progress rejects a stale '+field+' even during another current activity',()=>{
 const h=harness(),token=h.api.beginActivity730('checking'),owner=context(h);
 owner[field]=typeof owner[field]==='object'?{}:'previous-730';
 const before=JSON.stringify(h.db);progress(h,'رسالة لا تخص العملية الحالية',owner);
 assert.equal(JSON.stringify(h.db),before);assert.notEqual(h.doc.getElementById('schoolAutoSyncStatus')?.textContent,'رسالة لا تخص العملية الحالية');h.api.endActivity730(token);
});
test('ending an owner drops queued progress and never ends a newer session activity',async()=>{
 const h=harness();h.api.pause();const old=h.api.beginActivity730('sending');progress(h,'جزء أول');progress(h,'جزء مؤجل');
 h.w.__workspaceEpoch='NEW730';const fresh=h.api.beginActivity730('receiving');h.emit('document','school:session');h.api.endActivity730(old);await h.advance(200);
 assert.equal(h.badge.dataset.syncState,'busy');assert.match(h.badge.title,/استقبال/);assert.notEqual(h.doc.getElementById('schoolAutoSyncStatus')?.textContent,'جزء مؤجل');
 h.api.endActivity730(fresh);assert.equal(h.badge.dataset.syncState,'pending');
});
test('a native durability failure cannot be hidden by current progress',()=>{
 const h=harness({native:true}),token=h.api.beginActivity730('receiving');h.w.__schoolNativeSaveFailed=true;
 progress(h,'العمل محفوظ محليًا');assert.equal(h.badge.dataset.syncState,'problem');assert.match(h.doc.getElementById('schoolAutoSyncStatus').textContent,/لم يتأكد الحفظ/);h.api.endActivity730(token);
});
test('presentation does not invoke the mutating legacy device identity fallback',()=>{
 const h=harness();h.w.__schoolNativeInstallationId='';h.w.SchoolOfflineData=undefined;let calls=0;
 h.w.v1392DeviceCode=()=>{calls++;h.db.settings.changedByLegacyIdentity=true;h.w.localStorage.setItem('legacy-device-write','unexpected');return 'LEGACY730';};
 const database=JSON.stringify(h.db),storage=JSON.stringify([...h.storage]);const token=h.api.beginActivity730('checking');
 progress(h,'جارٍ فحص حقيقي',context(h));assert.equal(h.doc.getElementById('schoolAutoSyncStatus').textContent,'جارٍ فحص حقيقي');h.api.endActivity730(token);
 assert.equal(calls,0);assert.equal(JSON.stringify(h.db),database);assert.equal(JSON.stringify([...h.storage]),storage);
});
test('a quiet verified check cannot hide a local commit before native dispatch',async()=>{
 const h=harness({native:true});assert.equal(await h.api.run(),true);h.w.__schoolNativeSavePending=false;const quiet=h.api.beginActivity730('checking',{quiet:true}),gate=pending();
 const save=h.api.commitLocal327(()=>gate.promise);await h.drain();assert.equal(h.w.__schoolNativeSavePending,false);h.api.refreshIndicator328();assert.equal(h.badge.dataset.syncState,'busy');assert.match(h.badge.title,/الحفظ/);
 gate.resolve(false);await assert.rejects(save,/لم تقبل خدمة الجهاز/);h.api.endActivity730(quiet);
});
test('presentation never calls an installation getter that would create durable identity',()=>{
 const h=harness();h.w.__schoolNativeInstallationId='';let getters=0,writes=0;
 const set=h.w.localStorage.setItem;h.w.localStorage.setItem=(key,value)=>{writes++;set(key,value);};
 h.w.SchoolOfflineData.installationId=()=>{getters++;let id=h.w.localStorage.getItem('school.v1393.installation.id');if(!id){id='APP-SYNTHETIC-GENERATED730';h.w.localStorage.setItem('school.v1393.installation.id',id);}return id;};
 const before=JSON.stringify(h.db),activity=h.api.beginActivity730('checking');progress(h,'فحص بملكية قائمة',context(h));h.api.endActivity730(activity);
 assert.equal(getters,0);assert.equal(writes,0);assert.equal(h.w.localStorage.getItem('school.v1393.installation.id'),null);assert.equal(JSON.stringify(h.db),before);
 h.storage.set('school.v1393.installation.id',' APP-EXISTING730 ');const stored=h.api.beginActivity730('checking');
 assert.equal(stored.context.installationId,'APP-EXISTING730');h.api.endActivity730(stored);assert.equal(getters,0);assert.equal(writes,0);
});
