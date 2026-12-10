'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {scenario}=require('../Update708/accounting-fixture.cjs');
const {host,fixture}=require('../Reports478/host.cjs');
const project=path.resolve(__dirname,'../..'),raw=path.join(project,'Resources/Raw'),out=path.resolve(process.argv[2]||'tmp/uniform710');
fs.mkdirSync(out,{recursive:true});
const scripts=JSON.parse(fs.readFileSync(path.join(project,'Tools/LocalValidation512/sources512.json'))).sources.map(r=>path.join(project,r.path));
async function forms(browser,width){
 const f=scenario('readyPurchase');f.rawPurchase();f.rawReceipt();
 f.db.schoolSupplies.push({id:'SKU710',name:'سترة اختبارية',salePrice:200,type:'uniform',uniformSupplyMode671:'readyPurchase',active:true,warehouseId:'W1'});
 f.db.schoolSupplies.push({id:'METER710',name:'قماش بالمتر',unit:'متر',type:'supply',active:true,warehouseId:'W1'},{id:'BUTTON710',name:'زر',unit:'قطعة',type:'supply',active:true,warehouseId:'W1'});
 const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(8000);
 await page.route('http://uniform710.fixture.invalid/',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}));
 await page.goto('http://uniform710.fixture.invalid/');
 await page.setContent('<html dir="rtl"><head><meta charset="utf-8"></head><body><main id="content"></main></body></html>');
 await page.evaluate(db=>{
  window.db=db;window.currentUser=db.users[0];window.__workspaceEpoch='QA710';window.setContent=(_t,html)=>document.getElementById('content').innerHTML=html;
  window.toast=msg=>window.lastToast=msg;window.SchoolDesign={currentRoute:()=>window.route710,noteRoute:route=>window.route710=route};
  window.closeDrawer=()=>{};window.saveDb=()=>{localStorage.setItem('710-checkpoint',JSON.stringify(db));return true;};
 },f.db);
 for(const file of scripts)await page.addScriptTag({path:file});
 for(const file of ['workspace-core','local-checkpoint403','erp','school-uniform-workspace708','inventory-management292'])await page.addScriptTag({path:path.join(raw,file+'.js')});
 for(const file of ['school-uniform-workspace708.css'])await page.addStyleTag({path:path.join(raw,file)});
 await page.evaluate(()=>SchoolErp.supplyMove());
 await page.selectOption('#erpSupply','METER710');await page.selectOption('#erpQtyMode710','roll');await page.fill('#erpRollCount697','2');await page.fill('#erpMeters697','50');
 // Values left over from a roll entry cannot participate in another item's receipt.
 await page.selectOption('#erpSupply','BUTTON710');assert.equal(await page.locator('#erpRollCount697').isVisible(),false);
 await page.selectOption('#erpKind','1');await page.fill('#erpQty','3');await page.fill('#erpNotes','استلام تجريبي');await page.locator('#erpForm [type=submit]').click();
 await page.waitForFunction(()=>!document.querySelector('#erpDialog')||!!document.querySelector('#erpError:not([hidden])'));
 assert.equal(await page.locator('#erpDialog').count(),0,await page.locator('#erpError').allTextContents()+'');
 assert.equal(await page.evaluate(()=>SchoolInventoryManagement292Core.balance(db,'supply','BUTTON710','W1')),3);
 await page.evaluate(()=>SchoolErp.supplyMove());await page.selectOption('#erpSupply','METER710');await page.selectOption('#erpQtyMode710','roll');
 await page.fill('#erpRollCount697','2');await page.fill('#erpMeters697','50');await page.fill('#erpNotes','استلام قماش تجريبي');await page.locator('#erpForm [type=submit]').click();
 await page.waitForFunction(()=>!document.querySelector('#erpDialog')||!!document.querySelector('#erpError:not([hidden])'));
 assert.equal(await page.evaluate(()=>SchoolInventoryManagement292Core.balance(db,'supply','METER710','W1')),100,await page.locator('#erpError').allTextContents()+'');
 await page.evaluate(()=>{SchoolInventoryManagement292.state.warehouseId='W1';SchoolInventoryManagement292.openUniform();});
 await page.locator('[data-uw708-section]').selectOption('sales');assert.equal(await page.locator('#uw708-sales').getByText('رصيد الزي حسب الصف').isVisible(),true);
 await page.locator('#uw708-sales [data-im292=uniform-delivery710]').click();
 const form=page.locator('#imUniformDelivery710'),student=form.locator('[name=student]'),mode=form.locator('[name=mode]');
 assert.deepEqual(await student.locator('option').evaluateAll(all=>all.map(o=>o.value).filter(Boolean)),['S1']);
 await mode.selectOption('free');await form.locator('[name=classId]').selectOption('C1');await student.selectOption('S2');
 await form.locator('[name=line]').selectOption('0');await form.locator('[name=reason]').fill('منحة ملابس مدرسية');await form.locator('[type=submit]').click();
 await page.waitForFunction(()=>db.studentItemDeliveries292.some(r=>r.freeExpense710)||document.querySelector('.im292-error')?.textContent);
 assert.equal(await page.evaluate(()=>db.studentItemDeliveries292.filter(r=>r.freeExpense710&&r.studentId==='S2').length),1);
 // Use the student invoice form to issue a non-grade stock item as a regular invoice.
 await page.evaluate(()=>{window.SchoolPortalCore={...window.SchoolPortalCore,today:()=> '2026-11-05'};SchoolErp.invoiceForm();});
 await page.selectOption('#erpClass','C1');await page.selectOption('#erpStudent','S2');await page.selectOption('#erpWarehouse','W1');
 const sku=page.locator('[data-invoice-item][value="uniform|SKU710"]');
 await sku.check();await page.locator('[data-uniform-qty710="SKU710"]').fill('2');
 await page.locator('#erpForm button[type=submit]').first().click();
 await page.waitForFunction(()=>db.invoices.some(i=>i.items?.some(l=>l.catalogUniform710))||document.querySelector('#erpError:not([hidden])'));
 const posted=await page.evaluate(()=>{const inv=db.invoices.find(i=>i.items?.some(l=>l.catalogUniform710));return inv&&{line:inv.items.find(l=>l.catalogUniform710),journals:db.v12.journalEntries.filter(j=>j.sourceType==='invoice'&&j.sourceId===inv.id).length};});
 assert.equal(posted?.line?.quantity,2,await page.locator('#erpError').allTextContents()+'');assert.equal(posted.journals,1);
 await page.screenshot({path:path.join(out,'uniform-'+width+'.png')});await page.close();
}
async function print(browser){
 const h=host({db:fixture(4,5)}),page=await browser.newPage({viewport:{width:790,height:1123}});
 h.select({Student:'S0'});h.api.print();await page.setContent(h.printed.at(-1).html);await page.emulateMedia({media:'print'});
 const boxes=await page.evaluate(()=>Object.fromEntries(['.result-card476','.school-report-content476','.school-report-signs476','.school-report-foot476'].map(k=>{const r=document.querySelector(k).getBoundingClientRect();return [k,{y:r.y,height:r.height,bottom:r.bottom}];})));
 assert.ok(boxes['.result-card476'].height<435,JSON.stringify(boxes));assert.ok(boxes['.school-report-foot476'].y-boxes['.school-report-signs476'].bottom<24);
 await page.pdf({path:path.join(out,'single-result710.pdf'),preferCSSPageSize:true,printBackground:true});
 h.select({Student:'all',Layout:'4'});h.api.print();await page.setContent(h.printed.at(-1).html);assert.ok(await page.locator('.print-page').count()===1);
 await page.close();return boxes;
}
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
 try{for(const w of [1366,390])await forms(browser,w);console.log(JSON.stringify(await print(browser)));}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
