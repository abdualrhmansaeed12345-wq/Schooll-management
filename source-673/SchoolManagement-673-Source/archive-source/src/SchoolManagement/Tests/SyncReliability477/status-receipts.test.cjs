'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),D=require('../../Resources/Raw/operation-delta250.js');
const source=fs.readFileSync(process.env.SCHOOL_ACK477_SOURCE||path.join(root,'Resources/Raw/sync-ack317.js'),'utf8'),copy=x=>structuredClone(x);
function harness({count=2,failSave=0}={}){
 const user={id:'SYNTHETIC-ADMIN477'},schoolId='SCH-RECEIPT477',endpoint='https://fixture.invalid/api/sync',writes=[];
 const ops=Array.from({length:count},(_,i)=>{const payload={changes:[{path:['years',{id:'YEAR477-'+i},'name'],beforeExists:true,before:'Old',afterExists:true,after:'Updated'}]},payloadJson=JSON.stringify(payload);return{operationId:'OP477-'+i,entityType:'years',entityId:'YEAR477-'+i,action:'Update',payload,payloadJson,payloadHash:crypto.createHash('sha256').update(payloadJson).digest('hex'),createdAt:'2026-11-02T00:00:00Z',baseRevision:1,status:'RetryWaiting',retryCount:1,receivedByServer:null};});
 const journal={version:1,endpoint,schoolId,userId:user.id,operations:ops,groups:ops.map(o=>({operationIds:[o.operationId],kind:'data',completed:false,changes:o.payload.changes}))},db={settings:{schoolCode:schoolId},_localSyncAck317:journal};let saves=0;
 const w={db,currentUser:user,crypto:crypto.webcrypto,SchoolDelta250:D,localStorage:{setItem:(_k,value)=>{if(++saves===failSave)throw Error('Synthetic local storage unavailable');writes.push(JSON.parse(value));}}};
 vm.runInNewContext(source,{window:w,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout},{filename:'sync-ack317.js'});
 const applied=op=>({operationId:op.operationId,status:'Applied',phase:'Applied',revision:2,payloadHash:op.payloadHash});
 return{w,db,ops,journal,writes,applied,originals:copy(ops.map(w.SchoolSyncAck317.wireOperation)),run:rows=>w.SchoolSyncAck317.statusCheck(journal,ops,async()=>({ok:true,schoolId,operations:rows}))};
}
test('complete matching receipts commit recovery before ACK without completing the business group',async()=>{
 const h=harness();await h.run(h.ops.map(h.applied));assert.equal(h.writes.length,2);assert(h.writes[0]._localSyncAck317.operations.every(o=>o.status==='AppliedButAckLost'));assert(h.writes[1]._localSyncAck317.operations.every(o=>o.status==='Acknowledged'));assert(h.journal.groups.every(g=>!g.completed));assert.deepEqual(copy(h.ops.map(h.w.SchoolSyncAck317.wireOperation)),h.originals);
});
for(const phase of [undefined,'','PreparedButNotCommitted','Failed'])test('an Applied label with unverified phase never acknowledges '+String(phase),async()=>{
 const h=harness(),rows=h.ops.map(h.applied);if(phase===undefined)delete rows[1].phase;else rows[1].phase=phase;const before=JSON.stringify(h.journal);
 await assert.rejects(h.run(rows));assert.equal(JSON.stringify(h.journal),before);assert.equal(h.writes.length,0);
});
for(const variant of ['missing','duplicate','foreign','invalid-hash','zero-revision','fractional-revision','not-array'])test('invalid status page leaves every original untouched: '+variant,async()=>{
 const h=harness();let rows=h.ops.map(h.applied);
 if(variant==='missing')rows.pop();if(variant==='duplicate')rows.push(copy(rows[0]));if(variant==='foreign')rows[1].operationId='OP-OTHER477';if(variant==='invalid-hash')rows[1].payloadHash='0'.repeat(64);if(variant==='zero-revision')rows[1].revision=0;if(variant==='fractional-revision')rows[1].revision=2.5;if(variant==='not-array')rows={};
 const before=JSON.stringify(h.journal);await assert.rejects(h.run(rows));assert.equal(JSON.stringify(h.journal),before);assert.equal(h.writes.length,0);
});
test('Prepared, missing-server and terminal rejection states stay distinct from final ACK',async()=>{
 const h=harness({count:5}),rows=h.ops.map(h.applied);rows[1].phase='Prepared';rows[1].revision=1;rows[2]={operationId:h.ops[2].operationId,status:'NotFound'};rows[3]={...rows[3],status:'Failed',phase:'Failed',revision:0,retryable:false,errorCode:'BUSINESS_RULE_REJECTED',message:'Synthetic validation rejection'};rows[4]={...rows[4],status:'Failed',phase:'Failed',revision:0,retryable:false,errorCode:'OPERATION_CONFLICT',message:'Synthetic concurrent change'};
 await h.run(rows);assert.deepEqual(h.ops.map(o=>o.status),['Acknowledged','RetryWaiting','RetryWaiting','Rejected','Conflict']);assert(h.journal.groups.every(g=>!g.completed));assert.deepEqual(copy(h.ops.map(h.w.SchoolSyncAck317.wireOperation)),h.originals);
});
test('a rejection receipt for other content cannot block or acknowledge this original',async()=>{
 const h=harness(),rows=h.ops.map(h.applied);rows[1]={...rows[1],status:'Failed',phase:'Failed',revision:0,retryable:false,errorCode:'BUSINESS_RULE_REJECTED',payloadHash:'f'.repeat(64)};const before=JSON.stringify(h.journal);await assert.rejects(h.run(rows));assert.equal(JSON.stringify(h.journal),before);assert.equal(h.writes.length,0);
});
test('failed final local checkpoint preserves recoverable receipts, original payloads and unfinished groups',async()=>{
 const h=harness({failSave:2});await assert.rejects(h.run(h.ops.map(h.applied)),e=>e.localSave327===true);assert(h.ops.every(o=>o.status==='AppliedButAckLost'&&!o.acknowledgedAt));assert(h.journal.groups.every(g=>!g.completed));assert.deepEqual(copy(h.ops.map(h.w.SchoolSyncAck317.wireOperation)),h.originals);assert.equal(h.writes.length,1);
});
test('a late status response cannot mutate the replacement workspace or departed journal',async()=>{
 const h=harness(),before=JSON.stringify(h.journal);let release;const pending=h.w.SchoolSyncAck317.statusCheck(h.journal,h.ops,()=>new Promise(r=>release=r));h.w.db={settings:{schoolCode:'SCH-OTHER477'}};const replacement=JSON.stringify(h.w.db);release({ok:true,schoolId:h.journal.schoolId,operations:h.ops.map(h.applied)});await assert.rejects(pending,e=>e.code==='SESSION_CHANGED');assert.equal(JSON.stringify(h.journal),before);assert.equal(JSON.stringify(h.w.db),replacement);assert.equal(h.writes.length,0);
});
