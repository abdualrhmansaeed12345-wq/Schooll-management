'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const C=require(path.join(raw,'school-setup-core.js'));
const html=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const begin=html.indexOf(' const receipt574=String(window.__schoolDisasterRecovery574');
const end=html.indexOf(' // Each scoped account owns its native file',begin);
assert(begin>0&&end>begin);
const actual=html.slice(begin,end);
const code='SCH-RESTOREAA',scope='a'.repeat(32);
function fixture(){
 const user={id:'manager',username:'manager',role:'manager',active:true};
 const data={settings:{schoolCode:code,workspaceOfficialAuthenticated:true,localRestoreAwaitingSyncSetup:true,autoSync:false,syncEnabled:false},v12:{tenant:{schoolId:code,registered:true}},users:[user]};
 const context={native:true,receiptSchool:code,scope,locked:true,ready:true,demo:false};
 return {user,data,context};
}
test('native approved restored manager only; no identity changes, scoped account, branch or demo admission',()=>{
 const {user,data,context}=fixture();
 assert(C.localDisasterManager574(data,user,code,context));
 for(const field of ['native','locked','ready'])assert(!C.localDisasterManager574(data,user,code,{...context,[field]:false}));
 for(const ctx of [{...context,scope:''},{...context,receiptSchool:'SCH-OTHERAA'},{...context,demo:true}])assert(!C.localDisasterManager574(data,user,code,ctx));
 assert(!C.localDisasterManager574(data,user,'SCH-OTHERAA',context));
 assert(!C.localDisasterManager574(data,{...user},code,context));
 for(const patch of [{role:'teacher'},{branchId:'branch'},{active:false},{deletedAt:'now'}]){
  const u={...user,...patch};assert(!C.localDisasterManager574({...data,users:[u]},u,code,context));
 }
 assert(!C.localDisasterManager574({...data,settings:{...data.settings,localRestoreAwaitingSyncSetup:false}},user,code,context));
 assert(!C.localDisasterManager574({...data,v12:{...data.v12,scopedBootstrap:true}},user,code,context));
});
async function run({passwordOK=true,change=false,revoked=false,requested=code,native=true}={}){
 const {user,data}=fixture();const calls=[];let current=data;
 const w={__schoolDisasterRecovery574:code,__schoolRecoveryScope406:scope,__schoolNativeHost:native,__workspaceSchoolReady:true,
 SchoolEntryIsolation:{locked:()=>true,demo:false},SchoolSetupCore:C,SchoolDeviceRevocations326:{blockedLocal:()=>revoked},SchoolAutoSync:{pause:()=>calls.push('pause')}};
 const fn=vm.runInNewContext('(async()=>{'+actual+';return "normal-route";})',{window:w,D:()=>current,d:data,local:user,cfg:{schoolId:code},credentials:{schoolId:requested},f:{password:'fixture'},administrativeLogin495:()=>true,verifyCurrent490:async()=>{calls.push('password');if(change)current={};return passwordOK;},finishLogin:async()=>{calls.push('local-login');return 'local';}});
 return {fn,calls};
}
test('actual recovery login branch authenticates the stored manager before returning to normal local login',async()=>{
 const {fn,calls}=await run();assert.equal(await fn(),'local');assert.deepEqual(calls,['password','pause','local-login']);
});
test('actual recovery branch rejects wrong password, foreign identity, revoked account and changing workspace',async()=>{
 for(const options of [{passwordOK:false},{requested:'SCH-OTHERAA'},{revoked:true},{change:true},{native:false}]){
  const {fn,calls}=await run(options);await assert.rejects(fn(),/النسخة المستعادة/);assert(!calls.includes('local-login'));assert(!calls.includes('pause'));
 }
});
test('recovery never resumes auto synchronization as a consequence of local login',()=>{
 assert(html.includes('if(official449&&!loginDb?.settings?.localRestoreAwaitingSyncSetup)window.SchoolAutoSync?.resume?.()'));
 const auto=fs.readFileSync(path.join(raw,'admin-auto-sync.js'),'utf8');assert.match(auto,/if\(window\.db\?\.settings\?\.localRestoreAwaitingSyncSetup\)return false/);
});
