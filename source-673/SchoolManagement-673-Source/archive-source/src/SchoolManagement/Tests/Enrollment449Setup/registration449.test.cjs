'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
// Reuse the established registration fixture without duplicating its application model.
const original=path.resolve(__dirname,'../Registration439/registration.test.cjs'),source=fs.readFileSync(original,'utf8');
const boundary=source.indexOf("test('review after successful pairing");
assert(boundary>0,'Registration439 fixture boundary missing');
const container={exports:{}};vm.runInNewContext(source.slice(0,boundary)+'\nmodule.exports={harness,profile,P};',{module:container,require:createRequire(original),__dirname:path.dirname(original),console,URL,Uint8Array,TextEncoder,TextDecoder,structuredClone},{filename:original});
const {harness,profile,P}=container.exports;
async function configured(){
 const h=harness();await h.w.SchoolHybrid435.localWorkspace();
 P.apply(h.db,{endpoint:profile.localEndpoint,schoolId:profile.schoolId,token:h.db.settings.syncToken},false);
 Object.assign(h.db.settings,{hybridLink435:profile,syncValidatedAt:'2026-10-28T00:00:00Z',syncValidatedEndpoint:profile.localEndpoint});
 h.w.__schoolPreparedSetup449={protocol:1,schoolId:profile.schoolId,profile};
 const events=[];h.w.v1392WebPost=async(_,body)=>{events.push(body.action);if(body.action==='ping')throw Object.assign(Error('Synthetic school not yet registered'),{code:'SCHOOL_NOT_REGISTERED'});if(body.action==='register_school')return{ok:true,schoolId:profile.schoolId,revision:0};if(body.action==='security_settings')return{ok:true,loginOtpEnabled:false,deviceBindingEnabled:true};throw Error(body.action);};
 h.w.SchoolServer={login:async()=>({ok:true,schoolId:profile.schoolId,revision:0,database:structuredClone(h.db)})};
 h.load('school-setup.js');return{h,events};
}
test('installed new school prepares native pinned origin before ping or registration credentials',async()=>{
 const {h,events}=await configured();h.w.SchoolHybrid435.prepareSetup449=async(school,endpoint)=>{assert.equal(school,profile.schoolId);assert.equal(endpoint,profile.localEndpoint);events.push('native-pin');return{schoolId:school,endpoint};};
 assert.equal(await h.w.SchoolSchoolSetup.register(),true);assert.deepEqual(events,['native-pin','ping','register_school','security_settings']);
});
test('native preparation rejection sends no manager credentials',async()=>{
 const {h,events}=await configured();h.w.SchoolHybrid435.prepareSetup449=async()=>{throw Object.assign(Error('Synthetic pin mismatch'),{code:'PIN_MISMATCH'});};
 await assert.rejects(h.w.SchoolSchoolSetup.register(),e=>e.code==='PIN_MISMATCH');assert.deepEqual(events,[]);assert.equal(h.db.v12.tenant.registered,false);
});
test('null or wrong-origin native preparation sends no credentials',async()=>{
 for(const answer of [null,{schoolId:profile.schoolId,endpoint:'https://192.168.50.2:7443/api/sync'}]){const {h,events}=await configured();h.w.SchoolHybrid435.prepareSetup449=async()=>answer;await assert.rejects(h.w.SchoolSchoolSetup.register(),e=>e.code==='SETUP_PROFILE_UNCONFIRMED');assert.deepEqual(events,[]);}
});
test('actor/workspace change while preparing aborts the old registration',async()=>{
 const {h,events}=await configured();h.w.SchoolHybrid435.prepareSetup449=async()=>{h.w.currentUser={...h.w.currentUser,id:'OTHER-ACTOR'};return{schoolId:profile.schoolId,endpoint:profile.localEndpoint};};
 await assert.rejects(h.w.SchoolSchoolSetup.register(),e=>e.code==='SESSION_CHANGED');assert.deepEqual(events,[]);
});
test('existing manual school without matching installer marker preserves established registration',async()=>{
 const {h,events}=await configured();h.w.__schoolPreparedSetup449={protocol:1,schoolId:'SCH-OTHER999999'};h.w.SchoolHybrid435.prepareSetup449=async()=>{throw Error('Must not adopt unrelated installer');};
 assert.equal(await h.w.SchoolSchoolSetup.register(),true);assert.deepEqual(events,['ping','register_school','security_settings']);
});
test('first health test prepares installed pinned origin before network health check',async()=>{
 const {h,events}=await configured();h.w.SchoolHybrid435.prepareSetup449=async(schoolId,endpoint)=>{events.push('native-pin');return{schoolId,endpoint};};h.w.SchoolConnectionRepair={test:async()=>{events.push('health');return{ok:true};}};
 assert.equal((await h.w.SchoolSchoolSetup.testConnection()).ok,true);assert.deepEqual(events,['native-pin','health']);
});
test('rejected health preparation or actor change never reaches health transport',async()=>{
 for(const change of [false,true]){const {h,events}=await configured();h.w.SchoolConnectionRepair={test:async()=>events.push('health')};h.w.SchoolHybrid435.prepareSetup449=async(schoolId,endpoint)=>{if(change){h.w.currentUser.role='teacher';h.w.currentUser.isFullAdmin=false;return{schoolId,endpoint};}throw Object.assign(Error('Synthetic rejected pin'),{code:'PIN_MISMATCH'});};await assert.rejects(h.w.SchoolSchoolSetup.testConnection());assert.deepEqual(events,[]);}
});
test('manual existing school health test keeps established transport',async()=>{
 const {h,events}=await configured();delete h.w.__schoolPreparedSetup449;h.w.SchoolHybrid435.prepareSetup449=async()=>{throw Error('Unexpected native enrollment');};h.w.SchoolConnectionRepair={test:async()=>{events.push('health');return true;}};
 assert.equal(await h.w.SchoolSchoolSetup.testConnection(),true);assert.deepEqual(events,['health']);
});

test('registered school health test ignores expired setup marker after a fresh login',async()=>{
 const {h,events}=await configured();h.db.v12.tenant.registered=true;h.db.settings.localSetupPending=false;
 h.w.__schoolPreparedSetup449.workspaceEpoch='OLD-SESSION';h.w.__workspaceEpoch='NEW-SESSION';
 h.w.SchoolHybrid435.prepareSetup449=async()=>{throw Error('Must not re-run bootstrap');};
 h.w.SchoolConnectionRepair={test:async()=>{events.push('health');return {ok:true};}};
 assert.equal((await h.w.SchoolSchoolSetup.testConnection()).ok,true);
 assert.deepEqual(events,['health']);assert.equal(h.db.v12.tenant.registered,true);
});
test('unfinished setup with expired marker still cannot bypass native verification',async()=>{
 const {h,events}=await configured();h.db.settings.localSetupPending=true;
 h.w.SchoolHybrid435.prepareSetup449=async()=>{throw Error('Expired setup marker');};
 h.w.SchoolConnectionRepair={test:async()=>{events.push('health');return true;}};
 await assert.rejects(h.w.SchoolSchoolSetup.testConnection(),/Expired setup marker/);assert.deepEqual(events,[]);
});
