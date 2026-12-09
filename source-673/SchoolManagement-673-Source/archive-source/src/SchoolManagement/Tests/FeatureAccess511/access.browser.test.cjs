'use strict';
// Real Chromium + actual production modules, with synthetic HTML and data.
// All external requests are blocked. The server projection is the same native
// project function exercised separately through the actual PostgreSQL/HTTP test.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{ctx,fixture,request,clone}=require('../Transport509/fixture.cjs'),{readVerified}=require('../Transport509/account-ui-extract.cjs');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),origin='http://feature511.fixture.invalid/';
// Pure client dependencies in index.html order. The complete service grid also
// computes its financial summary before selecting a role's visible entries.
const modules=['grade-policy-core.js','academic-core.js','attendance-core.js','portal-core.js','notification-year312-core.js','financial-year326-core.js','finance-core.js','erp-core.js','payroll-v57-core.js','v60-core.js','role-permissions292-core.js','transport-management292-core.js'];
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});});
after(async()=>{await browser?.close();});
async function screenshot(page,name){if(!process.env.SCHOOL511_SCREENSHOT_DIR)return;fs.mkdirSync(process.env.SCHOOL511_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCHOOL511_SCREENSHOT_DIR,name+'.png'),fullPage:true});}
async function pageFixture(t,{kind='driver',width=430,data}={}){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));t.after(async()=>{try{assert.deepEqual(errors,[],'No uncaught production UI errors');}finally{await page.close();}});
 await page.route('**/*',route=>route.request().url()===origin?route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>اختبار نقل المدرسة 509</title></head><body><section id="shellView"></section><main id="content"></main></body></html>'}):route.abort('blockedbyclient'));
 await page.addInitScript(()=>{const RealDate=Date;window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-11-11T08:00:00Z']));}static now(){return RealDate.parse('2026-11-11T08:00:00Z');}};});
 await page.goto(origin);
 let d=data||fixture(),u=d.users.find(u=>u.id===(kind==='driver'?'DRIVER1':kind==='teacher'?'T1':'ADMIN'));
 if(['teacher','driver'].includes(kind)){const result=ctx.SchoolNativeApi337.project({database:d,actor:u});d=clone(result.database);u=clone(result.user);}
 d.settings.schoolName='مدرسة الاختبار الاصطناعي';d.settings.syncUrl='';d.settings.syncApiUrl='';if(d.settings.syncV6)d.settings.syncV6.endpoint='';if(d.v12?.tenant)d.v12.tenant.endpoint='';
 await page.evaluate(({d,u,portalEntry})=>{window.db=d;window.currentUser=portalEntry?null:u;window.__entryUser511=u;window.__saved509=[];window.__toasts509=[];window.__saveFails509=false;window.saveDb=reason=>{if(window.__saveFails509)return false;window.__saved509.push({reason,data:structuredClone(db)});return true;};window.toast=m=>window.__toasts509.push(m);window.SchoolOfficeSync={saved:()=>{window.__officeNotified509=(window.__officeNotified509||0)+1;}};},{d,u,portalEntry:['teacher','driver'].includes(kind)});
 for(const name of modules)await page.addScriptTag({path:path.join(raw,name)});
 await page.addStyleTag({content:'body{margin:0;font-family:Arial,Tahoma,sans-serif;background:#f2f5fb;color:#172d48}button,input,select{font:inherit}button{cursor:pointer}label{display:block}input,select{max-width:100%;box-sizing:border-box}.hidden,[hidden]{display:none!important}'});
 if(['teacher','driver'].includes(kind)){await page.addStyleTag({path:path.join(raw,'portal.css')});await page.addScriptTag({path:path.join(raw,'portal.js')});}
 if(kind==='admin'){await page.addStyleTag({path:path.join(raw,'transport-management292.css')});await page.addScriptTag({path:path.join(raw,'transport-management292.js')});await page.evaluate(()=>{SchoolTransportManagement292.state.tab='staff509';SchoolTransportManagement292.render();});}
 if(['teacher','driver'].includes(kind)){
  await page.addStyleTag({path:path.join(raw,'portal-tabs.css')});await page.addScriptTag({path:path.join(raw,'portal-tabs.js')});
  // index.html loads the real portal and tabs before authenticated entry.
  // Replay portal-login.finish's existing post-login callbacks after the
  // synthetic server identity arrives; do not replace tabs.home with a stub.
  await page.evaluate(()=>{window.currentUser=window.__entryUser511;delete window.__entryUser511;SchoolPortal.syncSession();setTimeout(SchoolPortalTabs.home,0);});
  try{await page.locator('#schoolPortal').waitFor({state:'visible'});if(kind==='teacher')await page.locator('#ptUserTabs').waitFor({state:'visible'});}
  catch(error){const state=await page.evaluate(()=>({readyState:document.readyState,role:SchoolPortalCore.role(currentUser),profileRole:SchoolPortalCore.profileRole(currentUser),bodyClass:document.body.className,shellClass:document.getElementById('shellView')?.className,portalDataset:{...document.getElementById('schoolPortal')?.dataset},tabsView:SchoolPortalTabs.view250(),mainHtml:document.querySelector('#schoolPortal .sp-main')?.innerHTML.slice(0,6000)}));t.diagnostic(JSON.stringify({entryKind:kind,pageErrors:errors,state}));await screenshot(page,'entry-failed-'+kind+'511');throw error;}
 }
 return page;
}
test('actual teacher home service tile reaches transport and durably queues selected month and stop',async t=>{
 const page=await pageFixture(t,{kind:'teacher'});await page.locator('#ptUserTabs [data-pt-route="transportStaff509"]').click();await page.locator('#spStaffTransport509').waitFor();
 await page.locator('#spTransportMonth509').fill('2026-12');await page.locator('#spTransportRoute509').selectOption('R1');await page.locator('#spTransportStop509').selectOption('STOP1');await page.locator('#spTransportType509').selectOption('morning');await screenshot(page,'teacher-menu-transport511');
 await page.locator('#spStaffTransport509 button[type=submit]').click();assert.equal(await page.evaluate(()=>db.v12.portalQueue.length),1);const op=await page.evaluate(()=>structuredClone(db.v12.portalQueue[0]));assert.equal(op.type,'staff_transport_request509');assert.equal(op.payload.salaryMonth,'2026-12');assert.equal(op.payload.stopId,'STOP1');assert.equal(op.payload.subscriptionType,'morning');assert.equal(await page.evaluate(()=>db.salaryDeductions?.length||0),0);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('school.portal.pending.'+db.settings.schoolCode)).length),1);
});
test('bottom navigation and actual receive refresh retain the teacher draft while new approval status appears',async t=>{
 const page=await pageFixture(t,{kind:'teacher'});await page.locator('.sp-nav [data-sp="transportStaff509"]').click();await page.locator('#spTransportMonth509').fill('2026-12');await page.locator('#spTransportRoute509').selectOption('R1');await page.locator('#spTransportStop509').selectOption('STOP1');await page.locator('#spTransportType509').selectOption('return');
 await page.evaluate(()=>{window.__formBefore511=document.getElementById('spStaffTransport509');document.activeElement.blur();(db.transportRequests292??=[]).push({id:'REQUEST-APPROVED511',passengerKind:'staff',staffId:'ST1',yearId:'Y1',routeId:'R1',salaryMonth:'2026-11',approvedFee:12000,currency:'YER',status:'approved'});SchoolPortal.render();document.dispatchEvent(new CustomEvent('school:portal-synced',{detail:{role:'teacher',yearChanged:false}}));});
 await page.waitForFunction(()=>document.getElementById('spStaffTransportStatus511')?.textContent.includes('معتمد — خصم'));assert.equal(await page.evaluate(()=>document.getElementById('spStaffTransport509')===__formBefore511),true);assert.equal(await page.locator('#spTransportMonth509').inputValue(),'2026-12');assert.equal(await page.locator('#spTransportRoute509').inputValue(),'R1');assert.equal(await page.locator('#spTransportStop509').inputValue(),'STOP1');assert.equal(await page.locator('#spTransportType509').inputValue(),'return');assert.equal(await page.locator('#ptUserTabs').count(),0);await screenshot(page,'teacher-draft-refresh511');
});
test('driver entry with active tab integration shows only assigned pupils and approved leave today',async t=>{
 const page=await pageFixture(t,{kind:'driver'});const text=await page.locator('#schoolPortal').innerText();assert.match(text,/بوابة السائق/);assert.match(text,/Synthetic pupil one/);assert.match(text,/إجازة معتمدة اليوم/);for(const secret of ['PRIVATE-MEDICAL','PRIVATE-HOME','PRIVATE-OTHER','PRIVATE-GRADE','PRIVATE-LEAVE','SECRET-DRIVER','987654','33333','44444'])assert.ok(!text.includes(secret),secret);assert.equal(await page.locator('[data-sp="grades"]').count(),0);
 await page.locator('.sp-nav [data-sp="notifications"]').click();assert.match(await page.locator('.sp-main').innerText(),/إجازة معتمدة اليوم/);await screenshot(page,'driver-assigned-leave511');
});
test('actual account device entry opens the linked-device list before a user requests another device',async t=>{
 const page=await pageFixture(t,{kind:'teacher'});await page.evaluate(()=>{window.__v113SessionPassword='SyntheticPassword511';window.__schoolNativeInstallationId='SYNTHETIC-DEVICE511';window.requests511=[];window.SchoolSyncProfileCore={config:()=>({schoolId:db.settings.schoolCode,endpoint:'https://synthetic511.invalid/api/sync'})};window.v1392SyncRequest=async(action,body)=>{requests511.push({action,body});if(action!=='device_access_list509')throw Error('Unexpected action');return{ok:true,schoolId:db.settings.schoolCode,linkedDevices509Version:1,userId:currentUser.id,username:currentUser.username,bindingRevision509:2,canRevoke509:true,currentDeviceApproved509:true,devices509:[{deviceRef509:'D509-'+'1'.repeat(32),label:'Current synthetic phone',current:true,primary:true,active:true,canRevoke:false},{deviceRef509:'D509-'+'2'.repeat(32),label:'Old synthetic phone',active:true,canRevoke:true}]};};});
 await page.addScriptTag({path:path.join(raw,'device-access250.js')});await page.locator('#deviceRequest250Card>summary').click();await page.locator('[data-device250-request]').click();await page.locator('[data-device509-row]').first().waitFor();assert.equal(await page.locator('[data-device509-row]').count(),2);assert.equal(await page.locator('[data-device509-revoke]').count(),1);assert.equal(await page.locator('#device250Reason').count(),1);assert.deepEqual(await page.evaluate(()=>requests511.map(r=>r.action)),['device_access_list509']);await screenshot(page,'linked-devices-entry511');
});
