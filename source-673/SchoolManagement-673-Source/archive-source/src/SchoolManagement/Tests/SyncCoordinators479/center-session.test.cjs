'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=process.env.SCHOOL_COORDINATOR_SOURCE_ROOT||path.resolve(__dirname,'../..');
const supportRoot=process.env.SCHOOL_COORDINATOR_SUPPORT_ROOT||path.resolve(__dirname,'../..');
const source=fs.readFileSync(path.join(root,'Resources/Raw/school-sync-center.js'),'utf8');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
async function until(predicate){for(let i=0;i<80;i++){if(predicate())return;await Promise.resolve();}assert(predicate(),'the actual coordinator reached the requested asynchronous boundary');}
function fixture(){
 const db={settings:{schoolCode:'SCH-SYNTHETIC479-A',syncUrl:'https://school-a.invalid/api/sync'},v12:{tenant:{registered:true}},_localSyncAck317:{operations:[{operationId:'OP479-A',payloadHash:'original-479',status:'Rejected'}]}};
 const user={id:'ADM479-A',username:'manager479-a',role:'admin',active:true};
 const elements=new Map(),events=[],calls=[],storage=new Map();
 let paused=false;
 const status=()=>({textContent:'Current session status',closest:()=>null});
 for(const name of ['schoolSetupStatus','ssuStatus-download','ssuStatus-test','ssuStatus-sync','ssuStatus-native-recovery387'])elements.set(name,status());
 const w={db,currentUser:user,__workspaceEpoch:'SESSION479-A',__schoolNativeInstallationId:'DEVICE479',__v113SessionPassword:'Synthetic-Password-479-A',SchoolEntryIsolation:{demo:false},
  SchoolSyncProfileCore:{config:x=>({endpoint:x.settings.syncUrl,schoolId:x.settings.schoolCode,token:x.settings.syncToken||'synthetic-token479'}),registered:x=>x.v12?.tenant?.registered===true},
  SchoolSetupCore:{manager:u=>!!u&&u.role==='admin'&&u.active!==false,pendingRegistration:()=>false},
  SchoolAutoSync:{state:()=>({running:false,paused}),pause(){paused=true;calls.push('pause');},resume(){paused=false;calls.push('resume');}},
  SchoolSyncActions:{download:async()=>true,sync:async()=>{calls.push('sync');return true;}},
  SchoolSyncAck317:{},SchoolOfflineData:{committed:async()=>true},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
  confirm:()=>true,prompt:()=> 'Synthetic repair reason',toast:text=>calls.push(['toast',text]),location:{href:''}
 };
 const d={readyState:'loading',getElementById:id=>elements.get(id)||null,querySelectorAll:()=>[],querySelector:()=>null,addEventListener:(name,fn)=>events.push({name,fn})};
 const context=vm.createContext({window:w,document:d,localStorage:w.localStorage,setTimeout:()=>0,clearTimeout(){},TextEncoder,TextDecoder,URL,console});
 vm.runInContext(source,context,{filename:'school-sync-center.js'});
 const switchSession=(mode='school')=>{
  if(mode==='school'){
   w.db={settings:{schoolCode:'SCH-SYNTHETIC479-B',syncUrl:'https://school-b.invalid/api/sync'},v12:{tenant:{registered:true}},_localSyncAck317:{operations:[]}};
   w.currentUser={id:'ADM479-B',username:'manager479-b',role:'admin',active:true};w.__workspaceEpoch='SESSION479-B';
  }else if(mode==='user')w.currentUser={id:'ADM479-B',username:'manager479-b',role:'admin',active:true};
  else if(mode==='epoch')w.__workspaceEpoch='SESSION479-B';
  else if(mode==='disabled')w.currentUser.active=false;
  else if(mode==='generation')w.__schoolUiGeneration313='DOCUMENT479-B';
  else if(mode==='installation')w.__schoolNativeInstallationId='DEVICE479-B';
  else if(mode==='password')w.__v113SessionPassword='Synthetic-Password-479-B';
  else if(mode==='token')w.db.settings.syncToken='synthetic-token479-b';
  for(const element of elements.values())element.textContent='New session status';
 };
 return{w,d,db,user,elements,calls,events,api:w.SchoolSyncCenter,switchSession,summary:()=>elements.get('schoolSetupStatus').textContent,load:name=>vm.runInContext(fs.readFileSync(path.join(supportRoot,'Resources/Raw',name),'utf8'),context,{filename:name})};
}
for(const mode of ['school','user','epoch','disabled','generation','installation','password','token'])test('late failure cannot replace the '+mode+' session status',async()=>{
 const h=fixture(),response=deferred();let started=false;
 h.w.SchoolSyncActions.download=()=>{started=true;return response.promise;};
 const live=h.api.run('download');await until(()=>started);h.switchSession(mode);const exact=JSON.stringify(h.w.db);
 response.reject(Object.assign(Error('Previous session failure 479'),{code:'SESSION_CHANGED'}));
 assert.equal(await live,false);assert.equal(h.summary(),'New session status');assert.equal(h.elements.get('ssuStatus-download').textContent,'New session status');
 assert.equal(JSON.stringify(h.w.db),exact);assert(!h.calls.some(c=>Array.isArray(c)&&c[0]==='toast'));
});
test('a current-session error remains visible and releases the coordinator for retry',async()=>{
 const h=fixture();h.w.SchoolSyncActions.download=async()=>{throw Error('Current session failure 479');};
 assert.equal(await h.api.run('download'),false);assert.equal(h.summary(),'Current session failure 479');
 let called=0;h.w.SchoolSyncActions.download=async()=>{called++;return{ok:true,revision:2};};
 assert.equal((await h.api.run('download')).ok,true);assert.equal(called,1);
});
test('a repair finishing after a school switch cannot start synchronization for the new school',async()=>{
 const h=fixture(),repair=deferred();let started=false;
 h.w.SchoolSyncAck317.revalidateRejected=()=>{started=true;return repair.promise;};
 const live=h.api.run('revalidate:OP479-A');await until(()=>started);h.switchSession();const exact=JSON.stringify(h.w.db);
 repair.resolve(true);assert.equal(await live,false);assert(!h.calls.includes('sync'));assert(!h.calls.includes('resume'));
 assert.equal(h.summary(),'New session status');assert.equal(JSON.stringify(h.w.db),exact);assert.equal(h.db._localSyncAck317.operations[0].payloadHash,'original-479');
});
test('a current-session repair continues with one sync and restores its prior automatic state',async()=>{
 const h=fixture();h.w.SchoolSyncAck317.revalidateRejected=async()=>true;
 assert.equal(await h.api.run('revalidate:OP479-A'),true);assert.equal(h.calls.filter(x=>x==='sync').length,1);assert.equal(h.calls.filter(x=>x==='resume').length,1);
 assert.equal(h.db._localSyncAck317.operations[0].payloadHash,'original-479');
});
test('a previously paused coordinator stays paused after current-session repair',async()=>{
 const h=fixture();h.w.SchoolAutoSync.pause();h.calls.length=0;h.w.SchoolSyncAck317.revalidateRejected=async()=>true;
 assert.equal(await h.api.run('revalidate:OP479-A'),true);assert.equal(h.calls.filter(x=>x==='resume').length,0);
});
test('native recovery cannot navigate the replacement school after waiting for the old save',async()=>{
 const h=fixture(),saved=deferred();h.w.__schoolNativeHost=true;let started=false;
 h.w.SchoolOfflineData.committed=()=>{started=true;return saved.promise;};
 const live=h.api.run('native-recovery387');await until(()=>started);h.switchSession();saved.resolve(true);
 assert.equal(await live,false);assert.equal(h.w.location.href,'');assert.equal(h.summary(),'New session status');
});
test('busy deduplication preserves the original request until it settles',async()=>{
 const h=fixture(),response=deferred();let calls=0;
 h.w.SchoolSyncActions.download=()=>{calls++;return response.promise;};
 const live=h.api.run('download');await until(()=>calls===1);assert.equal(await h.api.run('download'),false);assert.equal(calls,1);
 response.resolve({ok:true});assert.equal((await live).ok,true);
 h.w.SchoolSyncActions.download=async()=>{calls++;return{ok:true};};assert.equal((await h.api.run('download')).ok,true);assert.equal(calls,2);
});
test('a replaced session cannot send a delayed inspection callback with the old credentials',async()=>{
 const h=fixture(),beforeSend=deferred();let started=false,sent=0;
 h.w.v1392SyncRequest=async()=>{sent++;return{ok:true};};
 h.w.SchoolSyncAck317.inspectRejected472=async send=>{started=true;await beforeSend.promise;await send({action:'sync_status'});return{operations:[],remaining:0};};
 const live=h.api.run('self-check472');await until(()=>started);h.switchSession();beforeSend.resolve();
 assert.equal(await live,false);assert.equal(sent,0);assert.equal(h.summary(),'New session status');
});
test('changing school after the first ACK page stops further status requests',async()=>{
 const h=fixture(),first=deferred();let pages=0;
 h.db._localSyncAck317.operations=Array.from({length:51},(_,i)=>({operationId:'OP479-'+i,status:'Pending',payloadHash:'original-'+i}));
 h.w.SchoolSyncAck317.statusCheck=async()=>{pages++;if(pages===1)await first.promise;};
 const live=h.api.run('ack-status');await until(()=>pages===1);h.switchSession();first.resolve();
 assert.equal(await live,false);assert.equal(pages,1);assert.equal(h.db._localSyncAck317.operations.length,51);
 assert(h.db._localSyncAck317.operations.every(x=>x.status==='Pending'));
});
test('a stale finally block cannot enable buttons belonging to a replacement screen',async()=>{
 const h=fixture(),response=deferred();let started=false,button={dataset:{},disabled:false};
 h.d.querySelectorAll=selector=>selector==='#schoolSyncCenter button'?[button]:[];
 h.w.SchoolSyncActions.download=()=>{started=true;return response.promise;};
 const live=h.api.run('download');await until(()=>started);assert.equal(button.disabled,true);h.switchSession();button={dataset:{},disabled:true};
 response.reject(Error('Previous session failure'));assert.equal(await live,false);assert.equal(button.disabled,true);
 let retried=0;h.w.SchoolSyncActions.download=async()=>{retried++;return true;};assert.equal(await h.api.run('download'),true);assert.equal(retried,1);
});
function connectionForm(h,{credentials=false}={}){
 const p=h.w.SchoolSyncProfileCore;
 Object.assign(p,{connectionType352:()=> 'api',connectionEndpoint352:value=>value,localProfile387:(_db,value)=>value,equivalent:(a,b)=>a.endpoint===b.endpoint&&a.schoolId===b.schoolId&&a.token===b.token,assertUpdate(){},apply(db,value,automatic){Object.assign(db.settings,{syncUrl:value.endpoint,schoolCode:value.schoolId,syncToken:value.token,autoSync:automatic});}});
 Object.assign(h.w.SchoolSetupCore,{schoolName:value=>value.trim(),ownerCredentials:(username,password)=>({username,password}),registrationMessage:()=> 'Registered synthetic school'});
 h.w.SchoolConnectionCore={endpoint:value=>value};h.w.SchoolWorkspaceCore={securePassword:async value=>{value.passwordHash='synthetic-hash479';}};
 h.w.saveDb=()=>true;h.w.setContent=()=>{};h.w.__schoolNativeHost=true;h.w.SchoolAutoSync.resumePolling=()=>{};
 h.db.settings.schoolName='Synthetic School A';h.db.settings.autoSync=true;h.db.users=[h.user];
 const prior=p.config(h.db),values={schoolName:'Synthetic School A',endpoint:'https://changed-school-a.invalid/api/sync',connectionType:'api',schoolId:prior.schoolId,securityToken:prior.token,ownerUsername:credentials?'updated-manager479':h.user.username,ownerPassword:credentials?'Synthetic-New-Password479':'',confirmPassword:credentials?'Synthetic-New-Password479':''};
 const form={elements:Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}])),__savedProfile:prior,__savedName:values.schoolName,__savedAutomatic:true};form.elements.automatic={checked:true};
 h.elements.set('schoolSetupForm',form);return form;
}
for(const credentials of [false,true])test('intentional connection '+(credentials?'and owner credential ':'')+'save still continues its requested action',async()=>{
 const h=fixture();connectionForm(h,{credentials});let seen;
 h.w.SchoolSyncActions.download=async()=>{seen={endpoint:h.w.db.settings.syncUrl,password:h.w.__v113SessionPassword};return{ok:true};};
 const out=await h.api.run('download');assert.equal(out?.ok,true);assert.equal(seen.endpoint,'https://changed-school-a.invalid/api/sync');
 if(credentials)assert.equal(seen.password,'Synthetic-New-Password479');
});
test('changing manager username without a new password never saves or starts the requested action',async()=>{
 const h=fixture(),form=connectionForm(h);form.elements.ownerUsername.value='changedmanager479';let downloaded=0,saved=0;
 h.w.saveDb=()=>{saved++;return true;};h.w.SchoolSyncActions.download=async()=>{downloaded++;return true;};
 assert.equal(await h.api.run('download'),false);assert.equal(saved,0);assert.equal(downloaded,0);
 assert.equal(h.user.username,'manager479-a');assert.equal(h.db.settings.syncUrl,'https://school-a.invalid/api/sync');assert.match(h.summary(),/كلمة مرور/);
});
test('a school switch while saving connection settings never starts the requested follow-up action',async()=>{
 const h=fixture(),saved=deferred();connectionForm(h);let waiting=false,downloaded=0;
 h.w.SchoolOfflineData.committed=()=>{waiting=true;return saved.promise;};h.w.SchoolSyncActions.download=async()=>{downloaded++;return true;};
 const live=h.api.run('download');await until(()=>waiting);h.switchSession();const exact=JSON.stringify(h.w.db);saved.resolve(true);
 assert.equal(await live,false);assert.equal(downloaded,0);assert.equal(h.summary(),'New session status');assert.equal(JSON.stringify(h.w.db),exact);
});
test('the actual reliable transport can renew the same manager grant and complete the requested operation',async()=>{
 const h=fixture();h.w.__schoolNativeInstallationId='SYNTHETIC-DEVICE-479';h.load('reliable-sync.js');
 const credential='MG375-'+'a'.repeat(64),requests=[];let saved=0;
 h.w.SchoolAutoSync.saveLocal370=async data=>{assert.equal(data,h.db);saved++;return true;};
 const raw=async(endpoint,packet)=>{
  requests.push({...packet});assert.equal(endpoint,h.db.settings.syncUrl);
  if(requests.length===1)throw Object.assign(Error('Synthetic grant renewal required'),{code:'SCHOOL_ADMIN_KEY_REQUIRED'});
  if(packet.action==='account_login')return{ok:true,schoolId:h.db.settings.schoolCode,user:{...h.user},managerCredential375Version:1,accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,authorizationOnly:true,managerCredential375:credential};
  assert.equal(packet.action,'ping');assert.equal(packet.managerCredential375,credential);return{ok:true,schoolId:h.db.settings.schoolCode,revision:1};
 };
 h.w.SchoolSyncActions.download=()=>h.w.SchoolReliableSync.request(h.db.settings.syncUrl,{action:'ping',schoolId:h.db.settings.schoolCode,username:h.user.username,password:h.w.__v113SessionPassword,installationId:h.w.__schoolNativeInstallationId},raw);
 const out=await h.api.run('download');assert.equal(out?.ok,true);assert.deepEqual(requests.map(x=>x.action),['ping','account_login','ping']);assert.equal(saved,1);
 assert.equal(h.db.settings.managerCredential375.credential,credential);assert.equal(h.w.currentUser,h.user);assert.equal(h.w.db,h.db);
});
for(const recovery of [false,true])test('the actual '+(recovery?'recovery':'registration')+' coordinator can complete its intentional readiness changes',async()=>{
 const h=fixture();connectionForm(h);h.elements.delete('schoolSetupForm');h.w.__schoolNativeInstallationId='SYNTHETIC-DEVICE-479';
 h.db.v12.tenant.registered=recovery;h.db.v12.tenant.revision=1;Object.assign(h.db.settings,{syncValidatedAt:'2026-11-02T00:00:00Z',syncValidatedEndpoint:h.db.settings.syncUrl,syncPolicyConfigured:true,autoSync:true});
 const actualCore=require(path.join(supportRoot,'Resources/Raw/school-setup-core.js'));
 h.w.SchoolSetupCore.prepareSchedule526=actualCore.prepareSchedule526;h.w.SchoolSetupCore.reconcileInitial526=actualCore.reconcileInitial526;
 h.w.SchoolSetupCore.endpoint=value=>value;h.w.SchoolSetupCore.registered=h.w.SchoolSyncProfileCore.registered;h.w.SchoolSetupCore.assertPublication=()=>true;h.w.SchoolSetupCore.accountSignature=users=>JSON.stringify(users.map(u=>u.id));
 h.w.SchoolOfflineData.downloaded=async()=>true;h.w.SchoolWorkspaceEntry={completeOfficial:async()=>true};h.w.SchoolAutoSync.rememberLogin=()=>{};
 const requests=[];let registeredSnapshot=null;h.w.v1392WebPost=async(_endpoint,packet)=>{requests.push(packet.action);if(packet.action==='register_school')registeredSnapshot=JSON.parse(JSON.stringify(packet.database));if(packet.action==='ping'&&!recovery)throw Object.assign(Error('Synthetic school not yet registered'),{code:'SCHOOL_NOT_REGISTERED'});if(packet.action==='security_settings')return{ok:true,deviceBindingEnabled:true,loginOtpEnabled:false};return{ok:true,schoolId:h.db.settings.schoolCode,revision:1};};
 h.w.SchoolServer={login:async()=>({ok:true,schoolId:h.db.settings.schoolCode,revision:1,database:recovery?{users:[{...h.user}]}:registeredSnapshot})};
 h.load('school-setup.js');const completed=await h.api.run(recovery?'recover':'register');assert.equal(completed,true,h.summary());
 if(!recovery){assert.equal(h.db.lessonPeriods.length,8);assert.equal(h.db.lessonPeriods[0].start,'07:30');assert.equal(h.db.v12.schoolCalendar.lessonsPerDay,8);}
 assert.equal(h.db.settings.setupRegistration323.phase,'Ready');assert.equal(h.db.v12.tenant.registered,true);assert.equal(h.db.settings.deviceBindingEnabled,true);
 assert.equal(h.db.settings.syncUrl,'https://school-a.invalid/api/sync');assert.equal(h.w.currentUser,h.user);assert.equal(h.w.db,h.db);
 assert.deepEqual(requests,recovery?['ping','security_settings']:['ping','register_school','security_settings']);
});
test('the actual binding-policy action completes without treating its saved policy as a new session',async()=>{
 const h=fixture();h.load('school-sync-actions.js');h.w.saveDb=()=>true;h.w.SchoolSchoolSetup={setStatus:h.api.setStatus};
 h.w.v1392SyncRequest=async()=>({ok:true,deviceBindingEnabled:true,loginOtpEnabled:false});
 assert.equal(await h.api.run('binding-policy'),true);assert.equal(h.db.settings.deviceBindingEnabled,true);assert.equal(h.db.settings.loginOtpEnabled,false);
});

