'use strict';
// Callback-only acceptance case. The root-reviewed runner owns TLS, PostgreSQL,
// import capability and credentials. This module never creates a process,
// opens a socket, reads an installed school or invokes an operational helper.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const helper = require('./helpers.cjs');

module.exports = async function officeHttp495(h) {
  assert.equal(h.api, 'https://school495.fixture.test:58595/api/sync');
  assert.equal(h.apiPort, 58595); assert.equal(h.pgPort, 55595);
  assert.equal(h.report.version, 495); assert.equal(h.report.syntheticOnly, true); assert.equal(h.report.productionTouched, false);
  assert.equal(path.resolve(h.root), path.resolve(helper.root));
  assert(path.basename(h.area).startsWith('Http495-'));
  for (const name of ['post', 'check', 'imported', 'secure', 'sql', 'sqlJson', 'q', 'sha', 'canonical']) assert.equal(typeof h[name], 'function', name);
  const { copy, post, check, sql, sqlJson, q, sha, canonical } = h, start = h.report.checks.length;
  const fixture = JSON.parse(fs.readFileSync(path.join(h.root, 'Tests/Office495/fixtures495.json'), 'utf8'));
  assert.equal(fixture.syntheticOnly, true); assert.equal(fixture.productionTouched, false);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const schoolId = 'SCH-' + [...crypto.randomBytes(24)].map(value => alphabet[value % alphabet.length]).join('');
  const database = copy(fixture.grade.before), actor = database.users.find(row => row.id === fixture.grade.actor.id);
  database.settings.officeScoped = false; delete database.v12.scopedBootstrap;
  delete database.settings.officeBaseline; delete database.settings.officePending; delete database.settings.offlineAccount;
  database.students.find(row => row.id === 'S1').guardianId = 'GUARDIAN495';
  database.guardians = [{ id: 'GUARDIAN495', name: 'Synthetic guardian', active: true }];
  database.users.push(
    { id: 'OWNER495', username: 'office495_owner', name: 'Synthetic owner', role: 'admin', isFullAdmin: true, active: true },
    { id: 'PARENT495', username: 'office495_parent', name: 'Synthetic denied guardian', role: 'parent', guardianId: 'GUARDIAN495', active: true, v12Permissions: { grades: { view: true }, notifications: { view: true } } },
    { id: 'ACCOUNTANT495', username: 'office495_accountant', name: 'Synthetic accountant', role: 'accountant', active: true, branchId: 'B1' }
  );
  database.users = database.users.map(h.secure);
  const authenticated = await h.imported(database, schoolId);
  check(authenticated.schoolId === schoolId, 'Office495 owns its new synthetic school');
  const auth = username => ({ schoolId, username, password: h.password, installationId: 'SYNTHETIC-OFFICE495-' + username, deviceId: 'SYNTHETIC-OFFICE495-' + username });
  async function login(username) {
    const out = await post({ ...auth(username), action: 'account_login', responseMode: 'compact' });
    check(out.ok === true && out.scoped === true && out.database?.users?.length === 1, 'Office495 scoped login: ' + username);
    return out;
  }
  const state = () => sqlJson('SELECT row_to_json(x)::text FROM (SELECT current_revision AS revision,(SELECT count(*) FROM native_operations WHERE school_id=' + q(schoolId) + ') AS receipts FROM schools WHERE id=' + q(schoolId) + ') x');
  const beforeState = state(); check(beforeState.revision === 1 && beforeState.receipts === 0, 'Office495 begins with one imported revision and no operations');

  const accountant = await login('office495_accountant');
  check(accountant.database.suppliers?.some(row => row.id === 'SUP1') && !accountant.database.suppliers.some(row => row.id === 'SUP2'), 'Real scoped accountant reads the existing in-branch supplier only');
  check(accountant.database.classes?.some(row => row.id === 'C1') && accountant.database.feePlans?.some(row => row.id === 'FEE1') && accountant.database.settings.schoolType === 'private', 'Real accountant receives authoritative fee class and school-type dependencies');
  const officeRead = await post({ ...auth('office495_accountant'), action: 'office_sync', requestId: '', changes: [], revision: accountant.revision });
  check(officeRead.ok === true && /^[a-f0-9]{64}$/.test(officeRead.viewHash349), 'Office495 obtains a real conditional scoped view');
  // This owned fixture deliberately stages the existing authoritative-account
  // versus mirrored-user interval. Only exact synthetic account IDs are changed.
  sql('UPDATE school_accounts SET payload=jsonb_set(payload,\'{officePermissions}\',\'{"finance":{"view":false},"books":{"view":false},"inventory":{"view":false}}\'::jsonb,true),updated_at=clock_timestamp() WHERE school_id=' + q(schoolId) + ' AND user_id=\'ACCOUNTANT495\'');
  const revoked = await post({ ...auth('office495_accountant'), action: 'office_sync', requestId: '', changes: [], revision: officeRead.revision, officeConditional403Version: 1, scopedDelta349: 1, viewHash349: officeRead.viewHash349 });
  check(revoked.ok === true && revoked.viewMode349 === 'full' && !!revoked.database && revoked.user.officePermissions.finance.view === false, 'Fresh authoritative permission changes invalidate the prior conditional office view without a revision bump');
  check((revoked.database?.suppliers || []).length === 0 && (revoked.database?.feePlans || []).length === 0, 'Revoked finance access does not return suppliers or fee plans from an old cached projection');

  const familyBefore = await login('student');
  check((familyBefore.database.monthlyAssessments || []).length === 0, 'Student cannot read the not-yet-published monthly marks');
  sql('UPDATE school_accounts SET payload=jsonb_set(payload,\'{v12Permissions,grades,view}\',\'false\'::jsonb,false),updated_at=clock_timestamp() WHERE school_id=' + q(schoolId) + ' AND user_id=\'PARENT495\'');
  const mirror = sqlJson('SELECT payload::text FROM school_records WHERE school_id=' + q(schoolId) + ' AND collection_path=\'["users"]\' AND entity_id=\'PARENT495\'');
  check(mirror.v12Permissions.grades.view === true, 'Family denial fixture intentionally retains its stale mirrored allow flag');

  const initial = await login(actor.username), local = copy(initial.database), user = local.users[0], packets = [];
  Object.assign(local.settings, { schoolCode: schoolId, syncUrl: h.api, syncApiUrl: h.api, officeScoped: true, offlineAccount: { schoolId, endpoint: h.api, username: user.username, userId: user.id, installationId: auth(user.username).installationId } });
  local.v12.tenant = { ...local.v12.tenant, schoolId, revision: initial.revision, registered: true };
  const client = helper.environment({ client: true, database: local, user, request: async (action, payload) => {
    assert.equal(action, 'office_sync');
    const packet = { ...auth(user.username), ...copy(payload), action };
    packets.push(copy(packet)); const out = await post(packet);
    if (out.ok !== true) throw Object.assign(Error('Synthetic office request rejected'), { code: out.code || 'HTTP_' + out.http });
    return out;
  } }).context;
  client.__v113SessionPassword = h.password;
  client.__schoolNativeInstallationId = auth(user.username).installationId;
  client.__workspaceAccount495 = user.username; client.__workspaceSchool = schoolId;
  local.settings.officeBaseline = client.SchoolOfficeSync.prepareLogin495(local, user).baseline;
  const cycle = local.v12.gradeSubmissions.find(row => row.id === 'CYCLE495'); assert(cycle);
  for (const [i, action] of ['start_review', 'approve', 'publish'].entries())
    client.SchoolGradeWorkflowCore.transition(local, cycle, user, action, '', { at: '2026-11-05T08:0' + (i + 1) + ':00.000Z' });
  const originals = copy(client.SchoolOfficeSync.changes(local.settings.officeBaseline, client.SchoolOfficeSync.snapshot(local, user), local));
  check(originals.filter(row => row.table === 'v12.operationLedger').length === 3 && originals.length === 4, 'Actual office client builds one cycle plus all three original workflow witnesses');
  const originalsHash = sha(JSON.stringify(originals)), forged = copy(originals);
  forged.find(row => row.table === 'v12.operationLedger').after.userName = 'Forged audit actor';
  const rejected = await post({ ...auth(user.username), action: 'office_sync', requestId: 'O-' + Date.now().toString(36) + '-forged495', revision: initial.revision, changes: forged });
  check(rejected.ok === false && JSON.stringify(state()) === JSON.stringify(beforeState), 'A forged workflow witness rolls back without a receipt, revision or grade decision');

  check(await client.SchoolOfficeSync.run(true) === true, 'Actual office coordinator sends the controller publication and accepts the real atomic ACK');
  check(packets.length === 1 && sha(JSON.stringify(packets[0].changes)) === originalsHash && sha(JSON.stringify(originals)) === originalsHash, 'The actual request carries original audit bytes without rewriting the ID or payload');
  const packet = packets[0], afterState = state();
  check(afterState.revision === 2 && afterState.receipts === 1 && !local.settings.officePending, 'One atomic controller publication commits one receipt and clears pending only after checkpoint acceptance');
  const expectedHash = sha(JSON.stringify(canonical({ action: 'office_sync', schoolId, userId: user.id, requestId: packet.requestId, changes: packet.changes })));
  const receipt = sqlJson('SELECT row_to_json(x)::text FROM (SELECT operation_id,payload_hash,status,result_revision FROM native_operations WHERE school_id=' + q(schoolId) + ' AND operation_id=' + q(packet.requestId) + ') x');
  check(receipt.operation_id === packet.requestId && receipt.payload_hash === expectedHash && receipt.status === 'Applied' && receipt.result_revision === 2, 'PostgreSQL office receipt matches the original request ID and canonical payload SHA256');
  const replay = await post(copy(packet));
  check(replay.ok === true && replay.acknowledged?.includes(packet.requestId) && JSON.stringify(state()) === JSON.stringify(afterState), 'Lost-response replay uses the exact original office request and commits no duplicate');
  const reused = copy(packet); reused.changes[0].after.status = 'approved';
  const collision = await post(reused);
  check(collision.ok === false && collision.code === 'OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD' && JSON.stringify(state()) === JSON.stringify(afterState), 'The same office request ID cannot be reused for a different publication payload');

  const manager = await post({ ...authenticated.b, action: 'pull' });
  check(manager.ok === true && manager.database.v12.gradeSubmissions.find(row => row.id === 'CYCLE495')?.status === 'published', 'Independent manager returns to the committed school and sees the controller publication');
  const publishedAudits = manager.database.v12.operationLedger.filter(row => row.kind === 'gradeWorkflow326' && row.recordId === 'CYCLE495');
  check(publishedAudits.length === 3 && publishedAudits.every(row => originals.some(change => change.table === 'v12.operationLedger' && JSON.stringify(canonical(change.after)) === JSON.stringify(canonical(row)))), 'Manager receives all exact original controller audits with no regenerated witnesses');
  const notices = (manager.database.v12.notifications || []).filter(row => row.type === 'grade_publication404' && row.studentId === 'S1');
  check(notices.length === 1 && notices[0].recipients.includes('STUDENT495') && !notices[0].recipients.includes('PARENT495'), 'Publication uses current family ACL and excludes the denied parent despite the stale mirrored allow');
  const pupil = await login('student');
  check(pupil.database.monthlyAssessments?.length === 1 && pupil.database.monthlyAssessments[0].studentId === 'S1', 'Student receives its own newly published monthly marks on a fresh actual login');
  check(pupil.database.v12.notifications?.some(row => row.type === 'grade_publication404' && row.studentId === 'S1'), 'Student receives the committed grade publication notice');
  const deniedParent = await login('office495_parent');
  check((deniedParent.database.monthlyAssessments || []).length === 0 && !(deniedParent.database.v12.notifications || []).some(row => row.type === 'grade_publication404'), 'Current parent denial remains enforced by the actual family projection');
  check(sha(JSON.stringify(originals)) === originalsHash && JSON.stringify(state()) === JSON.stringify(afterState), 'Readback and rejected retries leave original payload and committed revision unchanged');
  return { ok: true, checks: h.report.checks.length - start, syntheticOnly: true, realService: true, actualOfficeClient: true, originalWorkflowWitnesses: 3, originalRequestId: packet.requestId, originalPayloadHash: expectedHash, committedRevision: afterState.revision, familyPublicationAclVerified: true, authoritativeOfficePermissionRefreshVerified: true, physicalPhoneTested: false, nativePersistence: 'Synthetic in-memory adapter; root account-storage tests cover the separate native selection boundary.' };
};

module.exports.sourceFiles = [
  'Tests/Office495/office-http495.cjs', 'Tests/Office495/helpers.cjs', 'Tests/Office495/fixtures495.json',
  'Resources/Raw/office-sync.js', 'Resources/Raw/grade-workflow-core.js', 'Resources/Raw/role-permissions292-core.js',
  'ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-office.js',
  'ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.Office.cs',
  'ServerV2/SchoolManagement.SyncApi/Infrastructure/OfficeReadProjection465.cs'
];
