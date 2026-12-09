'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=path.resolve(__dirname,'../../ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-gender.js');
const code=fs.readFileSync(src,'utf8');
const context=vm.createContext({});
vm.runInContext(code,context,{filename:src});
const gender=context.SchoolNativeGender404;
const {review}=require('../../Resources/Raw/year-transition-review539.js');
const db=()=>({
 settings:{academicYearId:'2027',schoolProfile:{educationGender:'mixed',educationLayout306:'separate'}},
 v12:{schoolProfile:{educationGender:'mixed',educationLayout306:'separate',
   genderPolicy404:{boysBranchId:'BOYS',girlsBranchId:'GIRLS',rules:[]}},
   branches250:[{id:'BOYS',name:'بنين',gender:'boys',active:true,managerUserId:'M1'},
      {id:'GIRLS',name:'بنات',gender:'girls',active:true}]},
 branches:[{id:'BOYS',name:'بنين',gender:'boys',active:true,managerUserId:'M1'},
           {id:'GIRLS',name:'بنات',gender:'girls',active:true}],
 years:[{id:'2027',structureMode449:'manual',active:true}],
 classes:[],
 users:[{id:'M1',username:'branch.manager',branchId:'BOYS',isFullAdmin:false,role:'manager',active:true}],
 staffYears:[]
});
const readOut=(authorized=[])=>({
 settings:{officeScoped:true},years:[{id:'2027'}],classes:[],
 v12:{branches250:authorized}
});
test('active saved BOYS and GIRLS policy does not yield a false branch warning',()=>{
 const x=db();
 const findings=review(x,'2027');
 assert.deepEqual(findings.filter(z=>z.type==='سياسة'||z.type==='فرع'),[]);
 assert.ok(findings.every(z=>!z.description.includes('لم يُحفظ معرف فرع')));
});
test('school branch assignment survives without any copied classes',()=>{
 const d=db(),out=readOut([{id:'BOYS',gender:'boys',active:true}]);
 const original=JSON.stringify(d);
 gender.project(d,out);
 assert.equal(out.settings.schoolProfile.genderPolicy404.boysBranchId,'BOYS');
 assert.equal(out.settings.schoolProfile.genderPolicy404.girlsBranchId,'');
 assert.deepEqual(Array.from(out.branches,r=>r.id),['BOYS']);
 assert.equal(JSON.stringify(d),original);
});
test('branch manager cannot gain the other branch from central policy',()=>{
 const d=db(),out=readOut([{id:'BOYS',active:true}]);
 gender.project(d,out);
 assert.equal(out.settings.schoolProfile.genderPolicy404.girlsBranchId,'');
 assert.deepEqual(Array.from(out.branches,r=>r.id),['BOYS']);
});
test('unknown or disabled assignment is not accepted from projected office data',()=>{
 const d=db(),out=readOut([{id:'UNKNOWN',active:true},{id:'BOYS',active:false}]);
 gender.project(d,out);
 assert.equal(out.settings.schoolProfile.genderPolicy404.boysBranchId,'');
 assert.deepEqual(Array.from(out.branches,r=>r.id),[]);
});
test('legacy visible class still controls permitted branch when no branch assignment exists',()=>{
 const d=db(),out=readOut();
 out.classes=[{id:'C1',branchId:'GIRLS',yearId:'2027'}];
 gender.project(d,out);
 assert.equal(out.settings.schoolProfile.genderPolicy404.boysBranchId,'');
 assert.equal(out.settings.schoolProfile.genderPolicy404.girlsBranchId,'GIRLS');
 assert.deepEqual(Array.from(out.branches,r=>r.id),['GIRLS']);
});
test('an invalid selected branch is reported without modifying policy or years',()=>{
 const d=db(),before=JSON.stringify(d);
 d.v12.schoolProfile.genderPolicy404.boysBranchId='MISSING';
 const result=review(d,'2027');
 assert.ok(result.some(z=>z.type==='سياسة'&&z.description.includes('معرف الفرع')));
 assert.equal(d.settings.academicYearId,'2027');
 assert.equal(JSON.stringify(d),JSON.stringify(JSON.parse(before),null,0).replace('"boysBranchId":"BOYS"','"boysBranchId":"MISSING"'));
});
test('no branch definition cannot be manufactured from an office assignment',()=>{
 const d=db(),out=readOut([{id:'BOYS',active:true}]);
 d.v12.branches250=[];d.branches=[];
 gender.project(d,out);
 assert.equal(out.settings.schoolProfile.genderPolicy404.boysBranchId,'');
 assert.deepEqual(Array.from(out.branches,r=>r.id),[]);
});
