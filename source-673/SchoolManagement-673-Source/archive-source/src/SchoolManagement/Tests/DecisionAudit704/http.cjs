const fs=require('node:fs'),{harness}=require('../AcademicSync510/harness510.cjs');
const D=require('../../Resources/Raw/operation-delta250.js');
async function make(file){
 const {before,approved,end}=JSON.parse(fs.readFileSync(file)),actor=before.users[0];
 const {schoolId,endpoint}=before.v12.tenant;
 const api=harness({database:structuredClone(before)}).A;
 const operations=[],checkpoints=[];
 let start=before;
 for(const expected of [approved,end]){
  const journal=await api.createJournal(endpoint,{schoolId,deviceId:'SYNTHETIC-DEVICE510',userId:actor.id},{database:start,revision:operations.length},expected);
  const batch=journal.operations.map(op=>structuredClone(api.wireOperation(op)));
  if(!batch.length)throw Error('empty browser transaction');
  operations.push(...batch);
  checkpoints.push({operationIds:batch.map(op=>op.operationId),expected});
  start=expected;
 }
 return {name:'grade-two-same-branch-'+before.students.length,accepted:true,input:{before,after:end,actor,changes:D.diff(before,end)},operations,checkpoints,
  verifyTables:[['yearTransitions'],['enrollments'],['invoices']]};
}
(async()=>{
 const cases=await Promise.all(process.argv.slice(3).map(make));
 fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
})().catch(error=>{console.error(error);process.exitCode=1;});
