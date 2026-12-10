'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const raw=process.env.SCHOOL_SOURCE489||path.resolve(__dirname,'../../Resources/Raw');
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');

// The production validator, snapshots, merge and lazy runtimes execute unchanged.
// Only native page/blob IO and the already authenticated baseline receipt are
// synthetic. Unchanged data must not reach those IO boundaries during login.
function environment({count=512,documents=0,forbidReads=false,row,alternateRow}={}){
 const counters={pages:[],pageBytes:0,blobs:0,blobBytes:0,writes:0};
 const body='x'.repeat(3200),blob='b'.repeat(65536),blobHash=sha(blob),pages=new Map(),bodies=new Map([[blobHash,blob]]);
 const makeParts=alternate=>Array.from({length:Math.ceil(count/128)},(_,i)=>{
  const hash=sha('SYNTHETIC-MERGE730-'+(alternate?'alternate':'base')+'-'+i);
  pages.set(hash,{page:i,alternate});return hash;
 });
 const parts=makeParts(false),alternate=makeParts(true);
 const w={console,TextEncoder,TextDecoder,URL,performance,WeakRef,queueMicrotask,
  document:{readyState:'complete',addEventListener(){},querySelectorAll(){return[];}},
  addEventListener(){},setTimeout(){return 0;},clearTimeout(){},
  __schoolNativeHost:true,__schoolLazyRecords725:true,__schoolLazyBlobs723:true,
  __schoolUiGeneration313:'SYNTHETIC-MERGE730',__workspaceEpoch:'SYNTHETIC-WORKSPACE730',
  __schoolLazyPageUrl725:'https://school.local/__school_page725',__schoolLazyBlobUrl723:'https://school.local/__school_blob723',
  SchoolAppHost:{
   readPage725(g,hash){
    assert.equal(g,'SYNTHETIC-MERGE730');const item=pages.get(hash);assert(item);
    counters.pages.push(item.page);if(forbidReads)throw Error('UNEXPECTED_UNCHANGED_NATIVE_PAGE_READ');
    const make=item.alternate&&alternateRow?alternateRow:row||((i)=>({id:'M'+i,studentId:'S1',score:7,historicalDetails:body}));
    const text=JSON.stringify(Array.from({length:Math.min(128,count-item.page*128)},(_,i)=>make(item.page*128+i)));
    counters.pageBytes+=Buffer.byteLength(text);return text;
   },
   readBlob723(g,hash){assert.equal(g,'SYNTHETIC-MERGE730');assert(bodies.has(hash));const value=bodies.get(hash);counters.blobs++;if(forbidReads)throw Error('UNEXPECTED_UNCHANGED_NATIVE_BLOB_READ');counters.blobBytes+=Buffer.byteLength(value);return value;}
  }};
 w.window=w;const ctx=vm.createContext(w);
 const load=name=>vm.runInContext(fs.readFileSync(path.join(raw,name),'utf8'),ctx,{filename:name});
 for(const name of ['lazy-records725.js','lazy-media723.js','operation-delta250.js','sync-merge.js','local-validation512-core.js'])load(name);
 const array=(different=false)=>w.SchoolLazyRecords725.fromMarker({$schoolLazyArray725:1,count,parts:different?alternate:parts});
 const actor={id:'ADM',username:'admin',role:'admin',isFullAdmin:true};
 w.db={settings:{schoolCode:'SCH-MERGE730'},users:[actor],monthlyAssessments:count?array():[],
  studentDocuments:w.SchoolLazyMedia723.hydrate(Array.from({length:documents},(_,i)=>({id:'D'+i,studentId:'S1',data:{$schoolLazyBlob723:blobHash,bytes:blob.length}}))),
  v12:{tenant:{schoolId:'SCH-MERGE730',revision:1}}};
 const server=w.SchoolDelta250.uploadSnapshot346(w.db);
 w.currentUser=null;
 w.SchoolAutoSync={baseline:()=>({database:server,revision:1}),ownsBaseline431:value=>value===server,reviewedCommit513:()=>null,acknowledgedCheckpoint515:()=>null};
 w.SchoolLocalBusinessRules512={check(){throw Error('Read-only authentication must not invoke write validation');}};
 w.saveDb=()=>{counters.writes++;return true;};
 load('local-validation512.js');
 return{w,ctx,actor,server,counters,array,clone:value=>w.SchoolLazyMedia723.cloneJson(value),merge:w.SchoolSyncMerge.mergeAcknowledged327,
  registerBody(value){const hash=sha(value);bodies.set(hash,value);return{$schoolLazyBlob723:hash,bytes:Buffer.byteLength(value)};},
  authenticate(){w.currentUser=actor;return w.SchoolLocalValidation512.adoptServerState();}};
}

