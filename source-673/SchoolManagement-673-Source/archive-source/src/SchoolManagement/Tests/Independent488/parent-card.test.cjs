'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),C=require('../../Resources/Raw/school-connection-core.js'),P=require('../../Resources/Raw/sync-profile-core.js'),H=require('../../Resources/Raw/hybrid-school435-core.js');
const p={version:1,schoolId:'SCH-BBBBBB',authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.40.2:7443/api/sync',cloudEndpoint:'https://mine.example/hybrid435/SCH-BBBBBB/api/sync',certificateSha256:'b'.repeat(64),mode:'local-relay'};
const card=C.create({endpoint:p.localEndpoint,schoolId:p.schoolId,schoolName:'Synthetic',username:'parent',hybrid:p}),raw=f=>fs.readFileSync(path.join(root,'Resources/Raw',f),'utf8');
function setup(desktop=false){
 const source={settings:{schoolCode:'SCH-AAAAAA',syncUrl:'https://192.168.10.2:7443/api/sync',offlineAccount:{username:'parent',schoolId:'SCH-AAAAAA'}},users:[{id:'P1',username:'parent',role:'parent'}],v12:{tenant:{schoolId:'SCH-AAAAAA',registered:true},portalQueue:[{id:'ORIGINAL-A',userId:'P1',payload:{text:'Keep'}}]},_localSyncAck317:{operations:[{operationId:'ORIGINAL-OP',status:'Rejected',payloadHash:'KEEP'}]}};
 const map=new Map(),calls=[],fields={spLoginSchoolCode:{value:card},spDesktopEndpoint:{value:'do-not-touch'}},d={readyState:'loading',addEventListener(){},getElementById:id=>fields[id]||null};
 const w={db:source,currentUser:null,__schoolDesktopHost:desktop,__schoolNativeHost:true,__workspaceEpoch:'A',SchoolConnectionCore:C,SchoolSyncProfileCore:P,SchoolHybridCore435:H,SchoolEntryIsolation:{demo:false,locked:()=>true},SchoolWorkspaceEntry:{loginParentSchool:async()=>true},crypto:webcrypto,localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)},saveDb:()=>{calls.push('save');throw Error('source must not be saved');},console};
 const ctx={window:w,document:d,URL,TextEncoder,TextDecoder,Uint8Array,Map,setTimeout,clearTimeout,console};vm.runInNewContext(raw('hybrid-school435.js'),ctx);vm.runInNewContext(raw('school-connection.js'),ctx);
 w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id'),q=w.__schoolHybridRequests435[id];calls.push(q);queueMicrotask(()=>w.SchoolHybrid435.receive(id,{ok:true,profile:p,schoolId:p.schoolId,route:'relay'}));return true;};
 return{w,source,fields,map,calls};
}
test('foreign parent card stores only target trust and leaves source queue/endpoint byte-identical',async()=>{
 const h=setup(),before=JSON.stringify(h.source);assert.equal(await h.w.SchoolConnection.prepareSchoolCode(card),p.schoolId);
 assert.equal(JSON.stringify(h.source),before);assert.equal(h.fields.spDesktopEndpoint.value,'do-not-touch');assert.equal(h.fields.spLoginSchoolCode.value,p.schoolId);
 assert.equal(h.calls.length,1);assert.equal(h.calls[0].action,'parent-login-card488');assert.deepEqual(Object.keys(h.calls[0]).sort(),['action','card']);
 assert(h.map.has('school.hybrid435.'+p.schoolId));assert.equal(h.w.SchoolConnection.pairingPending(),false);
});
test('Windows retains the one-school guard before target card lookup',async()=>{const h=setup(true),before=JSON.stringify(h.source);await assert.rejects(()=>h.w.SchoolConnection.prepareSchoolCode(card));assert.equal(h.calls.length,0);assert.equal(JSON.stringify(h.source),before);});
test('stale target card proof cannot overwrite source after session change',async()=>{
 const h=setup(),before=JSON.stringify(h.source);
 h.w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id');queueMicrotask(()=>{h.w.__workspaceEpoch='B';h.w.SchoolHybrid435.receive(id,{ok:true,profile:p,schoolId:p.schoolId,route:'relay'});});return true;};
 await assert.rejects(()=>h.w.SchoolConnection.prepareSchoolCode(card));assert.equal(JSON.stringify(h.source),before);assert.equal(h.map.size,0);
});
test('rejected native target proof cannot save trust or source data',async()=>{
 const h=setup(),before=JSON.stringify(h.source);h.w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id');queueMicrotask(()=>h.w.SchoolHybrid435.receive(id,{ok:false,message:'wrong identity'}));return true;};
 await assert.rejects(()=>h.w.SchoolConnection.prepareSchoolCode(card));assert.equal(JSON.stringify(h.source),before);assert.equal(h.map.size,0);
});
test('account login keeps the isolated parent route at its second native verification',async()=>{
 const calls=[],w={SchoolAccountDirectory:{endpoint:'',routeVersion:0},SchoolConnectionCore:C,SchoolSyncProfileCore:P,SchoolHybrid435:{prepareLogin:async(id,url,options)=>{calls.push(options);return{endpoint:p.localEndpoint,schoolId:p.schoolId};}},v1392WebPost:async()=>{throw Object.assign(Error('Synthetic stop before authentication'),{code:'TEST_STOP'});}};
 vm.runInNewContext(raw('school-server.js'),{window:w,URL,Error,Object});
 await assert.rejects(()=>w.SchoolServer.login('parent','synthetic',{endpoint:p.localEndpoint,schoolId:p.schoolId,isolatedParent487:true},'ID'),e=>e.code==='TEST_STOP');
 assert.equal(calls.length,1);assert.equal(calls[0].isolatedParent,true);
});
