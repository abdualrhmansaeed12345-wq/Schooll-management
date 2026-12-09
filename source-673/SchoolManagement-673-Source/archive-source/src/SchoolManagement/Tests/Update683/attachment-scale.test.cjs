'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const attachments=require('../../Resources/Raw/student-attachments292-core.js');
test('24,000 file names match 8,000 pupils in batches, with live ambiguity and existing-file checks',()=>{
 const students=Array.from({length:8000},(_,i)=>({id:'S'+i,studentNo:'ST'+i,code:'ST'+i,name:'طالب '+i,classId:'C1'}));
 const db={students,settings:{academicYearId:'Y'},studentAttachments292:[]},actor={id:'A',role:'admin',isFullAdmin:true};
 const types=attachments.settings(db).types;
 for(const typeId of ['studentPhoto','birthCertificate',types.find(t=>/guardian/i.test(t.id)).id]){
  for(let i=0;i<students.length;i+=1000){
   const batch=students.slice(i,i+1000),names=batch.map(s=>({name:s.studentNo+'.jpg'}));
   const matched=attachments.bulkPlan597(db,actor,names,typeId);
   assert.deepEqual(matched.map(m=>m.studentId),batch.map(s=>s.id));
   for(const m of matched)db.studentAttachments292.push({studentId:m.studentId,typeId,originalName:m.name,current:true});
  }
 }
 assert.equal(db.studentAttachments292.length,24000);
 const name=[{name:'ST0.jpg'}];
 assert.match(attachments.bulkPlan597(db,actor,name,'studentPhoto')[0].error,/حالي/);
 students.at(-1).academicRecordNumber='ST0';
 assert.match(attachments.bulkPlan597(db,actor,name,'studentPhoto')[0].error,/مكرر/);
 assert.ok(attachments.bulkPlan597(db,actor,[{name:'.jpg'}],'studentPhoto')[0].error);
});
