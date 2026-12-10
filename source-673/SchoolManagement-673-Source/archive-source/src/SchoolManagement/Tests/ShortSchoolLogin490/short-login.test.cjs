'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),sourceRoot=process.env.SCHOOL_LOGIN_SOURCE490||root;
const read=name=>fs.readFileSync(path.join(sourceRoot,'Resources/Raw',name),'utf8');
const P=require(path.join(sourceRoot,'Resources/Raw/sync-profile-core.js')),C=require(path.join(sourceRoot,'Resources/Raw/school-connection-core.js'));
const code='SCH-BBBBBB',other='SCH-AAAAAA',endpoint='https://school.fixture.invalid/api/sync',installation='SYNTHETIC-INSTALL490';
const copy=x=>JSON.parse(JSON.stringify(x)),later=()=>new Promise(r=>setImmediate(r));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};}
function dataset(role='teacher',school=code){
 return{settings:{schoolCode:school,syncUrl:endpoint,workspaceOfficialAuthenticated:true,offlineAccount:{username:'person',userId:'USER490',schoolId:school,endpoint,installationId:installation}},users:[{id:'USER490',username:'person',role,active:true}],students:[],staff:[],v12:{scopedBootstrap:!['admin','manager'].includes(role),tenant:{schoolId:school,endpoint,registered:true,revision:7},portalQueue:[]}};
}
function fixture(options={}){
 const fields={};for(const id of ['spLoginSchoolCode','spLoginUsername','spLoginPassword','spLoginSubmit','spLoginError','spEnrollCheckbox','spRememberUsername','loginUser','loginPass','loginError','spDesktopConnect','spDesktopDownload','spDesktopSchoolCode','spDesktopEndpoint','schoolHostedEndpoint490','schoolFirstLinkStatus440','schoolFirstCard440'])
  fields[id]={value:'',textContent:'',checked:false,disabled:false,hidden:true,focus(){},select(){}};
 fields.spLoginSchoolCode.value=options.selected===undefined?code:options.selected;fields.spLoginUsername.value='person';fields.spLoginPassword.value=options.password||'valid-pass';
 const events=[],calls={routes:[],network:[],read:0,commit:0,showPairing:0,transfers:[]},memory=new Map(),role=options.role||'teacher';
 const fresh={settings:{schoolCode:options.currentSchool===undefined?other:options.currentSchool,...(options.configured?{syncUrl:endpoint}:{})},users:options.local?[{id:'USER490',username:'person',role,active:true}]:[],students:[],staff:[],v12:{tenant:{}},_localSyncAck317:{operations:[{operationId:'UNCHANGED-A490',status:'Pending',payloadHash:'SYNTHETIC-HASH'}],groups:[]}};
 if(options.cachedActive)Object.assign(fresh,copy(options.cachedActive));
 const document={readyState:'loading',hidden:false,getElementById:id=>fields[id]||null,addEventListener:(name,fn)=>events.push({name,fn})};
 const w={db:fresh,currentUser:null,__workspaceEpoch:'E490',__schoolUiGeneration313:1,__schoolNativeHost:!!options.native,__schoolNativeMultiSchool489:!!options.native,__schoolDesktopHost:!!options.desktop,
  SchoolSyncProfileCore:P,SchoolConnectionCore:C,SchoolEntryIsolation:{native:!!options.native,demo:!!options.demo,school:options.isolatedSchool||'',locked:()=>!!options.locked,officialData:()=>!!options.official,rememberSchool(){},profiles:()=>[]},
  // A full manager must prepare a verified sync baseline on first admission.
  SchoolAutoSync:{prepareIsolatedLogin494(result,profile,account,device){
    if(result.adminKeyVerified!==true||result.syncAuthorized!==true||!result.managerCredential375||!device)throw Error('Unverified synthetic admin bootstrap');
    return {version:494,revision:result.revision,schoolId:profile.schoolId,accountId:account.id};
  }},
  SchoolOfflineData:{installationId:()=>installation,committed:async()=>true,bound:()=>options.bound!==false,downloaded:async()=>{if(options.onDownloaded)await options.onDownloaded(w,fields);return true;}},SchoolPassword:{matches:async(_account,password)=>{if(options.onPassword)await options.onPassword(w,fields);return password==='valid-pass';}},
  SchoolPortalCore:{role:a=>a?.role},SchoolAdminSchoolLink:options.manager?{manager:a=>['admin','manager'].includes(a?.role),trustedHere424:()=>true,login:async(_endpoint,body,send)=>send(body)}:undefined,
  SchoolSchoolSetup:{allowedLocal:()=>!!options.allowedLocal,beginLocal:async()=>{if(options.onBeginLocal)await options.onBeginLocal(w,fields);return true;},localSession:()=>true},
  SchoolConnection:{showPairing:()=>{calls.showPairing++;},pairingPending:()=>false},
  localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},crypto:crypto.webcrypto,navigator:{onLine:options.online!==false},console,setTimeout:()=>0,clearTimeout(){},confirm:()=>true,
  SchoolPortal:{syncSession(){}},SchoolWorkspaceEntry:options.native?undefined:{requiresOfficialVerification:()=>false,completeOfficial:async()=>true},
  v1392WebPost:async(ep,body)=>{calls.network.push({endpoint:ep,body:copy(body)});if(options.onPost)await options.onPost(w,fields,body);if(options.rejectPassword||body.password!=='valid-pass')throw Object.assign(Error('Synthetic wrong password'),{code:'LOGIN_FAILED'});const data=dataset(role,body.schoolId);return{ok:true,schoolId:body.schoolId,revision:7,database:data,user:data.users[0],...(['admin','manager'].includes(role)?{scoped:false,adminKeyVerified:true,syncAuthorized:true,passwordOnlyLogin461Version:1,managerCredential375:'MG375-'+'a'.repeat(64)}:{scoped:true})};},
  SchoolHybrid435:{prepareLogin:async(id,ep,settings)=>{calls.routes.push({schoolId:id,endpoint:ep,settings});if(options.onRoute)return options.onRoute(w,fields,id,ep,settings);return options.missing?null:{schoolId:id,endpoint};},canUseLocal:()=>!!options.lan,profile:()=>null}};
 const context={window:w,document,navigator:w.navigator,URL,URLSearchParams,TextEncoder,TextDecoder,Uint8Array,Buffer,Map,setTimeout,clearTimeout,console,MutationObserver:class{observe(){}disconnect(){}}};
 vm.createContext(context);vm.runInContext(read('school-server.js'),context,{filename:'school-server.js'});
 if(options.native){
  w.schoolAppNavigate=url=>{const u=new URL(url),id=u.searchParams.get('id');queueMicrotask(()=>{
   if(u.hostname==='workspace-school-read489'){calls.read++;w.SchoolWorkspaceEntry.receive(id,options.admissionDenied?{ok:false,message:'Synthetic signed device admission required'}:{ok:true,workspaceFile:'school-workspace-'+u.searchParams.get('schoolId')+'.json',...(options.targetCache?{database:copy(options.targetCache),cacheHash:'CACHE490'}:{})});}
   else if(u.hostname==='workspace-school-login489'){calls.commit++;calls.transfers.push(copy(w.__workspaceSchoolLogin489));w.SchoolWorkspaceEntry.receive(id,{ok:true});}
   else if(u.hostname==='login-remember406'){queueMicrotask(()=>w.SchoolLogin.receiveRemembered406(id,{ok:true}));}
   else throw Error('Unexpected native action '+u.hostname);
  });return true;};
  vm.runInContext(read('entry-workspace.js'),context,{filename:'entry-workspace.js'});
 }
 const html=read('index.html'),begin=html.indexOf('function canLinkSchoolHere(data){'),end=html.indexOf('\nAPI.login=loginOneDevice;',begin);
 assert(begin>0&&end>begin,'Active index login controller must be extracted from its actual source');
 Object.assign(context,{state:{loginBusy:false},loginInputs:()=>({username:fields.spLoginUsername.value,password:fields.spLoginPassword.value,button:fields.spLoginSubmit}),D:()=>w.db,
  syncConfig:()=>({schoolId:w.db.settings?.schoolCode||'',endpoint:w.db.settings?.syncUrl||'',token:''}),
  verifyLocal:async(account,password)=>{if(options.onVerifyLocal)await options.onVerifyLocal(w,fields);return !!account&&account.active!==false&&password==='valid-pass';},isManagement:()=>false,
  finishLogin:async(account)=>{w.currentUser=account;return true;},remoteLogin:async(username,password,cfg)=>{const result=await w.SchoolServer.login(username,password,cfg,installation);w.db=result.database;return result.database.users.find(x=>x.username===username);},
  setLoginError:value=>{fields.loginError.textContent=value;},installationId:()=>installation,boundHere:()=>true,clearScopedConnection(){},networkFailure:()=>false,toast(){}});
 vm.runInContext(html.slice(begin,end)+'\nwindow.SchoolV1393Revision={login:loginOneDevice};',context,{filename:'index.html#loginOneDevice'});
 vm.runInContext(read('portal-login.js'),context,{filename:'portal-login.js'});
 return{w,fields,calls,memory,document,context,source:fresh,login:()=>w.SchoolLogin.login()};
}
test('actual portal and index discover a trusted route from short school code with an empty default URL',async()=>{
 const h=fixture(),before=JSON.stringify(h.source._localSyncAck317);assert.equal(h.w.SchoolServer.defaultEndpoint,'');assert.equal(await h.login(),true);
 assert(h.calls.routes.length>=1);assert.equal(h.calls.network.length,1);assert.equal(h.calls.network[0].body.schoolId,code);assert.equal(h.calls.network[0].endpoint,endpoint);assert.equal(JSON.stringify(h.source._localSyncAck317),before);
 assert.equal(h.fields.spLoginSchoolCode.value,code);
});
test('direct SchoolServer lookup precedes missing-endpoint rejection and sends only to the resolved route',async()=>{
 const h=fixture();const r=await h.w.SchoolServer.login('person','valid-pass',{endpoint:'',schoolId:code},installation);assert.equal(r.schoolId,code);assert.equal(h.calls.network.length,1);assert.equal(h.calls.routes[0].schoolId,code);
});
test('missing school route never submits a password or exposes removed connection settings',async()=>{
 const h=fixture({missing:true});await assert.rejects(()=>h.w.SchoolServer.login('person','valid-pass',{endpoint:'',schoolId:code},installation),e=>e.code==='SCHOOL_CONNECTION_REQUIRED');
 assert.equal(h.calls.network.length,0);assert.equal(h.calls.showPairing,0);assert.equal(h.w.SchoolServer.pendingConnection(),null);
});
test('mismatched native route cannot receive credentials',async()=>{
 const h=fixture({onRoute:async()=>({schoolId:other,endpoint})});await assert.rejects(()=>h.w.SchoolServer.login('person','valid-pass',{endpoint:'',schoolId:code},installation));
 assert.equal(h.calls.network.length,0);
});
test('resolved phone loopback is rejected before credential transmission',async()=>{
 const h=fixture({onRoute:async()=>({schoolId:code,endpoint:'https://127.0.0.1:7443/api/sync'})});await assert.rejects(()=>h.w.SchoolServer.login('person','valid-pass',{endpoint:'',schoolId:code},installation));assert.equal(h.calls.network.length,0);
});
test('an existing configured endpoint keeps its ordinary login path',async()=>{
 const h=fixture({configured:true,currentSchool:code});assert.equal(await h.login(),true);assert.equal(h.calls.network.length,1);assert.equal(h.calls.network[0].endpoint,endpoint);
});
test('same-school local account with no remote URL still opens offline',async()=>{
 const h=fixture({currentSchool:code,local:true,allowedLocal:true,online:false,missing:true});assert.equal(await h.login(),true);assert.equal(h.calls.network.length,0);
});
test('offline wrong password cannot become an accepted local login',async()=>{
 const h=fixture({currentSchool:code,local:true,allowedLocal:true,online:false,missing:true,password:'wrong-pass'});assert.equal(await h.login(),false);assert.equal(h.w.currentUser,null);assert.equal(h.calls.network.length,0);
});
for(const key of ['school','username','password','epoch','database','generation'])test('change during public discovery rejects '+key+' before a password leaves',async()=>{
 const gate=deferred(),h=fixture({onRoute:()=>gate.promise}),run=h.login();await later();
 if(key==='school')h.fields.spLoginSchoolCode.value='SCH-CCCCCC';if(key==='username')h.fields.spLoginUsername.value='another';if(key==='password')h.fields.spLoginPassword.value='changed';
 if(key==='epoch')h.w.__workspaceEpoch='REPLACED';if(key==='database')h.w.db={settings:{schoolCode:'SCH-CCCCCC'},users:[]};if(key==='generation')h.w.__schoolUiGeneration313++;
 gate.resolve({schoolId:code,endpoint});assert.equal(await run,false);assert.equal(h.calls.network.length,0);assert.equal(h.w.currentUser,null);
});
test('direct server call also refuses a changed workspace while public resolution awaits',async()=>{
 const gate=deferred(),h=fixture({onRoute:()=>gate.promise}),run=h.w.SchoolServer.login('person','valid-pass',{endpoint:'',schoolId:code},installation);h.w.__workspaceEpoch='CHANGED';gate.resolve({schoolId:code,endpoint});await assert.rejects(()=>run);assert.equal(h.calls.network.length,0);
});
test('retry transport cannot reuse credentials after the selected school changes',async()=>{
 const h=fixture({onPost:async(_w,fields)=>{fields.spLoginSchoolCode.value='SCH-CCCCCC';throw Error('Synthetic lost response');}});
 h.w.SchoolReliableSync={request:async(ep,body,raw)=>{try{return await raw(ep,body);}catch{return raw(ep,body);}}};
 assert.equal(await h.login(),false);assert.equal(h.calls.network.length,1);assert.equal(h.w.currentUser,null);
});
for(const desktop of [false,true])for(const role of ['admin','manager','teacher','classHead','parent','student','accountant','controller'])test('cold '+(desktop?'Windows':'Android')+' entry uses isolated '+role+' workspace and preserves current outbox',async()=>{
 const h=fixture({native:true,desktop,role,manager:true,official:false}),before=JSON.stringify(h.source);assert.equal(await h.login(),true);assert.equal(h.calls.read,['admin','manager'].includes(role)?2:1);assert.equal(h.calls.commit,1);assert.equal(JSON.stringify(h.source),before);assert.equal(h.calls.transfers[0].schoolId,code);
 assert.equal(h.calls.routes[0].settings.isolatedSchool489,true);assert.equal(h.calls.network.length,1);
});
for(const role of ['admin','teacher','parent','student','accountant'])test('cold screen reopens cached '+role+' offline without discovery and preserves immutable pending records',async()=>{
 const cached=dataset(role);cached._localSyncAck317={operations:[{operationId:'B-PENDING490',status:'Pending',payloadHash:'B-HASH'},{operationId:'B-REJECTED490',status:'Rejected',payloadHash:'B-OLD'}],groups:[{id:'B-GROUP',completed:false}]};cached.v12.portalQueue=[{id:'PORTAL490',userId:'USER490',payload:{keep:true}}];
 const h=fixture({native:true,role,targetCache:cached,online:false,manager:true,official:false}),before=JSON.stringify(h.source);
 assert.equal(await h.login(),true);assert.equal(h.calls.network.length,0);assert.equal(h.calls.routes.length,0);assert.equal(h.calls.commit,1);assert.equal(JSON.stringify(h.calls.transfers[0].database),JSON.stringify(cached));assert.equal(JSON.stringify(h.source),before);
});
test('Windows school admission refusal on an empty screen precedes both credentials and route discovery',async()=>{
 const h=fixture({native:true,desktop:true,admissionDenied:true});assert.equal(await h.login(),false);assert.equal(h.calls.read,1);assert.equal(h.calls.network.length,0);assert.equal(h.calls.routes.length,0);assert.equal(h.calls.commit,0);
});
test('changed school during cached password proof cannot mount the prior selection',async()=>{
 const gate=deferred(),h=fixture({native:true,targetCache:dataset(),online:false,onPassword:()=>gate.promise}),run=h.login();await later();h.fields.spLoginSchoolCode.value='SCH-CCCCCC';gate.resolve();assert.equal(await run,false);assert.equal(h.calls.commit,0);assert.equal(h.calls.network.length,0);
});
test('missing foreign-school route preserves school A without sending credentials or opening setup',async()=>{
 const h=fixture({native:true,missing:true,official:true}),before=JSON.stringify(h.source);assert.equal(await h.login(),false);assert.equal(h.calls.read,1);assert.equal(h.calls.network.length,0);assert.equal(h.calls.commit,0);assert.equal(h.calls.showPairing,0);assert.equal(JSON.stringify(h.source),before);
});
test('UI labels and returning-school prefill describe the compact school code',()=>{
 const html=read('index.html'),portal=read('portal-login.js');assert.match(html,/<label>رمز المدرسة المختصر<input id="spLoginSchoolCode"/);assert.match(html,/id="spLoginUsername"[^>]*placeholder="أدخل اسم المستخدم"/);
 assert(portal.includes("schoolInput.value=window.SchoolEntryIsolation?.school||config().schoolId||''"));assert(portal.includes("event.target.id === 'spLoginSchoolCode'"));
});

