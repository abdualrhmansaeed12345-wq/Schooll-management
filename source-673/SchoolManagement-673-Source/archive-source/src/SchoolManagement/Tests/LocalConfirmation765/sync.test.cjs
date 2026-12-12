'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('../AutoSync493/harness.cjs');
test('explicit refusal from native storage cannot generate a commit proof even with a stale success signal',async()=>{
 const h=harness({native:true});h.api.pause();
 const previous=h.w.SchoolOfflineData.committed;
 h.w.SchoolOfflineData.committed=async()=>{await previous();return false;};
 await assert.rejects(h.api.commitLocal327(async()=>h.w.v139NativeSaveJson(JSON.stringify(h.db))),e=>e.code==='LOCAL_SAVE_FAILED'&&e.localSave327===true);
 h.w.SchoolOfflineData.committed=previous;
 assert.ok(await h.api.commitLocal327(async()=>h.w.v139NativeSaveJson(JSON.stringify(h.db))));
});
