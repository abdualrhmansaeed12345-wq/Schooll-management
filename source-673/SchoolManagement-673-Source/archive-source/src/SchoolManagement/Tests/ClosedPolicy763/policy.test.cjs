'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../../Resources/Raw/academic-structure292-core.js');
function sample(){
 return {settings:{academicYearId:'Y2',passMark:50},years:[{id:'Y1',status:'closed'},{id:'Y2',active:true}],
 classes:[{id:'OLD',academicYearId:'Y1',gradeOrder:2,branchId:'B',capacity:0},{id:'NEXT',yearId:'Y2',gradeOrder:3,branchId:'B'}],
 gradeLevels292:[],v12:{operationLedger:[],academicStructureAudit292:[]}};
}
const read=d=>C.gradePolicy(d,'OLD','Y1');
const grade={id:'L',academicYearId:'Y1',order:2,branchId:'B',studyTypeId:'primary',passMark:63,passRule:'average',maxFailedSubjects:1};
test('a closed section without a link reads only the exact historical branch, year and stage',()=>{
 const d=sample();
 d.gradeLevels292.push({...grade,id:'OTHER',branchId:'C',passMark:77},{...grade,id:'NEW',academicYearId:'Y2',passMark:71},grade);
 const before=structuredClone(d);
 assert.deepEqual(read(d),{gradeLevelId:'L',passMark:63,passRule:'average',maxFailedSubjects:1});
 assert.deepEqual(d,before);
});
test('read-only archived class has a stable legacy ID without an enrollment or ledger write',()=>{
 const d=sample();Object.assign(d.classes[0],{active:false,historicalOnly:true});
 const before=structuredClone(d);
 assert.equal(read(d).gradeLevelId,'GRADE-Y1-B-primary-2');assert.deepEqual(d,before);
});
test('a class using academicYearId cannot supply another year or branch policy',()=>{
 const d=sample();d.classes[0].gradeLevelId='L';d.gradeLevels292=[grade];
 assert.equal(C.gradePolicy(d,'OLD','Y2').passMark,50);
 d.gradeLevels292=[{...grade,branchId:'C'}];assert.equal(read(d).passMark,50);
 d.gradeLevels292=[{...grade,academicYearId:'Y3'}];assert.equal(read(d).passMark,50);
});
test('ambiguous legacy definitions never pick the first pass mark or invent a link',()=>{
 const d=sample();d.gradeLevels292=[grade,{...grade,id:'L2',passMark:89}];
 assert.equal(read(d).gradeLevelId,'');assert.equal(read(d).passMark,50);
 d.classes[0].gradeLevelId='L2';assert.equal(read(d).passMark,89);
});
test('missing order, missing year, and deleted teaching sections never synthesize grade zero',()=>{
 for(const delta of [{gradeOrder:''},{gradeOrder:undefined},{deletedAt:'2026-01-01'},{academicYearId:'Y0'}]){
  const d=sample();Object.assign(d.classes[0],delta);assert.equal(read(d).gradeLevelId,'');
 }
});
test('no unrelated class normalization or large history traversal to read one closed policy',()=>{
 const d=sample();d.gradeLevels292=[grade];
 Object.defineProperty(d.classes[1],'unrelated',{enumerable:true,get(){throw Error('unrelated class cloned');}});
 Object.defineProperty(d,'grades',{get(){throw Error('history traversed');}});
 assert.equal(read(d).passMark,63);
});
test('a prior academicYearId-only section is never a destination in a different year',()=>{
 const d=sample(); d.classes[1]={id:'WRONG',academicYearId:'Y1',gradeOrder:3,branchId:'B'};
 assert.equal(C.nextClass(d,'OLD','Y2'),null);
 assert.throws(()=>C.nextClass(d,'OLD','Y2',{explicitClassId489:'WRONG'}));
});
test('closedYearIds protect raw sections even when the year definition was omitted from the archive',()=>{
 const d=sample();d.years.shift();d.settings.closedYearIds=['Y1'];const before=structuredClone(d.classes[0]);
 C.init(d);assert.deepEqual(d.classes[0],before);
});
test('a linked current class does not copy the school on every policy lookup',()=>{
 const d=sample();d.classes[1].gradeLevelId='G2';
 d.gradeLevels292=[{...grade,id:'G2',academicYearId:'Y2',order:3,passMark:60}];
 Object.defineProperty(d.classes[0],'expensive',{enumerable:true,get(){throw Error('unrelated class cloned');}});
 assert.equal(C.gradePolicy(d,'NEXT','Y2').passMark,60);
});
