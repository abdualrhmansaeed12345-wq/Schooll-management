'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const H=require(path.join(raw,'academic-history292-core.js')),A=require(path.join(raw,'academic-structure292-core.js'));
function fixture(){
 const h=require('../AcademicPrint708/fixture.cjs').fixture(6),db=h.db;
 db.settings.schoolName='مدرسة التحقق التجريبي ٧٠٩';db.settings.schoolCode='SCH-QA709';db.v12.schoolProfile.name=db.settings.schoolName;db.settings.schoolProfile.name=db.settings.schoolName;
 db.settings.academicYearId=1;db.settings.closedYearIds=["Y0"];
 db.years.push({id:'Y0',name:'2025 / 2026',start:'2025-08-01',archived:true,closed:true,active:false});
 db.classes[0].name='الصف الأول الأساسي';db.classes[0].gradeOrder=1;db.classes[0].branchId='B1';db.classes[0].yearId=1;
 db.classes[1].name='الصف الثاني الأساسي';db.classes[1].gradeOrder=2;db.classes[1].branchId='B1';db.classes[1].yearId=1;
 db.classes.unshift({id:'C10',name:'الصف العاشر',gradeOrder:10,yearId:1,branchId:'B1',active:true});
 db.classes.push({id:'OLD',name:'الصف الثاني عشر — السنة السابقة',gradeOrder:12,yearId:'Y0',branchId:'B2',active:false,historicalOnly:true});
 db.v12.branches250=[{id:'B1',name:'الفرع الأول',active:true},{id:'B2',name:'الفرع الثاني',active:true}];
 db.students[0].name='أحمد طالب تجريبي';db.students[0].gender='ذكر';db.students[0].classId='C1';db.students[0].branchId='B1';
 db.students.push({id:'GRAD709',name:'ليلى خريجة تجريبية',studentNo:'QA-G709',classId:'OLD',branchId:'B2',gender:'أنثى',status:'graduated',active:false});
 db.enrollments.push({id:'EN-G709',studentId:'GRAD709',classId:'OLD',yearId:'Y0',branchId:'B2',status:'graduated',active:false});
 db.academicHistory.push({id:'H-G709',studentId:'GRAD709',classId:'OLD',yearId:'Y0',branchId:'B2',term:'الفصل الأول',subjectId:'SUB',score:44,maximum:50,result:'passed'});
 db.suppliers=[{id:'SUP1',name:'مورد القرطاسية التجريبي',branchId:'B1',active:true},{id:'SUP2',name:'مورد الملابس التجريبي',branchId:'B2',active:true}];
 db.staff=[{id:'STAFF709',name:'موظف تجريبي',branchId:'B1',type:'معلم',active:true}];
 db.financialAccounts=[{id:'CASH1',name:'صندوق المدرسة التجريبي',type:'cash',currency:'YER',active:true,branchId:'B1'},{id:'BANK1',name:'البنك التجريبي الأول',type:'bank',currency:'YER',active:true,branchId:'B1'},{id:'BANK2',name:'البنك التجريبي الثاني',type:'bank',currency:'YER',active:true,branchId:'B2'}];
 return {db,user:db.users[0]};
}
function reportHost(){
 const host=require('../ReportPermissions497/harness.cjs').host({role:'admin'}),f=fixture();Object.assign(host.db,f.db);host.user.isFullAdmin=true;host.db.users.push(host.user);
 Object.assign(host.w,{SchoolAcademicStructure292Core:A,SchoolAcademicHistory292Core:H,SchoolCertificateCore:require(path.join(raw,'certificate-core.js'))});
 Object.assign(host.center.centerState,{yearId:1,from:'2026-09-01',to:'2026-12-31',branchId:''});return host;
}
function studentHost(db=fixture().db){
 const content={innerHTML:''},events={},document={readyState:'loading',body:{classList:{add(){},remove(){}}},getElementById:id=>id==='content'?content:null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(n,f)=>(events[n]??=[]).push(f)};
 const context=vm.createContext({db,currentUser:db.users[0],document,console,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,structuredClone,queueMicrotask,toast(){},setContent(_title,html){content.innerHTML=html;}});context.window=context;context.globalThis=context;
 for(const name of ['erp-core','role-permissions292-core','student-management292-core','academic-structure292-core','academic-core','financial-year326-core','v60-core','portal-core','student-management292','year-registration292'])vm.runInContext(fs.readFileSync(path.join(raw,name+'.js'),'utf8'),context,{filename:name+'.js'});
 return {db,w:context,content,events,students:context.SchoolStudentManagement292,registration:context.SchoolYearRegistration292};
}
module.exports={root,raw,H,A,fixture,reportHost,studentHost};
