'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Q=require('../SyncMutations470/fixtures.cjs');
for(const mode of ['missing','mutated'])test('immutable fee audit rejection identifies its exact '+mode+' historical row',()=>{
 const e=Q.fee('update'),old=e.input.before.v12.feeSettingsAudit292[0];
 if(mode==='missing')e.input.after.v12.feeSettingsAudit292.shift();
 else e.input.after.v12.feeSettingsAudit292[0].after.amount=999;
 e.input.changes=Q.clone(e.c.SchoolDelta250.diff(e.input.before,e.input.after));
 const saved=JSON.stringify(e.input);
 assert.throws(()=>Q.validate(e),error=>error.table==='v12.feeSettingsAudit292'&&error.recordId===old.id&&error.field===(mode==='missing'?'record':'after')&&error.message.startsWith('سجل تدقيق الرسوم السابق ثابت.'));
 assert.equal(JSON.stringify(e.input),saved);
});
