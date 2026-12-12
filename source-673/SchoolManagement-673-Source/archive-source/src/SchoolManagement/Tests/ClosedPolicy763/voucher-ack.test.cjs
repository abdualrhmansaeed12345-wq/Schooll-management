'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{createRequire}=require('node:module');
// Exercise the same real submit handler and ledger as the 762 regression suite.
const fixture=path.resolve(__dirname,'../SchoolReview762/voucher.test.cjs');
const prefix=fs.readFileSync(fixture,'utf8').split('for(const [type,correction]')[0];
const form=new Function('require','__dirname',prefix+'\nreturn form;')(createRequire(fixture),path.dirname(fixture));
for(const change of [{currency:'USD'},{studentId:'ANOTHER'},{date:'2026-12-01'},{allocations:[{targetId:'I',amount:45}]},{reference:'revised'}]){
 test('no stale ACK for replaced voucher field '+Object.keys(change)[0],async()=>{
  const h=form();h.w.SchoolOfflineData.committed=async()=>{
   const row=h.db.financialVouchers.find(x=>x.id==='v762');
   Object.assign(row,change);return true;
  };
  await h.submit();assert(h.d.sfForm);assert(h.d.sfError.textContent);assert.deepEqual(h.offers,[]);assert.deepEqual(h.messages,[]);
  h.w.saveDb=()=>assert.fail('must not save another image');await h.submit();
  assert.equal(h.calls(),1);assert.equal(h.db.financialVouchers.filter(x=>x.id==='v762').length,1);
 });
}
test('revocation during native save cannot open financial results or print',async()=>{
 const h=form();h.w.SchoolOfflineData.committed=async()=>{h.deny();return true;};
 await h.submit();assert.deepEqual(h.offers,[]);assert.deepEqual(h.messages,[]);assert.equal(h.calls(),1);
});
test('sync metadata alone does not alter voucher identity',async()=>{
 const h=form('payment');h.w.SchoolOfflineData.committed=async()=>{h.db.financialVouchers.find(x=>x.id==='v762').serverRevision=19;return true;};
 await h.submit();assert.deepEqual(h.offers,['v762']);assert.equal(h.calls(),1);
});
