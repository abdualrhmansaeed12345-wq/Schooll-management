'use strict';
// Pure synthetic VM/WebCrypto acceptance. No process, network, native host,
// filesystem mutation, school data, or operating-system credential access.
const test = require('node:test'), assert = require('node:assert/strict');
const { webcrypto, pbkdf2Sync, createHash } = require('node:crypto');
const { clone, environment, fixture } = require('./helpers.cjs');
const installation = 'INSTALL-OFFICE495';

function setup(role = 'controller') {
  const { database, user } = fixture(role);
  Object.assign(user, { passwordVersion: 3, passwordChangedAt: '2026-11-05T08:00:00.000Z', passwordResetAt: '2026-11-04T08:00:00.000Z', passwordSetupVersion: 3, sessionVersion: 4, mustChangePassword: false, forcePasswordChange: false });
  const cfg = { schoolId: database.settings.schoolCode, endpoint: database.settings.syncApiUrl };
  database.settings.offlineAccount = { ...cfg, userId: user.id, username: user.username, installationId: installation, downloadedAt: '2026-11-05T08:00:00.000Z' };
  const { context: c } = environment({ client: true, database, user, crypto: webcrypto });
  database.settings.officeBaseline = c.SchoolOfficeSync.prepareLogin495(database, user).baseline;
  const result = { ok: true, accountAuthenticated: true, scoped: true, ...cfg, revision: 5, user: clone(user), database };
  return { c, database, user, cfg, result, api: c.SchoolOfficeSync };
}

async function prepared(password = 'Legacy valid 495', role) {
  const h = setup(role);
  const plan = await h.api.prepareCredential495(h.database, h.result, h.cfg, h.user.username, password, installation);
  h.database.settings.offlineAccount.credential495 = clone(plan.credential495);
  return { ...h, password, plan };
}

test('authenticated legacy short password gets an independent PBKDF2 verifier without changing password lifecycle', async () => {
  const h = setup(), before = JSON.stringify(h.database), password = '7';
  const plan = await h.api.prepareCredential495(h.database, h.result, h.cfg, h.user.username, password, installation);
  assert.equal(JSON.stringify(h.database), before);
  assert.deepEqual(Object.keys(plan), ['credential495']);
  const stored = plan.credential495;
  assert.equal(stored.passwordHash, 'PBKDF2-SHA256$600000$' + pbkdf2Sync(password, stored.passwordSalt, 600000, 32, 'sha256').toString('hex'));
  assert.match(stored.passwordSalt, /^[a-f0-9]{32}$/);
  assert.deepEqual(Object.keys(stored).sort(), ['version','schoolId','endpoint','userId','username','installationId','serverStamp','passwordSalt','passwordHash','passwordAlgorithm'].sort());
  h.database.settings.offlineAccount.credential495 = clone(stored);
  assert.equal(await h.api.verifyOffline495(h.database, h.user, password, installation), true);
  assert.equal(await h.api.verifyOffline495(h.database, h.user, 'wrong', installation), false);
  assert.equal(h.user.passwordHash, undefined); assert.equal(h.user.passwordSalt, undefined);
  assert.equal(h.user.passwordVersion, 3); assert.equal(h.user.mustChangePassword, false);
});

test('local account verifier survives a persisted/reopened cache with no password fields on the account', async () => {
  const h = await prepared(), reopened = clone(h.database);
  const { context: c } = environment({ client: true, database: reopened, crypto: webcrypto });
  assert.equal(await c.SchoolOfficeSync.verifyOffline495(reopened, reopened.users[0], h.password, installation), true);
  assert.equal(reopened.users[0].passwordHash, undefined);
  assert.equal(reopened.users[0].password, undefined);
});

