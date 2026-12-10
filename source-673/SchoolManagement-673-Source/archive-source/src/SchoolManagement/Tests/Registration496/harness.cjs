'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const P=require(path.join(raw,'sync-profile-core.js')),C=require(path.join(raw,'school-setup-core.js'));
const hosted=require(path.join(raw,'hosted-school489-core.js')),hybrid=require(path.join(raw,'hybrid-school435-core.js'));
const copy=x=>JSON.parse(JSON.stringify(x));
const endpoint='https://school496.fixture.example/api/sync',schoolId='SCH-SYNTHETIC496',invite='SYNTHETIC_INVITATION_496_'+'A'.repeat(18);
assert.equal(invite.length,43);
function harness(options={}){
 const db=copy(options.database||{settings:{schoolName:'Synthetic school496',schoolCode:schoolId,syncToken:'SYNTHETIC-SECURITY-496',syncUrl:endpoint,syncApiUrl:endpoint,syncValidatedEndpoint:endpoint,syncValidatedAt:'2026-11-06T00:00:00Z',localSetupPending:true,localSetupOwnerId:'A496'},users:[{id:'A496',username:'owner496',role:'admin',isFullAdmin:true,active:true,passwordChangedAt:'2026-11-06T00:00:00Z',passwordHash:'synthetic-hash'}],students:[],invoices:[],v12:{tenant:{schoolId,endpoint,token:'SYNTHETIC-SECURITY-496',registered:false,revision:0}}});
 const calls=[],persisted=[],events=[],timers=[],server=options.server||new Map(),document={readyState:'loading',getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}};
 const health=()=>({ok:true,schoolRegistrationEnabled:false,hostedPrimary489Version:1,hostedRegistration489Enabled:true,hostedEndpoint489:P.config(w.db).endpoint,storageWritable:true,syncAckVersion:317,operationDeltaVersion:1,...options.health});
 const w={db,currentUser:db.users[0],__schoolNativeHost:true,__schoolNativeInstallationId:'SYNTHETIC-INSTALLATION-496',__workspaceEpoch:'SYNTHETIC-EPOCH-496',__schoolUiGeneration313:496,__v113SessionPassword:'Synthetic496Password',crypto:webcrypto,SchoolSetupCore:C,SchoolHostedCore489:hosted,SchoolHybridCore435:hybrid,SchoolSyncProfileCore:P,SchoolConnectionCore:require(path.join(raw,'school-connection-core.js')),SchoolEntryIsolation:{demo:false},console,
  saveDb:()=>{persisted.push(JSON.stringify(w.db));return true;},SchoolOfflineData:{committed:async()=>{},downloaded:async()=>{events.push('downloaded');if(options.downloadError)throw Object.assign(Error(options.downloadError),{code:options.downloadError});}},
  SchoolAutoSync:{pause:()=>events.push('pause'),resumePolling:()=>events.push('resume'),rememberLogin:()=>events.push('baseline')},SchoolWorkspaceEntry:{completeOfficial:async()=>events.push('official')},confirm:()=>true,
  SchoolHybrid435:{profile:()=>options.profile||null},SchoolHosted489:{create(){throw Error('newDraft route must not run');},trust(){throw Error('trust route must not run');}},
  SchoolStudentManagement292Core:{ensure:()=>events.push('initial-migration')}
 };
 w.SchoolSyncCenter={config:()=>P.config(w.db),auth:()=>({password:w.__v113SessionPassword}),show:()=>{},setStatus:(kind,value)=>events.push({kind,value})};
 w.SchoolConnectionRepair={test:async()=>{await options.onTest?.(w);return health();}};
 w.SchoolServer={login:async(_name,_pass,config,device)=>{events.push('login');assert.equal(config.schoolId,schoolId);assert.equal(device,w.__schoolNativeInstallationId);if(options.loginError)throw Object.assign(Error(options.loginError),{code:options.loginError});return{ok:true,schoolId,revision:0,database:copy(w.db)};}};
 w.v1392WebPost=async(ep,body)=>{calls.push({endpoint:ep,body:copy(body)});assert.equal(ep,P.config(w.db).endpoint);await options.beforePost?.(body,w,server);
  if(body.action==='health')return health();
  if(body.action==='ping'){if(server.has(body.schoolId)||options.existing)return{ok:true,schoolId:body.schoolId,revision:0};throw Object.assign(Error('Synthetic school is missing'),{code:'SCHOOL_NOT_REGISTERED'});}
  if(['register_school','hosted_register489'].includes(body.action)){
   if(options.registerError)throw Object.assign(Error(options.echoInvite?'Synthetic denial '+body.registrationInvite489:options.registerError),{code:options.registerError,status:403,details:{code:options.registerError,registrationInvite489:body.registrationInvite489}});
   server.set(body.schoolId,copy(body.database));if(options.lostReply)throw Object.assign(Error('Synthetic lost reply'),{code:'SYNC_ACK_TIMEOUT'});
   return{ok:true,schoolId:body.schoolId,revision:0,...(body.action==='hosted_register489'?{hostedPrimary489Version:1,endpoint:ep,roundtripVerified:true}:{}),...options.receipt};
  }
  if(body.action==='security_settings')return{ok:true,loginOtpEnabled:false,deviceBindingEnabled:true};throw Error('Unexpected action '+body.action);
 };
 const context=vm.createContext({window:w,document,URL,Uint8Array,TextEncoder,TextDecoder,console,setTimeout:(fn,delay)=>{timers.push({fn,delay});return timers.length;},clearTimeout(){}});
 vm.runInContext(fs.readFileSync(path.join(raw,'school-setup.js'),'utf8'),context,{filename:'actual-school-setup496.js'});
 return{w,db,calls,persisted,events,timers,server,health,config:()=>P.config(w.db),actions:()=>calls.map(x=>x.body.action),register:args=>w.SchoolSchoolSetup.register(args),test:()=>w.SchoolSchoolSetup.testConnection(),load:name=>vm.runInContext(fs.readFileSync(path.join(raw,name),'utf8'),context,{filename:'actual-'+name})};
}
module.exports={harness,endpoint,schoolId,invite,copy,C,P,hosted};
