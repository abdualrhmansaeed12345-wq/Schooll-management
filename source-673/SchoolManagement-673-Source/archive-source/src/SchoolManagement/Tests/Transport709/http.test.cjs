'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {cases}=require('./http.cjs'),{D,validate}=require('./fixture.cjs');
const {decode}=require('../AcademicSync510/harness510.cjs');

test('HTTP hire accounting uses the real client multipart transaction within the server limit and preserves its complete financial effect',async()=>{
 const fixtures=await cases();
 for(const c of fixtures){
  if(!c.operations){assert.ok(c.input.changes.length<=50,c.name+' cannot use the single-operation fallback');continue;}
  for(const op of c.operations){
   assert.ok(Array.isArray(op.payload.changes)&&op.payload.changes.length<=50,c.name+' respects the count limit');
   assert.deepEqual(JSON.parse(op.payloadJson),op.payload,c.name+' canonical wire matches the payload');
   assert.equal(createHash('sha256').update(op.payloadJson).digest('hex'),op.payloadHash,c.name+' immutable payload hash');
  }
 }
 for(const name of ['hire monthly','hire perRider']){
  const c=fixtures.find(c=>c.name===name),ops=Array.from(c.operations),tx=ops[0].payload.transactionId;
  assert.equal(c.input.changes.length,127);assert.equal(ops.length,3);assert.match(tx,/^TX-/);
  assert.deepEqual(ops.map(o=>o.payload.changes.length),[50,50,27]);
  assert.equal(new Set(ops.map(o=>o.operationId)).size,3);
  for(const [index,op]of ops.entries())assert.deepEqual([op.payload.transactionId,op.payload.partIndex,op.payload.partCount,op.payload.commit],[tx,index,3,index===2]);
  const changes=decode(ops),after=D.apply(c.input.before,changes);
  assert.ok(D.equal(after,c.input.after),name+' reassembles every original financial change');
  validate(c.input.before,changes,c.input.actor);
 }
});
