'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const A=require('../AcademicPrint708/fixture.cjs'),C=require('../../Resources/Raw/certificate-core.js');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const logo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHgAAABaCAIAAAD8YgW4AAAEKElEQVR4nO3df0zUdRzH8ffhgQjKD887OsDDDjKYkReQFAUooB4zDa4iW8o0ZGnuUmNzzZVgsdZqIi65moptF2Wbhc5yulEt9dSpCZmcPxgxmuUsPPCgyx8w1h/fjVHrtiu/9yrt9fjrvt/73O2z5z73/d5t3+9OE3u/TSj4Qv7tCfxfMDQIQ4MwNAhDgzA0CEODaP09sWv5DeQ87hhPvTf2L/dzRYMwNAhDg/g9Ro/m77hDikDOZ1zRIAwNwtAgDA3C0CAMDcLQIAwNwtAgDA3C0CAMDcLQIAwNwtAgDA3C0CAMDcLQIAwNwtAgDA3C0CABXdfxdz1bUrBsYfHg4JBWO+bdps937Tuk7F9sK3p7XWX63Od7PFeVPY1vvWTQxYhIWKg2OSk+JX9J1PgIR61dFxvl6et/4ZV3+n/9LSnBUPfq8rBQre/adXu1Y+S1txf1QxfkWBaVFpZU1ngHfNETIj/esu6ny1eOnjorItb8rK0f7ZuTm/Hhnq+UwRVr65QHi21FicZJIlJV+eTRU2cdH3y2snzBmgrbhs1N9etX1O9oPnj8TH52+ssryqpqt6o+ZwD1Dx32JSXr65zeAZ+IeAd81Zucq58rFZFx4WMjxoU7m7+Yk5f5p5doNJplC63bd+4Xkdm5Gc0HjohI8wGXMvK+1Cmuk24RcZ10581IV33CGOqHvtec8N35rpHN0+e6UpNNIlKYY/nySFtn9yVTvCEs9A+fJGt+Vlt7Z0+vV0T0uuhfPH0i8vOVPr0uRkTcHT8Uz3xQROYVZit7bkdBPxlqRBMZES4ixbNmlM3La2l606ifmJM1bfSYleULtjj3+nuHVTWOp+fP3Nv42mSj/ubgULAnHCTqH6PPd16cnmY+8e0FZXN6mvlC18UxISEpSca8sioRKcixzM3L/PrYaWVAZvo93gFfZ/clZbPH4zXoYi/39MZNilXOe08U51as3XhzcCjZZHysMFv1CWOov6I3v797w5ryqPERIhI9IbJ69aL6xt3ZD6S2d3QrA461nit42DIy/sWlJQ2jlnPL4Vab9RERsVkfbTncKiKWacmzczNE5JnHZ32636X6hDHUX9EHj5+Jj9Pt2VYzPDw89e5EEZmSGGdKMBw60a4MuHb9Rk+vd6o5saPrR7PpLqN+ovKdRLFx2yeOWvv8ooeUr3ciUrPJ2fC6fdXS0jb392807FR9whgaf/eCj77m91auj9bFRKWlTHZ94/7H7/DfF0iroJ8MPVf77+zKAeJPcBCGBmFoEIYGYWgQhgZhaBCGBmFoEIYGYWgQhgZhaBCGBmFoEIYGYWgQhgZhaBCGBmFoEIYGYWgQhgZhaBCGBmFoEIYGYWgQhgZhaBCGBgno1gr+g8Wt44oGYWgQhgbxe1cWqYsrGoShQRgahKFBGBqEoUEYGuR3bg0QyamLoO0AAAAASUVORK5CYII=';
const layout=()=>({version:1,right:[{font:'naskh',size:12,bold:true},{font:'tahoma',size:9,bold:false},{font:'tahoma',size:8,bold:false}],left:[{font:'tahoma',size:9,bold:true},{font:'tahoma',size:8,bold:false}],below:[{font:'arial',size:9,bold:true}]});
function fixture({rich=true,count=6}={}){
 const h=A.fixture(count),db=h.db;
 db.settings.schoolName='مدرسة التحقق التجريبية';db.settings.schoolLogo=logo;
 db.settings.printHeaderText='التعليم مسؤولية مشتركة';db.settings.printFooterText='نسخة رسمية من سجلات المدرسة\nهاتف تجريبي: 000000000';
 const profile={...db.v12.schoolProfile,name:db.settings.schoolName,logo,schoolType:'private',educationGender:'mixed',educationLayout306:'shared',genderPolicy404:{version:1,autoCreateSections:false,rules:[]},configured:true};
 if(rich)profile.printHeaderLayout709=layout();
 db.settings.schoolProfile=structuredClone(profile);db.v12.schoolProfile=structuredClone(profile);
 db.students[0].name='طالب اختبار الطباعة';db.students[0].guardianId='G709';
 db.guardians=[{id:'G709',name:'ولي أمر تجريبي',phone:'000000000'}];
 db.financialAccounts.push({id:'CASH709',name:'الصندوق الرئيسي',type:'cash',currency:'YER',active:true});
 const common={yearId:1,date:'2026-12-03',accountId:'CASH709',method:'نقداً',amount:125000,currency:'YER',createdBy:h.user.id,reference:'SYNTHETIC-709'};
 const receipt={...common,id:'RC709',number:'RV-709-0001',type:'receipt',studentId:'S1',invoiceId:db.invoices[0]?.id,description:'سداد القسط الدراسي ورسوم الزي المدرسي'};
 const payment={...common,id:'PV709',number:'PV-709-0001',type:'payment',partyName:'خياط المدرسة التجريبي',description:'دفعة أولى من أجرة تفصيل الزي المدرسي'};
 return {...h,receipt,payment};
}
function printHost(h){
 const w={db:h.db,currentUser:h.user,SchoolCertificateCore:C,SchoolFinancialYear326:require('../../Resources/Raw/financial-year326-core.js'),addEventListener(){}};
 const context={window:w,document:{getElementById:()=>null,addEventListener(){}},setTimeout(){},clearTimeout(){},Intl,Date};
 for(const name of ['operations','official-finance-print250'])vm.runInNewContext(fs.readFileSync(path.join(raw,name+'.js'),'utf8'),context,{filename:name+'.js'});
 return {window:w,print:w.SchoolPrint,finance:w.SchoolFinancePrint250};
}
function documents(){
 const h=fixture(),p=printHost(h),long={...h.receipt,id:'LONG709',number:'RV-709-LONG',allocations:Array.from({length:34},(_,index)=>({targetType:'invoice',targetId:'ALLOC709-'+String(index+1).padStart(2,'0'),amount:1000+index,currency:'YER'}))};
 const bare=fixture({rich:false});bare.db.settings.schoolProfile=bare.db.v12.schoolProfile={};bare.db.settings.schoolName='';bare.db.settings.schoolLogo='';bare.db.settings.printHeaderText='';
 const report=p.print.reportDocument476('كشف حساب تجريبي','<table><thead><tr><th>البيان</th><th>المبلغ</th></tr></thead><tbody><tr><td>رسوم دراسية</td><td>125000</td></tr></tbody></table>',{key:'finance'});
 return {receipt:p.finance.voucherHtml(h.receipt),payment:p.finance.voucherHtml(h.payment),long:p.finance.voucherHtml(long),report,monthly:A.document(h),bare:printHost(bare).finance.voucherHtml(bare.receipt)};
}
module.exports={fixture,printHost,documents,layout,raw,logo};
