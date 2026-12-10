'use strict';
// Real Chromium / production DOM and click handlers. All school data are synthetic.
// The existing print boundary captures the generated document, never a live printer.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {fixture,raw}=require('../Reports709/fixture.cjs');
const out=path.resolve(process.argv[2]||'artifacts/Reports734');fs.mkdirSync(out,{recursive:true});
// The production layout supplies the base report's print/export controls.
// Keep its real DOM behavior and click handlers in this fixture too.
const files=['release257-gender.js','academic-year-scope326.js','erp-core.js','role-permissions292-core.js','academic-structure292-core.js','academic-core.js','financial-year326-core.js','v60-core.js','finance-core.js','accounting-v56-core.js','financial-management292-core.js','payroll-v57-core.js','portal-core.js','grade-policy-core.js','certificate-core.js','academic-history292-core.js','inventory-management292-core.js','school-uniform555-core.js','operation-delta250.js','audit-log527-core.js','transport-management292-core.js','transport-management292.js','reports-center-v56.js','v62-report-design.js','reports-center292.js'];
function data(){
 const {db,user}=fixture(),y=1;
 user.isFullAdmin=true;user.role='admin';user.officePermissions={finance:{view:true,print:true,export:true},reports:{view:true,print:true,export:true}};
 db.settings.schoolName='مدرسة التحقق التجريبي ٧٣٤';db.settings.academicYearId=y;db.settings.baseCurrency='YER';
 Object.assign(db.years.find(row=>String(row.id)==='1'),{start:'2026-09-01',end:'2027-06-30',active:true});
 db.staff=[{id:'DR734',name:'سائق التحقق ٧٣٤',type:'سائق',branchId:'B1',employmentType:'daily',salary:0,active:true}];
 db.staffYears=[{id:'DY734',staffId:'DR734',yearId:y,active:true}];
 db.buses=[{id:'BUS734',name:'حافلة التحقق',driverId:'DR734',branchId:'B1',capacity:30,active:true}];
 db.routes=[{id:'R734',name:'مسار التحقق',busId:'BUS734',driverId:'DR734',branchId:'B1',yearId:y,active:true}];
 db.transportAssignments=[{id:'A734',studentId:'S1',busId:'BUS734',routeId:'R734',driverId:'DR734',branchId:'B1',yearId:y,from:'2026-09-01',to:'2027-06-30',status:'active',invoiceId:'I734'}];
 db.invoices=[{id:'I734',number:'I734',studentId:'S1',classId:'C1',yearId:y,branchId:'B1',date:'2026-09-01',currency:'YER',total:20000,paid:0,status:'posted',items:[{name:'رسوم النقل السنوية',isTransport:true,busId:'BUS734',routeId:'R734',driverId:'DR734',quantity:1,unitPrice:20000,servicePeriod695:{from:'2026-09-01',to:'2027-06-30'}}]}];
 db.financialVouchers=[{id:'HP734',number:'HP734',type:'payment',yearId:y,branchId:'B1',date:'2026-11-20',expenseKind:'recurring534',amount:20000,currency:'YER',status:'posted'},{id:'UP734',number:'UP734',type:'payment',yearId:y,branchId:'B1',date:'2026-11-20',expenseKind:'recurring534',amount:130,currency:'USD',status:'posted'}];
 for(const key of ['salaryDeductions','salaryPayments','salaryTransactions','staffAttendance','payments','expenses','bookPurchases','purchaseInvoices','studentInvoiceReturns'])db[key]=[];
 db.recurringObligations534=[{id:'H734',kind:'transportHire',currency:'YER',branchId:'B1',active:true},{id:'U734',kind:'transportHire',currency:'USD',branchId:'B1',active:true}];
 db.v12.journalEntries=[{id:'J734',number:'J734',yearId:y,branchId:'B1',date:'2026-11-01',description:'شراء مخزون تجريبي',status:'posted'},{id:'JH734',yearId:y,branchId:'B1',date:'2026-11-01',status:'posted'},{id:'JU734',yearId:y,branchId:'B1',date:'2026-11-01',status:'posted'}];
 db.v12.journalLines=[{id:'JL1',journalId:'J734',accountId:'STOCK734',debit:7000,credit:0,costCenterId:'CC734'},{id:'JL2',journalId:'J734',accountId:'CASH734',debit:0,credit:7000}];
 db.v12.accounts=[{id:'STOCK734',name:'مخزون الزي'},{id:'CASH734',name:'الصندوق'}];db.financialCostCenters292=[{id:'CC734',name:'تكلفة الشراء'}];
 db.recurringDues534=[{id:'HD734',obligationId:'H734',hireDriver695:'DR734',hireBus695:'BUS734',hireYear695:y,period:'2026-11',dueDate:'2026-11-01',amountCents:5000000,currency:'YER',journalId:'JH734',status:'recognized'},{id:'UD734',obligationId:'U734',hireDriver695:'DR734',hireBus695:'BUS734',hireYear695:y,period:'2026-11',dueDate:'2026-11-01',amountCents:10000,currency:'USD',journalId:'JU734',status:'recognized'}];
 db.recurringPayments534=[{id:'HP',obligationId:'H734',date:'2026-11-20',amountCents:2000000,currency:'YER',voucherId:'HP734',status:'posted'},{id:'UP',obligationId:'U734',date:'2026-11-20',amountCents:13000,currency:'USD',voucherId:'UP734',status:'posted'}];
 db.schoolWarehouses=[{id:'W734',name:'مخزن المدرسة',branchId:'B1',active:true}];
 db.schoolBooks=[{id:'PHYS734',name:'كتاب الفيزياء',active:true}];
 db.schoolSupplies=[{id:'KIT734',name:'طقم المدرسة',type:'uniform',size:'M',salePrice:3000,active:true},{id:'PART734',name:'وصف القميص',type:'uniform',parentItemId:'KIT734',active:true},{id:'SERVICE734',name:'خدمة تفصيل زي',type:'uniform',uniformComponents584:[],active:true},{id:'OTHER734',name:'جهاز الزيارات',type:'supply',active:true}];
 db.inventoryMovements292=[{id:'SM734',itemType:'supply',itemId:'KIT734',warehouseId:'W734',signedQuantity:12,status:'posted',active:true},{id:'BM734',itemType:'book',itemId:'PHYS734',warehouseId:'W734',signedQuantity:19,status:'posted',active:true}];db.inventoryReservations292=[];
 return {db,user};
}
async function host(browser,width){
 const page=await browser.newPage({viewport:{width,height:920}}),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('https://reports734.invalid/**',route=>{
  const pathname=new URL(route.request().url()).pathname;
  if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="sd-theme school-themed"><div id="shellView"><main id="content" class="content"></main></div></body></html>'});
  const asset=path.resolve(raw,decodeURIComponent(pathname).replace(/^\//,''));
  return asset.startsWith(raw+path.sep)&&fs.existsSync(asset)&&fs.statSync(asset).isFile()?route.fulfill({path:asset}):route.fulfill({status:404,body:''});
 });
 await page.goto('https://reports734.invalid/');
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),styles=await page.evaluate(html=>[...new DOMParser().parseFromString(html,'text/html').querySelectorAll('style,link[rel="stylesheet"]')].map(el=>el.tagName==='STYLE'?{text:el.textContent}:{href:el.getAttribute('href')}),index);
 for(const item of styles){if(item.text)await page.addStyleTag({content:item.text});else if(item.href&&!/^https?:/.test(item.href)){const css=path.join(raw,item.href.split('?')[0]);if(fs.existsSync(css))await page.addStyleTag({path:css});}}
 await page.evaluate(({db,user})=>{
  window.db=db;window.currentUser=user;window.__qaActor734=structuredClone(user);window.__qaPrinted=[];window.__qaNotices=[];
  window.toast=message=>__qaNotices.push(String(message));window.setContent=(_title,html)=>document.getElementById('content').innerHTML=html;
  window.SchoolWorkspaceCore={admin:user=>user?.isFullAdmin===true||user?.role==='admin'};
  window.SchoolPrint={html:(html,title)=>{__qaPrinted.push({html,title});return true;}};
  const RealDate=Date;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:['2026-12-08T08:00:00.000Z']));}static now(){return RealDate.parse('2026-12-08T08:00:00.000Z');}};
 },data());
 const reportScripts=['reports-center-v56.js','v62-report-design.js','reports-center292.js'];
 const productionScripts=[...index.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(match=>match[1].split('?')[0]);
 assert.deepEqual(productionScripts.filter(file=>reportScripts.includes(file)),reportScripts,'base report layout dependencies match the production load order');
 const transportScripts=['operation-delta250.js','audit-log527-core.js','transport-management292-core.js','transport-management292.js'];
 assert.deepEqual(productionScripts.filter(file=>transportScripts.includes(file)),transportScripts,'transport financial hashing dependencies match the production load order');
 assert.deepEqual(files.filter(file=>transportScripts.includes(file)),transportScripts,'fixture retains the real transport financial hashing dependencies');
 for(const file of files)await page.addScriptTag({path:path.join(raw,file)});
 await page.evaluate(()=>{Object.assign(SchoolReportsCenter292.centerState,{yearId:1,from:'2026-09-01',to:'2026-11-30'});Object.assign(SchoolReportsCenterV54.state,{yearId:1,from:'2026-09-01',to:'2026-11-30'});});
 return {page,errors};
}
async function choose(page,category,id){
 const department=page.locator('[data-r292-field="category"]');if(await department.inputValue()!==category)await department.selectOption(category);
 const selector=page.locator('[data-r292-field="selectedReportId"],[data-r292-base-selector]');
 if(await selector.locator('option[value="'+id+'"]').count()===0)await page.locator('[data-r292-detailed736]').check();
 assert.equal(await selector.locator('option[value="'+id+'"]').count(),1,'catalog has exactly one matching entry: '+id);await selector.selectOption(id);
}
async function run(page){const custom=page.locator('[data-r292-run]');await(custom.count().then(count=>count?custom:page.locator('[data-v55-show]'))).then(control=>control.click());}
async function capture(page,name,report){await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});report.screens.push(name+'.png');}
(async()=>{
 const executablePath=process.env.CHROME_BIN||process.env.CHROMIUM_PATH||process.env.CHROMIUM_EXECUTABLE;
 const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--no-sandbox']}),report={synthetic:true,checks:[],screens:[]};
 try{
  for(const width of [1366,390]){
   const size=width>500?'desktop':'mobile',{page,errors}=await host(browser,width);
   try{
    await page.evaluate(()=>SchoolReportsCenter292.openCategory('المخزون والكتب'));
    await choose(page,'المخزون والكتب','uniformStock');await run(page);
    const uniform=page.locator('#r292Result');assert.equal(await uniform.locator('tbody tr').count(),1);assert.match(await uniform.innerText(),/طقم المدرسة/);assert.doesNotMatch(await uniform.innerText(),/الفيزياء|الزيارات|وصف القميص|خدمة تفصيل/);assert.equal(await uniform.locator('tbody tr td').nth(4).innerText(),'12');
    await capture(page,'uniform-report-'+size,report);
    await choose(page,'المالية','journalEntries');await run(page);
    const posted=page.locator('#r292Result tbody tr').filter({hasText:'شراء مخزون تجريبي'});assert.equal(await posted.count(),1);assert.equal(await posted.locator('td').nth(4).innerText(),'7,000');assert.equal(await posted.locator('td').nth(5).innerText(),'7,000');
    const downloadPromise=page.waitForEvent('download');await page.locator('[data-r292-csv]').click();const download=await downloadPromise;const csvFile=path.join(out,'journal-'+size+'.csv');await download.saveAs(csvFile);assert.match(fs.readFileSync(csvFile,'utf8'),/شراء مخزون تجريبي/);assert.match(fs.readFileSync(csvFile,'utf8'),/7,000/);
    await choose(page,'المواصلات','transport');await page.locator('[data-v55-field="driverId"]').selectOption('DR734');await run(page);
    const driver=page.locator('[data-driver-balances734]');assert.equal(await driver.count(),1);assert.match(await driver.innerText(),/30,000 YER له/);assert.match(await driver.innerText(),/30 USD عليه/);
    await page.locator('[data-v55-print]').click();const printed=await page.evaluate(()=>__qaPrinted.at(-1));assert.match(printed.html,/30,000 YER له/);assert.match(printed.html,/30 USD عليه/);fs.writeFileSync(path.join(out,'driver-'+size+'.html'),printed.html);
    await capture(page,'driver-account-'+size,report);
    const denied=await page.evaluate(()=>{
     currentUser.isFullAdmin=false;currentUser.role='transportsupervisor';currentUser.roleTemplateId='';currentUser.roleTemplateActive=true;currentUser.roleTemplatePermissions=null;
     currentUser.officePermissions={reports:{view:true,print:true,export:true},finance:{view:false,print:false,export:false}};currentUser.v12Permissions=currentUser.officePermissions;
     const count=__qaPrinted.length,print=SchoolReportsCenterV54.printReport(),exported=SchoolReportsCenterV54.exportExcel(),balance=SchoolReportsCenterV54.driverBalances734();
     SchoolReportsCenterV54.render();return {print,exported,balance,newPrints:__qaPrinted.length-count,section:!!document.querySelector('[data-driver-balances734]')};
    });assert.deepEqual(denied,{print:false,exported:false,balance:null,newPrints:0,section:false});
    await page.evaluate(()=>{currentUser=structuredClone(__qaActor734);Object.assign(SchoolTransportManagement292.state,{tab:'vehicles',yearId:1,month:'2026-12',branchId:'',routeId:'',busId:''});SchoolTransportManagement292.render();});
    await page.locator('[data-tm292-section]').selectOption('finance');const balances=page.locator('[data-transport-invoice-balances734]');assert.match(await balances.innerText(),/20,000 YER/);assert.match(await page.locator('.tm292-body').innerText(),/نصيب الشهر غير المحصل · 2,046\.21 ر\.ي/);assert.doesNotMatch(await page.locator('.tm292-body').innerText(),/المتبقي على الطلاب · 2,046/);
    await capture(page,'transport-invoice-vs-month-'+size,report);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'page overflow at '+size);assert.deepEqual(errors,[]);
    report.checks.push({size,uniformOnly:true,postedJournalValues:true,csvHandler:true,driverOwedAndOwes:true,currenciesSeparate:true,driverPrintValues:true,stalePermissionBlocked:true,fullInvoice20000:true,decemberAccrual2046_21:true,noPageErrors:true});
   }catch(error){await page.screenshot({path:path.join(out,'failure-'+size+'.png'),fullPage:true});fs.writeFileSync(path.join(out,'failure-'+size+'.json'),JSON.stringify({message:error.message,errors,context:await page.evaluate(()=>({body:document.body.innerText,notices:__qaNotices,center:SchoolReportsCenter292.centerState,base:SchoolReportsCenterV54.state}))},null,2));throw error;}finally{await page.close();}
  }
  fs.writeFileSync(path.join(out,'REPORTS734_BROWSER.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(error=>{fs.writeFileSync(path.join(out,'REPORTS734_ERROR.txt'),error.stack||String(error));console.error(error);process.exitCode=1;});
