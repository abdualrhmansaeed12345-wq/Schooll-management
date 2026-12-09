'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../../Resources/Raw/sync-issue415-core.js');
const change = (path, after) => ({path, beforeExists:false, afterExists:true, after});
function fixture(path) {
  const db = {users:[{id:'U734',username:'Synthetic manager'}], feePlans:[{id:'FEE734',name:'رسوم الزي'}]};
  const changes = [change(['users',{id:'U734'}],db.users[0]),change(['feePlans',{id:'FEE734'}],db.feePlans[0])];
  const op = {operationId:'ORIGINAL734',status:'Conflict',payloadHash:'immutable-original',payload:{changes},lastError:{code:'OPERATION_CONFLICT',message:'تعارض فعلي في السجل نفسه؛ لم تُحذف أي نسخة. المسار: '+JSON.stringify(path)}};
  return {db,op};
}
test('fee plan conflict identifies the actual fee record instead of the first user in its transaction',()=>{
  const {db,op}=fixture(['feePlans',{id:'FEE734'}]),before=structuredClone({db,op});
  const result=I.describe(op,db);
  assert.equal(result.table,'feePlans'); assert.equal(result.recordId,'FEE734');
  assert.equal(result.route,'classFees'); assert.equal(result.title,'تعريفات الرسوم — رسوم الزي');
  assert.equal(result.focused535,true); assert.deepEqual({db,op},before);
});
test('conflict with a quoted bracket inside a historical journal ID keeps the exact ID and field',()=>{
  const id='JF-uniformStock708-ready-["readyUniformPurchase708","PUR-synthetic",0]-0';
  const {db,op}=fixture(['v12','journalLines',{id},'credit']);
  db.v12={journalLines:[{id,credit:20000}]}; op.payload.changes.push(change(['v12','journalLines',{id}],db.v12.journalLines[0]));
  const result=I.describe(op,db);
  assert.equal(result.table,'journalLines'); assert.equal(result.recordId,id);
  assert.equal(result.field,'credit'); assert.deepEqual(result.path,['v12','journalLines',{id},'credit']);
  assert.equal(result.route,'financeV8');
});
test('structured server conflict paths identify only records actually in this operation',()=>{
  const {db,op}=fixture(['other',{id:'unknown'}]);
  op.lastError.message='تعارض فعلي في السجل نفسه';
  op.lastError.details={conflictFields:[['feePlans',{id:'FEE734'},'amount']]};
  const result=I.describe(op,db);
  assert.equal(result.table,'feePlans'); assert.equal(result.field,'amount');
});
test('unknown and prototype-like diagnostic paths cannot invent a record or mutate any data',()=>{
  for(const path of [['feePlans',{id:'not-in-operation'}],['__proto__','polluted']]) {
    const {db,op}=fixture(path),before=structuredClone({db,op});
    assert.equal(I.describe(op,db).focused535,false); assert.deepEqual({db,op},before);
    assert.equal({}.polluted,undefined);
  }
});
test('inventory rejection links the actual school supply to inventory management',()=>{
  const db={schoolSupplies:[{id:'UNIFORM734',name:'الزي المدرسي — الأول الابتدائي'}]};
  const op={entityType:'schoolSupplies',payload:{changes:[change(['schoolSupplies',{id:'UNIFORM734'}],db.schoolSupplies[0])]},lastError:{code:'BUSINESS_RULE_REJECTED',message:'تعريف المخزون يحتاج سجل تدقيق جديدًا مطابقًا.'}};
  const result=I.describe(op,db);
  assert.equal(result.route,'booksInventoryHubV16'); assert.equal(result.recordId,'UNIFORM734');
  assert.equal(result.tableLabel,'الأصناف والزي المدرسي');
});
