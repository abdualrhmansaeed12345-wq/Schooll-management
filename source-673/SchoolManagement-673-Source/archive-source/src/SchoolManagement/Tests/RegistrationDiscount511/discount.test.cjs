'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('./cases.cjs'),S=require('../StaffSync509/fixture.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
for(const item of F.cases())test(item.name,()=>{
 const rules=S.nativeRules(),input=F.copy(item.input),before=F.copy(input.before),after=F.copy(input.after);let financial=0;
 const original=rules.context.SchoolNativeFinancial346.steps484;
 rules.context.SchoolNativeFinancial346.steps484=function*(x){financial++;return yield* original(x);};
 if(item.accepted){assert.doesNotThrow(()=>rules.context.SchoolNativeApi337.validate(input));assert.equal(financial,1,'Every accepted registration still passes the complete financial replay.');}
 else assert.throws(()=>rules.context.SchoolNativeApi337.validate(input));
 assert.deepEqual(F.copy(input.before),before,'The authoritative preimage stays immutable.');
 assert.deepEqual(F.copy(input.after),after,'The original client afterimage stays immutable.');
});
test('policy update cannot change the registration pupil',()=>{const f=F.electronic();f.out.invoice.studentId='S2';assert.throws(()=>S.nativeRules().context.SchoolNativeApi337.validate(Q.packet({c:f.c,u:f.actor},f.before,f.db)));});
test('policy update cannot change the registration year',()=>{const f=F.electronic();f.out.invoice.yearId=1;assert.throws(()=>S.nativeRules().context.SchoolNativeApi337.validate(Q.packet({c:f.c,u:f.actor},f.before,f.db)));});
