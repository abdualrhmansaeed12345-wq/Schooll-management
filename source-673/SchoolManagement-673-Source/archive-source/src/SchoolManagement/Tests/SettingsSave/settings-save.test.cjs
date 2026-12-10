'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const source=fs.readFileSync(process.env.SCHOOL_SETTINGS_SOURCE||path.join(root,'Resources/Raw/school-settings.js'),'utf8');
const floorSource=fs.readFileSync(process.env.SCHOOL_FLOOR_SOURCE||path.join(root,'Resources/Raw/floor-supervisors-v51.js'),'utf8');
const syncSource=fs.readFileSync(process.env.SCHOOL_SYNC_SETTINGS_SOURCE||path.join(root,'Resources/Raw/school-sync-center.js'),'utf8');
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function harness(options={}){
 const fields={},panels={},messages=[],listeners={},saved=[];
 const actor={id:'TEST-ADMIN',role:'admin'},db={settings:{academicYearId:'TEST-YEAR',schoolCode:'SCH-SYNTHETIC-SETTINGS',loginOtpEnabled:false,classCapacity:20},v12:{operationLedger:[]},years:[{id:'TEST-YEAR'}],users:[actor],staff:[{id:'TEST-STAFF',name:'Synthetic staff'}],classes:[{id:'TEST-CLASS',yearId:'TEST-YEAR'}],floorAssignments:[]};
 for(const [key,value]of Object.entries({classCapacity:'30',accountPasswordPrefix:'AaBb',phoneVerificationMethod:'whatsapp'}))fields['cfg_'+key]={value};
 for(const key of ['allowWithoutBirthCertificate','allowNewAnyGrade','requireGuardianPhone','requireTransferDocuments','strictStudentName','loginOtpEnabled','phoneVerificationEnabled','applyCapacity403'])fields['cfg_'+key]={checked:false};
 for(const key of ['admission','attendance','attachments','floors'])panels[key]={open:true,dataset:{}};
 Object.assign(fields,{floorAssignmentFloor:{value:'TEST-FLOOR'},floorAssignmentStaff:{value:'TEST-STAFF'},floorAssignmentActive:{checked:true},'cfgError-floors':{textContent:''}});
 const document={readyState:'loading',getElementById:id=>fields[id]||null,querySelector:selector=>panels[/data-cfg-section="([^"]+)"/.exec(selector)?.[1]]||null,querySelectorAll:selector=>selector==='[data-floor-class]:checked'?[{dataset:{floorClass:'TEST-CLASS'}}]:[],addEventListener:(kind,fn)=>(listeners[kind]||=[]).push(fn),documentElement:{setAttribute(){}}};
 const w={db,currentUser:actor,document,__schoolNativeHost:options.native!==false,SchoolWorkspaceCore:{admin:()=>true},SchoolPortal:{notify:message=>messages.push(message)},SchoolOfflineData:{committed:options.committed||(()=>Promise.resolve())},SchoolAttendance:{saveSettings(){db.settings.attendancePolicy={mode:'teacher'};}},SchoolStudentFiles:{saveSettings(){return true;}},SchoolFloorSupervisors:{saveSettings(){return true;}},SchoolAcademicYearScope326:{classes:()=>db.classes,floorAssignments:()=>db.floorAssignments},saveDb:()=>{saved.push(1);return options.failSave?false:true;},toast:message=>messages.push(message),setTimeout:()=>1,clearTimeout(){},console};
 w.window=w;
 vm.runInNewContext(source.replace('w.SchoolSettings={show,mount,','w.SchoolSettings={__save:save,show,mount,'),w,{filename:'school-settings.js'});
 return {w,db,actor,fields,panels,messages,saved,listeners,save:key=>w.SchoolSettings.__save(key),loadFloors(){vm.runInNewContext(floorSource,w,{filename:'floor-supervisors-v51.js'});w.SchoolFloorSupervisors.bindSettings();}};
}
test('attendance save failure is reported without a success notification or collapsed form',async()=>{
 const h=harness({failSave:true});await assert.rejects(h.save('attendance'),/حفظ/);assert.equal(h.messages.length,0);assert.equal(h.panels.attendance.open,true);
});
for(const section of ['admission','attendance','attachments','floors']){
 test(section+' waits for the native save acknowledgment before success',async()=>{
  const wait=deferred(),h=harness({committed:()=>wait.promise});const running=h.save(section);await Promise.resolve();await Promise.resolve();assert.equal(h.messages.length,0);assert.equal(h.panels[section].open,true);wait.resolve();await running;assert.equal(h.messages.length,1);assert.equal(h.panels[section].open,false);
 });
 test(section+' surfaces native rejection and keeps the form open',async()=>{
  const h=harness({committed:async()=>{throw Error('TEST_NATIVE_SAVE_FAILED');}});await assert.rejects(h.save(section),/TEST_NATIVE_SAVE_FAILED/);assert.equal(h.messages.length,0);assert.equal(h.panels[section].open,true);
 });
 test(section+' cannot publish a success message in a different session',async()=>{
  const wait=deferred(),h=harness({committed:()=>wait.promise});const running=h.save(section);await Promise.resolve();h.w.currentUser={id:'OTHER-ADMIN',role:'admin'};wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);
 });
}
test('a missing native confirmation service never reports saved',async()=>{
 const h=harness();delete h.w.SchoolOfflineData;await assert.rejects(h.save('attendance'),/تأكيد الحفظ/);assert.equal(h.messages.length,0);
});
test('a school or academic-year change while awaiting disk confirmation cannot close another settings scope',async()=>{
 for(const key of ['schoolCode','academicYearId']){const wait=deferred(),h=harness({committed:()=>wait.promise});const running=h.save('admission');h.db.settings[key]='DIFFERENT-SCOPE';wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);assert.equal(h.panels.admission.open,true);}
});
test('a missing floor save service never reports saved',async()=>{
 const h=harness();delete h.w.SchoolFloorSupervisors;await assert.rejects(h.save('floors'),/مشرفي الأدوار/);assert.equal(h.messages.length,0);
});
test('web settings continue to save locally without a native bridge',async()=>{
 const h=harness({native:false});delete h.w.SchoolOfflineData;await h.save('attendance');assert.equal(h.saved.length,1);assert.equal(h.messages.length,1);assert.equal(h.panels.attendance.open,false);
});
function click(h,kind,priorButton){const button=priorButton||{disabled:false,dataset:kind==='save'?{}:{floorToggle:'EXISTING'}};const selector=kind==='save'?'[data-floor-save]':'[data-floor-toggle]';const event={preventDefault(){},target:{closest:value=>value===selector?button:null}};const fn=h.listeners.click.at(-1);return {button,promise:Promise.resolve(fn(event))};}
test('the dedicated floor save button also waits for the actual native confirmation',async()=>{
 const wait=deferred(),h=harness({committed:()=>wait.promise});h.loadFloors();let refreshed=0;h.w.SchoolSettings.show=()=>refreshed++;const run=click(h,'save');await Promise.resolve();assert.equal(h.messages.length,0);assert.equal(refreshed,0);assert.equal(run.button.disabled,true);wait.resolve();await run.promise;assert.equal(h.messages.length,1);assert.equal(refreshed,1);assert.equal(h.db.floorAssignments.length,1);assert.equal(run.button.disabled,false);
});
test('dedicated floor save rejection is visible and does not clear the editor',async()=>{
 const h=harness({committed:async()=>{throw Error('TEST_FLOOR_ACK_FAILURE');}});h.loadFloors();let refreshed=0;h.w.SchoolSettings.show=()=>refreshed++;await click(h,'save').promise;assert.equal(refreshed,0);assert.match(h.fields['cfgError-floors'].textContent,/TEST_FLOOR_ACK_FAILURE/);assert.equal(h.fields.floorAssignmentFloor.value,'TEST-FLOOR');assert.equal(h.messages.length,0);
});
test('floor activation rejection is handled instead of escaping the click handler',async()=>{
 const h=harness({failSave:true});h.db.floorAssignments.push({id:'EXISTING',floor:'TEST-FLOOR',yearId:'TEST-YEAR',active:true});h.loadFloors();let refreshed=0;h.w.SchoolSettings.show=()=>refreshed++;await click(h,'toggle').promise;assert.equal(refreshed,0);assert.match(h.fields['cfgError-floors'].textContent,/حفظ/);
});
for(const route of ['dedicated','section'])test(route+' floor retry after a rejected native save keeps one original assignment and no unrelated effects',async()=>{
 let attempts=0;const h=harness({committed:async()=>{if(++attempts===1)throw Error('TEST_RETRY_NATIVE_FAILURE');}});h.loadFloors();let refreshed=0;h.w.SchoolSettings.show=()=>refreshed++;
 h.db.financialVouchers=[{id:'UNCHANGED-VOUCHER',amount:10}];h.db.v12.operationLedger=[{id:'UNCHANGED-LEDGER'}];const unrelated=JSON.stringify([h.db.financialVouchers,h.db.v12.operationLedger]);
 if(route==='dedicated')await click(h,'save').promise;else await assert.rejects(h.save('floors'),/TEST_RETRY_NATIVE_FAILURE/);
 assert.equal(h.messages.length,0);assert.equal(h.db.floorAssignments.length,1);const id=h.db.floorAssignments[0].id;
 if(route==='dedicated')await click(h,'save').promise;else await h.save('floors');
 assert.equal(h.messages.length,1,'retry succeeds instead of failing duplicate-floor validation');assert.equal(h.db.floorAssignments.length,1);assert.equal(h.db.floorAssignments[0].id,id);assert.equal(JSON.stringify([h.db.financialVouchers,h.db.v12.operationLedger]),unrelated);
 assert.throws(()=>h.w.SchoolFloorSupervisors.saveSettings(),/نشط لهذا الدور/,'successful completion clears the editing identity and keeps duplicate protection');
});
test('retry after synchronous floor persistence failure keeps the original assignment identity',async()=>{
 const options={failSave:true},h=harness(options);h.loadFloors();h.w.SchoolSettings.show=()=>{};await click(h,'save').promise;const id=h.db.floorAssignments[0].id;assert.equal(h.messages.length,0);options.failSave=false;await click(h,'save').promise;assert.equal(h.messages.length,1);assert.equal(h.db.floorAssignments.length,1);assert.equal(h.db.floorAssignments[0].id,id);
});
test('retrying a delayed floor activation failure repeats the requested state rather than toggling it back',async()=>{
 let attempts=0;const h=harness({committed:async()=>{if(++attempts===1)throw Error('TEST_TOGGLE_NATIVE_FAILURE');}});h.db.floorAssignments.push({id:'EXISTING',floor:'TEST-FLOOR',yearId:'TEST-YEAR',active:true});h.loadFloors();let refreshed=0;h.w.SchoolSettings.show=()=>refreshed++;
 const first=click(h,'toggle');await first.promise;assert.equal(h.db.floorAssignments[0].active,false);assert.equal(refreshed,0);assert.match(h.fields['cfgError-floors'].textContent,/TEST_TOGGLE_NATIVE_FAILURE/);
 await click(h,'toggle',first.button).promise;assert.equal(h.db.floorAssignments[0].active,false,'the same failed deactivate action must stay deactivate');assert.equal(h.db.floorAssignments.length,1);assert.equal(refreshed,1);assert.equal(first.button.disabled,false);
});
function syncHarness(){
 const wait=deferred(),entered=deferred(),storage=new Map(),user={id:'TEST-OWNER',username:'synthetic-owner',role:'admin'},db={settings:{schoolName:'Synthetic school',autoSync:true},v12:{tenant:{registered:true}},users:[user]},profile={endpoint:'https://synthetic.invalid/api/sync',schoolId:'SCH-SYNTHETIC',token:'SYNTHETIC-TOKEN'};
 const w={db,currentUser:user,__schoolNativeHost:true,__v113SessionPassword:'CURRENT-SESSION-PASSWORD',schoolV8SessionPassword:'CURRENT-SESSION-PASSWORD',SchoolV12:{sessionPassword:'CURRENT-SESSION-PASSWORD'},SchoolSyncProfileCore:{pendingBinding613:require('../../Resources/Raw/sync-profile-core.js').pendingBinding613,config:()=>({...profile}),registered:()=>true,connectionType352:()=> 'api',connectionEndpoint352:value=>value,localProfile387:(_,value)=>({endpoint:value.endpoint,schoolId:value.schoolId,token:value.token}),assertUpdate(){},equivalent:(a,b)=>JSON.stringify(a)===JSON.stringify(b),apply(){}},SchoolSetupCore:{manager:()=>true,schoolName:value=>value,ownerCredentials:(username,password)=>({username,password})},SchoolConnectionCore:{endpoint:value=>value},SchoolWorkspaceCore:{securePassword:async copy=>{copy.passwordHash='SYNTHETIC-HASH';}},SchoolAutoSync:{state:()=>({running:false}),pause(){},resumePolling(){},resume(){}},SchoolOfflineData:{committed:()=>{entered.resolve();return wait.promise;}},saveDb:()=>true,localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},setTimeout:()=>1,MutationObserver:class{},setContent(){throw Error('UNEXPECTED_SUCCESS_RENDER');}};
 const document={readyState:'loading',addEventListener(){},getElementById:()=>null,querySelectorAll:()=>[]};w.window=w;w.document=document;vm.runInNewContext(syncSource,w,{filename:'school-sync-center.js'});
 const values={schoolName:'Synthetic school',endpoint:profile.endpoint,connectionType:'api',schoolId:profile.schoolId,securityToken:profile.token,ownerUsername:'changed-owner',ownerPassword:'SYNTHETIC-NEW-OWNER-PASSWORD',confirmPassword:'SYNTHETIC-NEW-OWNER-PASSWORD'},form={elements:Object.fromEntries(Object.entries(values).map(([key,value])=>[key,{value}]))};form.elements.automatic={checked:true};
 return {w,db,user,wait,entered,save:()=>w.SchoolSyncCenter.saveSettings(form)};
}
for(const replacement of ['user','database'])test('sync connection save cannot complete into a replaced '+replacement+' after native acknowledgment',async()=>{
 const h=syncHarness(),running=h.save();await h.entered.promise;
 if(replacement==='user')h.w.currentUser={id:'OTHER-USER',username:'other-user',role:'admin'};else h.w.db={...h.db,settings:{...h.db.settings,unrelated:'PRESERVE'}};
 h.w.__v113SessionPassword='NEW-SESSION-PASSWORD';h.w.schoolV8SessionPassword='NEW-SESSION-PASSWORD';h.w.SchoolV12.sessionPassword='NEW-SESSION-PASSWORD';const current=h.w.currentUser,database=h.w.db;
 h.wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.w.currentUser,current);assert.equal(h.w.db,database);assert.equal(h.w.__v113SessionPassword,'NEW-SESSION-PASSWORD');assert.equal(h.w.schoolV8SessionPassword,'NEW-SESSION-PASSWORD');assert.equal(h.w.SchoolV12.sessionPassword,'NEW-SESSION-PASSWORD');
});

test('re-saving the same admission settings does not append an audit or invoke local save',async()=>{
 const h=harness();
 await h.save('admission');
 const before=structuredClone(h.db),count=h.saved.length;
 await assert.rejects(h.save('admission'),/محفوظة بهذه القيم/);
 assert.deepEqual(structuredClone(h.db),before);
 assert.equal(h.saved.length,count);
});
