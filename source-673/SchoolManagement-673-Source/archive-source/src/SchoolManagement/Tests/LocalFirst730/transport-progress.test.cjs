'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/reliable-sync.js'),'utf8');
const endpoint='https://school.example/sync.php';
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};}
function host(){
 const events=[],timers=new Map();let sequence=0;
 const w={db:{settings:{syncUrl:endpoint,schoolCode:'SCH-AAAAAA',syncToken:'private-notification-secret'}},currentUser:{id:'manager'},__workspaceEpoch:1,__schoolNativeInstallationId:'installation-one',navigator:{onLine:true},document:{dispatchEvent:event=>events.push(event)}};
 class Event{constructor(type,init){this.type=type;this.detail=init.detail;}}
 const set=(fn,ms)=>{const id=++sequence;timers.set(id,{fn,ms});return id;},clear=id=>timers.delete(id);
 vm.runInNewContext(source,{window:w,TextEncoder,TextDecoder,Uint8Array,CustomEvent:Event,setTimeout:set,clearTimeout:clear,URL,btoa,atob});
 w.SchoolReliableSync.observe(endpoint,{ok:true,resumableSync:1});
 // Enable the production resumable branch without needing a hashing fixture.
 w.crypto={subtle:{}};
 return{w,api:w.SchoolReliableSync,events,timers,options:{setTimeout:set,clearTimeout:clear},messages:()=>events.filter(e=>e.type==='school-sync-progress')};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('transport progress retains its originating workspace and never serializes school data into diagnostics',async()=>{
 const h=host(),answer=deferred(),options={...h.options},keys=Reflect.ownKeys(options);
 const running=h.api.request(endpoint,{action:'pull',schoolId:'SCH-AAAAAA'},()=>answer.promise,options);
 await tick();assert.equal(h.messages().length,1);
 const event=h.messages()[0],state=h.events.find(e=>e.type==='school-sync-state'),context=event.syncContext730;
 assert.ok(context,'Every transport notification needs an originating activity context');
 assert.equal(typeof event.detail,'string','Keep the existing progress event interface');
 assert.equal(context.database,h.w.db);assert.equal(context.user,h.w.currentUser);assert.equal(context.epoch,1);
 assert.equal(context.installationId,'installation-one');assert.equal(context.endpoint,endpoint);assert.equal(context.schoolId,'SCH-AAAAAA');
 assert.equal(state.detail.context730,context);assert.equal(Object.hasOwn(context,'token'),false);
 assert.doesNotMatch(JSON.stringify(state.detail),/private-notification-secret|schoolCode|database/);
 assert.deepEqual(Reflect.ownKeys(options),keys,'Do not mutate caller options or retain context on them');
 answer.resolve({ok:true});await running;
 assert.equal(h.messages().length,2);assert.equal(h.messages()[1].syncContext730,context);
});
for(const field of ['database','user','epoch','installationId','endpoint','schoolId'])test('late '+field+' progress cannot repaint the current workspace',async()=>{
 const h=host(),answer=deferred(),running=h.api.request(endpoint,{action:'pull',schoolId:'SCH-AAAAAA'},()=>answer.promise,h.options);
 const outcome=running.then(value=>({value}),error=>({error}));await tick();const count=h.events.length;
 if(field==='database')h.w.db={settings:{...h.w.db.settings}};
 if(field==='user')h.w.currentUser={id:'other-manager'};
 if(field==='epoch')h.w.__workspaceEpoch++;
 if(field==='installationId')h.w.__schoolNativeInstallationId='installation-two';
 if(field==='endpoint')h.w.db.settings.syncUrl='https://other-school.example/sync.php';
 if(field==='schoolId')h.w.db.settings.schoolCode='SCH-BBBBBB';
 // A slow native response may still complete after the UI has changed context.
 answer.resolve({ok:true});const result=await outcome;
 if(['database','user','epoch','installationId'].includes(field))assert.equal(result.error?.code,'SESSION_CHANGED');
 assert.equal(h.events.length,count,'A late completion must not become a new-workspace notification');
});
test('slow and timed-out requests keep their real gate while suppressing progress after a school route change',async()=>{
 const h=host(),answer=deferred(),packet={action:'sync_push',schoolId:'SCH-AAAAAA'},running=h.api.boundedRaw(()=>answer.promise,endpoint,packet,h.options);
 const rejected=assert.rejects(running,{code:'SYNC_ACK_TIMEOUT'});await tick();
 h.w.db.settings.syncUrl='https://replacement.example/sync.php';
 for(const timer of [...h.timers.values()])timer.fn();await rejected;
 assert.equal(h.events.length,0,'Neither slow progress nor timeout belongs to the replacement route');
 let duplicateCalls=0;
 await assert.rejects(h.api.boundedRaw(()=>{duplicateCalls++;return{ok:true};},endpoint,packet,h.options),error=>error.code==='SYNC_ACK_TIMEOUT'&&error.details.pendingOnly===true);
 assert.equal(duplicateCalls,0,'A presentation fix must not resend an in-flight financial request');
 answer.resolve({ok:true});await tick();
});
test('retry notifications keep the original context across every backoff',async()=>{
 const h=host();let calls=0;
 await assert.rejects(h.api.retry(async()=>{calls++;throw Object.assign(Error('network unavailable'),{code:'NETWORK_ERROR'});},true,{...h.options,wait:async()=>{h.w.db.settings.schoolCode='SCH-BBBBBB';}}),{code:'NETWORK_ERROR'});
 assert.equal(calls,3);assert.equal(h.messages().length,1,'Later retry progress must not be attributed to the new school');
 assert.equal(h.messages()[0].syncContext730.schoolId,'SCH-AAAAAA');
});
test('presentation never creates an installation identity during retries or a rejected public request',async()=>{
 const h=host();delete h.w.__schoolNativeInstallationId;let generated=0,writes=0,wire=0;
 h.w.localStorage={getItem:()=>'',setItem:()=>{writes++;}};
 h.w.SchoolOfflineData={installationId:()=>{generated++;h.w.localStorage.setItem('school.v1393.installation.id','NEW-IDENTITY');return 'NEW-IDENTITY';}};
 await assert.rejects(h.api.retry(async()=>{throw Object.assign(Error('network unavailable'),{code:'NETWORK_ERROR'});},true,{wait:async()=>{}}),{code:'NETWORK_ERROR'});
 await assert.rejects(h.api.request(endpoint,{action:'account_route',schoolId:'SCH-AAAAAA',unexpected:true},async()=>{wire++;return{ok:true};}),{code:'DIRECTORY_PUBLIC_FIELDS_ONLY'});
 assert.equal(wire,0);assert.equal(generated,0);assert.equal(writes,0,'Only existing request/authentication paths may establish device identity');
 assert.equal(h.messages().length,2);assert.equal(h.messages()[0].syncContext730.installationId,'');
});
