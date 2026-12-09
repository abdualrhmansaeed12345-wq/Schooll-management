'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {fixture}=require('../UserOperations713/fixtures.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const source=name=>fs.readFileSync(path.join(raw,name+'.js'),'utf8');
const worker=['operation-delta250','operation-batch305','local-year-sync316','sync-merge','sync-ack317','local-save-parts403','local-baseline428','sync-endpoint','background-sync349'].map(source).join('\n');
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:820}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route('https://school715.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl"><body class="sd-admin-active ho-dashboard-open"><div id="shellView"><aside id="drawer"><nav></nav></aside><main id="content"></main></div><nav id="v12TopTabs"></nav></body></html>'}));
  await page.goto('https://school715.test/');
  await page.evaluate(({data,worker})=>{
   window.db=data;window.currentUser=data.users[0];window.__schoolBackgroundProtocol368=1;window.__schoolBackgroundWorkerSource349=worker;
   window.closeDrawer=()=>{};window.toast=()=>{};window.saveDb=()=>true;window.paints=0;
   window.SchoolDesign={applyPalette(){window.paints++;}};
   window.__workspaceEpoch='synthetic-715';
   window.go=key=>{document.body.classList.remove('ho-dashboard-open');document.getElementById('content').textContent=key;};
  },{data:fixture(),worker});
  for(const name of ['financial-year326-core','portal-core','workspace-core','erp-core','office','appearance','navigation','navigation-redesign','background-sync349','admin-auto-sync'])await page.addScriptTag({content:source(name)});
  await page.addStyleTag({path:path.join(raw,'school-home-overview.css')});
  const result=await page.evaluate(async()=>{
   SchoolNavigation.render(document.querySelector('#drawer nav'));
   const drawer=document.getElementById('drawer'),homeFill=getComputedStyle(drawer).backgroundImage;
   db.grades=Array.from({length:40000},(_,i)=>({id:'QA-'+i,studentId:'S'+(i%1800),yearId:'2026',classId:'C'+(i%12),grade:i%101}));
   const link=drawer.querySelector('[data-sn-route="invoices"]');
   if(!link)throw Error('Fixture lacks authorized invoice navigation');
   async function withNavigation(work){
    let pending=true,opened=false;const task=work().finally(()=>{pending=false;});
    await new Promise(resolve=>setTimeout(()=>{
     document.getElementById('content').textContent='';link.click();
     opened=pending&&document.getElementById('content').textContent==='invoices';resolve();
    },0));
    return {opened,value:await task};
   }
   const saved=await withNavigation(()=>SchoolBackgroundSync349.packet370({database:db}));
   const remote={...db,grades:db.grades.slice()};remote.grades[0]={...remote.grades[0],grade:43};
   const received=await withNavigation(()=>SchoolBackgroundSync349.receive400(db,db,remote));
   const sectionFill=getComputedStyle(drawer).backgroundImage;
   SchoolAppearance.openPersonal();const form=document.getElementById('apAppearance'),picker=document.getElementById('apAccent');
   const before=window.paints;for(let i=0;i<80;i++){picker.value='#'+(0x224400+i).toString(16);form.dispatchEvent(new Event('input'));}
   await new Promise(requestAnimationFrame);const previews=window.paints-before;
   form.requestSubmit();
   return {width:innerWidth,rows:db.grades.length,saveOpened:saved.opened,receiveOpened:received.opened,
    wrote:!!saved.value.payload,received:received.value?.merged?.ok===true&&received.value.merged.database.grades[0].grade===43,homeFill,sectionFill,previews,last:currentUser.appearance?.accent};
  });
  assert.deepEqual(errors,[]);assert.equal(result.saveOpened,true);assert.equal(result.receiveOpened,true);
  assert.ok(result.wrote&&result.received);assert.notEqual(result.homeFill,'none');assert.equal(result.homeFill,result.sectionFill);
  assert.equal(result.previews,1);assert.equal(result.last,'#22444f');console.log(JSON.stringify(result));
 }finally{await page.close();}
}
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});try{for(const width of [390,1366])await check(browser,width);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
