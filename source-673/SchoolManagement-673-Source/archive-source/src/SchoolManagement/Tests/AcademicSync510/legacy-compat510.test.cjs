'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,legacyCore}=require('./repro510.cjs'),{nativeRules,D}=require('../StaffSync509/fixture.cjs');
const copy=structuredClone,base=fixture({legacy:true,copyStructure449:true,increment:1}),rules=nativeRules();
const input=f=>({before:copy(f.before),after:copy(f.after),actor:copy(f.before.users[0]),changes:D.diff(f.before,f.after)});
function validate(f,compact=false){return rules.context.SchoolNativeApi337.validate({...input(f),compactValidation350:compact});}
const targetRows=f=>f.after.classCurricula.filter(r=>String(r.classId)===String(f.classId)&&String(r.yearId)==='2');
const fresh=async()=>copy(await base);
test('legacy combined immutable year and curriculum succeeds and restores copy metadata',async()=>{
 const f=await fresh(),wire=JSON.stringify(f),result=copy(validate(f)),created=f.created.classCurricula.find(r=>r.id===targetRows(f)[0].id),saved=result.database.classCurricula.find(r=>r.id===created.id);
 for(const k of ['academicYearId','branchId','copiedFromCurriculumId'])assert.deepEqual(saved[k],created[k]);
 assert.equal(saved.weeklyPeriods,created.weeklyPeriods+1);assert.equal(saved.createdAt,result.database.years.find(r=>r.id===2).createdAt);assert.equal(JSON.stringify(f),wire);
});
test('compact canonical corrections only add missing non-business curriculum metadata',async()=>{
 const f=await fresh(),wire=JSON.stringify(f),result=copy(validate(f,true));assert.equal(result.yearCreate388,true);assert.ok(result.canonicalChanges350.length>=3);
 for(const c of result.canonicalChanges350){assert.equal(c.path[0],'classCurricula');assert.equal(c.path.length,3);assert.equal(c.beforeExists,false);assert.equal(c.afterExists,true);assert.ok(!['id','classId','yearId','subjectId','weeklyPeriods','active'].includes(c.path[2]));}
 const fixed=D.apply(f.after,result.canonicalChanges350);assert.ok(targetRows({...f,after:fixed})[0].copiedFromCurriculumId);assert.equal(JSON.stringify(f),wire);
});
test('modern metadata-preserving editor requires no legacy corrections',async()=>{const f=await fixture({legacy:false});const r=copy(validate(f,true));assert.equal(r.canonicalChanges350.length,0);});
test('ordinary pure creation is unchanged',async()=>{const f=await fresh();f.after=f.created;assert.equal(copy(validate(f,true)).canonicalChanges350.length,0);});
test('curriculum edited after creation ACK still follows ordinary guards',async()=>{const f=await fresh();f.before=f.created;assert.doesNotThrow(()=>validate(f));});
test('multiple new-year class scopes replay through the same editor',async()=>{
 const f=await fresh(),A=legacyCore();for(const cls of A.classes(f.after))A.setCurriculum(f.after,cls.id,A.curriculum(f.after,cls.id).map(r=>({subjectId:r.subjectId,weeklyPeriods:r.weeklyPeriods+1})));assert.doesNotThrow(()=>validate(f));
});
test('private capture plan remains an exact comparable legacy image with separate corrections',async()=>{
 const f=await fresh(),x=input(f),plan=copy(rules.context.SchoolNativeYearCreate388.capture394(x));assert.ok(plan.canonicalChanges350.length);assert.equal(rules.context.SchoolNativeYearCreate388.verify394(x,plan),true);
});
const bad=[
 ['zero periods',f=>targetRows(f)[0].weeklyPeriods=0],
 ['fractional periods',f=>targetRows(f)[0].weeklyPeriods=1.5],
 ['weekly capacity overflow',f=>targetRows(f)[0].weeklyPeriods=60],
 ['unknown subject',f=>targetRows(f)[0].subjectId='FOREIGN-SUBJECT510'],
 ['duplicate row id',f=>f.after.classCurricula.push(copy(targetRows(f)[0]))],
 ['duplicate subject with new id',f=>f.after.classCurricula.push({...copy(targetRows(f)[0]),id:'DUPLICATE510'})],
 ['copied curriculum id replaced',f=>targetRows(f)[0].id='FORGED-COPY510'],
 ['wrong row year',f=>targetRows(f)[0].yearId=1],
 ['inactive row smuggled into editor',f=>targetRows(f)[0].active=false],
 ['old-year curriculum edit',f=>f.after.classCurricula.find(r=>String(r.yearId)==='1').weeklyPeriods++],
 ['old-year scope added',f=>f.after.settings.curriculumConfiguredScopes.push('1|C1')],
 ['duplicate scope',f=>f.after.settings.curriculumConfiguredScopes.push(f.after.settings.curriculumConfiguredScopes[0])],
 ['unknown class scope',f=>f.after.settings.curriculumConfiguredScopes.push('2|FOREIGN-CLASS510')],
 ['supplied false copy metadata',f=>targetRows(f)[0].copiedFromCurriculumId='FORGED510'],
 ['supplied wrong branch',f=>targetRows(f)[0].branchId='FOREIGN510'],
 ['unknown extra field',f=>targetRows(f)[0].unexpected510=true],
 ['historical grade edit',f=>{f.after.grades.push({id:'FORGED-GRADE510',yearId:1,studentId:1,classId:'C1',subjectId:'SUB1',total:100});}],
 ['financial record smuggled with year',f=>f.after.invoices.push({id:'FORGED-INVOICE510',yearId:2,amount:100,paid:100})],
 ['account password modified',f=>f.after.users[0].passwordHash='FORGED510'],
 ['source class renamed',f=>f.after.classes.find(r=>r.id==='C1').name='FORGED510'],
 ['target curriculum save without scope witness',f=>delete f.after.settings.curriculumConfiguredScopes],
];
for(const [name,change]of bad)test('reject '+name,async()=>{const f=await fresh();change(f);assert.throws(()=>validate(f));});
