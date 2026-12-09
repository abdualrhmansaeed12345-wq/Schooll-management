'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw'),read=name=>fs.readFileSync(path.join(raw,name),'utf8');
const C=require(path.join(raw,'school-connection-core.js')),P=require(path.join(raw,'sync-profile-core.js'));
const school='SCH-FIRSTLINK',other='SCH-ORIGINALZ',endpoint='https://first-link.fixture.invalid/api/sync';
const clone=value=>JSON.parse(JSON.stringify(value));
function fixture(options={}){
 const calls=[],nodes=new Map(),events=[],actions=[];
 function element(tag){const node={tagName:tag.toUpperCase(),dataset:{},value:'',innerHTML:'',textContent:'',children:[],appendChild(child){this.children.push(child);nodes.set(child.id,child);return child;},remove(){nodes.delete(this.id);},querySelector(){return null;},querySelectorAll(){return[];},focus(){},scrollIntoView(){},setAttribute(){}};return node;}
 for(const id of ['spLoginForm','spLoginSchoolCode','spLoginUsername','spLoginPassword']){const node=element(id==='spLoginForm'?'form':'input');node.id=id;nodes.set(id,node);}
 nodes.get('spLoginSchoolCode').value=school;nodes.get('spLoginUsername').value='person508';nodes.get('spLoginPassword').value='SyntheticPassword508';
 const db={settings:{schoolCode:other,syncUrl:'https://original.fixture.invalid/api/sync',workspaceOfficialAuthenticated:true,deviceBindingEnabled:true},v12:{tenant:{schoolId:other,registered:true}},users:[],students:[{id:'KEEP508'}],_localSyncAck317:{operations:[{operationId:'IMMUTABLE508',status:'Pending',payloadHash:'unchanged'}],groups:[]}};
 const document={readyState:'loading',getElementById:id=>nodes.get(id)||null,addEventListener:(type,fn)=>events.push({type,fn}),createElement:element};
 const w={db,currentUser:null,__workspaceEpoch:'E508',__schoolUiGeneration313:1,__schoolNativeHost:true,__schoolNativeHosted489:true,SchoolConnectionCore:C,SchoolSyncProfileCore:P,SchoolSyncProvider412:require(path.join(raw,'sync-provider-core412.js')),SchoolSetupCore:require(path.join(raw,'school-setup-core.js')),SchoolEntryIsolation:{demo:false,locked:()=>true},SchoolLogin:{isBusy:()=>false},SchoolHybrid435:{prepareLogin:async()=>null,profile:()=>null,run:async action=>actions.push(action)},SchoolAutoSync:{state:()=>({running:false}),pause(){}},SchoolSyncCenter:{isBusy:()=>false,run:async action=>actions.push(action)},SchoolOfflineData:{installationId:()=> 'SYNTHETIC-DEVICE508'},localStorage:{getItem:()=>null},console};
 w.v1392WebPost=async(ep,body)=>{
  calls.push({endpoint:ep,body:clone(body)});
  const fail=code=>{throw Object.assign(Error('Synthetic '+code),{code});};
  if(body.action==='health'){
   await options.onHealth?.(w);
   if(options.healthError)fail('NETWORK_UNAVAILABLE');
   return{ok:true,syncAckVersion:317,operationDeltaVersion:1,...(options.legacy?{}:{credentialFirstLogin508Version:1,credentialFirstLogin508Enabled:options.enabled!==false}),...options.health};
  }
  if(body.action!=='account_login')fail('UNEXPECTED_ACTION508');if(body.password!=='SyntheticPassword508')fail('LOGIN_FAILED');if(options.revoked)fail('ACCOUNT_DEVICE_REVOKED');
  const id=options.crossSchool?other:school,user={id:'USER508',username:options.otherAccount?'otheraccount508':body.username,role:options.family?'teacher':'admin',active:true};
  const retry=body.credentialFirstLogin508Version===1;
  if(!retry&&!options.existing){if(options.family)fail('ACCOUNT_DEVICE_ALREADY_BOUND');return{ok:true,schoolId:id,user,accountAuthenticated:true,syncAuthorized:false,access:'admin-account-only'};}
  if(retry&&options.rejectRetry)fail(options.rejectRetry);
  return{ok:true,schoolId:id,user,revision:7,database:{settings:{schoolCode:id},v12:{tenant:{schoolId:id,endpoint,registered:true}},users:[user]},scoped:!!options.family,...(!options.family?{adminKeyVerified:true,syncAuthorized:true,managerCredential375:'MG375-'+'a'.repeat(64),managerFirstDeviceKey499Version:1,passwordOnlyLogin461Version:1}:{}),...(retry&&!options.noEcho?{credentialFirstLogin508Version:1,credentialFirstLogin508Enabled:true}:{}),...options.result};
 };
 const context={window:w,document,URL,Map,Set,TextEncoder,TextDecoder,Uint8Array,Buffer,console,setTimeout,clearTimeout,localStorage:w.localStorage};vm.createContext(context);
 vm.runInContext(read('school-connection.js'),context,{filename:'school-connection.js'});
 vm.runInContext(read('admin-school-link.js'),context,{filename:'admin-school-link.js'});
 vm.runInContext(read('school-server.js'),context,{filename:'school-server.js'});
 return{w,db,document,nodes,calls,events,actions,context,login:(password='SyntheticPassword508')=>w.SchoolServer.login('person508',password,{schoolId:school,endpoint},'SYNTHETIC-DEVICE508')};
}
function legacyUiBoundary(h){h.document.createElement=tag=>{assert.equal(tag,'main');throw Object.assign(Error('Reached actual legacy account approval renderer'),{code:'LEGACY_APPROVAL_RENDERER508'});};}
for(const family of [true])test('new ordinary device negotiates exact public health before508 password retry',async()=>{
 const h=fixture({family}),before=JSON.stringify(h.db),out=await h.login();assert.equal(out.schoolId,school);assert.equal(out.scoped,family);
 assert.deepEqual(h.calls.map(x=>x.body.action),['account_login','health','account_login']);assert.equal(h.calls[0].body.credentialFirstLogin508Version,undefined);
 assert.deepEqual(h.calls[1].body,{action:'health',schoolId:school});assert.equal(h.calls[2].body.credentialFirstLogin508Version,1);assert.equal(h.calls[2].body.managerFirstDeviceKey499Version,1);assert(h.calls.every(x=>x.endpoint===endpoint));assert.equal(JSON.stringify(h.db),before);
});
for(const options of [{legacy:true},{enabled:false},{healthError:true},{health:{syncAckVersion:0}},{health:{operationDeltaVersion:0}},{health:{credentialFirstLogin508Version:'1'}},{health:{credentialFirstLogin508Enabled:'true'}}])test('unsupported or disabled policy retains actual legacy manager renderer '+JSON.stringify(options),async()=>{
 const h=fixture(options);legacyUiBoundary(h);await assert.rejects(h.login(),{code:'LEGACY_APPROVAL_RENDERER508'});assert.equal(h.calls.length,1);assert.equal(h.calls.some(x=>x.body.credentialFirstLogin508Version===1),false);
});
test('disabled ordinary-device policy preserves the original binding refusal',async()=>{const h=fixture({family:true,enabled:false});await assert.rejects(h.login(),{code:'ACCOUNT_DEVICE_ALREADY_BOUND'});assert.equal(h.calls.length,2);});
test('incorrect password never probes policy or sends an exception flag',async()=>{const h=fixture();await assert.rejects(h.login('wrong-password'),{code:'LOGIN_FAILED'});assert.equal(h.calls.length,1);});
test('revoked device is final, before any health negotiation',async()=>{const h=fixture({family:true,revoked:true});await assert.rejects(h.login(),{code:'ACCOUNT_DEVICE_REVOKED'});assert.equal(h.calls.length,1);});
for(const options of [{crossSchool:true},{otherAccount:true}])test('foreign account identity cannot open another school approval '+JSON.stringify(options),async()=>{const h=fixture(options);legacyUiBoundary(h);await assert.rejects(h.login(),{code:'LOGIN_SCHOOL_MISMATCH'});assert.equal(h.calls.length,1);});
test('successful508 reply without protocol echo never exposes a database',async()=>{const h=fixture({family:true,noEcho:true}),before=JSON.stringify(h.db);await assert.rejects(h.login(),{code:'CREDENTIAL_LOGIN_RESPONSE_UNCONFIRMED508'});assert.equal(JSON.stringify(h.db),before);});
test('post-policy server revocation remains authoritative',async()=>{const h=fixture({family:true,rejectRetry:'ACCOUNT_DEVICE_REVOKED'});await assert.rejects(h.login(),{code:'ACCOUNT_DEVICE_REVOKED'});assert.equal(h.calls.length,3);});
test('508 policy cannot weaken required manager session grant',async()=>{const h=fixture({existing:true,result:{managerCredential375:''}});await assert.rejects(h.login(),{code:'PASSWORD_LOGIN_SERVER_UPDATE_REQUIRED'});});
test('existing device preserves its original one-request login',async()=>{const h=fixture({existing:true});assert.equal((await h.login()).schoolId,school);assert.equal(h.calls.length,1);});
for(const key of ['epoch','database','actor','generation'])test('changed '+key+' during policy await blocks another password send',async()=>{
 const h=fixture({family:true,onHealth:async w=>{if(key==='epoch')w.__workspaceEpoch='CHANGED';if(key==='database')w.db={settings:{}};if(key==='actor')w.currentUser={id:'OTHER'};if(key==='generation')w.__schoolUiGeneration313++;}});
 await assert.rejects(h.login(),{code:'LOGIN_CONTEXT_CHANGED490'});assert.equal(h.calls.length,2);
});
test('missing-route first-link render is optional, does not send requests and preserves ordinary fields',()=>{
 const h=fixture(),before=JSON.stringify(h.db);assert.equal(h.w.SchoolConnection.showPairing(),true);assert.equal(h.nodes.has('schoolFirstLink440'),false);assert(h.nodes.has('schoolConnectionHelp509'));assert.equal(h.w.SchoolConnection.openConnectionSetup509(),true);const panel=h.nodes.get('schoolFirstLink440');assert(panel);assert(panel.open);assert(panel.innerHTML.includes('schoolHostedEndpoint490'));assert(!panel.innerHTML.includes('schoolFirstCard440'),'first use does not expose deprecated long-link card input');assert(!panel.innerHTML.includes('required'));
 assert.equal(h.calls.length,0);assert.equal(JSON.stringify(h.db),before);assert.equal(h.nodes.get('spLoginPassword').value,'SyntheticPassword508');
});
for(const kind of ['known','demo','account'])test('first-link UI remains absent for '+kind,()=>{
 const h=fixture();if(kind==='known')h.nodes.get('spLoginSchoolCode').value=other;if(kind==='demo')h.w.SchoolEntryIsolation.demo=true;if(kind==='account')h.w.currentUser={id:1};assert.equal(h.w.SchoolConnection.showPairing(),false);assert.equal(h.nodes.has('schoolFirstLink440'),false);assert.equal(h.calls.length,0);
});
test('completed original-route proof retains a rejected edit only for the same school and anonymous session',async()=>{
 for(const transition of ['epoch','generation','database','account','demo','school']){
  const h=fixture(),before=JSON.stringify(h.db);h.w.SchoolConnection.openConnectionSetup509();
  for(const id of ['schoolHostedEndpoint490','schoolFirstLinkStatus440']){const node=h.document.createElement('input');node.id=id;h.nodes.set(id,node);}
  const input=h.nodes.get('schoolHostedEndpoint490');input.value=endpoint;let release,trusted=null,requests=0;
  h.w.SchoolHosted489={profile:id=>id===school?trusted:null,connectExisting490:async(ep,id)=>{requests++;assert.equal(ep,endpoint);assert.equal(id,school);await new Promise(resolve=>release=resolve);trusted={schoolId:id,endpoint:ep};return trusted;}};
  const pending=h.w.SchoolConnection.pairHostedExisting490();input.value='https://changed.fixture.invalid/api/sync';release();assert.equal(await pending,false);
  assert.equal(h.w.SchoolConnection.showPairing(),true);assert.equal(h.nodes.has('schoolFirstLink440'),true);assert.equal(input.value,'https://changed.fixture.invalid/api/sync');assert.match(h.nodes.get('schoolFirstLinkStatus440').textContent,/تغيّرت المدرسة أو عنوانها/);assert.equal(trusted.endpoint,endpoint);assert.equal(requests,1);assert.equal(JSON.stringify(h.db),before);
  if(transition==='epoch')h.w.__workspaceEpoch='NEXT508';if(transition==='generation')h.w.__schoolUiGeneration313++;if(transition==='database')h.w.db=clone(h.db);if(transition==='account')h.w.currentUser={id:'OWNER508'};if(transition==='demo')h.w.SchoolEntryIsolation.demo=true;if(transition==='school')h.nodes.get('spLoginSchoolCode').value=other;
  assert.equal(h.w.SchoolConnection.showPairing(),false,transition);assert.equal(h.nodes.has('schoolFirstLink440'),false,transition);assert.equal(JSON.stringify(h.db),before);
 }
});
test('migration preflight preserves full queues and cannot claim remote backup or cutover',()=>{
 const data={settings:{schoolCode:school,setupRegistration323:{phase:'Verifying'},syncRoutePending:{}},v12:{tenant:{schoolId:other},portalQueue:[{id:1}]},_localSyncAck317:{operations:[{status:'Acknowledged'},{status:'Skipped'},{status:'Conflict'}],groups:[{completed:true},{completed:false}]},_localDeviceCommands326:{commands:[{status:'Acknowledged'},{status:'Pending'}]}};
 const before=JSON.stringify(data),out=C.migrationPreflight508(data,true);assert.equal(JSON.stringify(data),before);assert.equal(out.identityConsistent,false);assert.equal(out.pendingOperations,1);assert.equal(out.pendingDeviceCommands,1);assert.equal(out.localBlockers,9);assert.equal(out.cutoverAvailable,false);
});
test('hosting choices are display-only until an explicit existing action is called',async()=>{
 const h=fixture(),before=JSON.stringify(h.db);h.w.currentUser={id:'OWNER508',username:'owner508',role:'admin',active:true};const html=h.w.SchoolConnection.hostingPanel508();assert(html.includes('schoolHostingChoice508'));assert(html.includes('فحص جاهزية نقل المدرسة'));assert.equal(JSON.stringify(h.db),before);assert.deepEqual(h.actions,[]);
 await h.w.SchoolConnection.hostingAction508('backup');assert.deepEqual(h.actions,['native-recovery387']);assert.equal(JSON.stringify(h.db),before);
});
test('locally Skipped operations remain a separate pre-transfer review requirement, never an ACK',()=>{
 const data={settings:{schoolCode:school},v12:{tenant:{schoolId:school,registered:true}},_localSyncAck317:{operations:[{operationId:'SKIP508',status:'Skipped'},{operationId:'ACK508',status:'Acknowledged'}],groups:[]}},before=JSON.stringify(data);
 const out=C.migrationPreflight508(data);assert.equal(out.pendingOperations,0);assert.equal(out.skippedOperations,1);assert.equal(out.localBlockers,1);assert.equal(out.cutoverAvailable,false);assert.equal(JSON.stringify(data),before);
});
test('read-only policy action sends public metadata and never flips deviceBindingEnabled',async()=>{
 const h=fixture();h.w.currentUser={id:'OWNER508',username:'owner508',role:'admin',active:true};h.w.SchoolSchoolSetup={setStatus(_kind,text){h.status=text;}};
 vm.runInContext(read('school-sync-actions.js'),h.context,{filename:'school-sync-actions.js'});const before=JSON.stringify(h.db);const out=await h.w.SchoolSyncActions.loginPolicy508();assert.equal(out.enabled,true);assert.equal(JSON.stringify(h.db),before);assert.deepEqual(h.calls[0].body,{action:'health',schoolId:other});assert.match(h.status,/يسمح خادم هذه المدرسة/);
});
test('actual binding renderer retains reset for server-confirmed ordinary508 devices and preserves the legacy action',async()=>{
 const h=fixture();h.w.currentUser={id:'OWNER508',username:'owner508',role:'admin',active:true};const host=h.document.createElement('div');host.id='ssuBindingRows';h.nodes.set(host.id,host);
 const rows=[{userId:'ORDINARY508',username:'ordinary508',limited:false,bound:true,canResetCredentialDevice508:true},{userId:'ADMIN508',username:'admin508',limited:false,bound:true,canResetCredentialDevice508:false},{userId:'ADMINNOTICE508',username:'notice508',limited:false,bound:false,canResetCredentialDevice508:false},{userId:'UNBOUND508',username:'unbound508',limited:false,bound:false,canResetCredentialDevice508:true},{userId:'LEGACY508',username:'legacy508',limited:true,bound:true}];
 const response={credentialFirstLogin508Version:1,credentialFirstLogin508Enabled:true,bindings:rows};let requests=0;h.w.v1392SyncRequest=async action=>{assert.equal(action,'device_binding_status');requests++;return response;};
 vm.runInContext(read('school-sync-actions.js'),h.context,{filename:'school-sync-actions.js'});const before=JSON.stringify(h.db);await h.w.SchoolSyncActions.bindings();
 assert.match(host.innerHTML,/data-ssu-unbind="ORDINARY508"[^>]+data-credential-reset508="1"[^>]*>إلغاء اعتماد أجهزة الحساب/);assert.match(host.innerHTML,/data-ssu-unbind="LEGACY508"[^>]*>فك ارتباط الجهاز/);assert.doesNotMatch(host.innerHTML,/data-ssu-unbind="(?:ADMIN508|ADMINNOTICE508|UNBOUND508)"/);assert.equal(JSON.stringify(h.db),before);
 response.credentialFirstLogin508Enabled=false;await h.w.SchoolSyncActions.bindings();assert.doesNotMatch(host.innerHTML,/data-ssu-unbind="ORDINARY508"/);assert.match(host.innerHTML,/data-ssu-unbind="LEGACY508"/);
 response.credentialFirstLogin508Enabled=true;response.credentialFirstLogin508Version='1';await h.w.SchoolSyncActions.bindings();assert.doesNotMatch(host.innerHTML,/data-ssu-unbind="ORDINARY508"/);assert.equal(requests,3);
});
test('508 reset confirmation uses existing queued command and preserves pending journal until server acknowledgement',async()=>{
 const h=fixture();h.w.currentUser={id:'OWNER508',username:'owner508',role:'admin',active:true};h.w.SchoolSchoolSetup={setStatus(_kind,text){h.status=text;}};h.w.v1392SyncRequest=async()=>({credentialFirstLogin508Version:1,credentialFirstLogin508Enabled:true,bindings:[]});
 let confirmation='',enqueued=0,flushed=0;h.w.confirm=text=>(confirmation=text,true);h.w.SchoolDeviceRevocations326={enqueue:async(id,reason)=>{assert.equal(id,'ORDINARY508');assert.equal(reason,'فك ارتباط الجهاز بطلب مدير المدرسة');enqueued++;return{status:'Pending'};},flush:async()=>{flushed++;}};
 vm.runInContext(read('school-sync-actions.js'),h.context,{filename:'school-sync-actions.js'});const listener=h.events.at(-1).fn,before=JSON.stringify(h.db),button={dataset:{ssuUnbind:'ORDINARY508',userLabel:'حساب تجريبي',credentialReset508:'1'},disabled:false};
 await listener({target:{closest:selector=>selector==='[data-ssu-unbind]'?button:null},preventDefault(){}});assert.equal(enqueued,1);assert.equal(flushed,1);assert.match(confirmation,/تسجيل الدخول مجددًا وفق سياسة الخادم/);assert.doesNotMatch(confirmation,/أول هاتف/);assert.match(h.status,/ينتظر الاتصال وإقرار الخادم/);assert.equal(JSON.stringify(h.db),before);assert.equal(button.disabled,false);
});

