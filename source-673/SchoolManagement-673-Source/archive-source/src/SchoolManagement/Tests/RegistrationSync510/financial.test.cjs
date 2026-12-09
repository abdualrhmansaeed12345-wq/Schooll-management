'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('./financial-cases.cjs'),S=require('../StaffSync509/fixture.cjs'),C=require('./cases.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
for(const item of F.cases())test(item.name,()=>{
 const rules=S.nativeRules(),input=C.copy(item.input),before=C.copy(input.before);
 if(item.accepted)assert.doesNotThrow(()=>rules.context.SchoolNativeApi337.validate(input));else assert.throws(()=>rules.context.SchoolNativeApi337.validate(input));
 assert.deepEqual(C.copy(input.before),before);
});
test('settlement completeness does not require unrelated closed-year legacy balance fields',()=>{
 const f=F.regularReceipt();for(const db of [f.before,f.db]){const old=db.invoices.find(i=>i.id==='I445');delete old.remaining;delete old.paymentStatus;delete old.paidBank;}
 S.nativeRules().context.SchoolNativeApi337.validate(Q.packet({c:f.c,u:f.actor},f.before,f.db));
});
