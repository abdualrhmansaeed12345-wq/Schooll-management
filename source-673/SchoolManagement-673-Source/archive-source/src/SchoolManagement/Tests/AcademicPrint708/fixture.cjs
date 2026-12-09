'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Q=require('../Sync445/year-fixture.cjs');
const H=require('../../Resources/Raw/academic-history292-core.js');
const C=require('../../Resources/Raw/certificate-core.js');
function fixture(count=6){
 const db=Q.fixture(),user=db.users[0],at='2026-10-25T00:00:00Z';
 db.settings.schoolName='مدرسة اختبار السجل الأكاديمي';
 db.settings.printHeaderText='نموذج تحقق ببيانات تجريبية';
 db.settings.printFooterText='إدارة المدرسة · متابعة التحصيل الدراسي';
 db.settings.schoolProfile=db.v12.schoolProfile={name:db.settings.schoolName,printHeaderRight:'وزارة التربية والتعليم\nمكتب التربية والتعليم\nالإدارة التعليمية',printHeaderLeft:'إدارة شؤون الطلاب\nقسم المتابعة والتقييم'};
 db.students[0].name='طالب تجريبي للسجل الشهري';db.students[0].studentNo='QA-708-001';
 db.years[0].name='2026 / 2027';db.classes[0].name='الصف السادس الأساسي';db.classes[0].section='أ';db.gradeLevels292[0].name='الصف السادس الأساسي';
 const names=['القرآن الكريم','التربية الإسلامية','اللغة العربية','العلوم','الاجتماعيات','الرياضيات','اللغة الإنجليزية','الحاسوب','التربية الفنية','التربية البدنية','القراءة','الكتابة'];
 const monthly=db.monthlyAssessments.filter(r=>r.studentId==='S1'),grades=db.grades.filter(r=>r.studentId==='S1');
 db.subjects[0].name=names[0];
 for(let i=2;i<=count;i++){
  const subjectId='SUB'+i;db.subjects.push({id:subjectId,name:names[i-1]||'مادة إضافية '+i,active:true});
  db.classCurricula.push({...db.classCurricula[0],id:'CUR708-'+i,subjectId,order:i});
  for(const base of monthly){const row={...base,id:base.id+'-708-'+i,subjectId};db.monthlyAssessments.push(row);Q.G.approveImported387(db,row,user,{id:'APP-'+row.id,at});}
  for(const base of grades){const row={...base,id:base.id+'-708-'+i,subjectId};db.grades.push(row);Q.G.approveImported387(db,row,user,{id:'APP-'+row.id,at});}
 }
 const model=H.build(db,'S1',{user}),year=model.years.find(y=>String(y.id)==='1'),group=year.classes[0];
 return{db,user,model,year,group};
}
function document(h,mode='monthly'){
 return H.documentHtml(h.db,h.model,{mode,yearKey:h.year.key,classKey:h.group.key,termKey:mode==='year'?'all':'term1',month:'2026-09',user:h.user});
}
function printHost(h){
 const window={db:h.db,currentUser:h.user,SchoolCertificateCore:C,addEventListener(){}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../Resources/Raw/operations.js'),'utf8'),{window,document:{getElementById:()=>null,addEventListener(){}},setTimeout(){},clearTimeout(){},Intl,Date});
 return window.SchoolPrint;
}
module.exports={fixture,document,printHost};
