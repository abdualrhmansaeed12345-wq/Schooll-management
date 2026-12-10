'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');

// Reuse the exact-source session fixture without registering its other tests.
// It verifies index slices, runs real PBKDF2, completeOfficial and the actual
// local validator. Only DOM, transport and final persistence are synthetic.
// SCHOOL_SOURCE489 also permits the same cases against the untouched baseline.
const raw=process.env.SCHOOL_SOURCE489||path.resolve(__dirname,'../../Resources/Raw');
const helper=path.resolve(raw,'../../Tests/ServerRestore512/session.test.cjs');
const fixtureModule=new Module(helper,module);
fixtureModule.filename=helper;
fixtureModule.paths=Module._nodeModulePaths(path.dirname(helper));
const fixtureRequire=fixtureModule.require.bind(fixtureModule);
fixtureModule.require=name=>name==='node:test'?()=>{}:fixtureRequire(name);
fixtureModule._compile(fs.readFileSync(helper,'utf8')+'\nmodule.exports={environment};',helper);
const {environment}=fixtureModule.exports;

async function setup(t,native=true){
 const e=await environment({native,review:false,normalYear:true});
 if(native)e.w.__workspaceSchoolReady=true;
 t.after(()=>e.api.pause());
 return e;
}
function shellHidden(e){return e.elements.get('shellView').classList.contains('hidden');}
function capture(e){return{database:e.w.db,operations:JSON.stringify(e.db._localSyncAck317),approval:JSON.stringify(e.db.settings.managerCredential375),baseline:e.api.baseline()};}
function originals(e,before){
 assert.equal(e.w.db,before.database);
 assert.equal(JSON.stringify(e.db._localSyncAck317),before.operations);
 assert.equal(JSON.stringify(e.db.settings.managerCredential375),before.approval);
 assert.equal(e.api.baseline(),before.baseline);
 assert.equal(e.requests.length,0);
 assert.deepEqual(e.calls.lifecycle.filter(event=>event.type==='school:session'),[]);
}
function rejectsBeforeWrite(e){
 const writes=e.calls.writes;
 assert.throws(()=>e.w.saveDb('synthetic deferred startup metadata'),error=>error.code==='LOCAL_VALIDATION_CONTEXT_REQUIRED'&&error.localValidation512===true);
 assert.equal(e.calls.writes,writes,'The validation guard must refuse before invoking persistence');
}
function deferred(){let resolve;const promise=new Promise(done=>{resolve=done;});return{promise,resolve};}
function holdApproval(e){
 const entered=deferred(),released=deferred(),official=e.w.SchoolWorkspaceEntry.completeOfficial;
 e.w.SchoolWorkspaceEntry.completeOfficial=async function(...args){
  const approved=await official.apply(this,args);
  entered.resolve();
  await released.promise;
  return approved;
 };
 return{entered:entered.promise,release:released.resolve};
}

for(const native of [true,false])test((native?'native mounted':'browser')+' authenticated login owns its validation context before a deferred programmatic save',async t=>{
 const e=await setup(t,native),before=capture(e);
 assert.equal(e.w.currentUser,null);
 assert.equal(e.w.SchoolLocalValidation512.state().ready,true);
 if(native){
  const queue=e.w.v139NativeSaveDatabase403;
  e.w.v139NativeSaveDatabase403=database=>{
   assert.equal(database,before.database);
   const result=queue(database);
   e.w.__schoolNativeSavePending=true;
   return result;
  };
 }
 assert.equal(await e.login(),true,e.elements.get('loginError').textContent);
 assert.equal(e.w.currentUser,e.account);
 assert.equal(shellHidden(e),false);
 assert.doesNotThrow(()=>assert.equal(e.w.saveDb('synthetic deferred startup metadata'),true));
 if(native){
  assert.equal(e.w.__schoolNativeSavePending,true,'Binding the validator is not a durable save acknowledgement');
  assert.equal(e.w.__schoolNativeSaveAck,undefined);
 }
 originals(e,before);
});

for(const native of [true,false])test((native?'native':'browser')+' wrong password cannot establish a session or reach persistence',async t=>{
 const e=await setup(t,native),before=capture(e),data=JSON.stringify(e.db);
 assert.equal(await e.w.SchoolLogin.login(e.account.username,'WrongSynthetic730!'),false);
 assert.equal(e.w.currentUser,null);
 assert.equal(shellHidden(e),true);
 assert.equal(e.calls.writes,0);
 assert.equal(JSON.stringify(e.db),data);
 originals(e,before);
});

