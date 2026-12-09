'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{fixture,deferred,Q,copy}=require('./year-ui-fixture.cjs');
function other(input){const d=input?copy(input):Q.fixture();Q.preview(d);d.settings.schoolCode='SCH-QAOTHER477';d.v12.tenant.schoolId=d.settings.schoolCode;d.settings.keepOther='must remain';return d;}
test('closing after switching workspace before the first paint cannot mutate either school',async()=>{
 const h=fixture();h.preview();const before=copy(h.database),next=other(h.database),saved=copy(next),p=h.api.__commit477();h.switchTo(next);await h.flush();await p;
 assert.deepEqual(next,saved);assert.deepEqual(copy(h.database),before);assert.equal(h.saves.length,0);assert.equal(h.renders.length,0);
});
test('changing administrator during the pre-commit paint cancels the captured year action',async()=>{
 const h=fixture();h.preview();const before=copy(h.database),p=h.api.__commit477();h.w.currentUser={...h.w.currentUser,id:'OTHER-ADMIN'};await h.flush();await p;
 assert.deepEqual(copy(h.database),before);assert.equal(h.saves.length,0);assert.equal(h.renders.length,0);
});
test('an old failed ACK never restores school A into current school B',async()=>{
 const gate=deferred(),h=fixture({committed:()=>gate.promise});h.preview();const p=h.api.__commit477();await h.flush();assert.equal(h.committedCalls(),1);
 const next=other(),saved=copy(next);h.switchTo(next);gate.reject(Error('Synthetic native ACK lost'));await p;
 assert.deepEqual(next,saved);assert.equal(h.renders.length,0);
});
test('uncertain local save retains the closing and concurrent unrelated edits for exact retry',async()=>{
 const gate=deferred(),h=fixture({committed:()=>gate.promise});h.preview();const p=h.api.__commit477();await h.flush();
 const ids=h.database.v12.yearClosings.map(x=>x.id),batch=h.database.v12.yearClosings[0].closingBatchId;h.database.settings.concurrentNote='later independent edit';
 h.database.financialVouchers.push({id:'QA-LATER477',yearId:2,description:'Unrelated synthetic pending draft',status:'draft'});
 h.database._localSyncAck317={operations:[{operationId:'KEEP-OP477',payloadHash:'keep-hash',payloadJson:'original-bytes',status:'Pending'}]};
 const pending=copy(h.database._localSyncAck317);gate.reject(Error('Synthetic native ACK lost'));await p;
 assert.deepEqual(h.database.v12.yearClosings.map(x=>x.id),ids);assert.equal(h.database.v12.yearClosings[0].closingBatchId,batch);
 assert.equal(h.database.settings.concurrentNote,'later independent edit');assert(h.database.financialVouchers.some(x=>x.id==='QA-LATER477'));assert.deepEqual(h.database._localSyncAck317,pending);
 assert.equal(h.renders.length,0);assert(!h.messages.some(x=>x.startsWith('تم الإقفال محليًا')));
});
test('a confirmed false synchronous save rolls back only the original immediate transaction',async()=>{
 const h=fixture({save:()=>false});h.preview();const before=copy(h.database),p=h.api.__commit477();await h.flush();await p;
 assert.deepEqual(copy(h.database),before);assert.equal(h.committedCalls(),0);assert.equal(h.renders.length,0);
});
test('native missing durability bridge is refused before changing the year',async()=>{
 const h=fixture({missingAck:true});h.preview();const before=copy(h.database),p=h.api.__commit477();await h.flush();await p;
 assert.deepEqual(copy(h.database),before);assert.equal(h.saves.length,0);assert.equal(h.renders.length,0);
});
test('successful close uses the actual engine, one local save, confirmed ACK and preserved grades',async()=>{
 const h=fixture();h.preview();const grades=copy(h.database.grades),monthly=copy(h.database.monthlyAssessments),p=h.api.__commit477();await h.flush();await p;
 assert.equal(Q.C.closed(h.database,1),true);assert.equal(h.database.settings.academicYearId,2);assert.equal(h.saves.length,1);assert.equal(h.committedCalls(),1);
 assert.equal(h.database.v12.yearClosings.filter(x=>x.status==='posted').length,1);assert.deepEqual(h.database.grades,grades);assert.deepEqual(h.database.monthlyAssessments,monthly);
 assert(h.messages.some(x=>x.startsWith('تم الإقفال محليًا')));
});
test('successful ACK from an old workspace cannot render a success in the new workspace',async()=>{
 const gate=deferred(),h=fixture({committed:()=>gate.promise});h.preview();const p=h.api.__commit477();await h.flush();const next=other(),saved=copy(next);h.switchTo(next);
 gate.resolve(true);await p;assert.deepEqual(next,saved);assert.equal(h.renders.length,0);assert(!h.messages.some(x=>x.startsWith('تم الإقفال محليًا')));
});
test('failed reopening ACK preserves concurrent edits and never restores into another workspace',async()=>{
 const database=Q.fixture();Q.close(database);const gate=deferred(),h=fixture({database,committed:()=>gate.promise}),p=h.api.reopen(1);await h.flush();
 const next=other(),saved=copy(next);h.switchTo(next);gate.reject(Error('Synthetic reopen ACK lost'));await p;assert.deepEqual(next,saved);assert.equal(h.renders.length,0);
});

