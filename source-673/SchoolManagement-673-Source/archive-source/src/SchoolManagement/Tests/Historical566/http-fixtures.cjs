'use strict';
const F=require('../Regression452/HistoricalBackend/fixtures.cjs'),fs=require('node:fs');
const {D,H}=F;
const cases=[];
const tables=['years','classes','students','guardians','studentGuardians292','enrollments','grades','academicHistory','historicalResultImports','invoices','payments','financialVouchers','expenses','financialYears','v12.operationLedger','v12.journalEntries','v12.journalLines'].map(s=>s.split('.'));
function seed(i){
 const d=F.base(),school='SCH-REGISTRATION510-CURRENT-'+String(i).padStart(3,'0');
 d.settings.schoolCode=school;d.v12.tenant.schoolId=school;d.users[0].username='registrationadmin510';return d;
}
function add(name,b,a){const changes=D.diff(b,a);cases.push({name,accepted:true,input:{before:b,after:D.apply(b,changes),actor:b.users[0],changes},verifyTables:tables});}
function request(d,year,term,names,subjects,tag,total=50){
 const label=year+' / '+(year+1),existing=d.years.find(y=>y.name===label);
 const r=F.request(d,{newYearLabel:label,academicYear:label,yearId:existing?.id,term:term===1?'الفصل الأول':'الفصل الثاني',commandId:'HIST452-566-HTTP-'+tag,fileName:'archive-'+year+'-'+term+'.xlsx',sheetName:'class-archive',className:'الصف الرابع أ',names,subjects,total,assessment:total===50?20:5,final:total===50?30:5});
 r.sheets[0].students.forEach((s,i)=>s.number='ACAD:QA'+i);return r;
}
const names=Array.from({length:240},(_,i)=>'Synthetic pupil '+i+' Shared family name '+Math.floor(i/3)),subjects=Array.from({length:6},(_,i)=>'Subject '+i);
let d=seed(0),p=H.prepare(d,d.users[0],request(d,2024,1,names,subjects,'LARGE-FIRST'));add('historical566.240-first-semester',d,p.after);
d=seed(1);p=H.prepare(d,d.users[0],request(d,2024,1,names,subjects,'LARGE-FIRST'));d=D.apply(d,D.diff(d,p.after));
p=H.prepare(d,d.users[0],request(d,2024,2,names,subjects,'LARGE-SECOND'));add('historical566.240-second-semester-existing-guardians',d,p.after);
d=seed(2);let after=d;
for(let y=2020;y<=2025;y++)for(let t=1;t<=2;t++){
 const r=request(after,y,t,['Synthetic long pupil family name','New pupil '+y+' Other family'],['Mathematics'],'SIX-'+y+'-'+t,y===2022?10:50);
 r.sheets[0].students[0].number='ACAD:SIX-YEARS';r.sheets[0].students[1].number='ACAD:NEW-'+y;
 r.sheets[0].className='الصف '+['','الأول','الثاني','الثالث','الرابع','الخامس'][y<=2022?y-2019:y-2020]+' الابتدائي';
 after=H.prepare(after,after.users[0],r).after;
}
add('historical566.six-years-two-terms-offline',d,after);
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
