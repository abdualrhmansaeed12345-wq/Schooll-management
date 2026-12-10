'use strict';
// Real Chromium DOM and actual production client modules. Native/HTTP adapters
// below use synthetic public fixtures; every browser network route is intercepted.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const school='SCH-FIRSTLINK',other='SCH-ORIGINALZ',endpoint='https://first-link.fixture.invalid/api/sync';
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});});
after(async()=>{await browser?.close();});
async function screenshot508(page,name){if(!process.env.SCHOOL508_SCREENSHOT_DIR)return;fs.mkdirSync(process.env.SCHOOL508_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCHOOL508_SCREENSHOT_DIR,name+'.png'),fullPage:true});}
const html='<!doctype html><html dir="rtl"><head><meta charset="utf-8"></head><body><section id="loginView"><form id="spLoginForm"><label>اسم المستخدم<input id="spLoginUsername" value="person508"></label><label>كلمة المرور<input id="spLoginPassword" type="password" value="SyntheticPassword508"></label><label>رمز المدرسة<input id="spLoginSchoolCode" value="'+school+'"></label><button type="button" id="spLoginSubmit">تسجيل الدخول</button></form></section><main id="content"></main></body></html>';
async function fixture(t,options={}){
 const page=await browser.newPage({viewport:{width:430,height:900}});t.after(()=>page.close());
 await page.route('**/*',route=>{if(route.request().url()==='http://school508.fixture.invalid/')return route.fulfill({contentType:'text/html',body:html});if(route.request().url()==='http://school508.fixture.invalid/certificates/qrcode.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path.join(raw,'certificates/qrcode.js'),'utf8')});return route.abort('blockedbyclient');});
 await page.goto('http://school508.fixture.invalid/');
 for(const name of ['sync-provider-core412.js','sync-profile-core.js','school-setup-core.js','hybrid-school435-core.js','hosted-school489-core.js','school-connection-core.js'])await page.addScriptTag({path:path.join(raw,name)});
 await page.evaluate(({school,other,endpoint,options})=>{
  const w=window;
  w.db={settings:{schoolCode:other,schoolName:'مدرسة الاختبار',syncUrl:'https://original.fixture.invalid/api/sync',workspaceOfficialAuthenticated:true,syncToken:'SYNTHETIC-NOT-FOR-PUBLIC508'},v12:{tenant:{schoolId:other,registered:true}},users:[],students:[{id:'KEPT508'}],_localSyncAck317:{operations:[{operationId:'IMMUTABLE508',status:'Pending',payloadHash:'unchanged508'}],groups:[{id:'GROUP508',completed:false}]}};
  w.__original508=JSON.stringify(w.db);w.currentUser=null;w.__workspaceEpoch='E508';w.__schoolUiGeneration313=1;w.__schoolNativeHost=true;w.__schoolNativeHosted489=true;w.__schoolNativeMultiSchool489=true;
  w.__nativeRequests508=[];w.__actionRequests508=[];w.__hybridProfiles508={};w.__options508=options;
  w.SchoolEntryIsolation={demo:!!options.demo,locked:()=>true};w.SchoolLogin={isBusy:()=>!!options.loginBusy};w.SchoolServer={defaultEndpoint:''};
  w.SchoolHybrid435={profile:id=>w.__hybridProfiles508[id]||null,run:async action=>{w.__actionRequests508.push('hybrid:'+action);return true;},prepareLogin:async()=>null};
  w.SchoolAutoSync={state:()=>({running:false}),pause(){}};
  w.SchoolSyncCenter={isBusy:()=>false,run:async action=>{w.__actionRequests508.push('sync:'+action);return true;}};
  w.SchoolOfflineData={installationId:()=> 'SYNTHETIC-DEVICE508',committed:async()=>{throw Error('Public hosted linking must not write the active database');}};
  w.saveDb=()=>{throw Error('Unexpected active database mutation508');};
  w.schoolAppNavigate=url=>{
   const id=new URL(url).searchParams.get('id'),request=structuredClone(w.__schoolHostedRequests489[id]);w.__nativeRequests508.push(request);
   const reply=()=>w.SchoolHosted489.receive(id,options.nativeReject?{ok:false,message:'Synthetic native authority refusal508'}:{ok:true,profile:{version:1,mode:'hosted-primary489',schoolId:options.wrongSchool?other:request.schoolId,endpoint:request.endpoint}});
   if(options.deferNative)w.__release508=reply;else queueMicrotask(reply);return true;
  };
  if(options.knownRoute)document.getElementById('spLoginSchoolCode').value=other;
  if(options.loggedIn)w.currentUser={id:'OWNER508',username:'owner508',role:'admin',active:true};
 },{school,other,endpoint,options});
 await page.addStyleTag({path:path.join(raw,'hosted-school489.css')});
 await page.addScriptTag({path:path.join(raw,'hosted-school489.js')});
 await page.addScriptTag({path:path.join(raw,'school-connection.js')});
 return page;
}
async function adminPanel(page,{registered=true,hosted=false,empty=false}={}){
 await page.evaluate(({other,registered,hosted,empty})=>{
  window.currentUser={id:'OWNER508',username:'owner508',role:'admin',active:true,isFullAdmin:true};
  db.settings.workspaceOfficialAuthenticated=registered;db.v12.tenant.registered=registered;
  if(empty){db._localSyncAck317={operations:[],groups:[]};db.students=[];db.settings.syncUrl='';db.v12.tenant.endpoint='';}
  if(hosted)localStorage.setItem('school.hosted489.'+other,JSON.stringify({version:1,mode:'hosted-primary489',schoolId:other,endpoint:db.settings.syncUrl}));
  document.getElementById('content').innerHTML=SchoolConnection.hostingPanel508()+'<details><form id="schoolSetupForm"><select name="connectionType"><option value="api">API</option><option value="php">PHP</option></select><input name="endpoint" value="'+db.settings.syncUrl+'"></form></details><details><textarea id="hybridProfile435"></textarea></details><button id="syncNetworkTab497" type="button">الشبكة</button>';
 },{other,registered,hosted,empty});
}
test('missing route offers collapsed explicit linking without sending credentials or editing school data',async t=>{
 const p=await fixture(t);assert.equal(await p.locator('#schoolFirstLink440').count(),0);assert.equal(await p.locator('#spLoginForm input').count(),3);assert.equal(await p.locator('[data-school-connection-setup509]').count(),1);
 assert.equal(await p.evaluate(()=>__nativeRequests508.length),0);assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);
 assert.equal(await p.locator('#spLoginPassword').inputValue(),'SyntheticPassword508');await p.locator('[data-school-connection-setup509]').click();
 assert.equal(await p.locator('#schoolHostedEndpoint490').isVisible(),true);assert.equal(await p.locator('#schoolFirstCard440').count(),0);
 assert.equal(await p.locator('#schoolFirstLink440 [required]').count(),0);assert.equal(await p.locator('#spLoginForm #schoolFirstLink440').count(),0);assert.equal(await p.locator('#spLoginForm input').count(),3);
 await screenshot508(p,'phone-first-link508');
});
for(const options of [{knownRoute:true},{demo:true},{loggedIn:true}])test('known route/demo/authenticated screen does not offer first linking '+JSON.stringify(options),async t=>{const p=await fixture(t,options);assert.equal(await p.locator('#schoolFirstLink440').count(),0);assert.equal(await p.evaluate(()=>__nativeRequests508.length),0);});
test('explicit HTTPS first link uses actual bridge with only public route fields and preserves school A',async t=>{
 const p=await fixture(t);await p.locator('[data-school-connection-setup509]').click();await p.locator('#schoolHostedEndpoint490').fill(endpoint);await p.locator('[data-school-hosted-link490]').click();
 await p.waitForFunction(()=>document.getElementById('schoolFirstLink440').dataset.linked508==='SCH-FIRSTLINK');
 assert.deepEqual(await p.evaluate(()=>__nativeRequests508),[{action:'trust',schoolId:school,endpoint}]);
 assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);assert.equal(await p.locator('#spLoginPassword').inputValue(),'SyntheticPassword508');
 assert.equal(await p.locator('[data-school-hosted-link490]').isDisabled(),true);assert.equal(await p.locator('#schoolHostedEndpoint490').inputValue(),'');assert.equal(await p.locator('[data-school-connection-close509]').isDisabled(),false);await p.locator('[data-school-connection-close509]').click();assert.equal(await p.locator('#schoolFirstLink440').count(),0);assert.equal(await p.locator('#spLoginForm input').count(),3);
});
for(const address of ['http://first-link.fixture.invalid/api/sync','https://127.0.0.1/api/sync','https://first-link.fixture.invalid/api/sync?token=synthetic'])test('invalid hosted address cannot reach native trust '+address,async t=>{
 const p=await fixture(t);await p.locator('[data-school-connection-setup509]').click();await p.locator('#schoolHostedEndpoint490').fill(address);assert.equal(await p.evaluate(()=>SchoolConnection.pairHostedExisting490()),false);assert.equal(await p.evaluate(()=>__nativeRequests508.length),0);assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);
});
for(const kind of ['epoch','school','address','generation'])test('late first-link proof preserves changed '+kind+' and original school',async t=>{
 const p=await fixture(t,{deferNative:true});await p.locator('[data-school-connection-setup509]').click();await p.locator('#schoolHostedEndpoint490').fill(endpoint);
 await p.evaluate(()=>{window.__pending508=SchoolConnection.pairHostedExisting490();});await p.waitForFunction(()=>typeof __release508==='function');
 await p.evaluate(kind=>{if(kind==='epoch')__workspaceEpoch='CHANGED';if(kind==='generation')__schoolUiGeneration313++;if(kind==='school')document.getElementById('spLoginSchoolCode').value='SCH-CHANGEDZ';if(kind==='address')document.getElementById('schoolHostedEndpoint490').value='https://changed.fixture.invalid/api/sync';__release508();},kind);
 assert.equal(await p.evaluate(()=>__pending508),false);assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);
 if(kind==='school')assert.equal(await p.locator('#spLoginSchoolCode').inputValue(),'SCH-CHANGEDZ');if(kind==='address'){
  assert.equal(await p.locator('#schoolHostedEndpoint490').inputValue(),'https://changed.fixture.invalid/api/sync');assert.equal(await p.locator('#schoolFirstLinkStatus440').isVisible(),true);assert.match(await p.locator('#schoolFirstLinkStatus440').innerText(),/تغيّرت المدرسة أو عنوانها/);
  assert.equal(await p.evaluate(school=>SchoolHosted489.profile(school).endpoint,school),endpoint);assert.equal(await p.evaluate(()=>__nativeRequests508.length),1);
  await p.locator('#spLoginSchoolCode').fill(other);assert.equal(await p.locator('#schoolFirstLink440').count(),0);
  await p.locator('#spLoginSchoolCode').fill(school);assert.equal(await p.locator('#schoolFirstLink440').count(),0);
 }
});
async function rejectedAddress508(t){
 const p=await fixture(t,{deferNative:true});await p.locator('[data-school-connection-setup509]').click();await p.locator('#schoolHostedEndpoint490').fill(endpoint);
 await p.evaluate(()=>{window.__pending508=SchoolConnection.pairHostedExisting490();});await p.waitForFunction(()=>typeof __release508==='function');await p.locator('#schoolHostedEndpoint490').fill('https://changed.fixture.invalid/api/sync');
 await p.evaluate(()=>__release508());assert.equal(await p.evaluate(()=>__pending508),false);assert.equal(await p.locator('#schoolFirstLinkStatus440').isVisible(),true);return p;
}
test('rejected first-link panel cannot survive a new anonymous session with an already known route',async t=>{
 const p=await rejectedAddress508(t);await p.evaluate(()=>{__workspaceEpoch='NEXT-ANONYMOUS508';document.dispatchEvent(new Event('school:session'));});
 assert.equal(await p.locator('#schoolFirstLink440').count(),0);assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);assert.equal(await p.evaluate(()=>__nativeRequests508.length),1);
});
test('explicit retry clears the rejected panel state and can confirm the same original public route',async t=>{
 const p=await rejectedAddress508(t);await p.locator('#schoolHostedEndpoint490').fill(endpoint);await p.locator('[data-school-hosted-link490]').click();await p.waitForFunction(()=>__nativeRequests508.length===2);await p.evaluate(()=>__release508());
 await p.waitForFunction(()=>document.getElementById('schoolFirstLink440').dataset.linked508==='SCH-FIRSTLINK');
 assert.equal(await p.locator('#schoolHostedEndpoint490').inputValue(),'');assert.equal(await p.locator('[data-school-hosted-link490]').isDisabled(),true);assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);assert.equal(await p.evaluate(school=>SchoolHosted489.profile(school).endpoint,school),endpoint);
});
test('SCH1 import refuses a different selected school before any proof',async t=>{
 const p=await fixture(t);await p.locator('[data-school-connection-setup509]').click();await p.evaluate(({endpoint,other})=>{(document.getElementById('schoolFirstCard440')||document.getElementById('schoolFirstLink440').appendChild(Object.assign(document.createElement('textarea'),{id:'schoolFirstCard440'}))).value=SchoolConnectionCore.create({endpoint,schoolId:other,schoolName:'Synthetic',username:'person508',hostedPrimary489:true});},{endpoint,other});
 assert.equal(await p.evaluate(()=>SchoolConnection.pairLoginCard()),false);assert.equal(await p.evaluate(()=>__nativeRequests508.length),0);
});
test('SCH1 proof does not overwrite username edited while verification waits',async t=>{
 const p=await fixture(t,{deferNative:true});await p.locator('[data-school-connection-setup509]').click();await p.evaluate(({endpoint,school})=>{(document.getElementById('schoolFirstCard440')||document.getElementById('schoolFirstLink440').appendChild(Object.assign(document.createElement('textarea'),{id:'schoolFirstCard440'}))).value=SchoolConnectionCore.create({endpoint,schoolId:school,schoolName:'Synthetic',username:'fromcard508',hostedPrimary489:true});window.__pending508=SchoolConnection.pairLoginCard();},{endpoint,school});
 await p.waitForFunction(()=>typeof __release508==='function');await p.evaluate(()=>{document.getElementById('spLoginUsername').value='edited508';__release508();});
 assert.equal(await p.evaluate(()=>__pending508),false);assert.equal(await p.locator('#spLoginUsername').inputValue(),'edited508');assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);
 assert.equal(await p.locator('#schoolFirstLinkStatus440').isVisible(),true);assert.match(await p.locator('#schoolFirstLinkStatus440').innerText(),/تغيّرت بطاقة المدرسة أو اسم المستخدم/);assert.match(await p.locator('#schoolFirstCard440').inputValue(),/^SCH1\./);
});
test('hosting choices and real preflight never change identity, URL, queues or initiate cutover',async t=>{
 const p=await fixture(t);await adminPanel(p);const before=await p.evaluate(()=>JSON.stringify(db));
 assert.equal(await p.locator('#schoolHostingGuide508').evaluate(x=>x.open),false);await p.locator('#schoolHostingGuide508 > summary').click();
 await p.locator('#schoolHostingChoice508').selectOption('vps');await p.locator('[data-school-hosting508=endpoint]').click();
 assert.equal(await p.locator('#schoolMigrationPreflight508').isVisible(),true);assert.match(await p.locator('#schoolMigrationPreflight508').innerText(),/التحويل التلقائي غير متاح/);
 assert.equal(await p.evaluate(()=>JSON.stringify(db)),before);assert.deepEqual(await p.evaluate(()=>__actionRequests508),[]);
 const report=await p.evaluate(()=>SchoolConnection.migrationReview508());assert.equal(report.pendingOperations,1);assert.equal(report.incompleteGroups,1);assert.equal(report.cutoverAvailable,false);
 await p.locator('[data-school-hosting508=backup]').click();assert.deepEqual(await p.evaluate(()=>__actionRequests508),['sync:native-recovery387']);
 await p.setViewportSize({width:1280,height:900});await screenshot508(p,'desktop-hosting-preflight508');
});
test('fresh local setup invokes the existing explicit action once, with no second initialization on selection',async t=>{
 const p=await fixture(t);await adminPanel(p,{registered:false,empty:true});await p.locator('#schoolHostingChoice508').selectOption('local');assert.deepEqual(await p.evaluate(()=>__actionRequests508),[]);
 await p.locator('#schoolNetworkChoice508').selectOption('ddns');assert.match(await p.locator('#schoolNetworkHelp508').innerText(),/لا ينشئ نفقًا/);assert.deepEqual(await p.evaluate(()=>__actionRequests508),[]);
 await p.locator('[data-school-hosting508=local]').click();assert.deepEqual(await p.evaluate(()=>__actionRequests508),['hybrid:local']);
});
test('verified school-wide QR contains public routing only and uses the bundled real generator',async t=>{
 const p=await fixture(t);await adminPanel(p,{hosted:true});await p.locator('#schoolHostingGuide508 > summary').click();await p.locator('[data-school-hosting508=public-card]').click();
 const value=await p.locator('#scCode').inputValue(),descriptor=await p.evaluate(value=>SchoolConnectionCore.parse(value),value);
 assert.equal(descriptor.u,'');assert.equal(descriptor.s,other);assert.equal(descriptor.hp,1);assert.deepEqual(Object.keys(descriptor).sort(),['e','hp','n','s','u','v']);assert(!value.includes('SYNTHETIC-NOT-FOR-PUBLIC508'));
 await p.locator('[data-sc-qr508]').click();await p.locator('#scQr508 svg').waitFor();assert.equal(await p.locator('#scQr508 svg').count(),1);
});
test('migration preflight counts every pending queue and cannot attest remote migration',async t=>{
 const p=await fixture(t);const result=await p.evaluate(()=>{const data={settings:{schoolCode:'SCH-FIRSTLINK',setupRegistration323:{phase:'Verifying'},syncRoutePending:{}},v12:{tenant:{schoolId:'SCH-OTHERZZ'},portalQueue:[{id:1}]},_localSyncAck317:{operations:[{status:'Acknowledged'},{status:'Skipped'},{status:'Conflict'}],groups:[{completed:true},{completed:false}]},_localDeviceCommands326:{commands:[{status:'Acknowledged'},{status:'Pending'}]}};const before=JSON.stringify(data),out=SchoolConnectionCore.migrationPreflight508(data,true);return{out,unchanged:before===JSON.stringify(data)};});
 assert.equal(result.unchanged,true);assert.equal(result.out.identityConsistent,false);assert.equal(result.out.pendingOperations,1);assert.equal(result.out.pendingDeviceCommands,1);assert.equal(result.out.localBlockers,9);assert.equal(result.out.cutoverAvailable,false);
});