test('509 manager never negotiates ordinary password-only admission, including advertised508 servers',async()=>{
 const h=fixture();legacyUiBoundary(h);await assert.rejects(h.login(),{code:'LEGACY_APPROVAL_RENDERER508'});assert.equal(h.calls.length,1);assert.equal(h.calls[0].body.managerFirstDeviceKey499Version,1);assert.equal(h.calls[0].body.credentialFirstLogin508Version,undefined);
});
test('509 safe device label is bounded display metadata and leaves identity unchanged',async()=>{
 const h=fixture({existing:true});h.w.__schoolNativeDeviceLabel509='Android\u0000\n Model '+ 'x'.repeat(100);await h.login();const body=h.calls[0].body;assert.equal(body.deviceLabel509.length,80);assert(!/[\u0000-\u001f\u007f]/.test(body.deviceLabel509));assert.equal(body.installationId,'SYNTHETIC-DEVICE508');assert.equal(body.deviceId,body.installationId);
});
test('509 administrative connection fields close without changing account fields or school data',()=>{
 const h=fixture(),before=JSON.stringify(h.db);h.w.SchoolConnection.openConnectionSetup509();assert(h.nodes.has('schoolFirstLink440'));assert.equal(h.w.SchoolConnection.closeConnectionSetup509(),true);assert.equal(h.nodes.has('schoolFirstLink440'),false);assert.equal(h.nodes.get('spLoginPassword').value,'SyntheticPassword508');assert.equal(JSON.stringify(h.db),before);assert.equal(h.calls.length,0);
});

