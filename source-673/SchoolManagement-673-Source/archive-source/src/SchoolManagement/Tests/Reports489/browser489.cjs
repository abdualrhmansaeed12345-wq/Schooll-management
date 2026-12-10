'use strict';
// Isolated Chrome profile, synthetic records only, no external browser traffic.
const fs=require('fs'),path=require('path'),cp=require('child_process'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'artifacts/Update489/Browser489-'+Date.now()),profile=path.join(out,'profile'),raw=n=>fs.readFileSync(path.join(root,'Resources/Raw',n),'utf8');
assert(!fs.existsSync(out));fs.mkdirSync(out,{recursive:true});
const exe='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser=cp.spawn(exe,['--headless=new','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','about:blank'],{stdio:'ignore',windowsHide:true});
let socket,sessionId,sequence=0;const pending=new Map(),errors=[];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function send(method,params={},session=sessionId){const id=++sequence;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},45000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});socket.send(JSON.stringify({id,method,params,...session?{sessionId:session}:{}}));});}
async function run(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
(async()=>{try{
 let active=path.join(profile,'DevToolsActivePort');for(let n=0;n<80&&!fs.existsSync(active);n++){if(browser.exitCode!==null)throw Error('Chrome exited');await delay(250);}const port=Number(fs.readFileSync(active,'utf8').split('\n')[0]);const info=await(await fetch('http://127.0.0.1:'+port+'/json/version')).json();
 socket=new WebSocket(info.webSocketDebuggerUrl);await new Promise((r,j)=>{socket.addEventListener('open',r,{once:true});socket.addEventListener('error',j,{once:true});});
 socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);});
 const target=await send('Target.createTarget',{url:'about:blank'},null);sessionId=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true},null)).sessionId;
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Network.setBlockedURLs',{urls:['http://*','https://*']});fs.writeFileSync(path.join(out,'fixture.html'),'<!doctype html><body></body>');await send('Page.navigate',{url:'file:///'+path.join(out,'fixture.html').replaceAll('\\','/')});await delay(300);
 const index=raw('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'');
 const css=[...index.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/gi)].map(([tag])=>{if(/^<style/i.test(tag))return tag.replace(/^<style\b[^>]*>|<\/style\s*>$/gi,'');const f=/href=["']([^"']+)["']/i.exec(tag)?.[1];assert(f&&!f.includes('..')&&!f.includes('://'));return raw(f);}).join('\n');
 const report={syntheticOnly:true,productionTouched:false,browser:info.Browser,purchase:[],forms:[],images:null,errors,ok:false};
 for(const width of [390,1440]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:width<600});
  await run('document.open();document.write('+JSON.stringify('<!doctype html><html dir="rtl" lang="ar"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body class="school-themed"><main id="content"></main></body></html>')+');document.close();');
  const db=require('../UI451/fixtures.cjs').seed();db.students=[];db.enrollments=[];db.classes[0].gradeOrder=5;db.classes[0].order=5;db.classes[0].gender='boys';db.classes.push({...db.classes[0],id:'GIRLS',name:'الصف الخامس - بنات',gender:'girls'});
  db.schoolBooks=[{id:'MATH',classId:db.classes[0].id,subjectId:'UI451-MATH',name:'كتاب الرياضيات',lastPurchasePrice:1500,active:true},{id:'ARABIC',classId:'GIRLS',subjectId:'UI451-ARABIC',name:'كتاب اللغة العربية',lastPurchasePrice:1200,active:true}];db.schoolWarehouses=[{id:'W1',name:'المخزن الرئيسي',active:true}];db.financialAccounts=[{id:'C1',name:'الصندوق الرئيسي',type:'cash',active:true}];db.suppliers=[{id:'SUP',name:'مورد تجريبي',active:true}];db.settings.baseCurrency='YER';
  await run('window.db='+JSON.stringify(db)+';window.currentUser=db.users.find(u=>u.role==="admin");window.__qaSaved=0;window.saveDb=()=>{__qaSaved++;return true};window.toast=m=>window.__qaToast=m;window.SchoolErp={purchaseForm(){},modal(title,body,commit){document.getElementById("erpDialog")?.remove();const dialog=document.createElement("div");dialog.id="erpDialog";dialog.className="sw-dialog sw-page erp-doc-purchase";dialog.innerHTML="<section role=\\"dialog\\"><h2>"+title+"</h2><form id=\\"erpForm\\">"+body+"<button type=\\"submit\\">حفظ</button></form></section>";document.body.appendChild(dialog);window.__qaCommit=commit;document.getElementById("erpForm").onsubmit=e=>e.preventDefault();}};');
  for(const f of ['financial-year326-core.js','erp-core.js','purchase-grade415-core.js','purchase-payments-v34.js'])await run(raw(f));
  await run('window.__v34PurchaseForm();var grade487=document.getElementById("v34PurchaseGrade415");grade487.value=grade487.options[1].value;grade487.dispatchEvent(new Event("change",{bubbles:true}));');
  let result=await run('({autoDisabled:document.getElementById("v34FillGrade415").disabled,manualDisabled:document.getElementById("v34FillCatalog487").disabled})');assert(result.autoDisabled&&!result.manualDisabled);assert.equal(await run('document.querySelectorAll("[data-purchase357-field=quantity]").length'),2,'Grade selection inserts the catalog automatically');
  await run('document.getElementById("v34FillCatalog487").click()');
  const state=await run('({rows:[...document.querySelectorAll("[data-purchase357-field=quantity]")].map(e=>e.value),pageWidth:document.documentElement.scrollWidth,viewport:innerWidth,valid:document.getElementById("erpForm").checkValidity(),saved:__qaSaved})');assert.deepEqual(state.rows,['','']);assert.equal(state.valid,false);assert.equal(state.saved,0);assert(state.pageWidth<=state.viewport+1,JSON.stringify(state));
  await run('document.querySelectorAll("[data-purchase357-field=quantity]").forEach((e,i)=>{e.value=String((i+1)*10);e.dispatchEvent(new Event("input",{bubbles:true}))})');
  const after=await run('({qty:[...document.querySelectorAll("[data-purchase357-field=quantity]")].map(e=>e.value),saved:__qaSaved,summary:document.getElementById("v34PurchaseSummary").textContent,roster:document.getElementById("v34PurchaseRoster415").textContent})');assert.deepEqual(after.qty,['10','20']);assert.equal(after.saved,0);await run('document.getElementById("v34FillCatalog487").click()');assert.deepEqual(await run('[...document.querySelectorAll("[data-purchase357-field=quantity]")].map(e=>e.value)'),['10','20'],'Refreshing the catalog preserves entered quantities');
  const png=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(out,'purchase-'+width+'.png'),Buffer.from(png.data,'base64'));report.purchase.push({width,...state,after});
 }

 // Render the active financial forms with production core modules and UI wrappers.
 const modules=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8').match(/_sources = new\[\] \{([\s\S]*?)\}\s*\.Select/)[1].match(/"[^"]+"/g).map(x=>x.slice(1,-1));
 const uiNames=new Set(['finance-ui.js','erp.js','invoice-redesign.js','purchase-invoice-redesign.js','student-invoice-live-redesign.js','roles-finance-v30.js','purchase-payments-v34.js','invoice-paid-transport-v40.js','invoice-total-live-v41.js','invoice-display-v40.js','student-invoice-entry-v42.js','student-invoice-total-v43.js','student-invoice-unified-v47.js','finance-center-v54.js','android-invoice-student-picker-v65.js','financial-management292.js']);
 const uiFiles=[...raw('index.html').matchAll(/<script\s+src="([^"]+)"/g)].map(x=>x[1]).filter(x=>uiNames.has(x));
 for(const width of [390,1440]){
  const fresh=await send('Target.createTarget',{url:'about:blank'},null);sessionId=(await send('Target.attachToTarget',{targetId:fresh.targetId,flatten:true},null)).sessionId;
  await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Network.setBlockedURLs',{urls:['http://*','https://*']});await send('Page.navigate',{url:'file:///'+path.join(out,'fixture.html').replaceAll('\\','/')});await delay(200);
  await send('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:width<600});
  await run('document.open();document.write('+JSON.stringify('<!doctype html><html dir="rtl" lang="ar"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body class="school-themed"><main id="content"></main></body></html>')+');document.close();');
  const seed=require('../UI451/fixtures.cjs').seed('admin'),y=seed.years[0];
  Object.assign(y,{status:'active',start:'2026-09-01',end:'2027-08-31',financialYearId:'FY489'});
  seed.settings.baseCurrency='YER';seed.settings.academicBoundariesVersion=1;
  seed.financialYears=[{id:'FY489',name:'2026/2027',active:true,status:'active',start:'2026-09-01',end:'2027-08-31'}];
  seed.financialAccounts=[{id:'CASH489',name:'الصندوق الرئيسي',type:'cash',currency:'YER',active:true,openingBalance:100000}];
  seed.staff=[{id:'STAFF489',name:'موظف تجريبي',active:true}];
  seed.schoolBooks=[{id:'MATH489',classId:seed.classes[0].id,subjectId:'UI451-MATH',name:'كتاب الرياضيات',lastPurchasePrice:1500,active:true}];
  seed.schoolWarehouses=[{id:'W489',name:'المخزن الرئيسي',active:true}];seed.suppliers=[{id:'SUP489',name:'مورد تجريبي',active:true}];
  seed.invoices=[{id:'INV489',studentId:seed.students[0].id,classId:seed.classes[0].id,yearId:y.id,financialYearId:'FY489',number:'INV-489',date:'2026-11-04',total:50000,paid:0,currency:'YER',status:'posted',active:true,items:[]}];
  await run('window.db='+JSON.stringify(seed)+';window.currentUser=db.users.find(u=>u.role==="admin");window.__qaSaved=0;window.__qaToast="";window.saveDb=()=>{__qaSaved++;return true};window.toast=m=>window.__qaToast=m;window.closeModal=()=>{};window.setContent=(_t,h)=>document.getElementById("content").innerHTML=h;window.SchoolWorkspaceCore={admin:u=>u?.isFullAdmin===true};window.SchoolPortalCore={today:()=> "2026-11-04",can:()=>true,isPortal:()=>false};window.go=()=>{};');
  for(const module of modules){const file=path.join(root,'Resources/Raw',module+'.js'),fallback=path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',module+'.js');await run(fs.readFileSync(fs.existsSync(file)?file:fallback,'utf8'));}
  await run(raw('purchase-grade415-core.js'));
  await run('SchoolErpCore.init(db);SchoolAccountingV56Core.init(db);SchoolLedger250.init(db);SchoolFinancialManagement292Core.init(db);');
  for(const file of uiFiles)await run(raw(file));
  await delay(500);
  for(const [kind,call,essential] of [
   ['student','SchoolErp.invoiceForm()',['erpNumber','erpDate','erpClass','erpStudent']],
   ['purchase','window.__v34PurchaseForm()',['v34PurchaseGrade415']],
   ['receipt','SchoolFinance.open("receipt")',['sfNumber','sfDate','sfReceiptKind','sfAccount','sfAmount']],
   ['payment','SchoolFinance.open("payment")',['sfNumber','sfDate','sfPaymentKind','sfAccount','sfAmount']]
  ]){
   await run('document.getElementById("erpDialog")?.remove();document.getElementById("sfDialog")?.remove();'+call);await delay(250);
   if(kind==='student'){
    const chosen=await run('(async()=>{const cls=document.getElementById("erpClass");cls.value=db.classes[0].id;cls.dispatchEvent(new Event("change",{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,100));const button=document.querySelector(".v65-student-open");if(!button)throw Error("Missing visible student selector");button.click();const option=document.querySelector("[data-v65-student]");if(!option)throw Error("Student picker has no registered student");const expected=option.dataset.v65Student;option.click();return{expected,actual:document.getElementById("erpStudent").value,closed:!document.getElementById("invoiceStudentPicker")};})()');
    assert.equal(chosen.actual,chosen.expected);assert(chosen.closed);
   }
   const state=await run('(()=>{const root=document.getElementById("erpDialog")||document.getElementById("sfDialog");if(!root)throw Error("No financial dialog");const visible=[...root.querySelectorAll("input,select,textarea")].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden");return{form:root.id,width:innerWidth,pageWidth:document.documentElement.scrollWidth,controls:visible.length,visibleWithinViewport:visible.filter(e=>e.getBoundingClientRect().bottom<=innerHeight).length,essential:'+JSON.stringify(essential)+'.map(id=>({id,found:!!document.getElementById(id),visible:!!document.getElementById(id)?.getClientRects().length||(id==="erpStudent"&&!!document.querySelector(".v65-student-open")?.getClientRects().length)})),horizontalContainers:[...root.querySelectorAll("*")].filter(e=>e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX==="auto").length,saved:__qaSaved,toast:__qaToast};})()');
   assert(state.pageWidth<=state.width+1,kind+': page overflow '+JSON.stringify(state));assert(state.controls>0);assert(state.essential.every(x=>x.found&&x.visible),kind+': primary controls missing '+JSON.stringify(state));
   assert.equal(state.saved,0,'Opening a financial form must not create a transaction');
   const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(out,kind+'-'+width+'.png'),Buffer.from(shot.data,'base64'));report.forms.push({kind,...state});
  }
 }

 await run(raw('attachment-compression326.js'));
 const online=raw('online-registration-ui275.js');await run('(function(w){'+online.slice(online.indexOf('function proofMime('),online.indexOf('function cacheProof('))+'window.__qaFileProof=fileProof;})(window)');
 report.images=await run('(async()=>{const c=document.createElement("canvas");c.width=c.height=900;const g=c.getContext("2d"),p=g.createImageData(900,900);let s=487;for(let i=0;i<p.data.length;i+=4){s=(Math.imul(s,1664525)+1013904223)>>>0;p.data[i]=s&255;p.data[i+1]=(s>>>8)&255;p.data[i+2]=(s>>>16)&255;p.data[i+3]=255;}g.putImageData(p,0,0);const b=await new Promise(r=>c.toBlob(r,"image/png")),f=new File([b],"large.png",{type:"image/png"}),proof=await __qaFileProof(f);return{inputBytes:f.size,outputBytes:atob(proof.proofData.split(",")[1]).length,mime:proof.proofData.split(";")[0],proofId:proof.proofId};})()');assert(report.images.inputBytes>1500000);assert(report.images.outputBytes<=1500000);assert.equal(report.images.mime,'data:image/jpeg');assert.match(report.images.proofId,/^PROOF-[a-f0-9]{64}$/);
 await run('document.getElementById("erpDialog")?.remove();window.db.settings.schoolName="مدرسة اختبار التحديث";window.SchoolCertificateCore={profile:()=>({name:db.settings.schoolName,ministry:"وزارة التربية والتعليم",phone:"000000000",address:"عنوان تجريبي"})};');
 await run(raw('operations.js'));
 const reportHtml=await run('SchoolPrint.reportDocument476("كشف تجريبي","<table><thead><tr><th>البيان</th><th>المبلغ</th></tr></thead><tbody><tr><td>مبلغ محفوظ للاختبار</td><td>12,345.67</td></tr></tbody></table>")');
 fs.writeFileSync(path.join(out,'report.html'),reportHtml);
 await send('Page.setDocumentContent',{frameId:(await send('Page.getFrameTree')).frameTree.frame.id,html:reportHtml});
 const reportCheck=await run('({nameCount:(document.querySelector(".school-report-head476").textContent.match(/مدرسة اختبار التحديث/g)||[]).length,amount:document.body.textContent.includes("12,345.67")})');assert.equal(reportCheck.nameCount,1);assert(reportCheck.amount);report.reportHeader=reportCheck;
 const reportPng=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'report-header.png'),Buffer.from(reportPng.data,'base64'));
 assert.deepEqual(errors,[]);report.ok=true;fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{if(socket?.readyState===1){try{await send('Browser.close',{},null);}catch{}socket.close();}else if(browser.exitCode===null)browser.kill();}})().catch(e=>{fs.writeFileSync(path.join(out,'failure.txt'),e.stack);console.error(e);process.exitCode=1;});