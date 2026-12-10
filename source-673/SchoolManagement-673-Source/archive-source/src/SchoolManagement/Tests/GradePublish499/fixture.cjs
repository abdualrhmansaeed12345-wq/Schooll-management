'use strict';
// Generates only synthetic data. All approval rows/audits are produced by the
// shipped prepareImportedBatch390 -> approveImported387 implementation.
// No server, account, database file, network, or user data is opened here.
const path=require('node:path'),assert=require('node:assert/strict');
const clone=value=>structuredClone(value);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const approvalAt='2026-10-25T00:00:00Z';

async function create({root,students=250,subjects=16,scenario='smoke',progress}={}){
 if(!root)throw Error('Pass the source root containing Tests/Sync445/year-fixture.cjs and Resources/Raw.');
 if(!Number.isSafeInteger(students)||students<2||!Number.isSafeInteger(subjects)||subjects<1)throw Error('Invalid synthetic fixture size.');
 if(scenario!=='smoke')throw Error('This first fixture implements smoke only; the history variant is supplied separately.');
 const sourceRoot=path.resolve(root),Q=require(path.join(sourceRoot,'Tests/Sync445/year-fixture.cjs'));
 const G=require(path.join(sourceRoot,'Resources/Raw/grade-workflow-core.js'));
 const D=require(path.join(sourceRoot,'Resources/Raw/operation-delta250.js'));
 const B=require(path.join(sourceRoot,'Resources/Raw/operation-batch305.js'));
 const database=Q.fixture({withTarget:false}),actor=database.users.find(user=>user.id==='ADM');
 assert(actor&&actor.isFullAdmin);
 // Retain the established financial baseline and its original S1/S2 identities.
 // Replace only synthetic academic rows before the baseline is registered.
 const pupilTemplate=clone(database.students[0]),enrollmentTemplate=clone(database.enrollments[0]),subjectTemplate=clone(database.subjects[0]),curriculumTemplate=clone(database.classCurricula.find(row=>row.classId==='C1'));
 database.students=Array.from({length:students},(_,index)=>({...clone(pupilTemplate),id:'S'+(index+1),name:'Synthetic pupil '+(index+1),classId:'C1',status:'active',active:true}));
 database.enrollments=database.students.map((pupil,index)=>({...clone(enrollmentTemplate),id:'E'+(index+1),studentId:pupil.id,classId:'C1',yearId:1,status:'مسجل',active:true}));
 database.subjects=Array.from({length:subjects},(_,index)=>({...clone(subjectTemplate),id:'SUB'+(index+1),name:'Synthetic subject '+(index+1),active:true}));
 database.classCurricula=database.classCurricula.filter(row=>row.classId!=='C1').concat(database.subjects.map((subject,index)=>({...clone(curriculumTemplate),id:index===0?'CUR1':'SYNTHETIC-CUR482-'+index,yearId:1,classId:'C1',subjectId:subject.id,weeklyPeriods:1,active:true})));
 database.monthlyAssessments=[];database.grades=[];
 database.v12.gradeSubmissions=[];database.v12.gradeReopenGrants=[];
 database.v12.operationLedger=database.v12.operationLedger.filter(row=>row.kind!=='gradeWorkflow326');
 const term='الفصل الأول',months=['2026-09','2026-10'];
 for(const pupil of database.students)for(const subject of database.subjects){
  for(const month of months)database.monthlyAssessments.push({id:'SYNTHETIC-M482-'+pupil.id+'-'+subject.id+'-'+month,studentId:pupil.id,classId:pupil.classId,subjectId:subject.id,yearId:1,term,month,mode:'monthly',attendanceScore:18,practical:35,oral:15,assignments:18,importSource332:'excel',workflowVersion326:1,draftLocal:false,draftOwnerId:''});
  database.grades.push({id:'SYNTHETIC-G482-'+pupil.id+'-'+subject.id,studentId:pupil.id,classId:pupil.classId,subjectId:subject.id,yearId:1,term,mode:'term',termExam:25,importSource332:'excel',workflowVersion326:1,draftLocal:false,draftOwnerId:''});
 }
 async function approve(selection,label){
  let serial=0;
  // The real API has a <=10,000 selection limit. Keep a complete student scope
  // in each batch, and use distinct immutable audit identities across batches.
  for(let at=0;at<selection.length;at+=10000){
   const part=selection.slice(at,at+10000),batch=at/10000;
   const prepared=await G.prepareImportedBatch390(database,actor,part,{at:approvalAt,batchId:'GW336-IMPORT387-SYNTHETIC482-'+label+'-'+batch,id:()=> 'GRADE-IMPORT387-SYNTHETIC482-'+label+'-'+String(++serial).padStart(6,'0'),yieldUi:tick,progress:(done,total)=>progress?.({phase:label,batch,done,total})});
   database.monthlyAssessments=prepared.monthlyAssessments;database.grades=prepared.grades;database.v12=prepared.v12;
  }
 }
 // The strict term policy requires approved monthly assessments. Build those
 // historical approvals through the same real core before capturing baseline.
 await approve(database.monthlyAssessments,'BASELINE');
 const before=clone(database),beforeCount=before.v12.gradeSubmissions.length,beforeLedger=before.v12.operationLedger.length;
 await approve(database.grades,'TARGET');
 const after=database,rawChanges=D.diff(before,after),createdSubmissions=after.v12.gradeSubmissions.slice(beforeCount),createdLedger=after.v12.operationLedger.slice(beforeLedger),groups=B.batches(rawChanges,after,20),changes=groups.flatMap(group=>group),targetCount=students*subjects;
 assert.equal(createdSubmissions.length,targetCount);assert.equal(createdLedger.length,targetCount);assert.equal(changes.length,targetCount*2);
 assert(changes.every(change=>change.beforeExists===false&&change.afterExists===true&&change.path.length===3&&change.path[0]==='v12'&&['gradeSubmissions','operationLedger'].includes(change.path[1])),'Only the new workflow/audit records may enter the delta.');
 assert(createdSubmissions.every(row=>row.approvalSource==='manager_import387'&&row.status==='approved'));
 assert(createdLedger.every(row=>row.kind==='gradeWorkflow326'&&row.action==='import_approve387'));
 assert(D.equal(before.grades,after.grades)&&D.equal(before.monthlyAssessments,after.monthlyAssessments),'Original grade values must remain exactly unchanged.');
 assert(D.equal(D.apply(before,changes),after),'The actual planner order must reconstruct the complete target.');
 if(targetCount===4000){assert.equal(groups.length,1);assert.equal(groups[0].length,8000);for(let at=0;at<changes.length;at+=50){const part=changes.slice(at,at+50);assert.equal(part.filter(change=>change.path[1]==='gradeSubmissions').length,25);assert.equal(part.filter(change=>change.path[1]==='operationLedger').length,25);}}
 const targetStudents=new Set(createdSubmissions.map(row=>String(row.studentId))).size;
 const counts={students:before.students.length,subjects:before.subjects.length,grades:before.grades.length,monthlyAssessments:before.monthlyAssessments.length,baselineSubmissions:beforeCount,baselineLedger:beforeLedger,newSubmissions:createdSubmissions.length,newLedger:createdLedger.length,targetStudents,studentPartitions32:Math.ceil(targetStudents/32),changes:changes.length,groups:groups.length,groupSizes:groups.map(group=>group.length),wireParts50:groups.reduce((sum,group)=>sum+Math.ceil(group.length/50),0)};
 return{before,after,changes,counts,actorId:actor.id,scenario,approvalSource:'actual prepareImportedBatch390 -> approveImported387',syntheticOnly:true};
}
module.exports={create};
if(require.main===module){
 const root=process.argv[2]||process.env.SCHOOL_FIXTURE_ROOT482,students=Number(process.argv[3]||250),subjects=Number(process.argv[4]||16);
 create({root,students,subjects}).then(result=>console.log(JSON.stringify({syntheticOnly:result.syntheticOnly,scenario:result.scenario,approvalSource:result.approvalSource,counts:result.counts}))).catch(error=>{console.error(error);process.exitCode=1;});
}
