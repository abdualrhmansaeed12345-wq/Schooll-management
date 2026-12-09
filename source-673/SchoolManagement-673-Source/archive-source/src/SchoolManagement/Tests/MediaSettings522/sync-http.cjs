'use strict';
// Integration proof over the actual native HTTP and PostgreSQL. Use only a
// disposable loopback database seeded with the schema shipped in this release.
const assert = require('node:assert/strict'), crypto = require('node:crypto');
const F = require('../SyncMedia454/attachments454-fixtures.cjs');
const { check } = require('../../Resources/Raw/local-business-rules512.js');
const { fixture: schoolFixture } = require('../ProfileEdits512/fixture.cjs');
const Student = require('../../Resources/Raw/student-management292-core.js');
const current = process.env.SCHOOL522_ORIGIN, old = process.env.SCHOOL522_ORIGINAL_ORIGIN;
const bootstrap = process.env.SCHOOL_BOOTSTRAP_KEY;
assert([current, old].every(value => /^http:\/\/127\.0\.0\.1:\d+$/.test(value || '')));
assert(bootstrap?.startsWith('synthetic-'));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2p0AAAAASUVORK5CYII=';

async function post(origin, path, body, headers = {}) {
 const r = await fetch(origin + path, { method:'POST', headers: { 'Content-Type':'application/json', ...headers },
  body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
 const payload = await r.json();
 assert(r.ok, JSON.stringify(payload));
 return payload;
}
async function seed(database) {
 const schoolId = 'SCH-TST522' + crypto.randomBytes(5).toString('hex').toUpperCase();
 const password = crypto.randomBytes(24).toString('hex'), token = crypto.randomBytes(32).toString('hex'), salt = crypto.randomBytes(16).toString('hex');
 const actor = database.users[0];
 Object.assign(actor, { role:'admin', active:true, isFullAdmin:true, passwordSalt:salt, mustChangePassword:false,
  passwordHash:'PBKDF2-SHA256$600000$' + crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),
  passwordAlgorithm:'pbkdf2-sha256', passwordChangedAt:'2026-10-01T00:00:00Z' });
 database.settings.schoolCode = schoolId;
 database.v12.tenant = { ...database.v12.tenant, schoolId, registered:true };
 const result = await post(current,'/api/internal/native-import', {
  format:'school-ack317-export337', meta:{ schoolId, revision:0, tokenHash:sha(token) },
  database, operations:[], transactions:[], parts:[], changes:[], devices:{}, deviceCommands:[]
 }, {'X-Bootstrap-Key':bootstrap});
 assert.equal(result.roundtripVerified,true);
 return { database, actor, revision:0, auth:{ schoolId, username:actor.username, password, token,
  deviceId:'SYNTHETIC522-A', installationId:'SYNTHETIC522-A' } };
}
function wire(state, after, entityType) {
 const changes = F.D.diff(state.database,after);
 assert(changes.length > 0 && changes.length <= 50);
 assert.equal(check({ before:state.database, after:F.D.apply(state.database,changes), changes,
  actor:state.actor, operationId:'OP-SYNTHETIC-522-LOCAL', compactValidation350:true }).ok,true);
 const payload={ changes }, payloadJson=JSON.stringify(payload);
 return { operationId:'OP-SYNTHETIC-522-'+crypto.randomUUID(), entityType, entityId:'Synthetic522',
  action:'Update', baseRevision:state.revision, createdAt:new Date().toISOString(),
  payload,payloadJson,payloadHash:sha(payloadJson) };
}
const send=(origin,state,body) => post(origin,'/api/sync',{...state.auth,...body});
const push=(origin,state,operation) => send(origin,state,{action:'sync_push',operations:[operation]});
async function accepted(state,operation) {
 const applied = await push(current,state,operation);
 assert.equal(applied.rejectedOperations?.length,0,JSON.stringify(applied.rejectedOperations));
 assert(applied.operations.some(row=>row.operationId===operation.operationId&&row.status==='Applied'));
 const receipt=(await send(current,state,{action:'sync_status',operationIds:[operation.operationId]})).operations[0];
 assert.equal(receipt.phase,'Applied');
 assert.equal(receipt.payloadHash,operation.payloadHash);
 const retry=await push(current,state,operation);
 assert.equal(retry.serverRevision,applied.serverRevision);
 assert(retry.operations.every(row=>row.alreadyApplied));
 const received=await send(current,state,{action:'sync_pull',after:state.revision,deviceId:'SYNTHETIC522-B',installationId:'SYNTHETIC522-B'});
 assert.equal(received.deltaFrom,state.revision);
 assert.equal(received.revision,receipt.revision);
 assert(!received.hasMore);
 state.database=F.D.apply(state.database,received.changes);
 state.revision=received.revision;
 assert.equal(sha(operation.payloadJson),operation.payloadHash);
}
async function testLegacy() {
 const snapshot=F.fixture();
 snapshot.students[0].documents=[{...F.file,id:'OLD-522',createdAt:F.time,verified:true}];
 const s=await seed(snapshot), draft=F.clone(s.database);
 assert.equal(F.A.migrate(draft,s.actor,F.time,'S1'),1);
 const op=wire(s,draft,'studentAttachments292');
 const prior=await push(old,s,op);
 assert(prior.rejectedOperations.some(r=>r.operationId===op.operationId&&r.errorCode==='BUSINESS_RULE_REJECTED'),JSON.stringify(prior.rejectedOperations));
 const failed=(await send(current,s,{action:'sync_status',operationIds:[op.operationId]})).operations[0];
 assert.equal(failed.phase,'Failed');
 assert.equal(failed.revision,0);
 await accepted(s,op);
 const [row]=s.database.studentAttachments292;
 assert.equal(row.data,F.file.data);
 assert.equal(s.database.studentAttachments292.length,1);
 assert.equal(s.database.students[0].documents[0].data,F.file.data);
 const removing=F.clone(s.database);
 F.A.remove(removing,s.actor,row.id,'حذف مستند قديم في بيئة الاختبار',F.later);
 await accepted(s,wire(s,removing,'studentAttachments292'));
 assert.equal(s.database.studentAttachments292[0].deletedAt,F.later);
 assert.equal(F.A.visible(s.database,s.actor,'S1',{}).length,0);
 assert.equal(F.A.migrate(s.database,s.actor,F.later,'S1'),0);
}
async function testReplacement() {
 const snapshot=F.fixture();
 snapshot.students[0].documents=[{...F.file,id:'REPLACE-522',createdAt:F.time,verified:true}];
 F.A.migrate(snapshot,snapshot.users[0],F.time,'S1');
 const previous=snapshot.studentAttachments292[0], updated='data:application/pdf;base64,'+Buffer.from('%PDF-1.7\nSYNTHETIC replacement 522').toString('base64');
 Object.assign(snapshot.students[0].documents[0],{data:updated,createdAt:F.later});
 const s=await seed(snapshot), draft=F.clone(s.database);
 F.A.migrate(draft,s.actor,F.later,'S1');
 await accepted(s,wire(s,draft,'studentAttachments292'));
 const oldRow=s.database.studentAttachments292.find(r=>r.id===previous.id), next=s.database.studentAttachments292.find(r=>r.replacesId===previous.id);
 assert.equal(oldRow.data,F.file.data);
 assert.equal(oldRow.updatedAt,F.later);
 assert.equal(oldRow.current,false);
 assert.equal(next.data,updated);
 assert.equal(next.version,2);
}
async function testPortrait() {
 const snapshot=schoolFixture(), id=snapshot.students[0].id;
 Object.assign(snapshot.students[0],{photoData:png,photoUrl:png,image:png,avatar:png});
 const s=await seed(snapshot), next=F.clone(s.database);
 Student.updateStudent(next,s.actor,id,{photo:''});
 await accepted(s,wire(s,next,'students'));
 assert.equal(Student.studentPhoto(s.database.students.find(row=>String(row.id)===String(id))),'');
 assert.doesNotMatch(JSON.stringify(s.database.v12.operationLedger.at(-1)),/base64/);
}
async function testSchoolSettings() {
 const snapshot=schoolFixture();
 const schoolName=snapshot.settings.schoolName;
 Object.assign(snapshot.settings,{logo:png,schoolLogo:png,schoolProfile:{logo:png,name:schoolName,printHeaderLeft:'الترويسة اليسرى'}});
 snapshot.v12.schoolProfile=F.clone(snapshot.settings.schoolProfile);
 const s=await seed(snapshot), next=F.clone(s.database);
 Object.assign(next.settings,{logo:'',schoolLogo:'',schoolPhone:'777522000'});
 Object.assign(next.settings.schoolProfile,{logo:'',phone:next.settings.schoolPhone,printHeaderRight:'الترويسة اليمنى'});
 next.v12.schoolProfile=F.clone(next.settings.schoolProfile);
 await accepted(s,wire(s,next,'settings'));
 assert.equal(s.database.settings.schoolName,schoolName);
 assert.equal(s.database.settings.schoolPhone,'777522000');
 assert.deepEqual(F.clone(s.database.settings.schoolProfile),next.v12.schoolProfile);
 assert.deepEqual(F.clone(s.database.v12.schoolProfile),next.v12.schoolProfile);
 assert.equal(s.database.settings.logo,'');
 assert.equal(s.database.settings.schoolLogo,'');
}
(async () => {
 await testLegacy();
 await testReplacement();
 await testPortrait();
 await testSchoolSettings();
 console.log(JSON.stringify({ok:true,realHttp:true,realPostgreSql:true,syntheticOnly:true,previousMigrationReproduced:true,
  originalMigrationAcknowledged:true,legacyVersionsPreserved:true,deleteSyncedToSecondDevice:true,deletedSourceNotRevived:true,
  studentPortraitRemovalSynced:true,schoolSettingsAndLogoRemovalSynced:true,retriesPreservedIdsAndHashes:true},null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
