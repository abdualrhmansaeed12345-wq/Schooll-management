'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),P=require('../ProfileEdits512/fixture.cjs'),G=require('../Update528/fixtures.cjs'),D=P.F.D;
process.env.SCHOOL_SOURCE515=path.resolve(__dirname,'../..');
const fixture=G.fixture('Tests/SaveCheckpoint515/coordinator.test.cjs',[
 ['async function environment(','async function fixture('],['base=F.fixture(),schoolId','base=options.base||F.fixture(),schoolId'],['Date,performance,queueMicrotask','Date,performance:require("node:perf_hooks").performance,queueMicrotask']
]);
async function environment(){const base=structuredClone(P.harness().data);base.v12.operationLedger.push({id:'HIST529-1',operationId:'HIST529-SAME',revision:1},{id:'HIST529-2',operationId:'HIST529-SAME',revision:2});const e=await fixture({base});e.load('student-management292-core');return e;}
test('real earlier ACK and disjoint peer edit preserve later local evidence without a false whole-school conflict',async()=>{
 const e=await environment(),{c,A,api}=e,C=c.SchoolStudentManagement292Core;
 C.updateStudent(c.db,c.currentUser,'S1',{phone:'0000000521'});assert.equal(c.saveDb('First pupil edit529'),true);const first=structuredClone(c.db),journal=await A.createJournal(e.endpoint,{schoolId:e.schoolId,deviceId:c.__schoolNativeInstallationId,username:c.currentUser.username},api.baseline(),first);c.db._localSyncAck317=journal;
 for(const op of journal.operations)Object.assign(op,{status:'Acknowledged',serverRevision:2,serverPhase:'Applied',receivedByServer:true});const wires=structuredClone(journal.operations.map(A.wireOperation));
 C.updateStudent(c.db,c.currentUser,'S1',{phone:'0000000522'});assert.equal(c.saveDb('Later pupil edit529'),true);
 const remote=structuredClone(first);C.updateStudent(remote,remote.users[0],'S2',{phone:'0000000523'});remote.v12.tenant.revision=3;
 const raw=async(_endpoint,p)=>{if(p.action==='health')return{ok:true,syncUsageMetadataVersion:1,syncPayloadFragmentVersion:1};if(p.action==='sync_pull')return{ok:true,schoolId:e.schoolId,deltaFrom:p.after,revision:3,serverRevision:3,hasMore:false,changes:p.after===3?[]:D.diff(e.base,remote)};if(p.action==='sync_status')return{ok:true,schoolId:e.schoolId,operations:p.operationIds.map(id=>{const op=journal.operations.find(o=>o.operationId===id);return{operationId:id,status:'Applied',phase:'Applied',revision:2,payloadHash:op.payloadHash};})};throw Error('Unexpected529 '+p.action);};
 await A.request(e.endpoint,{action:'sync',schoolId:e.schoolId,deviceId:c.__schoolNativeInstallationId,username:c.currentUser.username,database:first},api.baseline(),raw);
 assert.equal(c.SchoolLocalValidation512.state().reviewRequired,false);assert.equal(c.db.students.find(s=>s.id==='S1').phone,'0000000522');assert.equal(c.db.students.find(s=>s.id==='S2').phone,'0000000523');
 for(const id of ['HIST529-1','HIST529-2'])assert(c.db.v12.operationLedger.some(row=>row.id===id));
 C.updateStudent(c.db,c.currentUser,'S1',{phone:'0000000524'});assert.equal(c.saveDb('Save after real checkpoint529'),true);assert.deepEqual(structuredClone(journal.operations.map(A.wireOperation)),wires);
});
