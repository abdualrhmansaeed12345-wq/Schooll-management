'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const base=path.resolve(__dirname,'../../Resources/Raw'),read=name=>fs.readFileSync(path.join(base,name),'utf8');
const schoolId='SCH-VALIDCODE553';
test('actual personal login message contains username, password and short code only',()=>{
 const w={db:{settings:{schoolCode:schoolId,schoolName:'مدرسة الاختبار',syncUrl:'https://school.example/api/sync'},v12:{tenant:{registered:true,schoolId}}},
 SchoolConnectionCore:{create:()=>"SCH1.UNWANTED-LONG-CONNECTION"},
 SchoolSchoolSetup:{requirePublishedAccount:()=>true},
 SchoolHybrid435:{profile:()=>null},SchoolHosted489:{profile:()=>null}};
 const d={readyState:'loading',addEventListener(){}};
 vm.runInNewContext(read('school-connection.js'),{window:w,document:d});
 const msg=w.SchoolConnection.message({id:'U553',schoolId,username:'teacher553',name:'معلم',active:true},'pass553');
 assert(msg.includes(schoolId));assert(msg.includes('teacher553'));assert(msg.includes('pass553'));
 assert(!msg.includes('SCH1.'));assert(!msg.includes('رمز الربط الكامل'));assert(!msg.includes('QR'));
});
test('user accounts and the login error do not demand QR or manual VPS URL',()=>{
 const ui=read('workspace.js'),login=read('entry-workspace.js'),connection=read('school-connection.js');
 assert(!ui.includes("button('public-school-link552'"));
 assert(!ui.includes("'public-school-link552':"));
 assert(ui.includes('الدليل المعتمد'));
 assert(!connection.includes("'\\nرمز الربط الكامل لأول مرة: '+forAccount(account)"));
 assert(connection.includes('يجب أن تنشر الإدارة عنوان استضافتها في دليل المدارس المعتمد'));
 assert(login.includes('directoryStatus449'));
 assert(login.includes('لم تُرسل كلمة المرور قبل التحقق من هوية المدرسة'));
 assert(login.includes('لا يحتاج المستخدم إلى QR أو عنوان الاستضافة'));
});
test('short-code lookup validates directory-signed route before authenticating',()=>{
 const cs=fs.readFileSync(path.resolve(__dirname,'../../SchoolDirectory449.cs'),'utf8');
 assert(cs.includes('ResolveEndpoint'));
 assert(cs.includes('await Client.SendAsync(request'));
 assert(cs.includes('SchoolRouteAttestation449.Verify(proofText, school)'));
 assert(cs.includes('return new Lookup(null, "SCHOOL_DIRECTORY_UNAVAILABLE")'));
});
