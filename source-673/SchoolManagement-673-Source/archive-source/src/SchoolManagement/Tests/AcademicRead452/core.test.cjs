'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Candidate=require('../../Resources/Raw/academic-structure292-core.js');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(){return {settings:{academicYearId:'Y2',closedYearIds:['Y1'],passMark:55,term1Start:'2026-09-01',term1End:'2026-12-31'},years:[{id:'Y1',status:'closed'},{id:'Y2',active:true}],classes:[{id:'C1',name:'Synthetic first grade',yearId:'Y1',gradeOrder:1,active:true},{id:'C2',name:'Synthetic second grade',yearId:'Y2',gradeOrder:2,active:true}],terms:[{id:'T1',name:'Synthetic first term',yearId:'Y2',order:1}],subjects:[],classSubjects:[],enrollments:[],v12:{yearClosings:[{id:'CLOSE1',fromYearId:'Y1',status:'posted'}]},invoices:[{id:'OLD-INVOICE',total:100}],students:[{id:'OLD-STUDENT'}],grades:[{id:'OLD-GRADE',score:80}],officeBaseline:{large:'Synthetic baseline sentinel'}};}
function frozen(value){if(value&&typeof value==='object'){for(const x of Object.values(value))frozen(x);Object.freeze(value);}return value;}
test('grade policy keeps exact legacy result without mutating the raw baseline',()=>{
 const db=fixture(),prior=copy(db),expected={passMark:55,maxFailedSubjects:0,passRule:'allSubjects',gradeLevelId:'GRADE-Y1-ALL-primary-1'};
 assert.deepEqual(Candidate.gradePolicy(db,'C1','Y1'),expected);assert.deepEqual(db,prior);
});
test('next class keeps normalized result and stable ID without live definition writes',()=>{
 const db=fixture(),prior=copy(db),actual=Candidate.nextClass(db,'C1','Y2');
 assert.equal(actual.yearId,'Y2');assert.equal(actual.gradeOrder,2);assert.equal(actual.studyTypeId,'primary');assert.equal(actual.id,'C2');assert.notStrictEqual(actual,db.classes[1]);assert.deepEqual(db,prior);
 actual.name='Synthetic projection-only edit';assert.equal(db.classes[1].name,prior.classes[1].name);
});
test('structural reads do not evaluate unrelated data getters and preserve own descriptors',()=>{
 const db=fixture(),sentinels=['invoices','financialVouchers','payments','students','grades','monthlyAssessments','_localSync302','_localSyncAck317','_localBaseline428','officeBaseline'];
 let reads=0;for(const key of sentinels)Object.defineProperty(db,key,{enumerable:true,configurable:true,get(){reads++;throw Error('Unrelated data read '+key);}});
 const view=Candidate.readProjection452(db);for(const key of sentinels){assert(Object.hasOwn(view,key));assert.strictEqual(Object.getOwnPropertyDescriptor(view,key).get,Object.getOwnPropertyDescriptor(db,key).get);}
 assert.equal(Candidate.gradePolicy(db,'C1','Y1').passMark,55);assert.equal(Candidate.nextClass(db,'C1','Y2').id,'C2');assert.equal(reads,0);
});
test('nonstructural arrays and metadata preserve own identity without cloning history',()=>{
 const db=fixture(),view=Candidate.readProjection452(db);for(const key of ['invoices','students','grades','officeBaseline']){assert(Object.hasOwn(view,key));assert.strictEqual(view[key],db[key]);}
 for(const key of ['classes','terms','gradeLevels292','academicStages292'])assert.notStrictEqual(view[key],db[key]);
 assert.notStrictEqual(view.settings,db.settings);assert.notStrictEqual(view.v12,db.v12);assert.strictEqual(view.v12.yearClosings,db.v12.yearClosings);
});
test('frozen source descriptors do not prevent pure policy and promotion reads',()=>{
 const db=frozen(fixture());assert.equal(Candidate.gradePolicy(db,'C1','Y1').passMark,55);assert.equal(Candidate.nextClass(db,'C1','Y2').id,'C2');assert.equal(Object.hasOwn(db,'academicStages292'),false);
});
test('already initialized school retains policy and promotion decisions',()=>{
 const db=fixture();Candidate.init(db);const prior=copy(db),expectedPolicy={passMark:55,maxFailedSubjects:0,passRule:'allSubjects',gradeLevelId:'GRADE-Y1-ALL-primary-1'};assert.deepEqual(Candidate.gradePolicy(db,'C1','Y1'),expectedPolicy);assert.deepEqual(Candidate.nextClass(db,'C1','Y2'),db.classes.find(row=>row.id==='C2'));assert.deepEqual(db,prior);
});
