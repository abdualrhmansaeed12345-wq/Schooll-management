'use strict';
// Synthetic fixtures only. Load the same ordered rule sources as NativeRules.cs.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),Q=require('../Sync445/year-fixture.cjs');
const D=require('../../Resources/Raw/operation-delta250.js');
function fixture({legacyAssignment=false,legacyDefaults=false}={}){
 const d=Q.fixture();
 d.staff=[{id:'STAFF509',name:'Synthetic teacher',fullName:'Synthetic teacher',type:'معلم',active:true,salary:1000,qualificationId:'QUAL509',qualification:'Synthetic qualification',jobTitle:'Synthetic original job',specialty:'Synthetic original job',specialization:'Synthetic original job',employeeNo:'EMP509',phone:'000000',gender:'ذكر',sex:'ذكر'}];
 if(legacyDefaults){delete d.staff[0].type;delete d.staff[0].active;}
 d.staffYears=[{id:'ROSTER509',yearId:1,staffId:'STAFF509',active:true}];
 d.classSubjects=[{id:'ASSIGN509',yearId:1,classId:'C1',subjectId:'SUB1',staffId:'STAFF509',teacherId:'STAFF509',active:true,...(legacyAssignment?{}:{weeklyPeriods:1})}];
 d.teachers=[structuredClone(d.staff[0])];
 d.v12.qualifications=[{id:'QUAL509',name:'Synthetic qualification',active:true}];
 return d;
}
function nativeRules(){
 const config=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8');
 const names=[...config.match(/_sources = new\[\] \{([\s\S]*?)\}\s*\.Select/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 const context=vm.createContext({structuredClone,queueMicrotask(){}});context.window=context;context.globalThis=context;
 for(const name of names){const raw=path.join(root,'Resources/Raw',name+'.js'),file=fs.existsSync(raw)?raw:path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js');vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:name+'.js'});}
 return{context,names,validate(before,after){return structuredClone(context.SchoolNativeApi337.validate({before:structuredClone(before),after:structuredClone(after),actor:structuredClone(before.users[0]),changes:D.diff(before,after)}));}};
}
module.exports={root,fixture,nativeRules,D};
if(require.main===module){const before=fixture({legacyAssignment:true}),after=structuredClone(before);Object.assign(after.staff[0],{name:'Synthetic edited teacher',fullName:'Synthetic edited teacher',jobTitle:'Synthetic edited job',specialty:'Synthetic edited job',specialization:'Synthetic edited job',phone:'000001'});process.stdout.write(JSON.stringify({syntheticOnly:true,productionTouched:false,before,after,changes:D.diff(before,after)}));}
