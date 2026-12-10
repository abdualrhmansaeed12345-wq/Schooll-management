'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {fixture,root}=require('./harness.cjs');
const raw=path.join(root,'Resources/Raw'),index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const sources=JSON.parse(fs.readFileSync(path.join(root,'Tools/LocalValidation512/sources512.json'))).sources;
function between(start,end){
 const a=index.indexOf(start),b=index.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,start);return index.slice(a,b);
}
const scopedUsage=between('function schoolV9Now()','function schoolV9Num(')+
 between('function schoolV9Num(','\nfunction ')+between('function schoolV9ScopedDb()','function schoolV9ScopedLicense()');
const router=between('function goRevision(route,arg){','\nAPI.go=goRevision;');
async function load(page){
 const f=fixture();f.actor.username='inventory-admin';
 f.db.v12.schoolLicenseUsage={version:2,schoolId:f.db.settings.schoolCode,licenseId:'',trialUsed:11,licenseUsed:2,history:[]};
 f.db.v12.operationCount=12;
 await page.route('https://school.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><aside id="drawer"><nav></nav></aside><main id="content"></main></html>'}));
 await page.goto('https://school.test/');
 await page.evaluate(db=>{
  window.db=db;window.currentUser=db.users[0];window.__workspaceEpoch='test';
  window.closeDrawer=()=>{};window.toast=text=>window.lastNotice=text;
  window.setContent=(title,html)=>{document.title=title;document.querySelector('#content').innerHTML=html;};
  window.SchoolDesign={noteRoute:r=>window.lastRoute=r,currentRoute:()=>window.lastRoute,route:()=>false};
  window.SchoolBack={enter:r=>window.lastBack=r};
  window.SchoolExperience={handles:r=>r==='booksInventoryHubV16',show:()=>false,noteRoute:()=>{}};
 },f.db);
 for(const file of sources)await page.addScriptTag({path:path.join(root,file.path)});
 for(const file of ['workspace-core','erp','office','role-templates250','role-templates253','navigation','local-checkpoint403','local-business-rules512','local-validation512-core','school-uniform-workspace708','inventory-management292'])
  await page.addScriptTag({path:path.join(raw,file+'.js')});
 await page.addScriptTag({content:scopedUsage});
 await page.addScriptTag({content:'(()=>{const state={},U=()=>window.currentUser;'+router+';window.SchoolV1393Revision={go:goRevision};window.go=goRevision;})()'});
 await page.addScriptTag({path:path.join(raw,'route-final250.js')});
 await page.evaluate(()=>SchoolRouteFinal250.bind());
 await page.evaluate(()=>SchoolNavigation.render(document.querySelector('#drawer nav')));
}
async function openFromMenu(page,route){
 const button=page.locator('#drawer [data-sn-route="'+route+'"]');
 assert.equal(await button.count(),1);
 if(!await button.isVisible())await button.locator('xpath=ancestor::details').locator('summary').click();
 await button.click();
}
async function exercise(page){
 await load(page);
 const uniform=page.locator('#drawer [data-sn-route="schoolUniform"]');
 assert.equal(await uniform.locator('xpath=ancestor::details').getAttribute('data-sn-group'),'الكتب والمكتبة والمخزون');
 assert.equal(await page.evaluate(()=>SchoolNavigation.settingsDisplayCatalog415().some(r=>r.actions.some(a=>a[1]==='schoolUniform'))),false);
 await openFromMenu(page,'schoolUniform');
 assert.equal(await page.title(),'إدارة الزي المدرسي');
 assert.equal(await page.evaluate(()=>SchoolRoleTemplates253.moduleFor('schoolUniform')),'inventory');
 assert.equal(await page.locator('[data-uw708-section] option').count(),6);
 assert.equal(await page.locator('.im292-metrics').count(),0);
 assert.equal(await page.locator('[data-im292-filter="warehouse"]').count(),1);
 await page.locator('[data-uw708-section]').selectOption('production');
 assert.equal(await page.locator('[data-uw708-section]').inputValue(),'production');
 await openFromMenu(page,'booksInventoryHubV16');
 assert.equal(await page.evaluate(()=>SchoolInventoryManagement292.state.tab),'dashboard');
 await page.locator('[data-im292-section]').selectOption('settings');
 await page.locator('[data-im292="unit-new"]').click();
 const form=page.locator('#im681Unit');
 await form.locator('[name=name]').fill('علبة اختبار');await form.locator('[name=code]').fill('BOXTEST');
 // Exercise the production form, usage reconciliation and business guards with a delayed disk receipt.
 await page.evaluate(()=>{
  const validator=SchoolLocalValidation512Core.create({delta:SchoolDelta250,rules:SchoolLocalBusinessRules512}),before=structuredClone(db);
  window.syncSignals=0;window.SchoolAutoSync={saved:()=>window.syncSignals++};
  window.saveDb=reason=>{schoolV9ScopedUsage(true,{});return validator.assertTransition(before,db,currentUser,{reason}).ok;};
  window.__schoolNativeHost=true;let checks=0;
  window.SchoolOfflineData={committed:()=>++checks===1?Promise.resolve(true):new Promise(resolve=>window.confirmDisk=resolve)};
 });
 await form.locator('[type=submit]').click();
 await page.waitForFunction(()=>typeof window.confirmDisk==='function');
 assert.equal(await form.count(),1);assert.equal(await page.evaluate(()=>window.syncSignals),0);
 await page.evaluate(()=>window.confirmDisk(true));await form.waitFor({state:'detached'});
 assert.deepEqual(await page.evaluate(()=>[db.v12.operationCount,db.v12.schoolLicenseUsage.trialUsed,db.inventoryUnits292.filter(r=>r.code==='BOXTEST').length,window.syncSignals]),[13,11,1,1]);
 const roles=await page.evaluate(()=>{
  const admin=currentUser,check=actor=>{window.currentUser=actor;SchoolNavigation.render(document.querySelector('#drawer nav'));return [SchoolNavigation.visible('schoolUniform'),!!document.querySelector('#drawer [data-sn-route="schoolUniform"]')];};
  const store={id:'STORE',username:'warehouse',active:true,role:'storekeeper',officePermissions:{inventory:{view:true}}};
  const allowed=check(store),accountant=check({id:'ACC',role:'accountant',active:true,officePermissions:{inventory:{view:true}}}),parentView=check({id:'PARENT',active:true,role:'parent'}),denied=SchoolExperience.show('schoolUniform'),disabled=check({...store,active:false});
  const template={id:'role250uniform',name:'المخزون',active:true,permissions:{inventory:{view:true}},routes:{inventory:true},tabs:{}};
  db.v12.roleTemplates250.push(template);
  const custom={id:'CUSTOM',role:template.id,active:true,roleTemplatePermissions:template.permissions};
  const assigned=check(custom);template.routes={inventory:false};const revoked=check(custom);
  check(admin);return {allowed,accountant,parentView,denied,disabled,assigned,revoked};
 });
 assert.deepEqual(roles,{allowed:[true,true],accountant:[true,true],parentView:[false,false],denied:false,disabled:[false,false],assigned:[true,true],revoked:[false,false]});
 await page.evaluate(()=>{
  let pending=true;window.SchoolYearView326={active:()=>pending,hydrate:()=>new Promise(r=>window.finishHydrate=()=>{pending=false;r();})};
 });
 await openFromMenu(page,'schoolUniform');await page.locator('#im292Hydrate326').waitFor();
 await page.evaluate(()=>{SchoolDesign.noteRoute('students');setContent('الطلاب','<p id="other">الطلاب</p>');window.finishHydrate();});
 assert.equal(await page.locator('#other').count(),1);assert.equal(await page.locator('.uw708').count(),0);
}
(async()=>{
 const executablePath=process.env.CHROME_BIN||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--no-sandbox']});
 try{
  for(const [width,height] of [[1366,900],[390,844]]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];
   page.setDefaultTimeout(6000);page.on('pageerror',error=>errors.push(error.message));
   try{await exercise(page);assert.deepEqual(errors,[]);console.log(width+'px: menu, scope, save, receipt, roles, and late hydration passed');}
   catch(error){console.error('UI state:',await page.evaluate(()=>({title:document.title,lastRoute:window.lastRoute,errors:document.querySelector('#im292Error')?.textContent})),errors);throw error;}
   finally{await page.close();}
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
