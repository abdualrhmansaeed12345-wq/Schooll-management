'use strict';
const registration=require('../../Resources/Raw/online-registration-core.js');
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/year-registration292.js'),'utf8');
function environment(mode){
 const db={settings:{academicYearId:'Y2',usagePolicy617:mode},years:[{id:'Y1',start:'2025'},{id:'Y2',start:'2026'}],classes:[{id:'C',gradeOrder:12}],students:[{id:'S',name:'Synthetic',active:true}],enrollments:[{studentId:'S',yearId:'Y1',classId:'C'}],yearTransitions:[],v12:{}};
 let calls=0;const w={db,currentUser:{id:'A'},SchoolOnlineRegistration:{...registration,annualResult:()=>{calls++;return 'passed';},period:()=>null}};
 const start=source.indexOf('const esc='),end=source.indexOf('function genderReadScope404('),policyStart=source.indexOf('function policyHtml('),policyEnd=source.indexOf('function classFilterOptions(',policyStart);
 const box={w};vm.runInNewContext(source.slice(start,end)+source.slice(policyStart,policyEnd),box);return {db,box,calls:()=>calls};
}
test('financial policy never infers graduation from grades or absent classes',()=>{
 const {db,box,calls}=environment('financial-administrative'),before=JSON.stringify(db),scope=box.studentScope(db);
 assert.equal(scope.unregistered.length,1);assert.equal(scope.graduated.length,0);assert.equal(calls(),0);assert.equal(JSON.stringify(db),before);
 assert.match(box.policyHtml(box.summary(db)),/دون درجات/);
});
test('exact administrative graduation excludes pupil without reading results, duplicates stay for review',()=>{
 const {db,box,calls}=environment('financial-administrative');
 const decision={studentId:'S',sourceYearId:'Y1',targetYearId:'Y2',fromClassId:'C',action:'graduate617'};
 db.yearTransitions=[decision];assert.equal(box.studentScope(db).graduated.length,1);assert.equal(box.studentScope(db).unregistered.length,0);
 db.yearTransitions.push({...decision});assert.equal(box.studentScope(db).graduated.length,0);assert.equal(box.studentScope(db).unregistered.length,1);
 assert.equal(calls(),0);
});
test('integrated policy preserves academic graduation and verified-result explanation',()=>{
 const {db,box,calls}=environment('integrated');assert.equal(box.studentScope(db).graduated.length,1);assert.equal(calls(),1);assert.match(box.policyHtml(box.summary(db)),/النتيجة السنوية يجب/);
});
