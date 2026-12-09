'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Issues=require('../../Resources/Raw/sync-issue415-core.js');
const error='دورة السنة لا تغيّر الدرجات أو قرارات اعتمادها أو هوياتها التاريخية.';
const user={table:'users',tablePath:'users',tableLabel:'حسابات المستخدمين',recordId:'abdu',recordName:'abdu',route:'usersV8'};
const inventory={table:'inventoryPolicies292',tablePath:'inventoryPolicies292',tableLabel:'سياسة المخزون',recordId:'INV-POLICY-292',recordName:'المخزون'};
const close={table:'yearClosings',tablePath:'v12.yearClosings',tableLabel:'معاملة السنة',recordId:'CLOSE-546',recordName:'الإقفال'};
const create=(code='YEAR_ACADEMIC_HISTORY_IMMUTABLE')=>({
 entityType:'inventoryPolicies292',recordName:'abdu',yearCloseTransactionId:'TX-546',
 status:'Rejected',lastError:{code,message:error},payload:{step:'Data'}
});
test('546: academic history rejection must never be attributed to arbitrary first user in a compound close',()=>{
 const op=create(),original=structuredClone(op),result=Issues.describe(op,{},[],[user,inventory,close]);
 assert.equal(result.table,'yearClosings');
 assert.equal(result.tableLabel,'معاملة إقفال السنة');
 assert.equal(result.recordName,'يحتاج تحديد الجزء التاريخي المرفوض');
 assert.equal(result.route,'yearsArchiveV1393R');
 assert.match(result.solution,/كل أجزاء المعاملة/);
 assert.deepEqual(op,original,'diagnostics must not change original durable payload');
});
test('546: if historic grade actually appears, attribute rejection to that exact record',()=>{
 const grade={table:'grades',tablePath:'grades',tableLabel:'الدرجات',recordId:'GR-OLD',recordName:'درجة الطالب',route:'grades'};
 const result=Issues.describe(create(),{},[],[user,inventory,grade,close]);
 assert.equal(result.table,'grades');
 assert.equal(result.recordId,'GR-OLD');
});
test('546: an unrelated rejection without lifecycle proof keeps established display behavior',()=>{
 const op={entityType:'users',lastError:{code:'YEAR_ACADEMIC_HISTORY_IMMUTABLE',message:error}};
 const result=Issues.describe(op,{},[],[user,inventory]);
 assert.equal(result.table,'users');
});
test('546: anonymous history guard uses lifecycle attribution without leaking unrelated user label',()=>{
 const result=Issues.describe(create('YEAR_AUDIT_HISTORY_IMMUTABLE'),{},[],[user,inventory,close]);
 assert.equal(result.table,'yearClosings');
 assert.ok(!result.title.includes('abdu'));
});