test('actual native login baseline adoption retains 131072 unchanged history rows without reading their pages',()=>{
 const e=environment({count:131072,forbidReads:true}),db=e.w.db;
 assert.deepEqual(e.counters.pages,[]);
 assert.equal(e.authenticate(),true);
 assert.equal(e.w.db,db);assert.equal(e.w.currentUser,e.actor);assert.equal(e.w.SchoolAutoSync.baseline().database,e.server);
 assert.equal(e.w.SchoolLocalValidation512.state().serverRevision,1);
 assert.equal(e.w.SchoolLocalValidation512.state().reviewRequired,false);
 assert.deepEqual(e.counters.pages,[]);assert.equal(e.counters.writes,0);
 assert.equal(e.w.__schoolNativeSaveAck,undefined,'Binding an actor cannot manufacture a durable ACK');
});

test('actual native login baseline adoption never reads identical registered media bodies',()=>{
 const e=environment({count:0,documents:64,forbidReads:true});
 assert.equal(e.authenticate(),true);
 assert.equal(e.counters.blobs,0);assert.equal(e.counters.writes,0);
});

test('an unchanged lazy history and media survive a real changed scalar merge without IO',()=>{
 const e=environment({count:131072,documents:8,forbidReads:true});
 const before=e.clone(e.server),local=e.clone(before),remote=e.clone(before);
 remote.settings.schoolName='Changed server name';
 const result=e.merge(before,local,remote);
 assert.equal(result.ok,true);assert.equal(result.database.settings.schoolName,'Changed server name');
 assert.equal(e.w.SchoolLazyRecords725.isArray(result.database.monthlyAssessments),true);
 assert.equal(result.database.monthlyAssessments.length,131072);
 assert.deepEqual(e.counters.pages,[]);assert.equal(e.counters.blobs,0);
});

test('a single dirty lazy history page preserves a local edit and does not read unrelated pages',()=>{
 const e=environment({count:4096}),before=e.array(),local=e.clone(before),remote=e.clone(before);
 local[131].score=9;
 const result=e.merge({history:before},{history:local},{history:remote});
 assert.equal(result.ok,true);assert.equal(result.database.history[131].score,9);
 assert.deepEqual([...new Set(e.counters.pages)],[1]);
 assert(e.counters.pageBytes<512*1024,'Only one bounded record page should be needed');
});

test('conflicting dirty values remain a real merge conflict rather than an equal page',()=>{
 const e=environment({count:256}),before=e.array(),local=e.clone(before),remote=e.clone(before);
 local[131].score=9;remote[131].score=11;
 const result=e.merge({history:before},{history:local},{history:remote});
 assert.equal(result.ok,false);assert.equal(result.requiresReview,true);
 assert.equal(result.database.history[131].score,9);
 assert(result.conflicts.some(value=>value.includes('history')&&value.endsWith('.score')));
});

test('different native page identities retain their actual changed field values',()=>{
 const e=environment({count:256,alternateRow:i=>({id:'M'+i,studentId:'S1',score:i===131?12:7,historicalDetails:'x'.repeat(3200)})});
 const before=e.array(),remote=e.array(true),result=e.merge({history:before},{history:e.clone(before)},{history:remote});
 assert.equal(result.ok,true);assert.equal(result.database.history[131].score,12);
 assert.equal(result.database.history.length,256);
 assert(e.counters.pages.length>0,'Unmatched native pages must still compare their values');
});

test('dirty lazy omitted array slots and nonfinite numbers retain canonical JSON null semantics',()=>{
 const e=environment({count:128,row:()=>null}),before=e.array(),local=e.clone(before),remote=e.clone(before);
 local[0]=undefined;local[1]=()=>{};local[2]=Symbol('synthetic');local[3]=NaN;local[4]=Infinity;delete local[5];
 remote[7]=42;
 const result=e.merge({history:before},{history:local},{history:remote});
 assert.equal(result.ok,true,'Canonical no-change local slots cannot conflict with a genuine remote edit');
 assert.equal(result.database.history[7],42);
 for(let i=0;i<6;i++)assert.equal(result.database.history[i],null);
});

test('ordinary object omissions and nonfinite numbers keep existing canonical JSON equality',()=>{
 const e=environment({count:0}),before={details:{value:null},other:1};
 const local={details:{value:NaN,missing:undefined,fn(){},symbol:Symbol('synthetic')},other:1};
 const remote={details:{value:Infinity},other:2};
 const result=e.merge(before,local,remote);
 assert.equal(result.ok,true);assert.equal(JSON.stringify(result.database),JSON.stringify({details:{value:null},other:2}));
 const explicitNull=e.merge({details:{}},{details:{value:1}},{details:{value:null}});
 assert.equal(explicitNull.ok,false,'An explicit null field is different from a missing field');
});

