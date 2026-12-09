'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const A=require('../../Resources/Raw/student-attachments292-core.js'),C=require('../../Resources/Raw/portal-core.js');
const E=require('../EnrollmentSync477/http-cases.cjs');
const root=path.resolve(__dirname,'../..');
const png='data:image/png;base64,iVBORw0KGgo=',jpg='data:image/jpeg;base64,/9j/AA==';
function fixture(){
 const {db}=E.fixture(root),parent=db.users.find(u=>u.id==='PARENT-EN477'),child=db.students.find(s=>s.id==='S1');
 assert(parent&&child);
 db.settings.isScopedDevice=false;db.v12.scopedBootstrap=false;
 delete child.photo;delete child.photoData;delete child.photoUrl;
 const second={...child,id:'S600-SIBLING'},other={...child,id:'S600-OTHER',guardianId:'OTHER600'};
 db.students.push(second,other);
 const enrollment=db.enrollments.find(e=>String(e.studentId)===String(child.id));
 if(enrollment)db.enrollments.push({...enrollment,id:'E600-SIBLING',studentId:second.id},{...enrollment,id:'E600-OTHER',studentId:other.id});
 const row=(s,data,mime)=>({studentId:s.id,ownerId:s.id,ownerType:'student',typeId:'studentPhoto',current:true,active:true,status:'approved',mime,data});
 db.studentAttachments292=[row(child,png,'image/png'),row(second,jpg,'image/jpeg'),row(other,jpg,'image/jpeg')];
 const w={db,currentUser:parent,SchoolPortalCore:C,SchoolStudentAttachments292:A};
 const doc={readyState:'loading',getElementById(){return null;},addEventListener(){}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/portal.js'),'utf8'),{window:w,document:doc,console,setTimeout,clearTimeout,setInterval,clearInterval});
 return {db,parent,child,second,other,avatar:w.SchoolPortal.avatar};
}
test('actual portal avatar reads each locally approved attachment independently without database writes',()=>{
 const {db,child,second,other,avatar}=fixture(),before=JSON.stringify(db);
 assert(avatar(child).includes(png));assert(avatar(second).includes(jpg));
 assert(!avatar(other).includes(jpg));assert.equal(JSON.stringify(db),before);
});
test('local replacement and removal are respected, even with a stale legacy photo',()=>{
 const {db,child,avatar}=fixture();child.photo=jpg;
 db.studentAttachments292[0].data=jpg;db.studentAttachments292[0].mime='image/jpeg';assert(avatar(child).includes(jpg));
 db.studentAttachments292[0].deletedAt='2026-11-27';assert(!avatar(child).includes(jpg));
});
test('scoped parent uses only own server-projected picture, not local attachment rows',()=>{
 const {db,child,second,other,avatar}=fixture();db.settings.isScopedDevice=true;
 child.photo=jpg;other.photo=png;assert(avatar(child).includes(jpg));assert(!avatar(second).includes(jpg));assert(!avatar(other).includes(png));
 delete child.photo;assert(!avatar(child).includes(png));
});
