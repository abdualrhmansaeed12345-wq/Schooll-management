'use strict';
// Explicit browser test: requires Playwright and Chromium/Edge. Synthetic data
// only; no native host, database, phone, credentials or network requests.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
let playwright;try{playwright=require('playwright');}catch{playwright=require(path.join(process.env.SCHOOL_BROWSER_NODE_MODULES||path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'),'playwright'));}
const root=path.resolve(__dirname,'../..'),financeSource=process.env.SCHOOL_FINANCE_UI444_SOURCE||path.join(root,'Resources/Raw/finance-ui.js');
const modules=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8').match(/_sources = new\[\] \{([\s\S]*?)\}\s*\.Select/)[1].match(/"[^"]+"/g).map(x=>x.slice(1,-1));
let browser,page;const errors=[];
before(async()=>{
 const channel=process.env.SCHOOL_TEST_BROWSER_CHANNEL||(process.platform==='win32'?'msedge':undefined);
 browser=await playwright.chromium.launch({headless:true,...(channel?{channel}:{}),...(process.env.SCHOOL_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.SCHOOL_TEST_BROWSER_EXECUTABLE}:{})});page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<!doctype html><html dir="rtl"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="content"></main></body></html>');
 await page.evaluate(()=>{window.SchoolWorkspaceCore={admin:u=>u?.isFullAdmin===true};window.SchoolPortalCore={today:()=> '2026-10-25',can:()=>true,isPortal:()=>false};window.saveDb=()=>{window.saved444=JSON.parse(JSON.stringify(db));return true;};window.closeModal=()=>{};window.setContent=(_title,html)=>document.getElementById('content').innerHTML=html;window.toast=()=>{};});
 for(const module of modules){const raw=path.join(root,'Resources/Raw',module+'.js'),file=fs.existsSync(raw)?raw:path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',module+'.js');await page.addScriptTag({path:file});}
 for(const file of [financeSource,...['finance-center-v54','financial-management292-core','financial-management292'].map(name=>path.join(root,'Resources/Raw',name+'.js'))])await page.addScriptTag({path:file});
 for(const name of ['workspace.css','finance-ui.css','financial-management292.css']){const file=path.join(root,'Resources/Raw',name);if(fs.existsSync(file))await page.addStyleTag({path:file});}
});
after(async()=>{await browser?.close();});
async function reset(width=390){
 await page.setViewportSize({width,height:844});await page.evaluate(()=>{
  document.getElementById('sfDialog')?.remove();document.getElementById('content').innerHTML='';window.saved444=null;
  const actor={id:'ADM',name:'Synthetic manager',role:'admin',isFullAdmin:true,active:true};
  window.db={settings:{academicYearId:'Y1',baseCurrency:'YER',academicBoundariesVersion:1},users:[actor],years:[{id:'Y1',active:true,status:'active',start:'2026-09-01',end:'2027-08-31',financialYearId:'FY1'}],financialYears:[{id:'FY1',active:true,status:'active',start:'2026-09-01',end:'2027-08-31'}],classes:[],students:[],invoices:[],staff:[{id:42,name:'Synthetic employee',active:true},{id:'INACTIVE',name:'Inactive employee',active:false}],financialAccounts:[{id:'CASH1',name:'Synthetic cash',type:'cash',currency:'YER',active:true,openingBalance:1000}],v12:{}};window.currentUser=actor;
  SchoolErpCore.init(db);SchoolAccountingV56Core.init(db);SchoolLedger250.init(db);SchoolFinancialManagement292Core.init(db);
 });
}
async function open(correction=false){await page.evaluate(edit=>{
 let voucher;if(edit)voucher=SchoolFinanceCore.post(db,currentUser,{id:'ORIGINAL-444',number:'RV444',type:'receipt',receiptKind:'staffRepayment',staffId:42,accountId:'CASH1',date:'2026-10-25',method:'cash',amount:25,currency:'YER',expensePeriod:'2026-10'});
 SchoolFinance.open('receipt','',false,voucher);SchoolFinancialManagement292.enhance();
},correction);}
async function fillRepayment(){await page.selectOption('#sfReceiptKind','staffRepayment');await page.selectOption('#sfStaff','42');await page.fill('#sfAmount','25');await page.fill('#sfParty','Synthetic employee');}
for(const width of [390,1280])test('employee selection follows receipt kind in RTL at width '+width,async()=>{
 await reset(width);await open();assert.equal(await page.locator('#sfStaff').isVisible(),false);await page.selectOption('#sfReceiptKind','staffRepayment');assert.equal(await page.locator('#sfStaff').isVisible(),true);assert.equal(await page.locator('#sfPeriod').isVisible(),true);assert.equal(await page.locator('#sfInvoice').isVisible(),false);assert.equal(await page.locator('#sfStudent').isVisible(),false);
 assert.deepEqual(await page.locator('#sfStaff option').evaluateAll(nodes=>nodes.map(node=>node.value)),['','42']);assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
 await page.selectOption('#sfStaff','42');await page.selectOption('#sfReceiptKind','income');assert.equal(await page.locator('#sfStaff').isVisible(),false);assert.equal(await page.locator('#sfStaff').inputValue(),'');await page.selectOption('#sfReceiptKind','staffRepayment');assert.equal(await page.locator('#sfStaff').isVisible(),true);
});
for(const width of [390,1280])test('new receipt from the active finance center opens employee selection at width '+width,async()=>{
 await reset(width);assert.equal(await page.evaluate(()=>SchoolFinanceCenterV54.show()),true);await page.locator('[data-fc-action="receipt"]').first().click();await page.evaluate(()=>SchoolFinancialManagement292.enhance());
 assert.equal(await page.locator('#sfStaff').isVisible(),false);await page.selectOption('#sfReceiptKind','staffRepayment');assert.equal(await page.locator('#sfStaff').isVisible(),true);assert.equal(await page.locator('#sfPeriod').isVisible(),true);await page.selectOption('#sfStaff','42');assert.equal(await page.locator('#sfStaff').inputValue(),'42');assert.equal(await page.locator('#sfInvoice').isVisible(),false);assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
});
for(const width of [390,1280])test('editing repayment restores the original employee control and kind at width '+width,async()=>{
 await reset(width);await open(true);assert.equal(await page.locator('#sfReceiptKind').inputValue(),'staffRepayment');assert.equal(await page.locator('#sfStaff').isVisible(),true);assert.equal(await page.locator('#sfStaff').inputValue(),'42');assert.equal(await page.locator('#sfPeriod').inputValue(),'2026-10');assert.equal(await page.locator('#sfInvoice').isVisible(),false);assert.equal(await page.locator('#sfStudent').isVisible(),false);
});
test('posting saves the registered typed staff ID and balances the existing advance repayment journal',async()=>{
 await reset();await open();await fillRepayment();const beforeDb=await page.evaluate(()=>JSON.parse(JSON.stringify(db)));await page.locator('#sfForm button[type="submit"]').click();
 const result=await page.evaluate(()=>{const voucher=db.financialVouchers[0],journal=db.v12.journalEntries.find(row=>row.sourceType===voucher.journalSourceType&&row.sourceId===voucher.journalSourceId),lines=db.v12.journalLines.filter(line=>line.journalId===journal.id);return{voucher,lines,saved:saved444,localError:document.getElementById('sfError')?.textContent||''};});
 assert.equal(result.localError,'');assert.equal(result.voucher.staffId,42);assert.equal(result.voucher.partyId,42);assert.equal(result.voucher.partyType,'staff');assert.equal(result.voucher.receiptKind,'staffRepayment');assert.equal(result.saved.financialVouchers[0].staffId,42);assert.equal(result.voucher.studentId,'');assert.equal(result.voucher.invoiceId,'');assert.equal(result.lines.reduce((n,line)=>n+Number(line.debit||0),0),25);assert.equal(result.lines.reduce((n,line)=>n+Number(line.credit||0),0),25);assert.equal(result.lines.find(line=>line.accountId==='1105-ADVANCES').credit,25);assert.equal(result.lines.some(line=>line.accountId==='4103-OTHER'),false);
 const checked=await page.evaluate(beforeImage=>{const actor=currentUser,afterImage=JSON.parse(JSON.stringify(db)),changes=SchoolDelta250.diff(beforeImage,afterImage);try{SchoolNativeFinancial346.validate({before:beforeImage,after:afterImage,actor,changes});return{ok:true};}catch(error){return{ok:false,message:error.message};}},beforeDb);assert.equal(checked.ok,true,checked.message);
});
test('saving a repayment correction preserves the original voucher and employee identity',async()=>{
 await reset();await open(true);await page.locator('#sfForm button[type="submit"]').click();
 const result=await page.evaluate(()=>({vouchers:db.financialVouchers.map(v=>({id:v.id,status:v.status,staffId:v.staffId,partyType:v.partyType,receiptKind:v.receiptKind,correctsVoucherId:v.correctsVoucherId,correctedByVoucherId:v.correctedByVoucherId})),saved:saved444,error:document.getElementById('sfError')?.textContent||'',balance:SchoolFinanceCore.balance(db,'CASH1')}));
 assert.equal(result.error,'');assert.equal(result.vouchers.length,2);const original=result.vouchers.find(v=>v.id==='ORIGINAL-444'),next=result.vouchers.find(v=>v.id!=='ORIGINAL-444');assert.equal(original.status,'cancelled');assert.equal(original.staffId,42);assert.equal(original.correctedByVoucherId,next.id);assert.equal(next.correctsVoucherId,original.id);assert.equal(next.status,'posted');assert.equal(next.staffId,42);assert.equal(next.partyType,'staff');assert.equal(next.receiptKind,'staffRepayment');assert.equal(result.saved.financialVouchers.length,2);assert.equal(result.balance,1025);
});
test('a missing employee is rejected before the UI posts or saves a voucher',async()=>{
 await reset();await open();await page.selectOption('#sfReceiptKind','staffRepayment');await page.fill('#sfAmount','25');await page.locator('#sfForm button[type="submit"]').click();const result=await page.evaluate(()=>({error:document.getElementById('sfError').textContent,vouchers:db.financialVouchers.length,journals:db.v12.journalEntries.length,saved:saved444}));assert.match(result.error,/اختر الموظف/);assert.equal(result.vouchers,0);assert.equal(result.journals,0);assert.equal(result.saved,null);
});
test('an employee removed after selection is rejected by the existing posting core',async()=>{
 await reset();await open();await fillRepayment();await page.evaluate(()=>{db.staff=[];});await page.locator('#sfForm button[type="submit"]').click();const result=await page.evaluate(()=>({error:document.getElementById('sfError').textContent,vouchers:db.financialVouchers.length,journals:db.v12.journalEntries.length,saved:saved444}));assert.match(result.error,/طرفاً مسجلاً/);assert.equal(result.vouchers,0);assert.equal(result.journals,0);assert.equal(result.saved,null);
});
test('native financial replay rejects a voucher whose employee reference is absent',async()=>{
 await reset();const result=await page.evaluate(()=>{const before=JSON.parse(JSON.stringify(db));SchoolFinanceCore.post(db,currentUser,{id:'REJECT-444',number:'RV444',type:'receipt',receiptKind:'staffRepayment',staffId:42,accountId:'CASH1',date:'2026-10-25',method:'cash',amount:25,currency:'YER'});const after=JSON.parse(JSON.stringify(db));before.staff=[];after.staff=[];try{SchoolNativeFinancial346.validate({before,after,actor:currentUser,changes:SchoolDelta250.diff(before,after)});return{rejected:false};}catch(error){return{rejected:true,message:error.message};}});assert.equal(result.rejected,true);assert.match(result.message,/طرفاً مسجلاً/);
});
test('receipt and financial enhancement scripts raise no browser errors',()=>assert.deepEqual(errors,[]));
