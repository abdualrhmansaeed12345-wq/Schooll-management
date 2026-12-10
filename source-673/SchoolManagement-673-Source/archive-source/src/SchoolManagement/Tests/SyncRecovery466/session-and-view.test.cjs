'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),read=n=>fs.readFileSync(path.join(raw,n),'utf8');
const Delta=require('../../Resources/Raw/operation-delta250.js'),ERP=require('../../Resources/Raw/erp-core.js'),Connection=require('../../Resources/Raw/school-connection-core.js');
const copy=structuredClone;
async function until(predicate){for(let i=0;i<150;i++){if(predicate())return;await Promise.resolve();}assert(predicate(),'actual asynchronous coordinator reached the requested barrier');}
function events(){const listeners=new Map(),seen=[];return{seen,addEventListener(n,f){listeners.set(n,[...(listeners.get(n)||[]),f]);},dispatchEvent(e){seen.push(e);for(const f of listeners.get(e.type)||[])f(e);return true;}};}
class Event{constructor(type,options={}){this.type=type;this.detail=options.detail;}}
function timers(){let serial=0;const jobs=new Map();return{jobs,setTimeout(f,ms){const id=++serial;jobs.set(id,{f,ms});return id;},clearTimeout(id){jobs.delete(id);},flush(ms){for(const [id,t]of [...jobs])if(t.ms===ms){jobs.delete(id);t.f();}}};}
function admin(){
 const clock=timers(),els=new Map(),storage=new Map(),requests=[],user={id:'ADM466',username:'manager466',role:'admin',active:true};
 const db={settings:{schoolCode:'SCH-SYNTHETIC466-A',syncUrl:'https://fixture.invalid/api/sync'},users:[user],students:[],years:[],v12:{tenant:{registered:true,revision:1}}};
 const d={...events(),readyState:'loading',hidden:false,getElementById:id=>els.get(id)||null,querySelector:()=>null,body:{appendChild:e=>els.set(e.id,e)},createElement:()=>({style:{},dataset:{},setAttribute(){},querySelector(){return null;},appendChild(){}})};
 const w={...events(),db,currentUser:user,navigator:{onLine:true},__schoolNativeHost:true,__schoolDesktopHost:true,__v113SessionPassword:'SyntheticOnly466',SchoolDelta250:Delta,scheduler:{postTask:async f=>f()},SchoolSyncProfileCore:{config:x=>({endpoint:x.settings.syncUrl,schoolId:x.settings.schoolCode,token:'SyntheticToken466'}),schoolValid:()=>true,assertResponse(){}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)}};
 vm.runInNewContext(read('admin-auto-sync.js'),{window:w,document:d,Date,performance,structuredClone,console,setTimeout:clock.setTimeout,clearTimeout:clock.clearTimeout,setInterval:()=>0,clearInterval(){}});
 const api=w.SchoolAutoSync,remember=()=>api.rememberLogin(copy(w.db),1,{endpoint:w.db.settings.syncUrl,schoolId:w.db.settings.schoolCode});remember();
 const replace=(mode='school')=>{if(mode==='school'){w.db=copy(db);w.db.settings.schoolCode='SCH-SYNTHETIC466-B';w.currentUser=w.db.users[0];}else{w.currentUser={...user,id:'NEWADM466',username:'newmanager466'};w.db.users=[w.currentUser];}remember();};
 w.v1392SyncRequest=async(action,payload)=>{requests.push({action,payload});return{ok:true,revision:1,schoolId:w.db.settings.schoolCode};};
 return{w,db,user,api,clock,requests,replace};
}
for(const [code,mode]of [['SCHOOL_TOKEN_INVALID','school'],['ADMIN_KEY_REQUIRED','account'],['NETWORK_TIMEOUT','school']])test('late '+code+' from the old '+mode+' cannot pause or delay the current administrator',async()=>{
 const h=admin();let reject;h.w.v1392SyncRequest=()=>new Promise((_r,j)=>reject=j);const old=h.api.run();await until(()=>reject);h.replace(mode);const current=h.w.db,before=JSON.stringify(current);reject(Object.assign(Error('Synthetic old request failure'),{code}));assert.equal(await old,false);
 assert.equal(h.api.state().paused,false);assert.equal(h.api.state().nextAttempt,0);assert.equal(JSON.stringify(current),before);
 h.w.v1392SyncRequest=async()=>({ok:true,schoolId:current.settings.schoolCode,revision:1});assert.equal(await h.api.run(),true,'the new account/school can sync immediately');
});
test('current administrator authentication failures still pause and current network failures retain backoff',async()=>{
 for(const code of ['SCHOOL_TOKEN_INVALID','ADMIN_KEY_REQUIRED','NETWORK_TIMEOUT']){const h=admin();h.w.v1392SyncRequest=async()=>{throw Object.assign(Error('Synthetic current failure'),{code});};assert.equal(await h.api.run(),false);if(code==='NETWORK_TIMEOUT'){assert.equal(h.api.state().paused,false);assert(h.api.state().nextAttempt>Date.now());}else assert.equal(h.api.state().paused,true);}
});
function office(){
 const clock=timers(),docEvents=events(),windowEvents=events(),writes=[],requests=[],status={textContent:''};let commits=0,commit=async()=>true,transport;
 const user={id:'OFF466',username:'office466',role:'employee',active:true,officePermissions:{students:{view:true,edit:true}}};
 const db={settings:{schoolCode:'SCH-OFFICE466',syncUrl:'https://fixture.invalid/api/sync',academicYearId:1,offlineAccount:{schoolId:'SCH-OFFICE466',endpoint:'https://fixture.invalid/api/sync',userId:user.id,username:user.username,installationId:'SYNTHETIC-DEVICE466'}},users:[user],students:[{id:'S1',name:'Original synthetic pupil'}],v12:{scopedBootstrap:true,tenant:{schoolId:'SCH-OFFICE466',revision:1},portalQueue:[]}};ERP.init(db);
 const d={...docEvents,readyState:'loading',hidden:false,activeElement:null,getElementById:id=>id==='officeSyncStatus'?status:null,querySelectorAll:()=>[]};
 const w={...windowEvents,db,currentUser:user,SchoolErpCore:ERP,SchoolDelta250:Delta,SchoolConnectionCore:Connection,__workspaceEpoch:'SYNTHETIC466',__schoolNativeInstallationId:'SYNTHETIC-DEVICE466',__schoolNativeHost:true,__schoolDesktopHost:true,SchoolOfflineData:{committed:async()=>{commits++;return commit(commits);}},v139NativeSaveJson:json=>{writes.push(JSON.parse(json));return true;},v1392SyncRequest:async(action,payload)=>{requests.push({action,payload:copy(payload)});return transport(action,payload);},scrollX:0,scrollY:0,scrollTo(){}};
 const context=vm.createContext({window:w,document:d,navigator:{onLine:true},localStorage:{getItem:()=>null},structuredClone,crypto:crypto.webcrypto,Uint32Array,CustomEvent:Event,Date,URL,console,setTimeout:clock.setTimeout,clearTimeout:clock.clearTimeout,setInterval:()=>0,getComputedStyle:()=>({visibility:'visible'})});
 vm.runInContext(read('office-sync.js'),context);const api=w.SchoolOfficeSync;api.downloaded(user);
 function response(name='Received synthetic pupil',payload=requests.at(-1)?.payload){const database=copy(db);database.students[0].name=name;delete database.settings.officeBaseline;delete database.settings.officePending;return{ok:true,schoolId:db.settings.schoolCode,revision:2,database,viewMode349:'full',viewHash349:'a'.repeat(64),officeOperations403Version:1,officeConditional403Version:1,requestId:payload?.requestId||'',acknowledged:payload?.requestId?[payload.requestId]:[]};}
 transport=async(_a,p)=>response(undefined,p);
 return{w,d,db,user,api,clock,status,writes,requests,context,response,applied:()=>docEvents.seen.filter(e=>e.type==='school-sync-applied'),commit:fn=>commit=fn,transport:fn=>transport=fn,commits:()=>commits,loadRefresh:()=>vm.runInContext(read('synced-view-refresh-248.js'),context)};
}
test('office receive publishes the existing refresh event only after its native checkpoint is committed',async()=>{
 const h=office();let release;h.commit(n=>n===2?new Promise(r=>release=r):true);const live=h.api.run();await until(()=>release);assert.equal(h.db.students[0].name,'Received synthetic pupil');assert.equal(h.applied().length,0);release(true);assert.equal(await live,true);assert.equal(h.applied().length,1);assert.equal(h.applied()[0].detail.businessChanged,true);assert.equal(h.applied()[0].detail.revision,2);
});
test('unchanged office full responses and conditional polls do not redraw the saved view',async()=>{
 const h=office();h.transport(async(_a,p)=>h.response('Original synthetic pupil',p));assert.equal(await h.api.run(),true);assert.equal(h.applied().length,0);
 h.transport(async()=>({ok:true,schoolId:'SCH-OFFICE466',revision:2,viewMode349:'unchanged',viewHash349:'a'.repeat(64),viewFrom349:'a'.repeat(64),officeOperations403Version:1,officeConditional403Version:1}));assert.equal(await h.api.run(),true);assert.equal(h.applied().length,0);
});
test('a failed native office checkpoint emits no accepted-view event and retains the exact pending request',async()=>{
 const h=office();h.db.students[0].name='Locally changed pupil';h.commit(n=>{if(n===3)throw Error('Synthetic local checkpoint failure');return true;});assert.equal(await h.api.run(),false);assert.equal(h.applied().length,0);const sent=h.requests[0].payload;assert.equal(h.db.settings.officePending.requestId,sent.requestId);assert.deepEqual(JSON.parse(JSON.stringify(h.db.settings.officePending.changes)),sent.changes);assert.doesNotMatch(h.status.textContent,/تمت مزامنة القسم/);
});
test('switching school during an office checkpoint cannot refresh the new school from an old callback',async()=>{
 const h=office();let release;h.commit(n=>n===2?new Promise(r=>release=r):true);const live=h.api.run();await until(()=>release);h.w.db={settings:{schoolCode:'SCH-OTHER466'},students:[{id:'OTHER',name:'Other school'}]};h.w.currentUser={id:'OTHER',username:'other',role:'employee',active:true};const exact=JSON.stringify(h.w.db);release(true);assert.equal(await live,false);assert.equal(h.applied().length,0);assert.equal(JSON.stringify(h.w.db),exact);
});
test('an office receive refreshes read-only lists after leaving an editor, preserving focus until then',async()=>{
 const h=office();let refreshed=0;h.w.SchoolWorkspace={refreshSyncedLists:()=>{refreshed++;assert.equal(h.w.db.students[0].name,'Received synthetic pupil');return true;}};h.loadRefresh();h.d.activeElement={matches:()=>true};assert.equal(await h.api.run(),true);h.clock.flush(180);h.clock.flush(0);assert.equal(refreshed,0);assert.equal(h.w.SchoolSyncedViewRefresh.pending(),true);
 h.d.activeElement=null;h.d.dispatchEvent(new Event('focusout'));h.clock.flush(180);for(let i=0;i<8&&h.w.SchoolSyncedViewRefresh.pending();i++)h.clock.flush(0);assert.equal(refreshed,1);assert.equal(h.w.SchoolSyncedViewRefresh.pending(),false);
});
test('new edits made during office receive remain pending and the status does not claim complete synchronization',async()=>{
 const h=office();let release;h.transport(()=>new Promise(r=>release=r));const live=h.api.run();await until(()=>release);h.db.students[0].name='New edit while request was in flight';release(h.response());assert.equal(await live,true);assert.equal(h.db.students[0].name,'New edit while request was in flight');assert.match(h.status.textContent,/بانتظار المزامنة/);assert.doesNotMatch(h.status.textContent,/البيانات محدثة/);assert([...h.clock.jobs.values()].some(t=>t.ms===250));
});

