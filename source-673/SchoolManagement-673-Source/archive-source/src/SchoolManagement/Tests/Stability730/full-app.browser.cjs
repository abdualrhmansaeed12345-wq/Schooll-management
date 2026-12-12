'use strict';
// Actual index.html, script order, authentication, permissions and validation.
// Only local fixture storage, its explicit previously approved baseline and
// the two identified I/O boundaries are synthetic. No native host, successful
// server response or operation ACK is invented.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const S=require('./support.cjs');
const out=path.resolve(process.env.SCHOOL_BROWSER_OUTPUT||'artifacts/Stability730');
const maxAction=Number(process.env.SCHOOL_NAV_BUDGET_MS||5000);
const maxTask=Number(process.env.SCHOOL_LONG_TASK_BUDGET_MS||3000);
const widths=(process.env.SCHOOL_BROWSER_WIDTHS||'390,1366').split(',').map(Number);
assert(widths.length&&widths.every(x=>Number.isInteger(x)&&x>=320));
assert(Number.isFinite(maxAction)&&maxAction>0&&Number.isFinite(maxTask)&&maxTask>0);
fs.mkdirSync(out,{recursive:true});

// Serialized by Playwright; do not close over Node values.
function initialize(data){
 if(window.top&&window.top!==window)return;
 if(sessionStorage.getItem('stability730-seeded'))throw Error('Unexpected document reload during production navigation');
 sessionStorage.setItem('stability730-seeded','1');
 const nativeSet=Storage.prototype.setItem,nativeRemove=Storage.prototype.removeItem;
 nativeSet.call(localStorage,'school.workspace.official-locked.v1','1');
 nativeSet.call(localStorage,'school.official234.school.management.full.v1',JSON.stringify(data.db));
 nativeSet.call(localStorage,'school.official234.school.v1393.installation.id',data.installationId);
 const qa=window.__qa730={phase:'startup',longTasks:[],heartbeatGaps:[],writes:[],saveCalls:[],renders:0,events:[],rejections:[]};
 function record(kind,key,size){qa.writes.push({kind,key:String(key),size,at:performance.now(),phase:qa.phase});}
 // Before entry-bootstrap: its original writer calls this observer with the
 // REAL scoped key. UI preference writes remain visible in the evidence.
 Storage.prototype.setItem=function(key,value){if(this===localStorage)record('set',key,String(value).length);return Reflect.apply(nativeSet,this,[key,value]);};
 Storage.prototype.removeItem=function(key){if(this===localStorage)record('remove',key,0);return Reflect.apply(nativeRemove,this,[key]);};
 window.addEventListener('unhandledrejection',e=>qa.rejections.push({phase:qa.phase,error:String(e.reason?.stack||e.reason)}));
 document.addEventListener('school-sync-state',e=>qa.events.push({at:performance.now(),phase:qa.phase,statePhase:e.detail?.phase}));
 if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
  qa.longTaskSupported=true;
  new PerformanceObserver(list=>{for(const e of list.getEntries())qa.longTasks.push({at:e.startTime,duration:e.duration,phase:qa.phase});}).observe({type:'longtask',buffered:true});
 }
 let last=performance.now();setInterval(()=>{const now=performance.now(),gap=now-last;last=now;if(gap>200)qa.heartbeatGaps.push({at:now-gap,duration:gap,phase:qa.phase});},50);
 document.addEventListener('DOMContentLoaded',()=>{const content=document.getElementById('content');if(content)new MutationObserver(()=>qa.renders++).observe(content,{childList:true});});
}
async function settled(page){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.waitForTimeout(150); // Include deferred decorators and observer turns.
}
async function action(page,report,label,perform,verify){
 const before=await page.evaluate(label=>{__qa730.phase=label;return {at:performance.now(),writes:__qa730.writes.length,calls:__qa730.saveCalls.length,renders:__qa730.renders};},label);
 const item={label};report.actions.push(item);
 try{
  await perform();if(verify)await verify();await settled(page);
  Object.assign(item,await page.evaluate(before=>({elapsed:performance.now()-before.at,title:document.getElementById('headerTitle')?.textContent,renderCount:__qa730.renders-before.renders,storageWrites:__qa730.writes.slice(before.writes),saveCalls:__qa730.saveCalls.slice(before.calls),saveRejected:/لم تُحفظ العملية|استغرق التحقق من العملية وقتًا طويلًا/.test(document.body.innerText)}),before));
  item.databaseWrites=item.storageWrites.filter(x=>x.key.endsWith('school.management.full.v1'));
  assert(item.elapsed<=maxAction,`${label}: ${Math.round(item.elapsed)} ms exceeds ${maxAction} ms navigation budget`);
  assert.equal(item.saveRejected,false,label+': unexpected save rejection');
  assert.deepEqual(item.databaseWrites,[],label+': unexpected persisted school write');assert.deepEqual(item.saveCalls,[],label+': navigation invoked a school save');
 }catch(error){item.failure=error.message;throw error;}
}
async function drawerRoute(page,report,section,label=section.route){
 await action(page,report,'route:'+label,async()=>{
  if(!await page.locator('#drawer').evaluate(el=>el.classList.contains('open'))){
   const more=page.locator('#v12TopTabs [data-sr-more]:visible');
   if(await more.count())await more.first().click();
   else await page.locator('button[onclick="toggleDrawer()"]:visible').first().click();
  }
  await page.locator('#drawer.open').waitFor({state:'visible'});
  const button=page.locator('#drawer [data-sn-route="'+section.route+'"]');
  assert.equal(await button.count(),1,'Expected exactly one authorized menu entry: '+section.route);
  const details=button.locator('xpath=ancestor::details[1]');
  if(await details.count()&&!await details.evaluate(el=>el.open))await details.locator(':scope > summary').click();
  await button.click();
 },async()=>{
  await page.waitForFunction(({title,selector})=>new RegExp(title).test(document.getElementById('headerTitle')?.textContent||'')&&(!selector||!!document.querySelector('#content '+selector)),section);
  await page.waitForFunction(()=>!document.getElementById('drawer').classList.contains('open')&&document.getElementById('drawerMask').classList.contains('hidden'));
  const content=await page.locator('#content').innerText();
  assert(content.trim().length>20,section.route+': no actual screen content');
  assert(!/غير مصرح|ليست لديك صلاحية|هذه الشاشة غير متاحة/.test(content),section.route+': denied/fallback screen');
 });
 assert(report.actions.at(-1).renderCount>0,section.route+': route left old content mounted');
}
async function tabs(page,report,{label,selector,attribute,panel}){
 const choices=await page.locator(selector).evaluateAll((buttons,attribute)=>buttons.map(b=>({key:b.getAttribute(attribute),text:b.textContent.trim()})),attribute);
 assert(choices.length>=3,label+': expected real tab controls');
 assert.equal(new Set(choices.map(x=>x.key)).size,choices.length,label+': duplicate tab controls');
 for(let i=0;i<choices.length;i++){
  const choice=choices[i],target=page.locator(selector+'['+attribute+'="'+choice.key+'"]');
  await action(page,report,'tab:'+label+':'+choice.key,async()=>{
   assert.equal(await target.isVisible(),true,label+': the expected tab is hidden: '+choice.key);
   if(i%3===0)await target.click();
   else{await target.focus();await page.keyboard.press(i%3===1?'Enter':'Space');}
  },async()=>{
   await page.waitForFunction(({selector,attribute,key,panel})=>{
    const active=document.querySelector(selector+'['+attribute+'="'+key+'"]');
    if(!active||!active.classList.contains('active'))return false;
    const node=panel?document.querySelector(panel.replace('{key}',key)):document.getElementById('content');
    return !!node&&node.getClientRects().length>0&&getComputedStyle(node).display!=='none';
   },{selector,attribute,key:choice.key,panel});
   assert.equal(await page.locator(selector+'.active').count(),1,label+': multiple active tabs');
  });
  report.actions.at(-1).input=i%3===0?'pointer':i%3===1?'Enter':'Space';
 }
}
async function selectSections(page,report,label,selector,panel){
 const select=page.locator(selector),keys=await select.locator('option').evaluateAll(options=>options.map(o=>o.value));
 assert(keys.length>=3);assert.equal(new Set(keys).size,keys.length);
 for(const key of keys){
  await action(page,report,'section:'+label+':'+key,()=>select.selectOption(key),async()=>{
   if(key==='uniform'&&label==='inventory'){assert(await page.locator('.uw708').isVisible());await page.evaluate(()=>SchoolInventoryManagement292.open());}
   else{assert.equal(await select.inputValue(),key);assert(await page.locator(panel).isVisible());}
  });
 }
}
async function preservedData(page){
 return page.evaluate(()=>({
  students:db.students.map(x=>[x.id,x.classId,x.status]),enrollments:db.enrollments.map(x=>[x.id,x.studentId,x.classId,x.yearId,x.status]),
  userIds:db.users.map(x=>x.id),yearId:db.settings.academicYearId,school:db.settings.schoolCode,history:db.v12.operationLedger.map(x=>x.id),
  finance:JSON.stringify({invoices:db.invoices,payments:db.payments,expenses:db.expenses,financialVouchers:db.financialVouchers,journalEntries:db.v12.journalEntries,journalLines:db.v12.journalLines})
 }));
}
async function run(width){
 const report={synthetic:true,width,fullProductionDocument:true,localPasswordAuthenticationTested:false,serverDeviceAdmissionTested:false,androidNativeTested:false,budgets:{actionMs:maxAction,longTaskMs:maxTask},source:S.sourceManifest(),actions:[],errors:[],consoleErrors:[],requests:[],backgroundHealth:[],missingAssets:[],unexpectedRequests:[]};
 let browser,context,page,releaseNetwork,networkHolding=false,networkReleased=false;
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
  context=await browser.newContext({viewport:{width,height:850},locale:'ar',timezoneId:'Asia/Aden',serviceWorkers:'block'});
  await context.tracing.start({screenshots:true,snapshots:true,sources:true});
  page=await context.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',error=>report.errors.push(String(error.stack||error)));
  page.on('console',message=>{if(message.type()==='error')report.consoleErrors.push(message.text());});
  const networkGate=new Promise(resolve=>releaseNetwork=resolve);
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===S.origin&&url.pathname==='/qa-sync'){
    let requestedAction='';try{requestedAction=request.postDataJSON()?.action||url.searchParams.get('action')||'';}catch{}
    report.requests.push({method:request.method(),path:url.pathname,action:requestedAction,holding:networkHolding});
    if(!networkHolding&&S.readOnlyHealthRequest({url:request.url(),method:request.method(),body:request.postData()})){
     report.backgroundHealth.push({method:request.method(),path:url.pathname,action:requestedAction,status:400,code:'STABILITY730_HEALTH_BOUNDARY_STOP',operationsAcknowledged:0});
     return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({ok:false,code:'STABILITY730_HEALTH_BOUNDARY_STOP',message:'STABILITY730_HEALTH_BOUNDARY_STOP: intentional read-only health failure; no ACK.'})});
    }
    if(!networkHolding){report.unexpectedRequests.push(url.href);return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({ok:false,code:'UNEXPECTED_TEST_REQUEST',message:'No synthetic network operation was authorized.'})});}
    if(!networkReleased)await networkGate;
    return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({ok:false,code:'STABILITY730_BOUNDARY_STOP',message:'STABILITY730_BOUNDARY_STOP: intentional synthetic transport failure; no ACK.'})});
   }
   const file=S.resolveAsset(request.url());if(file)return route.fulfill({path:file});
   if(url.origin===S.origin)report.missingAssets.push(url.pathname);else report.unexpectedRequests.push(url.origin+url.pathname);
   return route.abort('blockedbyclient');
  });
  const fixture=S.school();
  await page.addInitScript(initialize,{db:fixture.db,installationId:fixture.installationId});
  await page.goto(S.origin+'/',{waitUntil:'load',timeout:90000});
  await page.locator('#spLoginSubmit').waitFor({state:'visible'});
  report.startup=await page.evaluate(()=>({title:document.title,school:db.settings.schoolCode,students:db.students.length,syntheticHistory:db.v12.operationLedger.filter(x=>String(x.id).startsWith('HISTORY-QA-')).length,locked:SchoolEntryIsolation.locked(),demo:SchoolEntryIsolation.demo,installation:SchoolOfflineData.installationId(),validation:SchoolLocalValidation512.state(),hasLogin:typeof SchoolLogin.login==='function'}));
  assert.equal(report.startup.students,S.STUDENTS,'Scoped fixture was not loaded');assert.equal(report.startup.syntheticHistory,S.HISTORY);
  assert.equal(report.startup.school,fixture.credentials.schoolId);assert.equal(report.startup.installation,fixture.installationId);
  assert.equal(report.startup.demo,false);assert.equal(report.startup.locked,true);assert.equal(report.startup.hasLogin,true);
  // Exercise the delayed accounting installer while typing. Restore the exact
  // fixture before establishing its authenticated baseline and performing edits.
  await page.evaluate(()=>{
    const original=db.invoices, settings=db.settings, flag='localRestoreAwaitingSyncSetup';
    const previous=Object.getOwnPropertyDescriptor(settings,flag);
    const rows=Array.from({length:12000},(_,i)=>({id:'LOGIN-QA-'+i}));
    let reads=0;
    settings[flag]=true;
    db.invoices=new Proxy(rows,{get(t,k,r){
      if(typeof k==='string'&&/^\d+$/.test(k))reads++;
      return Reflect.get(t,k,r);
    }});
    window.finishTyping766=()=>{
      db.invoices=original;
      if(previous)Object.defineProperty(settings,flag,previous);else delete settings[flag];
      return reads;
    };
  });
  for(const name of ['spLoginUsername','spLoginPassword']){
    const input=page.locator('#'+name);
    await input.fill('');await input.pressSequentially('Synthetic766',{delay:30});
    assert.equal(await input.inputValue(),'Synthetic766');
  }
  report.lockedInvoiceReads=await page.evaluate(()=>{const reads=finishTyping766();delete window.finishTyping766;return reads});
  assert.equal(report.lockedInvoiceReads,0,'The locked sign-in form scanned the ledger');
  await page.locator('#spLoginUsername').fill('');
  await page.locator('#spLoginPassword').fill('');
  report.baselineSetup=await page.evaluate(S.establishApprovedBaseline);
  // Actual login form and password verifier; never assign currentUser.
  await page.locator('#spLoginUsername').fill(fixture.credentials.username);
  await page.locator('#spLoginSchoolCode').fill(fixture.credentials.schoolId);
  await page.locator('#spLoginPassword').fill(fixture.credentials.password);
  await page.locator('#spLoginSubmit').click();
  await page.waitForFunction(()=>window.currentUser?.id==='ADM'&&!document.getElementById('shellView').classList.contains('hidden')&&!SchoolLogin.isBusy(),null,{timeout:60000});
  report.localPasswordAuthenticationTested=true;
  await page.waitForTimeout(1200);await settled(page);
  await page.waitForFunction(()=>document.querySelector('#content .sr-home')&&document.getElementById('headerTitle')?.textContent==='الرئيسية');
  report.initialDashboard={verified:true,source:'actual login route',repeatedRouteRenderRequired:false};
  assert.equal(await page.evaluate(()=>SchoolLocalValidation512.state().ready),true,'Real local validation did not initialize');
  await page.evaluate(()=>{
   for(const key of ['saveDb','schoolV8Persist','v139NativeSaveDatabase403']){
    const original=window[key];if(typeof original!=='function')continue;
    window[key]=new Proxy(original,{apply(fn,owner,args){__qa730.saveCalls.push({key,phase:__qa730.phase,at:performance.now()});return Reflect.apply(fn,owner,args);}});
   }
   __qa730.phase='navigation';
  });
  if(process.env.SCHOOL_CHECK_REPORT_CATALOG==='1'){
   const before=await preservedData(page);
   report.reportCatalog=await require('./report-catalog.cjs').checkCatalog(page);
   assert.deepEqual(await preservedData(page),before);
   assert.deepEqual(report.reportCatalog.filter(row=>!row.passed),[]);
   assert.deepEqual(report.errors,[]);
   report.passed=true;return;
  }
  const baseline=await preservedData(page);
  await action(page,report,'promotion:open',()=>page.evaluate(()=>window.go('promotionV12')),
   ()=>page.waitForFunction(()=>document.querySelectorAll('#content .v12-promo-check').length===10));
  await action(page,report,'promotion:search',()=>page.locator('#v266PromoSearch').fill('0006'),
   ()=>page.waitForFunction(()=>document.querySelectorAll('#content .v12-promo-check').length===1&&document.querySelector('.v12-promo-check')?.value==='S6'));
  await action(page,report,'promotion:class',()=>page.locator('#v12PromoFrom').selectOption('C1',{force:true}),
   ()=>page.waitForFunction(()=>document.getElementById('v12PromoFrom')?.value==='C1'&&document.querySelectorAll('.v12-promo-check').length===0));
  await action(page,report,'promotion:leave-search',async()=>{
   await page.evaluate(()=>{
    const input=document.getElementById('v266PromoSearch');input.value='0020';input.dispatchEvent(new Event('input',{bubbles:true}));
    window.go('students');
   });
   await page.locator('#sm292Search').waitFor({state:'visible'});
   await page.waitForTimeout(450);
  },()=>page.locator('#sm292Search').waitFor({state:'visible'}));
  assert.deepEqual(await preservedData(page),baseline);
  const catalog=await page.evaluate(()=>SchoolNavigation.catalog());report.authorizedCatalog=catalog;
  const groups=[...new Set(catalog.map(x=>x.group))];
  assert.deepEqual(groups.filter(group=>!S.sections.some(x=>x.group===group)),[],'Uncovered authorized department');
  for(const section of S.sectionVisits){
   assert(catalog.some(x=>x.group===section.group&&x.route===section.route),'Expected authorized route missing: '+section.route);
   await drawerRoute(page,report,section);
   if(section.route==='academicHub293')await tabs(page,report,{label:'academic',selector:'.ah-tabs [data-ah-tab]',attribute:'data-ah-tab',panel:'.ah-body'});
   if(section.route==='transportHubV16')await selectSections(page,report,'transport','[data-tm292-section]','.tm292-body');
   if(section.route==='booksInventoryHubV16')await selectSections(page,report,'inventory','[data-im292-section]','.im292-body');
   if(section.route==='feesHubV15'){
    await tabs(page,report,{label:'finance',selector:'.fc-tabs [data-fc-tab]',attribute:'data-fc-tab',panel:'.fc-body'});
    await action(page,report,'keyboard:finance-Home-End',async()=>{
     await page.locator('.fc-tabs [data-fc-tab].active').focus();await page.keyboard.press('Home');
     await page.waitForFunction(()=>document.querySelector('.fc-tabs [data-fc-tab]')?.classList.contains('active'));
     await page.keyboard.press('End');
    },()=>page.waitForFunction(()=>[...document.querySelectorAll('.fc-tabs [data-fc-tab]')].at(-1)?.classList.contains('active')));
   }
   await page.screenshot({path:path.join(out,'section-'+section.route+'-'+width+'.png'),fullPage:false});
  }
  report.coveredDepartments=groups;
  await drawerRoute(page,report,S.sections.find(x=>x.route==='students'),'student-profile');
  await action(page,report,'student:open-profile',async()=>{
   const search=page.locator('#sm292Search');await search.fill('Synthetic pupil1');await search.press('Enter');
   await page.locator('[data-sm292="profile"][data-id="S1"]').first().click();
  },()=>page.locator('.sm292-profile').waitFor({state:'visible'}));
  await tabs(page,report,{label:'student-profile',selector:'.sm292-tabs [data-sm292-tab]',attribute:'data-sm292-tab',panel:'#sm292Tab'});
  await drawerRoute(page,report,S.sections.find(x=>x.route==='usersV8'),'account-form');
  await action(page,report,'account:open-draft',()=>page.locator('[data-v30-users-nav="new"]').click(),()=>page.locator('.v30-user-form').waitFor({state:'visible'}));
  assert.equal(await page.locator('#ofRole').inputValue(),'employee','New account fixture must start in its real default role');
  assert.equal(await page.locator('[data-v30-user-tab="finance"]').isHidden(),true,'The default employee draft should hide financial account controls');
  await action(page,report,'account:select-financial-role',()=>page.locator('#ofRole').selectOption('accountant'),()=>page.locator('[data-v30-user-tab="finance"]').waitFor({state:'visible'}));
  await tabs(page,report,{label:'account-draft',selector:'.v30-user-form .v30-user-tabs [data-v30-user-tab]',attribute:'data-v30-user-tab',panel:'[data-v30-user-panel="{key}"].is-active'});
  await action(page,report,'account:close-draft',async()=>{
   const dialog=page.locator('#erpDialog').filter({has:page.locator('.v30-user-form')}),close=dialog.locator('[data-erp="close"]');
   assert.equal(await dialog.count(),1,'Expected the actual account draft dialog');
   assert.equal(await close.count(),1,'Expected one actual ERP close control, retained by the × decorator');
   await close.click();
  },async()=>{await page.locator('#erpDialog').waitFor({state:'detached'});assert.equal(await page.locator('.v30-user-form').count(),0);});
  await drawerRoute(page,report,S.syncSection);
  assert.deepEqual(await preservedData(page),baseline,'Read navigation changed identities, history or financial records');

  // Real commit coordinator, held at its caller-owned persistence boundary.
  // Reject after navigation; never fabricate a durable acknowledgement.
  await page.evaluate(()=>{
   __qa730.phase='pending-local-commit';__qa730.commit={entered:false,settled:false};
   const held=new Promise((_,reject)=>__qa730.rejectCommit=()=>reject(Error('STABILITY730_LOCAL_BOUNDARY_STOP')));
   __qa730.commitPromise=SchoolAutoSync.commitLocal327(()=>{__qa730.commit.entered=true;return held;}).then(()=>{__qa730.commit.settled=true;__qa730.commit.unexpectedSuccess=true;},error=>{__qa730.commit.settled=true;__qa730.commit.error=String(error.message);__qa730.commit.code=error.code;});
  });
  await page.waitForFunction(()=>__qa730.commit.entered&&!__qa730.commit.settled);
  await drawerRoute(page,report,S.sections[1],'while-local-commit-pending');
  assert.equal(await page.evaluate(()=>__qa730.commit.settled),false,'Commit was no longer pending during navigation');
  await page.evaluate(async()=>{__qa730.rejectCommit();await __qa730.commitPromise;});
  report.localCommit=await page.evaluate(()=>__qa730.commit);
  assert.equal(report.localCommit.code,'LOCAL_SAVE_FAILED');assert.equal(report.localCommit.unexpectedSuccess,undefined);

  // run(true) retains normal guards and preparation. Require a REAL request
  // at our HTTP boundary plus running=true while routes are switched.
  await drawerRoute(page,report,S.sections[0],'before-sync');networkHolding=true;
  await page.evaluate(()=>{__qa730.phase='pending-sync';__qa730.sync={settled:false};__qa730.syncPromise=SchoolAutoSync.run(true).then(result=>{__qa730.sync.settled=true;__qa730.sync.result=result;},error=>{__qa730.sync.settled=true;__qa730.sync.error=String(error.message);});});
  const limit=Date.now()+30000;while(!report.requests.some(x=>x.holding)&&Date.now()<limit)await page.waitForTimeout(100);
  assert(report.requests.some(x=>x.holding),'Real sync never reached HTTP boundary; inspect guards/fixture rather than bypassing them');
  assert.equal(await page.evaluate(()=>SchoolAutoSync.state().running&&!__qa730.sync.settled),true,'Sync did not remain pending');
  await drawerRoute(page,report,S.sections[1],'while-sync-pending');
  await action(page,report,'registration:pending',()=>page.evaluate(()=>window.go('yearRegistration292')),
   ()=>page.locator('#yr292Search').waitFor({state:'visible'}));
  await action(page,report,'registration:search-pending',()=>page.locator('#yr292Search').fill('0006'),
   ()=>page.waitForFunction(()=>document.querySelector('.yr292-row')||document.querySelector('[data-yr292-suggest]')));
  await drawerRoute(page,report,S.sections.find(x=>x.route==='academicHub293'),'academic-while-sync-pending');
  await action(page,report,'academic:overview-pending',()=>page.locator('[data-ah-tab="overview"]').click(),
   ()=>page.locator('.ah-metrics').waitFor({state:'visible'}));
  await drawerRoute(page,report,S.sections.find(x=>x.route==='reportsV1393R'),'while-sync-pending');
  assert.equal(await page.evaluate(()=>SchoolAutoSync.state().running&&!__qa730.sync.settled),true);
  networkReleased=true;releaseNetwork();
  await page.waitForFunction(()=>__qa730.sync.settled,null,{timeout:45000});
  report.sync=await page.evaluate(()=>({...__qa730.sync,running:SchoolAutoSync.state().running,lastError:SchoolAutoSync.state().lastError}));
  assert.notEqual(report.sync.result,true,'Deliberate failed transport was treated as success');assert.equal(report.sync.running,false);
  await drawerRoute(page,report,S.sections[0],'after-sync-failure');
  assert.deepEqual(await preservedData(page),baseline,'Pending/rejected boundary changed identities, history or financial records');
  report.trace=await page.evaluate(()=>{const {commitPromise,syncPromise,rejectCommit,...trace}=__qa730;return trace;});
  assert.equal(report.trace.longTaskSupported,true,'Chromium long-task observation is required');
  const measured=report.trace.longTasks.filter(x=>x.phase!=='startup');
  report.performance={longTaskCount:measured.length,maxLongTaskMs:Math.max(0,...measured.map(x=>x.duration)),maxHeartbeatGapMs:Math.max(0,...report.trace.heartbeatGaps.filter(x=>x.phase!=='startup').map(x=>x.duration))};
  assert(report.performance.maxLongTaskMs<=maxTask,'Main-thread task exceeds '+maxTask+' ms');
  const readPhase=phase=>!['startup','pending-local-commit','pending-sync'].includes(phase);
  assert.deepEqual(report.trace.writes.filter(x=>readPhase(x.phase)&&x.key.endsWith(S.DB_KEY)),[],'A deferred navigation write occurred between measured actions');
  assert.deepEqual(report.trace.saveCalls.filter(x=>readPhase(x.phase)),[],'A deferred navigation save occurred between measured actions');
  assert.deepEqual(report.errors,[],'Uncaught browser errors');assert.deepEqual(report.trace.rejections,[],'Unhandled promise rejections');
  assert.deepEqual(report.missingAssets,[],'Production document referenced missing assets');assert.deepEqual(report.unexpectedRequests,[],'Unplanned network traffic');
  // Preserve all console errors; allow only the known intentional HTTP failure.
  assert.deepEqual(report.consoleErrors.filter(x=>!x.includes('STABILITY730_BOUNDARY_STOP')&&!/Failed to load resource: the server responded with a status of 400/.test(x)),[],'Unexpected console errors');
  report.passed=true;
 }catch(error){report.failure=String(error.stack||error);if(page)try{report.trace=await page.evaluate(()=>{const {commitPromise,syncPromise,rejectCommit,...trace}=window.__qa730||{};return trace;});report.body=await page.locator('body').innerText({timeout:3000});await page.screenshot({path:path.join(out,'failure-'+width+'.png'),timeout:5000});}catch{}throw error;}
 finally{
  networkReleased=true;releaseNetwork?.();
  if(context)try{await context.tracing.stop({path:path.join(out,'trace-'+width+'.zip')});}catch(error){report.traceSaveError=String(error);}
  fs.writeFileSync(path.join(out,'full-app-'+width+'.json'),JSON.stringify(report,null,2));await browser?.close();
 }
}
(async()=>{let failed=false;for(const width of widths)try{await run(width);console.log('PASS Stability730 width='+width);}catch(error){failed=true;console.error('FAIL Stability730 width='+width+'\n'+error.stack);}process.exitCode=failed?1:0;})().catch(error=>{console.error(error);process.exitCode=1;});