test('authenticated verifier plan rejects incomplete or cross-account responses before deriving or mutating', async () => {
  const changes = [
    ['unauthenticated', h => { h.result.accountAuthenticated = false; }],
    ['unscoped response', h => { h.result.scoped = false; }],
    ['another school', h => { h.result.schoolId = 'SCH-OTHER495'; }],
    ['another endpoint', h => { h.result.endpoint = 'https://other495.fixture.invalid/api/sync'; }],
    ['invalid revision', h => { h.result.revision = -1; }],
    ['another response user', h => { h.result.user.id = 'OTHER495'; }],
    ['ambiguous user list', h => { h.database.users.push({ ...h.user, id: 'OTHER495' }); }],
    ['manager workspace', h => { h.database._localSync302 = { revision: 5, baseDatabase: {} }; }],
    ['admin ACK original', h => { h.database._localSyncAck317 = { operations: [{ status: 'Pending', payloadJson: 'immutable' }] }; }],
    ['unscoped cache', h => { delete h.database.settings.officeScoped; delete h.database.v12.scopedBootstrap; }],
    ['contradictory tenant', h => { h.database.v12.tenant.schoolId = 'SCH-OTHER495'; }],
    ['disabled actor', h => { h.user.active = false; }],
    ['full administrator', h => { h.user.isFullAdmin = true; }]
  ];
  for (const [name, mutate] of changes) {
    const h = setup(); mutate(h); const before = JSON.stringify(h.database);
    h.c.SchoolWorkspaceCore.localCredential495 = async () => { throw Error('must reject before KDF'); };
    await assert.rejects(h.api.prepareCredential495(h.database, h.result, h.cfg, h.user.username, '7', installation), error => error.code === 'OFFICE_CREDENTIAL_BINDING495', name);
    assert.equal(JSON.stringify(h.database), before, name);
  }
});

test('existing scoped reauthentication requires its exact old account binding while a new server generation can replace the verifier', async () => {
  const h = await prepared(), incoming = clone(h.database);
  delete incoming.settings.offlineAccount;
  incoming.users[0].passwordVersion++; incoming.users[0].sessionVersion++;
  const result = { ...h.result, revision: 6, database: incoming, user: clone(incoming.users[0]) };
  const before = JSON.stringify(h.database);
  const next = await h.api.prepareCredential495(h.database, result, h.cfg, h.user.username, 'New valid password 495', installation);
  assert.equal(JSON.stringify(h.database), before);
  assert.notEqual(next.credential495.serverStamp, h.plan.credential495.serverStamp);
  h.database.settings.offlineAccount.installationId = 'OTHER-DEVICE495';
  await assert.rejects(h.api.prepareCredential495(h.database, result, h.cfg, h.user.username, 'New valid password 495', installation), error => error.code === 'OFFICE_CREDENTIAL_BINDING495');
});

test('permission-only refresh retains a detached verifier while every credential-generation field invalidates it', async () => {
  const h = await prepared(), binding = h.database.settings.offlineAccount, fresh = clone(h.user);
  fresh.officePermissions = { grades: { view: true, edit: false, approve: false } };
  const retained = h.api.retainCredential495(binding, clone(binding), fresh);
  assert.deepEqual(clone(retained), clone(h.plan.credential495));
  retained.passwordSalt = '0'.repeat(32);
  assert.notEqual(binding.credential495.passwordSalt, retained.passwordSalt);
  for (const field of ['passwordVersion','passwordChangedAt','passwordResetAt','passwordResetRequestedAt','passwordSetupVersion','sessionVersion']) {
    const changed = clone(fresh); changed[field] = field.endsWith('Version') ? 99 : '2026-11-06T08:00:00.000Z';
    assert.equal(h.api.retainCredential495(binding, clone(binding), changed), null, field);
  }
  for (const field of ['schoolId','endpoint','userId','username','installationId']) {
    const changed = clone(binding); changed[field] = 'OTHER495';
    assert.equal(h.api.retainCredential495(binding, changed, fresh), null, field);
  }
  const absence = clone(fresh); absence.passwordResetRequestedAt = null;
  assert.equal(h.api.retainCredential495(binding, binding, absence), null, 'absence and null are not conflated');
});

test('tampered or stale local metadata never falls through to an older account hash or plaintext', async () => {
  const h = await prepared(), original = clone(h.database.settings.offlineAccount.credential495);
  Object.assign(h.user, { passwordSalt: 'synthetic-old-salt495', passwordHash: createHash('sha256').update('synthetic-old-salt495|old').digest('hex'), password: 'plain' });
  for (const mutate of [
    stored => { stored.schoolId = 'SCH-OTHER495'; },
    stored => { stored.userId = 'OTHER495'; },
    stored => { stored.installationId = 'OTHER495'; },
    stored => { stored.serverStamp = '[]'; },
    stored => { stored.passwordHash = 'PBKDF2-SHA256$1$' + '0'.repeat(64); },
    stored => { stored.version = 2; }
  ]) {
    h.database.settings.offlineAccount.credential495 = clone(original); mutate(h.database.settings.offlineAccount.credential495);
    assert.equal(await h.api.verifyOffline495(h.database, h.user, 'old', installation), false);
    assert.equal(await h.api.verifyOffline495(h.database, h.user, 'plain', installation), false);
  }
  h.database.settings.offlineAccount.credential495 = clone(original); h.user.passwordVersion++;
  assert.equal(await h.api.verifyOffline495(h.database, h.user, h.password, installation), false);
});

