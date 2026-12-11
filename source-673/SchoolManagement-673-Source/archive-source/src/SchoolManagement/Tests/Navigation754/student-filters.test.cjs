'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../../Resources/Raw/student-management292-core.js');

test('result and file filters read each history once, use current data, and keep the supplied student scope',()=>{
 const db={settings:{academicYearId:'Y'},students:[],enrollments:[],certificates:[],studentAttachments292:[]};
 for(let i=1;i<=600;i++){
  db.students.push({id:i,name:'Student '+i,status:'active'});
  db.enrollments.push({studentId:i,yearId:'Y',resultStatus:'passed'});
  db.certificates.push({studentId:String(i),yearId:'Y',result:i%2?'passed':'failed'});
  db.studentAttachments292.push({studentId:i,status:i%3?'approved':'pending_review'});
 }
 const visible=db.students.slice(0,500),index=C.createSearchIndex(db,visible,'Y'),filters={yearId:'Y',result:'passed',file:'review'};
 const expected=visible.filter(s=>s.id%2&&!(s.id%3)).map(s=>s.id);
 const reads={};
 for(const k of ['enrollments','certificates','studentAttachments292']){
  const list=db[k];reads[k]=0;Object.defineProperty(db,k,{get(){reads[k]++;return list;}});
 }
 assert.deepEqual(index.find('',filters,0).map(d=>d.student.id),expected);
 for(const count of Object.values(reads))assert(count<=2);
 db.certificates[2].withdrawn=true;db.enrollments[2].resultStatus='failed';
 assert.deepEqual(index.find('',filters,2).map(d=>d.student.id),expected.slice(1,3));
});
