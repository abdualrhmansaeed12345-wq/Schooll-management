'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const raw='Resources/Raw/';
function host(){
 const elements=new Map(),listeners={};let output='';
 const db={settings:{schoolCode:'SCH-REPORTXYZ',schoolName:'مدرسة الاختبار النموذجية',academicYearId:'Y471',printFooterText:'تقرير صادر من نظام إدارة المدارس'},years:[{id:'Y471',name:'2026 / 2027',active:true}],classes:[{id:'C471',name:'الصف الأول',yearId:'Y471',active:true}],students:Array.from({length:123},(_,i)=>({id:'S'+i,fullName:'طالب اختبار '+(i+1),studentNo:'471-'+i,classId:'C471',active:true})),enrollments:[],users:[],staff:[],v12:{tenant:{schoolId:'SCH-REPORTXYZ'},years:[{id:'Y471',active:true}],notifications:[]}};
 elements.set('content',{innerHTML:''});
 const user={id:'ADMIN471',name:'مدير اختبار',role:'admin',isFullAdmin:true},d={getElementById:id=>elements.get(id)||null,querySelector:()=>null,createElement:()=>({textContent:'',remove(){}}),head:{appendChild(e){elements.set(e.id,e);}},body:{classList:{add(){}}},addEventListener(type,fn){(listeners[type]??=[]).push(fn);}};
 const core=name=>require('../../Resources/Raw/'+name+'.js');
 const w={db,currentUser:user,
  SchoolUniform555:core('school-uniform555-core'),
  SchoolTransportManagement292Core:core('transport-management292-core'),
  SchoolYearComparison540:core('year-comparison540'),
  SchoolYearTransitionReview539:core('year-transition-review539'),
  SchoolErpCore:core('erp-core'),SchoolFinanceCore:core('finance-core'),SchoolFinancialYear326:core('financial-year326-core'),
  SchoolAccountingV56Core:core('accounting-v56-core'),SchoolFinancialManagement292Core:core('financial-management292-core'),
  SchoolRolePermissions292Core:core('role-permissions292-core'),SchoolInventoryManagement292Core:core('inventory-management292-core'),
  SchoolWorkspaceCore:{admin:u=>u?.role==='admin'},SchoolPortalCore:{role:u=>u?.role},SchoolCertificateCore:{profile:()=>({name:db.settings.schoolName})},addEventListener(){},setContent(_title,html){output=html;},SchoolPrint:null,toast:message=>{throw Error(message);}};
 const context={window:w,document:d,localStorage:{getItem:()=>null,setItem(){}},setTimeout(){},clearTimeout(){},Intl,Date,console};
 for(const name of ['academic-core.js','operations.js','reports-center-v56.js','reports-center292.js'])vm.runInNewContext(fs.readFileSync(raw+name,'utf8'),context,{filename:name});
 return {w,db,d,listeners,elements,output:()=>output};
}
test('every actual catalog report retains its source data when decorated for print',()=>{
 const h=host(),api=h.w.SchoolReportsCenter292;Object.assign(api.centerState,{yearId:'Y471',from:'2026-08-01',to:'2027-07-31'});
 const all=api.catalog();assert(all.length>60);let checked=0;
 for(const report of all){
  if(report.kind==='base')continue;
  api.centerState.reportId=report.id;
  const data=api.reportData(report.id),before=JSON.stringify(data);assert(Array.isArray(data.heads)&&Array.isArray(data.rows),report.id);
  const table='<table><thead><tr>'+data.heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+data.rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const html='<!doctype html><html dir="rtl" data-school-report-header="provided"><head></head><body><header><h1>مدرسة الاختبار النموذجية</h1><h2>'+report.title+'</h2></header>'+table+'</body></html>',printed=h.w.SchoolPrint.decorate(html);
  assert(printed.includes(table),report.id+' preserves every original cell');assert.equal(JSON.stringify(data),before);assert.equal(h.w.SchoolPrint.decorate(printed),printed);checked++;
 }
 assert(checked>40);
 if(process.env.REPORT471_OUTPUT)fs.writeFileSync(process.env.REPORT471_OUTPUT,JSON.stringify({ok:true,catalog:all.length,custom:checked,base:all.filter(r=>r.kind==='base').length,syntheticOnly:true},null,2));
});
module.exports={host};
test('all 17 base report templates still render with unchanged totals',()=>{
 const h=host(),base=h.w.SchoolReportsCenterV54;
 for(const report of h.w.SchoolReportsCenter292.catalog().filter(r=>r.kind==='base')){
  Object.assign(base.state,{type:report.id,applied:true,yearId:'Y471'});
  const before=JSON.stringify(base.totalsFor(report.id));base.render();
  assert(h.elements.get('content').innerHTML.length>100,report.id);
  assert.equal(JSON.stringify(base.totalsFor(report.id)),before,report.id);
 }
});
