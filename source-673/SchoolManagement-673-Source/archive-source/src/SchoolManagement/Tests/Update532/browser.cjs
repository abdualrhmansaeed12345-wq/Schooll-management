'use strict';
// Exercise the actual pickers, pagination and save button with production guards.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const original=path.resolve(__dirname,'../Update529/browser.cjs');let source=fs.readFileSync(original,'utf8'),prefix=source.slice(0,source.indexOf('(async()=>{try{browser='));prefix=prefix.replace('<div id="shellView"></div><main id="content"></main>','<section id="shellView" class="shell"><main id="content" class="content"></main></section>');
const body=String.raw`
(async()=>{try{const F=require('../Transport509/fixture.cjs');for(const width of [360,390,1440]){
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--single-process','--no-zygote','--disable-gpu','--disable-dev-shm-usage']});
 const data=F.fixture();data.settings.academicBoundariesVersion=1;data.staff.push({id:'UNSELECTED532',name:'Outside annual cadre',type:'معلم',active:true,salary:80000});data.staffYears=[{id:'M-T532',yearId:'Y1',staffId:'ST1',active:true},{id:'M-D532',yearId:'Y1',staffId:'D1',active:true}];
 const p=await page(data,width,['academic','finance-ui','staff-attendance-v56-core','operations-safety-core','staff-day-actions','staff-attendance-v56','query326']);
 await p.evaluate(()=>{window.__schoolQuery326=true;window.__schoolNativeHost=true;window.schoolAppNavigate=()=>true;SchoolStaffAttendanceV56.show();});
 await p.waitForFunction(()=>document.querySelectorAll('[data-v56-staff-row]').length===2);
 await check(p,width,'attendance paged view lists exactly selected annual staff',()=>[...document.querySelectorAll('[data-v56-staff-row]')].map(e=>e.dataset.id).sort().join(',')==='D1,ST1');
 await p.locator('[data-v56-staff-field="status"]').first().selectOption('حاضر');await p.locator('[data-v56-staff-field="status"]').nth(1).selectOption('حاضر');
 await p.waitForFunction(()=>__saves527.length===2);await p.locator('[data-v56-staff="save-day"]').click();await p.waitForFunction(()=>__saves527.length===3);
 result.debug532=await p.evaluate(()=>({messages:__messages527,rows:db.staffAttendance,saves:__saves527.length,date:new Date().toISOString()}));
 await check(p,width,'actual day Save passes shared guards without unselected rows',()=>__saves527.length===3&&db.staffAttendance.length===2&&db.v12.operationLedger.at(-1).rosterPolicy532===1);
 await p.evaluate(()=>{SchoolFinance.open('payment');document.getElementById('sfPaymentKind').value='staffSalary';document.getElementById('sfPaymentKind').dispatchEvent(new Event('change',{bubbles:true}));});
 await check(p,width,'salary voucher lists selected annual cadre',()=>[...document.querySelector('#sfStaff').options].map(e=>e.value).filter(Boolean).sort().join(',')==='D1,ST1');
 await p.evaluate(()=>{document.getElementById('sfDialog').remove();SchoolFinance.open('receipt');});
 await check(p,width,'repayment retains former staff access',()=>[...document.querySelector('#sfStaff').options].some(e=>e.value==='UNSELECTED532'));
 await p.evaluate(()=>{document.getElementById('sfDialog').remove();SchoolAcademic.show('teachingAssignmentsV12');});
 await p.locator('[data-ac="assignment"]').first().click();
 await check(p,width,'teaching assignment lists selected teachers only',()=>[...document.querySelector('#acAssignStaff').options].map(e=>e.value).filter(Boolean).join(',')==='ST1');
 await p.close();await browser.close();
 }result.ok=true;}catch(error){result.errors.push(String(error.stack||error));console.error(error.message);process.exitCode=1;}finally{await browser?.close();fs.writeFileSync(out+'/BROWSER532.json',JSON.stringify(result,null,2));}})();`;
const m=new Module(original,module);m.filename=original;m.paths=Module._nodeModulePaths(path.dirname(original));m._compile(prefix+body,original);