for(const phase of ['password','local-session','downloaded-binding'])test('changing school during local '+phase+' await cannot authenticate the stale selection',async()=>{
 const gate=deferred(),options={currentSchool:code,local:true,allowedLocal:phase!=='downloaded-binding',online:false,missing:true};
 if(phase==='password')options.onVerifyLocal=()=>gate.promise;
 if(phase==='local-session')options.onBeginLocal=()=>gate.promise;
 if(phase==='downloaded-binding'){options.cachedActive=dataset();options.bound=false;options.onDownloaded=()=>gate.promise;}
 const h=fixture(options),run=h.login();await later();h.fields.spLoginSchoolCode.value='SCH-CCCCCC';gate.resolve();assert.equal(await run,false,'Stale local login must be refused');assert.equal(h.w.currentUser,null);assert.equal(h.calls.network.length,0);
});

function actualOffline(h){
 h.w.__schoolNativeInstallationId=installation;h.w.__schoolNativeSaveSeq=4;h.w.__schoolNativeSaveGeneration=1;h.w.__schoolNativeSaveDispatchedGeneration=1;
 h.calls.diskAcks=0;h.w.v139FlushNativeSave=()=>{queueMicrotask(()=>{h.w.__schoolNativeSavePending=false;h.calls.diskAcks++;h.w.v138NativeDbSaveComplete(4,true,'',1);});return true;};
 h.w.v139NativeSaveDatabase403=()=>{h.w.__schoolNativeSavePending=true;return true;};
 vm.runInContext(read('offline-data.js'),h.context,{filename:'offline-data.js'});
}
test('untrusted native admin data in a different active screen must not bypass first-device admission',async()=>{
 const h=fixture({native:true,currentSchool:code,selected:'SCH-CCCCCC',local:true,role:'admin',missing:true,online:false}),before=JSON.stringify(h.source);
 h.fields.spLoginUsername.value='admin';h.w.db.users[0].username='admin';
 h.w.SchoolSetupCore=require(path.join(sourceRoot,'Resources/Raw/school-setup-core.js'));actualOffline(h);
 h.w.saveDb=()=>{h.w.__schoolNativeSavePending=true;return true;};h.w.SchoolAutoSync={pause(){}};
 vm.runInContext(read('school-setup.js'),h.context,{filename:'school-setup.js'});
 assert.equal(h.w.SchoolSchoolSetup.allowedLocal(h.w.db.users[0]),true);
 const snapshot=JSON.stringify(h.source);
 assert.equal(await h.login(),false,'An unmounted school record is not a verified native per-account workspace');
 assert.equal(JSON.stringify(h.source),snapshot);
 assert.equal(h.calls.diskAcks,0);assert.equal(h.calls.network.length,0);
 assert.match(h.fields.spLoginError.textContent,/تعذّر تحديد عنوان خادم المدرسة/);
});
test('native cached binding is not declared logged in before a durable on-disk ACK',async()=>{
 const data=dataset();data.settings.offlineAccount.endpoint='https://previous.fixture.invalid/api/sync';
 const h=fixture({native:true,currentSchool:code,cachedActive:data,targetCache:data,online:false,missing:true}),before=h.w.db,epoch=h.w.__workspaceEpoch,generation=h.w.__schoolUiGeneration313;
 actualOffline(h);h.w.SchoolSchoolSetup.localSession=()=>false;h.w.SchoolEntryIsolation.locked=()=>true;h.w.SchoolEntryIsolation.officialData=()=>true;h.w.__workspaceSchoolReady=true;
 const navigate=h.w.schoolAppNavigate;h.w.schoolAppNavigate=url=>url==='schoolapp://session-set'?true:navigate(url);
 assert.equal(await h.login(),false,'No synthetic local save ACK was delivered; do not claim an authenticated session');
 assert.equal(h.calls.diskAcks,0);
 assert.equal(h.w.db,before);assert.equal(h.w.__workspaceEpoch,epoch);assert.equal(h.w.__schoolUiGeneration313,generation);
 assert.equal(h.calls.network.length,0);assert.equal(h.calls.commit,1);
 assert.equal(h.calls.transfers[0].database.settings.offlineAccount.endpoint,'https://previous.fixture.invalid/api/sync');
 assert.equal(h.w.SchoolLogin.isBusy(),false);
});
