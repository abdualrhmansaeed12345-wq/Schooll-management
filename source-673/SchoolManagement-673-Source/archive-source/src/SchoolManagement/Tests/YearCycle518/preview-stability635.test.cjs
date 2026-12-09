'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Q=require('../Sync445/year-fixture.cjs'),{fixture}=require('../YearSync477/year-ui-fixture.cjs');
test('review signature ignores sync-only save clocks and keyed operation order',()=>{
 const d=Q.fixture();d.bookPurchases.push({...structuredClone(d.bookPurchases[0]),id:'P635-SECOND',number:'QA635-SECOND'});
 const first=Q.preview(d);assert.equal(first.issues.length,0);
 d.years[0].updatedAt='2026-11-29T12:00:00.000Z';d.years[1].updatedAt='2026-11-29T12:00:01.000Z';
 d.bookPurchases.reverse();for(const row of d.bookPurchases)row.updatedAt='2026-11-29T12:00:02.000Z';
 const next=Q.preview(d);assert.equal(next.signature,first.signature);assert.notEqual(next.legacySignature635,first.legacySignature635);
});
test('changed stock quantity or year period still invalidates the original approval',()=>{
 for(const mutate of [d=>{d.bookPurchases[0].lines[0].quantity+=1;},d=>{d.years[1].start='2027-09-02';}]){
  const d=Q.fixture(),first=Q.preview(d);mutate(d);
  assert.notEqual(Q.preview(d).signature,first.signature);
  assert.throws(()=>Q.C.commit(d,d.users[0],{fromYearId:1,toYearId:2,policy:first.policy,previewSignature:first.signature}),/تغيرت بيانات السنة/);
  assert.equal(Q.C.closed(d,1),false);
 }
});
test('an exact previously recorded legacy signature remains valid and is retained in report',()=>{
 const d=Q.fixture(),p=Q.preview(d),result=Q.C.commit(d,d.users[0],{fromYearId:1,toYearId:2,policy:p.policy,previewSignature:p.legacySignature635});
 assert.equal(result.closing.previewSignature,p.legacySignature635);assert.equal(result.report.previewSignature,p.legacySignature635);
});
test('a real financial or inventory change after preview requires renewed explicit approval',async()=>{
 const h=fixture();h.preview();h.database.bookPurchases[0].lines[0].quantity+=1;
 let p=h.api.__commit477();await h.flush();await p;
 assert.equal(h.saves.length,0);assert.equal(Q.C.closed(h.database,1),false);
 p=h.api.__commit477();await h.flush();await p;
 assert.equal(h.saves.length,1);assert.equal(Q.C.closed(h.database,1),true);
});
test('a background save-clock change does not require another preview or duplicate close',async()=>{
 const h=fixture();h.preview();h.database.years[0].updatedAt='2026-11-29T12:00:00.000Z';
 let p=h.api.__commit477();await h.flush();await p;
 assert.equal(h.saves.length,1);assert.equal(Q.C.closed(h.database,1),true);
 assert.equal(h.database.v12.yearClosings.filter(x=>x.status==='posted').length,1);
});
