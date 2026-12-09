'use strict';
// Real Chromium DOM; production modules with synthetic, intercepted adapters.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const raw=path.resolve(__dirname,'../../Resources/Raw'),school='SCH-AUTHZZ',endpoint='https://synthetic509.invalid/api/sync';
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});});
after(async()=>{await browser?.close();});
async function fixture(t,role='teacher'){
 const page=await browser.newPage({viewport:{width:430,height:900}});t.after(()=>page.close());
 await page.route('**/*',route=>route.request().url()==='http://auth509.fixture.invalid/'?route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head><body><div id="schoolPortal"><main class="sp-main"></main></div></body></html>'}):route.abort('blockedbyclient'));
 await page.goto('http://auth509.fixture.invalid/');
 await page.evaluate(({school,endpoint,role})=>{
  window.db={settings:{schoolCode:school,syncUrl:endpoint},users:[],v12:{tenant:{schoolId:school}},_localSyncAck317:{operations:[{operationId:'KEEP509',status:'Pending'}]}};
  window.currentUser=role?{id:'USER509',username:'person509',name:'حساب الاختبار',role}:null;
  if(currentUser)db.users=[currentUser];window.__v113SessionPassword='SyntheticPassword509';window.__workspaceEpoch='SYNTHETIC509';
  window.__schoolNativeInstallationId='SYNTHETIC-BROWSER509-DEVICE';window.__schoolNativeDeviceLabel509='Synthetic Android';
  window.SchoolSyncProfileCore={config:()=>({endpoint,schoolId:school,token:''})};window.SchoolSyncProvider412={kind:()=> 'api'};
  window.SchoolSetupCore={manager:user=>user?.role==='admin'};window.SchoolWorkspaceCore={admin:user=>user?.role==='admin'};
  window.SchoolPortalCore={role:user=>user?.role};window.SchoolAutoSync={pause(){}};window.SchoolPortal={notify:message=>window.lastNotice509=message};
  window.requests509=[];
 },{school,endpoint,role});
 await page.addStyleTag({path:path.join(raw,'admin-account-access.css')});
 await page.addStyleTag({content:'body{font:16px system-ui;margin:0;padding:16px}.sw-dialog{position:fixed;inset:0;background:#f5f8fc;overflow:auto;padding:16px;z-index:999999}.sw-dialog section{max-width:700px;margin:auto}.school250-panel{background:white;border:1px solid #ced9e8;border-radius:12px;padding:14px;margin:12px 0}.sw-toolbar{display:flex;justify-content:space-between;gap:10px}button{min-height:42px;padding:8px 12px;white-space:normal}textarea{display:block;width:95%;margin:12px 0}small{display:block}p{line-height:1.65}'});
 return page;
}
async function screenshot(page,name){if(!process.env.SCHOOL509_SCREENSHOT_DIR)return;fs.mkdirSync(process.env.SCHOOL509_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCHOOL509_SCREENSHOT_DIR,name+'.png'),fullPage:true});}
test('manager first-device screen has immutable school identity and only one key input',async t=>{
 const page=await fixture(t,null);await page.addScriptTag({path:path.join(raw,'admin-school-link.js')});
 await page.evaluate(({school,endpoint})=>{
  const user={id:'ADMIN509',username:'owner509',role:'admin',isFullAdmin:true},key='SK-ABCDEFGHJKLM-NPQRSTUVWXYZ';
  const body={action:'account_login',schoolId:school,username:user.username,password:'SyntheticPassword509',passwordOnlyLogin461Version:1,managerFirstDeviceKey499Version:1};
  const send=async request=>{requests509.push(request);if(!request.token)return{ok:true,schoolId:school,schoolName:'مدرسة الاختبار',user,accountAuthenticated:true,syncAuthorized:false,access:'admin-account-only'};if(request.token!==key)throw Object.assign(Error('bad synthetic key'),{code:'SCHOOL_ADMIN_KEY_INVALID'});return{ok:true,schoolId:school,user,adminKeyVerified:true,syncAuthorized:true,managerFirstDeviceKey499Version:1,passwordOnlyLogin461Version:1,managerCredential375:'MG375-'+'a'.repeat(64),...request.authorizationOnly?{authorizationOnly:true}:{database:{settings:{schoolCode:school},users:[user]}}};};
  window.login509=SchoolAdminSchoolLink.login(endpoint,body,send,{endpoint,schoolId:school}).then(out=>window.result509=out,error=>window.error509=error.code);
 },{school,endpoint});
 await page.locator('#aalSecurityKey').waitFor();assert.equal(await page.locator('#adminAccountHome input').count(),1);assert.equal(await page.locator('#aalSchoolCode').count(),0);assert.equal(await page.locator('#aalShortSchoolCode').textContent(),school);
 await page.locator('#aalSecurityKey').fill('wrong-synthetic-key509');await page.locator('#adminAccountLinkForm button[type=submit]').click();await page.getByText('لم يطابق الرمز المفتاح المعتمد', {exact:false}).waitFor();
 assert.equal(await page.evaluate(()=>!!window.result509),false);await screenshot(page,'manager-key509');
 await page.locator('#aalSecurityKey').fill('SK-ABCDEFGHJKLM-NPQRSTUVWXYZ');await page.locator('#adminAccountLinkForm button[type=submit]').click();await page.waitForFunction(()=>window.result509?.syncAuthorized===true);assert.equal(await page.locator('#adminAccountHome').count(),0);assert.equal(await page.evaluate(()=>result509.verifiedSchoolKey425.token),'SK-ABCDEFGHJKLM-NPQRSTUVWXYZ');
});
test('generated key remains identical after real storage reload and does not borrow another school key',async t=>{
 const page=await fixture(t,null);await page.evaluate(()=>{db={settings:{},v12:{tenant:{}}};});await page.addScriptTag({path:path.join(raw,'school-identity.js')});
 const identity=await page.evaluate(()=>{const result=SchoolIdentity.ensure();localStorage.setItem('synthetic.database509',JSON.stringify(db));return result;});
 await page.reload();await page.evaluate(()=>{window.db=JSON.parse(localStorage.getItem('synthetic.database509'));});await page.addScriptTag({path:path.join(raw,'school-identity.js')});
 assert.equal(await page.evaluate(()=>SchoolIdentity.ensure().securityCode),identity.securityCode);
 const fresh=await page.evaluate(({school,endpoint})=>{db={settings:{schoolCode:school,syncUrl:endpoint}};return SchoolIdentity.ensure().securityCode;},{school,endpoint});assert.equal(fresh,'');
});
test('second-device dialog displays linked phones and retains an uncertain revocation until exact ACK',async t=>{
 const page=await fixture(t);await page.evaluate(({school})=>{
  const refs=['D509-'+'1'.repeat(32),'D509-'+'2'.repeat(32)];window.revoke509Attempts=0;window.list509={ok:true,linkedDevices509Version:1,schoolId:school,userId:'USER509',username:'person509',bindingRevision509:2,canRevoke509:true,currentDeviceApproved509:true,devices509:[{deviceRef509:refs[0],label:'هذا الهاتف',current:true,primary:true,active:true,canRevoke:false,linkedAt:'2026-11-01T12:00:00Z',lastSeenAt:'2026-11-11T12:00:00Z'},{deviceRef509:refs[1],label:'<img src=x onerror=alert(1)> هاتف سابق',active:true,canRevoke:true,linkedAt:'2026-11-02T12:00:00Z',lastSeenAt:'2026-11-10T12:00:00Z'}]};
  window.v1392SyncRequest=async(action,body)=>{requests509.push({action,body:structuredClone(body)});if(action==='device_access_list509')return structuredClone(list509);if(action==='device_access_revoke509'){if(++revoke509Attempts===1)throw Error('synthetic lost response');list509.bindingRevision509=3;list509.devices509[1].active=false;list509.devices509[1].canRevoke=false;return{ok:true,linkedDevices509Version:1,revoked:true,schoolId:school,userId:'USER509',commandId:body.commandId,deviceRef509:body.deviceRef509,expectedBindingRevision509:body.expectedBindingRevision509,bindingRevision509:3,appliedAt:'2026-11-11T12:00:00Z'};}throw Error('Unexpected fixture action');};
 },{school});
 await page.addScriptTag({path:path.join(raw,'device-revocations326.js')});await page.addScriptTag({path:path.join(raw,'device-access250.js')});
 await page.evaluate(()=>SchoolDeviceAccess250.requestDialog());assert.equal(await page.locator('[data-device509-row]').count(),2);assert.equal(await page.locator('#deviceRequest250Modal img').count(),0);assert.equal(await page.locator('[data-device509-revoke]').count(),1);
 page.on('dialog',dialog=>dialog.accept(dialog.type()==='prompt'?'هاتف قديم استبدلته':'').catch(()=>{}));await page.locator('[data-device509-revoke]').click();await page.getByText('لم يتأكد تنفيذه على الخادم بعد',{exact:false}).waitFor();assert.equal(await page.evaluate(()=>db._localDeviceCommands326.individual509[0].status),'Pending');await screenshot(page,'linked-devices-pending509');
 await page.evaluate(()=>SchoolDeviceAccess250.openDevices509('USER509','حساب الاختبار'));await page.waitForFunction(()=>db._localDeviceCommands326.individual509[0].status==='Acknowledged');
 const commands=await page.evaluate(()=>requests509.filter(request=>request.action==='device_access_revoke509').map(request=>request.body));assert.equal(commands.length,2);assert.deepEqual(commands[0],commands[1]);assert.equal(await page.evaluate(()=>localStorage.getItem('school.management.full.v1').includes(__v113SessionPassword)),false);await screenshot(page,'linked-devices-confirmed509');
});
test('revoked new phone can request fresh approval but cannot remove old devices or receive school data',async t=>{
 const page=await fixture(t,null);await page.addScriptTag({path:path.join(raw,'device-access250.js')});
 await page.evaluate(({school,endpoint})=>{
  window.original509=JSON.stringify(db);const body={action:'account_login',schoolId:school,username:'person509',password:'SyntheticPassword509',installationId:'SYNTHETIC-REVOKED509-PHONE'};
  const send=async request=>{requests509.push(structuredClone(request));if(request.action==='device_access_list509')return{ok:true,linkedDevices509Version:1,schoolId:school,userId:'USER509',username:'person509',bindingRevision509:2,canRevoke509:false,currentDeviceApproved509:false,devices509:[{deviceRef509:'D509-'+'1'.repeat(32),label:'الهاتف المعتمد',active:true,canRevoke:false}]};return{ok:true,linkedDevices509Version:1,schoolId:school,userId:'USER509',request:{id:'SYNTHETIC-APPROVAL509',status:'pending'},message:'حُفظ الطلب لدى الإدارة.'};};
  window.recovery509=SchoolDeviceAccess250.recoveryLogin509(endpoint,body,send).catch(error=>window.recoveryResult509=error.code);
 },{school,endpoint});
 await page.locator('#deviceRecovery509Modal').waitFor();assert.equal(await page.locator('[data-device509-revoke]').count(),0);await page.locator('#deviceRecovery509Modal textarea').fill('استبدلت هاتفي وأطلب اعتماده');await screenshot(page,'device-reapproval509');await page.locator('#deviceRecovery509Modal button[type=submit]').click();await page.waitForFunction(()=>window.recoveryResult509==='DEVICE_REQUEST_PENDING');
 assert.equal(await page.evaluate(()=>JSON.stringify(db)===original509),true);assert.deepEqual(await page.evaluate(()=>requests509.map(request=>request.action)),['device_access_list509','device_access_recovery509']);assert.equal(await page.evaluate(()=>currentUser),null);
});
