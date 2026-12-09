'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),Q=require('../Sync445/year-fixture.cjs'),H=require('../AcademicSync510/harness510.cjs'),R=require('../../Resources/Raw/server-restore512-core.js'),D=require('../../Resources/Raw/operation-delta250.js');
const copy=structuredClone,endpoint='https://synthetic.invalid/api/sync',schoolId='SCH-RESTOREZZ',deviceId='SYNTHETIC-DEVICE510';
function normalized(d){d.settings.schoolCode=schoolId;d.settings.syncUrl=endpoint;d.v12.tenant={schoolId,endpoint,registered:true,revision:9};if(d.v12.schoolLicenseUsage)d.v12.schoolLicenseUsage.schoolId=schoolId;return d;}
(async()=>{
 const mode=process.argv[2];
 if(mode==='prepare'){
  const base=normalized(Q.fixture({withTarget:false}));base.users[0].username='registrationadmin510';delete base.v6StudentClassSnapshot;
  const local=copy(base);local.v6StudentClassSnapshot=Object.fromEntries(local.students.map(s=>[s.id,s.classId]));
  const h=H.harness({database:base});
  const journal=await h.A.createJournal(endpoint,{schoolId,deviceId,userId:'ADM'},{database:base,revision:9},local);
  assert.equal(journal.operations.length,1);
  for(const op of journal.operations){op.status='Rejected';op.lastError={code:'SYNC_CURSOR_AHEAD',message:'أساس العملية غير صالح.'};}
  local._localSyncAck317=journal;
  fs.writeFileSync(process.argv[3],JSON.stringify(local));fs.writeFileSync(process.argv[4],JSON.stringify(base));return;
 }
 assert.equal(mode,'cases');
 const restored=JSON.parse(fs.readFileSync(process.argv[3])),base=JSON.parse(fs.readFileSync(process.argv[4]));
 const original=restored._localSyncAck317;
 assert.equal(original.operations[0].baseRevision,9);
 const proof=R.rebase570(restored,base,{database:base,revision:9},0,{schoolId,endpoint,userId:'ADM'},D);
 assert(D.operationEqual(proof.database,restored));
 const target=proof.database;
 const h=H.harness({database:base}),fresh=await h.A.createJournal(endpoint,{schoolId,deviceId,userId:'ADM'},{database:base,revision:0},target);
 assert.equal(fresh.operations.length,1);assert.equal(fresh.operations[0].baseRevision,0);
 assert.notEqual(fresh.operations[0].operationId,original.operations[0].operationId);
 assert(D.operationEqual(D.apply(base,fresh.groups.flatMap(g=>g.changes)),restored));
 // The standard HTTP runner assigns a unique synthetic tenant name. No
 // actual school identity or real data enters this test.
 base.settings.schoolCode=target.settings.schoolCode='SCH-REGISTRATION510-CURRENT-000';
 base.v12.tenant.schoolId=target.v12.tenant.schoolId=base.settings.schoolCode;
 const changes=D.diff(base,target);
 const wire=op=>copy(h.A.wireOperation(op));
 const c={name:'restore570.full-backup-v6-snapshot',accepted:true,input:{before:base,after:target,actor:base.users[0],changes},operations:fresh.operations.map(wire),oldOperations570:original.operations.map(wire),verifyTables:[['students'],['enrollments'],['years'],['financialYears'],['classes'],['grades'],['monthlyAssessments'],['invoices'],['payments'],['financialVouchers'],['v12','journalEntries'],['v12','journalLines'],['v12','operationLedger'],['schoolBooks'],['bookPurchases'],['suppliers'],['v6StudentClassSnapshot']]};
 fs.writeFileSync(process.argv[5],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases:[c]}));
})().catch(e=>{console.error(e);process.exitCode=1});
