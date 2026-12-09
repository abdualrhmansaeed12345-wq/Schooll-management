'use strict';
// Exercise shipped RTL screens, not mocked rendering functions. Synthetic data only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),out=path.resolve(process.argv[2]||'artifacts/Finance524/Browser');fs.mkdirSync(out,{recursive:true});
const styles=[...index.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/gi)].map(([tag])=>/^<style/i.test(tag)?tag.replace(/^<style\b[^>]*>|<\/style\s*>$/gi,''):fs.readFileSync(path.join(raw,/href=["']([^"']+)["']/i.exec(tag)[1]),'utf8')).join('\n');
const names=['academic-core','academic-structure292-core','financial-year326-core','erp-core','finance-core','payroll-v57-core','grade-policy-core','grade-workflow-core','accounting-v56-core','ledger250-core','workspace-core','portal-core','role-permissions292-core','financial-management292-core','v60-core','reports-center-v56','reports-center292','finance-center-v54','finance250-ui','accounting-v56','student-management292-core','student-management292','academic-history292-core','academic-history292','operation-delta250','local-business-rules512','local-validation512-core'];
names.sort((a,b)=>index.indexOf('src="'+a+'.js')-index.indexOf('src="'+b+'.js'));
const C=require('./cases.cjs'),F=require('../../Resources/Raw/finance-core.js'),fixture=C.fixture();
F.post(fixture,fixture.users[0],{id:'INCOME524',number:'SYNTHETIC-INCOME524',type:'receipt',receiptKind:'income',partyName:'Synthetic income524',date:'2026-11-01',accountId:'CASH1',method:'cash',amount:799600,currency:'YER',exchangeRate:1,description:'Synthetic operating income524'});
fixture.staff=[{id:'T1',name:'Selected524',salary:80000,active:true},{id:'T2',name:'Not selected524',salary:999999,active:true}];fixture.staffYears=[{id:'SY524',staffId:'T1',yearId:1,active:true}];fixture.students[1].status='graduated';fixture.students[1].active=false;
const result={ok:false,syntheticOnly:true,checks:[],errors:[]};let browser;
(async()=>{try{
 browser=await chromium.launch({executablePath:process.env.SCHOOL524_CHROMIUM,args:['--no-sandbox'],headless:true});const context=await browser.newContext(),anchor=await context.newPage();
 for(const width of [320,390,768,1440]){
  const p=await context.newPage();await p.setViewportSize({width,height:1000});p.on('pageerror',e=>result.errors.push(e.message));
  await p.setContent('<!doctype html><html dir="rtl" class="entry-design"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="shellView"><main id="content"></main></div></body></html>');await p.addStyleTag({content:styles});
  await p.evaluate(data=>{window.db=data;window.currentUser=db.users[0];window.messages524=[];window.toast=window.alert=m=>messages524.push(m);window.closeDrawer=()=>{};window.setContent=(title,html)=>document.getElementById('content').innerHTML=html;window.saveDb=()=>true;window.SchoolPortal={notify:toast};window.SchoolExperience={show:()=>false,handles:()=>false};window.go=()=>{};},structuredClone(fixture));
  for(const n of names)await p.addScriptTag({path:path.join(raw,n+'.js')});
  const check=async(name,fn)=>{const actual=await p.evaluate(fn);result.checks.push({width,name,ok:actual===true,actual});assert.equal(actual,true,width+' '+name);};
  await p.evaluate(()=>SchoolFinanceCenterV54.show());
  await check('cash is the default profit basis and selected monthly staff is shown',()=>document.querySelector('[data-fc-basis524]').value==='cash'&&document.querySelector('.fc-metrics').innerText.includes('80,000')&&!document.querySelector('.fc-metrics').innerText.includes('999,999'));
  await check('800,000 stays on a single unbroken visible digit line',()=>{const n=[...document.querySelectorAll('.fc-number524')].find(x=>x.textContent==='800,000');if(!n)return false;const r=document.createRange();r.selectNodeContents(n);return r.getClientRects().length===1&&n.scrollWidth<=n.clientWidth+1;});
  await check('captions use the card width without narrow vertical text',()=>[...document.querySelectorAll('.fc-metrics article')].every(a=>a.querySelector('em').getBoundingClientRect().width>=a.clientWidth*.7&&a.getBoundingClientRect().height<200));
  await check('finance summary fits viewport',()=>document.documentElement.scrollWidth<=innerWidth+2);
  await p.screenshot({path:path.join(out,'summary-'+width+'.png'),fullPage:true});
  await p.selectOption('[data-fc-basis524]','accrual');await check('accrual basis includes uncollected invoice difference',()=>document.querySelector('.fc-metrics').innerText.includes('800,600'));
  await p.evaluate(()=>{SchoolReportsCenter292.show();SchoolReportsCenter292.open('profitLoss');});
  await check('report names its cash basis',()=>document.body.innerText.includes('الأساس النقدي')&&document.querySelector('[data-v55-field="basis"]').value==='cash');
  await p.selectOption('[data-v55-field="basis"]','accrual');await p.locator('[data-v55-show]').click();
  await check('report can explicitly show accrual result',()=>document.body.innerText.includes('أساس الاستحقاق')&&document.body.innerText.includes('800,600'));
  await p.evaluate(()=>SchoolAccountingV56.withdrawalModal524('S1'));
  await p.locator('#v56Withdrawal524 [name="withdrawalDate"]').fill('2026-09-30');await p.locator('#v56Withdrawal524 [name="date"]').fill('2026-11-01');await p.locator('#v56Withdrawal524 [name="reviewed"]').check();
  await check('withdrawal previews prorated tuition before posting',()=>document.getElementById('v56WithdrawalPreview524').textContent.includes('508.2'));
  await p.evaluate(()=>{window.baseline524=structuredClone(db);window.invoiceBefore524=JSON.stringify(db.invoices);window.vouchersBefore524=JSON.stringify(db.financialVouchers);window.failWrite524=true;window.local524=SchoolLocalValidation512Core.create({delta:SchoolDelta250,rules:SchoolLocalBusinessRules512});window.saveDb=()=>{local524.assertTransition(baseline524,db,currentUser);if(failWrite524)return false;baseline524=structuredClone(db);return true;};});
  await p.locator('#v56Withdrawal524 button[type="submit"]').click();
  await check('failed persistence leaves no financial effect and retains the review form',()=>!!document.getElementById('v56Withdrawal524')&&!db.v12.journalEntries.some(j=>j.withdrawal524)&&document.getElementById('v56AccountError').textContent.length>0);
  await p.evaluate(()=>failWrite524=false);await p.locator('#v56Withdrawal524 button[type="submit"]').click();
  await check('reviewed withdrawal saves once without modifying source documents',()=>db.v12.journalEntries.filter(j=>j.withdrawal524).length===1&&JSON.stringify(db.invoices)===invoiceBefore524&&JSON.stringify(db.financialVouchers)===vouchersBefore524);
  await p.evaluate(()=>SchoolStudentManagement292.show());await p.locator('[data-sm292="archive-records524"]').click();
  await check('former students have a direct full academic history action',()=>document.querySelectorAll('[data-sm292="academic-history524"]').length===2);
  await p.locator('[data-sm292="academic-history524"]').first().click();await check('historical transcript opens without re-enrolling the student',()=>!!document.querySelector('[data-ah292-print="all"]')&&db.students.every(s=>s.active===false));
  await p.close();
 }
 await anchor.close();assert.deepEqual(result.errors,[]);result.ok=true;
 }catch(e){result.failure=e.stack;process.exitCode=1;}finally{await browser?.close();fs.writeFileSync(path.join(out,'BROWSER524.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({ok:result.ok,checks:result.checks.length,errors:result.errors,failure:result.failure}));}
})();
