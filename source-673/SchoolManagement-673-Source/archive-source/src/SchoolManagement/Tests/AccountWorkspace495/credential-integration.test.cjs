'use strict';
// Actual client modules with pure synthetic VM storage/transport. No network,
// processes, native services, real records, or operating-system state.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { webcrypto, pbkdf2Sync } = require('node:crypto');
const H = require('../Office495/helpers.cjs');
const installation = 'INSTALL-OFFICE495', oldPassword = 'OldPassword495', nextPassword = 'NewPassword495';
const fields = ['passwordVersion','passwordChangedAt','passwordResetAt','passwordResetRequestedAt','passwordSetupVersion','sessionVersion'];

async function setup() {
  const { database, user } = H.fixture('controller');
  Object.assign(user, { passwordVersion: 3, passwordSetupVersion: 3, sessionVersion: 4, passwordChangedAt: '2026-11-05T08:00:00.000Z', passwordResetAt: '2026-11-04T08:00:00.000Z', passwordResetRequestedAt: '2026-11-04T07:00:00.000Z', mustChangePassword: false, forcePasswordChange: false });
  const cfg = { schoolId: database.settings.schoolCode, endpoint: database.settings.syncApiUrl };
  database.settings.offlineAccount = { ...cfg, userId: user.id, username: user.username, installationId: installation };
  const { context: c } = H.environment({ client: true, database, user, crypto: webcrypto });
  c.__schoolNativeInstallationId = installation;
  database.settings.officeBaseline = c.SchoolOfficeSync.prepareLogin495(database, user).baseline;
  const result = { ok: true, accountAuthenticated: true, scoped: true, ...cfg, revision: 5, user: H.clone(user), database };
  database.settings.offlineAccount.credential495 = H.clone((await c.SchoolOfficeSync.prepareCredential495(database, result, cfg, user.username, oldPassword, installation)).credential495);
  const storage = new Map([['school.v1393.installation.id', installation]]), saves = [], requests = [], navigations = [];
  c.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) };
  c.saveDb = () => { saves.push(H.clone(c.db)); return true; };
  c.SchoolNativeServices = { resetNotifications() {} };
  c.schoolAppNavigate = url => { navigations.push(url); return true; };
  const serverDatabase = H.clone(database); delete serverDatabase.settings.offlineAccount; delete serverDatabase.settings.officeBaseline;
  const fresh = serverDatabase.users[0];
  Object.assign(fresh, { passwordVersion: 4, passwordSetupVersion: 4, sessionVersion: 5, passwordChangedAt: '2026-11-05T09:00:00.000Z', firstLoginCompletedAt: '2026-11-05T09:00:00.000Z', updatedAt: '2026-11-05T09:00:00.000Z', passwordResetAt: '2026-11-04T08:30:00.000Z', mustChangePassword: false, forcePasswordChange: false });
  delete fresh.passwordResetRequestedAt;
  const salt = '0123456789abcdef0123456789abcdef', credential = { id: fresh.id, passwordSalt: salt, passwordHash: 'PBKDF2-SHA256$600000$' + pbkdf2Sync(nextPassword, salt, 600000, 32, 'sha256').toString('hex'), passwordAlgorithm: 'pbkdf2-sha256', password: '', temporaryPassword: '' };
  for (const key of ['passwordVersion','passwordChangedAt','sessionVersion','firstLoginCompletedAt','passwordSetupVersion','updatedAt','mustChangePassword','forcePasswordChange']) credential[key] = fresh[key];
  const response = { ok: true, schoolId: cfg.schoolId, revision: 6, user: H.clone(fresh), credential, passwordKdf387Version: 1, accountAuthenticated: true, adminKeyVerified: false, syncAuthorized: true, alreadyApplied: false, managerCredential375Version: 1 };
  c.v1392SyncRequest = async (action, payload) => {
    requests.push({ action, payload: H.clone(payload), activeSchool: c.db.settings.schoolCode });
    if (action === 'change_password') return H.clone(response);
    assert.equal(action, 'office_sync');
    const projected = c.SchoolNativeOffice403.project({ database: H.clone(serverDatabase), actor: H.clone(fresh) }).database;
    return { ok: true, schoolId: cfg.schoolId, revision: 6, database: projected, viewMode349: 'full', viewHash349: 'a'.repeat(64), officeOperations403Version: 1, officeConditional403Version: 1, requestId: payload.requestId, acknowledged: payload.requestId ? [payload.requestId] : [] };
  };
  for (const name of ['offline-data.js','password-change.js']) vm.runInContext(fs.readFileSync(path.join(H.root, 'Resources/Raw', name), 'utf8'), c, { filename: 'actual-' + name });
  return { c, database, user, cfg, storage, saves, requests, navigations, response, serverDatabase };
}

function otherWorkspace(h) {
  const next = H.fixture('controller').database;
  next.settings.schoolCode = next.v12.tenant.schoolId = 'SCH-OTHER495';
  next.users[0].id = 'OTHER495'; next.users[0].username = 'other';
  h.c.db = next; h.c.currentUser = next.users[0]; h.c.__workspaceEpoch = 'OTHER-WORKSPACE495';
  return { next, exact: JSON.stringify(next) };
}

function delayed(h, object, name) {
  const original = object[name]; let release, entered;
  const gate = new Promise(resolve => { release = resolve; }), reached = new Promise(resolve => { entered = resolve; });
  object[name] = async (...args) => { const result = await original(...args); entered(); await gate; return result; };
  return { release, reached };
}

