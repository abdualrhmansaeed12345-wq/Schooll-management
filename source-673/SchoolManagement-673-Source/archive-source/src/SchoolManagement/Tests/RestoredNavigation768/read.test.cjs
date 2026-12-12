'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {host}=require('../LazyRecords725/records-host.cjs');
function paged(h,rows){
 const parts=[];
 for(let start=0;start<rows.length;start+=128){
  const text=JSON.stringify(rows.slice(start,start+128)),hash=h.sha(text);
  h.pages.set(hash,text);parts.push(hash);
 }
 return h.root.SchoolLazyRecords725.fromMarker({$schoolLazyArray725:1,count:rows.length,parts});
}
test('enumeration keeps verified media lazy and explicit access still checks workspace',()=>{
 const h=host(),a=h.database.monthlyAssessments,r=a[4];
 const before=h.counts.bodies;
 assert.ok(Object.keys(r).includes('data'));assert.ok(Object.hasOwn(r,'data'));
 const meta=Object.getOwnPropertyDescriptor(r,'data');
 assert.equal(typeof meta.get,'function');assert.equal(h.counts.bodies,before);
 assert.equal(meta.get(),[...h.bodies.values()][0]);assert.equal(h.counts.bodies,before+1);
 meta.set('replaced');assert.equal(r.data,'replaced');assert.equal(h.root.SchoolLazyRecords725.state(a).dirtyPages.length,1);
 h.root.__schoolUiGeneration313='other';assert.throws(()=>meta.get(),{code:'LOCAL_RECORD_PAGE_UNAVAILABLE725'});
});
test('read projections keep unsaved data, holes and nested ledger scope without dirtying clean pages',()=>{
 const h=host(),R=h.root.SchoolLazyRecords725,a=h.database.monthlyAssessments;
 const db={students:a,v12:{journalLines:paged(h,[{id:'J',debit:25}])},unchanged:[]};
 const view=R.displayTables768(db,['students'],['journalLines']);
 assert.notEqual(db,view);assert.notEqual(db.v12,view.v12);assert.equal(view.unchanged,db.unchanged);
 assert.equal(view.v12.journalLines.reduce((n,r)=>n+r.debit,0),25);
 assert.equal(view.students.filter(r=>r.yearId==='Y0').length,Math.ceil(a.length/6));
 assert.equal(R.state(a).dirtyPages.length,0);assert.equal(h.counts.bodies,0);
 assert.throws(()=>view.students.push({id:'test'}));assert.equal(a.length,1025);
 a[3].score=17;delete a[2];assert.equal(view.students[3].score,17);
 assert.equal(2 in view.students,false);assert.equal(Object.keys(view.students).includes('2'),false);
 assert.equal(view.students.filter(()=>true).length,a.length-1);
 assert.equal(R.state(db.v12.journalLines).dirtyPages.length,0);assert.equal(h.counts.bodies,0);
 h.root.__schoolUiGeneration313='other';assert.throws(()=>view.students[1],{code:'LOCAL_RECORD_PAGE_UNAVAILABLE725'});
});
test('paged student list copies only authorized media references and keeps the active term',async()=>{
 const h=host(),w=h.root,body=[...h.bodies.values()][0],marker={$schoolLazyBlob723:h.sha(body),bytes:Buffer.byteLength(body)};
 const students=Array.from({length:400},(_,i)=>({id:'S'+i,name:'Student '+i,photo:marker}));
 const enrollments=students.flatMap(s=>['1','2'].map(term=>({id:s.id+term,studentId:s.id,classId:'C'+term,yearId:'Y',term})));
 Object.assign(w,{db:{settings:{schoolCode:'SCH-RESTORE',academicYearId:'Y'},students:paged(h,students),enrollments:paged(h,enrollments),classes:[],guardians:[]},currentUser:{id:'A',role:'admin'},__schoolNativeHost:true,__schoolQuery326:true,schoolAppNavigate(){assert.fail('list waits on transport');}});
 h.load('query326.js');
 const q={collection:'students',limit:20,yearId:'Y',term:'1'},page=await w.SchoolQuery326.view349(q);
 assert.equal(page.total,400);assert.equal(page.rows.length,20);assert.equal(h.counts.bodies,0);
 assert.equal(page.rows[0]._query326.classId,'C1');assert.ok(w.SchoolLazyMedia723.reference(page.rows[0],'photo'));
 assert.equal(page.rows[0].photo,body);assert.equal(h.counts.bodies,1);
 page.rows[0].id='other';assert.equal(w.SchoolLazyMedia723.reference(page.rows[0],'photo'),null);
 assert.equal(w.SchoolLazyRecords725.state(w.db.students).dirtyPages.length,0);
 const work=w.SchoolQuery326.view349(q);w.currentUser={id:'other',role:'teacher'};
 await assert.rejects(work,{code:'QUERY_SNAPSHOT_CHANGED'});
});
