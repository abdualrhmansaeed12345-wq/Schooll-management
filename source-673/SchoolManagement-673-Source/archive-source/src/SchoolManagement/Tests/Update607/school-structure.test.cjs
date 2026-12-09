'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {fixture}=require('../TransportRepair512/ui-fixture.cjs');
const B=require('../BuildingSync474/fixtures.cjs');
const {context448}=require('../SyncPeriods448/ui-periods-harness.cjs');

test('a floor and room synchronize with their section while student enrollments stay linked',async()=>{
 const db=fixture(),section=db.classes[0];
 Object.assign(section,{gradeOrder:1,studyTypeId:'primary',gradeLevelId:'LEVEL1',gradeName:'Synthetic grade',section:'أ',capacity:35});
 db.gradeLevels292=[{id:'LEVEL1',yearId:'Y1',gradeNumber:1,order:1,name:'Synthetic grade',active:true,stageId:'primary',studyTypeId:'primary',branchId:''}];
 context448().SchoolAcademicStructure292Core.init(db);
 const scenario=await B.scenario('class.link',{database:db});
 assert.equal(scenario.saves.length,3);
 assert.equal(scenario.d.classes[0].roomId,scenario.d.schoolRooms[0].id);
 assert.equal(scenario.d.classes[0].floorId,scenario.d.schoolFloors[0].id);
 assert.equal(scenario.d.classes[0].gradeLevelId,'LEVEL1');
 assert.ok(db.enrollments.some(r=>r.classId===section.id));
 assert.deepEqual(scenario.d.enrollments,db.enrollments);
 assert.deepEqual(scenario.d.students,db.students);
 B.validate(scenario);
});
