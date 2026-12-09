'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { root, clone, environment, fixture, gradePublication, transportCases495 } = require('./helpers.cjs');

test('accountant receives existing suppliers within the exact branch without private student fields', () => {
  const { context: c } = environment(), { database, actor } = fixture('accountant');
  const before = JSON.stringify(database), out = c.SchoolNativeOffice403.project({ database, actor }).database;
  assert.deepEqual(Array.from(out.suppliers || [], row => row.id), ['SUP1']);
  assert.equal(out.students[0].phone, undefined);
  assert.equal(JSON.stringify(database), before);
});

test('finance-only scope receives fee class/year dependencies without academic write permission', () => {
  const { context: c } = environment(), { database, user, actor } = fixture('accountant');
  user.roleTemplateScope = { ...c.SchoolRolePermissions292Core.legacyScope(), dataTypes: ['financial'], branchMode: 'selected', branchIds: ['B1'], academicYearMode: 'selected', academicYearIds: ['Y1'], financialYearMode: 'selected', financialYearIds: ['FY1'] };
  const out = c.SchoolNativeOffice403.project({ database, actor }).database;
  assert.deepEqual(Array.from(out.classes, row => row.id), ['C1']);
  assert.equal(out.classes[0].gradeOrder, 4);
  assert.deepEqual(Array.from(out.years, row => row.id), ['Y1']);
  assert.equal(out.settings.schoolType, 'private'); assert.equal(out.settings.educationType, 'general');
  assert.equal(out.feePlans[0].id, 'FEE1');
  const after = clone(database); after.classes[0].name = 'Forbidden edit';
  assert.throws(() => c.SchoolNativeOffice403.validate({ before: database, after, actor, officeChanges: [{ table: 'classes', id: 'C1', before: database.classes[0], after: after.classes[0] }] }), /صلاحية/);
});

test('permission refresh and explicit denial remove dependencies on the next projection', () => {
  const { context: c } = environment(), { database, user, actor } = fixture('accountant');
  assert.equal(c.SchoolNativeOffice403.project({ database, actor }).database.suppliers.length, 1);
  user.officePermissions = { finance: { view: false }, books: { view: false }, inventory: { view: false } };
  const denied = c.SchoolNativeOffice403.project({ database, actor }).database;
  assert.equal((denied.suppliers || []).length, 0);
  user.active = false;
  assert.throws(() => c.SchoolNativeOffice403.project({ database, actor }), /فعال/);
});

test('office client carries only original audit witnesses of changed permitted domain records', () => {
  const { database, user } = fixture('controller');
  database.v12.gradeSubmissions = [{ id: 'CYCLE495', studentId: 'S1', classId: 'C1', yearId: 'Y1', status: 'approved' }];
  const { context: c } = environment({ client: true, database, user });
  const base = c.SchoolOfficeSync.snapshot(database, user);
  database.v12.gradeSubmissions[0].status = 'published';
  const audit = { id: 'GRADE-WORKFLOW326-CYCLE495-1-publish', operationId: 'GRADE-WORKFLOW326-CYCLE495-1-publish', kind: 'gradeWorkflow326', table: 'v12.gradeSubmissions', recordId: 'CYCLE495', userId: user.id, action: 'publish', before: { status: 'approved' }, after: { status: 'published' } };
  database.v12.operationLedger.push(audit, { ...audit, id: 'UNRELATED', recordId: 'MISSING' }, { ...audit, id: 'OTHER-ACTOR', userId: 'OTHER' }, { ...audit, id: 'OTHER-KIND', kind: 'untrusted-kind' });
  const changes = clone(c.SchoolOfficeSync.changes(base, c.SchoolOfficeSync.snapshot(database, user), database));
  assert.deepEqual(changes.map(row => row.table), ['v12.gradeSubmissions', 'v12.operationLedger']);
  assert.deepEqual(changes[1], { table: 'v12.operationLedger', id: audit.id, before: null, after: audit });
  assert.equal(database.v12.operationLedger.length, 4, 'no local audit is removed or rewritten');
});