test('legacy hashed scoped cache remains usable only with exact binding and no plaintext fallback', async () => {
  const h = setup();
  Object.assign(h.user, { passwordSalt: 'synthetic-legacy-salt495', passwordHash: createHash('sha256').update('synthetic-legacy-salt495|Legacy495').digest('hex') });
  assert.equal(await h.api.verifyOffline495(h.database, h.user, 'Legacy495', installation), true);
  assert.equal(await h.api.verifyOffline495(h.database, h.user, 'Legacy495', 'OTHER495'), false);
  const stale = clone(h.user); h.user.passwordVersion++;
  assert.equal(await h.api.verifyOffline495(h.database, stale, 'Legacy495', installation), false);
  delete h.user.passwordSalt; delete h.user.passwordHash; h.user.password = 'Legacy495';
  assert.equal(await h.api.verifyOffline495(h.database, h.user, 'Legacy495', installation), false);
});

test('account verifier rejects an account switch or credential-generation change during asynchronous work', async () => {
  const h = setup(), factory = h.c.SchoolWorkspaceCore.localCredential495;
  h.c.SchoolWorkspaceCore.localCredential495 = async (...args) => { const result = await factory(...args); h.user.sessionVersion++; return result; };
  await assert.rejects(h.api.prepareCredential495(h.database, h.result, h.cfg, h.user.username, 'Legacy495', installation), error => error.code === 'OFFICE_CREDENTIAL_CONTEXT_CHANGED495');
  const v = await prepared(), verify = v.c.SchoolWorkspaceCore.verifyPassword;
  v.c.SchoolWorkspaceCore.verifyPassword = async (...args) => { const result = await verify(...args); v.database.settings.offlineAccount.installationId = 'OTHER495'; return result; };
  assert.equal(await v.api.verifyOffline495(v.database, v.user, v.password, installation), false);
});

test('real office poll retains local verifier across permission refresh and drops it on a server password reset', async () => {
  const h = await prepared(), stored = clone(h.plan.credential495);
  let revision = 6, reset = false, calls = 0;
  h.c.v1392SyncRequest = async (_action, payload) => {
    calls++;
    const database = clone(h.database);
    delete database.settings.officeBaseline; delete database.settings.officePending; delete database.settings.offlineAccount;
    database.users[0].officePermissions = { grades: { view: true, edit: false, approve: false, post: false } };
    if (reset) { database.users[0].passwordVersion++; database.users[0].sessionVersion++; database.users[0].passwordResetAt = '2026-11-06T08:00:00.000Z'; }
    return { ok: true, schoolId: h.cfg.schoolId, revision: revision++, database, viewMode349: 'full', viewHash349: (reset ? 'b' : 'a').repeat(64), officeOperations403Version: 1, officeConditional403Version: 1, requestId: payload.requestId, acknowledged: payload.requestId ? [payload.requestId] : [] };
  };
  assert.equal(await h.api.run(true), true);
  assert.equal(h.user.officePermissions.grades.approve, false);
  assert.deepEqual(clone(h.database.settings.offlineAccount.credential495), stored);
  assert.equal(await h.api.verifyOffline495(h.database, h.user, h.password, installation), true);
  reset = true;
  assert.equal(await h.api.run(true), true);
  assert.equal(Object.hasOwn(h.database.settings.offlineAccount, 'credential495'), false);
  assert.equal(h.database.users[0].passwordHash, undefined);
  assert.equal(await h.api.verifyOffline495(h.database, h.user, h.password, installation), false);
  assert.equal(calls, 2);
});

test('native office projection carries reset/session metadata but never account verifier secrets', () => {
  const h = setup();
  Object.assign(h.user, { passwordSalt: 'synthetic-secret-salt495', passwordHash: 'synthetic-secret-hash495', password: 'synthetic-secret-password495' });
  const out = h.c.SchoolNativeOffice403.project({ database: h.database, actor: clone(h.user) }).database;
  assert.equal(out.users[0].sessionVersion, 4); assert.equal(out.users[0].passwordVersion, 3);
  for (const key of ['passwordSalt','passwordHash','password','temporaryPassword']) assert.equal(out.users[0][key], undefined, key);
  assert.equal(out.settings.offlineAccount, undefined);
});

