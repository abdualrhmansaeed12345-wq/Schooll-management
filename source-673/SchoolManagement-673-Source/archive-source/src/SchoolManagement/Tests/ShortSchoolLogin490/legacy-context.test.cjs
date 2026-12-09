'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),C=require('../../Resources/Raw/school-connection-core.js'),P=require('../../Resources/Raw/sync-profile-core.js'),H=require('../../Resources/Raw/hybrid-school435-core.js');
// Use a deterministic synthetic public descriptor on clean runners. A real
// prior installer report may still be supplied explicitly for integration QA.
const synthetic=H.profile({version:1,schoolId:'SCH-LANTEST',authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.137.1:7443/api/sync',cloudEndpoint:'',privateEndpoint:'https://100.64.0.1:7443/api/sync',certificateSha256:'b'.repeat(64),mode:'local-relay'});
const fixture=process.env.SCHOOL_CODE_FIXTURE488?JSON.parse(fs.readFileSync(process.env.SCHOOL_CODE_FIXTURE488,'utf8')):{code:C.create({endpoint:synthetic.localEndpoint,schoolId:synthetic.schoolId,schoolName:'Synthetic QA',username:'teacher',hybrid:synthetic})};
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

function legacyUsername(){const h=harness({portal:true});h.w.confirm=()=>true;h.fields.spLoginSchoolCode.value='';h.fields.spLoginUsername.value=C.create({endpoint:'https://legacy.fixture.invalid/api/sync',schoolId:profile.schoolId,schoolName:'Synthetic school',username:'legacy-person'});return h;}
for(const selection of ['school','username','password','school-node','generation'])test('legacy username card cannot overwrite '+selection+' edited during durable setup',async()=>{
 const h=legacyUsername(),gate=defer(),before=JSON.stringify(h.db._localSyncAck317);h.w.SchoolOfflineData.committed=()=>gate.promise;
 const run=h.w.SchoolLogin.login();await later();
 if(selection==='school')h.fields.spLoginSchoolCode.value='SCH-CCCCCC';
 if(selection==='username')h.fields.spLoginUsername.value='new-person';
 if(selection==='password')h.fields.spLoginPassword.value='new-password';
 if(selection==='school-node')h.fields.spLoginSchoolCode={value:'SCH-CCCCCC'};
 if(selection==='generation')h.w.__schoolUiGeneration313=2;
 gate.resolve();assert.equal(await run,false);assert.equal(h.calls.some(x=>x.kind==='login'),false);assert.equal(JSON.stringify(h.db._localSyncAck317),before);
 if(selection==='school'||selection==='school-node')assert.equal(h.fields.spLoginSchoolCode.value,'SCH-CCCCCC');if(selection==='username')assert.equal(h.fields.spLoginUsername.value,'new-person');
});
test('actual school-card verifier refuses a changed school selection while proof waits',async()=>{
 const h=harness({portal:true}),gate=defer();h.w.SchoolHybrid435.acceptLoginCard462=()=>gate.promise;
 const run=h.w.SchoolLogin.login();await later();h.fields.spLoginSchoolCode.value='SCH-CCCCCC';gate.resolve({schoolId:profile.schoolId,endpoint:profile.localEndpoint});
 assert.equal(await run,false);assert.equal(h.calls.some(x=>x.kind==='login'),false);assert.equal(h.fields.spLoginSchoolCode.value,'SCH-CCCCCC');
});
test('replacing the school input during public card proof cannot trigger login to the new selection',async()=>{
 const h=harness({portal:true}),gate=defer();h.w.SchoolHybrid435.acceptLoginCard462=()=>gate.promise;
 const run=h.w.SchoolLogin.login();await later();h.fields.spLoginSchoolCode={value:'SCH-CCCCCC'};gate.resolve({schoolId:profile.schoolId,endpoint:profile.localEndpoint});
 assert.equal(await run,false);assert.equal(h.calls.some(x=>x.kind==='login'),false);assert.equal(h.fields.spLoginSchoolCode.value,'SCH-CCCCCC');
});
test('legacy username card still completes unchanged setup without changing its account identity',async()=>{
 const h=legacyUsername();assert.equal(await h.w.SchoolLogin.login(),true);const q=h.calls.find(x=>x.kind==='login').q;assert.equal(q.username,'legacy-person');assert.equal(q.schoolId,profile.schoolId);assert.equal(h.w.SchoolLogin.isBusy(),false);
});
test('public card in the school field keeps the independently typed username and unlocks normal login after success',async()=>{
 const h=harness({portal:true});assert.equal(await h.w.SchoolLogin.login(),true);assert.equal(h.calls.find(x=>x.kind==='login').q.username,'independent-user');assert.equal(h.w.SchoolLogin.isBusy(),false);assert.equal(h.fields.spLoginSubmit.disabled,false);assert.equal(h.fields.spLoginSchoolCode.value,profile.schoolId);
});
test('biometric credentials bound to school A cannot follow a different visible school code',async()=>{
 const h=harness({portal:true});Object.assign(h.db.settings,{schoolConnectionSchoolId:profile.schoolId,syncUrl:profile.localEndpoint});h.fields.spLoginSchoolCode.value='SCH-CCCCCC';
 assert.notEqual(await h.w.SchoolLogin.onNativeLogin('independent-user','synthetic-password',profile.schoolId,profile.localEndpoint),true);assert.equal(h.calls.some(x=>x.kind==='login'),false);
});
test('biometric credentials still work for the currently selected bound school',async()=>{
 const h=harness({portal:true});Object.assign(h.db.settings,{schoolConnectionSchoolId:profile.schoolId,syncUrl:profile.localEndpoint});h.fields.spLoginSchoolCode.value=profile.schoolId;
 assert.equal(await h.w.SchoolLogin.onNativeLogin('independent-user','synthetic-password',profile.schoolId,profile.localEndpoint),true);assert.equal(h.calls.filter(x=>x.kind==='login').length,1);assert.equal(h.w.SchoolLogin.isBusy(),false);
});
