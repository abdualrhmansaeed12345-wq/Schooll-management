'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),Cards=require('../../Resources/Raw/credential-print465.js');
const read=name=>fs.readFileSync(path.join(root,'Resources/Raw',name),'utf8');
const schoolA='SCH-PUBLICA55',schoolB='SCH-PUBLICB55';
const make=(schoolCode,username,role='student')=>({schoolCode,schoolName:'مدرسة اختبار',username,name:'صاحب الحساب '+username,role,temporaryPassword:'Temporary552X',downloadQr:'<svg class="download-only"></svg>',connectionCode:'SCH1.PRIVATE-PUBLIC-FIRST-LINK552',connectionQr:'<svg class="private-first-link"></svg>'});
for(const role of ['student','parent','teacher','accountant','schoolManager','driver'])test(role+': printed user card uses only the school-specific short code and account, not long public connection data',()=>{
 const text=Cards.document([make(schoolA,role+'552',role)],{rowsPerPage:3});
 assert(text.includes(schoolA));assert(text.includes(role+'552'));
 assert(text.includes('رمز المدرسة المختصر'));assert(text.includes('Temporary552X'));
 assert(!text.includes('SCH1.PRIVATE-PUBLIC-FIRST-LINK552'));assert(!text.includes('class="private-first-link"'));
 assert(text.includes('QR لتنزيل التطبيق، وليس لتسجيل الدخول'));
});
test('two different school codes may never be put in one credential print sheet',()=>{
 assert.throws(()=>Cards.document([make(schoolA,'a'),make(schoolB,'b')]),/مدارس مختلفة/);
});
test('separate schools can independently print consistent credentials with no shared fixed VPS',()=>{
 const first=Cards.document([make(schoolA,'student_a')]),second=Cards.document([make(schoolB,'student_b')]);
 assert(first.includes(schoolA));assert(!first.includes(schoolB));assert(second.includes(schoolB));assert(!second.includes(schoolA));
});
test('account printing never requests public QR from the account owner',()=>{
 const ui=read('workspace.js'),school=read('school-connection.js');
 assert(!ui.includes("button('public-school-link552','بطاقة ربط المدرسة العامة QR')"));
 assert(!ui.includes("'public-school-link552':"));
 assert(school.includes('function publicCard508()'));
 assert(school.includes("if(!hybrid&&!hosted)throw Error('لم يتوفر ملف اتصال عام متحقق"));
 assert(school.includes("const value=C.create({endpoint,schoolId:school"));
 assert(school.includes('async function showQr508()'));
});
test('sent-account preview and message both contain the short code, not long SCH1 setup data',()=>{
 const ui=read('workspace.js'),connection=read('school-connection.js');
 assert(ui.includes('رمز المدرسة المختصر: <b dir="ltr">'));
 assert(ui.includes('الدخول بالرمز المختصر واسم المستخدم وكلمة المرور فقط'));
 assert(!ui.includes('قد تتضمن الرسالة رمز ربط عام SCH1 مرة واحدة'));
 assert(!ui.includes('لا تتضمن الرسالة رمز اتصال طويلًا'));
 assert(connection.includes("'\\nرمز المدرسة المختصر: '+school"));
 assert(!connection.includes("'\\nرمز الربط الكامل لأول مرة: '+forAccount(account)"));
});
test('login remains exactly three credential fields while public setup never authenticates by unverified short code alone',()=>{
 const html=read('index.html'),entry=read('entry-workspace.js'),school=read('school-connection.js');
 for(const field of ['spLoginUsername','spLoginPassword','spLoginSchoolCode'])assert(html.includes('id="'+field+'"'));
 assert(entry.includes('SCHOOL_CONNECTION_REQUIRED'));
 assert(school.includes('const verified=await w.SchoolHosted489.connectExisting490(address,code)'));
 assert(school.includes('if(verified?.schoolId!==code)'));
});
