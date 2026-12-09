'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {host,background}=require('./records-host.cjs');
const endpoint='https://synthetic.invalid/api/sync',schoolId='SCH-ABCDEFGH';
const receipt=(sequence,sha='a')=>({sha:sha.repeat(64),sequence,schoolId,isDemo:false});
const decode=packet=>JSON.parse(Buffer.from(packet.payload.replace(/^(?:PARTS403|LAZY723):/,''),'base64').toString('utf8'));
const plain=value=>JSON.parse(JSON.stringify(value));

async function fixture(count=2049,packed=false){
 const h=host(count),w=h.root,L=w.SchoolLazyMedia723,B=w.SchoolLocalBaseline428;
 const baseline=L.cloneJson(h.database),signature=h.signature(baseline);
 h.database._localSync302=Object.assign(vm.runInContext('({})',h.context),{endpoint,schoolId,revision:17,signature,baseDatabase:baseline,changes:[]});
 h.database._localSyncAck317=Object.assign(vm.runInContext('({})',h.context),{version:1,schoolId,endpoint,operations:[],groups:[],history:[]});
 const stored=packed?B.pack(h.database):h.database;
 const planner=w.SchoolLocalSaveParts403.create({streamJournal408:true,journalMedia648:true,journalPayload650:true,
  hash:async text=>h.sha(JSON.stringify(h.expand(JSON.parse(text))))});
 const prepared=await planner.prepare(stored);
 for(const entry of prepared.manifest.entries){let value=stored;for(const key of entry.path)value=value?.[key];const state=w.SchoolLazyRecords725.state(value);if(state)entry.storedParts725=state.parts.slice();}
 if(packed)h.database=B.restore(L.cloneJson(stored));
 const initial=receipt('native725-1'),seed={version:1,receipt:initial,manifest:prepared.manifest,documentGeneration447:w.__schoolUiGeneration313};
 const bg=background(h),BaseWorker=w.Worker,packReads=[];
 w.Worker=class extends BaseWorker{constructor(url){super(url);const B=this.context.SchoolLocalBaseline428,pack=B.pack;
  B.pack=function(...args){const before=h.counts.pages,result=pack.apply(this,args);packReads.push({reads:h.counts.pages-before,full:!!result._localSync302?.baseDatabase});return result;};}};
 w.__schoolLocalPartsReceipt403=initial;
 assert.equal(await bg.api.seedStartup447(seed,{enabled:true,streamJournal408:true,schoolId,isDemo:false,receipt:initial,documentGeneration447:w.__schoolUiGeneration313,journalMedia648:true,journalPayload650:true}),true);
 return {...h,...bg,L,B,baseline:h.database._localSync302.baseDatabase,signature,seed,packReads};
}
async function packet(h,baseline=h.baseline,revision=17,signature=h.signature){
 return h.api.packet370({database:h.database,schoolId,endpoint,known:{database:baseline,revision,signature}},()=>true);
}

test('accepted native full baseline avoids record rereads in partial save and after stop plus full COW rebase',async()=>{
 const h=await fixture();try{
  assert(h.api.nativeBaseline725());const before=h.counts.pages;assert.equal(h.B.pack(h.database),h.database);assert.equal(h.counts.pages,before);
  h.database.students[0].name='Saved partial725';h.database.monthlyAssessments[0].score=99;
  const partial=await packet(h),body=decode(partial);assert.match(partial.payload,/^PARTS403:/);
  assert.deepEqual(h.packReads.at(-1),{reads:0,full:true});
  assert(!body.changes.some(change=>change.path[0]==='_localSync302'&&['basePatch428','baseDatabase'].includes(change.path[1])));
  assert.equal(h.baseline.monthlyAssessments[0].score,0);assert.equal(h.database._localSync302.revision,17);
  const accepted=receipt('native725-2','b');h.root.__schoolLocalPartsReceipt403=accepted;
  assert.equal(await h.api.confirmLocalParts403(partial.localParts403.candidateId,accepted),true);
  const oldWorker=h.root.Worker;h.api.stop();assert(h.api.nativeBaseline725());
  h.database.students[0].name='Saved full725';const rebased=h.L.cloneJson(h.B.view(h.database));
  const signature=h.root.signatureCore(rebased,true,true,true,false,true,false,true);
  h.database._localSync302={...h.database._localSync302,baseDatabase:rebased,revision:18,signature};
  const full=await packet(h,rebased,18,signature),saved=decode(full).database;
  assert.match(full.payload,/^LAZY723:/);assert.deepEqual(h.packReads.at(-1),{reads:0,full:true});
  assert.equal(h.root.Worker,oldWorker);assert.equal(saved._localSync302.basePatch428,undefined);
  assert.equal(saved._localSync302.revision,18);assert.equal(saved._localSync302.signature,signature);
  assert.equal(saved._localSync302.schoolId,schoolId);assert.equal(saved._localSync302.endpoint,endpoint);
  assert(saved._localSync302.baseDatabase.monthlyAssessments.pages.some(page=>page.index===0));
  const expanded=h.expand(saved);assert.equal(expanded.monthlyAssessments[0].score,99);
  assert.equal(expanded._localSync302.baseDatabase.monthlyAssessments[0].score,99);
  assert.deepEqual(expanded._localSyncAck317,plain(h.database._localSyncAck317));
  assert.equal(h.baseline.monthlyAssessments[0].score,0);assert(full.characters<256*1024);
 }finally{h.api.stop();}
});

