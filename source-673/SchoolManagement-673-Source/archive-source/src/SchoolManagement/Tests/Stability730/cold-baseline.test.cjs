'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./cold-baseline-fixture.cjs');
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve));
function prepare(f){assert.equal(typeof f.api.prepareBaseline730,'function','Native startup requires the real asynchronous baseline preparation API');return f.api.prepareBaseline730();}

test('an uncached native historical baseline cannot synchronously scan the WebView',t=>{
 const f=fixture(t);
 assert.throws(()=>f.api.baseline(),error=>error.code==='SYNC_BASELINE_PREPARING730');
 f.noMainReads();assert.equal(f.writes(),0);
});

test('the actual staged Worker verifies a detached owned cold baseline without changing the outbox',async t=>{
 const f=fixture(t),journal=f.L.stringify(f.db._localSync302),outbox=f.L.stringify(f.db._localSyncAck317);
 const known=await prepare(f);
 assert.equal(known,f.api.baseline());assert.equal(f.api.ownsBaseline431(known.database),true);
 assert.notEqual(known.database,f.db);assert.notEqual(known.database,f.base);
 assert.equal(f.api.ownsBaseline431(f.base),false);
 assert.equal(known.revision,17);assert.equal(known.signature,f.currentSignature);
 assert.equal(known.database.monthlyAssessments.length,513);
 assert.equal(f.L.stringify(f.db._localSync302),journal);assert.equal(f.L.stringify(f.db._localSyncAck317),outbox);
 assert(f.reads.workerCanonical>0,'Full canonical history must be verified by the real Worker');
 f.noMainReads();assert.equal(f.writes(),0);assert.equal(f.w.__schoolNativeSaveAck,undefined);
});

test('cold preparation yields for UI work while exact verification is pending',async t=>{
 const f=fixture(t),gate=f.holdVerification({before:true});let settled=false,heartbeat=0;
 const task=prepare(f).finally(()=>{settled=true;});await gate.entered;
 await new Promise(resolve=>setTimeout(()=>{heartbeat++;resolve();},0));
 assert.equal(heartbeat,1);assert.equal(settled,false);
 assert.throws(()=>f.api.baseline(),error=>error.code==='SYNC_BASELINE_PREPARING730');
 f.noMainReads();gate.release();const known=await task;
 assert.equal(known,f.api.baseline());assert(f.reads.workerCanonical>0);f.noMainReads();
});

test('concurrent cold preparation shares verification and the same accepted ownership',async t=>{
 const f=fixture(t),original=f.bg.api.verifyBaseline730;let calls=0;
 assert.equal(typeof original,'function');
 f.bg.api.verifyBaseline730=(...args)=>{calls++;return original(...args);};
 const [a,b]=await Promise.all([prepare(f),prepare(f)]);
 assert.equal(a,b);assert.equal(calls,1);assert.equal(f.api.ownsBaseline431(a.database),true);f.noMainReads();
});

const stale={
 root:f=>{f.w.db=f.L.cloneJson(f.db);},
 actor:f=>{f.w.currentUser={id:'OTHER730',username:'other',role:'admin',active:true};},
 epoch:f=>{f.w.__workspaceEpoch='OTHER-EPOCH730';},
 'document generation':f=>{f.w.__schoolUiGeneration313='OTHER-DOCUMENT730';},
 'school identity':f=>{f.db.settings.schoolCode='SCH-OTHER730';},
 'endpoint selection':f=>{f.db.settings.syncUrl='https://other.invalid/api/sync';},
 'journal object':f=>{f.db._localSync302={...f.db._localSync302};},
 'journal revision':f=>{f.db._localSync302.revision++;},
 'journal signature':f=>{f.db._localSync302.signature+='1';},
 'baseline object':f=>{f.db._localSync302.baseDatabase=f.L.cloneJson(f.base);}
};
for(const [label,change]of Object.entries(stale))test('an awaited baseline proof cannot cross changed '+label,async t=>{
 const f=fixture(t),gate=f.holdVerification(),task=prepare(f);
 const rejected=assert.rejects(task,error=>error.code==='SESSION_CHANGED');
 await gate.entered;change(f);gate.release();await rejected;
 assert.equal(f.api.ownsBaseline431(f.base),false);f.noMainReads();assert.equal(f.writes(),0);
});

test('ordinary live edits made during preparation stay pending and cannot become the accepted baseline',async t=>{
 const f=fixture(t),gate=f.holdVerification(),outbox=f.L.stringify(f.db._localSyncAck317),task=prepare(f);
 await gate.entered;f.db.students[0].name='New live unsynchronized draft730';gate.release();
 const known=await task;
 assert.equal(known.database.students[0].name,'Original pupil');
 assert.equal(f.db.students[0].name,'New live unsynchronized draft730');
 assert.equal(f.L.stringify(f.db._localSyncAck317),outbox);
 assert.equal(known.signature,f.currentSignature);f.noMainReads();assert.equal(f.writes(),0);
});

test('an altered historical baseline value cannot be adopted after its Worker proof was produced',async t=>{
 const f=fixture(t),gate=f.holdVerification(),task=prepare(f);
 const rejected=assert.rejects(task,error=>['SESSION_CHANGED','SYNC_BASELINE_INVALID730'].includes(error.code));
 await gate.entered;f.base.students[0].name='Tampered accepted image730';gate.release();await rejected;
 assert.equal(f.api.ownsBaseline431(f.base),false);f.noMainReads();assert.equal(f.writes(),0);
});

test('a tampered persisted business signature is rejected without a main-thread fallback or write',async t=>{
 const f=fixture(t);f.db._localSync302.signature='1:2:3';
 await assert.rejects(prepare(f),error=>error.code==='SYNC_BASELINE_INVALID730');
 assert.equal(f.api.ownsBaseline431(f.base),false);f.noMainReads();assert.equal(f.writes(),0);
});

