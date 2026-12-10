'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),C=require('../../Resources/Raw/school-connection-core.js'),P=require('../../Resources/Raw/sync-profile-core.js'),H=require('../../Resources/Raw/hybrid-school435-core.js');
const fixture=JSON.parse(fs.readFileSync(process.env.SCHOOL_CODE_FIXTURE488||path.join(root,'artifacts/Release462-20261028/SetupBuild/login-code-results462.json'),'utf8'));
const publicCode=fixture.code,info=C.parse(publicCode),profile=info.h;
const make=(p=profile,u='')=>C.create({endpoint:p.localEndpoint,schoolId:p.schoolId,schoolName:'Synthetic QA مدرسة',username:u,hybrid:p});
const source=f=>fs.readFileSync(path.join(root,'Resources/Raw',f),'utf8');
const later=()=>new Promise(r=>setImmediate(r));
const defer=()=>{let resolve,reject;return{promise:new Promise((a,b)=>{resolve=a;reject=b;}),get resolve(){return resolve;},get reject(){return reject;}};};
function harness({hybrid=false,portal=false}={}){
 const fields={};for(const id of ['spLoginSchoolCode','spLoginUsername','spLoginPassword','spLoginSubmit','spLoginError','spDesktopEndpoint','spEnrollCheckbox','spRememberUsername','loginUser','loginPass','loginError','spDesktopConnect','spDesktopDownload','spDesktopSchoolCode','schoolFirstCard440','schoolFirstLinkStatus440','hybridProfile435','hybridStatus435'])fields[id]={value:'',textContent:'',checked:false,disabled:false,hidden:true};
 fields.spLoginSchoolCode.value=publicCode;fields.spLoginUsername.value='independent-user';fields.spLoginPassword.value='synthetic-password';
 const calls=[],db={settings:{schoolName:'Synthetic QA'},v12:{tenant:{}},users:[],students:[],_localSyncAck317:{operations:[],groups:[]}},memory=new Map();
 const w={db,currentUser:null,__schoolNativeHost:true,__workspaceEpoch:'synthetic-epoch',SchoolConnectionCore:C,SchoolSyncProfileCore:P,SchoolHybridCore435:H,SchoolEntryIsolation:{locked:()=>false,demo:false,officialData:()=>false},SchoolServer:{defaultEndpoint:'https://directory.fixture.invalid/api/sync'},SchoolOfflineData:{committed:async()=>calls.push({kind:'committed'})},saveDb:()=>{calls.push({kind:'save'});return true;},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},crypto:crypto.webcrypto,navigator:{onLine:true},console,setTimeout:()=>0,clearTimeout(){},confirm:()=>{throw Error('Unexpected confirmation');}};
 const d={readyState:'loading',getElementById:id=>fields[id]||null,addEventListener(){},hidden:false};
 const context={window:w,document:d,URL,TextEncoder,TextDecoder,Uint8Array,Buffer,Map,setTimeout,clearTimeout,console};
 w.SchoolHybrid435={acceptLoginCard462:async value=>{calls.push({kind:'verify',value});return{endpoint:profile.localEndpoint,schoolId:profile.schoolId};},profile:()=>profile};
 if(hybrid){
   w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id'),q=w.__schoolHybridRequests435[id];calls.push({kind:'native',q});queueMicrotask(()=>w.SchoolHybrid435.receive(id,{ok:true,profile,schoolId:profile.schoolId,route:'local'}));return true;};
   vm.runInNewContext(source('hybrid-school435.js'),context,{filename:'hybrid-school435.js'});
 }
 vm.runInNewContext(source('school-connection.js'),context,{filename:'school-connection.js'});
 if(portal){
   w.SchoolV1393Revision={login:async q=>{calls.push({kind:'login',q});w.currentUser={id:'synthetic-user',username:q.username,role:'teacher'};return true;}};
   vm.runInNewContext(source('portal-login.js'),context,{filename:'portal-login.js'});
 }
 return{w,d,fields,calls,db,memory,context};
}
test('installer SCH1 round-trips through the shipped JS parser without a username or secrets',()=>{
 assert.equal(info.s,'SCH-QACODEBBB');assert.equal(info.u,'');assert.equal(info.h.privateEndpoint,'https://100.72.1.2:7443/api/sync');
 assert.deepEqual(C.parse(make()).h,profile);assert.equal(Buffer.from(publicCode.slice(5),'base64url').toString('utf8').includes('password'),false);
 assert.throws(()=>C.create({endpoint:'https://public.fixture.invalid/sync.php',schoolId:'SCH-QACODEBBB',username:''}));
});
test('malformed and inconsistent school codes are refused',()=>{
 assert.throws(()=>C.parse('SCH1.!'));assert.throws(()=>C.parse('SCH1.'+'a'.repeat(6001)));
 assert.throws(()=>C.parse('SCH1.'+Buffer.from(JSON.stringify({...info,s:'SCH-WRONGAAA'})).toString('base64url')));
 assert.throws(()=>make({...profile,certificateSha256:'not-a-pin'}));
 assert.throws(()=>make({...profile,password:'not-public'}));
});
test('school-code input accepts the full case-sensitive descriptor',()=>{
 const html=source('index.html'),tag=html.match(/<input\b[^>]*\bid=["']spLoginSchoolCode["'][^>]*>/)[0];
 assert.match(tag,/maxlength=["']6000["']/);assert.match(tag,/autocapitalize=["']none["']/);
});
test('native proof and durable local commit precede login and preserve the typed username',async()=>{
 const h=harness({portal:true}),proof=defer(),commit=defer();h.w.SchoolHybrid435.acceptLoginCard462=value=>{h.calls.push({kind:'verify',value});return proof.promise;};h.w.SchoolOfflineData.committed=()=>commit.promise;
 const pending=h.w.SchoolLogin.login();await later();assert.equal(h.calls.filter(x=>x.kind==='login').length,0);assert.equal(h.db.settings.syncUrl,undefined);
 proof.resolve({endpoint:profile.localEndpoint,schoolId:profile.schoolId});await later();assert.equal(h.calls.filter(x=>x.kind==='login').length,0);assert.equal(h.fields.spLoginUsername.value,'independent-user');
 commit.resolve();assert.equal(await pending,true);const login=h.calls.find(x=>x.kind==='login').q;assert.equal(login.username,'independent-user');assert.equal(login.password,'synthetic-password');assert.equal(login.schoolId,profile.schoolId);assert.equal(login.endpoint,profile.localEndpoint);
});
test('username hint in a code never overrides the separate school-field username',async()=>{
 const h=harness({portal:true});h.fields.spLoginSchoolCode.value=make(profile,'hint-other-user');assert.equal(await h.w.SchoolLogin.login(),true);assert.equal(h.calls.find(x=>x.kind==='login').q.username,'independent-user');
});
test('legacy trusted short school code still uses the normal login path',async()=>{
 const h=harness({portal:true});h.fields.spLoginSchoolCode.value=profile.schoolId;Object.assign(h.db.settings,{syncUrl:profile.localEndpoint,schoolConnectionSchoolId:profile.schoolId});
 assert.equal(await h.w.SchoolLogin.login(),true);assert.equal(h.calls.filter(x=>x.kind==='verify').length,0);assert.equal(h.calls.find(x=>x.kind==='login').q.schoolId,profile.schoolId);
});
test('a rejected pin proof sends no credentials and leaves settings/outbox untouched',async()=>{
 const h=harness({portal:true}),before=JSON.stringify(h.db);h.w.SchoolHybrid435.acceptLoginCard462=async()=>{throw Error('Synthetic wrong pin');};
 assert.equal(await h.w.SchoolLogin.login(),false);assert.equal(h.calls.some(x=>x.kind==='login'),false);assert.equal(JSON.stringify(h.db),before);assert.match(h.fields.spLoginError.textContent,/wrong pin/);
});
test('another school with pending operations is refused before native trust lookup',async()=>{
 const h=harness();Object.assign(h.db.settings,{schoolConnectionSchoolId:'SCH-OTHERSAA',syncUrl:'https://192.168.99.2:7443/api/sync'});h.db._localSyncAck317.operations.push({id:'existing-operation',status:'Rejected'});const before=JSON.stringify(h.db);
 await assert.rejects(()=>h.w.SchoolConnection.prepareSchoolCode(publicCode));assert.equal(h.calls.length,0);assert.equal(JSON.stringify(h.db),before);
});
test('same-school pending operation is preserved byte-for-byte while public connection is prepared',async()=>{
 const h=harness();Object.assign(h.db.settings,{schoolConnectionSchoolId:profile.schoolId,syncUrl:profile.localEndpoint});h.db._localSyncAck317.operations.push({id:'pending-once',status:'Pending',payload:{kept:true}});const before=JSON.stringify(h.db._localSyncAck317);
 assert.equal(await h.w.SchoolConnection.prepareSchoolCode(publicCode),profile.schoolId);assert.equal(JSON.stringify(h.db._localSyncAck317),before);
});
test('credentials edited during proof prevent credential submission',async()=>{
 const h=harness({portal:true}),gate=defer();h.w.SchoolHybrid435.acceptLoginCard462=()=>gate.promise;const run=h.w.SchoolLogin.login();await later();h.fields.spLoginUsername.value='changed-user';gate.resolve({endpoint:profile.localEndpoint,schoolId:profile.schoolId});
 assert.equal(await run,false);assert.equal(h.calls.some(x=>x.kind==='login'),false);assert.match(h.fields.spLoginError.textContent,/تغيّرت/);
});
test('school selection edited during proof cannot be overwritten by its result',async()=>{
 const h=harness(),gate=defer();h.w.SchoolHybrid435.acceptLoginCard462=()=>gate.promise;const run=h.w.SchoolConnection.prepareSchoolCode(publicCode);h.fields.spLoginSchoolCode.value='SCH-ANOTHERS';gate.resolve({endpoint:profile.localEndpoint,schoolId:profile.schoolId});
 await assert.rejects(()=>run);assert.equal(h.db.settings.syncUrl,undefined);assert.equal(h.fields.spLoginSchoolCode.value,'SCH-ANOTHERS');
});
test('workspace epoch change during proof leaves the new workspace untouched',async()=>{
 const h=harness(),gate=defer();h.w.SchoolHybrid435.acceptLoginCard462=()=>gate.promise;const run=h.w.SchoolConnection.prepareSchoolCode(publicCode),next={settings:{sentinel:true}};h.w.db=next;h.w.__workspaceEpoch='another';gate.resolve({endpoint:profile.localEndpoint,schoolId:profile.schoolId});
 await assert.rejects(()=>run);assert.deepEqual(next,{settings:{sentinel:true}});assert.equal(h.db.settings.syncUrl,undefined);
});
test('local write rejection rolls back connection fields without deleting existing data',async()=>{
 const h=harness(),before=JSON.stringify(h.db);h.w.saveDb=()=>false;
 await assert.rejects(()=>h.w.SchoolConnection.prepareSchoolCode(publicCode));assert.equal(JSON.stringify(h.db),before);assert.equal(h.w.SchoolConnection.pairingPending(),false);
});
test('lost durable ACK rolls back only owned writes and durably retains concurrent settings',async()=>{
 const h=harness();let attempts=0;h.w.SchoolOfflineData.committed=async()=>{if(++attempts===1){h.db.settings.concurrentValue='keep';h.db.settings.syncV6.concurrentChild=true;throw Error('Synthetic lost ACK');}};
 await assert.rejects(()=>h.w.SchoolConnection.prepareSchoolCode(publicCode),/lost ACK/);
 assert.equal(h.db.settings.syncUrl,undefined);assert.equal(h.db.settings.concurrentValue,'keep');assert.equal(h.db.settings.syncV6.concurrentChild,true);assert.equal(h.calls.filter(x=>x.kind==='save').length,2);assert.equal(h.w.SchoolConnection.pairingPending(),false);
});
test('unconfirmed rollback explicitly blocks further login until restart',async()=>{
 const h=harness();h.w.SchoolOfflineData.committed=async()=>{throw Error('Synthetic unavailable ACK');};
 await assert.rejects(()=>h.w.SchoolConnection.prepareSchoolCode(publicCode),e=>e.rollbackFailed462===true&&/أغلق التطبيق/.test(e.message));assert.equal(h.w.SchoolConnection.pairingPending(),true);
});
test('account message matches the existing complete SCH1 connection-card policy; separate test covers trusted short-code login',()=>{
 const h=harness();Object.assign(h.db.settings,{syncUrl:profile.localEndpoint,schoolConnectionSchoolId:profile.schoolId});const msg=h.w.SchoolConnection.message({username:'one-user'},'synthetic-temporary');
 const shared=h.w.SchoolConnection.forAccount({username:'one-user'});assert(msg.includes(shared));assert.match(msg,/رمز اتصال المدرسة الكامل/);assert.equal(C.parse(shared).s,profile.schoolId);assert.deepEqual(C.parse(shared).h,profile);assert.equal(C.parse(shared).u,'one-user');assert(!JSON.stringify(C.parse(shared)).includes('synthetic-temporary'));
});
test('legacy optional card API remains usable without a recursive pairing gate',async()=>{
 const h=harness();h.fields.spLoginSchoolCode.value='';h.fields.schoolFirstCard440.value=make(profile,'legacy-user');
 assert.equal(await h.w.SchoolConnection.pairLoginCard(),true);assert.equal(h.fields.spLoginUsername.value,'legacy-user');assert.equal(h.w.SchoolConnection.pairingPending(),false);
});
test('actual JS native adapter sends only the raw public code, no credentials',async()=>{
 const h=harness({hybrid:true});const result=await h.w.SchoolHybrid435.acceptLoginCard462(publicCode);assert.equal(result.schoolId,profile.schoolId);
 const q=h.calls.find(x=>x.kind==='native').q;assert.deepEqual(Object.keys(q).sort(),['action','card']);assert.equal(q.action,'login-card');assert.equal(q.card,publicCode);assert.equal(JSON.stringify(q).includes('synthetic-password'),false);
});
test('actual native adapter refuses a response for another authority before remembering trust',async()=>{
 const h=harness({hybrid:true});h.w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id');queueMicrotask(()=>h.w.SchoolHybrid435.receive(id,{ok:true,schoolId:profile.schoolId,profile:{...profile,authorityId:'LAN435-'+'f'.repeat(32)}}));return true;};
 await assert.rejects(()=>h.w.SchoolHybrid435.acceptLoginCard462(publicCode));assert.equal(h.memory.size,0);
});
test('local manager can prepare SCH1 before initial registration without an approval dialog or account login',async()=>{
 const h=harness({hybrid:true});h.w.currentUser={id:'owner',role:'admin',username:'local-owner',active:true};h.db.users.push(h.w.currentUser);h.db.settings.schoolCode=profile.schoolId;h.fields.hybridProfile435.value=publicCode;
 assert.match(h.w.SchoolHybrid435.panel(),/id="hybridProfile435"[^>]*maxlength="6000"/);
 await h.w.SchoolHybrid435.run('pair');assert.equal(h.calls.find(x=>x.kind==='native').q.action,'pair-card');assert.equal(h.db.settings.syncUrl,profile.localEndpoint);assert.equal(h.db.v12.tenant.registered,undefined);assert.equal(h.db.settings.hybridLink435.schoolId,profile.schoolId);assert.equal(h.calls.some(x=>x.kind==='login'),false);
});
test('non-manager cannot use the administrative code route',async()=>{
 const h=harness({hybrid:true});h.w.currentUser={id:'teacher',role:'teacher'};h.db.settings.schoolCode=profile.schoolId;h.fields.hybridProfile435.value=publicCode;await h.w.SchoolHybrid435.run('pair');assert.equal(h.calls.some(x=>x.kind==='native'),false);assert.equal(h.db.settings.syncUrl,undefined);
});

test('actual defaultDb from shipped index can join a new school without deleting initial settings or tables',async()=>{
 const h=harness({portal:true}),html=source('index.html'),start=html.indexOf('function defaultDb(){'),end=html.indexOf('// Roll back a year creation',start);
 assert(start>0&&end>start);const gradeFile=fs.readdirSync(path.join(root,'Resources/Raw')).find(f=>/^grade-policy-core\.js$/.test(f));assert(gradeFile,'real grade policy module required');
 h.w.SchoolGradePolicyCore=require(path.join(root,'Resources/Raw',gradeFile));
 const fresh=vm.runInNewContext(html.slice(start,end)+'\ndefaultDb()',h.context);
 const before=JSON.stringify({subjects:fresh.subjects,feeCategories:fresh.feeCategories,years:fresh.years,users:fresh.users,students:fresh.students,staff:fresh.staff});
 h.w.db=fresh;assert.equal(await h.w.SchoolLogin.login(),true);assert.equal(h.calls.find(x=>x.kind==='login').q.schoolId,profile.schoolId);assert.equal(fresh.settings.schoolConnectionSchoolId,profile.schoolId);
 assert.equal(JSON.stringify({subjects:fresh.subjects,feeCategories:fresh.feeCategories,years:fresh.years,users:fresh.users,students:fresh.students,staff:fresh.staff}),before);assert.equal(fresh.settings.firstRunSetupRequired,true);
});
