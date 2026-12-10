'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {fixture}=require('../UserOperations713/fixtures.cjs');
const app=process.env.SCHOOL_TEST_APP||path.resolve(__dirname,'../..');
const raw=path.join(app,'Resources/Raw');
async function check(width){
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});
 try{
  const page=await browser.newPage({viewport:{width,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://school714.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl"><head><meta charset="utf-8"></head><body><div id="shellView"><div id="drawer"><nav></nav></div><main id="content"></main></div><nav id="v12TopTabs"></nav></body></html>'}));
  await page.goto('https://school714.test/');
  await page.evaluate(db=>{
   window.db=db;window.currentUser=db.users[0];
   window.toast=()=>{};window.closeDrawer=()=>{};
   const bottom=['dashboard','students','invoices','financeV8','expenses','bookPurchases','reportsV1393R','inventory'];
   db.settings.dashboardLayout={bottomTabs:bottom,desktopBottomTabs:bottom};
  },fixture());
  for(const script of ['financial-year326-core','portal-core','workspace-core','erp-core','office','appearance','navigation','navigation-redesign'])
   await page.addScriptTag({content:fs.readFileSync(path.join(raw,script+'.js'),'utf8')});
  const result=await page.evaluate(()=>{
   const nav=document.querySelector('#drawer nav'),bar=document.getElementById('v12TopTabs'),shell=document.getElementById('shellView');
   const manager=db.users[0],accountant={...db.users.find(u=>u.id==='CASH713'),role:'accountant',active:true,blockedUntil:'',forcePasswordChange:false};
   const routes=()=>[...nav.querySelectorAll('[data-sn-route]')].map(b=>b.dataset.snRoute);
   const tabs=()=>[...bar.querySelectorAll('[data-sr-route]')].map(b=>b.dataset.srRoute);
   const draw=()=>{SchoolNavigation.render(nav);window.dispatchEvent(new Event('resize'));};
   let reads=0,checks=0;
   const realCatalog=SchoolNavigation.catalog,realCheck=SchoolOffice.permittedRoute;
   SchoolNavigation.catalog=function(){reads++;return realCatalog.apply(this,arguments);};
   SchoolOffice.permittedRoute=function(){checks++;return realCheck.apply(this,arguments);};
   window.currentUser=manager;draw();const adminRoutes=routes();
   window.currentUser=accountant;draw();const financeRoutes=routes(),financeTabs=tabs();
   const samples=[];let oneRead,oneCheck;for(let i=0;i<13;i++){
    reads=0;checks=0;const start=performance.now();for(let j=0;j<4;j++)draw();
    samples.push((performance.now()-start)/4);oneRead=reads/4;oneCheck=checks/4;
   }
   const cycle=()=>{window.currentUser=manager;draw();window.currentUser=accountant;draw();};
   const flip=[];for(let i=0;i<11;i++){const start=performance.now();cycle();flip.push(performance.now()-start);}
   const median=rows=>+rows.sort((a,b)=>a-b)[Math.floor(rows.length/2)].toFixed(2);
   // Apply two grants in the same department with the same total number of routes.
   let grant='invoices';window.SchoolRoleTemplates250={template:()=>true,allowedRoute:r=>r===grant};
   draw();const originalGrant=routes();grant='financeV8';draw();const updatedGrant=routes();
   delete window.SchoolRoleTemplates250;
   window.currentUser={id:'QA-P',role:'parent',username:'parent'};
   document.dispatchEvent(new Event('school:session'));
   const portal={sidebar:routes().length,buttons:tabs().length,hidden:bar.hidden};
   window.currentUser=null;shell.classList.add('hidden');reads=0;draw();
   const signedOut={reads,buttons:tabs().length,hidden:bar.hidden,sidebar:routes().length};
   window.currentUser=accountant;shell.classList.remove('hidden');draw();
   return {regularMs:median(samples),switchPairMs:median(flip),catalogReads:oneRead,routeChecks:oneCheck,
    adminRoutes,financeRoutes,financeTabs,originalGrant,updatedGrant,signedOut,portal,restored:tabs()};
  });
  assert.deepEqual(errors,[]);assert.ok(result.adminRoutes.length>result.financeRoutes.length);
  assert.ok(result.financeRoutes.includes('invoices')&&result.financeRoutes.includes('financeV8'));
  assert.ok(result.adminRoutes.some(r=>!result.financeRoutes.includes(r)));
  assert.equal(new Set(result.financeRoutes).size,result.financeRoutes.length);
  assert.deepEqual(result.restored,result.financeTabs);assert.equal(result.signedOut.hidden,true);
  if(!process.env.SCHOOL_MEASURE_BASE){
   assert.deepEqual(result.portal,{sidebar:0,buttons:0,hidden:true});
   assert.deepEqual(result.signedOut,{reads:0,buttons:0,hidden:true,sidebar:0});
   assert.equal(result.catalogReads,1);assert.ok(result.originalGrant.includes('invoices'));
   assert.ok(!result.updatedGrant.includes('invoices')&&result.updatedGrant.includes('financeV8'));
  }
  const {regularMs,switchPairMs,catalogReads,routeChecks,signedOut}=result;
  console.log(JSON.stringify({width,regularMs,switchPairMs,catalogReads,routeChecks,signedOut,adminRoutes:result.adminRoutes.length,accountantRoutes:result.financeRoutes.length}));
 }finally{await browser.close();}
}
(async()=>{for(const width of [390,1366])await check(width);})().catch(e=>{console.error(e);process.exitCode=1;});