test('shared manager database and its pending originals are refused before any save or request', async () => {
  const { database, user } = fixture('controller');
  database.users.push({ id: 'ADMIN495', username: 'admin', role: 'admin', active: true });
  database._localSync302 = { revision: 5, baseDatabase: { students: [] }, changes: [] };
  database._localSyncAck317 = { operations: [{ operationId: 'ADMIN-PENDING495', status: 'Pending', payloadJson: '{"synthetic":true}', payloadHash: 'original-stable' }] };
  let saved = 0, requests = 0;
  const { context: c } = environment({ client: true, database, user, request: async () => { requests++; throw Error('must not send'); } });
  c.saveDb = () => { saved++; return true; };
  const original = JSON.stringify(database);
  assert.equal(await c.SchoolOfficeSync.run(true), false);
  assert.equal(saved, 0); assert.equal(requests, 0); assert.equal(JSON.stringify(database), original);
  assert.throws(() => c.SchoolOfficeSync.prepareLogin495(database, user), error => error.code === 'OFFICE_ACCOUNT_WORKSPACE_REQUIRED');
  assert.equal(JSON.stringify(database), original);
});

test('a missing verified office baseline never absorbs already edited records', async () => {
  const { database, user } = fixture('controller');
  database.grades = [{ id: 'G495', studentId: 'S1', classId: 'C1', yearId: 'Y1', mark: 20 }];
  let saved = 0, requests = 0;
  const { context: c } = environment({ client: true, database, user, request: async () => { requests++; throw Error('must not send'); } });
  c.saveDb = () => { saved++; return true; };
  const original = JSON.stringify(database);
  assert.equal(await c.SchoolOfficeSync.run(true), false);
  assert.equal(saved, 0); assert.equal(requests, 0); assert.equal(JSON.stringify(database), original);
});

test('a verified isolated bootstrap prepares a detached baseline and exact owner without mutation', () => {
  const { database, user } = fixture('controller');
  database.grades = [{ id: 'G495', studentId: 'S1', classId: 'C1', yearId: 'Y1', mark: 10 }];
  const { context: c } = environment({ client: true, database, user });
  const original = JSON.stringify(database), prepared = c.SchoolOfficeSync.prepareLogin495(database, user);
  assert.equal(JSON.stringify(database), original);
  assert.deepEqual(clone(prepared.owner), { schoolId: 'SCH-OFFICE495', userId: user.id, username: user.username });
  database.settings.officeBaseline = prepared.baseline;
  database.grades[0].mark = 20;
  assert.equal(prepared.baseline.grades[0].mark, 10);
  assert.equal(c.SchoolOfficeSync.changes(prepared.baseline, c.SchoolOfficeSync.snapshot(database, user), database)[0].after.mark, 20);
});

test('original review approval publication chain passes office and existing native grade guards', () => {
  const { context: c } = environment(), input = gradePublication(c), original = JSON.stringify(input);
  assert.equal(c.SchoolNativeOffice403.validate(input).ok, true);
  assert.equal(JSON.stringify(input), original, 'office authority/replay is private');
  const changes = c.SchoolDelta250.diff(input.before, input.after);
  const result = c.SchoolNativeApi337.validate({ ...clone(input), changes, operationId: 'O-mhgly8g0-synthetic495', livePublicationAccounts404: clone(input.before.users) });
  assert.equal(result.database.v12.gradeSubmissions[0].status, 'published');
  assert(result.database.v12.notifications.some(row => row.type === 'grade_publication404' && row.recipients.includes('STUDENT495')));
});

for (const [name, mutate] of [
  ['other actor', input => { input.officeChanges[1].after.userId = 'OTHER'; }],
  ['forged audit body', input => { input.officeChanges[1].after.userName = 'Forged'; }],
  ['unrelated record', input => { input.officeChanges[1].after.recordId = 'OTHER'; }],
  ['missing transition', input => { input.officeChanges.splice(2, 1); input.after.v12.operationLedger.splice(1, 1); }],
  ['existing audit rewrite', input => { input.before.v12.operationLedger.push(clone(input.officeChanges[1].after)); input.officeChanges[1].before = clone(input.officeChanges[1].after); input.officeChanges[1].after.reason = 'changed'; }]
]) test('office rejects ' + name + ' without changing its input', () => {
  const { context: c } = environment(), input = gradePublication(c); mutate(input);
  const original = JSON.stringify(input);
  assert.throws(() => c.SchoolNativeOffice403.validate(input));
  assert.equal(JSON.stringify(input), original);
});

