'use strict';
// Real repair workflow, coordinator, delta, merge and local business guards.
// Only the authenticated network and the native durable-store boundary are fake.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const F=require('../StaffSync509/fixture.cjs'),D=F.D,copy=value=>structuredClone(value);
async function fixture(options={}){
 const context=F.nativeRules().context,storage=new Map(),disk=[],userWrites=[],events=[],listeners=new Map(),timers=new Map();
 const endpoint='https://repair513.invalid/api/sync',base=F.fixture(),schoolId=base.settings.schoolCode;
 base.settings.syncUrl=endpoint;base.v12.tenant={...base.v12.tenant,registered:true,revision:1};
 base.periodTimes=[{id:1,period:1,start:'07:15',end:'07:55'},{id:2,period:2,start:'07:55',end:'08:35'}];
 const local=copy(base);local.periodTimes={...copy(base.periodTimes),primary:[{id:1,period:1,start:'08:00',end:'08:45'}],upper:[]};
 const user=local.users[0];let serial=0,sequence=0,calls=0,revision=1,current=copy(base);
 const html=require('../ProfileEdits512/fixture.cjs').dom(),document=html.document;document.hidden=false;
 document.addEventListener=(name,fn)=>{const rows=listeners.get(name)||[];rows.push(fn);listeners.set(name,rows);};
 document.dispatchEvent=event=>{events.push(event.type);for(const fn of listeners.get(event.type)||[])fn(event);return true;};
 Object.assign(context,{document,db:local,currentUser:user,crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,structuredClone,console,Date,performance,queueMicrotask,navigator:{onLine:true},addEventListener(){},CustomEvent:class{constructor(type,options={}){this.type=type;this.detail=options.detail;}},setTimeout:(fn,ms)=>{const id=++serial;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),setInterval:()=>0,clearInterval(){},__workspaceEpoch:'REPAIR-SYNTHETIC513',__schoolNativeHost:true,__schoolNativeInstallationId:'DEVICE-REPAIR513',__schoolNativeSaveGeneration:0,__schoolNativeSaveSeq:0,localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)},SchoolSyncProfileCore:{config:db=>({endpoint:db.settings.syncUrl,schoolId:db.settings.schoolCode,token:''}),schoolValid:()=>true,assertResponse:({database},cfg)=>{if(database.settings.schoolCode!==cfg.schoolId)throw Object.assign(Error('wrong school'),{code:'SCHOOL_MISMATCH'});}}});
 const load=name=>vm.runInContext(fs.readFileSync(path.join(F.root,'Resources/Raw',name+'.js'),'utf8'),context,{filename:name+'.js'});
 load('sync-merge');load('sync-conflict305-core');load('sync-issue415-core');load('admin-auto-sync');load('sync-ack317');
 const api=context.SchoolAutoSync,A=context.SchoolSyncAck317;api.rememberLogin(base,1,{endpoint,schoolId});
 const journal=await A.createJournal(endpoint,{schoolId,deviceId:context.__schoolNativeInstallationId},api.baseline(),local);local._localSyncAck317=journal;
 const receipts=new Map(),decisions=new Map();
 for(const op of journal.operations){Object.assign(op,{status:'Rejected',retryCount:1,receivedByServer:true,lastError:{code:'BUSINESS_RULE_REJECTED',message:'Synthetic period conversion rejection',retryable:false}});receipts.set(op.operationId,{operationId:op.operationId,status:'Failed',phase:'Failed',revision:0,payloadHash:op.payloadHash,errorCode:'BUSINESS_RULE_REJECTED',retryable:false});}
 const original=journal.operations[0],originalWires=copy(journal.operations.map(A.wireOperation));
 context.v139NativeSaveJson=json=>{sequence++;context.__schoolNativeSaveGeneration=sequence;context.__schoolNativeSaveSeq=sequence;context.__schoolNativeSaveDispatchedGeneration=sequence;context.__schoolNativeSavePending=true;context.__schoolNativeSaveFailed=false;disk.push(JSON.parse(api.prepareLocalJson(json)));return true;};
 context.SchoolOfflineData={committed:async()=>{calls++;await options.onCommit?.({context,local,journal,api,calls,disk});context.__schoolNativeSavePending=false;context.__schoolNativeSaveFailed=false;context.__schoolNativeSaveAck={ok:true,current:true,generation:context.__schoolNativeSaveGeneration,seq:context.__schoolNativeSaveSeq};}};
 context.saveDb=()=>{context.SchoolLocalValidation512.beforeWrite(context.db);userWrites.push(copy(context.db));return true;};
 load('local-business-rules512');load('local-validation512-core');load('local-validation512');
 async function send(packet){
  events.push(packet.action);await options.onSend?.({packet,context,journal,receipts,events});
  if(packet.action==='health')return{ok:true,rejectedRepair461Version:1,schoolManagerRepair472Version:1};
  if(packet.action==='sync_status')return{ok:true,schoolId,operations:packet.operationIds.map(id=>copy(receipts.get(id)||{operationId:id,status:'NotFound'}))};
  if(packet.action==='sync_pull')return{ok:true,schoolId,deltaFrom:packet.after,revision,serverRevision:revision,hasMore:false,changes:packet.after===revision?[]:D.diff(base,current)};
  if(packet.action==='sync_retire461'){
   const operations=packet.operations.map(op=>({operationId:op.operationId,payloadHash:op.payloadHash,status:'Failed',phase:'Failed',revision:0,errorCode:'OPERATION_RETIRED461',repairId:packet.repairId}));
   const result={ok:true,schoolId,retirementVersion461:1,repairId:packet.repairId,mode:packet.mode,reviewRevision:packet.reviewRevision,serverRevision:revision,retiredAt:'2026-11-13T00:00:00.000Z',operations};
   decisions.set(packet.repairId,{request:copy(packet),result:copy(result)});for(const row of operations)receipts.set(row.operationId,{...row,message:JSON.stringify({repairId:packet.repairId,mode:packet.mode}),retryable:false});return result;
  }
  if(packet.action==='sync_repair_status461')return{ok:true,schoolId,retirementVersion461:1,...copy(decisions.get(packet.repairId))};
  throw Error('Unexpected request '+packet.action);
 }
 return{context,document,base,local,user,journal,original,originalWires,api,A,send,disk,userWrites,events,decisions,receipts,copy,async review(){return A.reviewRejected461(original.operationId,'cancel','Synthetic cancellation of incompatible legacy conversion',send);},apply:token=>A.applyRepair461(token,{},send),async cancel(){return this.apply((await this.review()).token);},fire:name=>document.dispatchEvent(new context.CustomEvent(name)),save:()=>context.saveDb('Synthetic independent profile edit'),updateRemote(fn){fn(current);revision++;}};
}
module.exports={fixture,D,copy};