test('509 migration review counts pending or conflicted individual revocations, preserving receipts',()=>{
 const db={settings:{schoolCode:school},v12:{tenant:{schoolId:school}},_localDeviceCommands326:{commands:[{status:'Acknowledged'}],individual509:[{status:'Pending'},{status:'Sending'},{status:'Conflict'},{status:'Acknowledged'}]}};const before=JSON.stringify(db),out=C.migrationPreflight508(db);assert.equal(out.pendingDeviceCommands,3);assert.equal(out.localBlockers,3);assert.equal(JSON.stringify(db),before);
});

test('509 driver refuses broad or unversioned legacy server snapshots before database use',async()=>{
 for(const result of [{scoped:false,database:{driverTransport509:{version509:1}}},{scoped:true,database:{}},{scoped:true,database:{driverTransport509:{version509:0}}}]){const h=fixture({existing:true,family:true,result:{...result,user:{id:'DRIVER509',username:'person508',role:'driver',active:true}}});const before=JSON.stringify(h.db);await assert.rejects(h.login(),{code:'DRIVER_SERVER_UPDATE_REQUIRED509'});assert.equal(JSON.stringify(h.db),before);}
 const h=fixture({existing:true,family:true,result:{scoped:true,user:{id:'DRIVER509',username:'person508',role:'driver',active:true},database:{driverTransport509:{version509:1}}}});assert.equal((await h.login()).scoped,true);
});
