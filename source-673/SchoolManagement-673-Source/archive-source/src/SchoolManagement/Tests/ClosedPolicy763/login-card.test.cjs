'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const Core=require('../../Resources/Raw/school-connection-core.js');
const Print=require('../../Resources/Raw/credential-print465.js');
const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/school-connection.js'),'utf8');
const schoolId='SCH-TESTSCHOOL763',endpoint='https://school.example/api/sync';
function host(){
 const db={settings:{schoolName:'QA',schoolCode:schoolId,syncUrl:endpoint},v12:{tenant:{schoolId,registered:true}}};
 const window={db,SchoolConnectionCore:Core,SchoolSyncProfileCore:{schoolCode:x=>String(x).trim()},
  SchoolHosted489:{profile:()=>({schoolId,endpoint})},SchoolSchoolSetup:{requirePublishedAccount(u){if(!u.published)throw Error('Unpublished');}}};
 vm.runInNewContext(source,{URL,console,window,document:{readyState:'loading',addEventListener(){}}});
 return window.SchoolConnection;
}
for(const role of ['admin','manager','teacher','classHead','parent','student','driver','employee','accountant','cashier','controller','archivist','socialworker']){
 test('full connection card round trip and tenant checks for '+role,()=>{
  const api=host(),user={role,active:true,published:true,schoolId,username:'user-'+role,name:'اختبار'};
  const code=api.forAccount(user),info=Core.parse(code);
  assert.equal(info.s,schoolId);assert.equal(info.u,user.username);assert.equal(info.e,endpoint);
  const message=api.message(user,'test-only');
  assert.equal(message.split(code).length,2);assert(message.includes(user.username));
  const cards=[{schoolCode:schoolId,username:user.username,connectionCode:code,role,downloadQr:'<svg></svg>'}];
  for(const rowsPerPage of [3,4])assert(Print.document(cards,{rowsPerPage}).includes(code));
  for(const invalid of [{active:false},{published:false},{deletedAt:1},{schoolId:'SCH-OTHER'}])assert.throws(()=>api.message({...user,...invalid},'test-only'));
 });
}
