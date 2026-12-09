'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {host,background}=require('../LazyRecords725/records-host.cjs');
const {harness}=require('../ServerRestore512/harness.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
function attachments(h,count=256){
 const body='data:image/png;base64,'+'Q'.repeat(4096),sha=crypto.createHash('sha256').update(body).digest('hex');h.bodies.set(sha,body);
 return h.root.SchoolLazyMedia723.hydrate({rows:Array.from({length:count},(_,i)=>({id:'ATT'+i,studentId:'ST'+i,name:'Photo '+i,data:{$schoolLazyBlob723:sha,bytes:Buffer.byteLength(body)}}))}).rows;
}
test('repeated restore business comparisons retain exact lazy media without reading bodies',()=>{
 const h=host(1),D=h.root.SchoolDelta250,local={studentAttachments292:attachments(h)},snapshot=D.copy(local);
 for(let i=0;i<20;i++)assert.equal(D.operationEqual(local,snapshot),true);
 assert.equal(h.counts.bodies,0);
 snapshot.studentAttachments292[12].name='Changed';assert.equal(D.operationEqual(local,snapshot),false);assert.equal(h.counts.bodies,0);
 snapshot.studentAttachments292[12].name='Photo 12';snapshot.studentAttachments292[12].data='data:image/png;base64,REPLACED';assert.equal(D.operationEqual(local,snapshot),false);
 const removed=D.copy(local);delete removed.studentAttachments292[0].data;assert.equal(D.operationEqual(local,removed),false);
 const idChanged=D.copy(local);idChanged.studentAttachments292[0].id='OTHER';assert.equal(D.operationEqual(local,idChanged),false);
 const forged=D.copy(local);forged.studentAttachments292[0].data=h.root.SchoolLazyMedia723.field(local.studentAttachments292[0],'data');assert.equal(D.operationEqual(local,forged),false,'an ordinary marker object is not an authenticated scalar field');
});
test('restore comparison still refuses a native media reference from an old document',()=>{
 const h=host(1),D=h.root.SchoolDelta250,local={studentAttachments292:attachments(h,1)},snapshot=D.copy(local);
 h.root.__schoolUiGeneration313='OTHER';assert.throws(()=>D.operationEqual(local,snapshot),/تغيرت/);assert.equal(h.counts.bodies,0);
});
test('exact journal equality and restore lease refuse matching media from a departed native document',()=>{
 const h=host(1);h.load('server-restore512-core.js');const D=h.root.SchoolDelta250;
 const journal={version:1,operations:[{operationId:'PENDING-ORIGINAL',status:'Pending',payload:{row:attachments(h,1)[0]}}],groups:[],history:[]};
 const original=D.copy(journal),db={_localSyncAck317:journal},lease=h.root.SchoolServerRestore512.lease(db,{schoolId:'SCH-ABCDEFGH',endpoint:'https://fixture.invalid/api/sync',userId:'U1',deviceId:'DEVICE',revision:3});
 assert.equal(D.equal(journal,original),true);assert.equal(lease.valid('before'),true);
 h.root.__schoolUiGeneration313='DEPARTED';
 assert.throws(()=>D.equal(journal,original),/تغيرت/);assert.throws(()=>lease.valid('before'),/تغيرت/);
 assert.equal(h.counts.bodies,0);assert.equal(db._localSyncAck317,journal);assert.equal(journal.operations[0].status,'Pending');
});
test('restore lease checks exact historical payloads without materializing their attachments',()=>{
 const h=host(1);h.load('server-restore512-core.js');const R=h.root.SchoolServerRestore512,D=h.root.SchoolDelta250,rows=attachments(h,1025);
 const journal={version:1,operations:rows.map((row,i)=>({operationId:'OP'+i,status:i%3===0?'Rejected':i%3===1?'Pending':'Acknowledged',payload:{row}})),groups:[],history:[]};
 const db={_localSyncAck317:journal},identity={schoolId:'SCH-ABCDEFGH',endpoint:'https://fixture.invalid/api/sync',userId:'U1',deviceId:'DEVICE',revision:3};
 const before=D.copy(journal),lease=R.lease(db,identity);
 for(let i=0;i<20;i++)assert.equal(lease.valid('before'),true);
 assert.equal(h.counts.bodies,0);assert.equal(lease.pendingCount,684);
 journal.operations[17].payload.row.name='Changed';assert.equal(lease.valid('before'),false);journal.operations[17].payload.row.name='Photo 17';assert.equal(lease.valid('before'),true);
 journal.operations[17].status='Sending';assert.equal(lease.valid('before'),false);journal.operations[17].status=before.operations[17].status;
 const receipt={backupId:'Approved489-20261206-120000-'+'a'.repeat(32),schoolId:identity.schoolId,reviewedRevision:3,sha256:'a'.repeat(64),workspaceSha512:'b'.repeat(64),outboxSha512:'c'.repeat(64),nativeOperations512:1025,outboxComplete512:true,createdAt:'2026-12-06T12:00:00Z'};
 lease.stage(receipt);assert.equal(lease.valid('staged'),true);db._localSyncAck317.operations.push({operationId:'NEW',status:'Pending'});assert.equal(lease.valid('staged'),false);
 assert.equal(lease.rollback(),true);assert.equal(db._localSyncAck317,journal);assert.equal(D.equal(journal,before),true);assert.equal(h.counts.bodies,0);
});
test('real preview and native request liveness keep every pending attachment opaque until durable backup',async t=>{
 let reads=0,requests=0,proofBatches=0;const tasks=[];
 const h=await harness({onBackup:({api,request})=>{for(let i=0;i<8;i++){assert.ok(api.snapshotNativeRequest489(request.id));requests++;}}});
 const w=h.w,body='data:image/png;base64,'+'A'.repeat(8192),sha=crypto.createHash('sha256').update(body).digest('hex');
 // The native media fixture needs the same Worker and verified text-summary
 // capability as MainPage. Enabling lazy media changes the baseline context;
 // its stored baseline must be reverified by the real production Worker.
 let fnv=2166136261,djb=5381,other=2654435769;for(let i=0;i<body.length;i++){const code=body.charCodeAt(i);fnv=Math.imul(fnv^code,16777619);djb=((djb<<5)+djb)^code;other=Math.imul(other^code,2246822519);}
 const proof={sha,bytes:Buffer.byteLength(body),signature:'@binary:'+body.length+':'+(fnv>>>0)+':'+(djb>>>0),fingerprint:[body.length,fnv>>>0,other>>>0]};
 Object.assign(w,{document:{},__schoolLazyBlobs723:true,__schoolLazyBlobUrl723:'https://school.local/__school_blob723',__schoolLazySignatureUrl723:'https://school.local/__school_blob_signatures723',SchoolAppHost:{
  readBlob723(generation,id){assert.equal(generation,String(w.__schoolUiGeneration313));assert.equal(id,sha);reads++;return body;},
  textProofBatch724(generation,after,count){assert.equal(generation,String(w.__schoolUiGeneration313));assert.equal(count,512);assert.ok(after===0||after===1);proofBatches++;const items=after===0?[proof]:[];return JSON.stringify({version:1,generation,after,next:1,total:1,complete:true,items});}
 }});
 const ctx=vm.createContext({window:w,globalThis:w,structuredClone,console,URL,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout});
 const load=name=>vm.runInContext(fs.readFileSync(path.join(raw,name),'utf8'),ctx,{filename:name});
 for(const name of ['lazy-media723.js','operation-delta250.js','server-restore512-core.js'])load(name);
 const bg=background({root:w,context:ctx,load}),Worker=w.Worker;
 w.Worker=class extends Worker{
  constructor(url){super(url);const Original=this.context.XMLHttpRequest;this.context.XMLHttpRequest=class extends Original{send(){const address=this.address;if(address.pathname==='/__school_blob_signatures723'){assert.equal(address.origin,'https://school.local');this.status=200;this.responseText=w.SchoolAppHost.textProofBatch724(address.searchParams.get('generation'),Number(address.searchParams.get('after')),Number(address.searchParams.get('count')));return;}return super.send();}};}
  postMessage(message){if(message.task==='stage-compute368')tasks.push(message.computeTask);return super.postMessage(message);}
 };
 t.after(()=>{bg.api.stop();h.api.pause();});
 const image=w.SchoolLazyMedia723.hydrate({id:'ORIGINAL',data:{$schoolLazyBlob723:sha,bytes:Buffer.byteLength(body)}});
 h.db.studentAttachments292=[image];h.remote.studentAttachments292=[{id:'ORIGINAL',data:body}];
 // Keep the existing valid operation identity and immutable wire hash; metadata
 // for this proof fixture carries its opaque data alongside the saved original.
 h.journal.operations[0].diagnosticAttachment730=image;
 const review=await h.preview();assert.equal(reads,0);assert.ok(tasks.includes('verify-baseline730'));assert.ok(proofBatches>0);assert.equal(h.api.ownsBaseline431(h.api.baseline().database),true);
 // The native fixture uses structuredClone to emulate external backup bytes;
 // compare the exact public request before that independent persistence step.
 h.w.schoolAppNavigate=url=>{const request=w.SchoolAutoSync.snapshotNativeRequest489(new URL(url).searchParams.get('id'));assert.ok(request);for(let i=0;i<8;i++)assert.ok(w.SchoolAutoSync.snapshotNativeRequest489(request.id));requests+=9;queueMicrotask(()=>w.SchoolAutoSync.completeSnapshotNative489(request.id,{ok:false,code:'SYNTHETIC_BACKUP_STOP',message:'Stop before real persistence in this test'}));return true;};
 await assert.rejects(h.apply(review),{code:'SYNTHETIC_BACKUP_STOP'});assert.equal(requests,9);assert.equal(reads,0);assert.equal(h.db._localSyncAck317,h.journal);
});

const {harness:syncHarness}=require('../AutoSync493/harness.cjs');
test('opening sync notification does not serialize hidden payloads or records beyond the displayed twelve',()=>{
 const h=syncHarness();let payloadReads=0,labelReads=0;
 const records=Array.from({length:2048},(_,i)=>({get recordName(){labelReads++;return 'Record '+i;},recordId:'R'+i,get payload(){payloadReads++;throw Error('The header must not read an operation payload');}}));
 h.db.v12.tenant.lastDiagnostic={title:'Synthetic sync review',cause:'Rejected original retained',solution:'Review details',records};
 h.doc.dispatchEvent({type:'click',preventDefault(){},target:{closest:selector=>selector==='#schoolSyncIndicator328'?{}:null}});
 assert.equal(h.badge.attrs['aria-expanded'],'true');assert.equal(payloadReads,0);assert.ok(labelReads<=24,'only twelve displayed record names are considered');assert.equal(h.writes.length,0);assert.equal(h.requests.length,0);
});

test('native backup progress is scoped to the live request and cannot confirm or replace a backup',async()=>{
 let progressCalls=0;
 const h=await harness({onBackup:({api,request})=>{
  assert.equal(api.progressSnapshotNative730('UNKNOWN','archive'),false);
  assert.equal(api.progressSnapshotNative730(request.id,'unknown'),false);
  for(const phase of ['flush','outbox','snapshot','archive','verify']){assert.equal(api.progressSnapshotNative730(request.id,phase),true);progressCalls++;assert.ok(api.snapshotNativeRequest489(request.id));}
 }});
 const review=await h.preview(),out=await h.apply(review);assert.equal(progressCalls,5);assert.equal(out.localCommitVerified,true);assert.equal(h.api.progressSnapshotNative730(h.backups[0].request.id,'verify'),false);
 const failed=await harness({onBackup:({api,request,db})=>{db.students.push({id:'UNSAVED'});assert.equal(api.progressSnapshotNative730(request.id,'archive'),false);}});
 await assert.rejects(failed.apply(await failed.preview()),{code:'SNAPSHOT_REVIEW_CHANGED'});assert.equal(failed.db.students[0].id,'UNSAVED');assert.equal(failed.db._localSyncAck317.operations.length,1);
});