test('old packed baseline keeps exact restoration and packed saves across a Worker restart',async()=>{
 const h=await fixture(1025,true);try{
  assert.equal(h.api.nativeBaseline725(),null);h.database.students[0].name='Legacy edit';h.database.monthlyAssessments[130].score=999;
  const first=await packet(h);assert.match(first.payload,/^PARTS403:/);assert.equal(h.packReads.at(-1).full,false);// A bounded warm page cache can supply these reads without a native round trip.
  assert(h.packReads.at(-1).reads<=h.baseline.monthlyAssessments.length);
  const packed=h.B.pack(h.database);assert(packed._localSync302.basePatch428);const restored=h.B.restore(h.L.cloneJson(packed));
  assert.equal(restored.monthlyAssessments[130].score,999);assert.equal(restored._localSync302.baseDatabase.monthlyAssessments[130].score,30);
  const bad=h.L.cloneJson(packed);bad._localSync302.basePatch428.base='bad';assert.throws(()=>h.B.restore(bad),{code:'LOCAL_BASELINE_INVALID428'});
  const accepted=receipt('legacy725-2','c');h.root.__schoolLocalPartsReceipt403=accepted;
  assert.equal(await h.api.confirmLocalParts403(first.localParts403.candidateId,accepted),true);assert.equal(h.api.nativeBaseline725(),null);
  h.api.stop();const full=await packet(h);assert.match(full.payload,/^LAZY723:/);assert.equal(h.packReads.at(-1).full,false);
  assert(decode(full).database._localSync302.basePatch428);assert.equal(decode(full).database._localSync302.baseDatabase,undefined);
 }finally{h.api.stop();}
});

test('cold live/base origin mismatch falls back to a checked patch before native save',async()=>{
 const h=await fixture(1025);try{
  const original=h.baseline,projected=h.L.project(h.database.monthlyAssessments),first=JSON.parse(h.pages.get(projected.parts[0]));first[0].score=99;
  const text=JSON.stringify(first),sha=h.sha(text);h.pages.set(sha,text);projected.parts[0]=sha;
  // Model a cold native startup: the live page is already committed and clean,
  // while the independently acknowledged base still has its old page SHA.
  h.database.monthlyAssessments=h.root.SchoolLazyRecords725.fromMarker(projected);
  const rebased=h.L.cloneJson(h.B.view(h.database));h.database._localSync302={...h.database._localSync302,baseDatabase:rebased,revision:18};
  const packed=h.B.pack(h.database);assert(packed._localSync302.basePatch428);assert.equal(packed._localSync302.baseDatabase,undefined);
  const restored=h.B.restore(h.L.cloneJson(packed));assert.equal(restored._localSync302.baseDatabase.monthlyAssessments[0].score,99);
  assert.equal(original.monthlyAssessments[0].score,0);
  const result=await packet(h,rebased,18,h.root.signatureCore(rebased,true,true,true,false,true,false,true));assert.equal(h.packReads.at(-1).full,false);
  assert(decode(result).changes.some(change=>change.path[0]==='_localSync302'&&change.path[1]==='basePatch428'));
 }finally{h.api.stop();}
});