async function loginFixture(t,options={}){
 const p=await fixture(t);await p.evaluate(({school,endpoint,options})=>{
  window.__http508=[];window.__loginOptions508=options;
  window.v1392WebPost=async(ep,body)=>{
   __http508.push({endpoint:ep,body:structuredClone(body)});
   const fail=code=>{throw Object.assign(Error('Synthetic '+code),{code});};
   if(body.action==='health'){
    if(options.healthWait)await new Promise(resolve=>window.__healthRelease508=resolve);
    if(options.healthError)fail('NETWORK_UNAVAILABLE');
    return{ok:true,syncAckVersion:317,operationDeltaVersion:1,...(options.legacy?{}:{credentialFirstLogin508Version:1,credentialFirstLogin508Enabled:options.enabled!==false}),...options.health};
   }
   if(body.action!=='account_login')fail('UNEXPECTED_ACTION508');
   if(body.password!=='SyntheticPassword508')fail('LOGIN_FAILED');if(options.revoked)fail('ACCOUNT_DEVICE_REVOKED');
   const id=options.crossSchool?'SCH-OTHERZZ':school,role=options.family?'teacher':'admin',user={id:'USER508',username:options.otherAccount?'somebodyelse508':body.username,role,active:true};
   const retry=body.credentialFirstLogin508Version===1;
   if(!retry&&!options.existing){if(options.family)fail('ACCOUNT_DEVICE_ALREADY_BOUND');return{ok:true,schoolId:id,user,accountAuthenticated:true,syncAuthorized:false,access:'admin-account-only'};}
   if(retry&&options.rejectRetry)fail(options.rejectRetry);
   return{ok:true,schoolId:id,user,revision:7,database:{settings:{schoolCode:id},v12:{tenant:{schoolId:id,endpoint,registered:true}},users:[user]},scoped:!!options.family,...(!options.family?{adminKeyVerified:true,syncAuthorized:true,managerCredential375:'MG375-'+'a'.repeat(64),managerFirstDeviceKey499Version:1,passwordOnlyLogin461Version:1}:{}),...(retry&&!options.noEcho?{credentialFirstLogin508Version:1,credentialFirstLogin508Enabled:true}:{})};
  };
 },{school,endpoint,options});
 await p.addScriptTag({path:path.join(raw,'admin-school-link.js')});await p.addScriptTag({path:path.join(raw,'school-server.js')});return p;
}
async function login(p,password='SyntheticPassword508'){
 return p.evaluate(async({school,endpoint,password})=>{try{const result=await SchoolServer.login('person508',password,{schoolId:school,endpoint},'SYNTHETIC-DEVICE508');return{ok:true,schoolId:result.schoolId,scoped:result.scoped};}catch(error){return{ok:false,code:error.code,message:error.message};}},{school,endpoint,password});
}
for(const family of [true])test('new ordinary device retries only after valid same-school advertised policy',async t=>{
 const p=await loginFixture(t,{family});const result=await login(p);assert.equal(result.ok,true);assert.equal(result.schoolId,school);
 const calls=await p.evaluate(()=>__http508);assert.deepEqual(calls.map(x=>x.body.action),['account_login','health','account_login']);assert.equal(calls[0].body.credentialFirstLogin508Version,undefined);
 assert.deepEqual(calls[1].body,{action:'health',schoolId:school});assert.equal(calls[2].body.credentialFirstLogin508Version,1);assert.equal(calls[2].body.managerFirstDeviceKey499Version,1);assert(calls.every(x=>x.endpoint===endpoint));
 assert.equal(await p.locator('#adminAccountHome').count(),0);assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);
});
for(const options of [{legacy:true},{enabled:false},{health:{syncAckVersion:0}},{healthError:true}])test('legacy/disabled/unverified policy preserves manager approval fallback '+JSON.stringify(options),async t=>{
 const p=await loginFixture(t,options);await p.evaluate(({school,endpoint})=>{window.__loginResult508=SchoolServer.login('person508','SyntheticPassword508',{schoolId:school,endpoint},'SYNTHETIC-DEVICE508').then(()=>({ok:true})).catch(error=>({ok:false,code:error.code}));},{school,endpoint});
 await p.locator('#adminAccountHome').waitFor();const calls=await p.evaluate(()=>__http508);assert.equal(calls.filter(x=>x.body.credentialFirstLogin508Version===1).length,0);
 await p.locator('[data-account-exit]').click();assert.deepEqual(await p.evaluate(()=>__loginResult508),{ok:false,code:'ADMIN_LINK_CANCELLED'});
});
test('disabled policy retains ordinary-account binding refusal',async t=>{const p=await loginFixture(t,{family:true,enabled:false});assert.equal((await login(p)).code,'ACCOUNT_DEVICE_ALREADY_BOUND');assert.equal(await p.evaluate(()=>__http508.length),2);});
test('incorrect credentials never probe policy or attempt a device exception',async t=>{const p=await loginFixture(t);assert.equal((await login(p,'wrong-password')).code,'LOGIN_FAILED');assert.equal(await p.evaluate(()=>__http508.length),1);});
test('revoked device refusal is final and never becomes a508 retry',async t=>{const p=await loginFixture(t,{family:true,revoked:true});assert.equal((await login(p)).code,'ACCOUNT_DEVICE_REVOKED');assert.equal(await p.evaluate(()=>__http508.length),1);});
for(const options of [{crossSchool:true},{otherAccount:true}])test('foreign identity cannot open approval screen or new-device policy '+JSON.stringify(options),async t=>{const p=await loginFixture(t,options);assert.equal((await login(p)).code,'LOGIN_SCHOOL_MISMATCH');assert.equal(await p.locator('#adminAccountHome').count(),0);assert.equal(await p.evaluate(()=>__http508.length),1);});
test('missing508 success echo rejects the returned database',async t=>{const p=await loginFixture(t,{family:true,noEcho:true});assert.equal((await login(p)).code,'CREDENTIAL_LOGIN_RESPONSE_UNCONFIRMED508');assert.equal(await p.evaluate(()=>JSON.stringify(db)===__original508),true);});
test('existing-device login keeps its single-request path',async t=>{const p=await loginFixture(t,{existing:true});assert.equal((await login(p)).ok,true);assert.equal(await p.evaluate(()=>__http508.length),1);});
test('context change during public policy read prevents a password retry',async t=>{
 const p=await loginFixture(t,{family:true,healthWait:true});const run=login(p);await p.waitForFunction(()=>typeof __healthRelease508==='function');await p.evaluate(()=>{__workspaceEpoch='OTHER';__healthRelease508();});assert.equal((await run).code,'LOGIN_CONTEXT_CHANGED490');assert.equal(await p.evaluate(()=>__http508.length),2);
});
test('read-only policy action sends only public fields and never forces stored device settings',async t=>{
 const p=await fixture(t);await adminPanel(p);await p.evaluate(()=>{window.__policyCalls508=[];window.SchoolSchoolSetup={setStatus:(kind,text)=>window.__policyStatus508=text};window.v1392WebPost=async(endpoint,body)=>{__policyCalls508.push({endpoint,body});return{ok:true,syncAckVersion:317,operationDeltaVersion:1,credentialFirstLogin508Version:1,credentialFirstLogin508Enabled:true};};});
 await p.addScriptTag({path:path.join(raw,'school-sync-actions.js')});const before=await p.evaluate(()=>JSON.stringify(db));assert.equal(await p.evaluate(async()=> (await SchoolSyncActions.loginPolicy508()).enabled),true);
 assert.equal(await p.evaluate(()=>JSON.stringify(db)),before);assert.deepEqual(await p.evaluate(()=>Object.keys(__policyCalls508[0].body).sort()),['action','schoolId']);assert.match(await p.evaluate(()=>__policyStatus508),/يسمح خادم هذه المدرسة/);
});
test('ordinary508 device reset stays available while admin notification rows remain ineligible',async t=>{
 const p=await fixture(t);await adminPanel(p);await p.evaluate(()=>{
  const host=document.createElement('div');host.id='ssuBindingRows';document.getElementById('content').appendChild(host);
  window.__resetResponse508={credentialFirstLogin508Version:1,credentialFirstLogin508Enabled:true,bindings:[{userId:'ORDINARY508',username:'ordinary508',limited:false,bound:true,canResetCredentialDevice508:true},{userId:'ADMIN508',username:'admin508',limited:false,bound:true,canResetCredentialDevice508:false},{userId:'NOTICE508',username:'notice508',limited:false,bound:false,canResetCredentialDevice508:false},{userId:'LEGACY508',username:'legacy508',limited:true,bound:true}]};
  window.__resetCommands508=[];window.v1392SyncRequest=async action=>{if(action!=='device_binding_status')throw Error('Unexpected action');return __resetResponse508;};
  window.confirm=text=>(window.__resetConfirmation508=text,true);window.SchoolSchoolSetup={setStatus:(_kind,text)=>window.__resetStatus508=text};window.SchoolDeviceRevocations326={enqueue:async(userId,reason)=>{__resetCommands508.push({userId,reason});return{status:'Pending'};},flush:async()=>{}};
 });
 await p.addScriptTag({path:path.join(raw,'school-sync-actions.js')});const before=await p.evaluate(()=>JSON.stringify(db));await p.evaluate(()=>SchoolSyncActions.bindings());
 assert.equal(await p.locator('[data-ssu-unbind="ORDINARY508"]').innerText(),'إلغاء اعتماد أجهزة الحساب');assert.equal(await p.locator('[data-ssu-unbind="LEGACY508"]').innerText(),'فك ارتباط الجهاز');assert.equal(await p.locator('[data-ssu-unbind="ADMIN508"],[data-ssu-unbind="NOTICE508"]').count(),0);
 await p.locator('[data-ssu-unbind="ORDINARY508"]').click();await p.waitForFunction(()=>__resetStatus508?.includes('ينتظر الاتصال وإقرار الخادم'));
 assert.deepEqual(await p.evaluate(()=>__resetCommands508),[{userId:'ORDINARY508',reason:'فك ارتباط الجهاز بطلب مدير المدرسة'}]);assert.match(await p.evaluate(()=>__resetConfirmation508),/تسجيل الدخول مجددًا وفق سياسة الخادم/);assert.equal(await p.evaluate(()=>JSON.stringify(db)),before);
 await p.evaluate(async()=>{__resetResponse508.credentialFirstLogin508Enabled=false;await SchoolSyncActions.bindings();});assert.equal(await p.locator('[data-ssu-unbind="ORDINARY508"]').count(),0);assert.equal(await p.locator('[data-ssu-unbind="LEGACY508"]').count(),1);
});
