'use strict';
// The complete production document and its real login, transport and admission
// chain. Only a synthetic school's storage and HTTP boundary are supplied.
// No native host, application/device receipt, live session or durable ACK is
// fabricated. Native readiness/authorization remain separate CI gates.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const S=require('../Stability730/support.cjs');
const out=path.resolve(process.env.SCHOOL_STARTUP731_OUTPUT||'artifacts/Startup731');
const widths=(process.env.SCHOOL_BROWSER_WIDTHS||'390,1366').split(',').map(Number);
assert(widths.length&&widths.every(x=>Number.isInteger(x)&&x>=320));fs.mkdirSync(out,{recursive:true});
function deferred(){let resolve;return{promise:new Promise(r=>resolve=r),resolve:()=>resolve()};}
async function bounded(promise,label,ms=30000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' did not reach its real boundary')),ms);})]);}finally{clearTimeout(timer);}}
function initialize(fixture){
 if(window.top!==window)return;
 localStorage.setItem('school.workspace.official-locked.v1','1');
 localStorage.setItem('school.official234.school.management.full.v1',JSON.stringify(fixture.db));
 localStorage.setItem('school.official234.school.v1393.installation.id',fixture.installationId);
 const qa=window.__startup731={heartbeats:0,bindings:0,formsAdded:0,formsRemoved:0,writes:[],rejections:[]};
 const NativeObserver=window.MutationObserver,attribute=Element.prototype.setAttribute,set=Storage.prototype.setItem;
 Element.prototype.setAttribute=function(name,value){if(this.id==='spLoginForm'&&name==='data-login-bound'&&value==='true')qa.bindings++;return Reflect.apply(attribute,this,[name,value]);};
 Storage.prototype.setItem=function(key,value){if(this===localStorage)qa.writes.push({key:String(key),size:String(value).length});return Reflect.apply(set,this,[key,value]);};
 const added=new WeakSet(),removed=new WeakSet();
 const forms=(nodes,seen)=>{let count=0;for(const node of nodes)if(node.nodeType===1){const list=[...(node.id==='spLoginForm'?[node]:[]),...node.querySelectorAll('#spLoginForm')];for(const form of list)if(!seen.has(form)){seen.add(form);count++;}}return count;};
 new NativeObserver(records=>{for(const record of records){qa.formsAdded+=forms(record.addedNodes,added);qa.formsRemoved+=forms(record.removedNodes,removed);}}).observe(document,{childList:true,subtree:true});
 setInterval(()=>qa.heartbeats++,50);
 window.addEventListener('unhandledrejection',e=>qa.rejections.push(String(e.reason?.stack||e.reason)));
}
async function stableFrame(page){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
async function run(width){
 const report={width,synthetic:true,fullProductionDocument:true,nativeHostTested:false,serverCryptographicAdmissionTested:false,source:S.sourceManifest(),checks:[],requests:[],errors:[],missingAssets:[],unexpectedRequests:[]};
 let browser,context,page;
 const styleStarted=deferred(),styleGate=deferred(),pageStarted=deferred(),pageGate=deferred();
 let mode='startup';
 const fixture=S.school();delete fixture.db.settings.managerCredential375;
 const user=fixture.db.users.find(x=>x.id==='ADM'),key='SYNTHETIC-DEVICE-KEY731',row={id:'STAGED-STUDENT731',name:'طالب من تنزيل مرحلي غير معتمد'},json=JSON.stringify(row);
 const approved={ok:true,schoolId:fixture.credentials.schoolId,schoolName:fixture.db.settings.schoolName,user,accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,scoped:false,revision:7,passwordOnlyLogin461Version:1,managerFirstDeviceKey499Version:1,managerCredential375Version:1,managerCredential375:'MG375-'+'a'.repeat(64),pagedBootstrap:{version:1,revision:7,metadata:{settings:{schoolCode:fixture.credentials.schoolId},users:[user],students:[],v12:{tenant:{schoolId:fixture.credentials.schoolId,revision:7}}},collections:[{path:['students'],count:1}]}};
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
  context=await browser.newContext({viewport:{width,height:850},locale:'ar',timezoneId:'Asia/Aden',serviceWorkers:'block'});
  await context.tracing.start({screenshots:true,snapshots:true,sources:true});page=await context.newPage();page.setDefaultTimeout(20000);
  page.on('pageerror',error=>report.errors.push(String(error.stack||error)));
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   const reply=(value,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(value)});
   if(url.href===S.endpoint){
    const packet=request.postDataJSON();report.requests.push({action:packet?.action,phase:mode});
    if(packet?.action==='health')return reply({ok:false,code:'STARTUP731_HEALTH_BOUNDARY',message:'Intentional read-only health stop; no operation ACK.'},400);
    if(packet?.action==='account_login'){
     assert.equal(packet.schoolId,fixture.credentials.schoolId);assert.equal(packet.username,fixture.credentials.username);assert.equal(packet.password,fixture.credentials.password);
     if(!packet.deviceKey680)return reply({ok:false,code:'PERSONAL_DEVICE_KEY_REQUIRED',message:'أدخل رمز اعتماد الجهاز.'},400);
     if(packet.deviceKey680!==key)return reply({ok:false,code:'PERSONAL_DEVICE_KEY_INVALID',message:'رمز اعتماد الجهاز غير صحيح.'},400);
     return reply(approved);
    }
    if(packet?.action==='admin_bootstrap_page'){
     assert.equal(packet.expectedRevision,7);pageStarted.resolve();if(mode==='cancel')await pageGate.promise;
     return reply({ok:true,schoolId:fixture.credentials.schoolId,revision:7,path:['students'],records:[{position:0,json,sha256:mode==='tamper'?'0'.repeat(64):createHash('sha256').update(json).digest('hex')}],hasMore:false,nextPosition:0});
    }
    // All browser scenarios stop before an accepted full download; a request
    // for this final check means the cancellation/hash guard did not hold.
    report.unexpectedRequests.push('Unexpected authenticated action '+packet?.action);
    return reply({ok:false,code:'UNEXPECTED_STARTUP731_REQUEST',message:'Unexpected synthetic request.'},400);
   }
   const file=S.resolveAsset(request.url());
   if(file){if(url.pathname==='/touch-compact-248.css'){styleStarted.resolve();await styleGate.promise;}return route.fulfill({path:file});}
   if(url.origin===S.origin)report.missingAssets.push(url.pathname);else report.unexpectedRequests.push(url.origin+url.pathname);
   return route.abort('blockedbyclient');
  });
  await page.addInitScript(initialize,fixture);
  const navigation=page.goto(S.origin+'/',{waitUntil:'load',timeout:90000});navigation.catch(()=>{});
  await bounded(styleStarted.promise,'Late production stylesheet');
  await page.locator('#spLoginForm').waitFor({state:'attached'});
  const preparing=await page.evaluate(()=>({state:window.SchoolEntryPresentation731?.state,formVisibility:getComputedStyle(document.getElementById('spLoginForm')).visibility,frameHasLayout:document.getElementById('entryPreparing731')?.getClientRects().length>0,forms:document.querySelectorAll('#spLoginForm').length,user:window.currentUser??null,charset:document.characterSet}));
  report.preparing={...preparing,evidence:'DOM and computed styles while the production stylesheet is withheld',paintVerified:false};
  assert.equal(preparing.state,'preparing');assert.equal(preparing.formVisibility,'hidden');assert.equal(preparing.frameHasLayout,true);assert.equal(preparing.forms,1);assert.equal(preparing.user,null);assert.equal(preparing.charset,'UTF-8');
  // A pending render-blocking stylesheet can prevent Chromium from producing
  // the frame awaited by Page.captureScreenshot. Retain the DOM/style proof
  // now; request a painted screenshot only after releasing the stylesheet.
  report.checks.push({name:'withheld stylesheet keeps the single login form hidden in the DOM',...report.preparing});
  styleGate.resolve();await navigation;await page.waitForFunction(()=>window.SchoolEntryPresentation731?.state==='ready');await stableFrame(page);
  const ready=await page.evaluate(()=>{const panel=document.getElementById('spLoginPanel'),actions=panel.querySelector('.sp-login-actions');window.__startup731Form=document.getElementById('spLoginForm');return{state:SchoolEntryPresentation731.state,forms:document.querySelectorAll('#spLoginForm').length,bound:__startup731Form.getAttribute('data-login-bound'),bindings:__startup731.bindings,formsAdded:__startup731.formsAdded,formsRemoved:__startup731.formsRemoved,visibility:getComputedStyle(__startup731Form).visibility,border:getComputedStyle(panel).borderTopWidth,radius:getComputedStyle(panel).borderTopLeftRadius,columns:getComputedStyle(actions).gridTemplateColumns.split(' ').length,frame:!!document.getElementById('entryPreparing731')};});
  assert.deepEqual({forms:ready.forms,bound:ready.bound,bindings:ready.bindings,formsAdded:ready.formsAdded,formsRemoved:ready.formsRemoved,visibility:ready.visibility,border:ready.border,radius:ready.radius,columns:ready.columns,frame:ready.frame},{forms:1,bound:'true',bindings:1,formsAdded:1,formsRemoved:0,visibility:'visible',border:'2px',radius:'23px',columns:2,frame:false});
  await page.waitForTimeout(800); // Include the existing 600 ms legacy installer.
  assert.equal(await page.evaluate(()=>document.getElementById('spLoginForm')===__startup731Form),true);
  await page.screenshot({path:path.join(out,'login-ready-'+width+'.png'),fullPage:true});report.checks.push({name:'one bound form with final production style',...ready});
  report.baselineSetup=await page.evaluate(S.establishApprovedBaseline);
  await page.evaluate(()=>{window.__startup731Original=window.db;__startup731.original=JSON.stringify(db);__startup731.writeStart=__startup731.writes.length;});
  async function loginWithKey(value){
   await page.locator('#spLoginUsername').fill(fixture.credentials.username);await page.locator('#spLoginSchoolCode').fill(fixture.credentials.schoolId);await page.locator('#spLoginPassword').fill(fixture.credentials.password);await page.locator('#spLoginSubmit').click();
   const dialog=page.locator('dialog:visible').filter({has:page.locator('input[name="key"]')});await dialog.waitFor();assert.equal(await page.locator('#adminAccountHome').count(),0,'Key entry is not authorization');
   await dialog.locator('input[name="key"]').fill(value);await dialog.locator('button[type="submit"]').click();
  }
  async function preserved(label){const result=await page.evaluate(()=>({sameRoot:db===__startup731Original,sameBytes:JSON.stringify(db)===__startup731.original,user:window.currentUser??null,persisted:__startup731.writes.slice(__startup731.writeStart).filter(x=>x.key.endsWith('school.management.full.v1'))}));assert.equal(result.sameRoot,true,label);assert.equal(result.sameBytes,true,label);assert.equal(result.user,null,label);assert.deepEqual(result.persisted,[],label);return result;}
  mode='wrong-key';await loginWithKey('INCORRECT-SYNTHETIC731');await page.waitForFunction(()=>!SchoolLogin.isBusy());assert.equal(await page.locator('#adminAccountHome').count(),0);assert.match(await page.locator('#spLoginError').textContent(),/غير صحيح/);report.checks.push({name:'wrong key retains the login and original workspace',...await preserved('wrong key')});
  mode='cancel';await loginWithKey(key);await bounded(pageStarted.promise,'Actual bootstrap page');await page.locator('#adminAccountHome').waitFor({state:'visible'});
  const staged=await page.evaluate(()=>({title:document.querySelector('#adminAccountHome h1')?.textContent,departments:document.querySelectorAll('#aalDashboard609 nav button').length,allDisabled:Array.from(document.querySelectorAll('#aalDashboard609 nav button')).every(x=>x.disabled),phase:SchoolAdminSchoolLink.state().phase,liveAuthorized:SchoolAdminSchoolLink.state().syncAuthorized,loginVisibility:getComputedStyle(document.getElementById('loginView')).visibility,heartbeat:__startup731.heartbeats}));
  assert.match(staged.title,/الرئيسية/);assert.equal(staged.departments,6);assert.equal(staged.allDisabled,true);assert.equal(staged.phase,'loading');assert.equal(staged.liveAuthorized,false);assert.equal(staged.loginVisibility,'hidden');await preserved('in-flight authenticated staging');
  await page.waitForTimeout(250);assert((await page.evaluate(()=>__startup731.heartbeats))-staged.heartbeat>=2,'UI remains responsive while the page is held');
  await page.screenshot({path:path.join(out,'authenticated-loading-'+width+'.png'),fullPage:true});report.checks.push({name:'explicit device proof reveals a responsive read-only main shell',...staged});
  await page.locator('#adminAccountHome [data-account-exit]').click();await page.waitForFunction(()=>!SchoolLogin.isBusy());assert.equal(await page.locator('#adminAccountHome').count(),0);pageGate.resolve();await page.waitForTimeout(100);await preserved('cancelled download late response');report.checks.push({name:'cancel returns immediately and discards late bytes',passed:true});
  mode='tamper';await loginWithKey(key);await page.waitForFunction(()=>!SchoolLogin.isBusy());assert.equal(await page.locator('#adminAccountHome').count(),0);assert.match(await page.locator('#spLoginError').textContent(),/بصم|متناسق|التحقق|صفحات/);await preserved('invalid downloaded record hash');report.checks.push({name:'tampered data never reaches adoption and recovers login',passed:true});
  assert.equal(report.requests.some(x=>x.action==='admin_bootstrap_check'),false);assert.deepEqual(report.errors,[]);assert.deepEqual(report.missingAssets,[]);assert.deepEqual(report.unexpectedRequests,[]);assert.deepEqual(await page.evaluate(()=>__startup731.rejections),[]);
  report.passed=true;
 }catch(error){report.passed=false;report.failure=String(error.stack||error);styleGate.resolve();if(page){report.failureCapture={afterStylesheetRelease:true,originalFailurePreserved:true};try{await page.screenshot({path:path.join(out,'failure-'+width+'.png'),fullPage:true});report.body=(await page.locator('body').innerText()).slice(-16000);}catch(capture){report.captureFailure=String(capture.message);}}throw error;
 }finally{styleGate.resolve();pageGate.resolve();fs.writeFileSync(path.join(out,'startup-'+width+'.json'),JSON.stringify(report,null,2));if(context)await context.tracing.stop({path:path.join(out,'trace-'+width+'.zip')}).catch(()=>{});await browser?.close();}
}
(async()=>{for(const width of widths)await run(width);console.log(JSON.stringify({passed:true,widths,output:out,nativeHostTested:false}));})().catch(error=>{console.error(error);process.exitCode=1;});
