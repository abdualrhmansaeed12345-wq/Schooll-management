'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {createRequire} = require('node:module');
const root = path.resolve(__dirname, '../..');
const fixturePath = path.join(root, 'Tests/ShortSchoolLogin490/setup.test.cjs');
const source = fs.readFileSync(fixturePath, 'utf8');
const cut = source.indexOf('\ntest(');
assert(cut > 0);
const context = {require:createRequire(fixturePath), __dirname:path.dirname(fixturePath), process,
 console, Buffer, URL, TextEncoder, TextDecoder, Uint8Array, setTimeout, clearTimeout, setImmediate, queueMicrotask, module:{exports:{}}};
vm.runInNewContext(source.slice(0,cut)+'\nmodule.exports={fixture};',context,{filename:fixturePath});
const {fixture} = context.module.exports;
const school = 'SCH-BBBBBB', endpoint = 'https://existing.fixture.invalid/api/sync';
function ready() {
 const h = fixture();
 Object.assign(h.source.settings,{schoolName:'مدرسة الاختبار',schoolCode:school,syncUrl:endpoint,
  hostedPrimary489:{version:1,mode:'hosted-primary489',schoolId:school,endpoint},
  syncToken:'PRIVATE-SCHOOL-TOKEN-523',fixedSecurityCode:'PRIVATE-ADMIN-KEY-523'});
 h.source.v12.tenant.schoolId=school;
 return h;
}
for (const role of ['teacher','parent','student','driver','accountant','controller','admin']) {
 test('WhatsApp '+role+' gets one matching SCH1 descriptor without credentials inside',()=>{
  const h=ready(), account={id:'USER523',username:'person523',name:'حساب تجريبي',role,active:true,schoolId:school};
  const text=h.w.SchoolConnection.message(account,'Temporary-Password-523');
  assert(text.includes('معرّف المدرسة: '+school));
  assert(text.includes('اسم المستخدم: person523'));
  assert(text.includes('تنبيه أول مرة'));
  const codes=text.match(/SCH1\.[\w-]+/g);assert.equal(codes.length,1);
  const descriptor=require('../../Resources/Raw/school-connection-core.js').parse(codes[0]);
  assert.equal(descriptor.s,school);assert.equal(descriptor.u,account.username);assert.equal(descriptor.e,endpoint);
  const wire=Buffer.from(codes[0].slice(5),'base64url').toString('utf8');
  for(const secret of ['PRIVATE-SCHOOL-TOKEN-523','PRIVATE-ADMIN-KEY-523','Temporary-Password-523'])assert(!wire.includes(secret));
  assert(text.includes('كلمة المرور المؤقتة: Temporary-Password-523'));
  assert(!text.includes(endpoint));
  assert(!text.includes('PRIVATE-SCHOOL-TOKEN-523'));
  assert(!text.includes('PRIVATE-ADMIN-KEY-523'));
  assert.equal(h.calls.length,0);
 });
}
test('sharing rejects unpublished accounts and another school before producing credentials',()=>{
 const h=ready();
 assert.throws(()=>h.w.SchoolConnection.message({username:'person',schoolId:'SCH-CCCCCC'},'temporary'),/أخرى/);
 h.w.SchoolSchoolSetup.requirePublishedAccount=()=>{throw Error('Pending account sync');};
 assert.throws(()=>h.w.SchoolConnection.message({username:'person'},'temporary'),/Pending account sync/);
});
test('a hosted profile for a different endpoint cannot enter the shared message',()=>{
 const h=ready();
 h.source.settings.hostedPrimary489.endpoint='https://another.fixture.invalid/api/sync';
 assert.throws(()=>h.w.SchoolConnection.message({username:'person'},'temporary'),/لا يطابق/);
});
test('a legacy public card in the school field preserves the independently entered username',async()=>{
 const h=fixture();
 h.source.settings={};h.source.v12.tenant={};
 h.w.SchoolEntryIsolation.locked=()=>false;
 h.w.confirm=()=>true;h.w.saveDb=()=>true;h.w.SchoolOfflineData.committed=async()=>true;
 h.nodes.get('spLoginUsername').value='PERSON';
 const value=h.w.SchoolConnectionCore.create({endpoint,schoolId:school,schoolName:'مدرسة اختبار',username:'card-account'});
 assert.equal(await h.w.SchoolConnection.prepareSchoolCode(value),school);
 assert.equal(h.nodes.get('spLoginUsername').value,'PERSON');
 assert.equal(h.nodes.get('spLoginSchoolCode').value,school);
 assert.equal(h.calls.length,0);
});
test('first-device guidance appears only for missing-route errors and retains the three login values',()=>{
 const h=fixture(), values=['spLoginSchoolCode','spLoginUsername','spLoginPassword'].map(id=>h.nodes.get(id).value);
 assert.equal(h.w.SchoolConnection.firstLoginRequired523({code:'LOGIN_FAILED'}),false);
 assert.equal(h.nodes.has('schoolFirstLink440'),false);
 assert.equal(h.w.SchoolConnection.firstLoginRequired523({code:'SCHOOL_CONNECTION_REQUIRED'}),true);
 assert.equal(h.nodes.has('schoolFirstLink440'),false);
 assert.equal(h.calls.length,0);
 assert.deepEqual(['spLoginSchoolCode','spLoginUsername','spLoginPassword'].map(id=>h.nodes.get(id).value),values);
 assert.equal(h.calls.length,0);
});
test('a saved route, authenticated session, or demo cannot trigger first-device guidance',()=>{
 for (const kind of ['saved','authenticated','demo']) {
  const h=ready();
  if(kind==='authenticated')h.w.currentUser={id:'OWNER'};
  if(kind==='demo')h.w.SchoolEntryIsolation.demo=true;
  assert.equal(h.w.SchoolConnection.firstLoginRequired523({code:'SCHOOL_CONNECTION_REQUIRED'}),false,kind);
  assert.equal(h.nodes.has('schoolFirstLink440'),false);
  assert.equal(h.calls.length,0);
 }
});