test('dirty lazy object omitted fields cannot conflict with a separate remote row change',()=>{
 const e=environment({count:128}),before=e.array(),local=e.clone(before),remote=e.clone(before);
 local[0].optional=undefined;remote[7].score=42;
 const result=e.merge({history:before},{history:local},{history:remote});
 assert.equal(result.ok,true);assert.equal(result.database.history[7].score,42);
 assert.equal(Object.hasOwn(result.database.history[0],'optional'),false);
});

for(const mode of ['records','media'])test('an old native document cannot authorize identical '+mode+' references',()=>{
 const e=environment({count:mode==='records'?128:0,documents:mode==='media'?2:0,forbidReads:true});
 e.w.__schoolUiGeneration313='SYNTHETIC-OTHER-DOCUMENT730';
 assert.throws(()=>e.authenticate(),error=>['LOCAL_RECORD_PAGE_UNAVAILABLE725','LOCAL_MEDIA_UNAVAILABLE723'].includes(error.code));
 assert.equal(e.counters.writes,0);assert.deepEqual(e.counters.pages,[]);assert.equal(e.counters.blobs,0);
});

test('matching media content never hides different normal fields or conflicting audit and ledger rows',()=>{
 const e=environment({count:0,documents:1}),before=e.clone(e.server),local=e.clone(before),remote=e.clone(before);
 local.studentDocuments[0].title='Local title';remote.studentDocuments[0].title='Server title';
 for(const data of [before,local,remote]){data.v6AuditLog=[{id:'AUDIT',action:'original'}];data.v12.operationLedger=[{id:'LEDGER',action:'original'}];}
 local.v6AuditLog[0].action='local';remote.v6AuditLog[0].action='remote';local.v12.operationLedger[0].action='local';remote.v12.operationLedger[0].action='remote';
 const result=e.merge(before,local,remote);
 assert.equal(result.ok,false);assert(result.conflicts.some(value=>value.includes('studentDocuments')));
 assert(result.conflicts.some(value=>value.includes('v6AuditLog')));assert(result.conflicts.some(value=>value.includes('operationLedger')));
 assert.equal(result.database.studentDocuments[0].title,'Local title');
 // The genuine conflict still takes the unchanged value-by-value merge path;
 // unlike equality, that path may inspect bodies when walking each field.
 assert(e.counters.blobs>0);
});

test('equal metadata in a different native document cannot reuse an old lazy array',()=>{
 const e=environment({count:128,forbidReads:true}),old=e.array();
 e.w.__schoolUiGeneration313='SYNTHETIC-OTHER-DOCUMENT730';
 const current=e.array();
 assert.throws(()=>e.merge({history:old},{history:old},{history:current}),error=>error.code==='LOCAL_RECORD_PAGE_UNAVAILABLE725');
 assert.deepEqual(e.counters.pages,[]);
});

