'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {centerHarness}=require('./center-harness.cjs');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
test('identical center notices do not rewrite live regions or reopen dismissed results',()=>{
 const h=centerHarness(),status=h.elements.get('ssuStatus-sync');h.center.setStatus('sync','Original refusal730');assert.equal(status.writes,1);h.results.open=false;
 for(let i=0;i<100;i++)h.center.setStatus('sync','Original refusal730');
 assert.equal(status.writes,1);assert.equal(h.elements.get('schoolSetupStatus').writes,1);assert.equal(h.results.open,false);
 h.center.setStatus('sync','Changed refusal730');assert.equal(status.writes,2);assert.equal(h.results.open,true);
});
test('repeated outbox notices keep one diagnosis in flight and refresh the newest context after it settles',async()=>{
 const h=centerHarness(),first=deferred(),real=h.w.SchoolSyncIssue415.diagnoseAsync484;let calls=0,active=0,maximum=0;
 h.w.SchoolSyncIssue415.diagnoseAsync484=async(...args)=>{calls++;active++;maximum=Math.max(maximum,active);try{if(calls===1)await first.promise;return await real(...args);}finally{active--;}};
 const original=JSON.stringify(h.db._localSyncAck317);h.selectRepair();await h.drain();assert.equal(calls,1);
 for(let round=0;round<3;round++){for(let i=0;i<100;i++)h.emit('document','school-sync-outbox317');await h.advanceCenter(180);}
 assert.equal(calls,1);assert.equal(maximum,1);first.resolve();await h.drain();await h.advanceCenter(180);
 assert.equal(calls,2);assert.equal(maximum,1);assert.match(h.elements.get('syncSelfList472').innerHTML,/ORIGINAL730/);assert.equal(JSON.stringify(h.db._localSyncAck317),original);
 const paints=h.elements.get('syncSelfList472').htmlWrites;h.emit('document','school-sync-outbox317');await h.advanceCenter(180);assert.equal(calls,3);assert.equal(h.elements.get('syncSelfList472').htmlWrites,paints);
});
test('diagnostic rejection stays visible and releases the single flight for retry',async()=>{
 const h=centerHarness(),first=deferred(),real=h.w.SchoolSyncIssue415.diagnoseAsync484;let calls=0;
 h.w.SchoolSyncIssue415.diagnoseAsync484=(...args)=>++calls===1?first.promise:real(...args);
 h.selectRepair();first.reject(Error('Synthetic diagnosis730'));await h.drain();assert.match(h.elements.get('syncSelfSummary472').textContent,/Synthetic diagnosis730/);
 h.emit('document','school-sync-outbox317');await h.advanceCenter(180);assert.equal(calls,2);assert.match(h.elements.get('syncSelfList472').innerHTML,/ORIGINAL730/);
});
test('manual download has a real owner and always ends it after failure',async()=>{
 const h=centerHarness(),gate=deferred();let started=false;h.w.SchoolSyncActions.download=()=>{started=true;return gate.promise;};
 const pending=h.center.run('download');await h.drain();assert(started);assert.equal(h.badge.dataset.syncState,'busy');assert.match(h.badge.title,/استقبال/);
 h.emit('document','school-sync-progress','جارٍ استقبال النسخة اليدوية');await h.advance(200);assert.equal(h.doc.getElementById('schoolAutoSyncStatus').textContent,'جارٍ استقبال النسخة اليدوية');
 gate.reject(Error('Manual download failed730'));assert.equal(await pending,false);assert.equal(h.center.isBusy(),false);assert.notEqual(h.badge.dataset.syncState,'busy');assert.notEqual(h.badge.dataset.syncState,'synced');assert.equal(h.elements.get('schoolSetupStatus').textContent,'Manual download failed730');
});
test('manual authentication rejection cannot leave a presentation owner busy',async()=>{
 const h=centerHarness();h.w.__v113SessionPassword='';assert.equal(await h.center.run('download'),false);assert.equal(h.center.isBusy(),false);assert.notEqual(h.badge.dataset.syncState,'busy');assert.match(h.elements.get('schoolSetupStatus').textContent,/جلسة الدخول/);
});
