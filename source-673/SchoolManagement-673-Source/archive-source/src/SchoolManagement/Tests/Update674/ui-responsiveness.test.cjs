'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('../AutoSync493/harness.cjs');
async function startFlight730(h){let resolve;h.transport(()=>new Promise(done=>resolve=done));const done=h.api.run(true);await h.drain();assert(resolve);const schoolId=h.db.settings.schoolCode;return{done,finish:()=>resolve({ok:true,revision:1,schoolId})};}
test('674 coalesces frequent live progress without persisting transient tenant status',async()=>{
 const h=harness(),flight=await startFlight730(h),settled=h.db.v12.tenant.status;await h.advance(200);let paints=0;const original=h.badge.setAttribute;
 h.badge.setAttribute=function(k,v){if(k==='aria-label')paints++;return original.call(this,k,v);};
 for(let i=0;i<100;i++)h.emit('document','school-sync-progress','progress '+i);
 assert.equal(h.db.v12.tenant.status,settled);
 assert.equal(paints,1);
 await h.advance(199);assert.equal(paints,1);
 await h.advance(1);assert.equal(paints,2);assert.equal(h.doc.getElementById('schoolAutoSyncStatus').textContent,'progress 99');
 flight.finish();assert.equal(await flight.done,true);
});
test('674 drops pending visual progress on a workspace change',async()=>{
 const h=harness(),flight=await startFlight730(h);h.emit('document','school-sync-progress','old first');
 h.emit('document','school-sync-progress','old pending');
 const old=h.db;h.w.db={...old,v12:{tenant:{registered:true,revision:1,status:'new workspace'}}};
 h.w.__workspaceEpoch='new workspace';
 await h.advance(200);
 assert.equal(h.w.db.v12.tenant.status,'new workspace');
 assert.notEqual(h.doc.getElementById('schoolAutoSyncStatus').textContent,'old pending');
 flight.finish();assert.equal(await flight.done,false);
});
test('674 device command event is not treated as prepared indicator state',()=>{
 const h=harness();h.emit('document','school-device-command326',{});
 assert.notEqual(h.badge.dataset.syncState,undefined);
 assert.notEqual(h.badge.title,undefined);
});
