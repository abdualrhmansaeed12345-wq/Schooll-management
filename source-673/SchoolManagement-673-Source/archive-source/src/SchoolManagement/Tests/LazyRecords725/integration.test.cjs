'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {host,background}=require('./records-host.cjs');
test('clone, projected transfer and baseline sealing preserve opaque historical pages',()=>{
 const h=host(),L=h.root.SchoolLazyMedia723,R=h.root.SchoolLazyRecords725;
 const snapshot=L.cloneJson(h.database);assert.equal(h.counts.pages,0);assert.equal(R.isArray(snapshot.monthlyAssessments),true);assert.equal(JSON.stringify(L.project(snapshot)).length<2000,true);
 h.database.students[0].name='Edited';h.database.monthlyAssessments[130].score=200;assert.equal(snapshot.students[0].name,'Original pupil');assert.equal(snapshot.monthlyAssessments[130].score,30);
 const frozen=h.root.SchoolLocalBaseline428.sealBase431(snapshot);assert.throws(()=>{frozen.monthlyAssessments[130].nested.status='bad';},/sealed/);
 assert.equal(h.root.SchoolLocalBaseline428.fingerprint(h.database),h.root.SchoolLocalBaseline428.fingerprint(h.plain()));
});
test('canonical business signatures match full JSON before edits, after edits and for detached worker proofs',()=>{
 const h=host(),L=h.root.SchoolLazyMedia723;const before=h.signature(h.plain());assert.equal(h.signature(h.database),before);
 h.database.monthlyAssessments[129].score=201;const after=h.signature(h.plain());assert.notEqual(after,before);assert.equal(h.signature(h.database),after);
 vm.runInContext(h.root.__schoolBackgroundSignatureSource367,h.context);const proof=h.root.SchoolSignatureWorker367(L.cloneJson(h.database));assert.equal(proof.hash,after);assert.equal(proof.raw725,true);assert.equal(h.root.adoptSignatureCandidate368(h.database,proof),true);
 h.database.monthlyAssessments[129].score=202;assert.equal(h.root.adoptSignatureCandidate368(h.database,proof),false);assert.equal(h.signature(h.database),h.signature(h.plain()));
});
test('metadata changes reuse all proven pages and a record change sends exactly one128row page',async()=>{
 const h=host(),L=h.root.SchoolLazyMedia723,planner=h.root.SchoolLocalSaveParts403.create({hash:async text=>h.sha(JSON.stringify(h.expand(JSON.parse(text))))});
 const seed=await planner.prepare(h.database);const entry=seed.manifest.entries.find(row=>row.path.join('.')==='monthlyAssessments');entry.storedParts725=h.stored.marker.parts.slice();
 const reads=h.counts.pages;h.database.settings.schoolName='Renamed';const metadata=await planner.prepare(h.database,seed.manifest);assert.equal(h.counts.pages,reads);assert.equal(metadata.changes.length,1);assert.deepEqual(Array.from(metadata.changes[0].path),['settings','schoolName']);
 h.database.monthlyAssessments[130].score=200;const changed=await planner.prepare(h.database,metadata.manifest);assert.equal(changed.changes.length,1);assert.equal(changed.changes[0].kind,'array');assert.deepEqual(Array.from(changed.changes[0].pages,page=>page.index),[1]);assert.equal(JSON.parse(changed.changes[0].pages[0].json).length,128);
 const again=await planner.prepare(h.database,changed.manifest);assert.equal(again.changes.length,0);assert.equal(h.root.SchoolDelta250.diff(L.cloneJson(h.database),h.database).length,0);
});
test('restoring packed local baseline retains all historical rows and an independent mutable workspace',()=>{
 const h=host(),L=h.root.SchoolLazyMedia723,B=h.root.SchoolLocalBaseline428;const base=L.cloneJson(h.database);h.database.monthlyAssessments[8].score=333;h.database._localSync302={schoolId:'SCH-ABCDEFGH',baseDatabase:base,revision:1,changes:[]};
 const packed=B.pack(h.database);assert.equal(packed._localSync302.baseDatabase,undefined);const restored=B.restore(L.cloneJson(packed));assert.equal(restored.monthlyAssessments[8].score,333);assert.equal(restored._localSync302.baseDatabase.monthlyAssessments[8].score,8);assert.equal(restored.monthlyAssessments.length,h.rows.length);assert.equal(restored._localSync302.baseDatabase.monthlyAssessments.length,h.rows.length);
 restored.monthlyAssessments[9].score=444;assert.equal(restored._localSync302.baseDatabase.monthlyAssessments[9].score,9);
});
test('existing row normalization keeps lazy arrays when exact deduplication proves uniqueness',()=>{
 const h=host();h.load('v60-core.js');const normalized=h.root.SchoolV60Core.dedupeRows(h.database.monthlyAssessments,'monthlyAssessments');assert.equal(h.root.SchoolLazyRecords725.isArray(normalized),true);assert.equal(normalized.length,h.rows.length);assert.equal(normalized[4].data,h.bodies.values().next().value);assert.equal(h.root.SchoolLazyMedia723.reference(normalized[4],'data')!==null,true);
 normalized[0].score=999;assert.notEqual(h.database.monthlyAssessments[0].score,999);
});
test('production worker transfers compact pages and accepts an exact signature candidate',async()=>{
 const h=host(16385),L=h.root.SchoolLazyMedia723,{api,statistics}=background(h);
 try{
  const expected=h.signature(h.plain()),proof=await api.signature367(h.database);assert.equal(proof.hash,expected);assert.equal(proof.raw725,true);assert(h.root.SchoolLazyRecords725.isArray(proof.view.monthlyAssessments));assert.equal(h.root.adoptSignatureCandidate368(h.database,proof),true);
  h.database.monthlyAssessments[130].score=202;const changed=await api.signature367(h.database);assert.notEqual(changed.hash,expected);assert.equal(changed.hash,h.signature(h.plain()));assert(statistics.maxPacketBytes<256*1024);
  const receipt={sha:'a'.repeat(64),sequence:'native725-1',schoolId:'SCH-ABCDEFGH',isDemo:false};h.root.__schoolLocalPartsReceipt403=receipt;
  const packet=await api.packet370({database:h.database,schoolId:receipt.schoolId,endpoint:'https://synthetic.invalid/api/sync',known:{database:L.cloneJson(h.database),revision:1,signature:changed.hash}},()=>true);assert.match(packet.payload,/^LAZY723:/);assert(packet.characters<256*1024);
 }finally{api.stop();}
});
test('paged history operations preserve canonical append, truncate, reorder and replay semantics',()=>{
 const finish=iterator=>{let step;do{step=iterator.next();}while(!step.done);return step.value;};
 const plain=value=>JSON.parse(JSON.stringify(value));
 const edits=[
  rows=>rows.push({id:'NEW725',yearId:'Y5',score:33}),
  rows=>{rows.length=1000;},
  rows=>rows.splice(127,2,{id:'INSERT725',yearId:'Y5',score:44}),
  rows=>{const row=rows[12];rows[12]=rows[140];rows[140]=row;rows[140].score=45;},
  rows=>{rows[12].id='REPLACED725';},
 ];
 for(const edit of edits){
  const h=host(),D=h.root.SchoolDelta250,L=h.root.SchoolLazyMedia723,before=L.cloneJson(h.database),ordinaryBefore=h.plain();
  edit(h.database.monthlyAssessments);const expected=D.diff(ordinaryBefore,h.plain()),actual=D.diff(before,h.database);
  assert.deepEqual(plain(actual),plain(expected));assert.deepEqual(plain(finish(D.diffSteps635(before,h.database))),plain(expected));
  const replay=D.apply(before,actual),staged=finish(D.applySteps635(before,actual)),ordinaryReplay=D.apply(ordinaryBefore,expected);
  assert.equal(D.operationEqual(replay,ordinaryReplay),true);assert.equal(D.operationEqual(staged,ordinaryReplay),true);
  assert.equal(h.signature(replay),h.signature(h.database));assert.equal(before.monthlyAssessments.length,1025);assert.equal(before.monthlyAssessments[12].score,12);
 }
});
test('scrambled native IDs retain the exact legacy signature with bounded canonical page windows',()=>{
 const h=host(32769,{scrambledIds:true}),ordinary=h.plain(),beforeReads=h.counts.pages;
 assert.equal(h.signature(h.database),h.signature(ordinary));const reads=h.counts.pages-beforeReads,metrics=h.root.SchoolLazyRecords725.metrics();
 assert(metrics.canonical.windows>1);assert(metrics.canonical.maximumBytes<=16*1024*1024);assert(metrics.canonical.maximumRows<=16384);assert(reads<4096,'Canonical order reread a whole page per record: '+reads);
 h.database.monthlyAssessments[129].score=800;assert.equal(h.signature(h.database),h.signature(h.plain()));
});
