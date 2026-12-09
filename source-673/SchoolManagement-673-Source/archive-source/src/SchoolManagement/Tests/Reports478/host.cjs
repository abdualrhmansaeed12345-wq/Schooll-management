'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const project=process.env.REPORTS478_PROJECT_ROOT||path.resolve(__dirname,'../..');
const raw=path.join(project,'Resources','Raw');
const before=process.env.REPORTS478_BEFORE_ROOT||path.join(project,'artifacts','Upgrade478','BeforeReports');
const TERM1='الفصل الأول',TERM2='الفصل الثاني',ANNUAL='السنة كاملة';
const original=()=>path.join(before,'Resources','Raw','result-print265.js');
const logo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
function fixture(count=6,subjects=8){
 const db={settings:{schoolName:'مدرسة التقارير التجريبية 478',schoolCode:'SCH-QA478ONLY',academicYearId:'Y478',printHeaderText:'وزارة التربية والتعليم\nإدارة الاختبار الاصطناعي',printFooterText:'نسخة اصطناعية للمراجعة فقط',logo,baseCurrency:'YER',passMark:50},years:[{id:'Y478',name:'2026 / 2027',active:true}],classes:[{id:'C478',yearId:'Y478',name:'الصف التجريبي — أ',gradeOrder:5,active:true}],students:[],enrollments:[],subjects:[],classSubjects:[],grades:[],v12:{tenant:{schoolId:'SCH-QA478ONLY'}}};
 for(let j=0;j<subjects;j++){db.subjects.push({id:'M'+j,name:'المادة '+String(j+1).padStart(2,'0')});db.classSubjects.push({id:'CS'+j,yearId:'Y478',classId:'C478',subjectId:'M'+j,active:true});}
 for(let i=0;i<count;i++){db.students.push({id:'S'+i,fullName:'طالب اصطناعي '+String(i+1).padStart(4,'0'),studentNo:'QA478-'+String(i+1).padStart(4,'0'),classId:'C478',active:true});db.enrollments.push({id:'E'+i,studentId:'S'+i,yearId:'Y478',classId:'C478',status:'active'});for(let j=0;j<subjects;j++)for(const term of [TERM1,TERM2])db.grades.push({id:'G'+i+'-'+j+'-'+(term===TERM1?1:2),studentId:'S'+i,yearId:'Y478',classId:'C478',subjectId:'M'+j,term,assessment:20,termExam:25-i%5,total:45-i%5});}
 return db;
}
function host({db=fixture(),old=false,instrument=false,strict=false}={}){
 const elements=new Map(),printed=[],messages=[];let reads=0;
 if(instrument)for(const grade of db.grades){const value=grade.studentId;Object.defineProperty(grade,'studentId',{enumerable:true,configurable:true,get(){reads++;return value;}});}
 const document={getElementById(id){if(!elements.has(id))elements.set(id,{id,value:'',style:{},textContent:'',hidden:true,scrollIntoView(){}});return elements.get(id);},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];},head:{appendChild(node){elements.set(node.id,node);}},createElement(){return {style:{},setAttribute(){},classList:{add(){}}};},body:{classList:{add(){}},appendChild(){}}};
 const w={db,currentUser:{id:'QA478-ADMIN',role:'admin',isFullAdmin:true},SchoolErpCore:{admin:u=>u?.role==='admin',can:()=>false},SchoolPortalCore:{today:()=> '2026-11-02'},SchoolCertificateCore:{profile:()=>({name:w.db.settings.schoolName,logo:w.db.settings.logo,ministry:'وزارة التربية والتعليم',educationOffice:'إدارة الاختبار الاصطناعي'})},addEventListener(){},setContent(title,html){w.content={title,html};},toast:message=>messages.push(message)};
 class Clock extends Date{constructor(...args){super(...(args.length?args:['2026-11-02T10:00:00.000Z']));}static now(){return new Date('2026-11-02T10:00:00.000Z').getTime();}}
 const context={window:w,document,console,Date:Clock,Intl,Map,Set,localStorage:{getItem:()=>null,setItem(){}},setTimeout(){},clearTimeout(){}};
 w.SchoolGradePolicyCore=require(path.join(raw,'grade-policy-core.js'));
 if(strict){const policy=w.SchoolGradePolicyCore.defaults();policy.termAssessment={...policy.termAssessment,source:'manual',allowTeacherOverride:true};db.years[0].gradePolicy={assessmentPolicy:policy};db.grades.forEach(g=>{g.assessmentOverride=20;g.approved=true;});}
 vm.runInNewContext(fs.readFileSync(path.join(raw,'operations.js'),'utf8'),context,{filename:'operations.js'});
 vm.runInNewContext(fs.readFileSync(old?original():(process.env.REPORTS478_RESULT_FILE||path.join(raw,'result-print265.js')),'utf8'),context,{filename:old?'before/result-print265.js':'result-print265.js'});
 const api=w.SchoolResultPrint265;w.SchoolPrint.html=(html,title)=>{printed.push({html,title});return true;};api.show();
 function select(values={}){for(const [field,value]of Object.entries(values)){const element=elements.get('sr265'+field);element.value=value;element.onchange();}}
 select({Student:'all',Term:ANNUAL});
 return {db,w,api,elements,printed,messages,select,reads:()=>reads,resetReads(){reads=0;}};
}
const plain=value=>JSON.parse(JSON.stringify(value));
const cards=html=>[...html.matchAll(/<article class="school-report-paper476 result-card476"[\s\S]*?<\/article>/g)].map(m=>m[0]);
module.exports={project,raw,before,original,fixture,host,plain,cards,TERM1,TERM2,ANNUAL,logo};
