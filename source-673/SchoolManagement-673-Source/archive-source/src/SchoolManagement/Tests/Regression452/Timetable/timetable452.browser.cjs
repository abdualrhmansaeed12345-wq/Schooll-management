'use strict';
// Actual portal, tabs, family core and the application's CSS. Only synthetic
// projected records are used; external requests are blocked throughout.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {root,database,project}=require('./fixtures.cjs');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_MODULE||'playwright');
const raw=path.join(root,'Resources/Raw'),read=name=>fs.readFileSync(path.join(raw,name),'utf8');
const out=process.env.SCHOOL_QA452_OUTPUT||path.join(root,'artifacts/Regression452/TimetableBrowser');fs.mkdirSync(out,{recursive:true});
const html=read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'');
const css=[...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/gi)].map(([tag])=>{
 if(/^<style/i.test(tag))return tag.replace(/^<style\b[^>]*>|<\/style\s*>$/gi,'');
 const file=/href=["']([^"']+)["']/i.exec(tag)?.[1];assert(file&&!file.includes('..')&&!file.includes('://'));return read(file);
}).join('\n');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.SCHOOL_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox']});
 const result={syntheticOnly:true,productionTouched:false,browserVersion:browser.version(),cases:[],ok:false};
 try{
  for(const width of [390,1440])for(const userId of ['P1','U1']){
   const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1,hasTouch:width<600,isMobile:width<600}),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',route=>route.request().url()==='https://timetable452.test/'?route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}):route.abort());
   await page.goto('https://timetable452.test/');
   await page.setContent('<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style></head><body class="school-themed"><section id="shellView"><main id="content"></main></section></body></html>');
   const db=project(database(),userId);
   await page.evaluate(({db,userId})=>{window.db=db;window.currentUser=db.users.find(u=>u.id===userId);window.saveDb=()=>true;}, {db,userId});
   for(const file of ['financial-year326-core.js','erp-core.js','v60-core.js','portal-core.js','grade-policy-core.js','family-schedule-core.js','portal.js','portal-tabs.js'])await page.addScriptTag({content:read(file)});
   // Tabs installs after both production portal entry points are available.
   await page.waitForFunction(()=>window.SchoolPortal?.__portalTabsWrapped===true);
   await page.evaluate(()=>{window.SchoolPortal.setSelectedChild('S1');window.SchoolPortalTabs.restoreView250({page:'timetable',studentId:'S1'});});
   for(const route of ['tab','public','legacy']){
    if(route==='public')await page.evaluate(()=>window.SchoolPortal.show('timetable'));
    if(route==='legacy')await page.evaluate(()=>window.SchoolPortal.showLegacy('timetable'));
    const layout=await page.evaluate(()=>{
     const lessons=[...document.querySelectorAll('.pt-day-lessons article')],days=[...document.querySelectorAll('.pt-schedule-day')];
     return {lessonCount:lessons.length,visibleCount:lessons.filter(el=>el.checkVisibility()).length,openDays:days.filter(el=>el.open).length,dayNames:days.map(el=>el.querySelector('summary span').textContent),pageWidth:document.documentElement.scrollWidth,viewport:innerWidth,emptyNames:lessons.filter(el=>el.querySelector('small')?.textContent==='المعلم: —').length,lastLesson:lessons.at(-1)?.textContent};
    });
    assert.equal(layout.lessonCount,40,route);assert.equal(layout.visibleCount,40,route);assert.equal(layout.openDays,5,route);assert.equal(layout.dayNames[0],'السبت');assert.equal(layout.emptyNames,0);
    assert(layout.pageWidth<=layout.viewport+1,JSON.stringify(layout));assert.match(layout.lastLesson,/الحصة 8/);
    result.cases.push({width,userId,route,...layout});
   }
   await page.screenshot({path:path.join(out,'timetable-'+userId+'-'+width+'.png'),fullPage:true});
   await page.locator('.pt-day-lessons article').last().scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'timetable-end-'+userId+'-'+width+'.png')});
   assert.deepEqual(errors,[]);await page.close();
  }
  result.ok=true;fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