test('current explicit student publication denial remains authoritative over mirrored users', () => {
  const { context: c } = environment(), input = gradePublication(c), changes = c.SchoolDelta250.diff(input.before, input.after), live = clone(input.before.users);
  live.find(row => row.id === 'STUDENT495').v12Permissions.grades.view = false;
  const result = c.SchoolNativeApi337.validate({ ...clone(input), changes, operationId: 'O-mhgly8g0-synthetic495', livePublicationAccounts404: live });
  assert.equal(result.database.v12.gradeSubmissions[0].status, 'published');
  assert(!(result.database.v12.notifications || []).some(row => row.type === 'grade_publication404' && row.recipients.includes('STUDENT495')));
});

function reauthenticationFixture495() {
  const { database, user } = fixture('controller'), { context: c } = environment({ client: true, database, user });
  database.grades = [{ id: 'G495', studentId: 'S1', classId: 'C1', yearId: 'Y1', mark: 10 }];
  database.settings.officeBaseline = c.SchoolOfficeSync.prepareLogin495(database, user).baseline;
  const cfg = { schoolId: database.settings.schoolCode, endpoint: database.settings.syncApiUrl }, installation = 'INSTALL-OFFICE495';
  database.settings.offlineAccount = { ...cfg, username: user.username, userId: user.id, installationId: installation };
  const incoming = clone(database); incoming.v12.tenant.revision = 6;
  incoming.users[0].officePermissions = { grades: { view: true, edit: false, post: false, approve: false } };
  const result = { ok: true, scoped: true, ...cfg, revision: 6, user: clone(incoming.users[0]), database: incoming };
  database.grades[0].mark = 20;
  database.settings.officePending = { requestId: 'O-mhgly8g0-reauth495', owner403: { schoolId: cfg.schoolId, userId: user.id }, snapshot: clone(database.settings.officeBaseline), changes: [{ table: 'grades', id: 'G495', before: { mark: 10 }, after: { mark: 20 } }], payloadJson: '{"immutableSynthetic495":true}', payloadHash: 'ORIGINAL-PAYLOAD-HASH495' };
  return { c, database, user, cfg, installation, result };
}

test('reauthentication refreshes authority without replacing edits, revision, baseline or original pending payload', () => {
  const { c, database, user, cfg, installation, result } = reauthenticationFixture495(), before = JSON.stringify(database), fresh = JSON.stringify(result);
  const prepared = c.SchoolOfficeSync.prepareReauthentication495(database, result, cfg, user.username, installation);
  assert.equal(prepared.preserved, true); assert.equal(prepared.account.officePermissions.grades.post, false);
  assert.deepEqual(clone(prepared.roleTemplates), []);
  assert.equal(JSON.stringify(database), before); assert.equal(JSON.stringify(result), fresh);
  prepared.account.name = 'detached copy'; assert.notEqual(result.user.name, prepared.account.name);
  assert.equal(database.grades[0].mark, 20); assert.equal(database.settings.officeBaseline.grades[0].mark, 10);
  assert.equal(database.v12.tenant.revision, 5); assert.equal(database.settings.officePending.payloadHash, 'ORIGINAL-PAYLOAD-HASH495');
});

for (const [name, change] of [
  ['different school', h => { h.result.schoolId = 'SCH-OTHER495'; }],
  ['different account identity', h => { h.result.database.users[0].id = 'OTHER495'; }],
  ['different canonical role', h => { h.result.database.users[0].role = 'accountant'; }],
  ['older server revision', h => { h.result.revision = 4; }],
  ['different pending owner', h => { h.database.settings.officePending.owner403.userId = 'OTHER495'; }],
  ['different bound installation', h => { h.database.settings.offlineAccount.installationId = 'OTHER495'; }],
  ['missing durable baseline', h => { delete h.database.settings.officeBaseline; }],
  ['disabled fresh account', h => { h.result.database.users[0].active = false; }]
]) test('reauthentication rejects ' + name + ' and leaves pending originals intact', () => {
  const h = reauthenticationFixture495(); change(h); const original = JSON.stringify(h.database);
  assert.throws(() => h.c.SchoolOfficeSync.prepareReauthentication495(h.database, h.result, h.cfg, h.user.username, h.installation), error => error.code === 'OFFICE_REAUTHENTICATION_CONFLICT');
  assert.equal(JSON.stringify(h.database), original);
});

