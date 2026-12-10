'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./cold-baseline-fixture.cjs');
function prepare(validator){assert.equal(typeof validator.prepareContext730,'function');return validator.prepareContext730();}

test('native validator initialization retains its original before-image while baseline verification awaits',async t=>{
 const f=fixture(t),checks=[];f.w.currentUser=f.db.users[0];
 const gate=f.holdVerification({before:true}),validator=f.validator(input=>{checks.push(input);return{};});
 assert.equal(validator.state().ready,false);assert.equal(validator.state().serverRevision,null);f.noMainReads();
 const task=prepare(validator);await gate.entered;
 f.db.students[0].name='Draft typed while cold verification runs730';
 assert.throws(()=>f.w.saveDb('pending write'),error=>error.code==='LOCAL_VALIDATION_CONTEXT_REQUIRED');
 assert.equal(f.writes(),0);assert.equal(checks.length,0);assert.equal(validator.state().ready,false);
 gate.release();assert.equal(await task,true);
 assert.equal(validator.state().ready,true);assert.equal(validator.state().serverRevision,17);
 assert.equal(f.w.saveDb('checked draft'),true);assert.equal(f.writes(),1);assert.equal(checks.length,1);
 assert.equal(checks[0].before.students[0].name,'Original pupil');
 assert.equal(checks[0].after.students[0].name,'Draft typed while cold verification runs730');
 assert.equal(f.api.baseline().database.students[0].name,'Original pupil');
 assert.equal(f.w.__schoolNativeSaveAck,undefined);f.noMainReads();
});

for(const [name,change]of Object.entries({
 root:f=>{f.w.db=f.L.cloneJson(f.db);},
 actor:f=>{f.w.currentUser={...f.db.users[0]};},
 epoch:f=>{f.w.__workspaceEpoch='NEW-VALIDATOR730';},
 generation:f=>{f.w.__schoolUiGeneration313='NEW-VALIDATOR-DOCUMENT730';}
}))test('a pending validator cannot become ready for a changed '+name,async t=>{
 const f=fixture(t);f.w.currentUser=f.db.users[0];
 const gate=f.holdVerification(),validator=f.validator(),task=prepare(validator);
 const rejected=assert.rejects(task,error=>error.code==='SESSION_CHANGED');
 await gate.entered;change(f);gate.release();await rejected;
 assert.equal(validator.state().ready,false);
 assert.throws(()=>f.w.saveDb('stale write'),error=>error.code==='LOCAL_VALIDATION_CONTEXT_REQUIRED');
 assert.equal(f.writes(),0);f.noMainReads();
});

test('rejected cold baseline verification keeps validator writes blocked and reports the actual error',async t=>{
 const f=fixture(t);f.w.currentUser=f.db.users[0];f.db._localSync302.signature='1:2:3';
 const validator=f.validator();
 await assert.rejects(prepare(validator),error=>error.code==='SYNC_BASELINE_INVALID730');
 assert.equal(validator.state().ready,false);assert.equal(validator.state().error.code,'SYNC_BASELINE_INVALID730');
 assert.throws(()=>f.w.saveDb('invalid baseline write'),error=>error.code==='LOCAL_VALIDATION_CONTEXT_REQUIRED');
 assert.equal(f.writes(),0);f.noMainReads();
});

for(const initial of [false,true])test('the real '+(initial?'first-owner':'returning local administrator')+' handoff prepares login before setting its actor',async t=>{
 const f=fixture(t,{absent:true}),checks=[];delete f.db.v12.tenant;
 f.db.settings.syncUrl='';
 if(initial)f.db.students=[];
 else Object.assign(f.db.settings,{localSetupPending:true,localSetupOwnerId:f.db.users[0].id});
 f.w.SchoolEntryIsolation={demo:false,locked:()=>false};
 let commits=0;f.w.SchoolOfflineData.committed=async()=>{commits++;};
 f.w.SchoolWorkspaceEntry={completeOfficial:async()=>{throw Error('A local login cannot manufacture remote approval');}};
 f.load('school-setup-core.js');f.load('school-setup.js');
 const validator=f.validator(input=>{checks.push(input);return{};}),finish=f.finishLogin(),account=f.db.users[0];
 assert.equal(f.w.SchoolSchoolSetup.allowedLocal(account),true);
 await f.w.SchoolSchoolSetup.beginLocal(account);
 assert.equal(f.w.currentUser,null);assert.equal(commits,1);
 if(!initial)f.db.students[0].name='Unvalidated edit after the local handoff730';
 assert.equal(await finish(account,'Synthetic local password730'),true);
 assert.equal(f.w.currentUser,account);assert.equal(f.w.SchoolSchoolSetup.localSession(),true);
 assert.equal(validator.state().ready,true);assert.equal(f.api.baseline(),null);
 if(!initial){
  assert.equal(f.w.saveDb('validate retained local edit'),true);assert.equal(checks.length,1);
  assert.equal(checks[0].before.students[0].name,'Original pupil');
  assert.equal(checks[0].after.students[0].name,'Unvalidated edit after the local handoff730');
 }
 assert.equal(f.db._localSync302,undefined);assert.equal(f.w.__schoolNativeSaveAck,undefined);f.noMainReads();
});

test('the confirmed local handoff cannot authenticate another account object',async t=>{
 const f=fixture(t,{absent:true});delete f.db.v12.tenant;
 Object.assign(f.db.settings,{syncUrl:'',localSetupPending:true,localSetupOwnerId:f.db.users[0].id});
 f.w.SchoolEntryIsolation={demo:false,locked:()=>false};f.w.SchoolOfflineData.committed=async()=>{};
 f.load('school-setup-core.js');f.load('school-setup.js');f.validator();const finish=f.finishLogin(),account=f.db.users[0];
 await f.w.SchoolSchoolSetup.beginLocal(account);
 await assert.rejects(finish({...account},'Synthetic local password730'),error=>error.code==='SESSION_CHANGED');
 assert.equal(f.w.currentUser,null);assert.equal(f.writes(),0);assert.equal(f.db._localSync302,undefined);f.noMainReads();
});
