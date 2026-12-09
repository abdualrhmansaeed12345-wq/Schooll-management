'use strict';
// Uses only the isolated PostgreSQL/API fixture prepared for SyncRepair461.
// Never points to the configured school endpoint or an installed school's data.
const {test,before}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const api='http://127.0.0.1:51461/api/sync',bootstrap='SYNTHETIC-461-BOOTSTRAP-ONLY',token='SYNTHETIC-461-TOKEN',deviceId='SYNTHETIC-REPAIR-DEVICE',schoolId=process.env.SCHOOL_REPAIR_FIXTURE_ID||'SCH-REPAIR'+crypto.randomBytes(4).toString('hex').toUpperCase();
if(!/^SCH-REPAIR[A-Z0-9]+$/.test(schoolId))throw Error('A synthetic repair school identity is required');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),copy=x=>structuredClone(x),canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const credentials={schoolId,username:'qaadmin',password:'Synthetic-461-Password',token,deviceId},teacher={...credentials,username:'qateacher',password:'Synthetic-461-Teacher'};
async function call(packet,auth=credentials){const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...auth,...packet})});const data=await response.json();return {http:response.status,...data};}
function wire(changes,{baseRevision=1,part,entityType='settings'}={}){
 const payload={changes,...part},payloadJson=JSON.stringify(canonical(payload));
 return {operationId:'OP-'+crypto.randomUUID(),entityType,entityId:'',action:'Update',payload,payloadJson,payloadHash:sha(payloadJson),createdAt:new Date().toISOString(),baseRevision};
}
function change(before,after){return {path:['settings','schoolName'],beforeExists:true,before,afterExists:true,after};}
function review(operations,mode='cancel',reviewRevision=1){return {action:'sync_retire461',repairId:crypto.randomUUID(),mode,reason:'Synthetic reviewed cancellation with full originals',reviewRevision,originalDeviceId:deviceId,groups:[{kind:'data',operationIds:operations.map(o=>o.operationId)}],operations};}
let rejected,retirement,applied,appliedRevision;
before(async()=>{
 const doc={settings:{schoolCode:schoolId,schoolName:'Synthetic school',academicYearId:'Y-461',workspaceOfficialAuthenticated:true},users:[
  {id:'admin461',username:'qaadmin',password:'Synthetic-461-Password',role:'admin',isFullAdmin:true,active:true},
  {id:'teacher461',username:'qateacher',password:'Synthetic-461-Teacher',role:'teacher',staffId:'staff461',active:true},
  {id:'manager461',username:'qamanager',password:'Synthetic-461-Manager',role:'manager',active:true}
 ],staff:[{id:'staff461',name:'Synthetic staff',active:true}],students:[],classes:[],v12:{tenant:{schoolId,registered:true,revision:1},years:[{id:'Y-461',start:'2026-01-01',end:'2026-12-31',active:true}],notifications:[]}};
 const exported={format:'school-ack317-export337',meta:{schoolId,revision:1,tokenHash:sha(token)},database:doc,operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]};
 const response=await fetch('http://127.0.0.1:51461/api/internal/native-import',{method:'POST',headers:{'Content-Type':'application/json','X-Bootstrap-Key':bootstrap},body:JSON.stringify(exported)}),result=await response.json();
 assert.equal(response.ok,true,JSON.stringify(result));
 const health=await call({action:'health'});assert.equal(health.rejectedRepair461Version,1);
 rejected=wire([change('Wrong prior value','Rejected stale proposal')]);const pushed=await call({action:'sync_push',operations:[rejected]});
 assert.equal(pushed.ok,true);assert.equal(pushed.rejectedOperations.length,1);assert.equal(pushed.acknowledgedOperationIds.length,0);
 const status=await call({action:'sync_status',operationIds:[rejected.operationId]});assert.equal(status.operations[0].phase,'Failed');assert.equal(status.operations[0].revision,0);assert.equal(status.operations[0].payloadHash,rejected.payloadHash);
});
test('teacher cannot retire an original even with its exact payload',async()=>{
 for(const auth of [teacher]){const result=await call(review([rejected]),auth);assert.equal(result.http,403);assert.equal(result.errorCode||result.code,'SYSTEM_ADMIN_REQUIRED');}
});
test('same ID with changed payload, wrong original device or stale server revision cannot be retired',async()=>{
 const modified=copy(rejected);modified.payload.changes[0].after='Different body';modified.payloadJson=JSON.stringify(canonical(modified.payload));modified.payloadHash=sha(modified.payloadJson);
 for(const [packet,code]of [[review([modified]),'REPAIR_IDENTITY_MISMATCH'],[{...review([rejected]),originalDeviceId:'ANOTHER-DEVICE'},'REPAIR_IDENTITY_MISMATCH'],[review([rejected],'cancel',0),'REPAIR_SERVER_CHANGED']]){
  const result=await call(packet);assert.equal(result.http,409);assert.equal(result.errorCode||result.code,code);
 }
});
test('terminal Failed0 retirement is durable, auditable, school-scoped, and does not advance the business revision',async()=>{
 retirement=review([rejected]);const result=await call(retirement);assert.equal(result.ok,true);assert.equal(result.retirementVersion461,1);assert.equal(result.schoolId,schoolId);assert.equal(result.serverRevision,1);
 assert.equal(result.operations[0].status,'Failed');assert.equal(result.operations[0].phase,'Failed');assert.equal(result.operations[0].revision,0);assert.equal(result.operations[0].errorCode,'OPERATION_RETIRED461');assert.equal(result.operations[0].payloadHash,rejected.payloadHash);
 const status=await call({action:'sync_status',operationIds:[rejected.operationId]});assert.equal(status.operations[0].errorCode,'OPERATION_RETIRED461');assert.equal(status.operations[0].revision,0);
 const pulled=await call({action:'sync_pull',after:1});assert.equal(pulled.revision,1);assert.deepEqual(pulled.changes,[]);
 const different=await call({...retirement,schoolId:'SCH-REPAIRCD'});assert.equal(different.ok,false);assert.equal(different.http,403);
});
test('lost retirement response repeats the exact decision and cannot reuse its identity for a different reason',async()=>{
 const repeated=await call(retirement);assert.equal(repeated.ok,true);assert.equal(repeated.repairId,retirement.repairId);assert.equal(repeated.serverRevision,1);
 const changed=await call({...retirement,reason:'Another synthetic reason'});assert.equal(changed.http,409);assert.equal(changed.errorCode||changed.code,'REPAIR_ID_REUSED');
});
test('old backup replays of retired originals remain Failed with the tombstone and preserve the server revision',async()=>{
 for(let count=0;count<2;count++){const response=await call({action:'sync_push',operations:[rejected]});assert.equal(response.rejectedOperations[0].errorCode,'OPERATION_RETIRED461');assert.equal(response.acknowledgedOperationIds.length,0);assert.equal(response.serverRevision,1);}
 const status=await call({action:'sync_status',operationIds:[rejected.operationId]});assert.equal(status.operations[0].errorCode,'OPERATION_RETIRED461');assert.equal(JSON.parse(status.operations[0].message).repairId,retirement.repairId);
});
test('read-only recovery returns exact original wire/group decision to the owner and denies a teacher',async()=>{
 const result=await call({action:'sync_repair_status461',repairId:retirement.repairId});assert.equal(result.ok,true);assert.equal(result.request.operations[0].payloadJson,rejected.payloadJson);assert.equal(result.request.operations[0].payloadHash,rejected.payloadHash);assert.equal(result.result.repairId,retirement.repairId);
 const denied=await call({action:'sync_repair_status461',repairId:retirement.repairId},teacher);assert.equal(denied.http,403);assert.equal(denied.errorCode||denied.code,'SYSTEM_ADMIN_REQUIRED');
});
test('genuine corrected setting uses a new original and is applied through the ordinary domain guard',async()=>{
 applied=wire([change('Synthetic school','Corrected school')]);const response=await call({action:'sync_push',operations:[applied]});
 assert.equal(response.rejectedOperations.length,0,JSON.stringify(response.rejectedOperations));assert.deepEqual(response.acknowledgedOperationIds,[applied.operationId]);
 appliedRevision=response.operations[0].serverRevision;assert.equal(response.operations[0].status,'Applied');assert.equal(appliedRevision,2);
 const pulled=await call({action:'sync_pull',after:1});assert.equal(pulled.revision,2);assert.ok(pulled.changes.some(c=>JSON.stringify(c.path)==='["settings","schoolName"]'&&c.after==='Corrected school'));
});
test('restored old outbox with an Applied original gets the same ACK once, without a second revision or effect',async()=>{
 assert.equal(appliedRevision,2);
 const oldBackupOriginal=JSON.parse(JSON.stringify(applied)),status=await call({action:'sync_status',operationIds:[oldBackupOriginal.operationId]});
 assert.equal(status.operations[0].phase,'Applied');assert.equal(status.operations[0].payloadHash,oldBackupOriginal.payloadHash);assert.equal(status.operations[0].revision,appliedRevision);
 const replay=await call({action:'sync_push',operations:[oldBackupOriginal]});assert.equal(replay.operations[0].alreadyApplied,true);assert.equal(replay.operations[0].serverRevision,appliedRevision);assert.equal(replay.serverRevision,appliedRevision);
 const pull=await call({action:'sync_pull',after:appliedRevision});assert.equal(pull.revision,appliedRevision);assert.deepEqual(pull.changes,[]);
 const retired=await call(review([applied],'cancel',appliedRevision));assert.equal(retired.http,409);assert.equal(retired.errorCode||retired.code,'REPAIR_EFFECT_UNRESOLVED');
});
test('complete multipart group with Prepared parts and a rejected final original remains protected',async()=>{
 const transactionId='TX-'+crypto.randomUUID(),first=wire([change('Corrected school','Prepared proposal')],{baseRevision:2,part:{transactionId,partIndex:0,partCount:2,step:'Data',commit:false}}),final=wire([change('Wrong final prior','Another proposal')],{baseRevision:2,part:{transactionId,partIndex:1,partCount:2,step:'Data',commit:true}});
 const a=await call({action:'sync_push',operations:[first]});assert.equal(a.operations[0].status,'Prepared');assert.equal(a.operations[0].serverRevision,3);
 const b=await call({action:'sync_push',operations:[final]});assert.equal(b.rejectedOperations.length,1);assert.equal(b.serverRevision,3);
 const denied=await call(review([first,final],'cancel',3));assert.equal(denied.http,409);assert.equal(denied.errorCode||denied.code,'REPAIR_EFFECT_UNRESOLVED');
 const missing=await call(review([final],'cancel',3));assert.equal(missing.http,409);assert.equal(missing.errorCode||missing.code,'MISSING_TRANSACTION_PARTS');
 const statuses=await call({action:'sync_status',operationIds:[first.operationId,final.operationId]});assert.equal(statuses.operations.find(o=>o.operationId===first.operationId).phase,'Prepared');assert.equal(statuses.operations.find(o=>o.operationId===final.operationId).phase,'Failed');
 const pull=await call({action:'sync_pull',after:2});assert.equal(pull.revision,3);assert.deepEqual(pull.changes,[]);
});
