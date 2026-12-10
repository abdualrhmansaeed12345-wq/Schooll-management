'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),Q=require('../Sync445/year-fixture.cjs'),H=require('../AcademicSync510/harness510.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),B=require('../../Resources/Raw/branches250-core.js');
(async()=>{
 const cases=[];
 for(const referenced of [false,true]){
  const index=cases.length,schoolId='SCH-REGISTRATION510-CURRENT-'+String(index).padStart(3,'0'),endpoint='https://synthetic.invalid/api/sync',deviceId='SYNTHETIC-DEVICE510';
  const base=Q.fixture({withTarget:false});
  base.settings.schoolCode=schoolId;base.settings.syncUrl=endpoint;base.v12.tenant={schoolId,endpoint,registered:true,revision:0};if(base.v12.schoolLicenseUsage)base.v12.schoolLicenseUsage.schoolId=schoolId;
  base.users[0].username='registrationadmin510';
  base.users.push({id:'M680',username:'branch680',name:'Branch',role:'manager',active:true});
  base.v12.branches250=[];
  const after=structuredClone(base);
  B.save(after,after.users[0],{name:'North',code:'NO',managerUserId:'M680',gender:'mixed',isMain:!referenced});
  const h=H.harness({database:base}),journal=await h.A.createJournal(endpoint,{schoolId,deviceId,userId:String(base.users[0].id)},{database:base,revision:0},after);
  assert(journal.operations.length>0);
  cases.push({name:referenced?'new scoped branch':'new main branch',accepted:true,input:{before:base,after,actor:base.users[0],changes:D.diff(base,after)},operations:journal.operations.map(op=>structuredClone(h.A.wireOperation(op))),verifyTables:[['v12','branches250'],['v12','operationLedger'],['studentDocuments'],['students'],['enrollments'],['invoices'],['payments']]});
 }
 fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
})().catch(e=>{console.error(e);process.exitCode=1});
