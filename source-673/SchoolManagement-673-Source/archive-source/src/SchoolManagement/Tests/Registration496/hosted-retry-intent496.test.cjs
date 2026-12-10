'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {harness,endpoint,schoolId,invite,copy}=require('./harness.cjs');
const args=()=>({hostedInvite489:invite,hostedEndpoint489:endpoint,hostedSchoolId496:schoolId});
const settle=async()=>{for(let i=0;i<24;i++)await new Promise(resolve=>setImmediate(resolve));};
const created=h=>h.calls.filter(x=>['register_school','hosted_register489'].includes(x.body.action));
function clearCenterInvitation(options){options.hostedInvite489='';}
function identity(h){assert.equal(h.db.settings.schoolCode,schoolId);assert.equal(h.db.settings.syncToken,'SYNTHETIC-SECURITY-496');assert(h.persisted.every(x=>!x.includes(invite)));}

test('preflight-timeout automatic retry cannot fall back to ordinary registration after Center clears the invitation',async()=>{
 const h=harness(),options=args();let health=0;h.w.SchoolFastHealth={check:async()=>{if(++health===1)throw Object.assign(Error('Synthetic health timeout'),{code:'NETWORK_TIMEOUT'});return h.health();}};
 await assert.rejects(h.register(options),e=>e.code==='NETWORK_TIMEOUT');clearCenterInvitation(options);assert.equal(h.timers.length,1);h.timers[0].fn();await settle();
 assert.equal(created(h).length,0);assert.deepEqual(h.actions(),['ping']);assert.equal(health,2);assert.equal(h.db.settings.setupRegistration323.hostedIntent496,true);assert.equal(h.db.settings.setupRegistration323.lastErrorCode,'HOSTED_INVITATION_REQUIRED');assert.equal(h.db.settings.setupRegistration323.phase,'CreationBlocked');identity(h);
});
test('a fresh page without the erased invitation retains hosted intent and requires a new invitation if the school is still missing',async()=>{
 const first=harness();first.w.SchoolFastHealth={check:async()=>{throw Object.assign(Error('Synthetic health timeout'),{code:'NETWORK_TIMEOUT'});}};await assert.rejects(first.register(args()));
 const restarted=harness({database:copy(first.db)});await assert.rejects(restarted.register(),e=>e.code==='HOSTED_INVITATION_REQUIRED');assert.deepEqual(restarted.actions(),['health','ping']);assert.equal(created(restarted).length,0);assert.equal(restarted.db.settings.setupRegistration323.hostedIntent496,true);identity(restarted);
});
test('a lost hosted creation reply recovers the existing school automatically without retaining or recreating its invitation',async()=>{
 const h=harness({lostReply:true}),options=args();await assert.rejects(h.register(options),e=>e.code==='SYNC_ACK_TIMEOUT');clearCenterInvitation(options);assert.equal(h.timers.length,1);h.timers[0].fn();await settle();
 assert.equal(created(h).length,1);assert.equal(created(h)[0].body.action,'hosted_register489');assert.deepEqual(h.actions(),['health','ping','hosted_register489','health','ping','security_settings']);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');identity(h);
});
test('repeated public-health failures never send credentials and remain bounded after the invitation is cleared',async()=>{
 const h=harness(),options=args();let health=0;h.w.SchoolFastHealth={check:async()=>{health++;throw Object.assign(Error('Synthetic persistent timeout'),{code:'NETWORK_TIMEOUT'});}};await assert.rejects(h.register(options));clearCenterInvitation(options);
 for(let i=0;i<h.timers.length&&i<5;i++){h.timers[i].fn();await settle();}
 assert.equal(h.timers.length,3);assert.equal(health,4);assert.deepEqual(h.actions(),[]);assert.equal(created(h).length,0);assert.equal(h.db.settings.setupRegistration323.hostedIntent496,true);assert.equal(h.db.settings.setupRegistration323.phase,'CreationUnconfirmed');identity(h);
});
test('the hosted retry does not read a later invitation placed into the original mutable UI options',async()=>{
 const h=harness(),options=args();let health=0;h.w.SchoolFastHealth={check:async()=>{if(++health===1)throw Object.assign(Error('Synthetic health timeout'),{code:'NETWORK_TIMEOUT'});return h.health();}};await assert.rejects(h.register(options));clearCenterInvitation(options);options.hostedInvite489='B'.repeat(43);h.timers[0].fn();await settle();
 assert.equal(created(h).length,0);assert.equal(h.db.settings.setupRegistration323.lastErrorCode,'HOSTED_INVITATION_REQUIRED');assert(!JSON.stringify(h.db).includes('B'.repeat(43)));identity(h);
});
test('a saved matching hosted receipt can finish account confirmation without any invitation or new creation',async()=>{
 const environment={loginError:'NETWORK_TIMEOUT'},h=harness(environment),options=args();await assert.rejects(h.register(options));assert.equal(h.db.settings.setupRegistration323.spaceCreated,true);assert(h.db.settings.setupRegistrationReceipt);clearCenterInvitation(options);environment.loginError='';h.timers[0].fn();await settle();
 assert.equal(created(h).length,1);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');assert.equal(h.db.settings.setupRegistration323.hostedIntent496,true);identity(h);
});
test('ordinary registration retry stays ordinary when no hosted intent was chosen',async()=>{
 const environment={registerError:'NETWORK_TIMEOUT'},h=harness(environment);await assert.rejects(h.register());environment.registerError='';h.timers[0].fn();await settle();assert(created(h).every(x=>x.body.action==='register_school'));assert(!h.actions().includes('health'));assert.notEqual(h.db.settings.setupRegistration323.hostedIntent496,true);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');identity(h);
});
test('a hosted intent saved for a different school or endpoint cannot taint a new ordinary connection',async()=>{
 const h=harness();h.db.settings.setupRegistration323={endpoint:'https://other496.fixture.example/api/sync',schoolId:'SCH-OTHER496',hostedIntent496:true};await h.register();assert.equal(created(h).length,1);assert.equal(created(h)[0].body.action,'register_school');assert.notEqual(h.db.settings.setupRegistration323.hostedIntent496,true);identity(h);
});
test('canceling before a hosted attempt saves no hosted intent and sends nothing',async()=>{
 const h=harness();h.w.confirm=()=>false;assert.equal(await h.register(args()),false);assert.equal(h.db.settings.setupRegistration323,undefined);assert.deepEqual(h.actions(),[]);assert.equal(h.timers.length,0);identity(h);
});
for(const change of ['database','logout','endpoint'])test('a scheduled hosted retry stops after the original context changes: '+change,async()=>{
 const h=harness(),options=args();h.w.SchoolFastHealth={check:async()=>{throw Object.assign(Error('Synthetic preflight timeout'),{code:'NETWORK_TIMEOUT'});}};await assert.rejects(h.register(options));clearCenterInvitation(options);
 let replacement,before;if(change==='database'){replacement={settings:{schoolCode:'SCH-OTHER496',syncUrl:'https://other496.fixture.example/api/sync'},users:[]};before=JSON.stringify(replacement);h.w.db=replacement;}else if(change==='logout')h.w.currentUser=null;else{h.db.settings.syncUrl='https://other496.fixture.example/api/sync';h.db.settings.syncApiUrl=h.db.settings.syncUrl;}
 h.timers[0].fn();await settle();assert.equal(created(h).length,0);assert.deepEqual(h.actions(),[]);assert.equal(h.timers.length,1);if(replacement)assert.equal(JSON.stringify(replacement),before);
});
test('nonsecret retry context cannot redirect the saved hosted intent to another endpoint',async()=>{
 const h=harness();h.db.settings.setupRegistration323={endpoint,schoolId,hostedIntent496:true,phase:'CreationUnconfirmed'};const before=JSON.stringify(h.db);await assert.rejects(h.register({hostedIntent496:true,hostedEndpoint489:'https://other496.fixture.example/api/sync',hostedSchoolId496:schoolId}),e=>e.code==='HOSTED_SETUP_CONTEXT_CHANGED496');assert.deepEqual(h.actions(),[]);assert.equal(JSON.stringify(h.db),before);
});
