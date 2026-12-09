'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),crypto=require('crypto');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),core=require(path.join(raw,'school-setup-core.js'));
const helper=fs.readFileSync(path.join(raw,'school-provisioning449.js'),'utf8'),html=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const start=html.indexOf('async function loginOneDevice(credentials)'),end=html.indexOf('function cfgSchoolForError436',start);
assert(start>=0&&end>start);const login=html.slice(start,end),school='SCH-QAAAAAAAAB22',other='SCH-QABBBBBBBB22';
function fixture(){
 const owner={id:'QA-OWNER',username:'admin',role:'admin',active:true};
 const data={settings:{schoolCode:school,syncUrl:'https://10.80.71.62:7463/api/sync',syncToken:'QA-only-safe-token-449'},v12:{tenant:{schoolId:school,registered:false}},users:[owner]};
 const seen={local:0,password:0,remote:0,finish:0,errors:[]},state={loginBusy:false};
 const w={db:data,crypto:crypto.webcrypto,__schoolNativeHost:true,__schoolDesktopHost:true,__workspaceSchool:school,__workspaceSchoolReady:false,
  __workspaceEpoch:'qa-epoch',__schoolUiGeneration313:7,__workspaceDemo:false,__workspaceOfficialLocked:false,__workspaceRecovery290:'',
  __schoolPreparedSetup449:{protocol:1,schoolId:school,ownerKeyFingerprint:'a'.repeat(64),profile:{schoolId:school},pristine:false,workspaceEpoch:'qa-epoch',documentGeneration:7},
  SchoolSyncProfileCore:{schoolCode:x=>String(x).trim().toUpperCase()},SchoolServer:{config:x=>x},
  SchoolSchoolSetup:{allowedLocal:a=>core.localAccountAllowed(data,a,w.__workspaceOfficialLocked),beginLocal:async()=>{seen.local++;}},
  SchoolWorkspaceEntry:{requiresOfficialVerification:()=>true}};
 const c=vm.createContext({window:w,state,URL,Uint8Array,console,navigator:{onLine:true},D:()=>data,
  loginInputs:()=>({username:'admin',password:'QA-password-449',button:{disabled:false}}),syncConfig:()=>({schoolId:data.settings.schoolCode,endpoint:data.settings.syncUrl,token:data.settings.syncToken}),
  verifyLocal:async(a,p)=>{seen.password++;return p==='QA-password-449';},finishLogin:async()=>{seen.finish++;return true;},
  remoteLogin:async()=>{seen.remote++;throw Error('QA remote required');},canLinkSchoolHere:()=>false,isManagement:core.manager,
  setLoginError:m=>seen.errors.push(m),cfgSchoolForError436:()=>data.settings.schoolCode});
 vm.runInContext(helper,c);vm.runInContext(login,c);return {w,c,data,owner,seen,async run(credentials={schoolId:school,username:'admin',password:'QA-password-449'}){c.credentials=credentials;return await vm.runInContext('loginOneDevice(credentials)',c);}};
}
(async()=>{
 const passed=[];async function check(name,fn){await fn();passed.push(name);console.log('PASS '+name);}
 await check('same-school unready installed workspace resumes local first owner',async()=>{const f=fixture();assert.equal(await f.run(),true);assert.equal(f.seen.local,1);assert.equal(f.seen.password,1);assert.equal(f.seen.remote,0);assert.equal(f.seen.finish,1);});
 await check('local first owner still requires the correct password',async()=>{const f=fixture();assert.equal(await f.run({schoolId:school,username:'admin',password:'wrong-QA'}),false);assert.equal(f.seen.local,0);assert.equal(f.seen.remote,0);assert.equal(f.seen.finish,0);});
 for(const [name,mutate] of [
  ['no installed descriptor',f=>delete f.w.__schoolPreparedSetup449],
  ['different native school',f=>f.w.__workspaceSchool=other],
  ['different installed school',f=>f.w.__schoolPreparedSetup449.schoolId=other],
  ['stale workspace epoch',f=>f.w.__workspaceEpoch='later'],
  ['stale document',f=>f.w.__schoolUiGeneration313=8],
  ['official locked workspace',f=>f.w.__workspaceOfficialLocked=true],
  ['already registered school',f=>f.data.v12.tenant.registered=true],
  ['non-owner local account',f=>{f.owner.role='teacher';}],
  ['business records before owner selection',f=>f.data.students=[{id:'QA-EXISTING-STUDENT'}]]
 ])await check(name+' cannot use prepared local bootstrap',async()=>{const f=fixture();mutate(f);await f.run();assert.equal(f.seen.local,0);assert.equal(f.seen.finish,0);});
 await check('different requested school never logs into prepared local account',async()=>{const f=fixture();await f.run({schoolId:other,username:'admin',password:'QA-password-449',connectAccount:true});assert.equal(f.seen.local,0);assert.equal(f.seen.finish,0);});
 const result={ok:true,checks:passed.length,passed};if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({ok:true,checks:passed.length}));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
