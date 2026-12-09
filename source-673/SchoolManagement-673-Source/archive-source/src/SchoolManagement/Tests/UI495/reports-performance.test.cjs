'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const ERP=require(path.join(raw,'erp-core.js')),Roles=require(path.join(raw,'role-permissions292-core.js'));
function fixture(count=240){
 const year='YEAR495',user={id:'CONTROL495',username:'control495',role:'controller',active:true,branchId:'B1',v12Permissions:{reports:{view:true,print:true,export:true},students:{view:true},grades:{view:true}}};
 const db={settings:{academicYearId:year,schoolCode:'SCH-UI495SYNTHETIC',schoolName:'مدرسة اختبار التقارير'},years:[{id:year,name:'2026/2027',active:true}],classes:[],students:[],enrollments:[],users:[user],v12:{}};
 for(let i=0;i<12;i++)db.classes.push({id:'C'+i,name:'الصف '+i,yearId:year,branchId:i<6?'B1':'B2',active:true});
 for(let i=0;i<count;i++){const classId='C'+(i%12);db.students.push({id:'S'+i,name:'طالب اختبار '+i,studentNo:'N'+i,classId,active:true});db.enrollments.push({id:'E'+i,studentId:'S'+i,yearId:year,classId,active:true});}
 let enrollmentReads=0;
 db.enrollments=new Proxy(db.enrollments,{get(target,key,receiver){if(typeof key==='string'&&/^\d+$/.test(key))enrollmentReads++;return Reflect.get(target,key,receiver);}});
 const content={innerHTML:''},listeners={},document={getElementById:id=>id==='content'?content:null,addEventListener:(name,fn)=>(listeners[name]??=[]).push(fn),querySelector:()=>null};
 const context={db,currentUser:user,document,SchoolErpCore:ERP,SchoolRolePermissions292Core:Roles,SchoolWorkspaceCore:{admin:u=>u?.isFullAdmin===true},console,setTimeout:()=>1,clearTimeout(){},Date,Intl};context.window=context;context.globalThis=context;
 vm.runInNewContext(fs.readFileSync(path.join(raw,'reports-center-v56.js'),'utf8'),context,{filename:'reports-center-v56.js',timeout:10000});
 const api=context.SchoolReportsCenterV54;Object.assign(api.state,{type:'student',yearId:year,studentQuery:'طالب'});
 return{db,user,context,content,api,listeners,reads:()=>enrollmentReads,reset:()=>{enrollmentReads=0;}};
}
test('controller student search indexes enrollments once per render and keeps branch scope',()=>{
 const f=fixture();assert.equal(f.api.render(),true);assert.match(f.content.innerHTML,/N0|طالب اختبار 0/);assert.doesNotMatch(f.content.innerHTML,/value="S6"/);
 assert.ok(f.reads()<=240*40,'Enrollment reads must stay linear: '+f.reads());
});
test('report read indexes are rebuilt after edits and account branch changes',()=>{
 const f=fixture(48);f.api.state.classId='C0';f.api.render();assert.ok(f.content.innerHTML.includes('value="S0"'));
 f.db.enrollments[0].classId='C1';f.api.render();assert.ok(!f.content.innerHTML.includes('value="S0"'),'Enrollment edits must invalidate the read index');
 f.user.branchId='B2';f.api.state.classId='';f.api.render();assert.ok(f.content.innerHTML.includes('value="S6"'));assert.ok(!f.content.innerHTML.includes('value="S1"'));
});
