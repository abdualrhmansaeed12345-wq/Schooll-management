'use strict';
// Read-only presentation instrumentation around one ordinary drawer logout.
// Uses the existing synthetic browser fixture. No native ACK/session callback
// is replaced, no navigation is intercepted, and no app source is modified.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {chromium} = require(process.env.SCHOOL_PLAYWRIGHT_PATH || 'playwright');
const root = process.env.GITHUB_WORKSPACE || '/workspace/scratch/bde607f2d735/work/newrepo734-source';
const app = path.join(root, 'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement');
const S = require(path.join(app, 'Tests/Stability730/support.cjs'));
const originalIndex = path.join(app,'Resources/Raw/index.html');
const indexOverride = process.env.SCHOOL_LOGOUT_INDEX_OVERRIDE ? path.resolve(process.env.SCHOOL_LOGOUT_INDEX_OVERRIDE) : null;
const servedIndex = indexOverride || originalIndex;
const out = path.resolve(process.env.SCHOOL_LOGOUT_OUTPUT || '/workspace/scratch/bde607f2d735/work/logout734-diagnostic/proof');
fs.mkdirSync(out, {recursive:true});
const fixture = S.school();
const secrets = [fixture.credentials.password, fixture.db.settings.syncToken,
                 fixture.db.settings.managerCredential375.credential].filter(Boolean);
const redact = value => secrets.reduce((text, secret) => text.split(secret).join('[synthetic credential]'), String(value));
const report = {format:1, syntheticBrowserOnly:true, nativeAndroidAcceptance:false,
  nativeDurableAckClaimed:false, nativeCallbacksOverridden:false, navigationIntercepted:false,
  applicationSourceOnDiskModified:false, servedIndexOverrideUsed:!!indexOverride,
  variant:process.env.SCHOOL_LOGOUT_VARIANT || (indexOverride?'patched-index':'original-index'),
  servedIndexSha256:crypto.createHash('sha256').update(fs.readFileSync(servedIndex)).digest('hex'),
  nativeObserverCapturedBeforeApplication:true,
  viewport:{width:720,height:1224}, deviceScaleFactor:1.5, logoutClicks:0,
  trace:[], observations:[], pageErrors:[], documentNavigations:[]};

