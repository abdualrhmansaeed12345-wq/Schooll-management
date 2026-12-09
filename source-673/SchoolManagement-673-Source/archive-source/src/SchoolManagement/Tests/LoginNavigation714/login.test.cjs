'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path'),fs=require('node:fs'),{webcrypto}=require('node:crypto');
const app=process.env.SCHOOL_TEST_APP||path.resolve(__dirname,'../..'),raw=path.join(app,'Resources/Raw');
const page=fs.readFileSync(path.join(raw,'index.html'),'utf8'),read=name=>fs.readFileSync(path.join(raw,name),'utf8');
const core=require(path.join(raw,'workspace-core.js')),school='SCH-ABCDE2',secret='Demo-Test714!';
const manager=read('admin-school-link.js').split('\n').find(l=>l.startsWith('function manager(u)'));
const exactFunction=prefix=>page.slice(0,page.indexOf('async function loginOneDevice(credentials)')).split('\n').filter(l=>l.startsWith(prefix)).at(-1);
const controller=page.slice(page.indexOf('async function loginOneDevice(credentials)'),page.indexOf('function cfgSchoolForError436()'));
const seed={};const derived=core.securePassword(seed,secret,webcrypto);
async function environment(options={}){
 await derived;
 const actor={...seed,id:'QA714',username:'operator',role:options.role||'accountant',active:!options.disabled};
 const db={settings:{schoolCode:school,offlineAccount:{installationId:options.foreign?'other':'QA-device'}},v12:{tenant:{schoolId:school}},users:options.first?[]:[actor]};
 const state={loginBusy:false},log={discovery:0,remote:0,finished:[],errors:[]};
 const approved='https://school714.example.invalid/api/sync';
 const ctx={state,crypto:webcrypto,SchoolWorkspaceCore:core,db,currentUser:null,__workspaceEpoch:'QA',navigator:{onLine:options.online!==false},Date,console,
   SchoolSyncProfileCore:{schoolCode:s=>s.toUpperCase(),schoolValid:s=>s===school},
   SchoolWorkspaceEntry:{requiresOfficialVerification:()=>!!options.official},SchoolServer:{config:x=>({...x})},
   SchoolHybrid435:{prepareLogin:async()=>{log.discovery++;if(options.delay)await new Promise(r=>setTimeout(r,options.delay));
     if(options.changeWorkspace)ctx.__workspaceEpoch='changed';return {schoolId:school,endpoint:approved};},canUseLocal:()=>true},
   SchoolDeviceRevocations326:{blockedLocal:()=>!!options.revoked,mayVerify:()=>true,beginVerification:()=>({}),verifiedOnline:async()=>{}},
   SchoolFirstLoginOtp:{requires:()=>!!options.otp,handleError:async()=>false},
   loginInputs:()=>({}),D:()=>ctx.db,syncConfig:()=>({endpoint:'https://previous714.example.invalid/api/sync',schoolId:school}),
   canLinkSchoolHere:()=>false,boundHere:()=>!options.otp,clearScopedConnection(){},installationId:()=>'QA-device',
   networkFailure:()=>false,setLoginError:e=>log.errors.push(e),
   remoteLogin:async(name,password,config)=>{log.remote++;assert.equal(config.endpoint,approved);if(options.refuse)throw Error('الحساب غير معتمد');return actor;},
   finishLogin:async u=>{log.finished.push({role:u.role,id:u.id});ctx.currentUser=u;return true;}
 };
 ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(manager+'\nwindow.SchoolAdminSchoolLink={manager,trustedHere424:()=>'+String(!options.untrusted)+'};\n'+exactFunction('function administrativeLogin495(')+'\n'+exactFunction('async function verifyLocal(')+'\n'+controller,ctx);
 return{log,ctx,login:(password=secret)=>ctx.loginOneDevice({schoolId:school,connectAccount:true,username:actor.username,password})};
}
for(const role of ['admin','accountant','teacher','parent'])test('approved '+role+' signs in on this device while offline',async()=>{
 const h=await environment({role,online:false});assert.equal(await h.login(),true,h.log.errors.join());
 assert.deepEqual(h.log.finished,[{id:'QA714',role}]);assert.equal(h.log.remote,0);
 assert.equal(h.log.discovery,process.env.SCHOOL_MEASURE_BASE?1:0);
});
for(const key of ['first','official','foreign','untrusted','revoked','otp'])test(key+' still verifies the requested school with its service',async()=>{
 const h=await environment({[key]:true,role:key==='untrusted'?'admin':'accountant',refuse:true});
 assert.equal(await h.login(),false);assert.equal(h.log.discovery,1);assert.equal(h.log.remote,1);
 assert.deepEqual(h.log.finished,[]);
});
test('disabled account and incorrect password cannot start a local session',async()=>{
 for(const options of [{disabled:true},{}]){const h=await environment({...options,refuse:true});
  assert.equal(await h.login(options.disabled?secret:'Different714!'),false);assert.deepEqual(h.log.finished,[]);}
});
if(!process.env.SCHOOL_MEASURE_BASE)test('switch during outstanding route discovery cannot complete the old login',async()=>{
 const h=await environment({official:true,changeWorkspace:true});assert.equal(await h.login(),false);
 assert.equal(h.log.remote,0);assert.deepEqual(h.log.finished,[]);assert.match(h.log.errors[0],/تغيّرت مساحة/);
});
if(process.env.SCHOOL_MEASURE_LATENCY)test('median approved login with 200 ms of simulated route latency and the production password verifier',async()=>{
 const times=[];for(let i=0;i<7;i++){const h=await environment({delay:200});const start=performance.now();assert.equal(await h.login(),true);times.push(performance.now()-start);}
 times.sort((a,b)=>a-b);console.log('Approved login median (7): '+times[3].toFixed(1)+' ms');
});