function changedReply(h) {
  const user = clone(h.user);
  Object.assign(user, { passwordVersion: 4, passwordSetupVersion: 4, sessionVersion: 5, passwordChangedAt: '2026-11-05T09:00:00.000Z', firstLoginCompletedAt: '2026-11-05T09:00:00.000Z', updatedAt: '2026-11-05T09:00:00.000Z', mustChangePassword: false, forcePasswordChange: false });
  const credential = Object.fromEntries(['id','passwordVersion','passwordChangedAt','sessionVersion','firstLoginCompletedAt','passwordSetupVersion','updatedAt','mustChangePassword','forcePasswordChange'].map(key => [key, user[key]]));
  Object.assign(credential, { passwordSalt: 'synthetic-server-salt495', passwordHash: 'synthetic-server-hash495', passwordAlgorithm: 'pbkdf2-sha256', password: '', temporaryPassword: '' });
  return { ok: true, revision: 6, schoolId: h.cfg.schoolId, user, credential, alreadyApplied: false, passwordKdf387Version: 1, accountAuthenticated: true, adminKeyVerified: false, syncAuthorized: true, managerCredential375Version: 1 };
}

test('actual change_password reply shape prepares a replacement local verifier before any local mutation', async () => {
  const h = await prepared(), response = changedReply(h), before = JSON.stringify(h.database), exactReply = JSON.stringify(response), next = 'ChangedPassword495';
  const plan = await h.api.prepareChangedCredential495(h.database, h.user, response, next, installation);
  assert.equal(JSON.stringify(h.database), before); assert.equal(JSON.stringify(response), exactReply);
  assert.deepEqual(Object.keys(plan).sort(), ['credential495','generation495']);
  assert.notEqual(plan.credential495.passwordHash, response.credential.passwordHash, 'local verifier is independent from the server verifier');
  for (const key of ['passwordVersion','passwordChangedAt','passwordResetAt','passwordResetRequestedAt','passwordSetupVersion','sessionVersion']) {
    if (Object.hasOwn(plan.generation495, key)) h.user[key] = plan.generation495[key]; else delete h.user[key];
  }
  h.database.settings.offlineAccount.credential495 = clone(plan.credential495);
  assert.equal(await h.api.verifyOffline495(h.database, h.user, next, installation), true);
  assert.equal(await h.api.verifyOffline495(h.database, h.user, h.password, installation), false);
  assert.notEqual(h.api.retainCredential495(h.database.settings.offlineAccount, h.database.settings.offlineAccount, clone(response.user)), null);
});

test('changed credential planning refuses nonauthentic or mismatched change responses without touching data', async () => {
  for (const [name, mutate] of [
    ['failed response', response => { response.ok = false; }],
    ['missing authentication', response => { delete response.accountAuthenticated; }],
    ['unsupported password contract', response => { response.passwordKdf387Version = 0; }],
    ['wrong school', response => { response.schoolId = 'SCH-OTHER495'; }],
    ['wrong user', response => { response.user.id = 'OTHER495'; }],
    ['wrong credential owner', response => { response.credential.id = 'OTHER495'; }],
    ['different role', response => { response.user.role = 'accountant'; }],
    ['old revision', response => { response.revision = 4; }],
    ['mismatched lifecycle', response => { response.credential.sessionVersion++; }]
  ]) {
    const h = setup(), response = changedReply(h); mutate(response); const before = JSON.stringify(h.database);
    h.c.SchoolWorkspaceCore.localCredential495 = async () => { throw Error('must reject before KDF'); };
    await assert.rejects(h.api.prepareChangedCredential495(h.database, h.user, response, 'ChangedPassword495', installation), error => error.code === 'OFFICE_CHANGED_CREDENTIAL_INVALID495', name);
    assert.equal(JSON.stringify(h.database), before, name);
  }
});

test('a changed local credential generation invalidates login and change-password plans already being derived', async () => {
  for (const changed of [false, true]) {
    const h = setup(), incoming = clone(h.database), result = { ...h.result, database: incoming, user: clone(incoming.users[0]) }, response = changedReply(h), original = h.c.SchoolWorkspaceCore.localCredential495;
    h.c.SchoolWorkspaceCore.localCredential495 = async (...args) => { const verifier = await original(...args); h.user.sessionVersion++; return verifier; };
    const pending = changed ? h.api.prepareChangedCredential495(h.database, h.user, response, 'ChangedPassword495', installation) : h.api.prepareCredential495(h.database, result, h.cfg, h.user.username, 'ChangedPassword495', installation);
    await assert.rejects(pending, error => error.code === 'OFFICE_CREDENTIAL_CONTEXT_CHANGED495');
    assert.equal(h.database.settings.offlineAccount.credential495, undefined);
  }
});
