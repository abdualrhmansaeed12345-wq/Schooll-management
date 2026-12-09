'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness,partialReview,copy}=require('./harness.cjs');

test('a verified clean school head retires an obsolete partial-review flag with an empty journal',async()=>{
 const h=harness();Object.assign(h.db.v12.tenant,{requiresReview:true,lastDiagnostic:partialReview()});h.db._localSyncAck317={operations:[],groups:[],history:[]};h.api.refreshIndicator328();assert.equal(h.badge.dataset.syncState,'problem');
 assert.equal(await h.api.run(),true);assert.equal(h.db.v12.tenant.requiresReview,false);assert.equal(h.db.v12.tenant.lastDiagnostic,undefined);assert.equal(h.badge.dataset.syncState,'synced');
});
test('progress notifications cannot erase an actual server failure before a successful authenticated check',async()=>{
 const h=harness();assert.equal(await h.api.run(),true);h.transport(async()=>{throw Object.assign(Error('Synthetic API unavailable'),{code:'SERVER_UNAVAILABLE'});});assert.equal(await h.api.run(true),false);const problem=h.api.state().lastError,diagnostic=copy(h.db.v12.tenant.lastDiagnostic);
 h.emit('document','school-sync-progress','Synthetic public health probe started');assert.equal(h.api.state().lastError,problem);assert.deepEqual(copy(h.db.v12.tenant.lastDiagnostic),diagnostic);assert.equal(h.badge.dataset.syncState,'problem');
 h.transport(async()=>({ok:true,revision:1,schoolId:h.db.settings.schoolCode}));assert.equal(await h.api.run(true),true);assert.equal(h.api.state().lastError,'');assert.equal(h.badge.dataset.syncState,'synced');
});
test('failed automatic attempts own a bounded retry timer even without the two-second poll',async()=>{
 const h=harness();let fails=true;h.transport(async()=>{if(fails)throw Object.assign(Error('Synthetic timeout'),{code:'NETWORK_TIMEOUT'});return{ok:true,revision:1,schoolId:h.db.settings.schoolCode};});assert.equal(await h.api.run(),false);assert.equal(h.requests.length,1);
 await h.advance(4999);assert.equal(h.requests.length,1);fails=false;await h.advance(1);assert.equal(h.requests.length,2);assert.equal(h.badge.dataset.syncState,'synced');
});
test('fresh authenticated rememberLogin releases only an authentication pause and wakes automatically',async()=>{
 const h=harness();h.transport(async()=>{throw Object.assign(Error('Synthetic invalid credential'),{code:'SCHOOL_TOKEN_INVALID'});});assert.equal(await h.api.run(),false);assert.equal(h.api.state().paused,true);
 h.w.__v113SessionPassword='TypedButNotAuthenticated493';h.emit('document','school:session');h.emit('window','online');await h.advance(1000);assert.equal(h.requests.length,1);assert.equal(h.api.state().paused,true);
 h.rememberLogin();h.transport(async()=>({ok:true,revision:1,schoolId:h.db.settings.schoolCode}));await h.advance(1000);assert.equal(h.requests.length,2);assert.equal(h.api.state().paused,false);assert.equal(h.badge.dataset.syncState,'synced');
});
test('unknown review flags and real field evidence stay visible with zero normal pending operations',async()=>{
 for(const decorate of [d=>{d.v12.tenant.requiresReview=true;},d=>{d.v12.tenant.conflict=true;},d=>{d.v12.tenant.conflictFields=['students.S1.name'];},d=>{d.v12.tenant.conflictRecords=[{recordId:'S1'}];},d=>{d._localSyncV2={excludedChanges326:[{path:['students',{id:'S1'},'name']}]};},d=>{d._localSyncV2={conflictPaths326:[['students',{id:'S1'},'name']]};},d=>{d._localSyncAck317={operations:[],groups:[],history:[{operationId:'SKIP493',status:'Skipped'}]};}]){
  const h=harness();decorate(h.db);const before=JSON.stringify(h.db._localSyncAck317||{});await h.api.run();assert.equal(h.badge.dataset.syncState,'problem');assert.equal(JSON.stringify(h.db._localSyncAck317||{}),before);
 }
});
test('offline waits preserve a real diagnostic and reconnect performs one automatic recovery',async()=>{
 const h=harness({boot:true});h.transport(async()=>{throw Object.assign(Error('Synthetic API down'),{code:'SERVER_UNAVAILABLE'});});await h.advance(1000);assert(h.api.state().lastError);h.w.navigator.onLine=false;h.emit('window','offline');const count=h.requests.length;await h.advance(130000);assert.equal(h.requests.length,count);assert(h.api.state().lastError);
 h.transport(async()=>({ok:true,revision:1,schoolId:h.db.settings.schoolCode}));h.w.navigator.onLine=true;h.emit('window','online');h.emit('document','school-network-changed436');await h.advance(150);assert.equal(h.requests.length,count+1);assert.equal(h.badge.dataset.syncState,'synced');
});
test('a shell class mutation cannot release a manual review pause',async()=>{
 const h=harness({boot:true});h.api.pause();h.schoolClassChanged();h.emit('document','school:session');h.rememberLogin();await h.advance(5000);assert.equal(h.api.state().paused,true);assert.equal(h.requests.length,0);
});
test('ordinary and idle heads reject a wrong school, missing success or malformed revision',async()=>{
 for(const response of [{ok:true,revision:1,schoolId:'SCH-OTHER493'},{ok:false,revision:1,schoolId:'SCH-FIXTURE493'},{revision:1,schoolId:'SCH-FIXTURE493'},{ok:true,revision:'1',schoolId:'SCH-FIXTURE493'},{ok:true,schoolId:'SCH-FIXTURE493'},{ok:true,revision:-1,schoolId:'SCH-FIXTURE493'}])for(const idle of [false,true]){
  const h=harness();assert.equal(await h.api.run(),true);h.transport(async()=>response);assert.equal(await h.api.run(!idle,idle),false);assert.notEqual(h.badge.dataset.syncState,'synced');assert(h.api.state().lastError);
 }
});
test('completed original groups invalidate a cached partial-review result without changing IDs or hashes',async()=>{
 const h=harness(),op={operationId:'ORIGINAL493',payloadHash:'a'.repeat(64),status:'Rejected',lastError:{code:'BUSINESS_RULE_REJECTED',message:'Synthetic fixture review'}},group={operationIds:['ORIGINAL493'],completed:false};
 const j=h.db._localSyncAck317={operations:[op],groups:[group],history:[]};
 h.w.SchoolSyncAck317={heldGroups326:x=>new Map(x.groups.filter(g=>!g.completed&&g.operationIds.some(id=>x.operations.some(o=>o.operationId===id&&['Rejected','Conflict'].includes(o.status)))).map(g=>[g,{}]))};
 h.transport(async action=>action==='sync'?{ok:true,partial:true,pendingCount:1,revision:1,schoolId:h.db.settings.schoolCode}:{ok:true,revision:1,schoolId:h.db.settings.schoolCode});
 assert.equal(await h.api.run(),false);assert.match(h.api.state().lastError,/مزامنة|عملية/);
 // The isolated fixture emulates an already verified original ACK; this test
 // exercises the coordinator's subsequent observation, not ACK validation.
 op.status='Acknowledged';delete op.lastError;group.completed=true;const exact=JSON.stringify(j);
 assert.equal(await h.api.run(false,true),true);assert.equal(h.api.state().lastError,'');assert.equal(h.badge.dataset.syncState,'synced');assert.equal(JSON.stringify(j),exact);
});
test('rejected originals and incomplete groups cannot be retired by healthy empty-diff polling',async()=>{
 for(const status of ['Rejected','Conflict','Pending','Sending','AppliedButAckLost']){
  const h=harness(),op={operationId:'ORIGINAL493-'+status,payloadHash:'b'.repeat(64),status,payload:{original:true},lastError:{code:'FIXTURE_REJECTED'}},group={groupId:'GROUP493',operationIds:[op.operationId],completed:false};h.db._localSyncAck317={operations:[op],groups:[group],history:[]};const exact=JSON.stringify(h.db._localSyncAck317);
  h.transport(async()=>({ok:true,partial:true,pendingCount:1,revision:1,schoolId:h.db.settings.schoolCode}));assert.equal(await h.api.run(),false);assert.notEqual(h.badge.dataset.syncState,'synced');assert.equal(JSON.stringify(h.db._localSyncAck317),exact);
 }
});
test('retry delay grows from five seconds to the two-minute cap with no overlap',async()=>{
 const h=harness();h.transport(async()=>{throw Object.assign(Error('Synthetic temporary outage'),{code:'NETWORK_TIMEOUT'});});await h.api.run();const delays=[5000,10000,20000,40000,80000,120000,120000];
 for(const delay of delays){assert.equal(h.api.state().nextAttempt-h.now(),delay);const count=h.requests.length;await h.advance(delay-1);assert.equal(h.requests.length,count);await h.advance(1);assert.equal(h.requests.length,count+1);assert.equal([...h.jobs.values()].filter(j=>!j.interval).length,1);}
});
test('startup checks and idle polling pull a newer revision without pending uploads',async()=>{
 const h=harness({boot:true});let revision=1;const remote=copy(h.db);remote.students=[{id:'STUDENT493',name:'Synthetic received pupil'}];remote.v12.tenant.revision=2;
 h.transport(async action=>action==='pull'?{ok:true,schoolId:h.db.settings.schoolCode,revision:2,database:copy(remote)}:{ok:true,schoolId:h.db.settings.schoolCode,revision});
 assert.equal(h.requests.length,0);assert.notEqual(h.badge.dataset.syncState,'synced');await h.advance(1000);assert.equal(h.requests.length,1);assert.equal(h.badge.dataset.syncState,'synced');revision=2;await h.advance(8999-1000);assert.equal(h.requests.length,1);await h.advance(1001);
 assert.equal(h.requests.filter(r=>r.action==='pull').length,1);assert.equal(h.requests.filter(r=>r.action==='sync').length,0);assert.equal(h.db.students[0].name,'Synthetic received pupil');assert.equal(h.api.baseline().revision,2);assert.equal(h.badge.dataset.syncState,'synced');
});
test('automatic policy choices remain authoritative for startup, login and reconnect',async()=>{
 for(const settings of [{syncEnabled:false},{syncPolicyConfigured:true,autoSync:false}]){const h=harness({boot:true});Object.assign(h.db.settings,settings);h.emit('document','school:session');h.emit('window','online');await h.advance(6000);assert.equal(h.requests.length,0);assert.equal(await h.api.run(true),true);}
});
test('native status recovery waits for its matching save ACK and keeps originals intact',async()=>{
 const h=harness({native:true});h.db._localSyncAck317={operations:[{operationId:'ORIGINAL-ACK493',payloadHash:'c'.repeat(64),status:'Acknowledged'}],groups:[{operationIds:['ORIGINAL-ACK493'],completed:true}],history:[]};Object.assign(h.db.v12.tenant,{requiresReview:true,lastDiagnostic:partialReview()});const exact=JSON.stringify(h.db._localSyncAck317);let release;h.commitHook(()=>new Promise(r=>release=r));
 const live=h.api.run();await h.drain();assert(release);assert.equal(h.api.state().running,true);assert.notEqual(h.badge.dataset.syncState,'synced');release();assert.equal(await live,true);assert.equal(h.writes.length,1);assert.equal(h.writes[0].v12.tenant.requiresReview,false);assert.equal(h.writes[0].v12.tenant.lastDiagnostic,undefined);assert.equal(JSON.stringify(h.db._localSyncAck317),exact);assert.equal(h.badge.dataset.syncState,'synced');
 const wrong=harness({native:true});Object.assign(wrong.db.v12.tenant,{requiresReview:true,lastDiagnostic:partialReview()});wrong.w.SchoolOfflineData.committed=async()=>{wrong.w.__schoolNativeSavePending=false;wrong.w.__schoolNativeSaveAck={ok:true,current:true,generation:99,seq:99};return true;};assert.equal(await wrong.api.run(),false);assert.equal(wrong.db.v12.tenant.requiresReview,true);assert.notEqual(wrong.badge.dataset.syncState,'synced');
});
test('a failed native metadata checkpoint retains its old review and later recovers automatically',async()=>{
 const h=harness({native:true});Object.assign(h.db.v12.tenant,{requiresReview:true,lastDiagnostic:partialReview()});h.commitFault(Object.assign(Error('Synthetic native storage failure'),{code:'LOCAL_SAVE_FAILED'}));assert.equal(await h.api.run(),false);assert.equal(h.db.v12.tenant.requiresReview,true);assert.equal(h.badge.dataset.syncState,'problem');
 // The fixture confirms the previously pending native write before a new run,
 // modelling the real native receipt gate rather than bypassing it in product.
 h.commitFault(null);await h.w.SchoolOfflineData.committed();await h.advance(5000);assert.equal(h.db.v12.tenant.requiresReview,false);assert.equal(h.api.state().lastError,'');assert.equal(h.badge.dataset.syncState,'synced');
});
test('a local edit made during verified recovery cannot be reported as complete',async()=>{
 const h=harness({native:true});Object.assign(h.db.v12.tenant,{requiresReview:true,lastDiagnostic:partialReview()});let release;h.commitHook(()=>new Promise(r=>release=r));const live=h.api.run();await h.drain();assert(release);h.db.students.push({id:'LOCAL493',name:'New synthetic work'});release();assert.equal(await live,false);assert.equal(h.db.v12.tenant.requiresReview,true);assert.equal(h.db.students[0].id,'LOCAL493');assert.notEqual(h.badge.dataset.syncState,'synced');
});
test('an old school response cannot clear review metadata in a replacement workspace',async()=>{
 const h=harness();Object.assign(h.db.v12.tenant,{requiresReview:true,lastDiagnostic:partialReview()});let release;h.transport(()=>new Promise(r=>release=r));const old=h.api.run();await h.drain();assert(release);const replacement=copy(h.db);replacement.settings.schoolCode='SCH-OTHER493';replacement.v12.tenant.lastDiagnostic={title:'Other school review',message:'Must survive'};h.w.db=replacement;h.w.currentUser=replacement.users[0];const exact=JSON.stringify(replacement);release({ok:true,revision:1,schoolId:'SCH-FIXTURE493'});assert.equal(await old,false);assert.equal(JSON.stringify(replacement),exact);
});
test('a persisted diagnostic is visible before verification and is cleared durably after success',async()=>{
 const h=harness();h.db.v12.tenant.lastDiagnostic={title:'Prior outage',message:'Synthetic prior API error',cause:'Synthetic previous response failure',route:'syncTenantV12'};h.api.refreshIndicator328();assert.equal(h.badge.dataset.syncState,'problem');assert.equal(await h.api.run(),true);const saved=JSON.parse(h.storage.get('school.management.full.v1'));assert.equal(saved.v12.tenant.lastDiagnostic,undefined);assert.equal(h.badge.dataset.syncState,'synced');
});
test('an expired backoff cannot turn a remembered healthy checkpoint green before a fresh response',async()=>{
 const h=harness({desktop:false});assert.equal(await h.api.run(),true);h.transport(async()=>{throw Object.assign(Error('Synthetic unreachable server'),{code:'NETWORK_TIMEOUT'});});assert.equal(await h.api.run(true),false);h.doc.hidden=true;h.emit('document','visibilitychange');await h.advance(6000);h.doc.hidden=false;h.api.refreshIndicator328();assert.equal(h.badge.dataset.syncState,'pending');assert(h.api.state().lastError);
});
