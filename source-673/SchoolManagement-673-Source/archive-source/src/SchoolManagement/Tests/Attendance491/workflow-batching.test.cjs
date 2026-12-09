'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('./fixtures.cjs'),B=require('../../Resources/Raw/operation-batch305.js'),D=require('../../Resources/Raw/operation-delta250.js');
async function many(n=100){
 const h=F.setup({count:n}),template=F.copy(h.db.monthlyAssessments.find(g=>g.id==='AUTO479'));
 h.db.monthlyAssessments=h.db.monthlyAssessments.filter(g=>g.id!=='AUTO479').concat(Array.from({length:n},(_,i)=>({...template,id:'AUTO491-'+(i+1),studentId:'S'+(i+1),importSource332:'excel'})));
 h.click('all-present');await h.settle();const before=F.copy(h.db);h.click('confirm');await h.settle();assert.equal(h.db.attendanceLocks.length,1,h.notices.join(';'));
 for(const g of h.db.monthlyAssessments.filter(g=>g.id.startsWith('AUTO491-')))h.c.SchoolGradeWorkflowCore.approveImported387(h.db,g,h.c.currentUser,{id:'IMPORT491-'+g.id,at:new Date().toISOString()});
 return {before,after:F.copy(h.db)};
}
function independent(){
 const h=F.setup({count:4}),d=h.db,template=F.copy(d.monthlyAssessments.find(g=>g.id==='AUTO479'));d.monthlyAssessments.find(g=>g.id==='AUTO479').importSource332='excel';
 d.classes.push({...d.classes.find(c=>c.id==='C1'),id:'CLASS491',name:'Synthetic second class',section:'B'});
 d.classSubjects.push({...d.classSubjects.find(c=>c.id==='AS-AUTO479'),id:'AS-CLASS491',classId:'CLASS491'});
 for(const sid of ['S3','S4']){d.students.find(s=>s.id===sid).classId='CLASS491';d.enrollments.find(e=>e.studentId===sid&&e.yearId===1).classId='CLASS491';}
 d.monthlyAssessments.push({...template,id:'AUTO-CLASS491',studentId:'S3',classId:'CLASS491',importSource332:'excel'});
 d.attendance=[];for(const [classId,ids]of [['C1',['S1','S2']],['CLASS491',['S3','S4']]])for(const studentId of ids)d.attendance.push({id:'DRAFT-'+studentId,yearId:1,classId,studentId,date:F.DAY,status:'حاضر',note:'',source:'admin',submitted:false,updatedBy:'ADM',updatedAt:new Date().toISOString()});
 const before=F.copy(d);d.attendance=[];
 for(const [classId,ids]of [['C1',['S1','S2']],['CLASS491',['S3','S4']]]){d.attendanceLocks.push({id:'LOCK-'+classId,yearId:1,classId,date:F.DAY,locked:true,rosterIds:ids,rosterCount:2,presentCount:2,exceptionCount:0,storageMode:'exceptions-only',finalizedAt:new Date().toISOString(),finalizedBy:h.c.currentUser.username});h.c.SchoolAttendanceCore.refresh(d,{classId,date:F.DAY});}
 for(const g of d.monthlyAssessments.filter(g=>['AUTO479','AUTO-CLASS491'].includes(g.id)))h.c.SchoolGradeWorkflowCore.approveImported387(d,g,h.c.currentUser,{id:'IMPORT-'+g.id,at:new Date().toISOString()});
 return{before,after:F.copy(d)};
}
function apply(before,after){const groups=B.batches(D.diff(before,after),after,20),c=F.server();let current=F.copy(before);const checks=[];for(const group of groups){const next=D.apply(current,group),result=F.validate(c,current,next);checks.push({group,result});if(result.accepted)current=next;}return {current,checks};}
test('100 pupils with actual import approvals keep rows locks cycles and audits in one bounded cohort',async()=>{
 const {before,after}=await many(),v=F.validate(F.server(),before,after);assert(v.accepted,v.error);const {current,checks}=apply(before,after),attendance=checks.filter(x=>x.group.some(c=>c.path[0]==='attendanceLocks'));assert.equal(attendance.length,1);
 const group=attendance[0].group;console.log(JSON.stringify({case:'100-pupil attendance plus100 import approvals',changes:group.length,wireParts:Math.ceil(group.length/50),nativeStoredPartLimit:10000}));assert.equal(group.filter(c=>c.path[0]==='v12'&&c.path[1]==='gradeSubmissions').length,100);assert.equal(group.filter(c=>c.path[0]==='v12'&&c.path[1]==='operationLedger').length,100);assert(group.length>50,'The representative class requires a real multipart transaction.');for(const {result}of checks)assert(result.accepted,result.error);assert.equal(D.diff(after,current).length,0,'All synchronized business rows converge; the local audit array is outside this protocol.');
});
test('actual import approvals in two classes remain independent cohorts with complete scope keys',()=>{
 const {before,after}=independent(),{current,checks}=apply(before,after),groups=checks.filter(x=>x.group.some(c=>c.path[0]==='attendanceLocks'));assert.equal(groups.length,2);for(const g of groups){assert(g.result.accepted,g.result.error);assert.equal(g.group.filter(c=>c.path[0]==='v12'&&c.path[1]==='gradeSubmissions').length,1);assert.equal(g.group.filter(c=>c.path[0]==='v12'&&c.path[1]==='operationLedger').length,1);}assert.equal(D.diff(after,current).length,0,'All synchronized business rows converge; the local audit array is outside this protocol.');
});
test('rejecting one forged workflow witness cannot publish its grade or lock and leaves another class independent',()=>{
 const {before,after}=independent(),bad=after.v12.operationLedger.find(a=>a.recordId==='IMPORT-AUTO479');bad.userId='UNAUTHORIZED';
 const {current,checks}=apply(before,after),attendance=checks.filter(x=>x.group.some(c=>c.path[0]==='attendanceLocks'));assert.equal(attendance.filter(x=>x.result.accepted).length,1);assert.equal(attendance.filter(x=>!x.result.accepted).length,1);assert.equal(current.attendanceLocks.length,1);assert.equal(current.attendanceLocks[0].classId,'CLASS491');assert.equal(current.monthlyAssessments.find(g=>g.id==='AUTO479').attendanceScore,7);assert.equal(current.monthlyAssessments.find(g=>g.id==='AUTO-CLASS491').attendanceScore,20);assert(!current.v12.gradeSubmissions.some(g=>g.id==='IMPORT-AUTO479'));assert(current.v12.gradeSubmissions.some(g=>g.id==='IMPORT-AUTO-CLASS491'));
});
module.exports={many,independent};

test('attendance after an already approved grade preserves its value and rejects a forced recomputation',async()=>{
 const h=F.setup(),grade=h.db.monthlyAssessments.find(g=>g.id==='AUTO479');grade.importSource332='excel';h.c.SchoolGradeWorkflowCore.approveImported387(h.db,grade,h.c.currentUser,{id:'PRIOR-IMPORT491',at:new Date().toISOString()});const before=F.copy(h.db);
 h.click('all-present');await h.settle();h.click('confirm');await h.settle();assert.equal(h.db.monthlyAssessments.find(g=>g.id==='AUTO479').attendanceScore,7);const result=F.validate(F.server(),before,h.db);assert(result.accepted,result.error);const forged=F.copy(h.db),g=forged.monthlyAssessments.find(g=>g.id==='AUTO479');g.attendanceScore=20;g.total=60;assert.equal(F.validate(F.server(),before,forged).accepted,false);
});