test('actual offline-data downloaded retains only same-generation verifier without replacing business baseline or pending originals', async () => {
  const h = await setup(), baseline = h.database.settings.officeBaseline;
  h.database.settings.officePending = { requestId: 'O-ORIGINAL495', payloadHash: 'IMMUTABLE495', changes: [] };
  const pending = h.database.settings.officePending, verifier = H.clone(h.database.settings.offlineAccount.credential495);
  h.user.officePermissions = { grades: { view: true, edit: false } };
  await h.c.SchoolOfflineData.downloaded(h.cfg, h.user);
  assert.equal(h.database.settings.officeBaseline, baseline); assert.equal(h.database.settings.officePending, pending);
  assert.deepEqual(H.clone(h.database.settings.offlineAccount.credential495), verifier);
  const persisted = JSON.parse(h.storage.get('school.management.full.v1'));
  assert.equal(await h.c.SchoolOfficeSync.verifyOffline495(persisted, persisted.users[0], oldPassword, installation), true);
  h.user.sessionVersion++;
  await h.c.SchoolOfflineData.downloaded(h.cfg, h.user);
  assert.equal(Object.hasOwn(h.database.settings.offlineAccount, 'credential495'), false);
  assert.equal(await h.c.SchoolPassword.matches(h.user, oldPassword), false);
});

test('actual successful password change preserves fresh server reset/session metadata and remains usable after safe-user office poll', async () => {
  const h = await setup();
  assert.equal(await h.c.SchoolPassword.change(oldPassword, nextPassword, nextPassword), true);
  assert.equal(h.requests[0].action, 'change_password'); assert.equal(h.requests[0].payload.password, oldPassword); assert.equal(h.requests[0].payload.newPassword, nextPassword);
  for (const key of fields) { assert.equal(Object.hasOwn(h.user, key), Object.hasOwn(h.response.user, key), key + ' presence'); assert.equal(h.user[key], h.response.user[key], key); }
  assert.equal(h.saves.length, 1); assert.equal(h.c.__v113SessionPassword, nextPassword);
  assert.equal(await h.c.SchoolPassword.matches(h.user, nextPassword), true);
  assert.equal(await h.c.SchoolPassword.matches(h.user, oldPassword), false);
  assert.equal(await h.c.SchoolOfficeSync.run(true), true);
  assert.equal(h.database.users[0].passwordHash, undefined); assert.equal(h.database.users[0].passwordSalt, undefined);
  assert.equal(await h.c.SchoolPassword.matches(h.c.currentUser, nextPassword), true);
  assert.equal(await h.c.SchoolPassword.matches(h.c.currentUser, oldPassword), false);
  assert.equal(h.requests.filter(row => row.action === 'change_password').length, 1);
});

for (const phase of ['verifyPassword','securePassword']) test('workspace switch during ' + phase + ' prevents the actual password transport entirely', async () => {
  const h = await setup(), pause = delayed(h, h.c.SchoolWorkspaceCore, phase), old = JSON.stringify(h.database);
  const changing = h.c.SchoolPassword.change(oldPassword, nextPassword, nextPassword);
  await pause.reached; const other = otherWorkspace(h); pause.release();
  await assert.rejects(changing, /تغيّ?ر|تغير/);
  assert.equal(h.requests.length, 0); assert.equal(h.saves.length, 0); assert.equal(JSON.stringify(other.next), other.exact); assert.equal(JSON.stringify(h.database), old);
});

test('workspace switch while the post-response local verifier is derived cannot save or alter either cache', async () => {
  const h = await setup(), pause = delayed(h, h.c.SchoolOfficeSync, 'prepareChangedCredential495'), old = JSON.stringify(h.database);
  const changing = h.c.SchoolPassword.change(oldPassword, nextPassword, nextPassword);
  await pause.reached; const other = otherWorkspace(h); pause.release();
  await assert.rejects(changing, /تغيّ?ر|تغير/);
  assert.equal(h.requests.length, 1, 'the original school accepted its request before the later local switch');
  assert.equal(h.saves.length, 0); assert.equal(JSON.stringify(other.next), other.exact); assert.equal(JSON.stringify(h.database), old);
  assert.equal(h.navigations.length, 0);
});

test('workspace epoch change on the same objects prevents a password transport after asynchronous validation', async () => {
  const h = await setup(), pause = delayed(h, h.c.SchoolWorkspaceCore, 'verifyPassword'), old = JSON.stringify(h.database);
  const changing = h.c.SchoolPassword.change(oldPassword, nextPassword, nextPassword);
  await pause.reached; h.c.__workspaceEpoch = 'NEW-GENERATION495'; pause.release();
  await assert.rejects(changing, /تغيّ?ر|تغير/);
  assert.equal(h.requests.length, 0); assert.equal(h.saves.length, 0); assert.equal(JSON.stringify(h.database), old);
});

test('a workspace switch during the native commit cannot install the previous account session into the next workspace', async () => {
  const h = await setup(); h.c.__schoolNativeHost = true;
  let release, entered;
  const reached = new Promise(resolve => { entered = resolve; });
  h.c.SchoolOfflineData.committed = () => { entered(); return new Promise(resolve => { release = resolve; }); };
  const changing = h.c.SchoolPassword.change(oldPassword, nextPassword, nextPassword);
  await reached; const other = otherWorkspace(h); release(true);
  await assert.rejects(changing, /تغيّ?ر|تغير/);
  assert.equal(h.saves.length, 1, 'the old cache was committed before the later workspace switch');
  assert.equal(JSON.stringify(other.next), other.exact); assert.equal(h.c.__schoolSessionPersist, undefined);
  assert.equal(h.navigations.length, 0);
});
