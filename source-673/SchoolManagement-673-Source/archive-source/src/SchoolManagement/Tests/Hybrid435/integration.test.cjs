'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),C=require('../../Resources/Raw/hybrid-school435-core.js'),Connect=require('../../Resources/Raw/school-connection-core.js');
const profile={version:1,schoolId:'SCH-LANTEST',authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.137.1:7443/api/sync',cloudEndpoint:'',certificateSha256:'b'.repeat(64),mode:'local-relay'};
function harness(){
 const fields={},store=new Map(),calls=[],document={getElementById:id=>fields[id]||null,addEventListener(){}};
 const manager={id:1,role:'admin',username:'owner',passwordChangedAt:'2026-10-01',active:true};
 const db={settings:{schoolCode:profile.schoolId,schoolName:'مدرسة اختبار مصطنعة'},users:[manager],students:[{id:100,name:'Synthetic'}],invoices:[],v12:{tenant:{registered:false},operationCount:50}};
 const w={db,currentUser:manager,SchoolHybridCore435:C,SchoolConnectionCore:Connect,SchoolEntryIsolation:{demo:false,locked:()=>false},SchoolSyncProfileCore:require('../../Resources/Raw/sync-profile-core.js'),__schoolNativeHost:true,__schoolDesktopHost:true,__workspaceEpoch:'TEST',crypto:webcrypto,navigator:{onLine:false},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},SchoolAutoSync:{pause(){calls.push('pause');}},SchoolOfflineData:{committed:async()=>{calls.push('commit');}},saveDb:reason=>{calls.push('save');return true;},toast:message=>calls.push({message}),confirm:()=>true,console};
 const ctx={window:w,document,URL,TextEncoder,TextDecoder,Uint8Array,Map,Set,Date,JSON,Error,Object,Promise,setTimeout,clearTimeout};vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/hybrid-school435.js'),'utf8'),ctx);
 return{w,db,manager,fields,store,calls,ctx};
}
test('legacy connection cards keep original public fields, no hybrid metadata',()=>{const c=Connect.create({endpoint:'https://school.example/api/sync',schoolId:'SCH-LEGACYAA',schoolName:'School',username:'owner'});assert.deepEqual(Object.keys(Connect.parse(c)),['v','e','s','n','u']);});
test('new connection card carries exact public authority/pin and no password',()=>{const code=Connect.create({endpoint:profile.localEndpoint,schoolId:profile.schoolId,schoolName:'School',username:'teacher',hybrid:profile,password:'MustNotAppear',token:'NeverExport'});const decoded=Connect.parse(code);assert.equal(decoded.h.authorityId,profile.authorityId);assert(!JSON.stringify(decoded).includes('MustNotAppear'));assert(!JSON.stringify(decoded).includes('NeverExport'));});
test('mismatched descriptor school or endpoint refuses pairing',()=>{for(const change of [{schoolId:'SCH-ANOTHER'},{endpoint:'https://192.168.137.2:7443/api/sync'}])assert.throws(()=>Connect.create({endpoint:profile.localEndpoint,schoolId:profile.schoolId,schoolName:'School',username:'teacher',hybrid:profile,...change}));});
test('creating local workspace needs no Internet, preserves records, counters and unregistered status',async()=>{const h=harness(),records=h.db.students,users=h.db.users;await h.w.SchoolHybrid435.localWorkspace();assert.equal(h.db.settings.localWorkspace435.mode,'standalone');assert.equal(h.db.v12.tenant.registered,false);assert.equal(h.db.students,records);assert.equal(h.db.users,users);assert.equal(h.db.v12.operationCount,50);assert.equal(h.db.settings.syncUrl,'');assert.equal(h.db.settings.autoSync,false);assert(h.calls.includes('commit'));});
test('source does not replace an already registered authority with local workspace',async()=>{const h=harness();h.db.v12.tenant.registered=true;const before=JSON.stringify(h.db);await assert.rejects(h.w.SchoolHybrid435.localWorkspace());assert.equal(JSON.stringify(h.db),before);assert.deepEqual(h.calls,[]);});
test('local save refusal rolls back connection and marker without touching records',async()=>{const h=harness(),before=JSON.stringify(h.db);h.w.saveDb=()=>false;await assert.rejects(h.w.SchoolHybrid435.localWorkspace());assert.equal(JSON.stringify(h.db),before);});
test('lost local ACK retains possibly committed state and never reports success',async()=>{const h=harness();h.w.SchoolOfflineData.committed=async()=>{throw Error('Lost ACK');};await assert.rejects(h.w.SchoolHybrid435.localWorkspace(),/لم يتأكد/);assert(h.db.settings.localWorkspace435);assert(!h.calls.some(x=>x.message?.startsWith('تم حفظ')));});
test('first phone public card waits for native trust before saving endpoint or exposing credentials',async()=>{const h=harness();h.w.currentUser=null;h.db.students=[];h.fields.spLoginSchoolCode={value:''};let finish;h.w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id'),q=h.w.__schoolHybridRequests435[id];assert.deepEqual(Object.keys(q).sort(),['action','card']);assert.equal(q.action,'login-card');assert.equal(Connect.parse(q.card).s,profile.schoolId);finish=()=>h.w.SchoolHybrid435.receive(id,{ok:true,schoolId:profile.schoolId,profile,route:'local'});return true;};
 vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/school-connection.js'),'utf8'),h.ctx);
 const code=Connect.create({endpoint:profile.localEndpoint,schoolId:profile.schoolId,schoolName:'School',username:'teacher',hybrid:profile});const pending=h.w.SchoolConnection.prepareUsername(code);assert(!h.calls.includes('save'));assert.equal(h.db.settings.syncUrl,undefined);finish();assert.equal(await pending,'teacher');assert.equal(h.db.settings.syncUrl,profile.localEndpoint);assert(h.calls.includes('save'));assert.equal(h.w.SchoolHybrid435.canUseLocal(),true);
});
test('rejected native fingerprint never saves the endpoint',async()=>{const h=harness();h.w.currentUser=null;h.db.students=[];h.w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id');queueMicrotask(()=>h.w.SchoolHybrid435.receive(id,{ok:false,message:'Fingerprint rejected'}));return true;};vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/school-connection.js'),'utf8'),h.ctx);const code=Connect.create({endpoint:profile.localEndpoint,schoolId:profile.schoolId,schoolName:'School',username:'teacher',hybrid:profile});await assert.rejects(h.w.SchoolConnection.prepareUsername(code),/Fingerprint/);assert.equal(h.db.settings.syncUrl,undefined);assert(!h.calls.includes('save'));});
test('offline exception is limited to paired logical endpoint',()=>{const h=harness();assert.equal(h.w.SchoolHybrid435.canUseLocal(),false);h.store.set('school.hybrid435.'+profile.schoolId,JSON.stringify(profile));h.db.settings.syncUrl=profile.localEndpoint;assert.equal(h.w.SchoolHybrid435.canUseLocal(),true);h.db.settings.syncUrl='https://old.example/api/sync';assert.equal(h.w.SchoolHybrid435.canUseLocal(),false);});
test('local metadata is not a business delta or a server acknowledgement',()=>{const D=require('../../Resources/Raw/operation-delta250.js'),before={settings:{schoolName:'School'},v12:{tenant:{revision:5}}},after=structuredClone(before);after.settings.localWorkspace435={schoolId:profile.schoolId};after.settings.hybridLink435=profile;assert.equal(D.diff(before,after).length,0);});
test('packaged page includes hybrid modules once, before connection/login',()=>{const html=fs.readFileSync(path.join(root,'Resources/Raw/index.html'),'utf8');for(const name of ['hybrid-school435-core.js','hybrid-school435.js'])assert.equal(html.split('src="'+name+'"').length,2);assert(html.indexOf('hybrid-school435-core.js')<html.indexOf('school-connection-core.js'));assert(fs.readFileSync(path.join(root,'Resources/Raw/portal-login.js'),'utf8').includes('await window.SchoolConnection.prepareUsername(username)'));});
test('unconfirmed registration or pending outbox cannot move to local authority',()=>{for(const pending of [{settings:{setupRegistration323:{phase:'CreationUnconfirmed'}}},{_localSyncAck317:{operations:[{status:'Pending'}]}},{_localSyncAck317:{groups:[{completed:false}]}}]){const db={settings:{schoolCode:profile.schoolId,syncUrl:'https://existing.example/api/sync',...(pending.settings||{})},v12:{tenant:{registered:false}},...('_localSyncAck317'in pending?{_localSyncAck317:pending._localSyncAck317}:{})};assert.throws(()=>C.assertAttach(db,profile,null),/لم يتغير الأصل/);}});
test('profile cannot silently attach a different cloud relay to a known local pin',()=>{const p={...profile,cloudEndpoint:'https://school.example/hybrid435/SCH-LANTEST/api/sync'},result={ok:true,hybridProtocol:435,schoolId:p.schoolId,authorityId:p.authorityId,role:'local',backendReady:true,cloudReplicaReady:false,cloudEndpoint:''};assert.throws(()=>C.identity(p,result,'local'));result.cloudEndpoint=p.cloudEndpoint;assert.equal(C.identity(p,result,'local'),true);});

