'use strict';
// Synthetic fixtures only. Importing does not start tests or access runtime school data.
const A=require('../../Resources/Raw/academic-structure292-core.js'),Q=require('../Sync445/year-fixture.cjs'),D=require('../../Resources/Raw/operation-delta250.js');
const clone=x=>structuredClone(x),options={yearId:2,sourceYearId:1,branchId:'',minGrade:1,maxGrade:2,sections:'أ,ب',capacity:35,copySubjects:true,copyTeachers:true};
function fixture(gender='mixed',layout='classes'){
 const d=Q.fixture();d.settings.schoolProfile={educationGender:gender,educationLayout306:layout};
 d.classes=d.classes.map(c=>({...c,gender:gender==='mixed'?'boys':gender,section:'أ',capacity:35}));
 if(gender==='mixed'){
  d.classes.push({...clone(d.classes[0]),id:'GIRLS1',gender:'girls',section:'أ',name:'Synthetic girls grade1'});
  const pupil=d.students.find(s=>s.id==='S2');pupil.classId='GIRLS1';pupil.gender='girls';
  for(const key of ['enrollments','grades','monthlyAssessments'])for(const row of d[key]||[])if(row.studentId==='S2')row.classId='GIRLS1';
  d.classCurricula.push({...clone(d.classCurricula[0]),id:'CUR-G1',classId:'GIRLS1'});
 }
 for(const s of d.students)if(!s.gender)s.gender=gender==='girls'?'girls':'boys';
 d.staff=[{id:'T1',name:'Synthetic teacher',type:'teacher',active:true}];
 d.staffYears=[{id:'TY1',yearId:1,staffId:'T1',active:true}];
 d.classSubjects=[{id:'AS1',classId:'C1',subjectId:'SUB1',yearId:1,staffId:'T1',teacherId:'T1',weeklyPeriods:1,active:true}];
 A.init(d);return d;
}
function input(before,after){return {before,after,actor:clone(before.users[0]),changes:D.diff(before,after)};}
function structure(){const before=fixture(),after=clone(before);A.applyStructure489(after,after.users[0],options);return input(before,after);}
function share(){const before=fixture(),after=clone(before);Q.E.linkSharedBook489(after,after.users[0],{bookId:'B1',yearId:1,officialGradeCode489:'YE-G01',classIds:['C1','GIRLS1']});return input(before,after);}
function addBookInvoice(d,gender='boys',quantity=1,id='BOOK-'+gender){
 const classId=gender==='girls'?'GIRLS1':'C1',studentId=gender==='girls'?'S2':'S1';
 const invoice=Q.E.invoice(d,d.users[0],{id,number:'QA489-'+id,studentId,classId,date:'2026-10-25',term:'الفصل الأول',items:[{type:'book',bookId:'B1',warehouseId:'W1',quantity,unitPrice:500}]});
 Q.F.postInvoiceJournal(d,d.users[0],invoice);return invoice;
}
function invoiceBoys(){const before=share().after,after=clone(before);addBookInvoice(after,'boys');return input(before,after);}
function invoiceGirls(){const before=invoiceBoys().after,after=clone(before);addBookInvoice(after,'girls');return input(before,after);}
module.exports={fixture,options,structure,share,invoiceBoys,invoiceGirls,addBookInvoice,input,clone,A,Q,D};

function crossGrade(){const x=share();x.after.schoolBooks.find(b=>b.id==='B1').sharedClassIds489.push('C2');return input(x.before,x.after);}
function oversell(){
 const before=invoiceBoys().after;before.settings.offlineSalesBackorder=true;const after=clone(before),book=after.schoolBooks.find(b=>b.id==='B1');
 // Model an old/forged client that omitted the new shared-stock guard, while preserving valid invoice arithmetic and journal.
 book.sharedStock489=false;addBookInvoice(after,'boys',20,'BOOK-OVERSELL');book.sharedStock489=true;
 return input(before,after);
}
module.exports.crossGrade=crossGrade;module.exports.oversell=oversell;

function legacyStructure(){const before=Q.fixture(),after=clone(before);A.applyStructure489(after,after.users[0],options);return input(before,after);}
module.exports.legacyStructure=legacyStructure;
