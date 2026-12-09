'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),D=require(path.join(root,'Resources/Raw/operation-delta250.js'));
const copy=structuredClone,before490=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/before490.json'),'utf8')),wire490=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/wire490.json'),'utf8'));
function client({before=copy(before490),journal=copy(wire490.journal),endpoint=journal.endpoint,schoolId=journal.schoolId,deviceId=journal.deviceId,userId=journal.userId,after,knownRevision=0}={}){
 journal.endpoint=endpoint;journal.schoolId=schoolId;journal.deviceId=deviceId;journal.userId=userId;
 before.settings.schoolCode=schoolId;before.v12.tenant={...before.v12.tenant,schoolId,endpoint};
 const database=after||D.apply(before,journal.operations.flatMap(op=>op.payload.changes));database._localSyncAck317=journal;
 const saves=[],user=database.users.find(u=>String(u.id)===String(userId)),w={db:database,currentUser:user,crypto:crypto.webcrypto,SchoolDelta250:D,SchoolSyncMerge:require(path.join(root,'Resources/Raw/sync-merge.js')),SchoolOperationBatch305:{auditCycles348:()=>[]},navigator:{onLine:true},localStorage:{setItem(k,value){saves.push(JSON.parse(value));},getItem:()=>null},SchoolSyncProfileCore:{config:d=>({endpoint,schoolId:d.settings.schoolCode}),schoolValid:()=>true,assertResponse:(r,c)=>{if(r.schoolId&&r.schoolId!==c.schoolId)throw Error('Foreign school');}}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/sync-ack317.js'),'utf8'),{window:w,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout});
 const auth={schoolId,deviceId,installationId:deviceId,username:user?.username,userId},A=w.SchoolSyncAck317;
 return {w,A,j:journal,before,after:database,saves,auth,endpoint,D,copy,wire:()=>JSON.stringify(journal.operations.map(A.wireOperation)),request:raw=>A.request(endpoint,{...auth,action:'push',database:w.db},{database:before,revision:knownRevision},raw,{wait:async()=>{}})};
}
function simulated(h,{capability=true,failed=true,loseReply=false,statusMutate,healthMutate,pushMutate}={}){
 let applied=false,revision=0,lost=false;const calls=[];
 const failures=['تغيير هذا السجل لا يطابق القرار المتحقق: attendance','ترحيل التحضير غير مكتمل.'];
 if(failed)h.j.operations.forEach((op,i)=>Object.assign(op,{status:'Rejected',receivedByServer:true,retryCount:1,lastError:{code:'BUSINESS_RULE_REJECTED',message:failures[i],retryable:false}}));
 const request=async(_url,packet)=>{
  calls.push(copy(packet));
  if(packet.action==='health'){healthMutate?.(h);return {ok:true,runtime:'ASP.NET Core',atomicAttendanceCohort492Version:capability?1:0};}
  if(packet.action==='sync_status'){
   const out={ok:true,schoolId:h.auth.schoolId,operations:packet.operationIds.map((id,i)=>{const op=h.j.operations.find(o=>o.operationId===id);return applied?{operationId:id,status:'Applied',phase:'Applied',revision,payloadHash:op.payloadHash}:failed?{operationId:id,status:'Failed',phase:'Failed',revision:0,payloadHash:op.payloadHash,errorCode:'BUSINESS_RULE_REJECTED',message:failures[i],retryable:false}:{operationId:id,status:'NotFound'};})};return statusMutate?statusMutate(out,h):out;
  }
  if(packet.action==='sync_push'){
   if(packet.atomicAttendanceCohort492!==true)throw Error('Unexpected independent legacy write');
   applied=true;revision=1;
   const out={ok:true,schoolId:h.auth.schoolId,acknowledgedOperationIds:packet.operations.map(o=>o.operationId),operations:packet.operations.map(o=>({operationId:o.operationId,status:'Applied',serverRevision:revision,alreadyApplied:false})),serverRevision:revision,revision,rejectedOperations:[]};
   if(loseReply&&!lost){lost=true;throw Object.assign(Error('Synthetic lost reply after commit'),{code:'NETWORK_TIMEOUT',details:{retryable:true}});}
   return pushMutate?pushMutate(out,h):out;
  }
  if(packet.action==='sync_pull')return {ok:true,schoolId:h.auth.schoolId,deltaFrom:packet.after,revision,serverRevision:revision,hasMore:false,changes:applied&&packet.after===0?h.j.operations.flatMap(op=>op.payload.changes):[]};
  throw Error('Unexpected action '+packet.action);
 };
 return {request,calls,get applied(){return applied;}};
}
module.exports={client,simulated,copy,D,before490,wire490};
