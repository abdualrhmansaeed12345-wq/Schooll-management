'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {harness,endpoint,schoolId,invite,copy,C,P}=require('./harness.cjs');
const args=()=>({hostedInvite489:invite,hostedEndpoint489:endpoint,hostedSchoolId496:schoolId});
const creationActions=h=>h.calls.filter(x=>['register_school','hosted_register489'].includes(x.body.action));
function unchangedIdentity(h){assert.equal(h.db.settings.schoolCode,schoolId);assert.equal(h.db.settings.syncToken,'SYNTHETIC-SECURITY-496');assert.equal(h.db.v12.tenant.schoolId,schoolId);}
function noSavedInvite(h){assert(h.persisted.every(text=>!text.includes(invite)));assert(!JSON.stringify(h.db).includes(invite));}

test('ordinary registration retains the existing action order without a health request',async()=>{
 const h=harness();assert.equal(await h.register(),true);assert.deepEqual(h.actions(),['ping','register_school','security_settings']);unchangedIdentity(h);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');
});
test('explicit registration denial is durable blocked state and schedules no retry',async()=>{
 const h=harness({registerError:'REGISTRATION_DISABLED'});h.w.SchoolReliableSync={request:(_ep,body,raw)=>raw(endpoint,body),transient:()=>true};
 await assert.rejects(h.register(),e=>e.code==='REGISTRATION_DISABLED'&&!e.message.includes('غير مؤكدة'));
 assert.equal(h.db.settings.setupRegistration323.phase,'CreationBlocked');assert.equal(h.db.settings.setupRegistration323.spaceCreated,false);assert.equal(h.timers.length,0);unchangedIdentity(h);
 const restarted=harness({database:copy(h.db)}),message=C.registrationMessage(restarted.db,restarted.config());assert.match(message,/معطّل/);assert.doesNotMatch(message,/غير مؤكدة/);
});
test('a saved connection check explicitly denying creation prevents the upload and migrations',async()=>{
 const h=harness();await h.test();for(let i=0;i<2;i++)await assert.rejects(h.register(),e=>e.code==='REGISTRATION_DISABLED');
 assert.deepEqual(h.actions(),['ping','ping']);assert.equal(creationActions(h).length,0);assert(!h.events.includes('initial-migration'));assert.equal(h.db.settings.setupRegistration323.hostedInvitationAvailable496,true);unchangedIdentity(h);
});
test('legacy capability responses without the new-registration flag keep ordinary registration compatible',async()=>{
 const h=harness({health:{schoolRegistrationEnabled:undefined}});await h.test();await h.register();assert.deepEqual(h.actions(),['ping','register_school','security_settings']);
});
test('invitation guidance requires exact endpoint and hosted capability version',async()=>{
 for(const patch of [{hostedEndpoint489:'https://other496.fixture.example/api/sync'},{hostedPrimary489Version:2},{hostedRegistration489Enabled:false},{storageWritable:false},{syncAckVersion:0},{operationDeltaVersion:0}]){
  const h=harness({health:patch});await h.test();await assert.rejects(h.register());assert.equal(h.db.settings.setupRegistration323.hostedInvitationAvailable496,false);assert.doesNotMatch(C.registrationMessage(h.db,h.config()),/أدخل الدعوة/);
 }
});
test('changing the saved endpoint invalidates an earlier disabled capability result',async()=>{
 const h=harness();await h.test();const next='https://another496.fixture.example/api/sync';P.apply(h.db,{endpoint:next,schoolId,token:h.db.settings.syncToken},false);Object.assign(h.db.settings,{syncValidatedAt:new Date().toISOString(),syncValidatedEndpoint:next});await h.register();assert.equal(creationActions(h).length,1);assert.equal(creationActions(h)[0].endpoint,next);
});
test('a timeout still retains an uncertain creation and the exact school identity',async()=>{
 const h=harness({registerError:'NETWORK_TIMEOUT'});await assert.rejects(h.register());assert.equal(h.db.settings.setupRegistration323.phase,'CreationUnconfirmed');assert.match(C.registrationMessage(h.db,h.config()),/غير مؤكدة/);unchangedIdentity(h);
});
test('a new in-flight attempt never inherits a definite denial message from the previous attempt',()=>{
 const h=harness();h.db.settings.setupRegistration323={endpoint,schoolId,phase:'Creating',spaceCreated:false,lastErrorCode:'REGISTRATION_DISABLED'};assert.match(C.registrationMessage(h.db,h.config()),/غير مؤكدة/);
});
test('hosted invitation uses the current ID, current snapshot and device without another workspace',async()=>{
 const h=harness();const originalUser=h.w.currentUser;await h.register(args());assert.deepEqual(h.actions(),['health','ping','hosted_register489','security_settings']);
 const health=h.calls.find(x=>x.body.action==='health').body;assert.equal(health.token,undefined);assert.equal(health.password,undefined);assert.equal(health.schoolId,schoolId);
 const sent=creationActions(h)[0].body;assert.equal(sent.schoolId,schoolId);assert.equal(sent.database.settings.schoolCode,schoolId);assert.equal(sent.token,h.db.settings.syncToken);assert.equal(sent.registrationInvite489,invite);assert.equal(sent.deviceId,h.w.__schoolNativeInstallationId);assert.equal(sent.installationId,sent.deviceId);assert.equal(sent.database.settings.setupRegistration323,undefined);assert.equal(h.w.currentUser,originalUser);assert(h.events.includes('baseline'));assert(h.events.includes('downloaded'));unchangedIdentity(h);noSavedInvite(h);
});
test('public hosted preflight never enters automatic manager-credential injection',async()=>{
 const h=harness();h.w.SchoolReliableSync={request:(ep,body,raw)=>{assert.notEqual(body.action,'health');return raw(ep,body);}};await h.register(args());const sent=h.calls.find(x=>x.body.action==='health').body;assert.deepEqual(Object.keys(sent).sort(),['action','schoolId']);
});
test('a lost hosted reply resumes via ping without an invitation or duplicate create after restart',async()=>{
 const first=harness({lostReply:true});await assert.rejects(first.register(args()),e=>e.code==='SYNC_ACK_TIMEOUT');assert.equal(first.db.settings.setupRegistration323.phase,'CreationUnconfirmed');assert.equal(first.server.size,1);noSavedInvite(first);
 const retry=harness({database:first.db,server:first.server,health:{hostedRegistration489Enabled:false}});await retry.register();assert.deepEqual(retry.actions(),['health','ping','security_settings']);assert.equal(creationActions(retry).length,0);assert.equal(retry.db.settings.setupRegistration323.phase,'Ready');unchangedIdentity(retry);
});
for(const values of [{hostedEndpoint489:'https://other496.fixture.example/api/sync'},{hostedSchoolId496:'SCH-OTHER496'}])test('an invitation is bound to the reviewed endpoint and school '+Object.keys(values)[0],async()=>{
 const h=harness();await assert.rejects(h.register({...args(),...values}),e=>e.code==='HOSTED_SETUP_CONTEXT_CHANGED496');assert.equal(h.calls.length,0);unchangedIdentity(h);noSavedInvite(h);
});
test('an invalid invitation sends no create and keeps a durable definite preflight refusal',async()=>{
 const h=harness();await assert.rejects(h.register({...args(),hostedInvite489:'invalid'}),e=>e.code==='HOSTED_INVITATION_INVALID');assert.deepEqual(h.actions(),['health','ping']);assert.equal(h.db.settings.setupRegistration323.phase,'CreationBlocked');assert.doesNotMatch(C.registrationMessage(h.db,h.config()),/غير مؤكدة/);noSavedInvite(h);
});
test('disabled hosted creation preserves the current ID and sends no create',async()=>{
 const h=harness({health:{hostedRegistration489Enabled:false}});await assert.rejects(h.register(args()),e=>e.code==='HOSTED_REGISTRATION_DISABLED');assert.deepEqual(h.actions(),['health','ping']);assert.equal(h.db.settings.setupRegistration323.phase,'CreationBlocked');assert.equal(h.db.settings.setupRegistration323.hostedInvitationAvailable496,false);unchangedIdentity(h);noSavedInvite(h);
});
test('public hosted health may report creation disabled while an existing same-school space resumes',async()=>{
 const h=harness({existing:true,health:{hostedRegistration489Enabled:false}});await h.register(args());assert.deepEqual(h.actions(),['health','ping','security_settings']);assert.equal(creationActions(h).length,0);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');unchangedIdentity(h);noSavedInvite(h);
});
for(const patch of [{hostedEndpoint489:'https://other496.fixture.example/api/sync'},{storageWritable:false},{syncAckVersion:0}])test('hosted preflight fails closed before upload '+Object.keys(patch)[0],async()=>{
 const h=harness({health:patch});await assert.rejects(h.register(args()),e=>e.code==='HOSTED_SETUP_NOT_READY496');assert.deepEqual(h.actions(),['health']);assert.equal(h.calls[0].body.password,undefined);assert.equal(h.calls[0].body.token,undefined);assert.equal(creationActions(h).length,0);assert.equal(h.db.settings.setupRegistration323.phase,'CreationBlocked');noSavedInvite(h);
});
test('a nonmatching hosted receipt never marks the school ready',async()=>{
 const h=harness({receipt:{schoolId:'SCH-OTHER496'}});await assert.rejects(h.register(args()));assert.equal(h.db.settings.setupRegistration323.phase,'CreationUnconfirmed');assert.equal(h.db.v12.tenant.registered,false);assert(!h.events.includes('downloaded'));unchangedIdentity(h);
});
test('a server error echoing the invitation cannot persist or expose it',async()=>{
 const h=harness({registerError:'SYNTHETIC_HOSTED_REJECTION496',echoInvite:true});await assert.rejects(h.register(args()),e=>{assert.equal(e.code,'SYNTHETIC_HOSTED_REJECTION496');assert.equal(e.status,403);assert(!e.message.includes(invite));assert(!JSON.stringify(e.details).includes(invite));return true;});noSavedInvite(h);
});
for(const code of ['HOSTED_INVITATION_INVALID','HOSTED_INVITATION_EXPIRED','HOSTED_INVITATION_USED','HOSTED_ENDPOINT_MISMATCH'])test('an explicit hosted denial remains definite with its useful server code '+code,async()=>{
 const h=harness({registerError:code,echoInvite:true});await assert.rejects(h.register(args()),e=>e.code===code&&!e.message.includes(invite)&&!e.message.includes('غير مؤكدة'));assert.equal(h.db.settings.setupRegistration323.phase,'CreationBlocked');assert.equal(h.timers.length,0);unchangedIdentity(h);noSavedInvite(h);
});
test('a previously saved receipt takes precedence over a blocked label and disabled creation',async()=>{
 const h=harness({health:{hostedRegistration489Enabled:false}});h.db.settings.setupRegistrationReceipt={endpoint,schoolId,revision:0};h.db.settings.setupRegistration323={endpoint,schoolId,phase:'CreationBlocked',lastErrorCode:'REGISTRATION_DISABLED'};
 assert.match(C.registrationMessage(h.db,h.config()),/تم إنشاء/);await h.register();assert.deepEqual(h.actions(),['security_settings']);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');unchangedIdentity(h);
});
const paired={version:1,schoolId,authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.50.1:7443/api/sync',cloudEndpoint:'',certificateSha256:'b'.repeat(64),mode:'local-relay'};
test('a validated current-school PC authority is not recreated on an independent hosted server',async()=>{
 const h=harness({profile:paired});h.db.settings.hybridLink435=copy(paired);const before=JSON.stringify(h.db.settings.hybridLink435);await assert.rejects(h.register(args()),e=>e.code==='HOSTED_LOCAL_AUTHORITY496');assert.deepEqual(h.actions(),[]);assert.equal(JSON.stringify(h.db.settings.hybridLink435),before);assert.equal(h.config().endpoint,endpoint);assert.equal(h.db.settings.setupRegistration323.phase,'CreationBlocked');noSavedInvite(h);
});
async function standaloneFixture496(desktop){
 const h=harness();let nativeCalls=0;h.w.__schoolDesktopHost=desktop;h.w.schoolAppNavigate=()=>{nativeCalls++;throw Error('Standalone SQLite setup must not dispatch native server actions');};h.load('hybrid-school435.js');
 await h.w.SchoolHybrid435.localWorkspace();assert.equal(h.db.settings.localWorkspace435.mode,'standalone');assert.equal(h.db.settings.localWorkspace435.schoolId,schoolId);assert.equal(h.db.v12.tenant.registered,false);assert.equal(h.w.SchoolHybrid435.profile(schoolId),null);assert.equal(nativeCalls,0);assert.equal(h.calls.length,0);unchangedIdentity(h);
 P.apply(h.db,{endpoint,schoolId,token:h.db.settings.syncToken},false);h.w.SchoolFastHealth={check:async ep=>{assert.equal(ep,endpoint);return h.health();}};h.w.SchoolSyncCenter.rememberForm=()=>{};h.load('school-https-repair.js');await h.test();assert.equal(h.db.settings.syncValidatedEndpoint,endpoint);
 return{h,nativeCalls:()=>nativeCalls};
}
for(const desktop of [true,false])test('actual standalone SQLite setup uses no native server action and may create the same hosted school: '+(desktop?'Windows flag':'Android flag'),async()=>{
 const{h,nativeCalls}=await standaloneFixture496(desktop);const local=copy(h.db.settings.localWorkspace435);await h.register(args());assert.equal(creationActions(h).length,1);assert.equal(creationActions(h)[0].body.action,'hosted_register489');assert.equal(creationActions(h)[0].body.schoolId,schoolId);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');assert.equal(h.config().endpoint,endpoint);assert.deepEqual(h.db.settings.localWorkspace435,local);assert.equal(nativeCalls(),0);unchangedIdentity(h);noSavedInvite(h);
});
for(const authority of ['prepared','hybrid'])test('standalone SQLite plus a verified PC authority remains blocked: '+authority,async()=>{
 const{h,nativeCalls}=await standaloneFixture496(true);if(authority==='prepared')h.w.__schoolPreparedSetup449={protocol:1,schoolId,workspaceEpoch:h.w.__workspaceEpoch};else h.db.settings.hybridLink435=copy(paired);const local=copy(h.db.settings.localWorkspace435),profile=h.db.settings.hybridLink435&&copy(h.db.settings.hybridLink435);await assert.rejects(h.register(args()),e=>e.code==='HOSTED_LOCAL_AUTHORITY496');assert.equal(creationActions(h).length,0);assert.equal(h.calls.length,0);assert.equal(nativeCalls(),0);assert.equal(h.config().endpoint,endpoint);assert.deepEqual(h.db.settings.localWorkspace435,local);if(profile)assert.deepEqual(h.db.settings.hybridLink435,profile);unchangedIdentity(h);noSavedInvite(h);
});
test('a current native prepared-school descriptor blocks hosted upload before health or credentials',async()=>{
 const h=harness();h.w.__schoolPreparedSetup449={protocol:1,schoolId,workspaceEpoch:h.w.__workspaceEpoch};await assert.rejects(h.register(args()),e=>e.code==='HOSTED_LOCAL_AUTHORITY496');assert.deepEqual(h.actions(),[]);unchangedIdentity(h);noSavedInvite(h);
});
test('foreign and malformed public profiles cannot falsely classify a generic setup as the PC authority',async()=>{
 for(const profile of [{...paired,schoolId:'SCH-OTHER496'},{schoolId,version:1}]){const h=harness({profile});h.db.settings.hybridLink435=copy(profile);await h.register(args());assert.equal(creationActions(h)[0].body.action,'hosted_register489');unchangedIdentity(h);}
});
