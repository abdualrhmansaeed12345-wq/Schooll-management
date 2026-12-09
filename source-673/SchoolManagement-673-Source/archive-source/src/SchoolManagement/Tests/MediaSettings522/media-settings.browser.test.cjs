'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const {root, fixture, F} = require('../ProfileEdits512/fixture.cjs');
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mNgAAIAAAUAAXp6vlUAAAAASUVORK5CYII=';
const dataUrl = 'data:image/png;base64,' + png;
const raw = path.join(root,'Resources/Raw');

test('actual Chromium photo, settings and logo forms preserve scope, sync edits and confirmations',async t=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:430,height:950}});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('about:blank');
 await page.setContent('<!doctype html><html dir="rtl" lang="ar"><body><main id="content"></main></body></html>');
 const data=fixture();
 data.students[0].photoData=dataUrl;
 data.settings.logo=dataUrl;
 data.settings.schoolLogo=dataUrl;
 data.settings.schoolProfile={logo:dataUrl};
 data.v12.schoolProfile={logo:dataUrl,printHeaderLeft:'ترويسة سابقة'};
 await page.evaluate(data=>{
  window.db=data; window.currentUser=db.users[0];window.__workspaceEpoch='SYNTHETIC-MEDIA522';
  window.history522=[];window.errors522=[];window.begin522=structuredClone(db);
  window.SchoolWorkspaceCore={admin:()=>true};
  window.SchoolPortal={notify(message){errors522.push(message);}};
  window.toast=message=>errors522.push(message);
  window.setContent=(_title,html)=>{document.getElementById('content').innerHTML=html;};
 },data);
 for(const n of F.nativeRules().names.filter(n=>fs.existsSync(path.join(raw,n+'.js')))){
  await page.addScriptTag({path:path.join(raw,n+'.js')});
 }
 for(const n of ['student-management292-core','local-business-rules512','attachment-compression326','student-photo-editor','student-management292','school-settings']){
  await page.addScriptTag({path:path.join(raw,n+'.js')});
 }
 for(const file of ['student-photo-editor.css','student-management292.css'])await page.addStyleTag({path:path.join(raw,file)});
 await page.evaluate(()=>{
  window.saveDb=label=>{
   const changes=SchoolDelta250.diff(begin522,db);
   SchoolLocalBusinessRules512.check({before:begin522,after:SchoolDelta250.apply(begin522,changes),changes,
    actor:currentUser,operationId:'SYNTHETIC-MEDIA522',compactValidation350:true});
   history522.push({label,changes});
   begin522=structuredClone(db);
   return true;
  };
  SchoolStudentManagement292.studentForm(db.students[0]);
 });
 await page.locator('#sm292PhotoPreview img').waitFor();
 await page.locator('#sm292PhotoRemove').click();
 await page.locator('#sm292StudentForm .primary').click();
 await page.locator('#sm292StudentForm').waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>SchoolStudentManagement292Core.studentPhoto(db.students[0])),'');
 assert.equal(await page.evaluate(()=>db.students[0].photoData),'');
 assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(db.v12.operationLedger.at(-1))),/base64/);

 await page.evaluate(()=>{
  // A cancelled image read may finish locally after the removal click.
  const prepare=SchoolAttachmentCompression326.prepareFile;
  window.__realPreparation=prepare;
  SchoolAttachmentCompression326.prepareFile=()=>new Promise(resolve=>window.__image522=resolve);
  SchoolStudentManagement292.studentForm(db.students[0]);
 });
 await page.locator('#sm292PhotoInput').setInputFiles({name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await page.waitForFunction(()=>typeof __image522==='function');
 await page.locator('#sm292PhotoRemove').click();
 await page.evaluate(data=>{__image522({data});SchoolAttachmentCompression326.prepareFile=__realPreparation;},dataUrl);
 assert.equal(await page.locator('#sm292PhotoPreview img').count(),0);
 await page.locator('#sm292PhotoInput').setInputFiles({name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await page.locator('#sm292PhotoPreview img').waitFor();
 await page.locator('#sm292StudentForm .primary').click();
 await page.locator('#sm292StudentForm').waitFor({state:'detached'});
 assert.match(await page.evaluate(()=>db.students[0].photo),/^data:image\/png;base64,/);

 await page.evaluate(()=>SchoolSettings.show('profile'));
 await page.locator('#cfg_logoPreview img').waitFor();
 await page.locator('#cfg_phone').fill('777522000');
 await page.evaluate(()=>{
  db.settings.schoolName='اسم وارد من جهاز آخر';
  db.v12.schoolProfile.printHeaderLeft='ترويسة واردة من جهاز آخر';
  begin522=structuredClone(db);
 });
 await page.locator('#cfg_logoRemove').click();
 await page.locator('#cfgForm-profile button[type=submit]').click();
 await page.waitForFunction(()=>!document.querySelector('[data-cfg-section="profile"]').open);
 const result=await page.evaluate(()=>({
  name:db.settings.schoolName, profileName:db.v12.schoolProfile.name,
  phone:db.settings.schoolPhone, header:db.v12.schoolProfile.printHeaderLeft,
  logos:[db.settings.logo,db.settings.schoolLogo,db.settings.schoolProfile.logo,db.v12.schoolProfile.logo],
  audit:JSON.stringify(db.v12.operationLedger.at(-1))
 }));
 assert.equal(result.name,'اسم وارد من جهاز آخر');
 assert.equal(result.profileName,result.name);
 assert.equal(result.header,'ترويسة واردة من جهاز آخر');
 assert.equal(result.phone,'777522000');
 assert.deepEqual(result.logos,['','','','']);
 assert.doesNotMatch(result.audit,/base64/);

 await page.evaluate(()=>SchoolSettings.show('profile'));
 await page.locator('#cfg_name').fill('مسودة اسم محلية');
 await page.evaluate(()=>{
  db.settings.schoolName='اسم مختلف من المزامنة';
  begin522=structuredClone(db);
 });
 const count=await page.evaluate(()=>history522.length);
 await page.locator('#cfgForm-profile button[type=submit]').click();
 await page.waitForFunction(()=>document.getElementById('cfgError-profile').textContent.includes('جهاز آخر'));
 assert.equal(await page.evaluate(()=>history522.length),count);
 assert.equal(await page.locator('#cfg_name').inputValue(),'مسودة اسم محلية');
 assert.equal(await page.evaluate(()=>db.settings.schoolName),'اسم مختلف من المزامنة');

 await page.evaluate(()=>{
  const sameName=db.students[0].name;
  db.students[0].photo='';db.students[0].photoData='';
  db.students.push({id:'SAME-NAME-522',name:sameName,fullName:sameName,photo:'https://fixture.invalid/other.png'});
  document.body.innerHTML='<main id="content"></main>';
  document.body.appendChild(document.createElement('i'));
 });
 // The current profile code uses its selected record, even when two names match.
 await page.evaluate(()=>SchoolStudentManagement292.profile ? SchoolStudentManagement292.profile(db.students[0].id) : openStudentProfile(db.students[0].id));
 assert.equal(await page.locator('.sm292-profile-photo img').count(),0);
 assert.deepEqual(errors,[]);
});
