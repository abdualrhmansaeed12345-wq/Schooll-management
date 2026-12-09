'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const Q=require('../Sync445/year-fixture.cjs'),P=require('../Academic489/promotion-fixture.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 await page.setContent('<html dir="rtl"><body><main id="content"></main></body></html>');
 await page.evaluate(db=>{window.db=db;window.currentUser=db.users.find(u=>u.id==='ADM')||db.users[0];window.route635='textbooksV12';window.navigations=[];window.saved=[];window.messages=[];window.SchoolDesign={currentRoute:()=>window.route635,noteRoute:r=>window.route635=r};window.setContent=(_title,html)=>document.querySelector('#content').innerHTML=html;window.go=r=>{navigations.push(r);route635=r;};window.saveDb=reason=>{saved.push(reason);return true;};window.toast=m=>messages.push(m);},Q.fixture());
 for(const name of ['erp-core','inventory-management292-core','erp','inventory-management292'])await page.addScriptTag({path:path.join(raw,name+'.js')});
 await page.evaluate(()=>SchoolErp.show('textbooksV12'));
 await page.locator('[data-erp="books-tab"][data-id="catalog"]').click();
 await page.locator('[data-erp="store"]').first().click();
 await page.locator('#erpName').fill('مخزن اختبار 635');
 await page.locator('#erpLocation').fill('موقع تجريبي');
 await page.locator('#erpForm button[type="submit"]').click();
 await page.locator('#erpDialog').waitFor({state:'detached'});
 assert.equal(await page.locator('[data-erp="books-tab"].is-active').getAttribute('data-id'),'catalog');
 assert.equal(await page.evaluate(()=>db.schoolWarehouses.filter(x=>x.name==='مخزن اختبار 635').length),1);
 await page.locator('[data-erp="supplier"]').first().click();
 await page.locator('#erpSupplierName').fill('مورد اختبار 635');
 await page.locator('#erpForm button[type="submit"]').click();
 await page.locator('#erpDialog').waitFor({state:'detached'});
 assert.equal(await page.locator('[data-erp="books-tab"].is-active').getAttribute('data-id'),'catalog');
 assert.equal(await page.evaluate(()=>db.suppliers.filter(x=>x.name==='مورد اختبار 635').length),1);
 assert.deepEqual(await page.evaluate(()=>navigations),[]);
 // The inventory hub is a separate route from ERP, including when ERP still
 // remembers its previous route. Both editor saves must remain in the hub.
 await page.evaluate(()=>{SchoolInventoryManagement292.state.tab='warehouses';SchoolInventoryManagement292.render();});
 await page.locator('[data-im292="warehouse-new"]').click();
 await page.locator('#erpName').fill('مخزن مركز المخزون');
 await page.locator('#erpForm button[type="submit"]').click();
 await page.locator('#erpDialog').waitFor({state:'detached'});
 assert.equal(await page.locator('[data-im292-tab].active').getAttribute('data-im292-tab'),'warehouses');
 assert(await page.locator('.im292-table').first().innerText().then(t=>t.includes('مخزن مركز المخزون')));
 await page.locator('[data-im292-tab="suppliers"]').click();
 await page.locator('[data-im292="supplier-new"]').click();
 await page.locator('#erpSupplierName').fill('مورد مركز المخزون');
 await page.locator('#erpForm button[type="submit"]').click();
 await page.locator('#erpDialog').waitFor({state:'detached'});
 assert.equal(await page.locator('[data-im292-tab].active').getAttribute('data-im292-tab'),'suppliers');
 assert(await page.locator('.im292-table').first().innerText().then(t=>t.includes('مورد مركز المخزون')));
 assert.deepEqual(await page.evaluate(()=>navigations),[]);
 // A duplicate save stays on the open form, without adding a second record.
 await page.locator('[data-im292="supplier-new"]').click();
 await page.locator('#erpSupplierName').fill('مورد مركز المخزون');
 await page.locator('#erpForm button[type="submit"]').click();
 assert(await page.locator('#erpError').isVisible());
 assert.equal(await page.evaluate(()=>db.suppliers.filter(x=>x.name==='مورد مركز المخزون').length),1);
 await page.locator('[data-erp="close"]').click();
 await page.screenshot({path:path.join(out,'inventory.png')});
 console.log('PASS real browser ERP and inventory same-screen saves, tab retention and duplicate rejection');
 // Extract the actual production promotion form via its exported UI function.
 const c=P.environment(P.database());let markup='';c.showModal=(_title,html)=>{markup=html;};c.SchoolYearRegistration292.openPromotion489(2);assert(markup.includes('yr635-promotion-footer'));
 const style=fs.readFileSync(path.join(raw,'responsive-overflow.css'),'utf8');
 for(const [width,height] of [[1366,768],[1024,600],[800,450],[390,640]]){
  const p=await browser.newPage({viewport:{width,height}});
  await p.setContent('<html dir="rtl"><head><style>body{margin:0;font:16px Tahoma,Arial}#modalRoot{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:100}.modal{background:white;padding:16px;width:900px;max-height:100vh;overflow:hidden}#v12TopTabs,.sp-bottom-nav{position:fixed;bottom:0;height:95px;background:#bbb;z-index:999999;width:100%}.yr292-actions{display:flex;gap:8px}.yr489-table{max-height:52vh;overflow:auto}.yr489-table table{min-width:640px}.yr489-table td{padding:10px}#yr489PromotionForm{display:grid;gap:12px}</style></head><body><div id="v12TopTabs">bottom tabs</div><div class="sp-bottom-nav">bottom navigation</div><div id="modalRoot"><section class="modal"><h2>معاينة الترفيع</h2><div id="modalContent">'+markup+'</div></section></div></body></html>');
  await p.addStyleTag({content:style});
  await p.evaluate(()=>{document.querySelector('#yr489PromotionRows').innerHTML=Array.from({length:60},(_,i)=>'<tr><td>اختيار</td><td>طالب تجريبي '+i+'</td><td>صف سابق</td><td>ناجح</td><td>شعبة جديدة</td><td>جاهز</td></tr>').join('');const button=document.querySelector('#yr489PromotionForm [type="submit"]');button.disabled=false;button.onclick=e=>{e.preventDefault();window.clicked635=true;};});
  const button=p.locator('#yr489PromotionForm [type="submit"]');
  await button.click();
  assert(await p.evaluate(()=>window.clicked635===true));
  const box=await button.boundingBox();assert(box.y>=0&&box.y+box.height<=height+1);
  assert.equal(await p.locator('.sp-bottom-nav').evaluate(e=>getComputedStyle(e).visibility),'hidden');
  await p.screenshot({path:path.join(out,'promotion-'+width+'x'+height+'.png')});await p.close();
 }
 console.log('PASS actual promotion form footer accessible on 4 viewport sizes');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