test('native account-file marker requires its exact stored account and installation binding before sync', async () => {
  const h = reauthenticationFixture495(); let requests = 0;
  h.c.v1392SyncRequest = async () => { requests++; throw Error('must not send'); };
  h.c.__workspaceAccount495 = 'another-office'; h.c.__workspaceSchool = h.cfg.schoolId;
  const original = JSON.stringify(h.database);
  assert.equal(await h.c.SchoolOfficeSync.run(true), false); assert.equal(requests, 0); assert.equal(JSON.stringify(h.database), original);
});

test('actual transport classifier and office cache eligibility separate controller, vice and scoped branch manager', () => {
  for (const spec of transportCases495) {
    const { database, user } = fixture('controller'); Object.assign(user, { branchId: '' }, spec.user);
    if (spec.template) database.v12.roleTemplates250 = [{ id: user.role, active: true, permissions: { grades: { view: true } } }];
    const { context: c } = environment({ client: true, database, user });
    const file = path.join(root, 'Resources/Raw/admin-school-link.js'); vm.runInContext(fs.readFileSync(file, 'utf8'), c, { filename: file });
    assert.equal(c.SchoolAdminSchoolLink.manager(user), spec.administrative, spec.name + ' administrator');
    assert.equal(c.SchoolOfficeSync.eligible(user, database), spec.office, spec.name + ' office');
  }
});

test('explicit archive documents rights transport an original attachment without student demographic or approval grants', () => {
  const { database, user } = fixture('archivist'), { context: c } = environment({ client: true, database, user }), A = c.SchoolStudentAttachments292;
  user.officePermissions = { documents: { view: true, add: true, edit: true, print: true, export: true, approve: false, delete: false }, students: { view: true, add: false, edit: false } };
  A.init(database); const before = clone(database), baseline = c.SchoolOfficeSync.snapshot(database, user);
  const row = A.create(database, user, { studentId: 'S1', yearId: 'Y1', typeId: 'birthCertificate' }, { name: 'synthetic.pdf', data: 'data:application/pdf;base64,JVBERi0xLjc=' }, '2026-11-05T08:00:00.000Z');
  const changes = clone(c.SchoolOfficeSync.changes(baseline, c.SchoolOfficeSync.snapshot(database, user), database));
  assert.deepEqual(changes.map(change => change.table), ['studentAttachments292', 'v12.operationLedger']);
  assert.equal(c.SchoolNativeOffice403.validate({ before, after: database, actor: user, officeChanges: changes }).ok, true);
  const native = c.SchoolNativeApi337.validate({ before: clone(before), after: clone(database), actor: clone(user), changes: c.SchoolDelta250.diff(before, database), operationId: 'O-mhgly8g0-archive495' });
  assert.equal(native.database.studentAttachments292[0].data, row.data);
  const demographic = clone(database); demographic.students[0].name = 'Forbidden demographic';
  assert.throws(() => c.SchoolNativeOffice403.validate({ before: database, after: demographic, actor: user, officeChanges: [{ table: 'students', id: 'S1', before: database.students[0], after: demographic.students[0] }] }), /صلاحية/);
  assert.throws(() => A.review(database, user, row.id, 'approved', '', '2026-11-05T08:01:00.000Z'), /صلاحية/);
  assert.throws(() => A.remove(database, user, row.id, 'Synthetic forbidden removal', '2026-11-05T08:01:00.000Z'), /صلاحية/);
});

test('legacy archive accounts without documents retain their prior attachment authority', () => {
  const { database, user } = fixture('archivist'), { context: c } = environment({ client: true, database, user }), A = c.SchoolStudentAttachments292;
  user.officePermissions = { students: { view: true, add: false, edit: false } };
  assert.equal(A.can(database, user, 'add', { studentId: 'S1', yearId: 'Y1' }), false);
  database.v12.roleTemplates250 = [{ id: user.role, active: true, permissions: { students: { view: true, add: true, edit: false } }, scope: c.SchoolRolePermissions292Core.legacyScope() }];
  assert.equal(A.can(database, user, 'add', { studentId: 'S1', yearId: 'Y1' }), true);
  database.v12.roleTemplates250[0].permissions.students.add = false; user.permissionsV1393T = { students: { add: true } };
  assert.equal(A.can(database, user, 'add', { studentId: 'S1', yearId: 'Y1' }), false);
});

