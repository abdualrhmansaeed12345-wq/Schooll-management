'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const here=path.resolve(__dirname,'../../Resources/Raw');
const Core=require(path.join(here,'school-connection-core.js'));
const Print=require(path.join(here,'credential-print465.js'));
const connectionSource=fs.readFileSync(path.join(here,'school-connection.js'),'utf8');
const workspaceSource=fs.readFileSync(path.join(here,'workspace.js'),'utf8');
const code='SCH-CRNUKFGMPKUUSWHS443YNU6X';
const endpoint='https://school.example/api/sync';
function harness(){
 const appended=[],db={settings:{schoolName:'Synthetic School',schoolCode:code,syncUrl:endpoint},v12:{tenant:{schoolId:code,registered:true}}};
 const document={readyState:'loading',body:{appendChild(box){appended.push(box);}},addEventListener(){},getElementById(){return null;},createElement(tag){return {tag,innerHTML:'',querySelector(){return{focus(){}}}}}};
 const window={db,currentUser:null,SchoolConnectionCore:Core,SchoolSchoolSetup:{requirePublishedAccount(u){if(!u||u.active===false)throw Error('Not published');}},SchoolHybrid435:{profile(){return null;}},SchoolHosted489:{profile(id){return {schoolId:id,endpoint};}},SchoolSyncProfileCore:{schoolCode:x=>String(x||'').trim().toUpperCase()}};
 vm.runInNewContext(connectionSource,{window,document,URL,console,Error},{filename:'school-connection.js',timeout:3500});
 return {window,appended};
}
function account(username,overrides={}){return {id:username,username,name:'Synthetic '+username,schoolId:code,active:true,...overrides};}
test('WhatsApp message uses the verified complete SCH1 card, not the short school code field',()=>{
 const {window}=harness(),u=account('student560'),card=window.SchoolConnection.forAccount(u);
 assert.match(card,/^SCH1\.[A-Za-z0-9_-]+$/);
 const parsed=Core.parse(card);
 assert.equal(parsed.s,code);
 assert.equal(parsed.u,u.username);
 assert.equal(parsed.e,endpoint);
 assert.equal(parsed.hp,1);
 const message=window.SchoolConnection.message(u,'temporary560');
 assert(message.includes('رمز اتصال المدرسة الكامل (SCH1): '+card));
 assert(message.includes('كلمة المرور المؤقتة: temporary560'));
 assert(!message.includes('رمز المدرسة المختصر:'));
 assert(!message.includes('رمز المدرسة المختصر'));
});
test('copy credential card displays full SCH1 and no short-only code',()=>{
 const {window,appended}=harness();
 const user=account('teacher560'),connection=window.SchoolConnection.forAccount(user);
 window.SchoolConnection.card(user);
 assert.equal(appended.length,1);
 const html=appended[0].innerHTML;
 assert(html.includes(connection));
 assert(html.includes('نسخ رمز اتصال المدرسة الكامل'));
 assert(html.includes('id="scSchool490"'));
 assert(!html.includes('نسخ رمز المدرسة المختصر'));
 assert(!html.includes('رمز المدرسة المختصر'));
});
test('foreign-school user never receives the full school connection card',()=>{
 const {window}=harness();
 assert.throws(()=>window.SchoolConnection.forAccount(account('foreign560',{schoolId:'SCH-DIFFERENT560'})),/مدرسة أخرى/);
 assert.throws(()=>window.SchoolConnection.message(account('inactive560',{active:false}),'pw'),/Not published|موقوف/);
});
test('A4 credential cards print full SCH1 for every user, never short label or short login instruction',()=>{
 const {window}=harness();
 const users=[account('student560'),account('parent560')];
 const cards=users.map(u=>({schoolCode:code,connectionCode:window.SchoolConnection.forAccount(u),schoolName:'School',username:u.username,role:'مستخدم',downloadQr:'<svg></svg>',temporaryPassword:'tmp560'}));
 for(const rowsPerPage of [3,4]){
  const html=Print.document(cards,{rowsPerPage});
  for(const card of cards)assert(html.includes(card.connectionCode));
  assert(html.includes('رمز اتصال المدرسة الكامل (SCH1)'));
  assert(!html.includes('رمز المدرسة المختصر'));
  assert(!html.includes('ادخل بالرمز المختصر'));
 }
});
test('printing never downgrades to a short code if verified full SCH1 code is missing',()=>{
 const {window}=harness(); const u=account('student560');
 assert.throws(()=>Print.document([{schoolCode:code,username:u.username,downloadQr:'<svg></svg>'}]),/رمز اتصال المدرسة الكامل/);
 assert.throws(()=>Print.document([{schoolCode:code,connectionCode:'SCH-TOO-SHORT',username:u.username,downloadQr:'<svg></svg>'}]),/رمز اتصال المدرسة الكامل/);
});
test('batch and single WhatsApp use the validated message, print producer supplies per-user SCH1',()=>{
 assert.match(workspaceSource,/const cards=users\.map\(u=>\{const connectionCode=w\.SchoolConnection\.forAccount\(u\);/);
 assert.match(workspaceSource,/schoolCode,connectionCode,role:/);
 assert.match(workspaceSource,/const text=w\.SchoolConnection\.message\(u,pw\)/);
 assert.match(workspaceSource,/رمز اتصال المدرسة الكامل \(SCH1\):/);
 assert(!workspaceSource.includes('رمز المدرسة المختصر</label>'));
 assert(!workspaceSource.includes('رمز المدرسة المختصر: <b'));
});
