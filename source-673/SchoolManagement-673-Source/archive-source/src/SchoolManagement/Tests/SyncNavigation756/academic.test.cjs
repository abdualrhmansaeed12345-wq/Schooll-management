'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const core=require('../../Resources/Raw/academic-core.js');
test('academic gaps keep annual curricula, explicit empty curricula and legacy staff priority',()=>{
 const db={settings:{academicYearId:'Y',curriculumConfiguredScopes:['Y|C']},years:[{id:'Y'}],
  classes:['A','B','C'].map(id=>({id,yearId:'Y'})),subjects:[{id:'S1'},{id:'S2'}],
  classCurricula:[{classId:'A',subjectId:'S1'},{classId:'A',subjectId:'S2',yearId:'Y'}],
  staff:[{id:1,active:false},{id:1,active:true}],employees:[{id:'T'}],
  teacherClassAssignments:[{classId:'A',subjectId:'S2',staffId:'1'},{classId:'B',subjectId:'S1',teacherId:'T'},
   {classId:'C',subjectId:'S2',yearId:'Y',teacherId:'missing'}]};
 assert.deepEqual(core.missingAssignments(db,['A','B','C'],'Y'),[{classId:'A',subjectId:'S2'}]);
 db.staff[0].active=true;
 assert.deepEqual(core.missingAssignments(db,['A','B','C'],'Y'),[]);
});
