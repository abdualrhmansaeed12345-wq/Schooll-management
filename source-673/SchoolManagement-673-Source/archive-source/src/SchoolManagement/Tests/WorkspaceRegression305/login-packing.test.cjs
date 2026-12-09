'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {isolatedLogin,mountedAuto,payload,raw,clone}=require('../Hosted494/isolated-login-harness494.cjs');
const codec=require('../../Resources/Raw/local-baseline428.js');
const entry=fs.readFileSync(process.env.WORKSPACE_ENTRY_SOURCE||path.join(raw,'entry-workspace.js'),'utf8');
const native='window.__schoolNativeBaseline428=true;window.__schoolNativeOfficeBaseline447=true;\n'+fs.readFileSync(path.join(raw,'local-baseline428.js'),'utf8')+'\n'+entry;
test('first office-account mount compacts its baseline and preserves the first offline edit',async()=>{
 const H=require('../Office495/helpers.cjs'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
 const fixture=H.fixture('controller'),database=H.clone(fixture.database),school=database.settings.schoolCode;
 const endpoint='https://packing.fixture.invalid/api/sync',installation='SYNTHETIC-PACKING305';
 database.settings.syncUrl=endpoint;database.settings.syncApiUrl=endpoint;database.v12.tenant.endpoint=endpoint;
 database.grades=[{id:'G305',studentId:'S1',classId:'C1',yearId:'Y1',mark:10}];
 const {context:c}=H.environment({client:true,database:H.clone(database),user:fixture.user,crypto:webcrypto});c.currentUser=null;c.document.readyState='loading';
 let mounted;Object.assign(c,{setTimeout,clearTimeout,queueMicrotask,URL,URLSearchParams,__schoolNativeHost:true,__schoolNativeMultiSchool489:true,__schoolNativeInstallationId:installation,
  SchoolEntryIsolation:{native:true,demo:false},SchoolOfflineData:{installationId:()=>installation},SchoolSyncProfileCore:{schoolValid:()=>true},SchoolPassword:{matches:async()=>false},SchoolLogin:{assertCurrent490(){}},SchoolAdminSchoolLink:{manager:()=>false},SchoolHybrid435:{prepareLogin:async()=>({schoolId:school,endpoint})},
  SchoolServer:{defaultEndpoint:endpoint,login:async()=>({ok:true,accountAuthenticated:true,schoolId:school,endpoint,revision:7,scoped:true,user:H.clone(database.users[0]),database:H.clone(database)})}});
 c.schoolAppNavigate=url=>{const u=new URL(url),id=u.searchParams.get('id');queueMicrotask(()=>{
  if(u.hostname==='workspace-school-read489')c.SchoolWorkspaceEntry.receive(id,{ok:true,workspaceFile:'synthetic-account305.json'});
  else if(u.hostname==='workspace-school-login489'){mounted=H.clone(c.__workspaceSchoolLogin489.database);c.SchoolWorkspaceEntry.receive(id,{ok:true});}
  else throw Error(u.hostname);
 });return true;};
 vm.runInContext(native,c);await c.SchoolWorkspaceEntry.loginSchool489(database.users[0].username,'synthetic-password305',school);
 assert.ok(mounted.settings.officeBaselinePatch447);assert.equal(mounted.settings.officeBaseline,undefined);
 const restored=codec.restore(clone(mounted));assert.equal(restored.settings.officeBaseline.grades[0].mark,10);
 restored.grades[0].mark=20;const changes=c.SchoolOfficeSync.changes(restored.settings.officeBaseline,c.SchoolOfficeSync.snapshot(restored,restored.users[0]),restored);
 assert.equal(changes.find(x=>x.table==='grades').after.mark,20);
});
test('first manager mount uses the existing compact disk representation and restores the exact authenticated baseline',async()=>{
 const database=payload();database.students=Array.from({length:12},(_,i)=>({id:'S'+i,name:'Synthetic '+i,note:'ع'.repeat(32768)}));
 const result=await isolatedLogin({entrySource:native,response:{database}}),stored=result.mounted;
 assert.ok(stored._localSync302.basePatch428,'isolated login duplicated the full authenticated baseline before checking the native size limit');
 assert.equal(stored._localSync302.baseDatabase,undefined);
 const restored=codec.restore(clone(stored));assert.deepEqual(restored._localSync302.baseDatabase,database);
 const reloaded=mountedAuto(restored),baseline=reloaded.api.baseline();assert.equal(baseline.revision,7);assert.deepEqual(clone(baseline.database),database);
 assert.equal(restored._localSync302.revision,7);assert.deepEqual(restored._localSync302.changes,[]);
 assert.deepEqual(restored.students,database.students);
 assert.ok(Buffer.byteLength(JSON.stringify(stored)) < Buffer.byteLength(JSON.stringify(restored))*0.60);
 const tampered=clone(stored);tampered.students[0].name='Changed outside save';assert.throws(()=>codec.restore(tampered));
});
test('cached pending management bytes keep the same hash and representation',async()=>{
 const previous=payload();previous.settings.offlineAccount={schoolId:'SCH-BBBBBB',username:'manager494',userId:'OWNER494',installationId:'SYNTHETIC-DEVICE494'};
 previous._localSyncAck317={operations:[{operationId:'IMMUTABLE-305',status:'Pending',payloadHash:'keep-exact'}]};
 const result=await isolatedLogin({entrySource:native,previous,localAccepted:true});
 assert.deepEqual(result.mounted,previous);assert.equal(result.transfer.cacheHash,'synthetic-exact-hash');assert.equal(result.http.length,0);
});
