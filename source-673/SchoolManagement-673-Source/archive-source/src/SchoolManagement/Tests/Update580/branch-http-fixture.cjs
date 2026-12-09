'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),Q=require('../Sync445/year-fixture.cjs'),H=require('../AcademicSync510/harness510.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),B=require('../../Resources/Raw/branches250-core.js');
(async()=>{
 const cases=[];
 for(const referenced of [false,true]){
  const index=cases.length,schoolId='SCH-REGISTRATION510-CURRENT-'+String(index).padStart(3,'0'),endpoint='https://synthetic.invalid/api/sync',deviceId='SYNTHETIC-DEVICE510';
  const base=Q.fixture({withTarget:false});
  base.settings.schoolCode=schoolId;base.settings.syncUrl=endpoint;base.v12.tenant={schoolId,endpoint,registered:true,revision:0};if(base.v12.schoolLicenseUsage)base.v12.schoolLicenseUsage.schoolId=schoolId;
  base.users[0].username='registrationadmin510';
  base.v12.branches250=[{id:'MAIN580',name:'Main',code:'MAIN',gender:'mixed',active:true,isMain:true},{id:'EMPTY580',name:'Empty',code:'EMPTY',gender:'mixed',active:true,isMain:false}];
  const after=structuredClone(base);
  B.remove(after,after.users[0],'EMPTY580');
  if(referenced){
   const doc={id:'BRANCH-DOC580',studentId:base.students[0].id,branchId:'EMPTY580',fileData:'synthetic-only'};
   base.studentDocuments=[...(base.studentDocuments||[]),doc];after.studentDocuments=structuredClone(base.studentDocuments);
  }
  const h=H.harness({database:base}),journal=await h.A.createJournal(endpoint,{schoolId,deviceId,userId:String(base.users[0].id)},{database:base,revision:0},after);
  assert(journal.operations.length>0);
  cases.push({name:referenced?'branch580.reject-reference-outside-normal-validation-scope':'branch580.delete-empty-with-exact-audit',accepted:!referenced,input:{before:base,after,actor:base.users[0],changes:D.diff(base,after)},operations:journal.operations.map(op=>structuredClone(h.A.wireOperation(op))),verifyTables:[['v12','branches250'],['v12','operationLedger'],['studentDocuments'],['students'],['enrollments'],['invoices'],['payments']]});
 }
 fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
})().catch(e=>{console.error(e);process.exitCode=1});
