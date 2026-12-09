'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Q=require('../Sync445/year-fixture.cjs'),H=require('../Sync445/history-actions.cjs');
const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/year-registration292.js'),'utf8').replace('w.SchoolYearRegistration292={show,','w.SchoolYearRegistration292={registrationSnapshot455,bulkCandidates401,bulkPreview489,show,');
function fixture(){
 const db=Q.fixture();Q.C.cloneYearStructure(db,db.years[0],db.years[1],db.users[0]);db.years[0].active=false;db.years[0].archived=true;db.years[1].active=true;db.settings.academicYearId=2;
 const c=H.environment(db),events={},form={dataset:{}},document=c.document;c.setTimeout=fn=>setTimeout(fn,0);c.__schoolNativeHost=true;c.__schoolNativeSaveGeneration=1;document.getElementById=id=>id==='yr392AllForm'?form:null;document.addEventListener=(event,fn)=>(events[event]??=[]).push(fn);
 vm.runInContext('window.SchoolYearRegistration292=undefined;',c);vm.runInContext(source,c);assert.ok(c.SchoolYearRegistration292?.bulkPreview489,'test VM must load the actual preview controller');
 let snapshots=0;const original=c.SchoolGradePolicyCore.createReadSnapshotScope377;c.SchoolGradePolicyCore.createReadSnapshotScope377=function(...args){snapshots++;return original.apply(this,args);};
 return{db,c,A:c.SchoolYearRegistration292,form,events,get snapshots(){return snapshots;},restore(){c.SchoolGradePolicyCore.createReadSnapshotScope377=original;},classes:()=>c.SchoolAcademicStructure292Core.classesForYear(db,2)};
}
test('native class switching reuses one detached preview while membership agrees with a fresh read',async()=>{
 const h=fixture();try{const classes=h.classes();assert.ok(classes.length);const a=await h.A.bulkPreview489(h.db,classes[0].id,h.form),first=h.snapshots;const b=await h.A.bulkPreview489(h.db,classes[0].id,h.form);assert.deepEqual(Array.from(a,s=>s.id),Array.from(b,s=>s.id));if(classes[1])await h.A.bulkPreview489(h.db,classes[1].id,h.form);assert.equal(h.snapshots,first);const fresh=await h.A.bulkCandidates401(h.db,classes[0].id);assert.deepEqual(Array.from(a,s=>s.id),Array.from(fresh,s=>s.id));assert.equal(h.snapshots,first+1);}finally{h.restore();}
});
test('overlapping class requests share preparation but stale caller cannot publish',async()=>{
 const h=fixture();try{const id=h.classes()[0].id;let firstCurrent=true;const first=h.A.bulkPreview489(h.db,id,h.form,()=>firstCurrent);firstCurrent=false;const second=h.A.bulkPreview489(h.db,id,h.form,()=>true);await assert.rejects(first,/تغيرت/);await second;assert.equal(h.snapshots,1);}finally{h.restore();}
});
test('a new native save invalidates the prepared display',async()=>{
 const h=fixture();try{const id=h.classes()[0].id;await h.A.bulkPreview489(h.db,id,h.form);h.c.__schoolNativeSaveGeneration++;await h.A.bulkPreview489(h.db,id,h.form);assert.equal(h.snapshots,2);}finally{h.restore();}
});
test('in-place roster growth invalidates display even before a save counter changes',async()=>{
 const h=fixture();try{const id=h.classes()[0].id;await h.A.bulkPreview489(h.db,id,h.form);h.db.students.push({id:'NEW489',name:'طالب جديد',active:true,status:'new',registrationType:'new',targetYearId:2,classId:id,gender:'male'});const rows=await h.A.bulkPreview489(h.db,id,h.form);assert.equal(h.snapshots,2);assert.ok(rows.some(s=>s.id==='NEW489'));}finally{h.restore();}
});
test('business sync and session events invalidate the cache',async()=>{
 const h=fixture();try{const id=h.classes()[0].id;await h.A.bulkPreview489(h.db,id,h.form);for(const fn of h.events['school-sync-applied']||[])fn({detail:{businessChanged:false}});await h.A.bulkPreview489(h.db,id,h.form);assert.equal(h.snapshots,1);for(const fn of h.events['school-sync-applied']||[])fn({detail:{businessChanged:true}});await h.A.bulkPreview489(h.db,id,h.form);assert.equal(h.snapshots,2);for(const fn of h.events['school:session']||[])fn({detail:{}});await h.A.bulkPreview489(h.db,id,h.form);assert.equal(h.snapshots,3);}finally{h.restore();}
});
test('account or modal replacement prevents returning a cached school preview',async()=>{
 const h=fixture();try{const id=h.classes()[0].id;await h.A.bulkPreview489(h.db,id,h.form);h.c.currentUser={...h.c.currentUser,id:'SECOND489'};await h.A.bulkPreview489(h.db,id,h.form);assert.equal(h.snapshots,2);h.c.document.getElementById=()=>null;await assert.rejects(h.A.bulkPreview489(h.db,id,h.form),/تغيرت/);}finally{h.restore();}
});
test('browser-only clients without a native save generation use fresh data every time',async()=>{
 const h=fixture();try{h.c.__schoolNativeHost=false;const id=h.classes()[0].id;await h.A.bulkPreview489(h.db,id,h.form);await h.A.bulkPreview489(h.db,id,h.form);assert.equal(h.snapshots,2);}finally{h.restore();}
});
test('the admission path rechecks eligibility after a cached preview',async()=>{
 const h=fixture();try{const id=h.classes()[0].id;h.db.students.push({id:'ADMIT489',name:'طالب أهلية التسجيل',active:true,status:'new',registrationType:'new',targetYearId:2,classId:id,gender:'male'});const preview=await h.A.bulkPreview489(h.db,id,h.form),student=preview.find(s=>s.id==='ADMIT489');assert.ok(student,'the preview includes the explicitly seeded candidate');h.db.enrollments.push({id:'ENROLLED489',studentId:student.id,yearId:2,classId:id,active:true});const fresh=await h.A.bulkCandidates401(h.db,id,[student.id]);assert.equal(fresh.length,0);assert.equal(h.snapshots,2);}finally{h.restore();}
});
test('detached preview does not mutate live grades, enrollment history or settings',async()=>{
 const h=fixture();try{const before=JSON.stringify(h.db);await h.A.bulkPreview489(h.db,h.classes()[0].id,h.form);assert.equal(JSON.stringify(h.db),before);}finally{h.restore();}
});
