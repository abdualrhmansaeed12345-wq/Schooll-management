'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path'),vm=require('node:vm');
const root=process.env.SCHOOL_OFFICE453_ROOT||p.resolve(__dirname,'../..'),source=fs.readFileSync(process.env.SCHOOL_OFFICE453_PATH||p.join(root,'Resources/Raw/office-sync.js'),'utf8');
const ERP=require(p.join(root,'Resources/Raw/erp-core.js')),Connection=require(p.join(root,'Resources/Raw/school-connection-core.js'));
function harness(endpoint,actor={}){
 const listeners=new Map(),intervals=[],timers=new Map(),events=[],writes=[],requests=[],storage=new Map();let seq=0,transport=async()=>{throw Object.assign(Error('Synthetic network failure'),{code:'NETWORK_ERROR'});};
 const user={id:'OFFICE453',username:'synthetic-office453',role:'employee',active:true,...actor};
 const pending={requestId:'O-EXACT453',changes:[{table:'students',id:'S453',before:null,after:{id:'S453',name:'Synthetic student'}}],snapshot:{students:[{id:'S453',name:'Synthetic student'}]},owner403:{schoolId:'SCH-OFFICE453',userId:user.id}};
 const db={settings:{officeScoped:true,schoolCode:'SCH-OFFICE453',syncUrl:endpoint,officeBaseline:{students:[{id:'S453',name:'Synthetic student'}]},officePending:pending},students:[{id:'S453',name:'Synthetic student'}],users:[user],v12:{tenant:{schoolId:'SCH-OFFICE453',revision:3},portalQueue:[]}};
 const status={textContent:''},document={hidden:false,getElementById:id=>id==='officeSyncStatus'?status:null,addEventListener(){}};
 const w={db,currentUser:user,SchoolErpCore:ERP,SchoolConnectionCore:Connection,SchoolRolePermissions292Core:{template:(_db,role)=>String(role).startsWith('role250')?{id:role,active:true}:null},__workspaceEpoch:'QA453',__schoolNativeInstallationId:'QA-INSTALL453',__schoolNativeHost:true,SchoolOfflineData:{committed:async()=>{writes.push('commit');return true;}},v139NativeSaveJson:json=>{writes.push(json);return true;},v1392SyncRequest:async(action,payload)=>{requests.push({action,payload});return transport(action,payload);},dispatchEvent:event=>events.push(event),addEventListener:(name,handler)=>listeners.set(name,handler)};
 const localStorage={getItem:key=>storage.get(key)||null,setItem:(key,value)=>{writes.push({key,value});storage.set(key,String(value));}},setTimeout=fn=>{const id=++seq;timers.set(id,fn);return id;},clearTimeout=id=>timers.delete(id);
 const context={window:w,document,localStorage,navigator:{onLine:true},console,URL,Date,JSON,Object,Map,Set,Promise,Error,structuredClone,Uint32Array,crypto:require('node:crypto').webcrypto,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},setTimeout,clearTimeout,setInterval:fn=>{intervals.push(fn);return intervals.length;}};
 vm.runInNewContext(source,context,{filename:'actual-office-sync.js'});
 return{online:()=>listeners.get('online')(),w,db,user,pending,status,events,writes,requests,intervals,timers,transport:fn=>{transport=fn;},tick:()=>intervals.forEach(fn=>fn())};
}
for(const endpoint of ['', 'http://school.invalid/api/sync', 'not a valid endpoint', 'https://user:secret@school.invalid/api/sync'])test('invalid connection remains local without an unhandled timer error: '+(endpoint||'(empty)'),async()=>{
 const h=harness(endpoint),before=JSON.stringify(h.db),exact=JSON.stringify(h.pending);assert.doesNotThrow(()=>h.tick());const result=h.w.SchoolOfficeSync.run(true);assert.equal(typeof result?.then,'function');assert.equal(await result,false);assert.equal(h.requests.length,0);assert.equal(h.writes.length,0);assert.equal(JSON.stringify(h.db),before);assert.equal(JSON.stringify(h.db.settings.officePending),exact);assert.match(h.status.textContent,/لم تكتمل المزامنة/);assert.doesNotMatch(h.status.textContent,/تمت مزامنة القسم/);
 const count=h.events.length;for(let i=0;i<5;i++)assert.doesNotThrow(()=>h.tick());assert.equal(h.events.length,count,'An invalid unchanged connection must not emit a repeated failure every second');assert.equal(h.w.currentUser,h.user);
});
test('correcting an invalid endpoint retries the unchanged pending operation through the existing transport',async()=>{
 const h=harness('bad://address');assert.equal(await h.w.SchoolOfficeSync.run(true),false);const exact=JSON.stringify(h.pending);h.db.settings.syncUrl='https://school.invalid/api/sync';assert.equal(await h.w.SchoolOfficeSync.run(true),false);assert.equal(h.requests.length,1);assert.equal(h.requests[0].action,'office_sync');assert.equal(h.requests[0].payload.requestId,'O-EXACT453');assert.deepEqual(JSON.parse(JSON.stringify(h.requests[0].payload.changes)),JSON.parse(exact).changes);assert.equal(JSON.stringify(h.db.settings.officePending),exact);assert.match(h.status.textContent,/Synthetic network failure/);
});
for(const actor of [{role:'role250-synthetic',disabled:true},{role:'role250-synthetic',accountStatus:'disabled'},{role:'role250-synthetic',blockedUntil:'2099-01-01T00:00:00Z'},{role:'employee',active:false},{role:'employee',deletedAt:'2026-01-01'}])test('unavailable actor cannot start or schedule department sync: '+JSON.stringify(actor),async()=>{
 const h=harness('',actor),before=JSON.stringify(h.db);assert.equal(await h.w.SchoolOfficeSync.run(true),false);h.w.SchoolOfficeSync.saved();h.tick();assert.equal(h.requests.length,0);assert.equal(h.writes.length,0);assert.equal(h.timers.size,0);assert.equal(JSON.stringify(h.db),before);
});
test('late transport failure after endpoint replacement does not overwrite the new session status or pending record',async()=>{
 const h=harness('https://school.invalid/api/sync');let reject;h.transport(()=>new Promise((_r,j)=>{reject=j;}));const pending=h.w.SchoolOfficeSync.run(true);for(let i=0;i<10&&!reject;i++)await Promise.resolve();assert(reject);const exact=JSON.stringify(h.db.settings.officePending);h.db.settings.syncUrl='invalid changed endpoint';h.status.textContent='Synthetic newer context status';reject(Object.assign(Error('Synthetic old request failed'),{code:'NETWORK_ERROR'}));assert.equal(await pending,false);assert.equal(h.status.textContent,'Synthetic newer context status');assert.equal(JSON.stringify(h.db.settings.officePending),exact);assert.equal(h.w.currentUser,h.user);assert.doesNotThrow(()=>h.tick());
});

