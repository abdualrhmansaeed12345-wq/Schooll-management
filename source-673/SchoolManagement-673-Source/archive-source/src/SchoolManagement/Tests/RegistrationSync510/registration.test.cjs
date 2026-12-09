'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('./cases.cjs'),S=require('../StaffSync509/fixture.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
for(const item of F.cases())test(item.name,()=>{
 const rules=S.nativeRules(),before=JSON.stringify(item.input.before),after=JSON.stringify(item.input.after);let financial=0;
 const actual=rules.context.SchoolNativeFinancial346.steps484;
 rules.context.SchoolNativeFinancial346.steps484=function*(x){financial++;return yield* actual(x);};
 if(item.accepted){rules.context.SchoolNativeApi337.validate(F.copy(item.input));assert.equal(financial,1,'The full financial validator must run after registration replay.');}
 else assert.throws(()=>rules.context.SchoolNativeApi337.validate(F.copy(item.input)));
 assert.equal(JSON.stringify(item.input.before),before);assert.equal(JSON.stringify(item.input.after),after);
});
test('approval and following receipt also pass as independently sealed originals',()=>{
 const f=F.following(),rules=S.nativeRules();
 rules.context.SchoolNativeApi337.validate(Q.packet({c:f.c,u:f.actor},f.before,f.approved));
 rules.context.SchoolNativeApi337.validate(Q.packet({c:f.c,u:f.actor},f.approved,f.db));
});
test('approval preserves the request school, pupil and year independently of a later name edit',()=>{
 const f=F.electronic({paid:500});f.db.students.find(s=>s.id==='S1').name='Synthetic changed name510';
 S.nativeRules().context.SchoolNativeApi337.validate(Q.packet({c:f.c,u:f.actor},f.before,f.db));
 assert.equal(f.out.request.studentId,'S1');assert.equal(f.out.request.yearId,2);assert.equal(f.out.enrollment.studentId,'S1');assert.equal(f.out.enrollment.yearId,2);
});
test('replay does not mutate authoritative preimages, including installment history',()=>{
 const f=F.following(),rules=S.nativeRules(),input=F.copy(f.input),before=F.copy(input.before);
 rules.context.SchoolNativeRegistration392.validate(input);assert.deepEqual(F.copy(input.before),before);
});
