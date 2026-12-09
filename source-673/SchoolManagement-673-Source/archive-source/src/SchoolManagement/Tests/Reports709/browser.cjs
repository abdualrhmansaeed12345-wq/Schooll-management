'use strict';
// Real DOM/event integration of the effective report, student and registration
// screens. All school/people data are synthetic. Native printing is captured at
// its output boundary and the actual generated document is rendered to PDF.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{fixture,raw}=require('./fixture.cjs');
const out=path.resolve(process.argv[2]||'artifacts/Reports709/browser');fs.mkdirSync(out,{recursive:true});
const files=['release257-gender.js','academic-year-scope326.js','erp-core.js','role-permissions292-core.js','academic-structure292-core.js','academic-core.js','financial-year326-core.js','v60-core.js','finance-core.js','accounting-v56-core.js','financial-management292-core.js','payroll-v57-core.js','portal-core.js','grade-policy-core.js','certificate-core.js','academic-history292-core.js','student-management292-core.js','online-registration-core.js','reports-center-v56.js','reports-center292.js','academic-structure292.js','student-management292.js','year-registration292.js'];
async function host(browser,width){
 const page=await browser.newPage({viewport:{width,height:920}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://reports709.invalid/**',route=>{
  const pathname=new URL(route.request().url()).pathname;
  if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="sd-theme school-themed"><div id="shellView"><main id="content" class="content"></main></div></body></html>'});
  const asset=path.resolve(raw,decodeURIComponent(pathname).replace(/^\//,''));
  return asset.startsWith(raw+path.sep)&&fs.existsSync(asset)&&fs.statSync(asset).isFile()?route.fulfill({path:asset}):route.fulfill({status:404,body:''});
 });
 await page.goto('https://reports709.invalid/');
 // Preserve both inline and linked production CSS in effective document order.
 // No harness CSS changes dimensions or hides overflow.
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),styles=await page.evaluate(html=>[...new DOMParser().parseFromString(html,'text/html').querySelectorAll('style,link[rel="stylesheet"]')].map(el=>el.tagName==='STYLE'?{text:el.textContent}:{href:el.getAttribute('href')}),index);
 for(const item of styles){if(item.text)await page.addStyleTag({content:item.text});else if(item.href&&!/^https?:/.test(item.href)){const css=path.join(raw,item.href.split('?')[0]);if(fs.existsSync(css))await page.addStyleTag({path:css});}}
 await page.evaluate(({db,user})=>{window.db=db;window.currentUser={...user,isFullAdmin:true};window.__qaPrinted=[];window.__qaNotices=[];window.toast=m=>__qaNotices.push(String(m));window.setContent=(_title,html)=>document.getElementById('content').innerHTML=html;window.SchoolWorkspaceCore={admin:u=>u?.isFullAdmin===true||u?.role==='admin'};window.SchoolPrint={html:(html,title)=>{__qaPrinted.push({html,title});return true;}};},fixture());
 for(const file of files)await page.addScriptTag({path:path.join(raw,file)});
 return {page,errors};
}
async function capture(page,name){await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});}
async function visible(page,selector){assert.equal(await page.locator(selector).isVisible(),true,selector);}
async function chooseReport(page,category,type){
 const department=page.locator('[data-r292-field="category"]');
 if(await department.inputValue()!==category)await department.selectOption(category);
 const selector=page.locator('[data-r292-field="selectedReportId"],[data-r292-base-selector]');
 assert.equal(await selector.locator('option[value="'+type+'"]').count(),1,'report must belong to selected department: '+type);
 await selector.selectOption(type);
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN||process.env.CHROMIUM_PATH?{executablePath:process.env.CHROME_BIN||process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']}),report={synthetic:true,checks:[],screens:[],pdf:{}};
 try{
  for(const width of [1440,390]){
   const {page,errors}=await host(browser,width),size=width>500?'desktop':'mobile';
   try{
   await page.evaluate(()=>SchoolReportsCenter292.openCategory('الطلاب'));
   await chooseReport(page,'الطلاب','student');
   await visible(page,'[data-v55-field="studentQuery"]');assert.equal(await page.evaluate(()=>SchoolReportsCenterV54.state.applied),false);
   const classes=await page.locator('[data-v55-field="classId"] option').evaluateAll(nodes=>nodes.filter(x=>x.value).map(x=>x.value));assert.deepEqual(classes,['C1','C2','C10']);
   await page.locator('[data-v55-field="classId"]').selectOption('C1');await visible(page,'[data-v55-field="studentQuery"]');
   await page.locator('[data-v55-field="studentQuery"]').fill('أحمد');await page.waitForFunction(()=>document.querySelector('[data-v55-field="studentId"]')?.innerHTML.includes('أحمد'));assert.equal(await page.evaluate(()=>SchoolReportsCenterV54.state.applied),false);
   await capture(page,'student-filter-'+size);report.screens.push('student-filter-'+size+'.png');
   await page.evaluate(()=>{Object.assign(SchoolReportsCenter292.centerState,{classId:'C1',studentId:'',studentQuery:'',yearId:1,pageSize:1});SchoolReportsCenter292.open('studentsAll');});
   assert.equal(await page.locator('#r292Result tbody tr td').first().innerText(),'١');await page.locator('[data-r292-page="next"]').click();assert.equal(await page.locator('#r292Result tbody tr td').first().innerText(),'٢');
   await chooseReport(page,'الطلاب','student');
   for(const [category,type,field] of [['المالية','supplier','supplierId'],['الموظفون','employee','staffId'],['المالية','cashbox','accountId']]){await chooseReport(page,category,type);await visible(page,'[data-v55-field="'+field+'"]');assert.equal(await page.evaluate(()=>SchoolReportsCenterV54.state.applied),false);}
   await chooseReport(page,'المالية','bankMovements');await visible(page,'[data-r292-field="accountId"]');assert.deepEqual(await page.locator('[data-r292-field="accountId"] option').evaluateAll(x=>x.filter(i=>i.value).map(i=>i.value)),['BANK1','BANK2']);
   await chooseReport(page,'الطلاب','academicRecord709');
   await visible(page,'[data-r292-field="classId"]');assert.equal(await page.locator('[data-r292-field="classId"]').isDisabled(),true);assert.equal(await page.locator('[data-r292-run]').isDisabled(),true);
   await page.locator('[data-r292-field="recordYear709"]').selectOption('1');await page.locator('[data-r292-field="classId"]').selectOption('C1');await page.locator('[data-r292-field="recordMode709"]').selectOption('monthly');await page.locator('[data-r292-field="recordTerm709"]').selectOption('term1');await page.locator('[data-r292-field="recordMonth709"]').selectOption('2026-09');
   assert.equal(await page.locator('[data-r292-run]').isDisabled(),false);await page.locator('[data-r292-run]').click();assert.equal(await page.locator('#r292Result tbody tr').count(),2);
   await capture(page,'academic-cascade-'+size);report.screens.push('academic-cascade-'+size+'.png');
   await page.locator('[data-r292-academic-print709="S1"]').click();assert.equal(await page.evaluate(()=>__qaPrinted.length),1);
   const html=await page.evaluate(()=>__qaPrinted[0].html);assert.match(html,/2026-09/);assert.match(html,/مدرسة التحقق التجريبي/);
   if(size==='desktop'){
    fs.writeFileSync(path.join(out,'academic-monthly.html'),html);const print=await browser.newPage();await print.setContent(html,{waitUntil:'load'});await print.pdf({path:path.join(out,'academic-monthly.pdf'),preferCSSPageSize:true,printBackground:true});const info=execFileSync('pdfinfo',[path.join(out,'academic-monthly.pdf')],{encoding:'utf8'});assert.match(info,/Pages:\s+1\b/);report.pdf.monthlyPages=1;await print.close();
   }
   await page.locator('[data-r292-field="recordYear709"]').selectOption('Y0');await page.locator('[data-r292-field="classId"]').selectOption('OLD');await page.locator('[data-r292-field="recordMode709"]').selectOption('year');await page.locator('[data-r292-run]').click();assert.equal(await page.locator('#r292Result tbody tr').count(),1);assert.match(await page.locator('#r292Result').innerText(),/ليلى خريجة/);
   const openedProfile=await page.evaluate(()=>{const start=__qaNotices.length;SchoolStudentManagement292.profile('S1');return {opened:!!document.querySelector('.sm292-profile'),notices:__qaNotices.slice(start)};});assert.equal(openedProfile.opened,true,'student overview did not open: '+JSON.stringify(openedProfile.notices));assert.deepEqual(openedProfile.notices,[]);await page.locator('[data-sm292-tab="grades"]').click();assert.equal(await page.locator('.ah709-month').count(),4);assert.match(await page.locator('.ah709-summary').first().innerText(),/٥١٦/);await capture(page,'monthly-grades-'+size);report.screens.push('monthly-grades-'+size+'.png');
   await page.evaluate(()=>{Object.assign(SchoolStudentManagement292.state,{classId:'C1',gender:'ذكر',branchId:'B1',gradeId:'stale',enrollment:'enrolled'});SchoolStudentManagement292.switchArchive709();});assert.match(await page.locator('#sm292Results').innerText(),/ليلى خريجة/);assert.equal(await page.evaluate(()=>SchoolStudentManagement292.state.classId),'');assert.equal(await page.locator('[data-sm292-field="status"]').inputValue(),'');assert.equal(await page.locator('[data-sm292-field="status"] option:checked').innerText(),'كل الحالات');await capture(page,'graduates-'+size);report.screens.push('graduates-'+size+'.png');
   await page.locator('[data-sm292-field="status"]').selectOption('graduated');await page.locator('[data-sm292="clear-filters"]').click();assert.equal(await page.evaluate(()=>SchoolStudentManagement292.state.status),'');assert.equal(await page.locator('[data-sm292-field="status"]').inputValue(),'');assert.equal(await page.locator('[data-sm292-field="status"] option:checked').innerText(),'كل الحالات');
   await page.evaluate(()=>SchoolYearRegistration292.show());await page.locator('#yr292ClassFilter').selectOption('C1');await page.waitForFunction(()=>document.querySelector('#yr292RegisteredCount')?.textContent==='٢');assert.match(await page.locator('#yr709CountScope').innerText(),/الصف الأول/);await page.locator('#yr292ClassFilter').selectOption('C10');await page.waitForFunction(()=>document.querySelector('#yr292RegisteredCount')?.textContent==='٠');
   await capture(page,'registration-counts-'+size);report.screens.push('registration-counts-'+size+'.png');
   // A pre-existing, selected legacy field is sorted by the shared observer
   // without changing its value, placeholder or unknown sentinel option.
   await page.evaluate(()=>{document.getElementById('content').insertAdjacentHTML('beforeend','<select id="legacyClass709"><option value="">اختر الصف</option><option value="C10">العاشر</option><option value="SENTINEL">خيار ثابت</option><option value="C2" selected>الثاني</option><option value="C1">الأول</option></select>');});await page.waitForFunction(()=>document.querySelector('#legacyClass709')?.options[1]?.value==='C1');assert.equal(await page.locator('#legacyClass709').inputValue(),'C2');assert.deepEqual(await page.locator('#legacyClass709 option').evaluateAll(nodes=>nodes.map(x=>x.value)),['','C1','SENTINEL','C2','C10']);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false,'page overflows '+size);assert.deepEqual(errors,[]);report.checks.push({size,immediateFilters:true,historicalScope:true,monthlySummary:true,archiveReset:true,classCounts:true,optionIdentity:true});
   }catch(error){await capture(page,'reports-'+size+'-failure');const context=await page.evaluate(()=>({body:document.body.innerText.slice(-9000),notices:window.__qaNotices,centerState:window.SchoolReportsCenter292?.centerState,selects:[...document.querySelectorAll('select')].map(s=>({id:s.id,field:s.dataset.r292Field||s.dataset.v55Field,value:s.value,options:[...s.options].map(o=>({value:o.value,text:o.textContent}))}))}));fs.writeFileSync(path.join(out,'reports-'+size+'-failure.json'),JSON.stringify({message:error.message,errors,context},null,2));throw error;}finally{await page.close();}
  }
  fs.writeFileSync(path.join(out,'REPORTS709_BROWSER.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(error=>{fs.writeFileSync(path.join(out,'REPORTS709_ERROR.txt'),error.stack||String(error));console.error(error);process.exitCode=1;});
