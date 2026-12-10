'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {ready}=require('../Uniform734/fixtures.cjs');
const app=path.resolve(__dirname,'../..'),raw=path.join(app,'Resources/Raw');
const helpers=JSON.parse(fs.readFileSync(path.join(app,'Tools/LocalValidation512/sources512.json'))).sources;
const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const styles=[...index.matchAll(/<link rel="stylesheet" href="([\w.-]+\.css)">|<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map(m=>m[1]?fs.readFileSync(path.join(raw,m[1]),'utf8'):m[2]).join('\n');
async function checkWidth(page,width){
 const size=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,
  within:[...document.querySelectorAll('.im292-page,.tm292,.uw708,.im292-table,.tm292-table,select[data-im292-section],select[data-tm292-section],select[data-uw708-section]')].filter(e=>e.getClientRects().length).every(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;})}));
 assert.equal(size.viewport,width);assert(size.document<=width+1,JSON.stringify(size));assert(size.within,JSON.stringify(size));
}
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:860},isMobile:width<=393,hasTouch:width<=393});
 try{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<!doctype html><html lang="ar" dir="rtl"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="sd-theme school-themed"><div id="shellView"><main id="content"></main></div></body></html>');
  await page.addStyleTag({content:styles});
  await page.evaluate(db=>{window.db=db;window.currentUser=db.users[0];window.setContent=(_title,html)=>document.getElementById('content').innerHTML=html;window.SchoolDesign={noteRoute(){}};window.closeDrawer=()=>{};window.toast=()=>{};},ready().db);
  for(const {path:file} of helpers)await page.addScriptTag({path:path.join(app,file)});
  for(const file of ['erp','school-uniform-workspace708','inventory-management292','transport-management292'])await page.addScriptTag({path:path.join(raw,file+'.js')});
  await page.evaluate(()=>SchoolInventoryManagement292.open());
  await checkWidth(page,width);
  const inventory=page.locator('[data-im292-section]');
  await inventory.selectOption('items');await checkWidth(page,width);
  if(width<=393)assert(await page.locator('.im292-table').evaluateAll(t=>t.some(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth)));
  await page.evaluate(()=>SchoolInventoryManagement292.openUniform());
  for(const key of ['overview','policy','materials','sales','reports']){
   await page.locator('[data-uw708-section]').selectOption(key);assert(await page.locator('#uw708-'+key).isVisible());await checkWidth(page,width);
  }
  await page.evaluate(()=>{SchoolTransportManagement292.state.tab='dashboard';SchoolTransportManagement292.render();});
  await checkWidth(page,width);assert(await page.locator('.tm292-actions [data-tm292="vehicle-new"]').isVisible());
  await page.locator('.tm292-actions [data-tm292="vehicle-new"]').click();
  assert(await page.locator('#tm292VehicleName').isVisible());
  await page.locator('.tm292-modal [data-tm292="close"]').first().click();
  assert.equal(await page.locator('[data-tm292-section]').inputValue(),'dashboard');
  for(const key of ['vehicles','trips','settings']){
   await page.locator('[data-tm292-section]').selectOption(key);await checkWidth(page,width);
  }
  assert.deepEqual(errors,[]);console.log('PASS inventory, uniform and transport at '+width+'px');
 }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
 try{for(const width of [320,360,393,768,1366])await check(browser,width);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
