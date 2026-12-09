'use strict';
// Real production screen, coordinator, ACK planner and restore core in Chromium.
// Only native disk/backup and HTTP boundaries are synthetic; SQLite, encryption,
// process termination and partial saves are exercised by ServerRestore512.csproj.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const journalFixture=require('./journal-fixture.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw'),origin='https://restore512.fixture.invalid/',school='SCH-RESTOREZZ',endpoint=origin+'api/sync';let browser;
journalFixture.verifyOrder(raw);
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true,args:['--no-sandbox']});});
after(async()=>{await browser?.close();});
async function pageFixture(t,options={}){
 const page=await browser.newPage({viewport:{width:430,height:960}}),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 t.after(async()=>{try{assert.deepEqual(errors,[]);}finally{await page.close();}});
 await page.route('**/*',r=>r.request().url()===origin?r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="content"></main></body></html>'}):r.abort('blockedbyclient'));
 await page.goto(origin);
 await page.evaluate(({school,endpoint,options})=>{
  window.__fixture512={school,endpoint,options,requests:[],backups:[],saves:[],events:[],saveCalls:0};
  window.__base512={settings:{schoolCode:school,schoolName:'مدرسة اختبار الاستعادة',syncUrl:endpoint,syncToken:'SYNTHETIC-PRIVATE-KEY512',autoSync:false,syncEnabled:false,syncPolicyConfigured:true,workspaceOfficialAuthenticated:true},users:[{id:'ADMIN512',username:'manager512',role:'admin',active:true,passwordChangedAt:'2026-11-12T00:00:00Z'},{id:'TEACHER512',username:'teacher512',role:'teacher',name:'اسم المعلم السابق',active:true,permissions:{attendance:false}}],students:[{id:'STUDENT512',name:'اسم الطالب المعتمد سابقًا'}],years:[],v12:{tenant:{schoolId:school,endpoint,revision:1,registered:true}}};
  window.db=structuredClone(__base512);db.users[1].permissions.attendance=true;db.students[0].name='تعديل الطالب المرفوض محليًا';window.currentUser=db.users[0];window.__remote512=structuredClone(__base512);__remote512.users[1].name='اسم المعلم المعتمد على الخادم';__remote512.students[0].name='آخر اسم طالب اعتمده الخادم';
  window.__schoolNativeHost=true;window.__schoolDesktopHost=false;window.__schoolNativeApprovedSnapshot489=true;window.__schoolNativeAuthoritativeRestore512=true;window.__schoolNativeInstallationId='INSTALL-SYNTHETIC512';window.__workspaceEpoch='WORKSPACE-SYNTHETIC512';window.__schoolUiGeneration313=1;window.__schoolNativeSaveGeneration=0;window.__schoolNativeSaveSeq=0;window.__v113SessionPassword='SyntheticSession512';
  window.SchoolEntryIsolation={demo:false};window.SchoolRolePermissions292Core={isSystemAdmin:user=>user?.role==='admin'};window.toast=text=>{__fixture512.notice=text;};window.setContent=(title,html)=>document.getElementById('content').innerHTML=html;window.closeDrawer=()=>{};
  document.addEventListener('school-sync-applied',e=>__fixture512.events.push(structuredClone(e.detail)));
 },{school,endpoint,options});
 for(const file of journalFixture.files)await page.addScriptTag({path:path.join(raw,file)});
 await page.addScriptTag({content:'window.createRestoreJournalFixture512='+journalFixture.create.toString()+';'});
 for(const file of ['admin-account-access.css','school-sync-center.css'])await page.addStyleTag({path:path.join(raw,file)});
 await page.addStyleTag({content:'body{font:16px Arial,Tahoma;margin:0;padding:12px}input,select,button{font:inherit;box-sizing:border-box;max-width:100%}button{padding:10px}.hidden,[hidden]{display:none!important}'});
 await page.evaluate(async()=>{
  const f=__fixture512;SchoolAutoSync.pause();SchoolAutoSync.rememberLogin(__base512,1,{endpoint:f.endpoint,schoolId:f.school});
  db._localSyncAck317=await createRestoreJournalFixture512(SchoolSyncAck317,f.endpoint,{schoolId:f.school,deviceId:__schoolNativeInstallationId},{database:__base512,revision:1},db);
  f.original=structuredClone(db);f.originalJournal=JSON.stringify(db._localSyncAck317);f.persisted=structuredClone(db);
  window.v1392SyncRequest=async(action,body)=>{f.requests.push({action,body:structuredClone(body)});if(action==='pull')return{ok:true,schoolId:f.school,revision:3,serverRevision:3,scoped:false,syncAuthorized:true,adminKeyVerified:true,accountAuthenticated:true,user:structuredClone(currentUser),database:structuredClone(__remote512)};if(action==='ping')return{ok:true,schoolId:f.school,revision:3,serverRevision:3};throw Error('Unexpected fixture request '+action);};
  window.v139NativeSaveJson=json=>{const seq=++window.__schoolNativeSaveGeneration;window.__schoolNativeSaveSeq=seq;window.__schoolNativeSaveDispatchedGeneration=seq;window.__schoolNativeSavePending=true;window.__schoolNativeSaveFailed=false;f.saves.push(JSON.parse(SchoolAutoSync.prepareLocalJson(json)));return true;};
  window.SchoolOfflineData={committed:async()=>{f.saveCalls++;if(f.options.failSave&&f.saveCalls===1){window.__schoolNativeSavePending=false;window.__schoolNativeSaveFailed=true;throw Object.assign(Error('تعذر حفظ الاستعادة على الجهاز — اختبار اصطناعي'),{code:'LOCAL_SAVE_FAILED'});}f.persisted=structuredClone(f.saves.at(-1));window.__schoolNativeSavePending=false;window.__schoolNativeSaveFailed=false;window.__schoolNativeSaveAck={ok:true,current:true,generation:__schoolNativeSaveGeneration,seq:__schoolNativeSaveSeq};}};
  window.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id'),request=SchoolAutoSync.snapshotNativeRequest489(id);if(!request)throw Error('Missing native restore request');f.backups.push({request:structuredClone(request),database:structuredClone(db)});queueMicrotask(()=>SchoolAutoSync.completeSnapshotNative489(id,f.options.failBackup?{ok:false,code:'BACKUP_FAILED512',message:'لم تُحفظ نسخة الرجوع الاصطناعية'}:{ok:true,backupId:'Approved489-20261112-000000-'+'a'.repeat(32),schoolId:f.school,userId:'ADMIN512',createdAt:'2026-11-12T00:00:00Z',reviewedRevision:3,bytes:8192,sha256:'a'.repeat(64),outboxComplete512:true,workspaceSha512:'b'.repeat(64),outboxSha512:'c'.repeat(64),nativeOperations512:db._localSyncAck317.operations.length,separateRestore:true}));return true;};
  SchoolSyncCenter.show();
 });
 assert.deepEqual(await page.evaluate(()=>db._localSyncAck317.operations.map(op=>op.status).sort()),['Pending','Rejected']);
 assert.equal(await page.evaluate(()=>db._localSyncAck317.groups.length),2);
 return page;
}
async function preview(page){
 await page.locator('#syncConnectionTab326').click();const details=page.locator('#schoolSyncCenter details[data-sync372-fold="connection"]');
 // The connection fold contains a second, nested results summary. Click its
 // direct toggle so the test follows the actual user action unambiguously.
 const toggle=details.locator(':scope > summary');assert.equal(await toggle.count(),1);
 if(!await details.evaluate(el=>el.open))await toggle.click();
 assert.equal(await details.evaluate(el=>el.open),true);
 await page.locator('#schoolSyncCenter [data-sync-action="download"]').click();await page.locator('#downloadChoiceTitle512').waitFor();
 assert.equal(await page.evaluate(()=>__fixture512.requests.length),0);assert.equal(await page.evaluate(()=>__fixture512.saves.length),0);
 await page.locator('#approvedSnapshotReview489 [data-sync-action="download-server512"]').click();await page.locator('#restorePhrase512').waitFor();
}
async function confirm(page){await page.locator('#restoreQuarantineAgreement512').check();await page.locator('#restoreSchool512').fill(school);await page.locator('#restorePhrase512').fill('استعادة نسخة الخادم');}
async function shot(page,name){if(!process.env.SCHOOL512_SCREENSHOT_DIR)return;fs.mkdirSync(process.env.SCHOOL512_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCHOOL512_SCREENSHOT_DIR,name+'.png'),fullPage:true});}
test('actual download choice and preview show pending/rejected counts and require all three explicit confirmations',async t=>{
 const page=await pageFixture(t);await preview(page);assert.deepEqual(await page.locator('.ssc-snapshot-counts489 b').allTextContents(),['1','1','2']);
 const apply=page.locator('[data-sync-action^="apply-server512:"]');assert.equal(await apply.isDisabled(),true);
 await page.locator('#restoreSchool512').fill(school);await page.locator('#restorePhrase512').fill('استعادة نسخة الخادم');assert.equal(await apply.isDisabled(),true);
 await page.locator('#restoreQuarantineAgreement512').check();assert.equal(await apply.isEnabled(),true);await page.locator('#restoreSchool512').fill('SCH-OTHERZZ');assert.equal(await apply.isDisabled(),true);
 assert.equal(await page.evaluate(()=>JSON.stringify(db._localSyncAck317)===__fixture512.originalJournal),true);assert.equal(await page.evaluate(()=>__fixture512.backups.length),0);await shot(page,'restore512-preview-confirmation');
});
test('actual confirmed restore preserves the original archive, adopts accepted data and displays its saved backup',async t=>{
 const page=await pageFixture(t);await preview(page);await confirm(page);await page.locator('[data-sync-action^="apply-server512:"]').click();await page.locator('#approvedSnapshotReview489').waitFor({state:'detached'});
 await page.locator('#approvedSnapshotBackup489').waitFor();assert.equal(await page.locator('#approvedSnapshotBackup489 option').count(),1);
 const result=await page.evaluate(()=>({student:db.students[0].name,ops:db._localSyncAck317.operations.length,original:JSON.stringify(__fixture512.backups[0].database._localSyncAck317)===__fixture512.originalJournal,requests:__fixture512.requests.map(x=>x.action),revision:SchoolAutoSync.baseline().revision,events:__fixture512.events,token:db.settings.syncToken}));
 assert.equal(result.student,'آخر اسم طالب اعتمده الخادم');assert.equal(result.ops,0);assert.equal(result.original,true);assert.equal(result.revision,3);assert.deepEqual(result.requests,['pull','ping','ping']);assert.equal(result.token,'SYNTHETIC-PRIVATE-KEY512');assert.equal(result.events.length,1);assert.match(await page.locator('#ssuStatus-download').textContent(),/حُفظت 2 عملية/);await shot(page,'restore512-complete-with-backup');
});
test('actual failed local save retains the old records and exact queue with a visible failed restore and saved backup',async t=>{
 const page=await pageFixture(t,{failSave:true});await preview(page);await confirm(page);await page.locator('[data-sync-action^="apply-server512:"]').click();await page.waitForFunction(()=>!SchoolSyncCenter.isBusy());
 assert.match(await page.locator('#approvedSnapshotStatus489').textContent(),/تعذر حفظ الاستعادة/);assert.equal(await page.locator('[data-sync-action^="apply-server512:"]').isDisabled(),true);
 const result=await page.evaluate(()=>({name:db.students[0].name,journal:JSON.stringify(db._localSyncAck317),original:__fixture512.originalJournal,persisted:__fixture512.persisted.students[0].name,events:__fixture512.events}));
 assert.equal(result.name,'تعديل الطالب المرفوض محليًا');assert.equal(result.persisted,result.name);assert.equal(result.journal,result.original);assert.equal(result.events.length,1);assert.equal(result.events[0].restorationRolledBack512,true);
 await page.locator('#approvedSnapshotReview489 [data-snapshot489-close]').first().click();await page.evaluate(()=>SchoolSyncCenter.show());await page.locator('#syncConnectionTab326').click();await page.locator('#approvedSnapshotBackup489').waitFor();assert.match(await page.locator('#approvedSnapshotBackup489 option').textContent(),/محاولة لم تعتمد/);await shot(page,'restore512-failure-preserved');
});
test('actual backup refusal cannot reach a data write or a success notice',async t=>{
 const page=await pageFixture(t,{failBackup:true});await preview(page);await confirm(page);await page.locator('[data-sync-action^="apply-server512:"]').click();await page.waitForFunction(()=>!SchoolSyncCenter.isBusy());
 assert.match(await page.locator('#approvedSnapshotStatus489').textContent(),/لم تُحفظ نسخة الرجوع/);assert.equal(await page.evaluate(()=>__fixture512.saves.length),0);assert.equal(await page.evaluate(()=>JSON.stringify(db._localSyncAck317)===__fixture512.originalJournal),true);assert.equal(await page.evaluate(()=>db.students[0].name),'تعديل الطالب المرفوض محليًا');
});
