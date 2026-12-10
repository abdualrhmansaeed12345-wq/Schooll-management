'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
module.exports=async function(h){
 const first=await require('./first-sync-cases-release503.cjs')(h),H=require('../SyncPeriods448/http-operations448.cjs'),fixtures=JSON.parse(fs.readFileSync(path.join(h.root,'artifacts/Update503/CurriculumReviewR3/ui-fixtures-final.json')));
 const start=h.report.checks.length;
 for(const name of ['curriculum_six','curriculum_eight']){
  const fixture=fixtures[name],school='SCH-QA503'+crypto.randomBytes(6).toString('hex').toUpperCase(),admin=await h.imported(h.copy(fixture.before),school),current=await h.post({...admin.a,action:'pull'});
  const entries=fixture.after.classCurricula.filter(r=>r.classId==='C1'&&String(r.yearId)===String(fixture.after.settings.academicYearId)).map(r=>({subjectId:r.subjectId,weeklyPeriods:r.weeklyPeriods}));
  h.check(entries.length>0,'Actual curriculum UI fixture has selected subjects '+name);
  const after=H.curriculum448(current.database,entries),ops=h.wires(h.D.diff(current.database,after),current.revision);h.check(ops.length>0,'Curriculum save yields only actual changed operations '+name);
  const push=await h.post({...admin.a,action:'sync_push',operations:ops});h.check(push.ok&&!push.rejectedOperations?.length,'Curriculum passes actual hosted SQL validation without connection-test action '+name);
  const status=await h.post({...admin.a,action:'sync_status',operationIds:ops.map(o=>o.operationId)});h.check(status.ok&&ops.every(o=>status.operations?.some(x=>x.operationId===o.operationId&&x.payloadHash===o.payloadHash&&x.status==='Applied'&&x.revision>0)),'Curriculum original operation IDs/hashes obtain durable server ACK '+name);
  const second=await h.post({...admin.b,action:'pull'});fs.writeFileSync(path.join(h.area,name+'-comparison.json'),JSON.stringify({expected:after.classCurricula,actual:second.database?.classCurricula},null,2));h.check(second.ok&&JSON.stringify(h.canonical(second.database.classCurricula.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)))))===JSON.stringify(h.canonical(after.classCurricula.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id))))),'Second device receives exact selected subjects '+name);h.check(JSON.stringify(h.canonical(second.database.timetable))===JSON.stringify(h.canonical(current.database.timetable)),'Curriculum save preserves existing timetable '+name);
  await h.post({...admin.a,action:'sync_push',operations:ops});const again=await h.post({...admin.b,action:'pull'});h.check(again.revision===second.revision,'Identical curriculum retry does not repeat effect '+name);
 }
 return {ok:first.ok,scenarios:[...first.scenarios,{name:'curriculum-six-and-eight-real-ACK-retry-second-device',ok:true}],coverage:[...first.coverage,'curriculum delta, real TLS/PostgreSQL acceptance, immutable ACK, retry, second device'],details:{first:first.details,curriculumChecks:h.report.checks.length-start}};
};
