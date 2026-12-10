'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const Q=require('../Sync445/year-fixture.cjs'),H=require('../../Resources/Raw/academic-history292-core.js'),Cards=require('../../Resources/Raw/credential-print465.js');
const out=process.argv[2],d=Q.fixture(),user=d.users[0];
fs.mkdirSync(out,{recursive:true});
d.settings.schoolName='مدرسة اختبار الطباعة';d.students[0].name='طالب تجريبي';d.students[0].studentNo='QA-635';
const model=H.build(d,'S1',{user}),year=model.years.find(y=>String(y.id)==='1'),group=year.classes[0];
const academic=H.documentHtml(d,model,{mode:'term-final',yearKey:year.key,classKey:group.key,termKey:'term1',user});
const Connection=require('../../Resources/Raw/school-connection-core.js');
const credentials=Cards.document(Array.from({length:6},(_,i)=>({schoolName:'مدرسة اختبار',schoolCode:'SCH-REPORTXYZ',name:'طالب تجريبي '+i,username:'synthetic'+i,connectionCode:Connection.create({endpoint:'https://synthetic.invalid/api/sync',schoolId:'SCH-REPORTXYZ',schoolName:'مدرسة اختبار',username:'synthetic'+i}),role:'ولي الأمر',roleKey:'parent',children:['طالب تجريبي'],downloadQr:'<svg></svg>',connectionQr:'<svg></svg>'})),{rowsPerPage:3});
const w={db:d,currentUser:user,SchoolCertificateCore:{profile:()=>({name:d.settings.schoolName,ministry:'وزارة التربية والتعليم'})}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../Resources/Raw/official-finance-print250.js'),'utf8'),{window:w,document:{addEventListener(){}},Intl,Date});
const invoice=w.SchoolFinancePrint250.invoiceHtml(d.invoices[0]);
for(const [name,html] of Object.entries({academic,credentials,invoice,a5:'<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>@page{size:A5 portrait;margin:5mm}</style><body><h1>اختبار حجم A5</h1></body></html>'})){
 assert(html.includes('<html'));fs.writeFileSync(path.join(out,name+'.html'),html);
}
fs.writeFileSync(path.join(out,'SYNTHETIC635'),'synthetic only');
