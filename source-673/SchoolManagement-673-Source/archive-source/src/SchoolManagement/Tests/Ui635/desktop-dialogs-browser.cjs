'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{chromium}=require('playwright');
const Q=require('../Sync445/year-fixture.cjs'),raw=path.resolve(__dirname,'../../Resources/Raw'),out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
const actualIndex=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const legacyBegin=actualIndex.indexOf('function v11OpenSelectPicker(select){'),legacyEnd=actualIndex.indexOf('function v11ArraysForSearch(){',legacyBegin);
assert(legacyBegin>0&&legacyEnd>legacyBegin,'Actual v11 legacy select code required');
const legacyScript='(function(){'+actualIndex.slice(legacyBegin,legacyEnd)+';window.__qaLegacyEnhance638=v11EnhanceSelect;window.__qaLegacyOpen638=v11OpenSelectPicker;})();';
const legacyStyles=[...actualIndex.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].filter(x=>/\.v11-picker|\.v11-combo/.test(x[1])).map(x=>x[1]);
// The picker opens during pointerdown. Playwright locator.click retries when the
// newly opened modal intercepts the subsequent hit test; use a real pointer
// gesture after verifying the original select is actionable, without force.
async function openPicker(page,select){
 const picker=page.locator('#desktopAccountPicker635');
 assert.equal(await picker.count(),0);
 await select.scrollIntoViewIfNeeded();
 assert(await select.isVisible()&&await select.isEnabled());
 const rect=await select.boundingBox();assert(rect&&rect.width>0&&rect.height>0);
 assert(await select.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit)||e.__v11ComboButton?.contains(hit);}), 'select is reachable before physical click');
 await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
 await picker.waitFor();assert(await picker.evaluate(e=>e.matches(':modal')));
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 for(const [width,height,deviceScaleFactor] of [[1366,768,1],[1092,614,1.25],[1024,600,1],[800,450,1.25],[640,400,1.25]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://synthetic.invalid/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
  await page.goto('https://synthetic.invalid/');
  await page.setContent('<html dir="rtl" class="entry-design desktop250"><body><main id="content"></main><div id="v12TopTabs" style="position:fixed;bottom:0;z-index:2147483500">التبويبات</div></body></html>');
  await page.evaluate(data=>{
   window.__schoolDesktopHost=true;window.__workspaceEpoch='QA';window.db=data;window.currentUser=data.users[0];
   data.settings.schoolCode='SCH-QA635DESKTOP';data.settings.schoolName='مدرسة تجريبية';
   data.v12.tenant={schoolId:data.settings.schoolCode,registered:true};
   data.staff=Array.from({length:85},(_,i)=>({id:'STF'+(i+1),name:'موظف '+String(i+1).padStart(3,'0'),active:true,yearId:data.settings.academicYearId}));
   data.users.push({id:'MGR635',username:'manager635',role:'manager',name:'مدير تجريبي',staffId:'STF1',active:true,password:'Synthetic-Only-635'});
   window.SchoolSetupCore={manager:u=>['admin','manager'].includes(u.role),linked:()=>true};
   window.SchoolSyncProfileCore={config:()=>({schoolId:data.settings.schoolCode,endpoint:'https://synthetic.invalid/api/sync'})};
   window.SchoolConnection={forAccount:()=> 'SYNTHETIC TEST CODE'};
   window.toast=x=>{window.lastToast=x;};window.setContent=(_title,html)=>document.querySelector('#content').innerHTML=html;
   window.go=()=>{};window.saveDb=()=>true;window.closeModal=()=>{};window.closeDrawer=()=>{};
  },Q.fixture());
  for(const name of ['workspace.css','desktop-usability250.css','responsive-overflow.css','role-templates253.css'])await page.addStyleTag({path:path.join(raw,name)});
  for(const name of ['erp-core','workspace-core','erp','office','workspace','school-card-theme554','student-wallet-card','school-card-designer554','desktop-wheel250'])await page.addScriptTag({path:path.join(raw,name+'.js')});
  await page.evaluate(()=>SchoolOffice.account());
  const staff=page.locator('#ofStaff');
  assert(await staff.locator('option').count()>50);
  await openPicker(page,staff);
  const picker=page.locator('#desktopAccountPicker635');
  await picker.waitFor();
  const list=picker.locator('.dap635-results');
  assert(await list.evaluate(e=>e.scrollHeight>e.clientHeight&&getComputedStyle(e).overflowY==='scroll'));
  await list.hover();await page.mouse.wheel(0,400);await page.waitForTimeout(100);assert(await list.evaluate(e=>e.scrollTop>0));
  await picker.locator('input').fill('موظف 085');
  await picker.getByRole('option',{name:'موظف 085',exact:true}).click();
  assert.equal(await staff.inputValue(),'STF85');assert.equal(await page.locator('#ofName').inputValue(),'موظف 085');
  const role=page.locator('#ofRole');await openPicker(page,role);
  const selected=await role.inputValue();
  const chosen=await role.locator('option').evaluateAll(es=>es.find(e=>e.value==='accountant')?.text);
  assert(chosen);await picker.getByRole('option',{name:chosen,exact:true}).click();
  assert.equal(await role.inputValue(),'accountant');assert.notEqual(selected,'accountant');
  assert.equal(await page.locator('#erpDialog').count(),1);
  // Exercise the real legacy combo generated by index.html, including the
  // click handler inside its closure, not only the unenhanced native select.
  for(const css of legacyStyles)await page.addStyleTag({content:css});
  await page.addScriptTag({content:legacyScript});
  await staff.evaluate(e=>window.__qaLegacyEnhance638(e));
  const combo=page.locator('#ofStaff').locator('..').locator('.v11-combo-button');
  await combo.scrollIntoViewIfNeeded();const comboRect=await combo.boundingBox();assert(comboRect&&comboRect.width>0&&comboRect.height>0);
  assert(await combo.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
  await page.mouse.click(comboRect.x+comboRect.width/2,comboRect.y+comboRect.height/2);await picker.waitFor();
  assert.equal(await page.locator('.v11-picker-mask').count(),0);
  assert(await picker.evaluate(e=>{const head=e.querySelector('header').getBoundingClientRect(),list=e.querySelector('.dap635-results').getBoundingClientRect();return head.top>=0&&head.bottom<=innerHeight&&list.bottom<=innerHeight+1;}));
  await picker.locator('input').press('ArrowDown');await page.keyboard.press('End');
  assert(await list.evaluate(e=>e.scrollTop>0));
  await picker.getByRole('button',{name:'إغلاق',exact:true}).click();
  assert.equal(await picker.count(),0);assert.equal(await staff.inputValue(),'STF85');
  // The original closure entry point must also open the bounded picker.
  await role.evaluate(e=>window.__qaLegacyOpen638(e));await picker.waitFor();
  await picker.getByRole('button',{name:'إغلاق',exact:true}).click();
  assert.equal(await role.inputValue(),'accountant');
  // Exercise actual shared credential review while an administrative form is present.
  await page.evaluate(()=>SchoolWorkspace.shareCredentials('MGR635'));
  const share=page.locator('#swDialog.sw-credential-front635');
  await share.waitFor();assert(await share.evaluate(e=>e.matches(':modal')));
  await share.locator('[data-sw="close"]').click();
  assert.equal(await share.count(),0);assert.equal(await page.locator('#erpDialog').count(),1);
  // Actual designer, not a synthetic copy: both save and print actions must fit.
  for(const kind of ['student','staff']){
   await page.evaluate(k=>SchoolCardDesigner554.open(k),kind);
   const designer=page.locator('#cardDesigner554');
   await designer.waitFor();assert(await designer.evaluate(e=>e.matches(':modal')));
   const badge=designer.locator('.school-wallet-card');
   const dimensions=await badge.evaluate(e=>({w:e.offsetWidth,h:e.offsetHeight,header:e.querySelector('.wc-head').offsetHeight,body:e.querySelector('.wc-body').offsetHeight,footer:e.querySelector('.wc-foot').offsetHeight}));
   assert(Math.abs(dimensions.w-85.6*96/25.4)<2&&Math.abs(dimensions.h-54*96/25.4)<2,'Physical card size');
   assert(dimensions.header>0&&dimensions.body>0&&dimensions.footer>0);
   const box=designer.locator('.cd554-box');assert(await box.evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1&&getComputedStyle(e).overflowY==='auto'));
   const save=designer.locator('[data-cd554="save"]');await save.scrollIntoViewIfNeeded();
   const rect=await save.boundingBox();assert(rect.y>=0&&rect.y+rect.height<=height+1);
   await page.screenshot({path:path.join(out,'card-'+kind+'-'+width+'x'+height+'.png')});
   await save.click();assert.equal(await designer.locator('#cd554Error').innerText(),'');
   await designer.locator('[data-cd554="close"]').click();
  }
  // Filter is driven by the same select value and normal change event.
  await page.evaluate(()=>{document.querySelector('#erpDialog').remove();document.querySelector('#content').innerHTML='<select id="swRole"><option value="">جميع الأدوار</option>'+Array.from({length:70},(_,i)=>'<option value="R'+i+'">دور '+i+'</option>').join('')+'</select>';window.roleChanges=0;document.querySelector('#swRole').addEventListener('change',()=>roleChanges++);});
  await openPicker(page,page.locator('#swRole'));
  await picker.locator('input').fill('دور 69');await picker.getByRole('option',{name:'دور 69',exact:true}).click();
  assert.equal(await page.locator('#swRole').inputValue(),'R69');assert.equal(await page.evaluate(()=>roleChanges),1);
  await openPicker(page,page.locator('#swRole'));
  await picker.locator('input').press('ArrowDown');
  await page.keyboard.press('End');
  assert.equal(await picker.evaluate(e=>document.activeElement.textContent),'دور 69');
  assert(await picker.locator('.dap635-results').evaluate(e=>e.scrollTop>0));
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#swRole').inputValue(),'');
  assert.equal(await page.evaluate(()=>roleChanges),2);
  await openPicker(page,page.locator('#swRole'));
  await page.evaluate(()=>document.dispatchEvent(new Event('school:session')));assert.equal(await picker.count(),0);
  await page.evaluate(()=>{
   const form=document.createElement('form');form.id='sdReportsForm';
   for(const id of ['sdReportClass','sdReportYear','category','selectedReportId']){
    const select=document.createElement('select');
    if(id.startsWith('sd'))select.id=id;else select.dataset.r292Field=id;
    for(let i=0;i<60;i++)select.add(new Option('اختيار '+i,String(i)));
    form.append(select);
   }
   document.querySelector('#content').append(form);
  });
  for(const id of ['sdReportClass','sdReportYear','category','selectedReportId']){
   const filter=page.locator(id.startsWith('sd')?'#'+id:'select[data-r292-field="'+id+'"]');
   await openPicker(page,filter);
   await picker.locator('input').press('ArrowDown');await page.keyboard.press('End');
   assert(await list.evaluate(e=>e.scrollHeight>e.clientHeight&&e.scrollTop>0));
   await page.keyboard.press('Enter');assert.equal(await filter.inputValue(),'59');
   await openPicker(page,filter);
   await picker.getByRole('button',{name:'إغلاق',exact:true}).click();
   assert.equal(await picker.count(),0);assert.equal(await filter.inputValue(),'59');
  }
  const report=page.locator('#sdReportOutput .sd-table-wrap');
  await page.evaluate(()=>{
   const output=document.createElement('div');output.id='sdReportOutput';
   output.innerHTML='<div class="sd-table-wrap"><table><tbody>'+Array.from({length:100},(_,i)=>'<tr><td>صف '+i+'</td></tr>').join('')+'</tbody></table></div>';
   document.querySelector('#content').append(output);
  });
  await report.hover();await page.mouse.wheel(0,550);
  await page.waitForFunction(()=>document.querySelector('#sdReportOutput .sd-table-wrap').scrollTop>0);
  assert(await report.evaluate(e=>e.scrollHeight>e.clientHeight&&e.clientHeight<=innerHeight*.61));
  assert.deepEqual(errors,[]);
  console.log('PASS desktop employee/role, credential foreground, both card designers '+width+'x'+height);
  await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
