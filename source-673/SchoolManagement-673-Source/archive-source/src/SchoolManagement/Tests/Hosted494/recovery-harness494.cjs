'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('node:crypto');
const H=require('./isolated-login-harness494.cjs'),{raw,clone,school,endpoint,installation,password,manager,payload}=H;
const legacyEntry=fs.readFileSync(process.env.LEGACY_ENTRY494_SOURCE||path.resolve(__dirname,'../../artifacts/Update494/BeforeAll/Resources/Raw/entry-workspace.js'),'utf8');
function loadProtocols(h,{ack=false}={}){
 const w=h.w;w.document=h.doc;w.crypto=webcrypto;w.__v113SessionPassword=password;w.SchoolOfflineData.installationId=()=>installation;
 const originalSave=w.v139NativeSaveJson;w.v139NativeSaveJson=json=>originalSave(h.api.prepareLocalJson(json));
 const context={window:w,document:h.doc,TextEncoder,TextDecoder,Uint8Array,structuredClone,console,URL,setTimeout,clearTimeout,CustomEvent:w.CustomEvent};
 for(const file of ['sync-profile-core.js','reliable-sync.js','operation-sync250.js',...(ack?['sync-ack317.js']:[])])vm.runInNewContext(fs.readFileSync(path.join(raw,file),'utf8'),context,{filename:'actual-'+file});
 if(ack)vm.runInNewContext(fs.readFileSync(path.join(raw,'operation-batch305.js'),'utf8'),context,{filename:'actual-operation-batch305.js'});
 return h;
}
function server(h,options={}){
 const calls=[],receipts=new Map(),changes=[];let database=clone(options.database||payload()),revision=7;
 const full=()=>({ok:true,schoolId:school,revision,database:clone(database),user:clone(manager),accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,scoped:false,managerCredential375Version:1,managerCredential375:'',passwordOnlyLogin461Version:0});
 const request=async(url,body)=>{
  assert.equal(url,endpoint,'only synthetic endpoint is accepted');calls.push(clone(body));
  if(body.action==='health')return{ok:true,runtime:'ASP.NET Core',status:'READY',storageWritable:true,operationDeltaVersion:1,syncAckVersion:317};
  assert.equal(body.schoolId,school);assert.equal(body.username,manager.username);assert.equal(body.password,password);assert.equal(body.installationId,installation);assert.equal(body.managerCredential375,'MG375-'+'b'.repeat(64));
  if(body.action==='pull'){await options.beforePull?.(h);const out=full();return options.pullReply?options.pullReply(out,h):out;}
  if(body.action==='ping')return{ok:true,schoolId:school,revision};
  if(body.action==='sync_status')return{ok:true,schoolId:school,operations:body.operationIds.map(id=>receipts.has(id)?{...receipts.get(id),status:'Applied',phase:'Applied',revision:receipts.get(id).serverRevision}:{operationId:id,status:'NotFound'})};
  if(body.action==='sync_push'){
   const outcomes=[];
   for(const op of body.operations){
    const actual=createHash('sha256').update(op.payloadJson).digest('hex');assert.equal(actual,op.payloadHash,'actual immutable payload hash must match');
    const prior=receipts.get(op.operationId);if(prior){assert.equal(prior.payloadHash,op.payloadHash);outcomes.push({...prior,alreadyApplied:true});continue;}
    assert.equal(op.baseRevision,revision);database=h.w.SchoolDelta250.apply(database,op.payload.changes);revision++;changes.push({revision,changes:clone(op.payload.changes)});
    const receipt={operationId:op.operationId,payloadHash:op.payloadHash,status:'Applied',serverRevision:revision,alreadyApplied:false};receipts.set(op.operationId,receipt);outcomes.push(receipt);
   }
   return{ok:true,schoolId:school,revision,serverRevision:revision,acknowledgedOperationIds:outcomes.map(x=>x.operationId),operations:outcomes,rejectedOperations:[]};
  }
  if(body.action==='sync_pull')return{ok:true,schoolId:school,deltaFrom:body.after,revision,serverRevision:revision,changes:changes.filter(x=>x.revision>body.after).flatMap(x=>x.changes),hasMore:false};
  throw Error('Unexpected synthetic action '+body.action);
 };
 h.w.SchoolFastHealth={check:()=>request(endpoint,{action:'health'})};
 h.transport((action,body)=>h.w.SchoolOperationSync250.request(endpoint,{...body,action,schoolId:school,deviceId:installation,installationId:installation,username:manager.username,password},request));
 return{request,calls,receipts,get database(){return clone(database);},get revision(){return revision;},full};
}
async function legacyMounted(options={}){
 const login=await H.isolatedLogin({entrySource:legacyEntry,...options.login});const h=loadProtocols(H.mountedAuto(login.mounted),options);assert.equal(h.api.baseline(),null);return{h,login,s:server(h,options)};
}
module.exports={...H,loadProtocols,server,legacyMounted};