function installObserver() {
  // Capture the platform observer before the app's observer throttle is loaded.
  // This only observes; the application's own MutationObserver remains intact.
  const NativeObserver = window.MutationObserver;
  const doc = String(performance.timeOrigin);
  let logoutSeen = false, last = '', sent = 0;
  function element(selector) {
    const el = document.querySelector(selector);
    if (!el) return {exists:false};
    const css = getComputedStyle(el), box = el.getBoundingClientRect();
    const ancestors = [];
    for (let n=el; n; n=n.parentElement) {
      if (n.hasAttribute('aria-hidden') || n.hidden || n.inert)
        ancestors.push({tag:n.tagName,id:n.id,ariaHidden:n.getAttribute('aria-hidden'),hidden:n.hidden,inert:n.inert});
    }
    return {exists:true,tag:el.tagName,id:el.id,className:String(el.className),
      inlineStyle:el.getAttribute('style'),ariaHidden:el.getAttribute('aria-hidden'),
      hidden:el.hidden,inert:el.inert,disabled:typeof el.disabled==='boolean'?el.disabled:null,
      display:css.display,visibility:css.visibility,opacity:css.opacity,pointerEvents:css.pointerEvents,
      contentVisibility:css.contentVisibility,ancestors,
      bounds:{left:box.left,top:box.top,right:box.right,bottom:box.bottom,width:box.width,height:box.height}};
  }
  function read() {
    const call = fn => {try{return typeof fn==='function'?fn():null;}catch(_){return 'read-error';}};
    return {document:doc,url:location.origin+location.pathname,readyState:document.readyState,
      htmlClass:document.documentElement?.className||'',bodyClass:document.body?.className||'',
      scroll:{x:scrollX,y:scrollY},currentUserPresent:!!window.currentUser,
      nativeHost:window.__schoolNativeHost===true,
      workspaceEpoch:String(window.__workspaceEpoch||'').slice(0,160),
      nativeDocumentEpoch:String(window.__schoolUiGeneration313||'').slice(0,160),
      presentationState:window.SchoolEntryPresentation731?.state??null,
      leaving:call(()=>window.SchoolWorkspaceEntry?.isLeaving?.()),
      loginBusy:call(()=>window.SchoolLogin?.isBusy?.()),
      elements:Object.fromEntries(['#loginView','#shellView','#spLoginForm','#spLoginUsername',
        '#spLoginPassword','#spLoginSubmit','#drawer','#entryPreparing731'].map(s=>[s,element(s)]))};
  }
  function record(reason, force=false) {
    if (sent>=600) return;
    const state=read(), signature=JSON.stringify(state);
    if (!force && signature===last) return;
    last=signature;sent++;
    console.debug('__SCHOOL_LOGOUT_TRACE734__'+JSON.stringify({reason,logoutSeen,
      milliseconds:Math.round(performance.now()),state}));
  }
  // Expose only the same read-only observation for the external diagnostic.
  window.__schoolReadLogoutPresentation734=read;
  document.addEventListener('click', event=>{
    const target=event.target?.closest?.('[data-sn-logout],[data-sn-relogin],#spLoginSubmit');
    if(!target)return;
    if(target.hasAttribute('data-sn-logout'))logoutSeen=true;
    record(target.hasAttribute('data-sn-logout')?'logout-click-capture':
      target.hasAttribute('data-sn-relogin')?'relogin-click-capture':'login-submit-capture',true);
  },true);
  addEventListener('beforeunload',()=>record('beforeunload',true));
  addEventListener('pagehide',()=>record('pagehide',true));
  function start() {
    record('observer-start',true);
    new NativeObserver(records=>{
      const login=document.getElementById('loginView'),shell=document.getElementById('shellView');
      if(records.some(r=>r.target===document.documentElement||r.target===document.body||
          r.target===login||r.target===shell||login?.contains(r.target)))record('presentation-mutation');
    }).observe(document.documentElement,{attributes:true,subtree:true,
      attributeFilter:['class','style','aria-hidden','hidden','inert']});
    setInterval(()=>record('presentation-poll'),250);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
}

async function axState(cdp) {
  const {root:documentNode}=await cdp.send('DOM.getDocument',{depth:0});
  const result={};
  for(const selector of ['#loginView','#shellView','#spLoginUsername','#spLoginPassword','#spLoginSubmit']){
    const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:documentNode.nodeId,selector});
    if(!nodeId){result[selector]={exists:false};continue;}
    const {node}=await cdp.send('DOM.describeNode',{nodeId});
    const {nodes}=await cdp.send('Accessibility.getPartialAXTree',{backendNodeId:node.backendNodeId,fetchRelatives:false});
    const actual=nodes.find(n=>n.backendDOMNodeId===node.backendNodeId);
    result[selector]=actual?{exists:true,ignored:actual.ignored,role:actual.role?.value||null,
      ignoredReasons:(actual.ignoredReasons||[]).map(r=>r.name)}:{exists:true,exposed:false};
    // Deliberately exclude AX values/names and all credential field values.
  }
  return result;
}

async function visit(page, route) {
  await page.getByRole('button',{name:'فتح القائمة',exact:true}).click();
  const button=page.locator('#drawer [data-sn-route="'+route+'"]');
  const group=button.locator('xpath=ancestor::details[1]');
  if(await group.count() && !await group.evaluate(el=>el.open))await group.locator(':scope > summary').click();
  await button.click();
  await page.waitForFunction(()=>!document.getElementById('drawer').classList.contains('open'));
  await page.waitForTimeout(250);
}

