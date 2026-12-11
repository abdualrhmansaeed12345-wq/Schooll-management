'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto');
const {fixture,Q}=require('../YearSync477/year-ui-fixture.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
test('bounded encoder preserves bytes at surrogate and base64 boundaries with either transport',async()=>{
 const source=fs.readFileSync(path.join(raw,'background-sync349.js'),'utf8');
 for(const gzip of [true,false]){
  const worker={TextEncoder,ReadableStream,CompressionStream:gzip?CompressionStream:undefined,btoa,postMessage(){},SchoolDelta250:{}};
  vm.runInNewContext(source,worker);
  const text='x'.repeat(65535)+'📚'+crypto.randomBytes(180123).toString('base64')+'شهادة';
  for(const json of [text,'ن','نa','نab']){
   let packet;worker.postMessage=event=>packet=event;
   await worker.onmessage({data:{id:1,task:'prepare-save349',input:{json}}});
   assert.equal(packet.ok,true);const payload=packet.result.payload;
   const body=Buffer.from(gzip?payload.slice(6):payload,'base64');
   assert.deepEqual(gzip?zlib.gunzipSync(body):body,Buffer.from(json));
  }
 }
});
test('common existing-year edit rolls back without visiting invoice bodies; legacy catalog uses complete rollback',async()=>{
 for(const mixed of [false,true]){
  const h=fixture({save:()=>false});Q.C.migrate(h.database);
  if(mixed)h.database.financialYears[0].migratedFromAcademicYear=true;
  let reads=0;Object.defineProperty(h.database.invoices[0],'sentinel757',{get(){reads++;return 'historical';},enumerable:true});
  const original=h.database.years[0].name;
  const saved=await h.api.runLocalMutation477({label:'edit',existingYearId757:1,mutate:d=>{d.years[0].name='edited';}});
  assert.equal(saved,false);assert.equal(h.database.years[0].name,original);assert.equal(reads>0,mixed);
 }
});
test('archive counts use enrollment fallback per year and do not update a departed view',async()=>{
 const source=fs.readFileSync(path.join(raw,'index.html'),'utf8').split('async function fillYearCounts757')[1].split('function activeYearId()')[0];
 const lists={enrollments:[{yearId:1}],students:[{yearId:1},{yearId:2},{yearId:2}],grades:[{yearId:2}],attendance:[],staffAttendance:[{yearId:1}]};
 const db={},actor={},cards=[1,2].map(id=>{const nodes=[{},{},{},{}];return {dataset:{yearId:String(id)},nodes,querySelectorAll:()=>nodes};});
 const host={isConnected:true,querySelectorAll:()=>cards},ctx={performance,setTimeout,window:{__workspaceEpoch:3},D:()=>db,U:()=>actor,rows:k=>lists[k]};
 const run=vm.runInNewContext('(async function fillYearCounts757'+source+')',ctx);
 await run(host,db,actor,3);assert.deepEqual(cards.map(c=>c.nodes.map(x=>x.textContent)),[['1','0','0','1'],['2','1','0','0']]);
 cards[0].nodes[0].textContent='pending';const pending=run(host,db,actor,3);host.isConnected=false;await pending;assert.equal(cards[0].nodes[0].textContent,'pending');
});
