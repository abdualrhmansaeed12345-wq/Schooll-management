'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const S=require('../StaffSync509/fixture.cjs'),E=require('../EnrollmentSync477/http-cases.cjs');
const A=require('../../Resources/Raw/student-attachments292-core.js');
const jpg='data:image/jpeg;base64,/9j/AA==',png='data:image/png;base64,iVBORw0KGgo=';
const root=path.resolve(__dirname,'../..');
function fixture(){
 const {db}=E.fixture(root);const actor=db.users.find(u=>u.id==='PARENT-EN477');
 const child=db.students.find(s=>s.id==='S1');
 assert(child&&actor);child.photo=jpg;child.photoData=jpg;
 const other={...child,id:'NOT-OWN-598',guardianId:'OTHER-598',parentId:'OTHER-598'};
 db.students.push(other);
 const row={studentId:child.id,ownerId:child.id,ownerType:'student',typeId:'studentPhoto',current:true,active:true,status:'approved',mime:'image/png',data:png};
 const c=S.nativeRules().context;
 function project(){return structuredClone(c.SchoolNativeApi337.project({database:db,actor})).database;}
 return {db,actor,child,row,project};
}
test('bulk import creates approved image and family read projection displays only its own child without changing the school record',()=>{
 const {db,child,row,project}=fixture();
 db.studentAttachments292=[];child.studentNo='PHOTO598';const actor=db.users[0];
 const item=A.bulkPlan597(db,actor,[{name:'PHOTO598.png'}],'studentPhoto')[0];
 assert(!item.error,item.error);
 const saved=A.bulkCreate597(db,actor,item,{name:'PHOTO598.png',mime:'image/png',data:png});
 assert.equal(saved.status,'approved');
 db.profilePhotoRows598=[saved,{...row,studentId:'NOT-OWN-598',ownerId:'NOT-OWN-598',data:jpg}];
 const before=JSON.stringify(db);const out=project();
 assert.equal(out.students.find(s=>s.id===child.id).photo,png);
 assert(!out.students.some(s=>s.id==='NOT-OWN-598'));
 assert(!Object.hasOwn(out,'profilePhotoRows598'));assert.equal(JSON.stringify(db),before);
});
test('review, delete, replace and malformed photo are fail-closed; no managed image keeps old picture',()=>{
 const {db,child,row,project}=fixture();
 const picture=()=>project().students.find(s=>s.id===child.id);
 db.profilePhotoRows598=[];assert.equal(picture().photo,jpg);
 for(const invalid of [{...row,administrationOnly700:true},{...row,status:'pending_review'},{...row,status:'rejected'},{...row,current:false},{...row,deletedAt:'2026-01-01'},{...row,data:'data:image/svg+xml;base64,AAAA'},{...row,data:null}]){
  db.profilePhotoRows598=[invalid];assert.equal(picture().photo,undefined);assert.equal(picture().photoData,undefined);
 }
 db.profilePhotoRows598=[{...row,current:false},row];assert.equal(picture().photo,png);
 db.profilePhotoRows598=[row,{...row}];assert.equal(picture().photo,undefined);
 db.profilePhotoRows598=[{...row,typeId:'guardianId'}];assert.equal(picture().photo,jpg);
});