for(const native of [true,false])for(const changed of ['database','epoch','actor'])test((native?'native':'browser')+' approval cannot open or clear another context after '+changed+' changes',async t=>{
 const e=await setup(t,native),before=capture(e),gate=holdApproval(e),pending=e.login();
 t.after(gate.release);
 await Promise.race([gate.entered,pending.then(value=>{throw Error('Login settled before the held approval boundary: '+value);})]);
 assert.equal(shellHidden(e),true,'The shell remains closed while approval is pending');
 if(changed==='database')e.w.db={...e.w.db,settings:{...e.w.db.settings}};
 if(changed==='epoch')e.w.__workspaceEpoch='SYNTHETIC-REPLACEMENT730';
 if(changed==='actor')e.w.currentUser={...e.account,id:'SYNTHETIC-OTHER-ACTOR730'};
 const next={database:e.w.db,actor:e.w.currentUser,epoch:e.w.__workspaceEpoch};
 gate.release();
 assert.equal(await pending,false);
 assert.equal(e.w.db,next.database);
 assert.equal(e.w.currentUser,next.actor,'A stale approval must not clear the replacement session');
 assert.equal(e.w.__workspaceEpoch,next.epoch);
 assert.equal(shellHidden(e),true);
 rejectsBeforeWrite(e);
 assert.equal(JSON.stringify(e.db._localSyncAck317),before.operations);
 assert.equal(JSON.stringify(e.db.settings.managerCredential375),before.approval);
 assert.equal(e.requests.length,0);
});

for(const unavailable of ['missing','unowned'])test('native mounted login cannot authorize a programmatic write with a '+unavailable+' server baseline',async t=>{
 const e=await setup(t),before=capture(e),known=before.baseline;
 assert.equal(e.api.ownsBaseline431(known.database),true);
 const detached=JSON.parse(JSON.stringify(known.database));
 assert.equal(e.api.ownsBaseline431(detached),false,'Equal JSON is not an owned server receipt');
 e.w.SchoolAutoSync={...e.api,baseline:()=>unavailable==='missing'?null:{...known,database:detached}};
 assert.equal(await e.login(),true,'The existing native lock still permits its authenticated local account');
 assert.equal(e.w.currentUser,e.account);
 rejectsBeforeWrite(e);
 originals(e,before);
});

test('native authentication does not bless an unchecked live business edit',async t=>{
 const e=await setup(t),before=capture(e);
 assert.equal(Object.hasOwn(e.db,'monthlyAssessments'),false);
 e.db.monthlyAssessments=[{id:'SYNTHETIC-UNCHECKED730',studentId:'SYNTHETIC-NONEXISTENT730',yearId:'YEAR512',subjectId:'SYNTHETIC-SUBJECT730',score:9999}];
 assert.equal(await e.login(),true,e.elements.get('loginError').textContent);
 assert.equal(e.db.monthlyAssessments.length,1,'Authentication alone does not rewrite the live business draft');
 assert.throws(()=>e.w.saveDb('synthetic deferred startup metadata'),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED'&&error.localValidation512===true);
 assert.equal(Object.hasOwn(e.db,'monthlyAssessments'),false,'The existing validator restores the checked business image');
 originals(e,before);
});

for(const native of [true,false])for(const failure of ['false','throw'])test((native?'native':'browser')+' failed approval ('+failure+') restores the signed-out validation owner',async t=>{
 const e=await setup(t,native),before=capture(e),official=e.w.SchoolWorkspaceEntry.completeOfficial;
 // Fault injection is at the approval return boundary. The real approval and
 // owned-baseline validator execute first; there is no synthetic native ACK.
 e.w.SchoolWorkspaceEntry.completeOfficial=async function(...args){
  assert.equal(await official.apply(this,args),true);
  if(failure==='throw')throw Error('SYNTHETIC-APPROVAL-FAILURE730');
  return false;
 };
 assert.equal(await e.login(),false);
 assert.equal(e.w.currentUser,null);
 assert.equal(e.w.__v113SessionPassword,'');
 assert.equal(e.w.schoolV8SessionPassword,'');
 assert.equal(shellHidden(e),true);
 assert.equal(e.w.SchoolEntryIsolation.locked(),true);
 // Probe the private owner's behavior without exposing or changing it: merely
 // substituting the rejected actor cannot reuse the failed login's validation.
 e.w.currentUser=e.account;
 rejectsBeforeWrite(e);
 e.w.currentUser=null;
 originals(e,before);
});
