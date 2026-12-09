'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {raw,root,currentBundle}=require('./fixture.cjs'),{fixture}=require('../TransportRepair512/ui-fixture.cjs');
const output=path.resolve(process.argv[2]||'tmp/transport709');fs.mkdirSync(output,{recursive:true});
const index=fs.readFileSync(raw+'/index.html','utf8');
const registry=fs.readFileSync(root+'/ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs','utf8').match(/_sources = new\[\] \{([\s\S]*?)\}\s*\.Select/)[1];
const wanted=new Set([...registry.matchAll(/"([^"]+)"/g)].map(m=>m[1]+'.js').filter(name=>fs.existsSync(raw+'/'+name)));
for(const file of ['record-ids302.js','workspace-core.js','erp.js','invoice-redesign.js','student-invoice-live-redesign.js','invoice-paid-transport-v40.js','invoice-total-live-v41.js','invoice-display-v40.js','student-invoice-entry-v42.js','student-invoice-total-v43.js','student-invoice-unified-v47.js','financial-management292.js','transport-management292.js'])wanted.add(file);
const scripts=[...index.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(m=>m[1].split('?')[0]).filter(name=>wanted.has(name));
async function initialize(page){
 const db=fixture();db.invoices=[];db.transportAssignments=[];
 db.routes.push({...db.routes[0],id:'R1-ALT709',name:'مسار ثانٍ للحافلة الأولى',code:'ALT709'},{...db.routes[0],id:'OLD709',code:'OLD709',yearId:'OLD-YEAR'});
 db.v6StudentClassSnapshot=Object.fromEntries(db.students.map(s=>[s.id,'STALE709']));
 await page.setContent('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="content"></main></body></html>');
 await page.evaluate(db=>{
  window.db=db;window.currentUser=db.users[0];window.__workspaceEpoch='TRANSPORT709';window.__saved709=[];window.__fail709=false;
  window.toast=m=>window.__toast709=m;window.closeDrawer=()=>{};window.go=()=>{};window.setContent=(title,html)=>document.getElementById('content').innerHTML=html;
  window.SchoolDesign={currentRoute:()=>'',noteRoute(){}};window.SchoolOfficeSync={saved(){}};
  window.saveDb=reason=>{window.schoolV6CaptureClassChanges?.();window.SchoolLocalValidation512?.beforeWrite(db);if(window.__fail709)return false;__saved709.push({reason,data:structuredClone(db)});return true;};
  const RealDate=Date;window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-10-29T01:00:00.000Z']));}static now(){return RealDate.parse('2026-10-29T01:00:00.000Z');}};
 },db);
 for(const file of scripts)await page.addScriptTag({path:raw+'/'+file});
 const styles=[...index.matchAll(/<link[^>]*href="([^"]+\.css)(?:\?[^\"]*)?"/g)].map(m=>m[1]).filter(name=>fs.existsSync(raw+'/'+name));
 await page.addStyleTag({content:styles.map(name=>fs.readFileSync(raw+'/'+name,'utf8')).join('\n')});
 const watcher=index.split('\n').find(line=>line.startsWith('function schoolV6CaptureClassChanges()'));
 await page.addScriptTag({content:'function schoolV6Students(){return db.students;}function schoolV6StudentClassId(s){return s.classId;}\n'+watcher});
 await page.addScriptTag({content:currentBundle()});
 for(const file of ['local-validation512-core.js','local-validation512.js'])await page.addScriptTag({path:raw+'/'+file});
 return db;
}
(async()=>{
 const executablePath=process.env.CHROME_BIN||process.env.CHROMIUM_PATH||process.env.CHROMIUM_EXECUTABLE;
 const browser=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:['--no-sandbox']});
 try{
  for(const [width,height,label]of [[1366,900,'desktop'],[390,844,'mobile']]){
   const page=await browser.newPage({viewport:{width,height}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await initialize(page);
   await page.evaluate(()=>SchoolTransportManagement292.render());await page.locator('[data-tm292="vehicle-new"]').click();
   await page.locator('#tm292VehicleName').fill('حافلة المدرسة 709');await page.locator('#tm292Capacity').fill('24');
   assert.equal(await page.locator('#tm292Plate').getAttribute('required'),null);assert.equal(await page.locator('#tm292Internal').getAttribute('required'),null);
   await page.locator('.tm313-driver>summary').click();await page.locator('#tm313DriverName').fill('سائق المدرسة التجريبي');await page.locator('#tm313DriverPhone').fill('700000709');
   await page.evaluate(()=>window.__fail709=true);await page.locator('[data-driver313-save]').click();await page.waitForFunction(()=>document.getElementById('tm292Error')?.textContent.includes('لم يثبت حفظ'));
   assert.equal(await page.locator('#tm313DriverName').inputValue(),'سائق المدرسة التجريبي');assert.equal(await page.locator('#tm292VehicleName').inputValue(),'حافلة المدرسة 709');assert.equal(await page.evaluate(()=>__saved709.length),0);
   await page.evaluate(()=>window.__fail709=false);await page.locator('[data-driver313-save]').click();await page.waitForFunction(()=>__saved709.length===1);
   assert.ok(await page.locator('#tm292Driver').inputValue());assert.equal(await page.locator('#tm292VehicleName').inputValue(),'حافلة المدرسة 709');assert.equal(await page.locator('#tm292Error').textContent(),'');
   await page.locator('#tm692Mode').selectOption('monthly');await page.locator('#tm692Rate').fill('2000');await page.screenshot({path:path.join(output,'vehicle-'+label+'.png'),fullPage:true});
   await page.locator('#tm292Vehicle button[type=submit]').click();await page.locator('.tm292-modal').waitFor({state:'detached'});
   const saved=await page.evaluate(()=>({buses:db.buses,saved:__saved709.length,history:db.academicHistory||[],mirror:db.v6StudentClassSnapshot}));assert.equal(saved.buses.length,3);assert.equal(saved.buses.at(-1).contractMode692,'monthly');assert.equal(saved.buses.at(-1).plate,'');assert.equal(saved.saved,2);assert.equal(saved.history.length,0);assert.deepEqual(saved.mirror,{S1:'C1',S2:'C1'});
   await page.evaluate(()=>SchoolErp.invoiceForm());await page.waitForFunction(()=>document.getElementById('erpForm')?.dataset.fm292Document==='invoice');
   assert.equal(await page.locator('.erp-transport-box').count(),1);assert.equal(await page.locator('.erp-transport-box details').count(),0);assert.equal(await page.locator('.erp-transport-box').evaluate(n=>n.parentElement.tagName==='DETAILS'),false);
   await page.locator('.erp-transport-box>summary').click();await page.locator('#erpTransportBus').waitFor({state:'visible'});
   await page.locator('#erpTransportBus').selectOption('B1');assert.deepEqual(await page.locator('#erpTransportRoute option').evaluateAll(nodes=>nodes.map(n=>n.value)),['','R1','R1-ALT709']);
   await page.locator('#erpTransportRoute').selectOption('R1');assert.equal(await page.locator('#erpTransportFee').inputValue(),'12000');
   await page.locator('#erpTransportBus').selectOption('B2');assert.deepEqual(await page.locator('#erpTransportRoute option').evaluateAll(nodes=>nodes.map(n=>n.value)),['','R2']);assert.equal(await page.locator('#erpTransportRoute').inputValue(),'');assert.equal(await page.locator('#erpTransportFee').inputValue(),'0');
   await page.locator('#erpTransportRoute').selectOption('R2');assert.equal(await page.locator('#erpTransportFee').inputValue(),'10000');
   await page.screenshot({path:path.join(output,'invoice-'+label+'.png'),fullPage:true});assert.deepEqual(errors,[]);
   console.log(JSON.stringify({viewport:label,optionalPlate:true,driverSaveFailurePreserved:true,oneVehicle:true,noAcademicArchive:true,oneTransportHeading:true,linkedRoutesOnly:true,staleRouteCleared:true,noPageErrors:true}));await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
