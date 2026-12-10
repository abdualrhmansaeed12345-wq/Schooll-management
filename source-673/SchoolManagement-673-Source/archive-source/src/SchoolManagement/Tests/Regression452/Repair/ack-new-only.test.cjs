'use strict';
// Full current client planner and ACK coordinator. HTTP/storage boundaries are
// synthetic; this tests transport selection, not domain financial validation.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../../..'),D=require(path.join(root,'Resources/Raw/operation-delta250.js')),B=require(path.join(root,'Resources/Raw/operation-batch305.js')),copy=x=>structuredClone(x),endpoint='https://new-only452.invalid/api/sync',schoolId='SCH-NEWONLY452';
async function fixture({rejectId='',loseReply=false}={}){
 const base={settings:{schoolCode:schoolId,academicYearId:'Y452'},users:[{id:'A452',username:'admin',role:'admin'}],invoices:[],financialVouchers:[],bookDeliveries:[],grades:[],floorAssignments:[],v12:{gradeSubmissions:[],journalEntries:[],journalLines:[]}};
 let known={database:copy(base),revision:1},server=copy(base),revision=1,lost=false;const snapshots=new Map([[1,copy(base)]]),receipts=new Map(),sent=[],statuses=[],disk=[];
 const w={db:copy(base),currentUser:base.users[0],SchoolDelta250:D,SchoolOperationBatch305:B,crypto:webcrypto,navigator:{onLine:true},__schoolNativeInstallationId:'SYNTHETIC-NEWONLY452',SchoolSyncProfileCore:{config:()=>({endpoint,schoolId})},localStorage:{setItem:(_k,v)=>disk.push(JSON.parse(v))},document:{dispatchEvent(){}},CustomEvent:class{}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/sync-ack317.js'),'utf8'),{window:w,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout});
 w.SchoolAutoSync={waitForLocalWrites430:async()=>{},checkpoint316:async(database,rev)=>{known={database:copy(database),revision:rev};return {journalCommitted317:false};}};
 const send=async(_endpoint,packet)=>{
  if(packet.action==='health')return {ok:true,schoolId};
  if(packet.action==='sync_status'){statuses.push(...packet.operationIds);return {ok:true,schoolId,operations:packet.operationIds.map(id=>receipts.get(id)||{operationId:id,status:'NotFound'})};}
  if(packet.action==='sync_pull')return {ok:true,schoolId,deltaFrom:packet.after,revision,serverRevision:revision,changes:D.diff(snapshots.get(packet.after),server),hasMore:false};
  assert.equal(packet.action,'sync_push');const accepted=[],rejected=[],states=[];
  for(const op of packet.operations){sent.push(copy(op));const old=receipts.get(op.operationId);if(old)assert.equal(old.payloadHash,op.payloadHash);
   if(op.payload.changes.some(c=>c.path.some(p=>typeof p==='object'&&p?.id===rejectId))){const row={operationId:op.operationId,payloadHash:op.payloadHash,status:'Failed',phase:'Failed',revision:0,errorCode:'BUSINESS_RULE_REJECTED',message:'Synthetic record requires correction',retryable:false};receipts.set(op.operationId,row);rejected.push(row);continue;}
   let receipt=old;if(!receipt){server=D.apply(server,op.payload.changes);receipt={operationId:op.operationId,payloadHash:op.payloadHash,status:'Applied',phase:'Applied',revision:++revision};receipts.set(op.operationId,receipt);snapshots.set(revision,copy(server));}accepted.push(op.operationId);states.push({operationId:op.operationId,status:'Applied',serverRevision:receipt.revision});
  }
  if(loseReply&&!lost){lost=true;throw Object.assign(Error('Synthetic response lost after commit'),{code:'NETWORK_TIMEOUT'});}
  return {ok:true,schoolId,serverRevision:revision,acknowledgedOperationIds:accepted,operations:states,rejectedOperations:rejected};
 };
 return {w,sent,statuses,disk,receipts,run:()=>w.SchoolSyncAck317.request(endpoint,{action:'sync',schoolId,database:w.db},known,send,{wait:async()=>{}}),server:()=>server,known:()=>known};
}
const domains=[['invoices',{total:40,studentId:'S452'}],['financialVouchers',{amount:40,type:'receipt',studentId:'S452'}],['bookDeliveries',{studentId:'S452',bookId:'B452',quantity:1}],['grades',{studentId:'S452',subjectId:'SUB452',score:10}],['floorAssignments',{staffId:'T452',classIds:['C452']}]];
for(const [table,values]of domains)test('only the new '+table+' delta is sent after acknowledged history',async()=>{
 const f=await fixture();f.w.db[table].push({id:'OLD452',...values});const first=await f.run();assert.equal(first.partial,false);const old=copy(f.sent),oldIds=new Set(old.map(o=>o.operationId));assert(old.length>0);assert(f.w.db._localSyncAck317.operations.every(o=>o.status==='Acknowledged'));
 await f.run();assert.equal(f.sent.length,old.length,'No-change sync must not POST acknowledged operations');
 f.w.db[table].push({id:'NEW452',...values});const next=await f.run();assert.equal(next.partial,false);const newWire=f.sent.slice(old.length);assert(newWire.length>0);assert(newWire.every(op=>!oldIds.has(op.operationId)));assert(newWire.every(op=>op.payload.changes.every(c=>c.path.some(p=>typeof p==='object'&&p?.id==='NEW452'))));assert.equal(f.server()[table].length,2);
 const count=f.sent.length;await f.run();assert.equal(f.sent.length,count);assert.equal(f.w.db._localSyncAck317.history.filter(op=>oldIds.has(op.operationId)).length,oldIds.size,'History remains auditable');
});
test('an existing rejected record does not replay accepted records or block a later independent invoice',async()=>{
 const f=await fixture({rejectId:'REJECT452'});f.w.db.floorAssignments.push({id:'REJECT452',staffId:'T452',classIds:['C452']});f.w.db.invoices.push({id:'INV-OLD452',total:40});let out=await f.run();assert.equal(out.partial,true);assert.equal(out.rejectedCount,1);assert.equal(f.server().invoices.length,1);const first=copy(f.sent),count=first.length;
 const reject=f.w.db._localSyncAck317.operations.find(o=>o.status==='Rejected');assert(reject);f.w.db.invoices.push({id:'INV-NEW452',total:50});out=await f.run();assert.equal(out.partial,true);assert.equal(out.rejectedCount,1);assert.equal(f.server().invoices.length,2);const next=f.sent.slice(count);assert(next.length>0);assert(next.every(op=>!first.some(old=>old.operationId===op.operationId)));assert.equal(reject.status,'Rejected');assert.equal(reject.payloadHash,first.find(op=>op.operationId===reject.operationId).payloadHash);assert(!out.acknowledgedOperationIds.includes(reject.operationId),'A review issue cannot create a false green ACK');
});
test('a lost ACK is checked by original ID/hash, then later changes cannot replay the old applied effect',async()=>{
 const f=await fixture({loseReply:true});f.w.db.financialVouchers.push({id:'VOUCHER452',amount:25});await f.run();assert.equal(f.sent.length,1);assert(f.statuses.includes(f.sent[0].operationId));assert.equal(f.server().financialVouchers.length,1);const oldId=f.sent[0].operationId;
 f.w.db.invoices.push({id:'AFTER-ACK452',total:25});await f.run();assert.equal(f.sent.filter(op=>op.operationId===oldId).length,1);assert.equal(f.server().financialVouchers.length,1);assert.equal(f.server().invoices.length,1);
});
