'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {fixture}=require('../Inventory495/harness.cjs');
const project=path.resolve(__dirname,'../..'),raw=path.join(project,'Resources/Raw');
const output=path.resolve(process.argv[2]||process.env.SCHOOL_QA_OUTPUT||'tmp/workspace708');fs.mkdirSync(output,{recursive:true});
const coreSources=JSON.parse(fs.readFileSync(path.join(project,'Tools/LocalValidation512/sources512.json'))).sources.map(row=>path.join(project,row.path));
function seed(){
 const db=fixture().db;
 db.settings.schoolName='مدرسة الاختبار';db.years.find(y=>y.id==='Y1').name='2026 / 2027';
 db.schoolWarehouses.find(row=>row.id==='W1').branchId='B1';
 db.schoolSupplies.push({id:'UNIFORM-UI708',name:'زي الصف السادس',type:'uniform',uniformSupplyMode671:'manufactured',warehouseId:'W1',branchId:'B1',active:true,salePrice:2500,size:'12',color:'كحلي'});
 db.v12.branches250=[{id:'B1',name:'الفرع الرئيسي',active:true}];
 db.financialAccounts=[{id:'CASH1',name:'الصندوق الرئيسي',type:'cash',branchId:'B1',currency:'YER',active:true}];
 const accountant={id:'ACCOUNTANT-UI708',username:'accountant708',name:'محاسب المدرسة',role:'accountant',branchId:'B1',active:true,financialAccountId:'CASH1',allowedFinancialAccountIds:['CASH1'],officePermissions:{finance:{view:true,add:true},books:{view:true,add:true},students:{view:true},reports:{view:true},inventory:{view:true,viewCost:true}}};
 db.users.push(accountant);
 db.invoices=[{id:'UI-INVOICE708',yearId:'Y1',classId:'C1',branchId:'B1',total:75000,paid:50000,currency:'YER',active:true}];
 return {db,accountant,admin:db.users[0]};
}
async function loadStyles(page){
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
 const styles=await page.evaluate(html=>Array.from(new DOMParser().parseFromString(html,'text/html').querySelectorAll('style,link[rel="stylesheet"]')).map(e=>e.tagName==='STYLE'?{content:e.textContent}:{href:e.getAttribute('href')}),index);
 for(const style of styles){
  if(style.content)await page.addStyleTag({content:style.content});
  else if(style.href&&!/^https?:/.test(style.href)){const file=path.join(raw,style.href.split('?')[0]);if(fs.existsSync(file))await page.addStyleTag({path:file});}
 }
}
async function initialize(page,data){
 await page.setContent('<!doctype html><html dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="sd-theme school-themed"><div id="shellView"><div class="topbar"><div class="sd-top-brand"><strong>مدرسة الاختبار</strong><small>نظام إدارة المدارس</small></div></div><main id="content"></main></div></body></html>');
 await loadStyles(page);
 await page.evaluate(data=>{
  window.db=data.db;window.currentUser=data.accountant;window.__workspaceEpoch='UI708';
  window.SchoolNavigation={catalog:()=>[{route:'students',label:'الطلاب'},{route:'financeV8',label:'السندات'},{route:'reportsV1393R',label:'التقارير'}]};
  window.setContent=(title,html)=>document.getElementById('content').innerHTML='<header class="sd-hero"><h1>'+title+'</h1></header>'+html;
  window.toast=message=>window.lastToast=message;window.go=route=>window.lastRoute=route;window.closeDrawer=()=>{};
  window.SchoolDesign={noteRoute:route=>window.lastRoute=route,currentRoute:()=>window.lastRoute};
  window.SchoolFinance={open:kind=>window.lastFinancialAction=kind};
  window.saveDb=()=>true;
 },data);
 for(const file of coreSources)await page.addScriptTag({path:file});
 for(const name of ['workspace-core','erp','office','school-uniform-workspace708','inventory-management292'])await page.addScriptTag({path:path.join(raw,name+'.js')});
}
(async()=>{
 const executablePath=process.env.CHROME_BIN||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:['--no-sandbox']});
 try{
  for(const [width,height,name] of [[1366,900,'desktop'],[390,844,'mobile']]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1}),errors=[];
   page.on('pageerror',error=>errors.push(error.message));const data=seed();await initialize(page,data);
   await page.evaluate(()=>SchoolOffice.dashboard());
   await page.screenshot({path:path.join(output,'accountant-'+name+'.png'),fullPage:true});
   assert.equal(await page.locator('.of-accountant-tabs [role=tab]').count(),5);
   const header=await page.locator('.of-accountant-header').innerText();
   assert.ok(header.includes('الصندوق الرئيسي')&&header.includes('الفرع الرئيسي'),'Assigned branch and cashbox should appear in header: '+header);
   assert.equal(await page.locator('#content>.sd-hero').isVisible(),false);
   await page.locator('[data-of-panel=payments]').click();assert.equal(await page.locator('#of-panel-payments').isVisible(),true);
   assert.equal(await page.locator('#of-panel-summary').isVisible(),false);
   await page.locator('.of-accountant-page>.of-accountant-quick [data-of-quick=receipt]').click();assert.equal(await page.evaluate(()=>lastFinancialAction),'receipt');
   await page.locator('[data-of-panel=summary]').focus();await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('[data-of-panel=students]').getAttribute('aria-selected'),'true');
   await page.locator('[data-of-panel=summary]').click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'accountant should not overflow the viewport');
   if(width<761){assert.ok((await page.locator('[data-of-panel=summary]').boundingBox()).height>=44,'mobile tab remains touchable');}
   else{assert.ok((await page.locator('[data-of-panel=summary]').boundingBox()).height<=38,'desktop tabs are compact');}
   await page.screenshot({path:path.join(output,'accountant-'+name+'.png'),fullPage:true});
   await page.evaluate(admin=>{window.currentUser=admin;SchoolInventoryManagement292.state.branchId='B1';SchoolInventoryManagement292.state.warehouseId='W1';SchoolInventoryManagement292.openUniform();},data.admin);
   await page.screenshot({path:path.join(output,'uniform-'+name+'.png'),fullPage:true});
   assert.equal(await page.locator('.uw708').count(),1);
   assert.equal(await page.locator('[data-uw708-section] option').count(),6);
   await page.locator('[data-uw708-section]').selectOption('sales');assert.equal(await page.locator('#uw708-sales').isVisible(),true);
   assert.ok((await page.locator('#uw708-sales').innerText()).includes('زي الصف السادس'));
   await page.locator('[data-uw708-section]').selectOption('overview');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'uniform should not overflow the viewport');
   await page.screenshot({path:path.join(output,'uniform-'+name+'.png'),fullPage:true});
   assert.deepEqual(errors,[]);console.log(JSON.stringify({viewport:name,accountantTabs:5,uniformTabs:6,quickReceipt:true,rtlKeyboard:true,noPageErrors:true,noOverflow:true}));
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