for(const error of [
 {details:{httpStatus:429}},{details:{pendingOnly:true}},{status:408},{status:429},{code:'HTTP_429'},{details:{retryable:true}},
 {message:'net_io_readfailure'}
])test('a temporary interruption schedules the same office request '+JSON.stringify(error),async()=>{
 const h=harness('https://school.invalid/api/sync'),original=JSON.stringify(h.pending);
 h.transport(async()=>{throw Object.assign(Error('تعذّر إكمال الطلب'),error);});
 assert.equal(await h.w.SchoolOfficeSync.run(true),false);
 assert.equal(h.timers.size,1);
 h.online();
 const retry=[...h.timers.values()][0];retry();
 await h.w.SchoolOfficeSync.run();
 assert.equal(h.requests.length,2);
 assert.equal(h.requests[1].payload.requestId,h.requests[0].payload.requestId);
 assert.deepEqual(h.requests[1].payload.changes,h.requests[0].payload.changes);
 assert.equal(JSON.stringify(h.db.settings.officePending),original);
});

for(const error of [
 {code:'NETWORK_ERROR',details:{retryable:false}},
 {code:'HTTP_503',retryable:false},
 {status:403,message:'connection failed'},{details:{httpStatus:403},message:'connection failed'},{code:'HTTP_403',message:'connection failed'},
 {details:{code:'BUSINESS_RULE_REJECTED',retryable:true}}
])test('a definitive refusal stays paused on reconnect '+JSON.stringify(error),async()=>{
 const h=harness('https://school.invalid/api/sync'),original=JSON.stringify(h.pending);
 h.transport(async()=>{throw Object.assign(Error('تعذّر إكمال الطلب'),error);});
 await h.w.SchoolOfficeSync.run(true);h.online();h.tick();
 assert.equal(h.timers.size,0);
 assert.equal(h.requests.length,1);
 assert.equal(JSON.stringify(h.db.settings.officePending),original);
});
test('an invalid endpoint stays paused until the connection settings change',async()=>{
 const h=harness('invalid endpoint');
 await h.w.SchoolOfficeSync.run(true);h.online();h.tick();
 assert.equal(h.timers.size,0);
 h.db.settings.syncUrl='https://school.invalid/api/sync';h.tick();
 await h.w.SchoolOfficeSync.run();
 assert.equal(h.requests.length,1);
 assert.equal(h.requests[0].payload.requestId,h.pending.requestId);
});
