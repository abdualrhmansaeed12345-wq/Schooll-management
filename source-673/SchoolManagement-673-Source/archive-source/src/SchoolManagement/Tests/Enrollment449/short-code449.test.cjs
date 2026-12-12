'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const C=require('../../Resources/Raw/school-connection-core.js'),P=require('../../Resources/Raw/sync-profile-core.js'),H=require('../../Resources/Raw/hybrid-school435-core.js');
const profile={version:1,schoolId:'SCH-QAJSAAAA',authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.73.2:7443/api/sync',cloudEndpoint:'',certificateSha256:'b'.repeat(64),mode:'local-relay',privateEndpoint:'https://100.72.14.2:7443/api/sync'};
const publisher='https://directory.fixture.invalid/api/sync',lookup='https://directory.fixture.invalid/api/directory',legacy='https://legacy.fixture.invalid/api/sync';
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve};};
function harness({answer,manager=false,marker=false,server=false}={}){
 const native=[],http=[],memory=new Map(),db={settings:{schoolCode:profile.schoolId,syncUrl:profile.localEndpoint},v12:{tenant:{schoolId:profile.schoolId,endpoint:profile.localEndpoint}},users:[],students:[],_localSyncAck317:{operations:[{id:'keep',status:'Rejected'}]}};
 const w={db,currentUser:manager?{id:'synthetic-manager',role:'admin',username:'owner',active:true}:null,__schoolNativeHost:true,__workspaceEpoch:'qa-epoch',SchoolConnectionCore:C,SchoolSyncProfileCore:P,SchoolHybridCore435:H,SchoolEntryIsolation:{demo:false},SchoolServer:{defaultEndpoint:publisher},SchoolAccountDirectory:{endpoint:publisher,lookupEndpoint:lookup,routeVersion:2,approvedEndpoints:[legacy]},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},crypto:crypto.webcrypto,navigator:{onLine:true},console};
 if(marker)w.__schoolPreparedSetup449={protocol:1,schoolId:profile.schoolId,ownerKeyFingerprint:'c'.repeat(64),profile,pristine:true,workspaceEpoch:w.__workspaceEpoch,documentGeneration:1};
 const d={readyState:'loading',addEventListener(){},getElementById(){return null;}};
 const ctx={window:w,document:d,URL,TextEncoder,TextDecoder,Uint8Array,Buffer,Map,setTimeout,clearTimeout,console};
 let respond=answer||(()=>({ok:true,schoolId:profile.schoolId,profile,route:'local'}));
 w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id'),q=w.__schoolHybridRequests435[id];native.push(q);Promise.resolve().then(()=>respond(q)).then(out=>w.SchoolHybrid435.receive(id,out));return true;};
 w.v1392WebPost=async(endpoint,body)=>{http.push({endpoint,body});if(body.action==='account_route')throw Object.assign(Error('synthetic missing'),{code:'SCHOOL_ROUTE_NOT_FOUND'});return{ok:true,schoolId:profile.schoolId,database:{settings:{schoolCode:profile.schoolId},v12:{tenant:{schoolId:profile.schoolId}}}};};
 vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/hybrid-school435.js'),'utf8'),ctx,{filename:'hybrid-school435.js'});
 if(server)vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/school-server.js'),'utf8'),ctx,{filename:'school-server.js'});
 return{w,native,http,memory,db,setAnswer:fn=>respond=fn};
}
test('short-code resolver sends only school identity, remembers proved public route, and preserves pending data',async()=>{
 const h=harness(),before=JSON.stringify(h.db),out=await h.w.SchoolHybrid435.prepareLogin(profile.schoolId,publisher);
 assert.equal(out.schoolId,profile.schoolId);assert.equal(out.endpoint,profile.localEndpoint);assert.deepEqual(Object.keys(h.native[0]).sort(),['action','schoolId']);assert.equal(h.native[0].action,'login-profile');assert.equal(JSON.stringify(h.db),before);assert.equal(h.w.SchoolHybrid435.profile(profile.schoolId).privateEndpoint,profile.privateEndpoint);
});
test('temporary directory outage is kept distinct from absent code and clears on later success',async()=>{
 const h=harness({answer:()=>({ok:true,schoolId:profile.schoolId,profile:null,directoryStatus:'SCHOOL_DIRECTORY_UNAVAILABLE'})});
 assert.equal(await h.w.SchoolHybrid435.prepareLogin(profile.schoolId),null);assert.equal(h.w.SchoolHybrid435.directoryStatus449(profile.schoolId),'SCHOOL_DIRECTORY_UNAVAILABLE');assert.equal(h.memory.size,0);
 h.setAnswer(()=>({ok:true,schoolId:profile.schoolId,profile,route:'local'}));await h.w.SchoolHybrid435.prepareLogin(profile.schoolId);assert.equal(h.w.SchoolHybrid435.directoryStatus449(profile.schoolId),'');
});
test('a missing result for another school fails before any local public metadata is written',async()=>{
 const h=harness({answer:()=>({ok:true,schoolId:'SCH-OTHERAAA',profile:null,directoryStatus:'SCHOOL_ROUTE_NOT_FOUND'})});await assert.rejects(()=>h.w.SchoolHybrid435.prepareLogin(profile.schoolId));assert.equal(h.memory.size,0);assert.equal(h.w.SchoolHybrid435.directoryStatus449(profile.schoolId),'');
});
test('a profile or logical endpoint for another school cannot replace the selected route',async()=>{
 for(const mode of ['school','endpoint']){const h=harness({answer:()=>({ok:true,schoolId:mode==='school'?'SCH-OTHERAAA':profile.schoolId,profile,route:'local'})});await assert.rejects(()=>h.w.SchoolHybrid435.prepareLogin(profile.schoolId,mode==='endpoint'?'https://192.168.74.2:7443/api/sync':''));assert.equal(h.memory.size,0);}
});
test('workspace switch during native directory proof cannot populate the new workspace',async()=>{
 const gate=defer(),h=harness({answer:()=>gate.promise});const run=h.w.SchoolHybrid435.prepareLogin(profile.schoolId);h.w.db={settings:{sentinel:true}};h.w.__workspaceEpoch='changed';gate.resolve({ok:true,schoolId:profile.schoolId,profile});await assert.rejects(()=>run);assert.equal(h.memory.size,0);assert.equal(h.w.db.settings.sentinel,true);
});
test('three-field account login sends credentials only after native school proof and only to its logical endpoint',async()=>{
 const h=harness({server:true});const out=await h.w.SchoolServer.login('synthetic-user','synthetic-password',{endpoint:publisher,schoolId:profile.schoolId},'synthetic-install');assert.equal(out.schoolId,profile.schoolId);assert.equal(h.native.length,1);assert.equal(h.http.length,1);assert.equal(h.http[0].endpoint,profile.localEndpoint);assert.equal(h.http[0].body.action,'account_login');assert.equal(h.http[0].body.password,'synthetic-password');assert.equal(JSON.stringify(h.native).includes('synthetic-password'),false);assert.equal(out.database.settings.hybridLink435.schoolId,profile.schoolId);
});
test('invalid native proof stops login without credentials or historical route fallback',async()=>{
 const h=harness({server:true,answer:()=>({ok:false,code:'SCHOOL_DIRECTORY_RESPONSE_INVALID',message:'synthetic rejected proof'})});await assert.rejects(()=>h.w.SchoolServer.login('u','secret',{endpoint:publisher,schoolId:profile.schoolId},'test'),e=>e.code==='SCHOOL_DIRECTORY_RESPONSE_INVALID');assert.equal(h.http.length,0);assert.equal(h.memory.size,0);
});
test('missing and unavailable native directory outcomes preserve historical public metadata fallback without credentials',async()=>{
 for(const code of ['SCHOOL_DIRECTORY_UNAVAILABLE','SCHOOL_ROUTE_NOT_FOUND']){const h=harness({server:true,answer:()=>({ok:true,schoolId:profile.schoolId,profile:null,directoryStatus:code})});await assert.rejects(()=>h.w.SchoolServer.login('u','secret',{endpoint:publisher,schoolId:profile.schoolId},'test'),e=>e.code===code&&(!e.message.includes('رمز الاتصال الكامل')));assert(h.http.length>=2);assert(h.http.every(x=>x.body.action==='account_route'&&Object.keys(x.body).sort().join(',')==='action,schoolId'));assert.equal(JSON.stringify(h.http).includes('secret'),false);}
});
test('an existing approved provider can still resolve when the new publisher is unavailable',async()=>{
 const h=harness({server:true,answer:()=>({ok:true,schoolId:profile.schoolId,profile:null,directoryStatus:'SCHOOL_DIRECTORY_UNAVAILABLE'})});h.w.v1392WebPost=async(endpoint,body)=>{h.http.push({endpoint,body});if(body.action==='account_route'){if(endpoint===lookup)throw Object.assign(Error('outage'),{code:'SCHOOL_DIRECTORY_UNAVAILABLE'});return{ok:true,directoryVersion:1,schoolId:profile.schoolId,path:'/api/sync'};}return{ok:true,schoolId:profile.schoolId,database:{settings:{},v12:{tenant:{}}}};};
 const out=await h.w.SchoolServer.login('u','secret',{endpoint:publisher,schoolId:profile.schoolId},'test');assert.equal(out.endpoint,legacy);assert.equal(h.http.filter(x=>x.body.action==='account_login').length,1);assert.equal(h.http.find(x=>x.body.action==='account_login').endpoint,legacy);
});
test('generic or mismatched installation marker cannot start administrator provisioning',async()=>{
 const h=harness({manager:true});assert.equal(await h.w.SchoolHybrid435.prepareSetup449(profile.schoolId,profile.localEndpoint),null);h.w.__schoolPreparedSetup449={protocol:1,schoolId:'SCH-OTHERAAA',workspaceEpoch:h.w.__workspaceEpoch};assert.equal(await h.w.SchoolHybrid435.prepareSetup449(profile.schoolId),null);assert.equal(h.native.length,0);
});
test('installed manager provisioning sends only schoolId and never installation owner capability or credentials',async()=>{
 const h=harness({manager:true,marker:true}),before=JSON.stringify(h.db),result=await h.w.SchoolHybrid435.prepareSetup449(profile.schoolId,profile.localEndpoint);assert.equal(result.endpoint,profile.localEndpoint);assert.deepEqual(Object.keys(h.native[0]).sort(),['action','schoolId']);assert.equal(h.native[0].action,'setup-profile449');assert.equal(JSON.stringify(h.db),before);assert.equal(h.http.length,0);
});
test('teacher, demo and stale installation epoch cannot request setup transport proof',async()=>{
 for(const mode of ['teacher','demo','epoch']){const h=harness({manager:true,marker:true});if(mode==='teacher')h.w.currentUser={id:'teacher',role:'teacher'};if(mode==='demo')h.w.SchoolEntryIsolation.demo=true;if(mode==='epoch')h.w.__schoolPreparedSetup449.workspaceEpoch='old';await assert.rejects(()=>h.w.SchoolHybrid435.prepareSetup449(profile.schoolId));assert.equal(h.native.length,0);assert.equal(h.memory.size,0);}
});
test('manager, epoch or marker changed during setup proof prevents local metadata write',async()=>{
 for(const mode of ['actor','epoch','marker']){const gate=defer(),h=harness({manager:true,marker:true,answer:()=>gate.promise});const run=h.w.SchoolHybrid435.prepareSetup449(profile.schoolId);if(mode==='actor')h.w.currentUser={id:'other',role:'admin'};if(mode==='epoch')h.w.__workspaceEpoch='new';if(mode==='marker')h.w.__schoolPreparedSetup449={...h.w.__schoolPreparedSetup449};gate.resolve({ok:true,schoolId:profile.schoolId,profile});await assert.rejects(()=>run);assert.equal(h.memory.size,0);}
});
for(const mode of ['pin','school','different VPN peer','different port']){
 test('setup refuses '+mode+' without remembering a route or registering',async()=>{
  const h=harness({manager:true,marker:true,answer:()=>mode==='pin'
   ?{ok:false,message:'synthetic wrong pin',code:'PIN_REJECTED'}
   :{ok:true,schoolId:mode==='school'?'SCH-OTHERAAA':profile.schoolId,profile}});
  const endpoint=mode==='different VPN peer'?profile.privateEndpoint.replace('14.2:','14.3:'):
   mode==='different port'?profile.privateEndpoint.replace(':7443/',':7444/'):profile.localEndpoint;
  const before=JSON.stringify(h.db);
  await assert.rejects(()=>h.w.SchoolHybrid435.prepareSetup449(profile.schoolId,endpoint));
  assert.equal(h.memory.size,0);assert.equal(h.http.length,0);
  assert.equal(JSON.stringify(h.db),before);
 });
}
for(const endpoint of [profile.privateEndpoint,profile.localEndpoint]){
 test('a paired and verified installation route is accepted without rewriting the pending queue: '+endpoint,async()=>{
  const h=harness({manager:true,marker:true}),before=JSON.stringify(h.db);
  const out=await h.w.SchoolHybrid435.prepareSetup449(profile.schoolId,endpoint);
  assert.equal(out.endpoint,endpoint);assert.equal(out.schoolId,profile.schoolId);
  assert.equal(h.native.length,1);assert.equal(h.native[0].action,'setup-profile449');
  assert.equal(h.http.length,0);assert.equal(JSON.stringify(h.db),before);
  const remembered=JSON.parse(h.memory.get('school.hybrid435.'+profile.schoolId));
  for(const k of ['schoolId','certificateSha256','privateEndpoint','localEndpoint'])assert.equal(remembered[k],profile[k]);
 });
}