test('conditional idle poll reuses the validated cached school without copying the whole projection', async()=>{
 const h=office();
 assert.equal(await h.api.run(),true);
 let schoolCopies=0;
 h.context.structuredClone=value=>{if(value?.settings&&Array.isArray(value.users))schoolCopies++;return copy(value)};
 h.transport(async()=>({ok:true,schoolId:'SCH-OFFICE466',revision:2,viewMode349:'unchanged',viewHash349:'a'.repeat(64),viewFrom349:'a'.repeat(64),officeOperations403Version:1,officeConditional403Version:1}));
 assert.equal(await h.api.run(),true);
 assert.equal(schoolCopies,0);
});

test('a sync requested by the newly opened office session runs after the previous response settles',async()=>{
 const h=office();let finish;
 h.transport(()=>new Promise(r=>finish=r));
 const old=h.api.run();await until(()=>finish);
 const oldResponse=h.response();
 h.w.db=copy(h.db);h.w.currentUser=h.w.db.users[0];h.w.__workspaceEpoch='new-session';
 const next=h.api.run(true);
 h.transport(async()=>h.response('New session projection'));
 finish(oldResponse);
 assert.equal(await old,false);assert.equal(await next,true);
 assert.equal(h.requests.length,2);assert.equal(h.w.db.students[0].name,'New session projection');
});

test('a finance-only accountant keeps supplier edits made while a receive is in flight',async()=>{
 const h=office();Object.assign(h.user,{role:'accountant',officePermissions:{finance:{view:true},books:{view:false}}});
 h.db.suppliers=[{id:'supplier',name:'Before'}];h.api.downloaded(h.user);
 let finish;h.transport(()=>new Promise(r=>finish=r));
 const sync=h.api.run();await until(()=>finish);const reply=h.response();
 h.db.suppliers[0].name='Updated locally';finish(reply);
 assert.equal(await sync,true);assert.equal(h.db.suppliers[0].name,'Updated locally');
 assert.equal(h.db.settings.officeBaseline.suppliers[0].name,'Before');
});
