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

for(const capacity of [70,100])test('identity aliases filled by persistence do not become a false session switch at capacity '+capacity,async()=>{
 const h=harness();h.fields.cfg_classCapacity.value=String(capacity);h.w.saveDb=()=>{h.db.settings.fixedSchoolCode=h.db.settings.schoolCode;h.db.settings.schoolId=h.db.settings.schoolCode;h.db.v12.tenant={schoolId:h.db.settings.schoolCode};return true;};
 await h.save('admission');assert.equal(h.db.settings.classCapacity,capacity);assert.equal(h.messages.length,1);assert.equal(h.panels.admission.open,false);
});
for(const section of ['admission','attendance','attachments','floors'])test(section+' rejects a conflicting nonempty alias after actual disk acknowledgment',async()=>{
 const wait=deferred(),h=harness({committed:()=>wait.promise});const running=h.save(section);await Promise.resolve();h.db.settings.fixedSchoolCode='SCH-OTHER463';wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);assert.equal(h.panels[section].open,true);
});
for(const field of ['__workspaceEpoch','__schoolUiGeneration313'])test(field+' change prevents completing into a different workspace',async()=>{
 const wait=deferred(),h=harness({committed:()=>wait.promise});h.w[field]='BEFORE463';const running=h.save('admission');h.w[field]='AFTER463';wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);
});
test('a changed credential after disk acknowledgment cannot complete a previous settings save',async()=>{
 const wait=deferred(),h=harness({committed:()=>wait.promise});h.w.__v113SessionPassword='SYNTHETIC-BEFORE463';const running=h.save('admission');h.w.__v113SessionPassword='SYNTHETIC-AFTER463';wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);
});
for(const action of ['deactivate','role','branch','passwordVersion'])test('actor mutation '+action+' cannot complete the previous settings save',async()=>{
 const wait=deferred(),h=harness({committed:()=>wait.promise});const running=h.save('admission');if(action==='deactivate')h.actor.active=false;else if(action==='role')h.actor.role='teacher';else if(action==='branch')h.actor.branchId='OTHER-BRANCH463';else h.actor.passwordVersion=2;wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);
});
test('a replacement database cannot complete the old transaction even with the same school identity',async()=>{
 const wait=deferred(),h=harness({committed:()=>wait.promise});const running=h.save('admission');h.w.db=JSON.parse(JSON.stringify(h.db));wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);
});
test('replacing the same user object is conservatively rejected instead of treating a new login as a save acknowledgment',async()=>{
 const wait=deferred(),h=harness({committed:()=>wait.promise});const running=h.save('admission');h.w.currentUser={...h.actor};wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);
});

for(const stage of ['read','write'])test('security '+stage+' refresh rebases planned fields and preserves downloaded settings',async()=>{
 const h=harness(),old=h.db.settings;h.fields.cfg_loginOtpEnabled.checked=true;h.fields.cfg_classCapacity.value='70';let writes=0;
 h.w.v1392SyncRequest=async(_action,packet)=>{if((stage==='read')===!!packet.readOnly)h.db.settings={...h.db.settings,downloaded463:'PRESERVE'};if(packet.readOnly)return {loginOtpEnabled:false};writes++;return {loginOtpEnabled:true};};
 await h.save('admission');assert.notEqual(h.db.settings,old);assert.equal(h.db.settings.classCapacity,70);assert.equal(h.db.settings.loginOtpEnabled,true);assert.equal(h.db.settings.downloaded463,'PRESERVE');assert.equal(old.classCapacity,20);assert.equal(writes,1);assert.equal(h.messages.length,1);
});
test('a conflicting settings refresh keeps incoming data and the visible draft without writing the security policy',async()=>{
 const h=harness();h.fields.cfg_loginOtpEnabled.checked=true;h.fields.cfg_classCapacity.value='70';let writes=0;
 h.w.v1392SyncRequest=async(_action,packet)=>{if(packet.readOnly){h.db.settings={...h.db.settings,classCapacity:90,downloaded463:'PRESERVE'};return {loginOtpEnabled:false};}writes++;return {loginOtpEnabled:true};};
 await assert.rejects(h.save('admission'),/تعارضت/);assert.equal(h.db.settings.classCapacity,90);assert.equal(h.db.settings.downloaded463,'PRESERVE');assert.equal(h.fields.cfg_classCapacity.value,'70');assert.equal(h.panels.admission.open,true);assert.equal(h.messages.length,0);assert.equal(h.saved.length,0);assert.equal(writes,0);
});
test('failure after rebasing the admission draft preserves unrelated downloaded settings and v12 sections',async()=>{
 const h=harness({failSave:true});h.fields.cfg_loginOtpEnabled.checked=true;h.fields.cfg_classCapacity.value='70';let read=true;
 h.w.v1392SyncRequest=async(_action,packet)=>{if(packet.readOnly){if(read){read=false;h.db.settings={...h.db.settings,downloaded463:'PRESERVE'};h.db.v12.schoolProfile={name:'DOWNLOADED-PROFILE463'};h.db.v12.gradeConfig={downloaded463:true};h.db.v12.schoolCalendar={downloaded463:true};}return {loginOtpEnabled:false};}return {loginOtpEnabled:packet.loginOtpEnabled};};
 await assert.rejects(h.save('admission'),/حفظ/);assert.equal(h.db.settings.classCapacity,20);assert.equal(h.db.settings.downloaded463,'PRESERVE');assert.equal(h.db.v12.schoolProfile.name,'DOWNLOADED-PROFILE463');assert.equal(h.db.v12.gradeConfig.downloaded463,true);assert.equal(h.db.v12.schoolCalendar.downloaded463,true);assert.equal(h.messages.length,0);
});
test('removing the originally stored actor while awaiting native acknowledgment rejects the old save',async()=>{
 const wait=deferred(),h=harness({committed:()=>wait.promise});const running=h.save('admission');h.db.users=[];wait.resolve();await assert.rejects(running,/جلسة/);assert.equal(h.messages.length,0);
});

for(const method of ['whatsapp','sms','both'])for(const capacity of [70,100])test('admission fields including phone verification round-trip for '+method+' and capacity '+capacity,async()=>{
 const h=harness(),checks=['allowWithoutBirthCertificate','allowNewAnyGrade','requireGuardianPhone','requireTransferDocuments','strictStudentName'];h.db.settings.unrelated463='PRESERVE';h.fields.cfg_classCapacity.value=String(capacity);h.fields.cfg_accountPasswordPrefix.value='AbC463';h.fields.cfg_phoneVerificationMethod.value=method;h.fields.cfg_phoneVerificationEnabled.checked=true;checks.forEach((key,i)=>h.fields['cfg_'+key].checked=i%2===0);
 await h.save('admission');assert.equal(h.db.settings.classCapacity,capacity);assert.equal(h.db.settings.accountPasswordPrefix,'AbC463');assert.equal(h.db.settings.phoneVerificationMethod,method);assert.equal(h.db.settings.phoneVerificationEnabled,true);checks.forEach((key,i)=>assert.equal(h.db.settings[key],i%2===0));assert.equal(h.db.settings.unrelated463,'PRESERVE');assert.equal(h.messages.length,1);assert.equal(h.db.v12.operationLedger.length,1);assert.equal(h.db.v12.operationLedger[0].section,'admission');
});
