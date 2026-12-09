'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/reliable-sync.js'),'utf8');
function fixture(){
 const user={id:'USER476',username:'manager476',role:'admin'},database={settings:{schoolCode:'SCH-SYNTHETIC476'}};
 const w={db:database,currentUser:user,__workspaceEpoch:'EPOCH476',__schoolNativeInstallationId:'DEVICE-SYNTHETIC476',navigator:{onLine:true},SchoolSyncEndpoint:{normalize:x=>x}};
 const context=vm.createContext({window:w,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout});
 vm.runInContext(source,context,{filename:'reliable-sync.js'});
 const packet=action=>({action,schoolId:'SCH-SYNTHETIC476',username:'manager476',deviceId:'DEVICE-SYNTHETIC476',operationIds:['IMMUTABLE476'],after:7});
 return{w,api:w.SchoolReliableSync,packet,endpoint:'https://fixture.invalid/api/sync'};
}
async function until(predicate){for(let n=0;n<100;n++){if(predicate())return;await Promise.resolve();}assert.ok(predicate(),'asynchronous fixture reached expected point');}
test('concurrent sync requests share one capability probe and both reach their own endpoint operation',async()=>{
 const h=fixture(),calls=[];let releaseHealth;
 const raw=async(_endpoint,packet)=>{calls.push(packet.action);if(packet.action==='health')return new Promise(resolve=>{releaseHealth=()=>resolve({ok:true,resumableSync:0});});return{ok:true,schoolId:packet.schoolId,action:packet.action};};
 const first=h.api.request(h.endpoint,h.packet('sync_status'),raw);
 await until(()=>releaseHealth);
 const second=h.api.request(h.endpoint,h.packet('sync_pull'),raw);
 const results=Promise.allSettled([first,second]);
 releaseHealth();
 const settled=await results;
 assert.equal(settled.filter(x=>x.status==='fulfilled').length,2,JSON.stringify(settled.map(x=>({status:x.status,code:x.reason?.code}))));
 assert.equal(calls.filter(x=>x==='health').length,1);
 assert.equal(calls.filter(x=>x==='sync_status').length,1);
 assert.equal(calls.filter(x=>x==='sync_pull').length,1);
});
test('a shared permanent health refusal remains its real error and the next attempt can recover',async()=>{
 const h=fixture();let rejectHealth,healthCalls=0;
 const refusal=Object.assign(Error('Synthetic TLS refusal'),{code:'TLS_CERTIFICATE_REJECTED'});
 const raw=async(_endpoint,packet)=>{if(packet.action==='health'){healthCalls++;if(healthCalls===1)return new Promise((_resolve,reject)=>rejectHealth=reject);return{ok:true,resumableSync:0};}return{ok:true,schoolId:packet.schoolId};};
 const first=h.api.request(h.endpoint,h.packet('sync_status'),raw);await until(()=>rejectHealth);
 const second=h.api.request(h.endpoint,h.packet('sync_pull'),raw),results=Promise.allSettled([first,second]);
 rejectHealth(refusal);const settled=await results;
 assert.deepEqual(settled.map(x=>x.status==='rejected'?x.reason.code:'unexpected-success'),['TLS_CERTIFICATE_REJECTED','TLS_CERTIFICATE_REJECTED']);
 const recovery=await h.api.request(h.endpoint,h.packet('sync_status'),raw);
 assert.equal(recovery.ok,true);assert.equal(healthCalls,2);
});
test('an account change during the shared probe prevents every previous-session write',async()=>{
 const h=fixture(),sent=[];let releaseHealth;
 const raw=async(_endpoint,packet)=>{if(packet.action==='health')return new Promise(resolve=>releaseHealth=()=>resolve({ok:true,resumableSync:0}));sent.push(packet);return{ok:true};};
 const first=h.api.request(h.endpoint,h.packet('sync_status'),raw);await until(()=>releaseHealth);
 const second=h.api.request(h.endpoint,h.packet('sync_push'),raw),results=Promise.allSettled([first,second]);
 h.w.currentUser={id:'OTHER476',username:'other476'};h.w.__workspaceEpoch='OTHER476';
 releaseHealth();const settled=await results;
 assert.deepEqual(settled.map(x=>x.status==='rejected'?x.reason.code:'unexpected-success'),['SESSION_CHANGED','SESSION_CHANGED']);
 assert.equal(sent.length,0);
});
test('successful shared capability probes remain cached without sharing authenticated results',async()=>{
 const h=fixture(),seen=[];let healthCalls=0;
 const raw=async(_endpoint,packet)=>{if(packet.action==='health'){healthCalls++;return{ok:true,resumableSync:0};}seen.push(JSON.stringify(packet));return{ok:true,schoolId:packet.schoolId,action:packet.action};};
 const one=await h.api.request(h.endpoint,h.packet('sync_status'),raw),two=await h.api.request(h.endpoint,h.packet('sync_pull'),raw);
 assert.equal(one.action,'sync_status');assert.equal(two.action,'sync_pull');assert.equal(healthCalls,1);assert.equal(seen.length,2);
});
for(const healthFirst of [false,true])test('explicit public health and synchronization share their in-flight probe, healthFirst='+healthFirst,async()=>{
 const h=fixture();let releaseHealth,healthCalls=0,writes=0;
 const raw=async(_endpoint,packet)=>{if(packet.action==='health'){healthCalls++;return new Promise(resolve=>releaseHealth=()=>resolve({ok:true,resumableSync:0,serverBuild:475,serverVersion:'13.10.283'}));}writes++;return{ok:true,schoolId:packet.schoolId};};
 const first=h.api.request(h.endpoint,healthFirst?{action:'health'}:h.packet('sync_push'),raw);await until(()=>releaseHealth);
 const second=h.api.request(h.endpoint,healthFirst?h.packet('sync_push'):{action:'health'},raw),results=Promise.allSettled([first,second]);
 releaseHealth();const settled=await results;
 assert.equal(settled.filter(x=>x.status==='fulfilled').length,2,JSON.stringify(settled.map(x=>({status:x.status,code:x.reason?.code}))));
 const health=settled[healthFirst?0:1].value;
 assert.equal(health.serverBuild,475);assert.equal(writes,1);assert.equal(healthCalls,1);
});

