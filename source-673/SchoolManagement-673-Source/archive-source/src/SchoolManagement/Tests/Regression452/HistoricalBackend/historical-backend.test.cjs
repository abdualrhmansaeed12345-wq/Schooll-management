'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('./fixtures.cjs');
const fixtures=F.fixtures(),validate=F.nativeRules();
for(const [name,value]of Object.entries(fixtures.cases))test('production registry accepts exact historical replay: '+name,()=>{
 const original=JSON.stringify(value),result=validate(value);assert.equal(result.historicalImport452,true);assert.deepEqual(result.canonicalChanges350,[]);assert.equal(JSON.stringify(value),original);
 for(const key of ['settings','financialYears','invoices','payments','financialVouchers','expenses','salaryTransactions'])assert.deepEqual(value.after[key],value.before[key]);
 assert.deepEqual(value.after.v12.journalEntries,value.before.v12.journalEntries);assert.deepEqual(value.after.v12.journalLines,value.before.v12.journalLines);
 assert.deepEqual(value.after.grades.find(g=>g.id==='G2026'),value.before.grades.find(g=>g.id==='G2026'));
 assert.deepEqual(value.after.enrollments.find(g=>g.id==='E2026'),value.before.enrollments.find(g=>g.id==='E2026'));
 assert.equal(value.after.students.find(s=>s.id==='S1').photo,value.before.students.find(s=>s.id==='S1').photo);
 assert.equal(value.after.users.find(s=>s.id==='P1').passwordHash,value.before.users.find(s=>s.id==='P1').passwordHash);
});
for(const value of fixtures.negative)test('rejects historical forgery without mutation: '+value.name,()=>{
 const original=JSON.stringify(value.input);assert.throws(()=>validate(value.input));assert.equal(JSON.stringify(value.input),original);
});
test('two offline semesters produce one complete academic history per pupil',()=>{
 const value=fixtures.cases.two_semesters_offline;assert.equal(value.after.academicHistory.length,2);
 for(const history of value.after.academicHistory){assert.equal(history.avg,100);assert.equal(history.subjects.length,1);assert.equal(history.subjects[0].t1,50);assert.equal(history.subjects[0].t2,50);assert.equal(history.subjects[0].total,100);}
});
test('offline correction preserves year/student/enrollment/grade IDs and does not duplicate import metadata',()=>{
 const first=fixtures.cases.two_semesters_offline.after,corrected=fixtures.cases.correction_offline.after;
 for(const key of ['years','classes','subjects','students','enrollments','grades','academicHistory','historicalResultImports'])assert.deepEqual(corrected[key].map(r=>r.id),first[key].map(r=>r.id));
 assert(corrected.academicHistory.every(h=>h.avg===99));assert.equal(corrected.v12.operationLedger.length,3);
});
test('actual planner keeps dependent commands coherent above two hundred effects',()=>{
 const B=require(F.raw+'/operation-batch305.js'),value=fixtures.cases.hundred_pupils_thousand_grades;
 assert(value.changes.length>200);const groups=B.batches(value.changes,value.after,200),historical=groups.filter(group=>group.some(c=>c.path[0]==='v12'&&c.path[1]==='operationLedger'&&c.after?.kind==='historicalResults452'));
 assert.equal(historical.length,1);assert(historical[0].length>200);
 const combined=fixtures.cases.correction_offline,cohorts=B.batches(combined.changes,combined.after,200);
 assert.equal(cohorts.filter(group=>group.some(c=>c.after?.kind==='historicalResults452')).length,1);
 assert.equal(cohorts.flat().filter(c=>c.after?.kind==='historicalResults452').length,3);
});
test('authoritative name normalization keeps Arabic Unicode duplicate matches',()=>{
 assert.equal(F.H.normalizeName('أَحمــدُ عَلِيّ'),F.H.normalizeName('احمد علي'));
 const before=F.base();before.students.push({...F.clone(before.students[0]),id:'DUPLICATE',name:'مُحَمّد عبدالرَّحمن سعيد علي',fullName:'مُحَمّد عبدالرَّحمن سعيد علي'});
 const copy=F.clone(before);assert.throws(()=>F.execute(before),/اسم طالب مكرر/);assert.deepEqual(before,copy);
});
test('record identity collision is rejected without changing either family',()=>{
 const before=F.base();before.studentGuardians292=[{id:'SG292-S1-G1',studentId:'UNRELATED',guardianId:'FOREIGN',active:false}];
 const copy=F.clone(before);assert.throws(()=>F.execute(before));assert.deepEqual(before,copy);
});
for(const action of ['close','reopen'])test('existing actual year '+action+' remains guarded and supported',()=>{
 const Q=require('../../Sync445/year-fixture.cjs'),before=Q.fixture();if(action==='reopen')Q.close(before);
 const after=F.clone(before);Q[action](after);const value={before,after,actor:before.users[0],changes:F.D.diff(before,after),compactValidation350:true};
 assert.equal(validate(value).lifecycle349,true);
 const forged=F.clone(value);forged.after.invoices[0].total+=1;assert.throws(()=>validate(forged));
});
