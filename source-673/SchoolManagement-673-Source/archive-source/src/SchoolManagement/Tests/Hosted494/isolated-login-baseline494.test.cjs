'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {isolatedLogin,mountedAuto,payload,manager,school,endpoint,installation,password,operation,clone}=require('./isolated-login-harness494.cjs');
test('fresh full-manager isolated login persists its authenticated revision as an acknowledged baseline',async()=>{
 const login=await isolatedLogin(),h=mountedAuto(login.mounted);
 assert.equal(login.http.length,1);assert.equal(h.w.db.v12.tenant.revision,7);assert.equal(h.w.db.settings.managerCredential375.installationId,installation);
 const base=h.api.baseline();assert.ok(base,'authenticated bootstrap is lost at isolated mount: no baseline exists');assert.equal(base.revision,7);assert.equal(base.database.settings.schoolCode,school);
});
test('fresh manager can reach immutable operation protocol after successful isolated login',async()=>{
 const login=await isolatedLogin(),h=mountedAuto(login.mounted);let ackReached=0,rawCalls=0;
 h.w.SchoolFastHealth={check:async()=>({ok:true,operationDeltaVersion:1,syncAckVersion:317})};
 h.w.SchoolSyncAck317.request=async(ep,body,known)=>{ackReached++;assert.equal(ep,endpoint);assert.equal(known.revision,7);assert.equal(known.database.settings.schoolCode,school);return{ok:true,schoolId:school,revision:7,database:clone(known.database)};};
 vm.runInNewContext(operation,{window:h.w,TextEncoder,console},{filename:'actual-operation-sync250.js'});
 await assert.doesNotReject(h.w.SchoolOperationSync250.request(endpoint,{action:'sync',schoolId:school,username:manager.username,password,database:clone(h.w.db)},async()=>{rawCalls++;throw Error('No real HTTP permitted');}));
 assert.equal(ackReached,1);assert.equal(rawCalls,0);
});
test('returning cached workspace keeps every original operation and does not adopt fresh remote data',async()=>{
 const previous=payload();previous.settings.syncUrl=endpoint;previous.settings.offlineAccount={schoolId:school,username:manager.username,userId:manager.id,installationId:installation};previous._localSyncAck317={operations:[{operationId:'ORIGINAL',payloadHash:'f'.repeat(64),status:'Pending',payload:{value:'unchanged'}}]};previous.students=[{id:'LOCAL',name:'Synthetic unsent row'}];
 const result=await isolatedLogin({previous,localAccepted:true});assert.equal(result.http.length,0);assert.equal(JSON.stringify(result.mounted),JSON.stringify(previous));assert.equal(result.transfer.cacheHash,'synthetic-exact-hash');
});
test('wrong-school or missing manager authorization cannot seed or mount a baseline',async()=>{
 for(const response of[{schoolId:'SCH-WRONGW'},{syncAuthorized:false},{managerCredential375:''}])await assert.rejects(isolatedLogin({response}));
});
test('normal authenticated login path does establish a baseline from the same synthetic bootstrap',async()=>{
 const login=await isolatedLogin(),h=mountedAuto(login.mounted);h.api.rememberLogin(payload(),7,{endpoint,schoolId:school});assert.equal(h.api.baseline().revision,7);assert.equal(h.api.baseline().database.settings.schoolCode,school);
});