test('stale receipt/generation and unconfirmed candidates never authorize the full representation',async()=>{
 const h=await fixture(1025);try{
  const old=h.root.__schoolLocalPartsReceipt403;h.root.__schoolLocalPartsReceipt403=receipt('another725','d');
  assert.equal(h.api.nativeBaseline725(),null);assert(h.B.pack(h.database)._localSync302.basePatch428);
  h.root.__schoolLocalPartsReceipt403=old;const generation=h.root.__schoolUiGeneration313;h.root.__schoolUiGeneration313='OTHER725';
  assert.equal(h.api.nativeBaseline725(),null);assert.throws(()=>h.B.pack(h.database),{code:'LOCAL_RECORD_PAGE_UNAVAILABLE725'});
  h.root.__schoolUiGeneration313=generation;h.database.students[0].name='Unconfirmed';const result=await packet(h);
  h.api.stop();const invented=receipt('unconfirmed725','e');h.root.__schoolLocalPartsReceipt403=invented;
  assert.equal(await h.api.confirmLocalParts403(result.localParts403.candidateId,invented),false);assert.equal(h.api.nativeBaseline725(),null);
 }finally{h.api.stop();}
});

test('a committed dirty baseline page has no reusable stored SHA until native cold startup proves it',async()=>{
 const h=await fixture(1025);try{
  h.baseline.monthlyAssessments[0].score=66;const result=await packet(h);assert.equal(h.packReads.at(-1).full,true);
  const accepted=receipt('dirty725','f');h.root.__schoolLocalPartsReceipt403=accepted;assert.equal(await h.api.confirmLocalParts403(result.localParts403.candidateId,accepted),true);
  const entry=h.api.nativeBaseline725().arrays.find(entry=>entry.path.join('.')==='monthlyAssessments');assert.equal(entry.parts[0],null);
  assert.equal(entry.parts[1],h.stored.marker.parts[1]);assert.equal(h.B.pack(h.database),h.database);
  // Discarding the explicit COW rows must not reuse their old physical origin.
  h.database._localSync302.baseDatabase.monthlyAssessments=h.root.SchoolLazyRecords725.fromMarker(h.stored.marker);
  assert(h.B.pack(h.database)._localSync302.basePatch428);
 }finally{h.api.stop();}
});

test('malformed, absent, relocated or mismatched origin proofs retain the exact checked patch',async()=>{
 const h=await fixture(513);try{
  const anchor=plain(h.api.nativeBaseline725()),accepted=h.root.__schoolLocalPartsReceipt403;
  for(const alter of [p=>{p.version=2;},p=>{p.arrays=[];},p=>{p.arrays[0].path=['missing'];},p=>{p.arrays[0].count--;},
   p=>{p.arrays[0].parts[0]='0'.repeat(64);},p=>{p.arrays[0].parts[0]=null;},p=>{p.arrays[0].parts[0]='invalid';},p=>{p.arrays.push(p.arrays[0]);}]){
   const proof=plain(anchor);alter(proof);const packed=h.B.pack(h.database,{nativeBaseline725:proof,receipt725:accepted});
   assert(packed._localSync302.basePatch428);const restored=h.B.restore(h.L.cloneJson(packed));assert.equal(restored._localSync302.baseDatabase.monthlyAssessments.length,513);
  }
  assert.equal(h.B.nativeSeed725({...h.seed,manifest:{version:1,entries:[]}}),null);
  const tooMany={...h.seed,manifest:{version:1,entries:[{kind:'object',path:['_localSync302','baseDatabase']},
   {kind:'array',path:['_localSync302','baseDatabase','monthlyAssessments'],count:8388608,storedParts725:new Array(65536).fill('a'.repeat(64))}]}};
  assert.equal(h.B.nativeSeed725(tooMany),null);
  const ordinary=h.plain();ordinary._localSync302={schoolId,baseDatabase:h.plain()};
  assert(h.B.pack(ordinary,{nativeBaseline725:anchor,receipt725:accepted})._localSync302.basePatch428);
 }finally{h.api.stop();}
});