test('a selected VPN or tunnel endpoint resolves to the same paired school for isolated login',async()=>{
 const h=harness();h.w.currentUser=null;
 const paired={...profile,privateEndpoint:'https://100.64.12.8:7443/api/sync',cloudEndpoint:'https://school.example/hybrid435/SCH-LANTEST/api/sync'};
 h.w.schoolAppNavigate=url=>{
  const id=new URL(url).searchParams.get('id');
  assert.deepEqual(Object.keys(h.w.__schoolHybridRequests435[id]).sort(),['action','schoolId']);
  queueMicrotask(()=>h.w.SchoolHybrid435.receive(id,{ok:true,schoolId:paired.schoolId,profile:paired}));
  return true;
 };
 const login=endpoint=>h.w.SchoolHybrid435.prepareLogin(paired.schoolId,endpoint,{isolatedSchool489:true});
 for(const endpoint of [paired.localEndpoint,paired.privateEndpoint,paired.cloudEndpoint]){
  assert.equal((await login(endpoint)).endpoint,paired.localEndpoint);
 }
 for(const endpoint of ['https://other.example/api/sync',paired.cloudEndpoint+'?route=1']){
  await assert.rejects(login(endpoint),/لا تطابق/);
 }
});

test('a LAN or VPN probe from the previous session cannot update the current school',async()=>{
 const h=harness();let finish;
 h.w.schoolAppNavigate=url=>{
  const id=new URL(url).searchParams.get('id');
  finish=()=>h.w.SchoolHybrid435.receive(id,{ok:true,profile,route:'private'});
  return true;
 };
 const run=h.w.SchoolHybrid435.run('probe');
 h.w.__workspaceEpoch='NEXT';finish();await run;
 assert.equal(h.store.size,0);
 assert.equal(h.calls.some(x=>x.message),false);
});

