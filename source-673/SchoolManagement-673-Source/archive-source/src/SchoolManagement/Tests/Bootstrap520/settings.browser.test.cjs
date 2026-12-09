'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const S=process.env.SCHOOL520_SOURCE||path.resolve(__dirname,'../..'),raw=path.join(S,'Resources/Raw');
let browser;
before(async()=>{browser=await chromium.launch({headless:true,args:['--no-sandbox']});});
after(async()=>{await browser?.close();});
async function open(t,width=430){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 t.after(async()=>{try{assert.deepEqual(errors,[]);}finally{await page.close();}});
 const origin='http://settings520.fixture.invalid/';await page.route('**/*',r=>r.request().url()===origin?r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"></head><body><main id="main"></main></body></html>'}):r.abort());await page.goto(origin);
 for(const name of ['role-permissions292-core.js','academic-core.js','academic-structure292-core.js','release257-gender.js','operation-delta250.js','local-business-rules512.js','local-validation512-core.js'])await page.addScriptTag({path:path.join(raw,name)});
 await page.evaluate(()=>{
  window.db={settings:{schoolCode:'SCH-SETTINGS520',academicYearId:'Y520',classCapacity:40,schoolName:'مدرسة اختبار اصطناعية'},users:[{id:'ADMIN',username:'admin',name:'Synthetic manager520',role:'admin',isFullAdmin:true,active:true}],years:[{id:'Y520',name:'2026-2027',start:'2026-08-01',end:'2027-07-31',status:'active',active:true}],v12:{}};
  window.currentUser=db.users[0];window.__before520=structuredClone(db);window.__saved520=[];window.__notices520=[];window.__fail520=false;
  window.SchoolWorkspaceCore={admin:u=>SchoolRolePermissions292Core.isSystemAdmin(u)};
  window.SchoolPortal={notify:message=>window.__notices520.push(message)};
  window.setContent=(title,html)=>{document.getElementById('main').innerHTML=html;};
  window.__guard520=SchoolLocalValidation512Core.create({delta:SchoolDelta250,rules:SchoolLocalBusinessRules512});
  window.saveDb=reason=>{if(window.__fail520)return false;window.__guard520.assertTransition(window.__before520,db,currentUser);window.__saved520.push({reason,database:structuredClone(db)});return true;};
 });
 await page.addScriptTag({path:path.join(raw,'school-settings.js')});await page.evaluate(()=>SchoolSettings.show('profile'));await page.locator('#cfgForm-profile').waitFor();
 assert.equal(await page.evaluate(()=>JSON.stringify(db)===JSON.stringify(window.__before520)),true,'Rendering does not create academic or business data');
 return page;
}
async function choose(page){await page.locator('#cfg_educationGender').selectOption('mixed');await page.locator('#cfg_educationLayout306').selectOption('classes');assert.equal(await page.locator('#cfg_autoCreateSections404').isChecked(),true);}
async function save(page){await page.locator('#cfgForm-profile button[type="submit"]').click();await page.waitForFunction(()=>!document.getElementById('cfgForm-profile').dataset.saving);return await page.locator('#cfgError-profile').innerText();}
for(const width of [430,1280])test('settings520 actual profile save prepares gendered sections at width '+width,async t=>{
 const p=await open(t,width);await choose(p);assert.equal(await save(p),'');
 const result=await p.evaluate(()=>({classes:db.classes,grades:db.gradeLevels292,saved:window.__saved520.length,notices:window.__notices520,closed:!document.querySelector('[data-cfg-section="profile"]').open}));
 assert.equal(result.classes.length,24);assert.equal(result.grades.length,12);assert.equal(result.saved,1);assert(result.closed);
 for(const c of result.classes)assert(c.name.includes(c.gender==='boys'?'بنين':'بنات'));assert(result.notices.some(n=>n.includes('24')));
 const ids=result.classes.map(c=>c.id).sort();await p.evaluate(()=>{window.__before520=structuredClone(db);SchoolSettings.show('profile');});assert.match(await save(p),/لم تتغير بيانات المدرسة/);
 assert.deepEqual(await p.evaluate(()=>db.classes.map(c=>c.id).sort()),ids);assert.equal(await p.evaluate(()=>window.__saved520.length),1);
});
test('settings520 local disk refusal restores generated structure and audit but keeps the form draft',async t=>{
 const p=await open(t);await choose(p);await p.evaluate(()=>window.__fail520=true);assert.match(await save(p),/تعذر حفظ/);
 assert.equal(await p.evaluate(()=>db.classes===undefined&&db.gradeLevels292===undefined&&db.v12.academicStructureAudit292===undefined),true);
 assert.equal(await p.evaluate(()=>window.__saved520.length),0);assert.equal(await p.locator('#cfg_educationLayout306').inputValue(),'classes');assert.equal(await p.locator('#cfg_autoCreateSections404').isChecked(),true);
 await p.evaluate(()=>window.__fail520=false);assert.equal(await save(p),'');assert.equal(await p.evaluate(()=>db.classes.length),24);assert.equal(await p.evaluate(()=>window.__saved520.length),1);
});
test('settings520 explicit unchecked preparation leaves existing structure absent',async t=>{
 const p=await open(t);await choose(p);await p.locator('#cfg_autoCreateSections404').uncheck();assert.equal(await save(p),'');assert.equal(await p.evaluate(()=>db.classes===undefined&&db.gradeLevels292===undefined),true);
});

test('school report headers persist in both profile mirrors and decorate the correct sides',async t=>{
 const page=await open(t);
 await page.locator('#cfg_printHeaderRight').fill('نص اليمين\nسطر ثانٍ <آمن>');
 await page.locator('#cfg_printHeaderLeft').fill('نص اليسار');
 assert.equal(await save(page),'');
 const profile=await page.evaluate(()=>({settings:db.settings.schoolProfile,shared:db.v12.schoolProfile}));
 assert.equal(profile.settings.printHeaderRight,'نص اليمين\nسطر ثانٍ <آمن>');
 assert.equal(profile.shared.printHeaderRight,profile.settings.printHeaderRight);
 assert.equal(profile.shared.printHeaderLeft,profile.settings.printHeaderLeft);
 await page.evaluate(()=>SchoolSettings.show('profile'));
 assert.equal(await page.locator('#cfg_printHeaderLeft').inputValue(),'نص اليسار');
 for(const name of ['certificate-core.js','operations.js'])await page.addScriptTag({path:path.join(raw,name)});
 const header=await page.evaluate(()=>{
  const self=document.createElement('article');
  self.innerHTML=SchoolPrint.reportHeader476();
  return {right:self.querySelector('.school-print-right').textContent,
   left:self.querySelector('.school-print-left').textContent,lines:Array.from(self.querySelectorAll('.school-print-right .school-header-line709')).reduce((n,line)=>n+1+line.querySelectorAll('br').length,0)};
 });
 assert.deepEqual(header,{right:'نص اليمينسطر ثانٍ <آمن>',left:'نص اليسار',lines:2});
});
