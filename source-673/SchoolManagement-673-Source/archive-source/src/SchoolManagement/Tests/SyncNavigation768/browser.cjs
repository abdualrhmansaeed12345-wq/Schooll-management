// Compare the actual worker and the foreground append path on synthetic data.
// The local commit is a stub. This is not a native disk or WAN benchmark.
'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const src=path.resolve(__dirname,'../..'),raw=process.env.SCHOOL_WORKER_CHECK_RAW||path.join(src,'Resources/Raw');
const names=[...fs.readFileSync(path.join(src,'MainPage.cs'),'utf8').match(/string\[\] workerAssets\s*=\s*\{([^}]+)\}/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]);
async function check(browser,desktop,alternate){
 const read=name=>fs.readFileSync(alternate&&fs.existsSync(path.join(alternate,name))?path.join(alternate,name):path.join(raw,name),'utf8');
 const page=await browser.newPage({viewport:desktop?{width:1280,height:800}:{width:360,height:780},hasTouch:!desktop});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://sync.invalid/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><button id="nav">Students</button><output></output>'}));
 await page.goto('https://sync.invalid/');
 await page.evaluate(({desktop,worker})=>Object.assign(window,{__schoolNativeHost:true,__schoolDesktopHost:desktop,__schoolBackgroundWorkerSource349:worker,__schoolBackgroundProtocol368:1})&&true,{desktop,worker:names.map(read).join('\n')});
 for(const file of ['operation-delta250','operation-batch305','local-year-sync316','sync-ack317','background-sync349','invoice-sync-repair303'])await page.addScriptTag({content:read(file+'.js')});
 const result=await page.evaluate(async()=>{
  const bg=SchoolBackgroundSync349,A=SchoolSyncAck317;
  if(!bg.planningAvailable368())throw Error('No Worker');
  const endpoint='https://sync.invalid/api',auth={schoolId:'SCH-STRESS768',userId:'U',deviceId:'D'};
  const data={settings:{schoolCode:auth.schoolId},students:Array.from({length:6000},(_,i)=>({id:'S'+i,name:'طالب '+i})),v12:{},transportAssignments:[],invoices:[]};
  const known={database:structuredClone(data),revision:5,signature:'test'};
  let commits=0;
  Object.assign(window,{db:data,currentUser:{role:'admin',id:'U'},__schoolNativeInstallationId:'D',
   SchoolAutoSync:{baseline:()=>known,waitForLocalWrites430:async()=>{},commitLocal327:save=>save(),saveLocal370:async()=>{commits++;}},
   SchoolTransportManagement292Core:{audit(){throw Error('unexpected audit');}}});
  const history={...data,v12:{operationLedger:Array.from({length:120000},(_,i)=>({id:'L'+i,kind:'test'}))}};
  const start=performance.now();SchoolInvoiceSyncRepair303.repair(history,currentUser,history);const auditMs=performance.now()-start;
  data.students[0].photo='data:image/jpeg;base64,'+'a'.repeat(8*1024*1024);
  const j=await bg.journal368({endpoint,auth,known,target:data});
  const pending=j.operations.map(o=>[o.operationId,o.payloadHash]);
  if(pending.length<2)throw Error('expected fragmented upload');
  data._localSyncAck317=j;data.students[5].name='edited';
  const target=SchoolDelta250.uploadView719(data),wait=ms=>new Promise(r=>setTimeout(r,ms));
  let beats=0,longest=0,uiRuns=0;
  document.querySelector('button').onclick=()=>{document.querySelector('output').textContent=(++uiRuns%2)?'students':'finance';};
  const begin=performance.now();let last=begin;
  function sample(){
   const now=performance.now();longest=Math.max(longest,now-last);last=now;beats++;
   document.querySelector('button').click();
  }
  const timer=setInterval(sample,8);
  try{await A.appendIndependent326(j,endpoint,auth,known,target);}finally{clearInterval(timer);}
  const end=performance.now();longest=Math.max(longest,end-last);
  if(pending.some(([id,hash],i)=>j.operations[i].operationId!==id||j.operations[i].payloadHash!==hash)||
     j.operations.length!==pending.length+1||j.groups.at(-1).changes[0].after!=='edited'||commits!==1)throw Error('journal mismatch');
  await wait(5);bg.stop();
  return {auditMs:Math.round(auditMs),totalMs:Math.round(end-begin),maxGapMs:Math.round(longest),beats,uiRuns,pending:pending.length,commits};
 });
 await page.close();assert.deepEqual(errors,[]);assert.ok(result.uiRuns>0);assert.equal(result.beats,result.uiRuns);
 console.log(JSON.stringify({desktop,previous:!!alternate,...result}));
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const desktop of [true,false]){
  if(process.env.SCHOOL_SYNC_COMPARISON)await check(browser,desktop,process.env.SCHOOL_SYNC_COMPARISON);
  await check(browser,desktop);
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