test('a new session retries public health cancelled by its former session without sending the former authenticated operation',async()=>{
 const h=fixture(),sent=[];let releaseHealth,healthCalls=0;
 const raw=async(_endpoint,packet)=>{if(packet.action==='health'){healthCalls++;if(healthCalls===1)return new Promise(resolve=>releaseHealth=()=>resolve({ok:true,resumableSync:0}));return{ok:true,resumableSync:0};}sent.push(packet);return{ok:true,schoolId:packet.schoolId,username:packet.username};};
 const old=h.api.request(h.endpoint,h.packet('sync_status'),raw);await until(()=>releaseHealth);
 h.w.db={settings:{schoolCode:'SCH-NEWSESSION476'}};h.w.currentUser={id:'NEW476',username:'new476'};h.w.__workspaceEpoch='NEW476';
 const packet={...h.packet('sync_pull'),schoolId:'SCH-NEWSESSION476',username:'new476'};
 const current=h.api.request(h.endpoint,packet,raw),settled=Promise.allSettled([old,current]);releaseHealth();
 const result=await settled;
 assert.equal(result[0].status,'rejected');assert.equal(result[0].reason.code,'SESSION_CHANGED');
 assert.equal(result[1].status,'fulfilled',result[1].reason?.code);assert.equal(result[1].value.schoolId,packet.schoolId);
 assert.equal(healthCalls,2);assert.equal(sent.length,1);assert.equal(sent[0].action,'sync_pull');assert.equal(sent[0].username,'new476');
});

