'use strict';
// Full application and password login. Model the already restored local view,
// without writing a school database or contacting a real synchronization site.
// The bridge emulates page and media reads, not native storage throughput.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const S=require('../Stability730/support.cjs');
function restored(){
 const n=6000,gen='LOCAL-NAV-TEST',pages=new Map(),today=SchoolPortalCore.today(db);
 const yearId=SchoolAcademicCore.year(db)?.id||db.settings.academicYearId;
 const photo='data:image/png;base64,'+btoa(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJv0AAAAASUVORK5CYII=')+'\0'.repeat(Math.ceil(300*1024*1024*.75/n)));
 // Re-use a padded test image. Only the logical size is 300 MiB.
 const source=db.students.slice(),stats={pages:{},blobs:0};
 let seq=0;
 Object.assign(window,{__schoolLazyBlobs723:true,__schoolLazyRecords725:true,__schoolUiGeneration313:gen,readStats768:stats});
 function records(name,count,create){
  const parts=[];
  for(let start=0;start<count;start+=128){
   const key=(++seq).toString(16).padStart(64,'0');parts.push(key);
   pages.set(key,[name,JSON.stringify(Array.from({length:Math.min(count-start,128)},(_,i)=>create(i+start)))]);
  }
  return SchoolLazyRecords725.fromMarker({$schoolLazyArray725:1,count,parts});
 }
 window.SchoolAppHost={readPage725(g,key){
  if(g!==gen)throw Error('Invalid page scope');
  const [name,text]=pages.get(key);stats.pages[name]=(stats.pages[name]||0)+1;return text;
 },readBlob723(g){if(g!==gen)throw Error('Invalid media scope');stats.blobs++;return photo;}};
 const sid=i=>'S'+(i%n+1);
 db.students=records('students',n,i=>({...source[i]||source[2],id:sid(i),name:'Student '+i,studentNo:'ID'+i,photo:{$schoolLazyBlob723:(i+1).toString(16).padStart(64,'a'),bytes:photo.length}}));
 db.enrollments=records('enrollments',n,i=>({id:'E'+i,studentId:sid(i),yearId,classId:i%2?'C1':'C2',status:'مسجل',active:true}));
 db.invoices=records('invoices',n,i=>({id:'INV'+i,studentId:sid(i),yearId,total:12000,paid:0,items:[],status:'open'}));
 db.payments=records('payments',n,i=>({id:'PAY'+i,studentId:sid(i),yearId,amount:100,invoiceId:'INV'+i}));
 db.v12.operationLedger=records('ledger',30000,i=>({id:'H'+i,actorId:'ADM',at:'2026-10-01',action:'synthetic',note:'x'.repeat(256)}));
 db.attendance=records('attendance',30000,i=>({id:'ATT'+i,studentId:sid(i),yearId,classId:'C1',date:i<5?today:'2000-01-01',status:i===3?'absent':'present',note:'x'.repeat(80)}));
 return {students:n,logicalBytes:n*photo.length};
}
async function run(browser,width,previous){
 const p=await browser.newPage({viewport:{width,height:820},hasTouch:width<700});
 try{
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',route=>{
   const url=route.request().url(),file=S.resolveAsset(url);
   if(file){
    const dir=previous||process.env.SCHOOL_NAV_RAW,alt=dir&&path.join(dir,path.relative(S.raw,file));
    return route.fulfill({path:alt&&fs.existsSync(alt)?alt:file});
   }
   if(url===S.endpoint&&S.readOnlyHealthRequest({url,method:route.request().method(),body:route.request().postData()}))return route.fulfill({json:{ok:true}});
   return route.abort();
  });
  const h=S.school();
  await p.addInitScript(({db,installationId})=>{
   localStorage.setItem('school.workspace.official-locked.v1','1');
   localStorage.setItem('school.official234.school.management.full.v1',JSON.stringify(db));
   localStorage.setItem('school.official234.school.v1393.installation.id',installationId);
  },{db:h.db,installationId:h.installationId});
  await p.goto(S.origin+'/',{waitUntil:'load',timeout:90000});
  await p.locator('#spLoginSubmit').waitFor({state:'visible'});
  await p.evaluate(S.establishApprovedBaseline);
  for(const [name,value] of Object.entries({Username:h.credentials.username,SchoolCode:h.credentials.schoolId,Password:h.credentials.password}))
   await p.locator('#spLogin'+name).fill(value);
  await p.locator('#spLoginSubmit').click();
  await p.waitForFunction(()=>window.currentUser?.id==='ADM'&&document.querySelector('#content .sr-home')&&!SchoolLogin.isBusy());
  await p.waitForTimeout(1200);
  const size=await p.evaluate(restored);
  assert.ok(size.logicalBytes>=300*1024*1024);
  const metrics={},screen={};
  for(const route of ['students','feesHubV15','academicHub293','settingsHub293','dashboard']){
   const result=await p.evaluate(async route=>{
    const before=readStats768.blobs,start=performance.now();go(route);
    const syncMs=Math.round(performance.now()-start);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const frameMs=Math.round(performance.now()-start);
    await new Promise(resolve=>setTimeout(resolve,110));
    return {title:document.getElementById('headerTitle').textContent,syncMs,frameMs,blobs:readStats768.blobs-before};
   },route);
   const section=S.sections.find(x=>x.route===route);assert.match(result.title,new RegExp(section.title));
   delete result.title;metrics[route]=result;
   if(route==='feesHubV15')screen.finance=await p.locator('.fc-body').innerText();
   if(route==='students'){
    screen.students=await p.locator('#sm292Results tbody .sm292-name').allTextContents();
    assert.equal(await p.locator('#sm292Results tbody tr').count(),width<700?20:50);
    if(!previous){
     assert.equal(await p.locator('.sm292-summary').evaluate(el=>el.open),false);
     assert.ok(result.blobs<(width<700?20:50));
     const last=p.locator('#sm292Results tbody tr').last();
     await last.scrollIntoViewIfNeeded();await last.locator('img').waitFor({state:'attached'});
     await p.waitForFunction(()=>document.querySelector('#sm292Results tbody tr:last-child img')?.naturalWidth===1);
    }
   }
  }
  await p.waitForFunction(()=>document.querySelector('[data-sr-home-bind="present"]')?.textContent==='4');
  await p.waitForFunction(()=>document.querySelector('[data-sr-home-bind="students"]')?.textContent==='6,000');
  screen.dashboard=await p.locator('[data-sr-home-bind]').allTextContents();
  const checks=await p.evaluate(()=>{
   const before=readStats768.pages.attendance;
   go('settingsHub293');go('dashboard');go('reportsV1393R');
   return {before,dirty:['attendance','students','invoices','payments','enrollments'].some(k=>SchoolLazyRecords725.state(db[k]).dirtyPages.length)};
  });
  await p.waitForTimeout(120);
  assert.equal(checks.dirty,false);
  if(!previous){
   assert.ok(checks.before<=Math.ceil(30000/128),'attendance re-read');
   assert.equal(await p.evaluate(()=>readStats768.pages.attendance),checks.before,'stale task kept reading');
   assert.ok(await p.locator('.r292-page').count());
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,previous:!!previous,...size,metrics,attendancePages:checks.before}));
  return screen;
 }finally{await p.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const width of [1366,390]){
  const baseline=process.env.SCHOOL_NAV_PREVIOUS&&await run(browser,width,process.env.SCHOOL_NAV_PREVIOUS);
  const current=await run(browser,width);
  if(baseline)assert.deepEqual(current,baseline,'visible records and financial amounts changed');
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
