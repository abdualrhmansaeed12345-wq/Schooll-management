'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{fixture,deferred,Q,copy}=require('../YearSync477/year-ui-fixture.cjs');
test('a save timestamp alone keeps the closing preview valid and asks for one confirmation',async()=>{
 const h=fixture();h.preview();let confirmations=0;h.w.confirm=()=>{confirmations++;return true;};
 const p=h.api.__commit477();h.database.years[0].updatedAt='2026-11-27T00:00:00.000Z';await h.flush();await p;
 assert.equal(confirmations,1);assert.equal(Q.C.closed(h.database,1),true);assert.equal(h.saves.length,1);assert.equal(h.committedCalls(),1);
});
test('declining changed preview does not close or enqueue',async()=>{
 const h=fixture();h.preview();h.w.confirm=()=>false;
 const p=h.api.__commit477();h.database.years[0].updatedAt='2026-11-27T00:00:00.000Z';await h.flush();await p;
 assert.equal(Q.C.closed(h.database,1),false);assert.equal(h.saves.length,0);
});
test('wait for pending save then preview again, no close before ACK',async()=>{
 const gate=deferred();let calls=0;const h=fixture({committed:()=>++calls===1?gate.promise:Promise.resolve(true)});h.w.__schoolNativeSavePending=true;h.preview();
 const p=h.api.__commit477();await h.flush();assert.equal(h.saves.length,0);
 h.database.years[0].updatedAt='2026-11-27T00:00:00.000Z';h.w.__schoolNativeSavePending=false;gate.resolve(true);await h.flush(20);await p;
 assert.equal(Q.C.closed(h.database,1),true);assert.equal(h.saves.length,1);assert.equal(h.committedCalls(),2);
});