test('a failed capable Worker leaves the baseline unowned and never computes it synchronously',async t=>{
 const f=fixture(t);let calls=0;
 f.bg.api.verifyBaseline730=async()=>{calls++;throw Object.assign(Error('Synthetic Worker rejection730'),{code:'BACKGROUND_SAVE_FAILED'});};
 await assert.rejects(prepare(f),error=>error.code==='BACKGROUND_SAVE_FAILED');
 assert.equal(calls,1);assert.equal(f.api.ownsBaseline431(f.base),false);f.noMainReads();assert.equal(f.writes(),0);
});

for(const signatureKind of ['352','pre327','delta318'])test('a '+signatureKind+' legacy-compatible baseline retains exact canonical verification in Worker',async t=>{
 const f=fixture(t,{signatureKind});
 assert.notEqual(f.accepted,f.currentSignature,'The fixture must exercise a genuinely different historical signature');
 const known=await prepare(f);
 assert.equal(known.signature,f.currentSignature);assert.equal(known.revision,17);
 assert.equal(f.api.ownsBaseline431(known.database),true);
 assert.equal(f.db._localSync302.signature,f.accepted,'Loading cannot rewrite the original accepted journal');
 assert(f.reads.workerCanonical>0);f.noMainReads();assert.equal(f.writes(),0);
});

test('a genuinely absent baseline remains absent without manufacturing ownership or an ACK',async t=>{
 const f=fixture(t,{absent:true});
 assert.equal(await prepare(f),null);assert.equal(f.api.baseline(),null);
 assert.equal(f.db._localSync302,undefined);assert.equal(f.w.__schoolNativeSaveAck,undefined);
 f.noMainReads();assert.equal(f.writes(),0);
});

test('a completed preparation is reused without rescanning canonical history',async t=>{
 const f=fixture(t),known=await prepare(f);f.reset();await nextTurn();
 assert.equal(await prepare(f),known);assert.equal(f.api.baseline(),known);
 assert.equal(f.reads.workerCanonical,0);f.noMainReads();
});

test('a new accepted journal on the same mounted root requires a fresh verified baseline',async t=>{
 const f=fixture(t),previous=await prepare(f);
 f.db.students[0].name='Next synthetic accepted pupil730';
 const nextBase=f.L.cloneJson(f.w.SchoolLocalBaseline428.view(f.db));
 const nextSignature=f.h.signature(f.h.plain());
 f.db._localSync302={...f.db._localSync302,baseDatabase:nextBase,signature:nextSignature,revision:18};
 f.reset();
 assert.throws(()=>f.api.baseline(),error=>error.code==='SYNC_BASELINE_PREPARING730');
 const next=await prepare(f);
 assert.notEqual(next,previous);assert.notEqual(next.database,nextBase);
 assert.equal(next.revision,18);assert.equal(next.signature,nextSignature);
 assert.equal(next.database.students[0].name,'Next synthetic accepted pupil730');
 assert.equal(previous.database.students[0].name,'Original pupil');
 assert(f.reads.workerCanonical>0,'A different accepted journal cannot reuse the earlier verification');
 assert.equal(f.api.ownsBaseline431(next.database),true);f.noMainReads();assert.equal(f.writes(),0);
});

test('an exactly equivalent detached journal retains its verified ownership without another Worker scan',async t=>{
 const f=fixture(t),known=await prepare(f);
 f.db._localSync302=f.L.cloneJson(f.db._localSync302);f.reset();
 assert.equal(await prepare(f),known);assert.equal(f.api.baseline(),known);
 assert.equal(f.reads.workerCanonical,0);f.noMainReads();assert.equal(f.writes(),0);
});

test('an exact prior production signature proof can prepare its detached matching baseline without a duplicate scan',async t=>{
 const f=fixture(t),proof=await f.bg.api.signature367(f.base);
 assert.equal(proof.hash,f.currentSignature);assert(f.reads.workerCanonical>0);
 assert.equal(f.api.adoptSignatureCandidate368(f.base,proof),true);f.reset();
 const known=await prepare(f);
 assert.equal(known.signature,f.currentSignature);assert.equal(known.revision,17);
 assert.notEqual(known.database,f.base);assert.equal(f.api.ownsBaseline431(known.database),true);
 assert.equal(f.reads.workerCanonical,0);f.noMainReads();assert.equal(f.writes(),0);
});

test('a changed value cannot reuse a prior exact proof to bypass the accepted signature',async t=>{
 const f=fixture(t),proof=await f.bg.api.signature367(f.base);
 assert.equal(f.api.adoptSignatureCandidate368(f.base,proof),true);
 f.base.students[0].name=f.db.students[0].name='Changed after production proof730';f.reset();
 await assert.rejects(prepare(f),error=>error.code==='SYNC_BASELINE_INVALID730');
 assert.equal(f.api.ownsBaseline431(f.base),false);assert(f.reads.workerCanonical>0);
 f.noMainReads();assert.equal(f.writes(),0);
});

test('an existing modern proof cannot replace verification of a different accepted legacy signature',async t=>{
 const f=fixture(t,{signatureKind:'352'}),proof=await f.bg.api.signature367(f.base);
 assert.equal(f.api.adoptSignatureCandidate368(f.base,proof),true);f.reset();
 const known=await prepare(f);
 assert.notEqual(f.accepted,f.currentSignature);assert.equal(known.signature,f.currentSignature);
 assert.equal(f.db._localSync302.signature,f.accepted);assert(f.reads.workerCanonical>0);
 f.noMainReads();assert.equal(f.writes(),0);
});
