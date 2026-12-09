'use strict';
// Real Chromium + actual production modules, with synthetic HTML and data.
// All external requests are blocked. The server projection is the same native
// project function exercised separately through the actual PostgreSQL/HTTP test.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{ctx,fixture,request,clone}=require('../Transport509/fixture.cjs'),{readVerified}=require('../Transport509/account-ui-extract.cjs');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),origin='http://transport509.fixture.invalid/';
const modules=['academic-core.js','grade-policy-core.js','attendance-core.js','role-permissions292-core.js','erp-core.js','financial-year326-core.js','finance-core.js','transport-management292-core.js','notification-year312-core.js','portal-core.js','payroll-v57-core.js'];
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});});
after(async()=>{await browser?.close();});
async function screenshot(page,name){if(!process.env.SCHOOL509_SCREENSHOT_DIR)return;fs.mkdirSync(process.env.SCHOOL509_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCHOOL509_SCREENSHOT_DIR,name+'.png'),fullPage:true});}
async function pageFixture(t,{kind='driver',width=430,data}={}){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));t.after(async()=>{try{assert.deepEqual(errors,[],'No uncaught production UI errors');}finally{await page.close();}});
 await page.route('**/*',route=>route.request().url()===origin?route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>اختبار نقل المدرسة 509</title></head><body><section id="shellView"></section><main id="content"></main></body></html>'}):route.abort('blockedbyclient'));
 await page.addInitScript(()=>{const RealDate=Date;window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-11-11T08:00:00Z']));}static now(){return RealDate.parse('2026-11-11T08:00:00Z');}};});
 await page.goto(origin);
 let d=data||fixture(),u=d.users.find(u=>u.id===(kind==='driver'?'DRIVER1':kind==='teacher'?'T1':'ADMIN'));
 if(['teacher','driver'].includes(kind)){const result=ctx.SchoolNativeApi337.project({database:d,actor:u});d=clone(result.database);u=clone(result.user);}
 d.settings.schoolName='مدرسة الاختبار الاصطناعي';d.settings.syncUrl='';d.settings.syncApiUrl='';if(d.settings.syncV6)d.settings.syncV6.endpoint='';if(d.v12?.tenant)d.v12.tenant.endpoint='';
 await page.evaluate(({d,u})=>{window.db=d;window.currentUser=u;window.__saved509=[];window.__toasts509=[];window.__saveFails509=false;window.saveDb=reason=>{if(window.__saveFails509)return false;window.__saved509.push({reason,data:structuredClone(db)});return true;};window.toast=m=>window.__toasts509.push(m);window.SchoolOfficeSync={saved:()=>{window.__officeNotified509=(window.__officeNotified509||0)+1;}};window.SchoolPortalTabs={home(){}};},{d,u});
 for(const name of modules)await page.addScriptTag({path:path.join(raw,name)});
 await page.addStyleTag({content:'body{margin:0;font-family:Arial,Tahoma,sans-serif;background:#f2f5fb;color:#172d48}button,input,select{font:inherit}button{cursor:pointer}label{display:block}input,select{max-width:100%;box-sizing:border-box}.hidden,[hidden]{display:none!important}'});
 if(['teacher','driver'].includes(kind)){await page.addStyleTag({path:path.join(raw,'portal.css')});await page.addScriptTag({path:path.join(raw,'portal.js')});await page.locator('#schoolPortal').waitFor({state:'visible'});}
 if(kind==='admin'){await page.addStyleTag({path:path.join(raw,'transport-management292.css')});await page.addScriptTag({path:path.join(raw,'transport-management292.js')});await page.evaluate(()=>{SchoolTransportManagement292.state.tab='staff509';SchoolTransportManagement292.render();});}
 return page;
}
function assertPrivateAbsent(text){for(const secret of ['PRIVATE-MEDICAL','PRIVATE-HOME','PRIVATE-OTHER','PRIVATE-GRADE','PRIVATE-LEAVE','SECRET-DRIVER','987654','33333','44444'])assert.ok(!text.includes(secret),secret);}
// Appended to the unchanged existing Transport509 browser fixture host only.
test('driver519 home respects notification denial in both cards and roster status',async t=>{
 const d=fixture();d.users.find(u=>u.id==='DRIVER1').v12Permissions={notifications:{view:false}};
 const page=await pageFixture(t,{data:d});const text=await page.locator('#schoolPortal').innerText();
 assert.match(text,/Synthetic pupil one/);assert.doesNotMatch(text,/إجازة معتمدة اليوم/);assert.doesNotMatch(text,/تنبيهات النقل اليوم/);assert.match(text,/التنبيهات غير متاحة لهذا الحساب/);
 assert.equal(await page.evaluate(()=>db.v12.leaveRequests.length),0);
 await page.locator('.sp-nav [data-sp="notifications"]').click();assert.doesNotMatch(await page.locator('#schoolPortal').innerText(),/إجازة معتمدة اليوم/);
 assert.equal(await page.evaluate(()=>window.__saved509.length),0);
});
for(const width of [430,1280])test('driver519 displays only the assigned return leg after a substitute takes the morning at width '+width,async t=>{
 const d=fixture();d.transportAssignments[0].subscriptionType='roundTrip';d.transportTrips292=[{id:'SUB-UI519',routeId:'R1',busId:'B1',driverId:'D2',yearId:'Y1',date:'2026-11-11',direction:'morning',status:'scheduled',active:true}];
 const page=await pageFixture(t,{data:d,width});
 assert.match(await page.locator('#schoolPortal').innerText(),/الاتجاه المسند إليك/);
 assert.match(await page.locator('#schoolPortal').innerText(),/عودة فقط/);
 assert.doesNotMatch(await page.locator('#schoolPortal').innerText(),/ذهاب وعودة/);
 await page.evaluate(()=>SchoolPortal.render());assert.match(await page.locator('#schoolPortal').innerText(),/عودة فقط/);
 assert.equal(await page.locator('[data-sp="finance"],[data-sp="grades"],[data-sp="more"]').count(),0);
 assert.equal(await page.evaluate(()=>window.__saved509.length),0);
 assertPrivateAbsent(await page.evaluate(()=>JSON.stringify(db)));
});
