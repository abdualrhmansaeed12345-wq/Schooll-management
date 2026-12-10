'use strict';
// Browser acceptance uses synthetic data only. Writes use the normal form save
// and delivery path; neither a live school nor its server is contacted.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {ready}=require('./fixtures.cjs');
const project=path.resolve(__dirname,'../..'),raw=path.join(project,'Resources/Raw'),out=path.resolve(process.argv[2]||'tmp/uniform734');
fs.mkdirSync(out,{recursive:true});
const scripts=JSON.parse(fs.readFileSync(path.join(project,'Tools/LocalValidation512/sources512.json'))).sources.map(r=>path.join(project,r.path));
async function exercise(browser,width){
 const f=ready(),page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://uniform734.fixture.invalid/',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}));await page.goto('http://uniform734.fixture.invalid/');
 await page.setContent('<!doctype html><html dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="content"></main></body></html>');
 await page.evaluate(db=>{window.db=db;window.currentUser=db.users[0];window.__workspaceEpoch='QA734';window.setContent=(_t,html)=>document.getElementById('content').innerHTML=html;window.toast=message=>window.lastToast=message;window.closeDrawer=()=>{};window.SchoolDesign={currentRoute:()=>window.route734,noteRoute:r=>window.route734=r};window.saveDb=()=>{localStorage.setItem('734-checkpoint',JSON.stringify(db));return true;};},f.db);
 for(const file of scripts)await page.addScriptTag({path:file});
 for(const file of ['workspace-core','local-checkpoint403','erp','school-uniform-workspace708','inventory-management292'])await page.addScriptTag({path:path.join(raw,file+'.js')});
 for(const file of ['school-uniform-workspace708.css','inventory-management292.css'])await page.addStyleTag({path:path.join(raw,file)});
 await page.evaluate(()=>{SchoolInventoryManagement292.state.warehouseId='W1';SchoolInventoryManagement292.openUniform();});
 await page.locator('[data-uw708-section]').selectOption('policy');await page.locator('#uw708-policy [data-im292=uniform-policy555]').click();
 const policyForm=page.locator('#im555UniformPolicy');assert.ok((await policyForm.innerText()).includes('وصف فقط'));
 await page.selectOption('#im555Grade','LEVEL1');await page.fill('#im555Components','قميص أزرق\nبنطال');await policyForm.locator('[type=submit]').click();
 await page.waitForFunction(()=>!document.querySelector('#im555UniformPolicy')||document.querySelector('.im292-error')?.textContent);
 assert.equal(await page.locator('#im555UniformPolicy').count(),0,await page.locator('.im292-error').allTextContents()+'');
 assert.equal(await page.evaluate(policyId=>db.schoolSupplies.filter(r=>r.parentItemId===policyId).length,f.itemId),0);
 // Create an explicitly linked, complete ready kit through the stock editor.
 await page.evaluate(()=>SchoolInventoryManagement292.editItem());
 await page.selectOption('#im292ItemType','uniform');await page.selectOption('#im671SupplyMode','readyPurchase');
 assert.equal(await page.locator('#im734PolicyLabel').isVisible(),true);
 assert.ok((await page.locator('#im734PolicyLabel').innerText()).includes('لا تربط قماشًا أو قميصًا'));
 await page.selectOption('#im734Policy',f.itemId);await page.fill('#im292ItemName','طقم كامل — مقاس M');await page.fill('#im292ItemSku','KIT-UI734');await page.fill('#im292ItemSize','M');await page.fill('#im292ItemPrice','1500');
 await page.locator('#im292ItemForm [type=submit]').click();await page.waitForFunction(()=>db.schoolSupplies.some(r=>r.sku==='KIT-UI734')||document.querySelector('.im292-error')?.textContent);
 assert.equal(await page.locator('#im292ItemForm').count(),0,await page.locator('.im292-error').allTextContents()+'');
 // Use the audited purchase and receipt engines to establish this exact SKU.
 const sku=await page.evaluate(()=>{
  const sku=db.schoolSupplies.find(r=>r.sku==='KIT-UI734');
  SchoolErpCore.purchase(db,currentUser,{id:'PUR-UI734',date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines:[{itemType:'other',name:sku.name,quantity:2,unit:'قطعة',unitCost:150}],paymentPlan:{cash:0,bank:0,credit:300}});
  SchoolInventoryManagement292Core.receipt697(db,currentUser,{sourceType:'readyUniformPurchase708',sourceId:'PUR-UI734',itemId:sku.id,warehouseId:'W1',receipt697:{lineIndex:0,factor:1,accounting708:true}});return sku;
 });
 await page.evaluate(()=>SchoolInventoryManagement292.openUniform());await page.locator('[data-uw708-section]').selectOption('sales');await page.locator('#uw708-sales [data-im292=uniform-delivery710]').click();
 const form=page.locator('#imUniformDelivery710');await form.locator('[name=student]').selectOption('S1');
 const options=await form.locator('[name=line] option').evaluateAll(all=>all.map(x=>({value:x.value,text:x.textContent})));
 const selected=options.find(x=>x.text.includes('طقم كامل — مقاس M'));assert.ok(selected,JSON.stringify(options));assert.ok(selected.text.includes('متاح 2'));await form.locator('[name=line]').selectOption(selected.value);
 await page.screenshot({path:path.join(out,'uniform734-delivery-'+width+'.png'),fullPage:true});
 await form.locator('[type=submit]').click();await page.waitForFunction(()=>db.studentItemDeliveries292.some(r=>r.itemId===window.db.schoolSupplies.find(x=>x.sku==='KIT-UI734').id)||document.querySelector('.im292-error')?.textContent);
 assert.equal(await page.locator('#imUniformDelivery710').count(),0,await page.locator('.im292-error').allTextContents()+'');
 const result=await page.evaluate(id=>{const receipt=db.studentItemDeliveries292.find(r=>r.itemId===id),report=SchoolUniform555.stockFinance708(db,currentUser);return {receipt,available:SchoolInventoryManagement292Core.available(db,'supply',id,'W1'),totals:report.totals};},sku.id);
 assert.equal(result.receipt.uniformPolicyId734,f.itemId);assert.equal(result.receipt.uniformAccounting708.totalCost,150);assert.equal(result.available,1);assert.equal(result.totals.margin,1350);
 await page.evaluate(()=>SchoolInventoryManagement292.openUniform());await page.locator('[data-uw708-section]').selectOption('reports');await page.screenshot({path:path.join(out,'uniform734-finance-'+width+'.png'),fullPage:true});
 assert.deepEqual(errors,[]);await page.close();return {width,descriptionsOnly:true,explicitCompleteKitMapping:true,feeDeliveryUsesSelectedSku:true,unitCost:150,deliveredRevenue:1500,margin:1350,noPageErrors:true};
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});try{const cases=[];for(const width of [1366,390])cases.push(await exercise(browser,width));fs.writeFileSync(path.join(out,'uniform734-browser.json'),JSON.stringify({syntheticOnly:true,cases},null,2));console.log(JSON.stringify({syntheticOnly:true,cases}));}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
