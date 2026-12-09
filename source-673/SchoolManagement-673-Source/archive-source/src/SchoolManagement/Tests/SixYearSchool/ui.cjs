'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),stream=require('node:stream'),assert=require('node:assert/strict');
const {pipeline}=require('node:stream/promises');
const {history,equal}=require('./inspect-history.cjs');
const nativeSave=require('./native-save.cjs');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const raw=path.resolve(__dirname,'../../Resources/Raw');
async function main() {
 const [restored,credentialFile,out]=process.argv.slice(2),creds=JSON.parse(fs.readFileSync(credentialFile)),proof=JSON.parse(fs.readFileSync(path.join(restored,'recovery-context.json')));
 assert(/^[0-9a-f]{32}$/.test(proof.scope));fs.mkdirSync(out,{recursive:true});
 // Match MainPage's embedded-template transformation. Chunked HTTP script fetches
 // would initialize the packaged WebView in a different order.
 const html=fs.readFileSync(path.join(raw,'index.html'),'utf8')
  .replace(/<link rel="stylesheet" href="([A-Za-z0-9_.-]+[.]css)">/g,(_,name)=>'<style>'+fs.readFileSync(path.join(raw,name),'utf8')+'</style>')
  .replace(/<script src="([A-Za-z0-9_.-]+[.]js)"><\/script>/g,(_,name)=>'<script>'+fs.readFileSync(path.join(raw,name),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>');
 const at=html.toLowerCase().indexOf('<head>')+6;
 const fields={__schoolNativeHost:true,__schoolPortalNativeHost:true,__schoolNativeMaxSnapshotBytes412:536870912,__workspaceSchool:proof.schoolId,
  __schoolNativeSaveGzip335:true,__schoolNativeSaveParts403:true,__schoolNativeSaveJournal408:true,__schoolNativeSaveJournal648:true,
  __schoolNativeJournalPayload650:true,__schoolNativeBaseline428:true,__schoolNativeOfficeBaseline447:true,__schoolNativeMultiSchool489:true,
  __workspaceSchoolReady:true,__workspaceOfficialLocked:true,__workspaceDemo:false,__workspaceEpoch:'qa-recovered',
  __schoolRecoveryScope406:proof.scope,__schoolDisasterRecovery574:proof.schoolId};
 const project=fs.readFileSync(path.resolve(raw,'../../SchoolManagement.Mobile.csproj'),'utf8');
 fields.__schoolClientBuild=project.match(/<ApplicationVersion>(\d+)<\/ApplicationVersion>/)[1];
 fields.__schoolClientVersion=project.match(/<ApplicationDisplayVersion>([\d.]+)<\/ApplicationDisplayVersion>/)[1];
 const nativeSeed=path.join(restored,'startup-seed.json');
 fields.__schoolUiGeneration313=require('node:crypto').randomUUID().replace(/-/g,'');
 if(fs.existsSync(nativeSeed)){
  const seed=JSON.parse(fs.readFileSync(nativeSeed,'utf8'));
  assert.equal(seed.receipt.schoolId,proof.schoolId);
  fields.__schoolStartupSeed447={...seed,documentGeneration447:fields.__schoolUiGeneration313};
 }
 fields.__schoolDeferredRecovery575=proof.deferredRecovery||'';
 // A local SQLite bridge is optional. Only committed native receipts can acknowledge a save.
 const workerNames=['operation-delta250','geography-catalog534','operation-batch305','local-year-sync316','sync-merge','sync-ack317','local-save-parts403','local-baseline428','sync-endpoint','background-sync349'];
 const worker=workerNames.map(n=>fs.readFileSync(path.join(raw,n+'.js'),'utf8')).join('\n');
 const bootstrap='<script>window.__schoolBackgroundProtocol368=1;window.__schoolBackgroundWorkerSource349='+JSON.stringify(worker).replace(/</g,'\\u003c')+';Object.assign(window,'+JSON.stringify(fields)+');window.__qaHostCommands=[];window.SchoolAppHost={postMessage(command){window.__qaHostCommands.push(String(command).slice(0,180).split("?")[0]);}};'+(process.env.SCHOOL_QA_NATIVE_WRITER?'('+nativeSave.attach.toString()+')();':'')+'</script>';
 const server=http.createServer(async(req,res)=>{
  try{
   const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1);
   if(!name||name==='index.html'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.write(html.slice(0,at)+bootstrap+'<script id="school-startup-data401" type="application/json">');
    const escape=new stream.Transform({decodeStrings:false,transform(chunk,_,cb){cb(null,chunk.replace(/</g,'\\u003c'));}});
    await pipeline(fs.createReadStream(path.join(restored,'restored-for-ui.json'),{encoding:'utf8'}),escape,res,{end:false});
    res.end('</script>'+html.slice(at));return;
   }
   if(!/^[a-zA-Z0-9_.-]+$/.test(name)||!fs.existsSync(path.join(raw,name))){res.writeHead(404);res.end();return;}
   res.writeHead(200,{'Content-Type':name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'application/octet-stream'});
   await pipeline(fs.createReadStream(path.join(raw,name)),res);
  }catch{res.destroy();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const root='http://127.0.0.1:'+server.address().port;
 let browser,page;
 try {
  const heapMiB=Number(process.env.SCHOOL_QA_BROWSER_HEAP_MIB||3000);
  assert(Number.isInteger(heapMiB)&&heapMiB>=512&&heapMiB<=8192,'Unsupported browser test heap size');
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage','--js-flags=--max-old-space-size='+heapMiB+' --optimize-for-size']});
  page=await browser.newPage({viewport:{width:1280,height:850}});const errors=[];
  const writes=process.env.SCHOOL_QA_NATIVE_WRITER?await nativeSave.connect(page,process.env.SCHOOL_QA_NATIVE_WRITER,process.env.SCHOOL_QA_NATIVE_STORE||restored,out):null;
  page.on('pageerror',e=>{if(errors.length<6){errors.push(e.message.slice(0,230));console.error('Browser error '+e.message.slice(0,150));}});
  await page.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===root?r.continue():r.abort());
  await page.goto(root,{waitUntil:'load',timeout:300000});
  const user=page.locator('#spLoginUsername'),password=page.locator('#spLoginPassword'),submit=page.locator('#spLoginSubmit');
  await user.waitFor({state:'visible',timeout:120000});
  await page.waitForFunction(()=>typeof window.SchoolLogin?.login==='function'&&typeof window.SchoolV1393Revision?.login==='function'&&window.db?.settings?.localRestoreAwaitingSyncSetup===true,null,{timeout:75000});
  if(fields.__schoolStartupSeed447)assert.equal(await page.evaluate(()=>window.v139EnsureStartup447()),true,'SQLite startup manifest was rejected');
  const field=page.locator('#spLoginSchoolCode');if(await field.isVisible()&&await field.isEditable())await field.fill(proof.schoolId);
  await page.waitForFunction(()=>document.getElementById('spLoginForm')?.dataset.loginBound==='true'&&!window.SchoolLogin.isBusy(),null,{timeout:30000});
  await user.fill(creds.Username);await password.fill(creds.Password);
  const valuesMatch=await user.inputValue()===creds.Username&&await password.inputValue()===creds.Password;
  assert(valuesMatch,'Entered login fields changed before submit');
  await submit.click({timeout:60000});
  await page.waitForFunction(user=>window.currentUser?.username===user&&!document.getElementById('shellView')?.classList.contains('hidden'),creds.Username,{timeout:120000});
  const summary=await page.evaluate(()=>({user:window.currentUser.username,school:window.db.settings.schoolCode,years:window.db.years.length,
   students:window.db.students.length,enrollments:window.db.enrollments.length,attachments:window.db.studentAttachments292.length,accounts:window.db.users.length,
   mainVisible:!document.getElementById('shellView').classList.contains('hidden')}));
  assert.equal(summary.school,proof.schoolId);assert.equal(summary.user,creds.Username);assert(summary.mainVisible);
  console.log(JSON.stringify({summary,errors}));
  await page.screenshot({path:path.join(out,'signed-in.png'),timeout:90000,animations:'disabled'});
  const inspectHistory=()=>page.evaluate('('+history.toString()+')(window.db)');
  const checkHistory=process.argv.includes('--history'),before=checkHistory?await inspectHistory():null;
  if(before)fs.writeFileSync(path.join(out,'history-before.json'),JSON.stringify(before,null,2));
  if(process.argv.includes('--survey'))await require('./navigation.cjs').survey(page,out,{tabs:process.argv.includes('--tabs')});
  if(writes){
   await page.waitForFunction(()=>window.__schoolNativeSaveFailed||window.__schoolNativeSaveAck?.ok&&window.__schoolNativeSaveAck.current&&!window.__schoolNativeSavePending,null,{timeout:360000});
   const ack=await page.evaluate(()=>window.__schoolNativeSaveAck);
   assert(ack?.ok&&ack.current&&writes.some(v=>v.generation===ack.generation),'Missing successful SQLite save: '+String(ack?.message||''));
  }
  if(process.env.SCHOOL_QA_INVENTORY_CODE){
   assert(writes,'The inventory form needs real SQLite receipts.');
   await require('./inventory-form.cjs').createUnit(page,out,process.env.SCHOOL_QA_INVENTORY_CODE);
  }
  if(before){
   const after=await inspectHistory();fs.writeFileSync(path.join(out,'history-after.json'),JSON.stringify(after,null,2));equal(before,after);
  }
  console.log(JSON.stringify({screenshot:true,visibleManager:await page.evaluate(()=>window.currentUser?.username)}));
 }catch(error){
  if(page){try{const state=await page.evaluate(()=>({ready:!!window.db,students:window.db?.students?.length,school:window.db?.settings?.schoolCode,login:document.getElementById('spLoginError')?.textContent||document.getElementById('loginError')?.textContent,forms:[...document.querySelectorAll('input:not([type=hidden])')].slice(0,12).map(e=>e.id),readyState:document.readyState,commands:window.__qaHostCommands?.slice(0,8),portalAPI:typeof window.SchoolLogin?.login,loginAPI:typeof window.SchoolV1393Revision?.login,entered:document.getElementById('spLoginSchoolCode')?.value,locked:window.SchoolEntryIsolation?.locked?.(),scope:window.__schoolRecoveryScope406?.length,formBound:!!document.getElementById('spLoginSubmit')?.onclick,hasUser:!!document.getElementById('spLoginUsername')?.value,hasPass:!!document.getElementById('spLoginPassword')?.value,loggedUser:window.currentUser?.username||'',loginLegacy:document.getElementById('loginError')?.textContent,scripts:[...document.scripts].slice(-4).map(s=>s.src.split('/').pop()||s.id),visible:document.body.innerText.slice(0,200)}));console.error(JSON.stringify(state));await page.screenshot({path:path.join(out,'login-state.png'),timeout:10000});}catch{}}
  throw error;
 }finally{if(browser)await browser.close();server.closeAllConnections();server.close();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
