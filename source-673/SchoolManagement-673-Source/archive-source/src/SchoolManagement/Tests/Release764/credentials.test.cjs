'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {fixture,school,other}=require('../Update528/fixtures.cjs');
const Core=require('../../Resources/Raw/school-connection-core.js');
const printing=fixture('Tests/ReportsDevices471/credential-workflow.test.cjs');
const connection=fixture('Tests/ShortSchoolLogin490/setup.test.cjs');
function start(){
 const h=printing(),{w,db}=h;
 w.SchoolConnectionCore=Core;
 w.SchoolConnection.forAccount=u=>Core.create({schoolId:db.settings.schoolCode,username:u.username,endpoint:db.settings.syncUrl});
 w.SchoolSchoolSetup={requirePublishedAccount(u){if(u.unpublished)throw Error('unpublished');}};
 return h;
}
for(const [caseName,change] of Object.entries({
 username:h=>h.parent.username='newAccount',owner:h=>h.parent.guardianId='G2',device:h=>h.parent.deviceKeyHash680='changed',
 role:h=>h.parent.role='student',recipient:h=>h.parent.phone='000000000',actor:h=>h.actor.sessionVersion=4,
 'last member':h=>h.student.studentId='changed',endpoint:h=>h.db.settings.syncUrl='https://new.invalid/api/sync',
 published:h=>h.student.unpublished=true, 'password change':h=>h.parent.passwordVersion++,
 branch:h=>h.w.SchoolAccountManagement292.canManage=()=>false,
 'school changed':h=>h.db.settings.schoolCode=other,
}))test('pending group print is cancelled on change of '+caseName,async()=>{
 const h=start();h.w.SchoolOfflineData.committed=async()=>{change(h);return true;};
 await assert.rejects(h.api.outputCredentials465([h.parent.id,h.student.id],3));
 assert.equal(h.prints.length,0);
});
test('negative device acknowledgement cannot release login details',async()=>{
 const h=start();h.w.SchoolOfflineData.committed=async()=>false;
 await assert.rejects(h.api.printCredentials(h.student.id),/حفظ/);assert.equal(h.prints.length,0);
});
for(const [field,wrong] of [['schoolId',other],['username','different'],['endpoint','https://elsewhere.invalid/api/sync']])test('wrong '+field+' in generated descriptor aborts whole print',async()=>{
 const h=start(),good=h.w.SchoolConnection.forAccount;
 h.w.SchoolConnection.forAccount=u=>u===h.parent?good(u):Core.create({schoolId:h.db.settings.schoolCode,endpoint:h.db.settings.syncUrl,username:u.username,[field]:wrong});
 await assert.rejects(h.api.outputCredentials465([h.parent.id,h.student.id],3));assert.equal(h.prints.length,0);
});
for(const rowCount of [3,4])test('real descriptors, individual and batch, '+rowCount+' rows',async()=>{
 const h=start(),state=JSON.stringify(h.db);
 await h.api.printCredentials(h.student.id);
 await h.api.outputCredentials465([h.parent.id,h.student.id],rowCount);
 assert.equal(h.prints.length,2);
 const html=h.prints[1].html;
 assert(html.includes('--uc-rows:'+rowCount));assert(html.includes(h.db.settings.schoolCode));assert(!html.includes('SYNTHETIC-HASH'));
 for(const u of [h.parent,h.student])assert(html.includes(h.w.SchoolConnection.forAccount(u)));
 assert.equal(JSON.stringify(h.db),state);
});
function hosted(){
 const h=connection(),endpoint='https://school528.fixture.invalid/api/sync';
 Object.assign(h.source.settings,{schoolName:'Test School',schoolCode:school,syncUrl:endpoint,hostedPrimary489:{version:1,mode:'hosted-primary489',schoolId:school,endpoint}});
 h.source.v12.tenant.schoolId=school;return h;
}
for(const [label,patch] of Object.entries({disabled:{accountStatus:'disabled'},deleted:{accountStatus:'deleted'},empty:{username:'  '},blocked:{blockedUntil:'2099-01-01T00:00:00Z'}}))
 test('connection message denied for '+label,()=>{
 const h=hosted(),u={id:'test764',username:'synthetic764',schoolId:school,role:'parent',active:true,...patch};
 assert.throws(()=>h.w.SchoolConnection.message(u,'test-only'));assert.equal(h.calls.length,0);
});
for(const role of ['admin','manager','teacher','classHead','parent','student','driver','employee','accountant','cashier','controller','archivist','socialworker']){
 test('published '+role+' gets correct private login fields and a public descriptor',()=>{
 const h=hosted(),u={username:'account'+role,active:true,schoolId:school,role};
 const state=JSON.stringify(h.source),msg=h.w.SchoolConnection.message(u,'test-only764');
 const codes=msg.match(/SCH1\.[\w-]+/g);assert.equal(codes.length,1);
 const obj=Core.parse(codes[0]);assert.equal(obj.s,school);assert(msg.includes('معرّف المدرسة: '+school+'\n'));assert.equal(obj.u,u.username);
 assert.equal(obj.e,h.source.settings.syncUrl);assert.equal(obj.hp,1);
 assert(!JSON.stringify(obj).includes('test-only764'));assert(msg.includes('كلمة المرور المؤقتة: test-only764'));
 assert(msg.includes('اسم المستخدم: '+u.username+'\n'));assert.equal(JSON.stringify(h.source),state);assert.equal(h.calls.length,0);
 });
}
