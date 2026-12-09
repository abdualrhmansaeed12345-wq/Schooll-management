'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),{webcrypto}=require('crypto');
const S=process.env.SCHOOL_REVIEW_ROOT||path.resolve(__dirname,'../..'),raw=path.join(S,'Resources/Raw');
const read=n=>fs.readFileSync(path.join(raw,n),'utf8'),school='SCH-TESTZZ',endpoint='https://synthetic.invalid/api/sync',key='SK-ABCDEFGHJKLMNPQRSTUVWXYZ';
assert.equal(key.length,27,'The historic generated fixture is SK- plus exactly24 allowed characters');
function cache(seed={}){const m=new Map(Object.entries(seed));return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};}
function ensure(data,stored={}){
 const text=read('index.html'),start=text.indexOf('function ensure(){',text.indexOf('V12.baseGo=')),end=text.indexOf('function secureRandomChars',start);assert(start>0&&end>start);
 let generated=0;const w={db:data,V12:{version:12},localStorage:cache(stored),now:()=> '2026-11-15T00:00:00Z',num:x=>Number(x)||0,defaultRoleTemplates:()=>({}),arr:k=>data[k]||(data[k]=[]),roleOf:u=>u.role,isAdmin:()=>true,generateSchoolId:()=>school,randomToken:()=>{generated++;return 'NEW-SYNTHETIC-SECRET';},document:{body:{classList:{toggle(){}}}}};w.window=w;vm.runInNewContext(text.slice(start,end)+';ensure();',w);return {w,generated};
}
function linked(secret){return {settings:{schoolCode:school,syncUrl:endpoint,workspaceOfficialAuthenticated:true,...secret?{syncToken:secret}:{}},v12:{tenant:{schoolId:school,endpoint,registered:true}},users:[{id:'ADM',role:'admin'}]};}
test('linked manager with MG375 and absent shared key never generates a new credential',()=>{const d=linked();d.settings.managerCredential375={credential:'MG375-'+'a'.repeat(64)};const h=ensure(d);assert.equal(h.generated,0);assert.equal(d.settings.syncToken||'','');assert.equal(d.v12.tenant.token||'','');});
test('legacy ensure cannot replace current identity with another school cached key',()=>{const d=linked(key);ensure(d,{'school.v1393.fixed-identity':JSON.stringify({schoolCode:'SCH-OTHERZZ',securityCode:'OTHER-SYNTHETIC-KEY'})});assert.equal(d.settings.schoolCode,school);assert.equal(d.settings.syncToken,key);});
test('verified current key wins over a stale display key in the same school',()=>{const d=linked(key);d.settings.fixedSchoolCode=school;d.settings.fixedSecurityCode='STALE-SYNTHETIC-KEY';ensure(d);assert.equal(d.settings.syncToken,key);assert.equal(d.settings.fixedSecurityCode,key);});
test('pristine unlinked school still creates one key and keeps it across repeated ensure',()=>{const d={settings:{},v12:{},users:[]};assert.equal(ensure(d).generated,1);const first=d.settings.syncToken;assert.equal(ensure(d).generated,0);assert.equal(d.settings.syncToken,first);});
test('scoped parent/teacher/driver cannot borrow manager key from device storage',()=>{
 for(const role of ['parent','teacher','driver']){const d=linked();d.v12.scopedBootstrap=true;const w={db:d,currentUser:{id:'U',role},crypto:webcrypto},document={readyState:'loading',addEventListener(){}};
 vm.runInNewContext(read('school-identity.js'),{window:w,document,localStorage:cache({'school.v8.connection':JSON.stringify({schoolId:school,endpoint,token:key})}),Uint8Array});
 const value=w.SchoolIdentity.ensure();assert.equal(value.securityCode,'');assert.equal(d.settings.fixedSecurityCode,undefined);}
});
test('both historic generated key shapes accept presentation aliases but custom keys stay exact',()=>{
 const w={crypto:webcrypto},document={readyState:'loading',addEventListener(){}};vm.runInNewContext(read('school-identity.js'),{window:w,document,localStorage:cache(),Uint8Array});
 for(const text of [key,'SK-ABCDEFGHJKLM-NPQRSTUVWXYZ'])assert.equal(w.SchoolIdentity.generatedKeyPresentation509(' '+text.toLowerCase().replaceAll('-','\u2011')+' '),text);
 for(const text of ['Mixed Case Secret517','SK-invalid-custom-value','SK-000000000000000000000000',key+'2'])assert.equal(w.SchoolIdentity.generatedKeyPresentation509(text),'');
});
async function mount({role='admin',proof='exact'}={}){
 const origin={settings:{},users:[],v12:{}},user={id:'ADM',username:'owner517',role,active:true},isManager=role==='admin',grant='MG375-'+'a'.repeat(64);
 const w={db:origin,currentUser:null,__workspaceEpoch:'epoch517',__schoolNativeMultiSchool489:true,SchoolEntryIsolation:{native:true,demo:false},SchoolOfflineData:{installationId:()=> 'INSTALLATION-SYNTHETIC517'},SchoolLogin:{assertCurrent490(){}},SchoolHybrid435:{prepareLogin:async()=>({schoolId:school,endpoint})},SchoolHosted489:{profile:()=>null},SchoolSyncProfileCore:require(path.join(raw,'sync-profile-core.js')),SchoolAdminSchoolLink:{manager:u=>u?.role==='admin'},SchoolAutoSync:{prepareIsolatedLogin494:out=>({database:structuredClone(out.database),revision:0})}};
 const reply={ok:true,schoolId:school,endpoint,revision:0,user,scoped:!isManager,adminKeyVerified:isManager,syncAuthorized:isManager,passwordOnlyLogin461Version:1,managerCredential375:grant,database:{settings:{schoolCode:school},users:[user],v12:{tenant:{schoolId:school}}},verifiedSchoolKey425:{endpoint,schoolId:proof==='other'?'SCH-OTHERZZ':school,token:key}};
 if(proof==='none')delete reply.verifiedSchoolKey425;
 w.SchoolServer={defaultEndpoint:endpoint,login:async()=>reply};const document={readyState:'loading',addEventListener(){},getElementById:()=>null};let mounted;
 const timers=new Set(),startTimer=(fn,ms)=>{const t=setTimeout(fn,ms);timers.add(t);return t;},stopTimer=t=>{timers.delete(t);clearTimeout(t);};
 w.schoolAppNavigate=url=>{const u=new URL(url),action=u.hostname,id=u.searchParams.get('id');queueMicrotask(()=>{if(action==='workspace-school-read489')w.SchoolWorkspaceEntry.receive(id,{ok:true,workspaceFile:'school517.json',cacheHash:''});else if(action==='workspace-school-login489'){mounted=structuredClone(w.__workspaceSchoolLogin489.database);w.SchoolWorkspaceEntry.receive(id,{ok:true});}else w.SchoolWorkspaceEntry.receive(id,{ok:false,message:'Unexpected native command '+action});});return true;};
 vm.runInNewContext(read('entry-workspace.js'),{window:w,document,navigator:{onLine:true},localStorage:cache(),setTimeout:startTimer,clearTimeout:stopTimer,URL,URLSearchParams,Uint8Array,console});
 try{await w.SchoolWorkspaceEntry.loginSchool489(user.username,'SyntheticPass517',school);assert.ok(mounted);return {mounted,reply};}
 finally{for(const t of timers)clearTimeout(t);}
}
test('first authenticated admin mount preserves verified creator key but not in server baseline',async()=>{const {mounted}=await mount();assert.equal(mounted.settings.syncToken,key);assert.equal(mounted.settings.fixedSecurityCode,key);assert.equal(mounted.settings.syncV6.token,key);assert.equal(mounted.v12.tenant.token,key);assert.equal(mounted._localSync302.database.settings.syncToken,undefined);});
test('first admin mount never substitutes a missing or other-school proof',async()=>{for(const proof of ['none','other']){const {mounted}=await mount({proof});assert.equal(mounted.settings.syncToken,undefined);assert.equal(mounted.settings.syncV6.token,'');assert.equal(mounted.v12.tenant.token,undefined);}});
test('portal first mount never persists a malicious shared-key receipt',async()=>{const {mounted}=await mount({role:'parent'});assert.equal(mounted.settings.syncToken,undefined);assert.equal(mounted.settings.fixedSecurityCode,undefined);assert.equal(mounted.v12.tenant.token,undefined);});