function clickHostedRecovery635(h){
 const button={};
 const event={target:{closest:selector=>selector==='[data-hosted-recovery577]'?button:null},preventDefault(){this.prevented=true;}};
 for(const {fn} of h.events.filter(x=>x.name==='click'))fn(event);
 assert.equal(event.prevented,true);
}
test('hosted recovery sends a direct Windows WebView2 command without navigating',()=>{
 const h=fixture(),commands=[];
 h.w.__schoolNativeHost=true;h.db.settings.localRestoreAwaitingSyncSetup=true;
 h.w.chrome={webview:{postMessage:command=>commands.push(command)}};
 clickHostedRecovery635(h);
 assert.deepEqual(commands,['schoolapp://hosted-recovery577']);
 assert.equal(h.w.location.href,'');
});
test('hosted recovery keeps the existing native navigation path outside Windows WebView2',()=>{
 const h=fixture();h.w.__schoolNativeHost=true;h.db.settings.localRestoreAwaitingSyncSetup=true;
 clickHostedRecovery635(h);assert.equal(h.w.location.href,'schoolapp://hosted-recovery577');
});
test('hosted recovery refuses a non-restored or read-only workspace without sending a native command',()=>{
 for(const readOnly of [false,true]){
  const h=fixture(),commands=[];
  h.w.__schoolNativeHost=true;h.db.settings.localRestoreAwaitingSyncSetup=readOnly;
  if(readOnly)h.db._localSyncV2={quarantineReviewOnly512:true};
  h.w.chrome={webview:{postMessage:command=>commands.push(command)}};
  clickHostedRecovery635(h);assert.deepEqual(commands,[]);assert.equal(h.w.location.href,'');
  assert(h.calls.some(c=>Array.isArray(c)&&c[0]==='toast'));
 }
});
