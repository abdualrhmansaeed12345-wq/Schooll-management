'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const identity=require('../../Resources/Raw/student-identity-core.js'),att=require('../../Resources/Raw/attendance-core.js');
test('completed external transfer is historical, while active membership and deleted records stay distinct',()=>{
 const years=[1,2,3,4].map(id=>({id,start:'202'+id+'-09-01'}));
 const completed={id:'out',studentId:'S',classId:'C',yearId:1,active:false,endedAt:'2022-06-01',status:'transferred_out'};
 const db={years,enrollments:[completed,{...completed,id:'deleted',yearId:3,deletedAt:'2024-01-01'},{...completed,id:'unfinished',yearId:2,endedAt:null}]};
 assert.equal(identity.validEnrollment(completed),false);
 assert.equal(identity.latestEnrollment(db,'S',4).id,'out');
 assert.equal(identity.enrollmentLookup644(db).latest('S',4).id,'out');
 assert.equal(identity.gapYears(db,1,4),2);
});
test('attendance keeps ambiguous pupils out and respects annual selections and branch scope',()=>{
 const u={id:'A',role:'admin',active:true},students=['s','amb','legacy','archived'].map(id=>({id,classId:'C',active:true}));
 const d={settings:{academicYearId:1,academicBoundariesVersion:1},years:[{id:1}],classes:[{id:'C',yearId:1,branchId:'B'},{id:'D',yearId:1,branchId:'D'}],
  students,enrollments:[{studentId:'s',classId:'C',yearId:1},{studentId:'s',classId:'C',yearId:'1'},
   {studentId:'amb',classId:'C',yearId:1},{studentId:'amb',classId:'D',yearId:1},{studentId:'archived',classId:'C',yearId:1,active:false}]};
 const copy=JSON.stringify(d);assert.deepEqual(att.students(d,u,'C').map(s=>s.id),['s']);assert.equal(JSON.stringify(d),copy);
 assert.deepEqual(att.students(d,{...u,branchId:'D'},'C'),[]);
 delete d.settings.academicBoundariesVersion;assert.deepEqual(att.students(d,u,'C').map(s=>s.id),['s','legacy','archived']);
});