(async()=>{
  let browser,context,page,phase='launch-browser';
  try{
    browser=await chromium.launch({headless:true,args:['--no-sandbox']});
    context=await browser.newContext({viewport:report.viewport,deviceScaleFactor:1.5,locale:'ar',
      timezoneId:'Asia/Aden',serviceWorkers:'block',storageState:{cookies:[],origins:[{origin:S.origin,
        localStorage:[{name:'school.workspace.official-locked.v1',value:'1'},
          {name:'school.official234.school.management.full.v1',value:JSON.stringify(fixture.db)},
          {name:'school.official234.school.v1393.installation.id',value:fixture.installationId}]}]}});
    await context.addInitScript(installObserver);
    await context.route('**/*',async route=>{
      const asset=S.resolveAsset(route.request().url());
      if(asset)return route.fulfill({path:indexOverride && path.resolve(asset)===originalIndex ? indexOverride : asset});
      return route.fulfill({status:400,contentType:'application/json',
        body:JSON.stringify({ok:false,code:'SYNTHETIC_OFFLINE_NO_ACK'})});
    });
    page=await context.newPage();page.setDefaultTimeout(20000);
    page.on('console',message=>{const text=message.text();const prefix='__SCHOOL_LOGOUT_TRACE734__';
      if(!text.startsWith(prefix))return;
      try{report.trace.push({receivedAt:Date.now(),...JSON.parse(redact(text.slice(prefix.length)))});}catch(_){}
    });
    page.on('pageerror',error=>report.pageErrors.push(redact(error.message)));
    page.on('framenavigated',frame=>{if(frame===page.mainFrame()){
      const url=new URL(frame.url());report.documentNavigations.push({at:Date.now(),url:url.origin+url.pathname});
    }});
    phase='normal-browser-login';
    await page.goto(S.origin+'/',{waitUntil:'load',timeout:90000});
    await page.locator('#spLoginSubmit').waitFor({state:'visible'});
    report.fixtureBaseline=await page.evaluate(S.establishApprovedBaseline);
    await page.locator('#spLoginUsername').fill(fixture.credentials.username);
    await page.locator('#spLoginSchoolCode').fill(fixture.credentials.schoolId);
    await page.locator('#spLoginPassword').fill(fixture.credentials.password);
    await page.locator('#spLoginSubmit').click();
    await page.waitForFunction(()=>window.currentUser?.id==='ADM' &&
      !document.getElementById('shellView').classList.contains('hidden') && !SchoolLogin.isBusy(),null,{timeout:60000});
    await page.waitForTimeout(1300);
    phase='ordinary-five-route-navigation';
    for(const route of ['students','academicHub293','usersV8','reportsV1393R','syncTenantV12','dashboard'])
      await visit(page,route);
    const cdp=await context.newCDPSession(page);
    await cdp.send('Accessibility.enable');
    await page.getByRole('button',{name:'فتح القائمة',exact:true}).click();
    const logout=page.locator('#drawer [data-sn-logout]');
    if(await logout.count()!==1)throw Error('The observed drawer logout is not unique.');
    report.beforeLogout={state:await page.evaluate(()=>window.__schoolReadLogoutPresentation734()),ax:await axState(cdp)};
    await page.screenshot({path:path.join(out,'before-logout.png')});
    phase='one-normal-drawer-logout';
    report.logoutAt=Date.now();report.logoutClicks++;
    await logout.click();
    phase='observe-login-presentation';
    const deadline=report.logoutAt+120000;
    let polls=0;
    while(Date.now()<deadline){
      try{
        const state=await page.evaluate(()=>window.__schoolReadLogoutPresentation734());
        const ax=await axState(cdp);
        report.observations.push({elapsedMs:Date.now()-report.logoutAt,state,ax});
        if(!state.currentUserPresent && state.elements['#spLoginSubmit'].exists &&
            state.elements['#spLoginSubmit'].display!=='none' &&
            state.elements['#spLoginSubmit'].visibility==='visible' &&
            ax['#spLoginUsername']?.ignored===false && ax['#spLoginSubmit']?.ignored===false){
          report.ordinaryBrowserLogoutReachedAccessibleLogin=true;break;
        }
      }catch(error){report.observations.push({elapsedMs:Date.now()-report.logoutAt,readInterrupted:redact(error.message)});}
      polls++;await page.waitForTimeout(Math.min(polls<5?250:2000,Math.max(1,deadline-Date.now())));
    }
    await page.screenshot({path:path.join(out,'after-logout.png')});
    report.browserDocumentReloaded=report.documentNavigations.filter(row=>row.at>=report.logoutAt).length>0;
    report.sameDocumentLoggedOutAriaHiddenObserved=report.trace.some(row=>row.logoutSeen &&
      !row.state.currentUserPresent && row.state.elements['#loginView']?.ariaHidden==='true' &&
      !row.state.elements['#loginView']?.className.split(/\s+/).includes('hidden'));
    report.nativeMountedLogoutTested=false;
    report.diagnosticCompleted=true;
  }catch(error){report.failure={phase,name:error.name,message:redact(error.message)};process.exitCode=1;}
  finally{
    fs.writeFileSync(path.join(out,'LOGOUT_PRESENTATION734.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({diagnosticCompleted:!!report.diagnosticCompleted,logoutClicks:report.logoutClicks,
      browserDocumentReloaded:report.browserDocumentReloaded,
      sameDocumentLoggedOutAriaHiddenObserved:report.sameDocumentLoggedOutAriaHiddenObserved,
      accessibleLogin:report.ordinaryBrowserLogoutReachedAccessibleLogin||false,
      nativeMountedLogoutTested:false,failure:report.failure||null,traceRecords:report.trace.length}));
    if(context)await context.close();if(browser)await browser.close();
  }
})().catch(error=>{console.error(redact(error.message));process.exitCode=1;});
