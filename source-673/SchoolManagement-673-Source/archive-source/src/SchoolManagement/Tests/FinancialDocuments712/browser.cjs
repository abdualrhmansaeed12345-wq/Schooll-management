'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {scenario}=require('../Update708/accounting-fixture.cjs');
const app=path.resolve(__dirname,'../..'),raw=path.join(app,'Resources/Raw');
const out=path.resolve(process.argv[2]||'tmp/financial-documents712');
fs.mkdirSync(out,{recursive:true});
const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const sourceFiles=JSON.parse(fs.readFileSync(path.join(app,'Tools/LocalValidation512/sources512.json'))).sources;
const coreFiles=new Map(sourceFiles.map(x=>[path.basename(x.path),path.join(app,x.path)]));
const core=sourceFiles.map(x=>path.basename(x.path,'.js'));
const modules=['workspace-core','local-checkpoint403','purchase-grade415-core','erp','finance-ui','invoice-redesign','purchase-invoice-redesign','purchase-payments-v34','invoice-paid-transport-v40','invoice-total-live-v41','student-invoice-entry-v42','student-invoice-total-v43','student-invoice-unified-v47','android-invoice-student-picker-v65','financial-management292','document-design'];
const runtime=[...new Set([...core,...modules.filter(x=>fs.existsSync(path.join(raw,x+'.js'))).sort((a,b)=>index.indexOf('src="'+a+'.js')-index.indexOf('src="'+b+'.js'))])];
const result={widths:[],checks:[],errors:[]};
const verify=(test,condition)=>{assert.ok(condition,test);result.checks.push(test);};
function fixture(){
 const f=scenario('readyPurchase'),db=f.db;
 db.settings.schoolName='مدرسة الريادة النموذجية';db.settings.requireVoucherReference=true;db.settings.currencyName='ريال يمني';db.settings.offlineSalesBackorder=true;
 db.years[0].name='٢٠٢٦ – ٢٠٢٧';db.classes[0].name='الصف الأول الابتدائي · أ';db.classes[1].name='الصف الثاني الابتدائي · أ';
 db.students[0].name='عمر خالد علي';db.students[1].name='مريم عادل صالح';
 db.schoolWarehouses[0].name='المخزن الرئيسي';db.suppliers[0].name='مكتبة القلم';db.financialAccounts[0].name='صندوق المدرسة';
 db.financialAccounts.push({id:'BANK712',name:'حساب المدرسة البنكي',type:'bank',currency:'YER',active:true,openingBalance:0,glAccountId:'1102-BANK'});
 db.feePlans.find(x=>x.id==='FP1').name='الرسوم الدراسية';db.feePlans.find(x=>x.id==='FP1').amount=1000;
 db.schoolBooks[0].name='كتاب الرياضيات';db.schoolBooks[0].price=500;
 db.schoolBooks.push({...db.schoolBooks[0],id:'BK712',name:'دفتر الأنشطة',price:250});
 if(db.subjects[0])db.subjects[0].name='الرياضيات';
 db.schoolSupplies.push({id:'SHIRT712',name:'قميص المدرسة',salePrice:200,type:'uniform',uniformSupplyMode671:'readyPurchase',active:true,warehouseId:'W1'});
 return db;
}
async function openPage(browser,width){
 const page=await browser.newPage({viewport:{width,height:width<601?844:930},deviceScaleFactor:1});
 page.setDefaultTimeout(6500);page.on('pageerror',e=>result.errors.push(e.message));
 const host='http://documents712.test';
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());if(url.origin!==host)return route.abort();
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl" class="entry-design"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main id="content"></main></body></html>'});
  const name=decodeURIComponent(url.pathname.slice(1));const file=coreFiles.get(name)||path.join(raw,name);if(name.includes('..')||!fs.existsSync(file))return route.fulfill({status:404,body:''});
  return route.fulfill({path:file});
 });
 await page.goto(host);
 await page.evaluate(async ({index,db})=>{
  const doc=new DOMParser().parseFromString(index,'text/html');
  const loaded=[];
  for(const el of doc.querySelectorAll('head style,link[rel=stylesheet],body>style')){
   if(el.tagName==='LINK'){const l=document.createElement('link');l.rel='stylesheet';l.href=el.getAttribute('href');loaded.push(new Promise(resolve=>{l.onload=l.onerror=resolve;}));document.head.append(l);}
   else {const s=document.createElement('style');s.textContent=el.textContent;document.head.append(s);}
  }
  window.db=db;window.currentUser=db.users[0];window.__workspaceEpoch='DOCUMENTS712';
  window.setContent=(_title,html)=>{document.getElementById('content').innerHTML=html;};
  window.closeDrawer=()=>{};window.toast=msg=>window.lastToast=msg;
  window.SchoolDesign={currentRoute:()=>window.docRoute,noteRoute:r=>window.docRoute=r};
  window.saveDb=()=>{localStorage.setItem('school-document-qa',JSON.stringify(window.db));return true;};
  await Promise.all(loaded);
 },{index,db:fixture()});
 for(const name of runtime)await page.addScriptTag({url:host+'/'+name+'.js'});
 return page;
}
async function openDoc(p,kind){
 await p.evaluate(k=>{document.getElementById('erpDialog')?.remove();document.getElementById('sfDialog')?.remove();if(k==='invoice'){SchoolErp.show('invoices');const button=document.querySelector('[data-erp="invoice"]')||document.querySelector('[data-erp="invoice-tab"][data-id="new"]');if(!button)throw Error('Invoice action missing');button.click();}else if(k==='purchase')SchoolErp.purchaseForm();else SchoolFinance.open(k);},kind);
 await p.locator('form[data-fm292-document="'+kind+'"] .fm712-steps').waitFor();
}
const digits=s=>Number(s.replace(/[^\d.-]/g,''));
async function capture(p,kind,width,phase=''){
 const name=kind+'-'+width+(phase?'-'+phase:'');
 if(!phase){await p.locator('.fm712-steps button').first().click();await p.evaluate(()=>document.querySelector('.fm292-document>section').scrollTop=0);}
 await p.screenshot({path:path.join(out,name+'.png')});
}
async function fit(p,width,kind){
 const metric=await p.evaluate(()=>{
  const modal=document.querySelector('.fm292-document>section'),layout=document.querySelector('.fm712-layout');
  return {window:innerWidth,root:document.documentElement.scrollWidth,modal:modal.scrollWidth,visible:modal.clientWidth,body:layout.scrollWidth,layout:layout.clientWidth,rail:document.querySelector('.fm712-rail').getBoundingClientRect().x,main:document.querySelector('.fm712-main').getBoundingClientRect().x};
 });
 assert.ok(metric.root<=width+1&&metric.modal<=metric.visible+2&&metric.body<=metric.layout+2,kind+' '+width+': '+JSON.stringify(metric));
 if(width>=1000)assert.ok(metric.main>metric.rail,kind+' RTL sidebar');
}
async function invoice(p,width,post){
 await openDoc(p,'invoice');await p.selectOption('#erpClass','C1');
 await p.selectOption('#erpWarehouse','W1');await p.locator('.v65-student-open').click();await p.locator('[data-v65-student="S2"]').click();
 await p.fill('#erpDate','2026-11-08');await p.fill('#erpDue','2026-12-01');
 const fee=p.locator('[data-invoice-item][value="fee|FP1"]');await fee.check();
 const categories=p.locator('.fm712-categories');await categories.locator('[data-category=book]').click();
 const book=p.locator('[data-invoice-item][value="book|B1"]');await book.check();
 await categories.locator('[data-category=uniform]').click();
 const uniform=p.locator('[data-invoice-item][value="uniform|SHIRT712"]');await uniform.check();await p.fill('[data-uniform-qty710="SHIRT712"]','2');
 await categories.locator('[data-category=book]').click();
 await p.fill('#erpDiscount','100');await p.fill('#v40PaidCash','200');await p.selectOption('#v40CashAccount','CASH1');await p.fill('#v40CashReference','RC-712');
 await p.fill('#v40PaidBank','100');await p.selectOption('#v40BankAccount','BANK712');await p.fill('#v40BankReference','DEP-712');
 const amounts=p.locator('#srInvoiceSummary [data-sr-amount]');await p.waitForFunction(()=>document.querySelector('#srInvoiceSummary .is-total [data-sr-amount]')?.textContent==='1,800.00'&&document.querySelector('#srInvoiceSummary .is-paid [data-sr-amount]')?.textContent==='300.00');
 assert.deepEqual((await amounts.allTextContents()).map(digits),[1900,100,1800,300,1500]);
 verify('Filtered selections retained at '+width,await fee.isChecked()&&await book.isChecked()&&await uniform.isChecked());
 await fit(p,width,'invoice');
 if([390,1366].includes(width)){
  await p.evaluate(()=>document.querySelector('.fm292-document>section').scrollTop=0);await capture(p,'invoice',width);
  await p.locator('.fm712-steps button').nth(1).click();await capture(p,'invoice',width,'items');
  if(width===390){await p.locator('.fm712-steps button').last().click();await capture(p,'invoice',width,'summary');}
 }
 if(post){
  await p.evaluate(()=>{window.qaPrint=[];window.SchoolFinancePrint250={invoice:id=>qaPrint.push(id)};});
  const id=await p.locator('#erpNumber').inputValue();
  await p.fill('#v40BankReference','');await p.locator('.fm292-document-actions button[type=submit]').first().click();
  await p.waitForFunction(()=>!document.querySelector('#erpError')?.hidden);
  assert.match(await p.locator('#erpError').innerText(),/مرجع/);
  const partial=await p.evaluate(n=>db.invoices.filter(x=>x.number===n).length+db.financialVouchers.filter(x=>String(x.number).includes(n)).length,id);
  assert.equal(partial,0);await p.fill('#v40BankReference','DEP-712');
  verify('Required bank reference rolls back the invoice and cash receipt together',true);
  await p.locator('.fm292-document-actions [data-save-print]').click();
  await p.waitForFunction(()=>!document.querySelector('#erpDialog')||!document.querySelector('#erpError')?.hidden);
  assert.equal(await p.locator('#erpDialog').count(),0,await p.locator('#erpError').allTextContents()+'');
  const saved=await p.evaluate(id=>({row:JSON.parse(localStorage.getItem('school-document-qa')).invoices.find(x=>x.number===id),print:window.qaPrint}),id);
  assert.equal(saved.row.total,1800);assert.equal(saved.row.paid,300);assert.equal(saved.row.items.find(x=>x.type==='inventory').quantity,2);assert.ok(saved.print.includes(saved.row.id));
  const vouchers=await p.evaluate(id=>JSON.parse(localStorage.getItem('school-document-qa')).financialVouchers.filter(x=>x.invoiceId===id).map(x=>[SchoolFinanceCore.method(x.method),x.amount,x.reference]),saved.row.id);
  assert.deepEqual(vouchers.sort(),[['bank',100,'DEP-712'],['cash',200,'RC-712']]);
  verify('Student invoice, quantity, partial receipt and post-save print match persisted totals',true);
  const locked=await p.evaluate(id=>{try{SchoolErp.invoiceForm(id);return false;}catch(e){return e.message.includes('سند قبض');}},saved.row.id);
  verify('Collected invoice stays locked for edits',locked);
 }
}
async function purchase(p,width,post){
 await openDoc(p,'purchase');await p.selectOption('#v34PurchaseSupplier','SUP1');await p.selectOption('#v34PurchaseWarehouse','W1');
 await p.fill('#v34PurchaseDate','2026-11-08');await p.selectOption('#v34PurchaseItemType','other');
 await p.fill('#v34PurchaseOtherName','ورق طباعة');await p.fill('#v34PurchaseQty','3');await p.fill('#v34PurchaseCost','400');await p.locator('[data-v34-purchase=add]').click();
 await p.fill('#v34PurchaseCash','120');await p.selectOption('#v34PurchaseCashAccount','CASH1');await p.fill('#v34PurchaseCashReference','PC-712');
 await p.fill('#v34PurchaseBank','80');await p.selectOption('#v34PurchaseBankAccount','BANK712');await p.fill('#v34PurchaseBankReference','PB-712');
 await p.locator('#v34PurchaseCash').dispatchEvent('change');
 assert.ok((await p.locator('#v34PurchaseSummary').innerText()).match(/1[,.]?200|١[٬,]?٢٠٠/));
 await fit(p,width,'purchase');if([390,1366].includes(width)){await p.evaluate(()=>document.querySelector('.fm292-document>section').scrollTop=0);await capture(p,'purchase',width);}
 if(post){
  const num=await p.locator('#v34PurchaseNumber').inputValue();
  await p.locator('.fm292-document-actions button[type=submit]').first().click();
  await p.waitForFunction(()=>!document.querySelector('#erpDialog')||!document.querySelector('#erpError')?.hidden);
  assert.equal(await p.locator('#erpDialog').count(),0,await p.locator('#erpError').allTextContents()+'');
  const saved=await p.evaluate(n=>JSON.parse(localStorage.getItem('school-document-qa')).bookPurchases.find(x=>x.number===n),num);
  assert.ok(saved&&saved.lines[0].quantity===3);assert.equal(saved.total,1200);
  const pay=await p.evaluate(id=>JSON.parse(localStorage.getItem('school-document-qa')).financialVouchers.filter(v=>v.purchaseId===id).map(v=>({...v,method:SchoolFinanceCore.method(v.method)})),saved.id);
  assert.deepEqual(pay.map(v=>[v.method,v.amount,v.reference]).sort(),[['bank',80,'PB-712'],['cash',120,'PC-712']]);assert.ok(pay.every(v=>v.partyName==='مكتبة القلم'));
  verify('Purchase persists cost, stock lines, supplier payment and credit',true);
 }
}
async function voucher(p,width,kind,post){
 await openDoc(p,kind);await p.fill('#sfDate','2026-11-09');
 if(kind==='receipt'){await p.selectOption('#sfReceiptKind','invoice');await p.selectOption('#sfInvoice','UNIFORM708-FEE');}
 else {const options=await p.locator('#sfPaymentKind option').evaluateAll(xs=>xs.map(x=>x.value));assert.ok(options.includes('other'),options.join(','));await p.selectOption('#sfPaymentKind','other');if(await p.locator('#sfParty').isVisible())await p.fill('#sfParty','مكتبة القلم');}
 await p.fill('#sfReference',kind==='receipt'?'R-712':'P-712');await p.fill('#sfAmount',kind==='receipt'?'150':'100');await p.selectOption('#sfMethod','cash');await p.selectOption('#sfAccount','CASH1');await p.fill('#sfDescription',kind==='receipt'?'دفعة من رسوم الطالب':'مستلزمات مكتبية');
 await fit(p,width,kind);
 if([390,1366].includes(width)){await p.evaluate(()=>document.querySelector('.fm292-document>section').scrollTop=0);await capture(p,kind,width);}
 if(post){
  const num=await p.locator('#sfNumber').inputValue();
  await p.locator('.fm292-document-actions button[type=submit]').first().click();
  await p.waitForFunction(()=>!document.querySelector('#sfForm')||!!document.querySelector('#sfError')?.textContent);
  assert.equal(await p.locator('#sfForm').count(),0,await p.locator('#sfError').allTextContents()+'');
  const saved=await p.evaluate(n=>JSON.parse(localStorage.getItem('school-document-qa')).financialVouchers.find(x=>x.number===n),num);
  assert.ok(saved);assert.equal(Number(saved.amount),kind==='receipt'?150:100);verify('Saved '+kind+' amount matches the form',true);
 }
}
async function main(){
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
 try{
  for(const width of (process.env.SCHOOL_TEST_WIDTHS||'1366,390,320,768,1024,1920').split(',').map(Number)){
   const p=await openPage(browser,width);
   try{for(const [kind,fn] of [['invoice',invoice],['purchase',purchase],['receipt',(p,w,post)=>voucher(p,w,'receipt',post)],['payment',(p,w,post)=>voucher(p,w,'payment',post)]]){
    console.log('Testing',width,kind);await fn(p,width,width===1366);
   }
    if(width===1366){
     const denied=await p.evaluate(()=>{
      const original=currentUser;window.currentUser={id:'PARENT712',role:'guardian',active:true};
      try{return [()=>SchoolErp.invoiceForm(),()=>SchoolErp.purchaseForm(),()=>SchoolFinance.open('receipt'),()=>SchoolFinance.open('payment')].every(action=>{try{action();return false;}catch{return true;}});}
      finally{window.currentUser=original;}
     });verify('Financial document entry denies a guardian on all four forms',denied);
    }
    result.widths.push(width);}
   catch(e){await p.screenshot({path:path.join(out,'failed.png')});fs.writeFileSync(path.join(out,'failed.html'),await p.content());throw e;}
   finally{await p.close();}
  }
  assert.deepEqual(result.errors,[]);result.ok=true;
 }finally{await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));}
}
module.exports={fixture,runtime,coreFiles};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
