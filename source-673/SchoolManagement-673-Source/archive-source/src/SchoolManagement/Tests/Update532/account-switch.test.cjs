'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {harness,copy}=require('../AutoSync493/harness.cjs');
function checkpointFixture(){
 const h=harness({native:true,desktop:false}),w=h.w,old=copy(w.db),known=h.api.baseline();
 w.db._localSync302={endpoint:w.db.settings.syncUrl,schoolId:w.db.settings.schoolCode,revision:1,signature:known.signature,baseDatabase:old,changes:[]};
 w.db.students.push({id:'ACCEPTED532',name:'Server acknowledged pupil'});w.db.v12.tenant.revision=2;
 h.rememberLogin(copy(w.db),2);
 w.db._localSyncAck317={version:1,operations:[{operationId:'KEEP-ACK532',status:'Acknowledged',payloadHash:'a'.repeat(64),serverRevision:2},{operationId:'KEEP-REJECT532',status:'Rejected',payloadHash:'b'.repeat(64)}],groups:[]};
 return h;
}
test('logout followed by a second account mount retains the latest acknowledged base and exact outbox',()=>{
 const h=checkpointFixture(),w=h.w,original=JSON.stringify(w.db._localSyncAck317);w.currentUser=null;
 const saved=JSON.parse(h.api.prepareLocalJson(JSON.stringify(w.db)));
 assert.equal(saved._localSync302.revision,2);assert.equal(saved._localSync302.baseDatabase.students[0].id,'ACCEPTED532');
 assert.equal(JSON.stringify(saved._localSyncAck317),original);assert.deepEqual(h.w.SchoolDelta250.diff(saved._localSync302.baseDatabase,saved).filter(c=>c.path[0]==='students'),[]);
});
test('native worker checkpoint also uses that exact base while logged out',async()=>{
 const h=checkpointFixture(),w=h.w;w.currentUser=null;
 vm.runInNewContext(w.__schoolBackgroundSignatureSource367,{globalThis:w});let input;
 w.SchoolBackgroundSync349={planningAvailable368:()=>true,localPacketCurrent403:()=>true,packet370:async value=>{input=value;return{proof:w.SchoolSignatureWorker367(value.database)};}};
 assert.equal(await h.api.prepareLocalDatabase403(w.db,w.__schoolNativeSaveGeneration,()=>true),true);
 assert.equal(input.known.revision,2);assert.equal(input.known.database.students[0].id,'ACCEPTED532');
});
test('a scoped parent or account workspace cannot adopt the manager baseline during its own checkpoint',()=>{
 const h=checkpointFixture(),w=h.w;w.currentUser=null;w.db.v12.scopedBootstrap=true;const json=JSON.stringify(w.db);
 assert.equal(h.api.prepareLocalJson(json),json);w.db.v12.scopedBootstrap=false;w.__workspaceAccount495='parent532';assert.equal(h.api.prepareLocalJson(JSON.stringify(w.db)),JSON.stringify(w.db));
});
test('same school on a different database object never reuses a cached base from the previous workspace',()=>{
 const h=checkpointFixture(),w=h.w;w.db=copy(w.db);delete w.db._localSync302;h.storage.clear();assert.equal(h.api.baseline(),null);
});
