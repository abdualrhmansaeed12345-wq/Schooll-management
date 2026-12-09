'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {review}=require('../../Resources/Raw/year-transition-review539.js');
const {plan}=require('../../Resources/Raw/local-year-sync316.js');
test('year review preserves first user identity and active membership without mutating historic records',()=>{
 const db={settings:{academicYearId:'2027'},years:[{id:'2027'}],branches:[{id:'B',managerUserId:'M',active:true}],users:[{id:'M',staffId:'S',branchId:'B',active:true},{id:'M',active:false}],staffYears:[{staffId:'S',yearId:'2026',active:true},{staffId:'S',yearId:'2027',active:false}],v12:{}};
 const before=structuredClone(db);assert.equal(review(db).filter(x=>x.type==='كادر مدير فرع').length,1);assert.deepEqual(db,before);
 db.staffYears.push({staffId:'S',academicYearId:2027,active:true});assert.equal(review(db).filter(x=>x.type==='كادر مدير فرع').length,0);
 db.users.reverse();assert.ok(review(db).some(x=>x.type==='مدير فرع'&&x.description.includes('موقوف')));
});
test('close checkpoint keeps previous supervisors and unrelated data, defers copied rows, preserves final database',()=>{
 const base={settings:{academicYearId:'Y1',attendancePolicy:{supervisors:[{userId:7,yearId:'Y2'}]},curriculumConfiguredScopes:['Y2|OLD']},years:[{id:'Y1',active:true},{id:'Y2'}],classes:[{id:'OLD',yearId:'Y1'}],v12:{yearClosings:[],journalEntries:[],journalLines:[]}};
 const target=structuredClone(base);target.settings.academicYearId='Y2';target.settings.attendancePolicy.supervisors=[{userId:'7',yearId:'Y2',copiedFromYearId:'Y1'},{userId:'8',yearId:'Y2',copiedFromYearId:'Y1'},{userId:'9',yearId:'Y2'}];target.settings.curriculumConfiguredScopes=['Y2|NEW','Y2|OTHER'];target.classes.push({id:'NEW',yearId:'Y2',copiedFromClassId:'OLD',copiedFromYearId:'Y1'});target.v12.yearClosings.push({id:'C',fromYearId:'Y1',toYearId:'Y2',status:'posted',closingBatchId:'B'});
 const prior=structuredClone(base),after=structuredClone(target),steps=plan(base,target);
 assert.deepEqual(steps.map(x=>x.kind),['data','close','data']);
 assert.deepEqual(steps[0].database.settings.attendancePolicy.supervisors.map(x=>x.userId),['7','9']);
 assert.deepEqual(steps[0].database.settings.curriculumConfiguredScopes,['Y2|OLD','Y2|OTHER']);
 assert.equal(steps[0].database.classes.some(x=>x.id==='NEW'),false);
 assert.deepEqual(steps[2].database,after);assert.deepEqual(base,prior);assert.deepEqual(target,after);
});
