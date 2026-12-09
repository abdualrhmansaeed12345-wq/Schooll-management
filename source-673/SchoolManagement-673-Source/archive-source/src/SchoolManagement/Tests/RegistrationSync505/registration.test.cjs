'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('./fixtures.cjs');
for(const kind of ['management','electronic']){
 const make=()=>kind==='management'?F.management():F.electronic({autoInstallments:true});
 test(kind+' fresh automatic plan after real prior-year close passes the complete unchanged financial guard',()=>{
  const f=make();assert(f.before.settings.closedYearIds.length>0);assert.equal(f.before.v12.installmentPlans.length,0);
  assert.equal(f.db.v12.installmentPlans.length,1);assert.equal(f.db.v12.installmentPlans[0].version,1);
  assert.doesNotThrow(()=>F.server().SchoolNativeApi337.validate(F.copy(f.input)));
  assert.deepEqual(f.db.openingBalances,f.before.openingBalances);assert.deepEqual(f.db.v12.yearClosings,f.before.v12.yearClosings);
 });
 test(kind+' registration replay does not write any prior school row',()=>{
  const f=make(),input=F.copy(f.input),before=F.copy(input.before);
  F.server().SchoolNativeRegistration392.validate(input);assert.deepEqual(F.copy(input.before),before);
 });
}
test('an offline schedule edit remains valid with its actual incremented version',()=>{const f=F.management(true);assert.equal(f.db.v12.installmentPlans[0].version,2);assert.doesNotThrow(()=>F.server().SchoolNativeApi337.validate(F.copy(f.input)));});
test('electronic registration retains its legitimate sibling discount',()=>{const f=F.electronic({parentIds:true});assert.equal(f.out.invoice.discount,100);assert.equal(f.out.invoice.total,900);assert.doesNotThrow(()=>F.server().SchoolNativeApi337.validate(F.copy(f.input)));});