test('matching stale media fields are checked before their equality shortcut',()=>{
 const e=environment({count:0,documents:1,forbidReads:true});
 const before={documents:e.clone(e.server.studentDocuments)},local=e.clone(before),remote=e.clone(before);
 e.w.__schoolUiGeneration313='SYNTHETIC-OTHER-DOCUMENT730';
 assert.throws(()=>e.merge(before,local,remote),error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');
 assert.equal(e.counters.blobs,0);
});

test('plain forged media marker objects have ordinary JSON semantics and no native reference privilege',()=>{
 const e=environment({count:0}),marker={$schoolLazyBlob723:'a'.repeat(64),bytes:10};
 const result=e.merge({value:marker},{value:{...marker,extra:'local'}},{value:'server string'});
 assert.equal(result.ok,false);assert.equal(result.database.value.extra,'local');assert.equal(e.counters.blobs,0);
});

test('a changed literal media body is compared against the registered body and preserved',()=>{
 const e=environment({count:0,documents:1}),before=e.clone(e.server),local=e.clone(before),remote=e.clone(before),changed='c'.repeat(65536);
 remote.studentDocuments[0].data=changed;
 const result=e.merge(before,local,remote);
 assert.equal(result.ok,true);assert.equal(result.database.studentDocuments[0].data,changed);
 assert(e.counters.blobs>0,'A registered field cannot be equated with a changed literal without comparing its value');
});

test('same-length registered bodies with different hashes remain different and conflicting edits are retained',()=>{
 const e=environment({count:0,documents:1}),before=e.clone(e.server),local=e.clone(before),remote=e.clone(before);
 const left='l'.repeat(65536),right='r'.repeat(65536);
 local.studentDocuments[0].data=e.registerBody(left);e.w.SchoolLazyMedia723.hydrate(local.studentDocuments[0]);
 remote.studentDocuments[0].data=e.registerBody(right);e.w.SchoolLazyMedia723.hydrate(remote.studentDocuments[0]);
 const result=e.merge(before,local,remote);
 assert.equal(result.ok,false);assert(result.conflicts.some(value=>value.includes('studentDocuments')&&value.endsWith('.data')));
 assert.equal(result.database.studentDocuments[0].data,left);
 assert(e.counters.blobs>0,'Different hashes require actual body comparison even when byte lengths match');
});

test('the same verified server image is merged once across repeated session adoption',()=>{
 const e=environment({count:2048,forbidReads:true}),api=e.w.SchoolSyncMerge;
 let merges=0;
 e.w.SchoolSyncMerge={...api,mergeAcknowledged327(...args){merges++;return api.mergeAcknowledged327(...args);}};
 assert.equal(e.authenticate(),true);assert.equal(e.authenticate(),true);
 assert.equal(merges,1);
 // A changed body with the same reported revision still requires real reconciliation.
 e.server.settings.schoolName='Updated synthetic name';
 assert.equal(e.authenticate(),true);assert.equal(merges,2);
 assert.equal(e.counters.writes,0);
});

test('unchanged valid paged audit histories remain paged while invalid identities retain their conflict',()=>{
 const e=environment({count:4096,row:i=>({id:'A'+i,action:'test',value:i})});
 const before={v6AuditLog:e.array(),v12:{operationLedger:e.array()},settings:{schoolCode:'SCH-MERGE730'}};
 const result=e.merge(before,e.clone(before),e.clone(before));
 assert.equal(result.ok,true);
 for(const list of [result.database.v6AuditLog,result.database.v12.operationLedger]){
  assert(e.w.SchoolLazyRecords725.isArray(list));assert.equal(list.length,4096);assert.equal(list[4095].id,'A4095');
 }
 const duplicates=environment({count:128,row:i=>({id:'same',action:'test',value:i})});
 const invalid={v6AuditLog:duplicates.array(),v12:{operationLedger:duplicates.array()}};
 const rejected=duplicates.merge(invalid,duplicates.clone(invalid),duplicates.clone(invalid));
 assert.equal(rejected.ok,false);
 assert(rejected.conflicts.some(x=>x.includes('operationLedger')));
 assert(rejected.conflicts.some(x=>x.includes('v6AuditLog')));
});

test('discovering record tables skips registered document bodies and rejects stale references',()=>{
 const e=environment({count:128,documents:4,forbidReads:true});
 const value={documents:e.w.db.studentDocuments,rows:e.array()};
 assert.equal(e.w.SchoolLazyRecords725.contains(value),true);assert.equal(e.counters.blobs,0);
 e.w.__schoolUiGeneration313='changed';
 assert.throws(()=>e.w.SchoolLazyRecords725.contains(value),{code:'LOCAL_MEDIA_UNAVAILABLE723'});
 assert.equal(e.counters.blobs,0);
});

test('adding an event to a long native audit changes only its tail page',()=>{
 const count=32768,e=environment({count,row:i=>({id:i+1,action:'event',createdAt:'2025-01-01'})});
 const api=e.w.SchoolLazyRecords725,rows=e.array(),start=performance.now();
 const newRow={id:count+1,action:'login',createdAt:'2024-01-01'};
 api.appendAudit(rows,newRow);
 const layout=api.state(rows);
 assert.equal(rows.length,count+1);assert.equal(rows[0].id,1);assert.equal(rows[count-1].id,count);
 assert.equal(api.recentAudit(rows,newRow.id),newRow);
 assert.deepEqual([...layout.dirtyPages],[count/128]);assert.equal(layout.parts.length,count/128);
 console.log(JSON.stringify({auditRows:count,changedPages:layout.dirtyPages.length,nativeReads:e.counters.pages.length,elapsedMs:Math.round(performance.now()-start)}));
 const replacement={id:'business-entry',action:'new'};
 rows[0]=replacement;assert.equal(api.recentAudit(rows,replacement.id),replacement);
});

test('normal user lookup returns the actual stored account and honors account changes',()=>{
 const e=environment({count:256,row:i=>({id:i,username:'name'+i,active:true})});
 const api=e.w.SchoolLazyRecords725,rows=e.array();
 const account=api.findRow(rows,row=>row.username==='name189');
 assert.equal(account,rows[189]);account.active=false;
 assert.equal(api.findRow(rows,row=>row.username==='name189').active,false);
 assert.equal(api.findRow(rows,row=>row.username==='unknown'),undefined);
 assert.equal(api.hasId(rows,189),true);assert.equal(api.hasId(rows,'new'),false);
});
