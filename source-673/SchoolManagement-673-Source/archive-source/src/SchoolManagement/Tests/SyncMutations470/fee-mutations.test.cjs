'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Q=require('./fixtures.cjs');
function accepted(e){const original=Q.clone(e.input);assert.ok(Array.isArray(Q.validate(e).canonicalChanges350));assert.deepEqual(e.input,original,'validation must preserve immutable operations and SQL clocks');return e;}
for(const range of [false,true])for(const action of ['create','update','deactivate','activate','delete','period.delete','coalesced'])test((range?'range':'class')+' fee '+action+' survives real delta and audited registry',()=>accepted(Q.fee(action,{range})));
for(const action of ['policy.create','policy.update','policy.deactivate','policy.activate'])test(action+' survives real delta and audited registry',()=>accepted(Q.fee(action)));
for(const action of ['update','delete'])test('later '+action+' accepts the previous verified audit clock after an ACK retained the SQL clock',()=>{
 const e=accepted(Q.fee('update')),before=Q.clone(e.input.after);e.d=Q.clone(e.canonical);e.clock('2026-10-25T10:00:04.000Z');
 if(action==='update')e.c.SchoolFeeSettings292.saveDefinition(e.d,e.u,{...e.d.feePlans[0],amount:1400});else e.c.SchoolFeeSettings292.removeDefinition(e.d,e.u,'feePlans','F470','Synthetic follow-up delete');
 e.input=Q.packet(e,before,e.d);accepted(e);
});
test('an identical repeat retains the exact operation bytes and result',()=>{const e=Q.fee('delete'),bytes=JSON.stringify(e.input);assert.deepEqual(accepted(e)&&Q.validate(e),Q.validate(e));assert.equal(JSON.stringify(e.input),bytes);});
for(const action of ['update','delete','deactivate'])for(const kind of Q.negativeKinds)test(action+' still rejects '+kind,()=>{
 const e=Q.negative(action,kind),original=Q.clone(e.input);assert.throws(()=>Q.validate(e),undefined,kind);assert.deepEqual(e.input,original);
});
test('old creation time and invoice snapshots are preserved by definition deletion',()=>{const e=accepted(Q.fee('delete'));assert.equal(e.input.after.feePlans[0].createdAt,e.input.before.feePlans[0].createdAt);assert.deepEqual(e.input.after.invoices,e.input.before.invoices);assert.equal(e.input.after.feePlans[0].active,false);assert.ok(e.input.after.feePlans[0].deletedAt);});
for(const recreate of [false,true])test('offline create/edit/delete'+(recreate?'/recreate':'')+' stays one valid audited sequence',()=>{const e=accepted(Q.offlineSequence(recreate));assert.ok(e.input.after.feePlans.find(r=>r.id==='F470').deletedAt);assert.equal(e.input.after.feePlans.length,recreate?2:1);assert.deepEqual(e.input.after.invoices,e.input.before.invoices);});
test('a duplicate definition is refused locally without changing its original or audit',()=>{const e=Q.fee('create'),before=Q.clone(e.d);assert.throws(()=>e.c.SchoolFeeSettings292.saveDefinition(e.d,e.u,{...Q.definition(),id:'DUPLICATE470'}),/يوجد تعريف/);assert.deepEqual(Q.clone(e.d),before);});
