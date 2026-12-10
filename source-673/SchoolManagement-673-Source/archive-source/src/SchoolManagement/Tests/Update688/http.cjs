const fs=require('node:fs'),{fixture}=require('./fixture.cjs'),{harness}=require('../AcademicSync510/harness510.cjs'),{environment}=require('../Sync445/history-actions.cjs'),D=require('../../Resources/Raw/operation-delta250.js');
const R=require('../../Resources/Raw/online-registration-core.js');
(async()=>{
 const cases=[];
 for(const kind of ['decisions','registration','academic-only']){
  const {db:d,stay,up}=fixture(),actor=d.users[0],schoolId='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0'),endpoint='https://synthetic.invalid/api/sync',deviceId='SYNTHETIC-DEVICE510';
  actor.username='registrationadmin510';d.settings.schoolCode=schoolId;d.settings.syncUrl=endpoint;d.v12.tenant={schoolId,endpoint,registered:true,revision:0};
  if(d.v12.schoolLicenseUsage)d.v12.schoolLicenseUsage.schoolId=schoolId;
  const before=structuredClone(d);
  d.yearTransitions=d.enrollments.slice(0,4).map((e,i)=>R.approvedDecision688(d,actor,e,i<3?'promote617':'stay',i<3?up:stay,new Date().toISOString()));
  const approved=structuredClone(d);
  if(kind!=='decisions'){
   const api=environment(d).SchoolYearRegistration292;
   for(let i=0;i<4;i++)api.registerStudent('S'+(i+1),{classId:i<3?up:stay,registrationDate:d.years[1].start,entryTerm:'first',academicOnly674:kind==='academic-only'});
  }
  const h=harness({database:structuredClone(before)}),journal=await h.A.createJournal(endpoint,{schoolId,deviceId,userId:actor.id},{database:before,revision:0},d);
  const operations=journal.operations.map(op=>structuredClone(h.A.wireOperation(op)));
  const checkpoints=[{operationIds:[operations[0].operationId],expected:approved}];
  if (kind!=='decisions') checkpoints.push({operationIds:operations.slice(1).map(op=>op.operationId),expected:d});
  cases.push({name:kind,accepted:true,input:{before,after:d,actor,changes:D.diff(before,d)},operations,checkpoints,guardianDecisions:Object.fromEntries(approved.yearTransitions.map(t=>[t.studentId,[t.action,t.toClassId]])),verifyTables:[['yearTransitions'],['enrollments'],['invoices']]});
 }
 fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
})().catch(e=>{console.error(e);process.exitCode=1});
