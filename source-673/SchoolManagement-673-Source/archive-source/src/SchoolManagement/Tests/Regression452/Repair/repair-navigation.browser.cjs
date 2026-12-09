'use strict';
// Real repair/floor DOM code, synthetic records, no external requests or installed app.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../../..'),raw=path.join(root,'Resources/Raw'),out=process.env.SCHOOL_QA452_REPAIR_OUTPUT;
assert(out,'Explicit owned result directory required');fs.mkdirSync(out,{recursive:true});
const read=name=>fs.readFileSync(path.join(raw,name),'utf8');
const result={ok:false,syntheticOnly:true,productionTouched:false,viewports:[],checks:[]};
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.SCHOOL_CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});result.browserVersion=browser.version();try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:1000},isMobile:width<600,hasTouch:width<600});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.abort());
  await page.setContent('<!doctype html><html lang="ar" dir="rtl"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:15px Arial;margin:12px}*{box-sizing:border-box}#content{min-width:0}select{max-width:100%}.cfg-grid,.cfg-week{display:flex;flex-wrap:wrap;gap:8px}.cfg-grid label{display:grid;gap:4px}.table-wrap{overflow:auto}.table{width:100%}button,select{min-height:44px}pre{overflow-wrap:anywhere;white-space:pre-wrap}</style></head><body><main id="content"></main></body></html>');
  await page.addStyleTag({content:read('school-sync-center.css')});
  await page.evaluate(()=>{
   const admin={id:'ADMIN452',username:'admin',role:'admin',active:true};
   window.db={settings:{schoolCode:'SCH-REPAIR452',syncUrl:'https://repair452.invalid/api/sync',academicYearId:'Y452'},users:[admin],staff:[{id:'T1',name:'معلم تجريبي أول',active:true},{id:'T2',name:'معلم تجريبي ثان',active:true}],classes:[{id:'C1',name:'فصل أول',yearId:'Y452'},{id:'C2',name:'فصل ثان',yearId:'Y452'}],floorAssignments:[{id:'FLOOR-1',floor:'الدور الأول',staffId:'T1',classIds:['C1'],active:true,yearId:'Y452'},{id:'FLOOR-OLD',floor:'الدور القديم',staffId:'T1',classIds:['OLD-C'],active:true,yearId:'OLD-Y'}],v12:{}};
   window.currentUser=admin;window.__qaSaves=0;window.saveDb=()=>{window.__qaSaves++;return true;};window.toast=text=>window.__qaToast=text;
   window.setContent=(_title,html)=>document.getElementById('content').innerHTML=html;
   window.SchoolSyncProfileCore={config:d=>({endpoint:d.settings.syncUrl,schoolId:d.settings.schoolCode})};
   window.SchoolSetupCore={manager:u=>u?.role==='admin'};window.SchoolWorkspaceCore={admin:u=>u?.role==='admin'};
   window.SchoolSettings={show:section=>{if(section==='floors'){window.setContent('',window.SchoolFloorSupervisors.settingsHtml());window.SchoolFloorSupervisors.bindSettings();}else{window.__qaSection=section;window.setContent('','<input id="cfg_dayStart" value="07:30"><input id="cfg_lessonMinutes" value="40">');}}};
   window.SchoolSyncAck317={systemAdministrator461:()=>window.currentUser?.role==='admin'};
   const change={path:['floorAssignments',{id:'FLOOR-1'},'staffId'],beforeExists:true,before:'T2',afterExists:true,after:'T1'};
   window.db._localSyncAck317={operations:[{operationId:'OP452-FLOOR',entityType:'floorAssignments',entityId:'FLOOR-1',payloadHash:'synthetic-immutable-original',payload:{changes:[change]},status:'Rejected',lastError:{code:'DOMAIN_GUARD_NOT_PORTED',message:'Synthetic prior guard rejection'}}],groups:[{operationIds:['OP452-FLOOR'],changes:[change],completed:false}]};
  });
  for(const name of ['academic-year-scope326.js','floor-supervisors-v51.js','sync-issue415-core.js','school-sync-center.js'])await page.addScriptTag({content:read(name)});
  const opened=await page.evaluate(()=>window.SchoolSyncCenter.openRecord461('OP452-FLOOR'));
  assert.deepEqual(opened,{recordId:'FLOOR-1',table:'floorAssignments',opened:true});
  assert.equal(await page.locator('#floorAssignmentFloor').inputValue(),'الدور الأول');assert.equal(await page.locator('#floorAssignmentStaff').inputValue(),'T1');assert.equal(await page.locator('[data-floor-class="C1"]').isChecked(),true);assert.equal(await page.locator('[data-floor-class="C2"]').isChecked(),false);
  await page.locator('#floorAssignmentStaff').selectOption('T2');await page.locator('[data-floor-save]').click();
  await page.waitForSelector('#syncRepairContext461');
  assert.equal(await page.evaluate(()=>window.db.floorAssignments[0].staffId),'T2');assert.equal(await page.evaluate(()=>window.__qaSaves),1);
  assert.equal(await page.locator('#syncRepairContext461 [data-sync-action="repair461:OP452-FLOOR"]').count(),1);
  assert.equal(await page.locator('#syncRepairContext461 [data-sync-action="cancel-repair461:OP452-FLOOR"]').count(),1);
  const info=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,buttons:[...document.querySelectorAll('#syncRepairContext461 button')].map(b=>b.getBoundingClientRect().height),row:window.db._localSyncAck317.operations[0],otherYear:window.db.floorAssignments[1]}));
  assert(info.width<=info.viewport+1);assert(info.buttons.every(h=>h>=44));assert.equal(info.row.status,'Rejected');assert.equal(info.row.payload.changes[0].after,'T1','Opening/saving the form cannot rewrite the original payload');assert.equal(info.otherYear.yearId,'OLD-Y');
  await page.screenshot({path:path.join(out,'repair-after-save-'+width+'.png'),fullPage:true});
  await page.locator('[data-repair452-dismiss]').click();await page.evaluate(()=>window.setContent('','<p>صفحة أخرى</p>'));await page.waitForTimeout(20);assert.equal(await page.locator('#syncRepairContext461').count(),0);
  await page.evaluate(()=>window.SchoolSyncCenter.openRecord461('OP452-FLOOR'));await page.evaluate(()=>{window.currentUser={id:'OTHER',role:'teacher'};document.dispatchEvent(new CustomEvent('school:session'));});assert.equal(await page.locator('#syncRepairContext461').count(),0);
  assert.equal(await page.evaluate(async()=>{try{await window.SchoolSyncCenter.openRecord461('OP452-FLOOR');return false;}catch{return true;}}),true);
  await page.evaluate(()=>{window.currentUser=window.db.users[0];window.db._localSyncAck317.operations[0].payload.changes=[{path:['settings','schoolDayStart'],afterExists:true,after:'07:30'}];window.db._localSyncAck317.groups[0].changes=window.db._localSyncAck317.operations[0].payload.changes;window.db.settings.schoolDayStart='07:30';});
  assert.equal((await page.evaluate(()=>window.SchoolSyncCenter.openRecord461('OP452-FLOOR'))).opened,true);assert.equal(await page.evaluate(()=>window.__qaSection),'calendar');assert.equal(await page.evaluate(()=>document.activeElement.id),'cfg_dayStart');
  await page.evaluate(()=>{window.db._localSyncAck317.operations[0].status='Acknowledged';document.dispatchEvent(new CustomEvent('school-sync-outbox317'));});assert.equal(await page.locator('#syncRepairContext461').count(),0);
  assert.equal(await page.evaluate(()=>{try{window.SchoolFloorSupervisors.edit('FLOOR-OLD');return false;}catch{return true;}}),true);
  assert.deepEqual(errors,[]);result.viewports.push({width,exactAssignment:true,persistedAfterSave:true,unchangedOriginal:true,otherYearPreserved:true,sessionClears:true,onlyAdmin:true,schoolDayStartFocused:true,ackClears:true,errors});await page.close();
 }
 result.ok=true;result.checks=['Exact floor assignment editor','Correction survives form rerender without rewriting original','Review and cancel remain reachable','Dismissal and session change clear context','Non-admin cannot open repair','School time alias focuses actual calendar field','ACK removes repair context','Other-year assignment cannot be silently edited'];
}catch(error){result.error=String(error.stack||error);throw error;}finally{fs.writeFileSync(path.join(out,'REPAIR_BROWSER452.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