for(const outcome of ['refused','threw','uncertain'])test('network pairing keeps the correct settings on a '+outcome+' save',async()=>{
 const h=harness(),oldSettings=h.db.settings,oldV12=h.db.v12;
 h.fields.hybridProfile435={value:JSON.stringify(profile)};
 h.w.schoolAppNavigate=url=>{
  const id=new URL(url).searchParams.get('id');
  queueMicrotask(()=>h.w.SchoolHybrid435.receive(id,{ok:true,profile,route:'local'}));
  return true;
 };
 h.w.saveDb=()=>{if(outcome==='threw')throw Error('LOCAL_WRITE_STOPPED');return outcome==='uncertain';};
 h.w.SchoolOfflineData.committed=async()=>{throw Error('ACK_MISSING');};
 await h.w.SchoolHybrid435.run('pair');
 if(outcome==='uncertain'){
  assert.equal(h.db.settings.syncUrl,profile.localEndpoint);
  assert.equal(h.db.v12.tenant.endpoint,profile.localEndpoint);
 }else{
  assert.equal(h.db.settings,oldSettings);
  assert.equal(h.db.v12,oldV12);
 }
 assert(!h.calls.some(call=>call.message?.includes('اختبر الاتصال ثم أنشئ المساحة')));
});

test('local initialization retains the saved LAN or VPN route through a durable local commit',async()=>{
 for(const endpoint of [profile.localEndpoint,'https://100.70.11.9:7443/api/sync']){
  const h=harness();
  Object.assign(h.db.settings,{syncUrl:endpoint,syncValidatedAt:'2026-12-01',syncValidatedEndpoint:endpoint});
  await h.w.SchoolHybrid435.localWorkspace();
  assert.equal(h.w.SchoolSyncProfileCore.config(h.db).endpoint,endpoint);
  assert.equal(h.db.v12.tenant.endpoint,endpoint);
  assert.equal(h.db.settings.syncV6.endpoint,endpoint);
  assert.equal(h.db.settings.autoSync,false);
  assert.equal(h.db.v12.tenant.registered,false);
  assert.ok(h.calls.includes('commit'));
 }
});
