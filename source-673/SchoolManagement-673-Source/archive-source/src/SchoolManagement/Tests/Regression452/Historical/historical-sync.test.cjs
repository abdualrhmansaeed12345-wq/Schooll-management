'use strict';
// The actual client planner and ACK coordinator run here. Only their HTTP and
// storage boundaries are synthetic; domain validation has separate native/HTTP
// tests. No installed school, credential, service or network is accessed.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const F=require('./fixtures.cjs'),{C,D,copy}=F,B=require(path.join(F.raw,'operation-batch305.js'));
const endpoint='https://historical452.invalid/api/sync',digest=value=>crypto.createHash('sha256').update(value).digest('hex');
function client(database){
 const disk=[],w={db:copy(database),currentUser:database.users[0],SchoolDelta250:D,SchoolOperationBatch305:B,crypto:crypto.webcrypto,navigator:{onLine:true},__schoolNativeInstallationId:'SYNTHETIC-HISTORICAL452',SchoolSyncProfileCore:{config:()=>({endpoint,schoolId:database.settings.schoolCode})},localStorage:{setItem:(_key,value)=>disk.push(JSON.parse(value))},document:{dispatchEvent(){}},CustomEvent:class{}};
 vm.runInNewContext(fs.readFileSync(path.join(F.raw,'sync-ack317.js'),'utf8'),{window:w,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout});
 return {w,disk,ack:w.SchoolSyncAck317};
}
const witness=change=>change.path?.[0]==='v12'&&change.path[1]==='operationLedger'&&change.after?.kind==='historicalResults452';
function reassemble(operations){
 const wire=operations.map(op=>{
  assert.equal(digest(op.payloadJson),op.payloadHash,'Stored wire hash binds its exact UTF8 bytes');
  assert(D.equal(JSON.parse(op.payloadJson),op.payload));return copy(op);
 }).sort((a,b)=>(a.payload.partIndex??0)-(b.payload.partIndex??0));
 const changes=[],fragments=new Map();
 for(const op of wire){const p=op.payload;if(Array.isArray(p.changes)){changes.push(...p.changes);continue;}
  assert.equal(p.changes,'FRAGMENTED_CHANGES_V1');const f=p.fragment;assert.equal(f.encoding,'json-utf8-base64-v1');assert(Number.isSafeInteger(f.pieceIndex));
  const parts=fragments.get(f.pieceIndex)||[];parts.push(f);fragments.set(f.pieceIndex,parts);
  if(f.index!==f.count-1)continue;
  assert.equal(parts.length,f.count);parts.sort((a,b)=>a.index-b.index);for(let i=0;i<parts.length;i++){assert.equal(parts[i].index,i);for(const field of ['contentHash','contentBytes','count'])assert.equal(parts[i][field],f[field]);}
  const bytes=Buffer.concat(parts.map(part=>Buffer.from(part.data,'base64')));assert.equal(bytes.length,f.contentBytes);assert.equal(digest(bytes),f.contentHash);
  const decoded=JSON.parse(bytes.toString('utf8'));assert(Array.isArray(decoded));changes.push(...decoded);fragments.delete(f.pieceIndex);
 }
 assert.equal(fragments.size,0,'No incomplete fragment can supply a partial business image');return changes;
}
async function journal(before,after){const {ack}=client(before);return ack.createJournal(endpoint,{schoolId:before.settings.schoolCode,deviceId:'SYNTHETIC-HISTORICAL452'},{database:before,revision:1},after);}
function oldYear(){
 const before=F.fixture(),plan=C.prepare(before,before.users[0],F.request({names:['Synthetic pupil1'],commandId:'HIST452-SYNC-INITIAL0001'}));return {database:plan.after,yearId:plan.receipt.yearId};
}
test('existing historical year/class with more than200 changes uses one exact complete wire transaction',async()=>{
 const initial=oldYear(),before=initial.database,existing=before.students[0],names=Array.from({length:240},(_,i)=>'طالب مراجعة تاريخية '+String(i).padStart(4,'0'));
 for(let i=0;i<names.length;i++)before.students.push({...copy(existing),id:'SYNC452-PUPIL-'+i,name:names[i],fullName:names[i],studentNo:'SYNC452-'+i,code:'SYNC452-'+i,guardianId:'',guardianName:'',guardianPhone:''});
 const after=C.prepare(before,before.users[0],F.request({yearId:initial.yearId,names,commandId:'HIST452-SYNC-LARGE000001'})).after,changes=D.diff(before,after);
 assert(changes.length>200);assert(!changes.some(change=>['years','classes'].includes(change.path[0])),'Existing year/class must not supply an accidental year-create grouping');
 const planned=await journal(before,after);assert.equal(planned.groups.length,1);const group=planned.groups[0];assert(group.transactionId);assert.equal(group.operationIds.length,planned.operations.length);assert(planned.operations.length>1);
 const wire=copy(planned.operations.map(client(before).ack.wireOperation));assert(wire.every(op=>op.payload.transactionId===group.transactionId&&op.payload.partCount===wire.length));assert.deepEqual(wire.map(op=>op.payload.partIndex),Array.from({length:wire.length},(_,i)=>i));assert.equal(wire.filter(op=>op.payload.commit).length,1);assert.equal(wire.at(-1).payload.commit,true);assert(wire.some(op=>op.payload.changes==='FRAGMENTED_CHANGES_V1'),'The large immutable import witness must exercise fragment reassembly');
 const assembled=reassemble(wire);assert(D.equal(assembled,group.changes));assert(D.equal(D.apply(before,assembled),D.apply(before,changes)));assert.equal(assembled.filter(witness).length,1);
 assert.deepEqual(F.finance(after),F.finance(before));
});
test('two offline imports sharing a newly created class-subject link retain one coherent transaction group',async()=>{
 const initial=oldYear(),before=initial.database;before.classSubjects=before.classSubjects.filter(link=>String(link.yearId)!==String(initial.yearId));
 const first=C.prepare(before,before.users[0],F.request({yearId:initial.yearId,names:['Synthetic pupil1'],commandId:'HIST452-SYNC-DEPENDENT01'}));
 const second=C.prepare(first.after,first.after.users[0],F.request({yearId:initial.yearId,names:['Synthetic pupil2'],commandId:'HIST452-SYNC-DEPENDENT02'}));
 const link=first.receipt.affected.find(ref=>ref.table==='classSubjects');assert(link);assert(second.receipt.references.some(ref=>ref.table==='classSubjects'&&String(ref.id)===String(link.id)));
 const changes=D.diff(before,second.after),groups=B.batches(changes,second.after,20),historical=groups.filter(group=>group.some(witness));assert.equal(historical.length,1);assert.equal(historical[0].filter(witness).length,2);
 const planned=await journal(before,second.after);assert.equal(planned.groups.filter(group=>group.changes.some(witness)).length,1);const assembled=reassemble(planned.operations);assert(D.equal(D.apply(before,assembled),D.apply(before,changes)));assert.equal(assembled.filter(witness).length,2);
});
function coordinator(before,{rejectHistorical=false}={}){
 const f=client(before),{w}=f,schoolId=before.settings.schoolCode,receipts=new Map(),snapshots=new Map([[1,copy(before)]]),sent=[],pending=new Map();let known={database:copy(before),revision:1},server=copy(before),revision=1;
 w.SchoolAutoSync={waitForLocalWrites430:async()=>{},checkpoint316:async(database,rev)=>{known={database:copy(database),revision:rev};return {journalCommitted317:false};}};
 const send=async(_endpoint,packet)=>{
  if(packet.action==='health')return {ok:true,schoolId};
  if(packet.action==='sync_status')return {ok:true,schoolId,operations:packet.operationIds.map(id=>receipts.get(id)||{operationId:id,status:'NotFound'})};
  if(packet.action==='sync_pull'){assert(snapshots.has(packet.after));return {ok:true,schoolId,deltaFrom:packet.after,revision,serverRevision:revision,changes:D.diff(snapshots.get(packet.after),server),hasMore:false};}
  assert.equal(packet.action,'sync_push');const acknowledgedOperationIds=[],operations=[],rejectedOperations=[];
  for(const op of packet.operations){sent.push(copy(op));const old=receipts.get(op.operationId);if(old)assert.equal(old.payloadHash,op.payloadHash);
   if(old?.status==='Applied'){acknowledgedOperationIds.push(op.operationId);operations.push({operationId:op.operationId,status:'Applied',serverRevision:old.revision});continue;}
   const tx=op.payload.transactionId;let logical=[op];if(tx){const parts=pending.get(tx)||[];assert(!parts.some(part=>part.operationId===op.operationId));parts.push(copy(op));pending.set(tx,parts);if(!op.payload.commit){const prepared={operationId:op.operationId,payloadHash:op.payloadHash,status:'Prepared',phase:'Prepared',revision:++revision};receipts.set(op.operationId,prepared);snapshots.set(revision,copy(server));operations.push({operationId:op.operationId,status:'Prepared',serverRevision:revision});continue;}assert.equal(parts.length,op.payload.partCount);logical=parts;}
   const changes=reassemble(logical),rejected=rejectHistorical&&changes.some(witness);
   if(rejected){for(const part of logical){const row={operationId:part.operationId,payloadHash:part.payloadHash,status:'Failed',phase:'Failed',revision:0,errorCode:'BUSINESS_RULE_REJECTED',message:'Synthetic historical import requires correction',retryable:false};receipts.set(part.operationId,row);rejectedOperations.push(row);}continue;}
   server=D.apply(server,changes);revision++;snapshots.set(revision,copy(server));for(const part of logical){receipts.set(part.operationId,{operationId:part.operationId,payloadHash:part.payloadHash,status:'Applied',phase:'Applied',revision});if(packet.operations.some(requested=>requested.operationId===part.operationId)){acknowledgedOperationIds.push(part.operationId);operations.push({operationId:part.operationId,status:'Applied',serverRevision:revision});}}
  }
  return {ok:true,schoolId,serverRevision:revision,acknowledgedOperationIds,operations,rejectedOperations};
 };
 return {...f,sent,receipts,run:()=>w.SchoolSyncAck317.request(endpoint,{action:'sync',schoolId,database:w.db},known,send,{wait:async()=>{}}),server:()=>server,revision:()=>revision};
}
test('a rejected historical import preserves its immutable issue while independent existing-pupil invoices continue',async()=>{
 const before=F.fixture(),f=coordinator(before,{rejectHistorical:true}),plan=C.prepare(before,before.users[0],F.request({names:['Synthetic pupil1'],commandId:'HIST452-SYNC-REJECTED001'}));f.w.db=plan.after;
 const student=before.students.find(row=>row.name==='Synthetic pupil2');assert(student);f.w.db.invoices.push({id:'HIST452-INDEPENDENT-INVOICE1',studentId:student.id,yearId:before.settings.academicYearId,total:40});
 const out=await f.run();assert.equal(out.partial,true);assert.equal(out.rejectedCount,1);assert(f.server().invoices.some(row=>row.id==='HIST452-INDEPENDENT-INVOICE1'));assert.deepEqual(f.server().grades,before.grades);assert.deepEqual(f.server().academicHistory,before.academicHistory);assert.deepEqual(f.server().years,before.years);
 const rejected=f.w.db._localSyncAck317.operations.find(op=>op.status==='Rejected');assert(rejected);const original=copy(rejected),firstSent=copy(f.sent),count=f.sent.length;
 f.w.db.invoices.push({id:'HIST452-INDEPENDENT-INVOICE2',studentId:student.id,yearId:before.settings.academicYearId,total:50});const next=await f.run();assert.equal(next.partial,true);assert.equal(next.rejectedCount,1);assert(f.server().invoices.some(row=>row.id==='HIST452-INDEPENDENT-INVOICE2'));
 const newWire=f.sent.slice(count);assert(newWire.length>0);assert(newWire.every(op=>!firstSent.some(prior=>prior.operationId===op.operationId)));const retained=f.w.db._localSyncAck317.operations.find(op=>op.operationId===original.operationId);assert.equal(retained.status,'Rejected');assert.equal(retained.payloadJson,original.payloadJson);assert.equal(retained.payloadHash,original.payloadHash);assert(!next.acknowledgedOperationIds.includes(original.operationId));
});
test('Applied historical ACKs are not retransmitted or duplicated and a later semester sends only its new command',async()=>{
 const before=F.fixture(),f=coordinator(before),first=C.prepare(before,before.users[0],F.request({names:['Synthetic pupil1'],commandId:'HIST452-SYNC-ACK-FIRST01'}));f.w.db=first.after;
 assert.equal((await f.run()).partial,false);const firstWire=copy(f.sent),revision=f.revision(),count=f.sent.length,ids=new Set(firstWire.map(op=>op.operationId));assert(firstWire.length);assert(f.w.db._localSyncAck317.operations.every(op=>op.status==='Acknowledged'));
 await f.run();assert.equal(f.sent.length,count);assert.equal(f.revision(),revision);assert.equal(f.server().v12.operationLedger.filter(row=>row.id===first.receipt.id).length,1);
 const second=C.prepare(f.w.db,f.w.db.users[0],F.request({yearId:first.receipt.yearId,term:2,names:['Synthetic pupil1'],commandId:'HIST452-SYNC-ACK-SECOND1'}));f.w.db=second.after;assert.equal((await f.run()).partial,false);
 const secondWire=f.sent.slice(count);assert(secondWire.length);assert(secondWire.every(op=>!ids.has(op.operationId)));const commands=reassemble(secondWire).filter(witness).map(change=>change.after.id);assert.deepEqual(commands,[second.receipt.id]);assert.equal(f.server().grades.filter(row=>String(row.yearId)===String(first.receipt.yearId)).length,2);
 const lastCount=f.sent.length,lastRevision=f.revision();await f.run();assert.equal(f.sent.length,lastCount);assert.equal(f.revision(),lastRevision);for(const command of [first.receipt.id,second.receipt.id])assert.equal(f.server().v12.operationLedger.filter(row=>row.id===command).length,1);
});
