'use strict';
// Full actual coordinator through the existing synthetic VM/scheduler harness.
// Transport and local storage are in-memory fixtures; no process or network.
const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('../AutoSync493/harness.cjs');
function acquire(h){const cancel=h.api.pause();assert.equal(h.api.state().paused,true);assert.equal(typeof cancel,'function','pause returns an owned cancellation closure');return cancel;}
test('a failed leave may cancel only its own newly acquired pause, once',()=>{
 const h=harness(),outbox={operations:[{operationId:'OP-PENDING495',status:'Pending',payloadHash:'a'.repeat(64)}]};h.db._localSyncAck317=outbox;const exact=JSON.stringify(outbox),cancel=acquire(h);
 assert.equal(cancel(),true);assert.equal(h.api.state().paused,false);assert.equal(cancel(),false);assert.equal(JSON.stringify(h.db._localSyncAck317),exact);assert.equal(h.requests.length,0);assert.equal(h.writes.length,0);
});
test('an existing manual pause cannot be undone by a later failed logout',()=>{const h=harness();h.api.pause();const cancel=acquire(h);assert.equal(cancel(),false);assert.equal(h.api.state().paused,true);assert.equal(h.requests.length,0);});
test('a later pause supersedes the earlier cancellation token',()=>{const h=harness(),first=acquire(h),second=acquire(h);assert.equal(first(),false);assert.equal(h.api.state().paused,true);assert.equal(second(),false);assert.equal(h.api.state().paused,true);});
for(const [label,change] of [
 ['database',h=>{h.w.db=structuredClone(h.db);}],
 ['user',h=>{h.w.currentUser={...h.user};}],
 ['school key',h=>{h.db.settings.schoolCode='SCH-OTHER495';}],
 ['endpoint key',h=>{h.db.settings.syncUrl='https://other495.fixture.invalid/api/sync';}],
 ['workspace epoch',h=>{h.w.__workspaceEpoch='REPLACEMENT495';}]
])test('pause cancellation cannot resume a replacement '+label,()=>{const h=harness(),cancel=acquire(h);change(h);assert.equal(cancel(),false);assert.equal(h.api.state().paused,true);assert.equal(h.requests.length,0);});
test('an authentication stop from an in-flight request outranks logout pause ownership',async()=>{
 const h=harness();let reject;h.transport(()=>new Promise((resolve,failure)=>{reject=failure;}));const run=h.api.run(true);await h.drain();assert.equal(typeof reject,'function');
 const cancel=acquire(h);reject(Object.assign(Error('Synthetic revoked credential495'),{code:'SCHOOL_TOKEN_INVALID'}));assert.equal(await run,false);assert.equal(h.api.state().paused,true);
 assert.equal(cancel(),false);await h.advance(1000);assert.equal(h.api.state().paused,true);assert.equal(h.requests.length,1);
});
test('explicit resume makes an old cancellation inert, and a new manual pause remains owned separately',()=>{
 const h=harness(),old=acquire(h);h.api.resume();assert.equal(h.api.state().paused,false);assert.equal(old(),false);h.api.pause();assert.equal(old(),false);assert.equal(h.api.state().paused,true);
});
test('legacy callers may ignore the returned closure and retain their manual pause',async()=>{
 const h=harness({boot:true});h.api.pause();h.schoolClassChanged();h.emit('document','school:session');h.rememberLogin();await h.advance(5000);assert.equal(h.api.state().paused,true);assert.equal(h.requests.length,0);
});
