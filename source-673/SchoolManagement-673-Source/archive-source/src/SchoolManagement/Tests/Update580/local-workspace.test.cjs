'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw'),read=n=>fs.readFileSync(path.join(raw,n+'.js'),'utf8');
const D=require('../../Resources/Raw/operation-delta250.js'),C=require('../../Resources/Raw/school-setup-core.js'),B=require('../../Resources/Raw/branches250-core.js'),G=require('../../Resources/Raw/branches250-guard415.js');
const R=require('../../Resources/Raw/local-business-rules512.js'),F=require('../StaffSync509/fixture.cjs');
const copy=structuredClone;
function setup(){
 const data=F.fixture({legacyAssignment:true}),saved=data.users[0];saved.username='admin';data.settings.localSetupOwnerId=saved.id;data.settings.localSetupPending=true;
 const original=copy(data),listeners={},writes=[];data.users=[];
 const w=vm.createContext({structuredClone,console,setTimeout,clearTimeout,queueMicrotask,document:{readyState:'complete',addEventListener:(k,fn)=>(listeners[k]??=[]).push(fn)},addEventListener(){}});
 w.window=w;w.globalThis=w;w.db=data;w.currentUser=null;w.__workspaceEpoch='LOCAL-580';w.SchoolDelta250=D;w.SchoolLocalBusinessRules512=R;w.SchoolSetupCore=C;w.SchoolEntryIsolation={demo:false,locked:()=>false};w.SchoolAutoSync={pause(){},baseline:()=>null};w.SchoolPortalCore={isPortal:()=>false};w.saveDb=()=>{w.SchoolLocalValidation512.beforeWrite(w.db);writes.push(copy(w.db));return true;};
 for(const name of ['local-validation512-core','local-validation512'])vm.runInContext(read(name),w,{filename:name});
 data.users=original.users;return{w,data,actor:data.users[0],writes,fire:k=>{for(const fn of listeners[k]||[])fn({});}};
}
test('real preflight accepts saved local administrator after authenticated startup without an earlier account baseline',()=>{
 const {w,data,actor,writes}=setup();
 assert.equal(w.SchoolLocalValidation512.adoptAuthenticatedLocal580(data,actor,w.__workspaceEpoch),true);
 w.currentUser=actor;data.staff[0].jobTitle='Local edit 580';
 assert.equal(w.saveDb('local staff edit'),true);assert.equal(writes.length,1);
 data.invoices[0].total++;
 assert.throws(()=>w.saveDb('unauthorized invoice rewrite'),e=>e.localValidation512===true);
 assert.equal(writes.length,1);assert.equal(data.invoices[0].total,writes[0].invoices[0].total);
 assert.equal(w.SchoolLocalValidation512.adoptAuthenticatedLocal580(data,actor,w.__workspaceEpoch),false,'active session cannot bless an invalid live image');
});
test('local rebase cannot accept a detached, missing, linked or remote account',()=>{
 const {w,data,actor}=setup();
 assert.equal(w.SchoolLocalValidation512.adoptAuthenticatedLocal580(data,{...actor},w.__workspaceEpoch),false);
 assert.equal(w.SchoolLocalValidation512.adoptAuthenticatedLocal580(data,actor,'another epoch'),false);
 data.v12.tenant.registered=true;assert.equal(w.SchoolLocalValidation512.adoptAuthenticatedLocal580(data,actor,w.__workspaceEpoch),false);
 data.v12.tenant.registered=false;data.v12.tenant.revision=10;assert.equal(w.SchoolLocalValidation512.adoptAuthenticatedLocal580(data,actor,w.__workspaceEpoch),false);
});
function localRoute(data,account,code,selected=''){
 const s=read('entry-workspace'),start=s.indexOf('function requiresAccountWorkspace495('),end=s.indexOf('async function switchSchool()',start);
 assert.ok(start>=0&&end>start);
 const w={__schoolNativeMultiSchool489:true,__workspaceAccount495:selected,__workspaceSchool:data.settings.schoolCode,SchoolSyncProfileCore:{schoolValid:x=>/^SCH-[A-Z0-9]+$/.test(x)},SchoolAdminSchoolLink:{manager:()=>false},SchoolSchoolSetup:{allowedLocal:a=>C.localAccountAllowed(data,a,false)}};
 return vm.runInNewContext(s.slice(start,end)+'\nrequiresAccountWorkspace495(username,schoolId,account,data)',{w,I:{native:true,demo:false},username:account.username,schoolId:code,account,data});
}
test('local teacher and school manager use the same saved school, but another school or a linked account keeps isolated remote admission',()=>{
 const data=F.fixture(),owner=data.users[0];owner.username='admin';data.settings.localSetupOwnerId=owner.id;data.settings.localSetupPending=true;
 for(const role of ['teacher','manager','parent','driver']){
  const account={id:'LOCAL-'+role,username:role,role,active:true};data.users.push(account);
  assert.equal(C.localAccountAllowed(data,account,false),true);
  assert.equal(localRoute(data,account,data.settings.schoolCode),false);
  assert.equal(localRoute(data,account,'SCH-OTHER580'),true);
  assert.equal(localRoute(data,account,data.settings.schoolCode,'another'),true);
  account.active=false;assert.equal(C.localAccountAllowed(data,account,false),false);
 }
 const teacher=data.users[1];teacher.active=true;data.v12.tenant.registered=true;
 assert.equal(localRoute(data,teacher,data.settings.schoolCode),true);
});
function branchFixture(){
 const data=F.fixture(),actor=data.users[0];actor.username='admin';
 data.v12.branches250=[{id:'MAIN580',name:'Main',code:'MAIN',gender:'mixed',active:true,isMain:true},{id:'EMPTY580',name:'Empty',code:'EMPTY',gender:'mixed',active:true,isMain:false}];
 return{data,actor};
}
test('real branch deletion produces exact new audit and passes both local and server rules',()=>{
 const {data,actor}=branchFixture(),after=copy(data);
 B.remove(after,after.users[0],'EMPTY580');assert.equal(after.v12.branches250.length,1);
 assert.equal(after.v12.operationLedger.at(-1).kind,'branchDeletion580');assert.deepEqual(after.v12.operationLedger.at(-1).before,data.v12.branches250[1]);
 assert.doesNotThrow(()=>G.validate({before:data,after,actor}));
 const input={before:data,after,actor,changes:D.diff(data,after),compactValidation350:true,operationId:'QA-580'};
 assert.doesNotThrow(()=>R.check(input));
 assert.doesNotThrow(()=>F.nativeRules().validate(data,after));
 const forged=copy(after);forged.v12.operationLedger.at(-1).before.name='forged';assert.throws(()=>G.validate({before:data,after:forged,actor}));
 const unaudited=copy(after);unaudited.v12.operationLedger.pop();assert.throws(()=>G.validate({before:data,after:unaudited,actor}));
});
test('main branch and nested historical references are protected; nonadmin cannot delete',()=>{
 const {data,actor}=branchFixture();assert.throws(()=>B.remove(data,actor,'MAIN580'));
 data.v12.history580=[{yearId:1,details:{boysBranchId:'EMPTY580'}}];assert.throws(()=>B.remove(data,actor,'EMPTY580'));delete data.v12.history580;
 data.classes[0].branchId='EMPTY580';assert.throws(()=>B.remove(data,actor,'EMPTY580'));delete data.classes[0].branchId;
 assert.throws(()=>B.remove(data,{id:'T',role:'teacher',active:true},'EMPTY580'));
 assert.equal(data.v12.branches250.length,2);
});
