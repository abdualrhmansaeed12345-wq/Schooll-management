const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../Resources/Raw/student-management292-core.js');
const actor = {id:'admin',role:'admin',name:'Admin'};
function fixture(){
  const db={};
  const pupil=C.createStudent(db,actor,{fullName:'Test Student',guardianName:'Test Parent',guardianPhone:'777222222',email:'student@example.com',guardianEmail:'guardian@example.com'});
  return {db,pupil,guardian:C.primaryGuardian(db,pupil)};
}
test('optional email can be omitted',()=>{
  const db={};
  const pupil=C.createStudent(db,actor,{fullName:'First Student',guardianName:'First Parent'});
  assert.equal(pupil.email,'');assert.equal(C.primaryGuardian(db,pupil).email,'');
});
test('student and guardian contacts are separate',()=>{
  const {pupil,guardian}=fixture();
  assert.equal(pupil.email,'student@example.com');assert.equal(guardian.email,'guardian@example.com');
});
test('sibling registration preserves existing guardian email',()=>{
  const {db}=fixture();
  const x=C.createStudent(db,actor,{fullName:'Sibling Student',guardianName:'Test Parent',guardianPhone:'777222222',guardianEmail:'other@example.com'});
  assert.equal(C.primaryGuardian(db,x).email,'guardian@example.com');
});
test('invalid guardian email cannot add student',()=>{
  const {db}=fixture();const count=db.students.length;
  assert.throws(()=>C.createStudent(db,actor,{fullName:'Invalid Student',guardianEmail:'wrong'}),/البريد/);
  assert.equal(db.students.length,count);
});
test('explicit guardian contact edit accepts valid address',()=>{
  const {db,pupil,guardian}=fixture();
  C.linkGuardian(db,actor,pupil.id,{guardianId:guardian.id,email:'new@example.com'});
  assert.equal(guardian.email,'new@example.com');
});
test('blank email while linking does not erase existing guardian contact',()=>{
  const {db,pupil,guardian}=fixture();
  C.linkGuardian(db,actor,pupil.id,{guardianId:guardian.id,email:''});
  assert.equal(guardian.email,'guardian@example.com');
});
