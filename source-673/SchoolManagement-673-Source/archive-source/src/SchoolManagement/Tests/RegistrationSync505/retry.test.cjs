'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{createRequire}=require('node:module');
function host(){const p=path.resolve(__dirname,'../SyncMutations470/recovery.test.cjs'),s=fs.readFileSync(p,'utf8'),ctx=vm.createContext({require:createRequire(p),TextEncoder,TextDecoder,Uint8Array,console,setTimeout,clearTimeout});vm.runInContext(s.slice(0,s.indexOf('for(const message of messages)'))+'\nthis.make505=fixture;',ctx);return ctx.make505;}
for(const message of ['إصدار خطة الأقساط يجب أن يتزايد مع التعديل المحلي.','أثر التسجيل غير مطابق: discount']){
 test('503 client persists exact original retry after repaired status: '+message,async()=>{
  const h=await host()(message);assert.equal(await h.run(),1);assert.equal(h.op.status,'RetryWaiting');assert.equal(h.saves.at(-1)._localSyncAck317.operations[0].status,'RetryWaiting');assert.equal(JSON.stringify(h.A.wireOperation(h.op)),h.wire);assert.equal(h.op.acknowledgedAt,undefined);assert.equal(await h.run(),0);
 });
 test('failed local retry persistence preserves original rejected data: '+message,async()=>{
  const h=await host()(message);h.window.localStorage.setItem=()=>{throw Error('Synthetic write failure505');};await assert.rejects(h.run(),/Synthetic write failure505/);assert.equal(h.op.status,'Rejected');assert.equal(JSON.stringify(h.A.wireOperation(h.op)),h.wire);assert.equal(h.op.acknowledgedAt,undefined);
 });
}