test('returning to original school retries only the retained save and keeps closing/outbox originals',async()=>{
 const gate=deferred();let ack=0;const h=fixture({committed:()=>++ack===1?gate.promise:Promise.resolve(true)});h.preview();const p=h.api.__commit477();await h.flush();
 const ids=h.database.v12.yearClosings.map(x=>x.id),batch=h.database.v12.yearClosings[0].closingBatchId,journal=copy(h.database.v12.journalEntries);h.database._localSyncAck317={operations:[{operationId:'ORIGINAL477',payloadHash:'fixed-hash',payloadJson:'fixed-original-bytes',status:'Pending'}]};
 const outbox=copy(h.database._localSyncAck317);h.switchTo(other());gate.reject(Error('Synthetic native ACK disconnected'));await p;assert.equal(h.api.pendingLocal477(),false);h.originalAgain();assert.equal(h.api.pendingLocal477(),true);
 await h.api.retryLocal477();assert.equal(h.saves.length,2);assert.equal(h.saves[0].label,h.saves[1].label);assert.equal(h.api.pendingLocal477(),false);assert.deepEqual(h.database.v12.yearClosings.map(x=>x.id),ids);assert.equal(h.database.v12.yearClosings[0].closingBatchId,batch);assert.deepEqual(h.database.v12.journalEntries,journal);assert.deepEqual(h.database._localSyncAck317,outbox);assert(h.messages.some(x=>x.startsWith('تأكد حفظ عملية العام الأصلية')));
});
test('asynchronous save false keeps concurrent changes and allows the same operation to be saved',async()=>{
 const gate=deferred();let calls=0;const h=fixture({save:()=>++calls===1?gate.promise:true});h.preview();const p=h.api.__commit477();await h.flush();const before=copy(h.database.v12.yearClosings);h.database.settings.concurrentNote='after save began';gate.resolve(false);await p;
 assert.deepEqual(h.database.v12.yearClosings,before);assert.equal(h.database.settings.concurrentNote,'after save began');assert.equal(h.committedCalls(),0);assert.equal(h.api.pendingLocal477(),true);assert(!h.messages.some(x=>x.startsWith('تم الإقفال محليًا')));
 await h.api.retryLocal477();assert.equal(h.committedCalls(),1);assert.deepEqual(h.database.v12.yearClosings,before);assert.equal(h.database.settings.concurrentNote,'after save began');assert.equal(h.api.pendingLocal477(),false);
});
test('asynchronous save cannot request the durability ACK of a different workspace',async()=>{
 const gate=deferred(),h=fixture({save:()=>gate.promise});h.preview();const p=h.api.__commit477();await h.flush();const next=other(),saved=copy(next);h.switchTo(next);gate.resolve(true);await p;
 assert.equal(h.committedCalls(),0);assert.deepEqual(next,saved);assert.equal(h.renders.length,0);h.originalAgain();assert.equal(h.api.pendingLocal477(),true);
});
test('a false native durability result is unconfirmed and never announces saved',async()=>{
 const h=fixture({committed:()=>Promise.resolve(false)});h.preview();const p=h.api.__commit477();await h.flush();await p;assert.equal(Q.C.closed(h.database,1),true);assert.equal(h.api.pendingLocal477(),true);assert.equal(h.renders.length,0);assert(!h.messages.some(x=>x.startsWith('تم الإقفال محليًا')));
});
test('a stale preview from another school is rejected even before its commit paint',async()=>{
 const h=fixture();h.preview();const original=copy(h.database),next=other(h.database),saved=copy(next);h.switchTo(next);const p=h.api.__commit477();await h.flush();await p;assert.deepEqual(copy(h.database),original);assert.deepEqual(next,saved);assert.equal(h.saves.length,0);
});
test('revoked permission during ACK cannot render year success or start sync UI',async()=>{
 const gate=deferred(),h=fixture({committed:()=>gate.promise});h.preview();const p=h.api.__commit477();await h.flush();Object.assign(h.w.currentUser,{role:'student',isFullAdmin:false,permissions:{},v12Permissions:{},permissionsV1393T:{}});assert.equal(Q.C.allowed(h.database,h.w.currentUser,'closeYear'),false);gate.resolve(true);await p;assert.equal(h.renders.length,0);assert(!h.messages.some(x=>x.startsWith('تم الإقفال محليًا')));
});
test('a different active year chosen during ACK cannot be overwritten or redirected',async()=>{
 const gate=deferred(),h=fixture({committed:()=>gate.promise});h.preview();const p=h.api.__commit477();await h.flush();h.database.settings.academicYearId='QA-OTHER-YEAR477';gate.resolve(true);await p;assert.equal(h.database.settings.academicYearId,'QA-OTHER-YEAR477');assert.equal(h.renders.length,0);
});
test('late repair response cannot cancel a closing in another school',async()=>{
 const database=Q.fixture();Q.close(database);const h=fixture({database}),gate=deferred();h.w.__v113SessionPassword='synthetic-only';h.w.v1392SyncRequest=()=>gate.promise;h.w.SchoolSyncProfileCore={config:d=>({schoolId:d.settings.schoolCode}),assertResponse(){throw Error('must not inspect response after context change');}};
 const before=copy(database),p=h.api.__repair477(1);await h.flush();const next=other(),saved=copy(next);h.switchTo(next);gate.resolve({ok:true,schoolId:before.settings.schoolCode,revision:1,database:Q.fixture()});await p;assert.deepEqual(copy(database),before);assert.deepEqual(next,saved);assert.equal(h.saves.length,0);assert.equal(h.renders.length,0);
});
test('explicit save refusal shows a failure in the restored original year',async()=>{
 const h=fixture({save:()=>false});h.preview();const p=h.api.__commit477();await h.flush();await p;assert(h.messages.some(x=>x.includes('تعذر تثبيت العملية')));assert.equal(h.api.pendingLocal477(),false);assert.equal(h.database.settings.academicYearId,1);
});
