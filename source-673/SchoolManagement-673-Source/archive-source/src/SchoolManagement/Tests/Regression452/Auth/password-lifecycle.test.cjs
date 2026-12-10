'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const root = path.resolve(__dirname, '../../..');
const C = require(path.join(root, 'Resources/Raw/workspace-core.js'));
const source = fs.readFileSync(path.join(root, 'Resources/Raw/password-change.js'), 'utf8');
const school = 'SCH-QAAUTH452';
const lan = 'https://192.168.137.1:7443/api/sync';
const vpn = 'https://100.100.100.100:7443/api/sync';
const oldPassword = 'Synthetic452-Initial9';
const newPassword = 'Synthetic452-Personal9';
const copy = value => structuredClone(value);
function initial(extra = {}) {
  return { id: 'T452', username: 'syntheticteacher452', role: 'teacher', active: true,
    password: oldPassword, temporaryPassword: oldPassword, mustChangePassword: true,
    forcePasswordChange: true, passwordVersion: 1, passwordResetAt: '2026-10-28T12:00:00.000Z', ...extra };
}
function completed(extra = {}) {
  return initial({ password: '', temporaryPassword: '', passwordVersion: 2, passwordSetupVersion: 2,
    passwordChangedAt: '2026-10-28T12:05:00.000Z', firstLoginCompletedAt: '2026-10-28T12:05:00.000Z',
    mustChangePassword: false, forcePasswordChange: false, ...extra });
}
function harness({ account = initial(), store = new Map(), endpoint = lan, schoolId = school, linked = false, native = false } = {}) {
  const fields = new Map(), events = [], calls = [], notifications = [];
  function element() {
    const node = { value: '', textContent: '', disabled: false, children: [], descendantIds: [],
      classList: { contains: () => false }, focus() {},
      remove() { if (fields.get(this.id) === this) fields.delete(this.id); for (const id of this.descendantIds) fields.delete(id); },
      set innerHTML(html) { this.markup = html; for (const match of html.matchAll(/\bid="([^"]+)"/g)) { const child = element(); child.id = match[1]; this.descendantIds.push(child.id); fields.set(child.id, child); } },
      get innerHTML() { return this.markup || ''; } };
    return node;
  }
  const content = element(); content.children = [{}]; fields.set('content', content); fields.set('shellView', element());
  const document = { getElementById: id => fields.get(id) || null, querySelector: selector => fields.get(selector.slice(1)) || null,
    addEventListener() {}, createElement: element, body: { appendChild: node => fields.set(node.id, node) } };
  const storage = { get length() { return store.size; }, key: index => [...store.keys()][index] ?? null,
    getItem: key => store.get(String(key)) ?? null, setItem: (key, value) => store.set(String(key), String(value)) };
  const db = { settings: { schoolCode: schoolId, syncUrl: endpoint }, users: [account], v12: { tenant: { schoolId, registered: linked, revision: linked ? 3 : 0 } } };
  const w = { db, currentUser: account, SchoolWorkspaceCore: C, crypto: webcrypto, __schoolDesktopHost: false,
    __schoolNativeHost: native, __schoolNativeInstallationId: 'SYNTHETIC452-PHONE-INSTALLATION',
    __v113SessionPassword: oldPassword, SchoolV12: { sessionPassword: oldPassword },
    SchoolOfflineData: { committed: async () => events.push('committed') },
    SchoolLogin: { rememberPassword406: () => events.push('existing-secure-remember-hook') },
    SchoolNativeServices: { resetNotifications: () => notifications.push('reset') },
    SchoolServer: { config: () => ({ schoolId }) }, schoolAppNavigate: uri => events.push(uri),
    toast() {}, go() {}, saveDb: () => { events.push('save'); return true; },
    v1392SyncRequest: async (action, body) => { calls.push({ action, body }); throw Error('No server boundary configured'); } };
  const context = { window: w, document, localStorage: storage, navigator: { onLine: true },
    crypto: webcrypto, TextEncoder, Uint8Array, btoa, setTimeout, clearTimeout, console };
  vm.runInNewContext(source, context, { filename: 'password-change.js' });
  return { w, fields, events, calls, store, storage, account, reload: options => harness({ account: copy(w.db.users[0]), store, endpoint: w.db.settings.syncUrl, schoolId: w.db.settings.schoolCode, linked, native, ...options }),
    defer() { assert.equal(w.SchoolPassword.showForced(), true); fields.get('opFirstLater395').onclick(); assert.equal(fields.has('opPasswordMask'), false); } };
}
function legacyReminder(h, endpoint = h.w.db.settings.syncUrl, user = h.account) {
  return ['school.password-reminder395:' + JSON.stringify([h.w.db.settings.schoolCode, endpoint, String(user.id), user.username.toLowerCase()]),
    JSON.stringify([user.passwordResetAt || '', user.passwordResetRequestedAt || '', user.passwordVersion || '', user.passwordSalt || user.salt || '', user.passwordChangedAt || ''])];
}

test('a new phone account shows one first-password form, without duplicating its DOM', () => {
  const h = harness(); assert.equal(h.w.SchoolPassword.shouldPrompt(), true);
  assert.equal(h.w.SchoolPassword.showForced(), true); const first = h.fields.get('opPasswordMask');
  assert.equal(h.w.SchoolPassword.showForced(), true); assert.equal(h.fields.get('opPasswordMask'), first);
});
test('Later persists the first-login reminder without changing any account credential or flag', () => {
  const h = harness(), before = JSON.stringify(h.account); h.defer();
  assert.equal(JSON.stringify(h.account), before); assert.equal(h.w.SchoolPassword.shouldPrompt(), true);
  assert.equal(h.reload().w.SchoolPassword.showForced(), false);
  assert(!JSON.stringify([...h.store]).includes(oldPassword)); assert.equal(h.events.length, 0);
});
test('a deferred first-login form stays deferred after LAN changes to VPN and after reopening the phone', () => {
  const h = harness(); h.defer();
  const next = h.reload({ endpoint: vpn }); assert.equal(next.w.SchoolPassword.shouldAutoPrompt395(), false);
  assert.equal(next.w.SchoolPassword.showForced(), false);
  assert.equal(next.reload({ endpoint: lan }).w.SchoolPassword.shouldAutoPrompt395(), false);
});
test('an existing 395 deferral follows the same school/account from its old LAN URL to VPN', () => {
  const h = harness(); h.store.set(...legacyReminder(h));
  const next = h.reload({ endpoint: vpn }); assert.equal(next.w.SchoolPassword.shouldAutoPrompt395(), false);
  assert.equal(next.reload().w.SchoolPassword.showForced(), false);
});
test('deferral never crosses a school or a different user even when IDs or names are reused', () => {
  const h = harness(); h.defer();
  assert.equal(h.reload({ schoolId: 'SCH-QAOTHER452' }).w.SchoolPassword.shouldAutoPrompt395(), true);
  assert.equal(h.reload({ account: initial({ id: 'T453' }) }).w.SchoolPassword.shouldAutoPrompt395(), true);
  assert.equal(h.reload({ account: initial({ username: 'anotherteacher452' }) }).w.SchoolPassword.shouldAutoPrompt395(), true);
});
test('a stale legacy deferral cannot dismiss the next administrator reset', () => {
  const h = harness(); h.store.set(...legacyReminder(h));
  const reset = { ...h.account, passwordResetAt: '2026-10-28T13:00:00Z', passwordVersion: 2 };
  assert.equal(h.reload({ endpoint: vpn, account: reset }).w.SchoolPassword.shouldAutoPrompt395(), true);
});
test('legacy timestamps are compared as instants, so a completed password does not reopen due to an offset', () => {
  const h = harness({ account: completed({ passwordSetupVersion: undefined, mustChangePassword: true, forcePasswordChange: true,
    passwordResetAt: '2026-10-29T02:00:00+03:00', passwordChangedAt: '2026-10-28T23:05:00Z' }) });
  assert.equal(h.w.SchoolPassword.shouldPrompt(), false);
});
test('a new credential generation remains pending even when the administrator clock is behind completion', () => {
  const h = harness({ account: completed({ passwordVersion: 3, passwordSetupVersion: 2, mustChangePassword: true, forcePasswordChange: true,
    passwordResetAt: '2026-10-28T11:00:00Z' }) });
  assert.equal(h.w.SchoolPassword.shouldPrompt(), true);
});
test('a later explicit reset request is not hidden by an older reset timestamp', () => {
  const h = harness({ account: completed({ mustChangePassword: true, passwordResetRequestedAt: '2026-10-28T13:00:00Z' }) });
  assert.equal(h.w.SchoolPassword.shouldPrompt(), true);
});
test('a newer reset timestamp and a temporary password each preserve a genuine forced change', () => {
  for (const change of [{ passwordResetAt: '2026-10-28T13:00:00Z' }, { temporaryPassword: oldPassword }]) {
    const h = harness({ account: completed({ ...change, mustChangePassword: true, forcePasswordChange: true }) });
    assert.equal(h.w.SchoolPassword.shouldPrompt(), true);
  }
});
test('malformed completion/reset timestamps are not evidence that the password change finished', () => {
  for (const change of [{ passwordChangedAt: 'not-a-date', firstLoginCompletedAt: '', passwordResetAt: 'before' }, { passwordResetAt: 'invalid' }]) {
    const h = harness({ account: completed({ ...change, mustChangePassword: true }) });
    assert.equal(h.w.SchoolPassword.shouldPrompt(), true);
  }
});
test('an account without a forced-change flag does not receive a new first-login form', () => {
  const h = harness({ account: completed({ passwordChangedAt: '', firstLoginCompletedAt: '', passwordSetupVersion: 0 }) });
  assert.equal(h.w.SchoolPassword.shouldPrompt(), false); assert.equal(h.w.SchoolPassword.showForced(), false);
});
test('local successful change uses real PBKDF2, survives reload, and still rejects the former password', async () => {
  const h = harness(); assert.equal(await h.w.SchoolPassword.change(oldPassword, newPassword, newPassword), true);
  assert.match(h.account.passwordHash, /^PBKDF2-SHA256\$600000\$/);
  assert.equal(await C.verifyPassword(h.account, newPassword, webcrypto), true);
  assert.equal(await C.verifyPassword(h.account, oldPassword, webcrypto), false);
  assert.equal(h.account.passwordSetupVersion, h.account.passwordVersion);
  assert.equal(h.account.mustChangePassword, false); assert.equal(h.account.forcePasswordChange, false);
  assert(h.account.firstLoginCompletedAt); assert.equal(h.reload().w.SchoolPassword.showForced(), false);
});
test('a real administrator securePassword reset reopens the form after the earlier change and deferral', async () => {
  const h = harness(); h.defer(); await h.w.SchoolPassword.change(oldPassword, newPassword, newPassword);
  const reset = copy(h.account); await C.securePassword(reset, 'Synthetic452-Reset9', webcrypto);
  reset.passwordResetAt = '2026-10-27T00:00:00Z';
  const next = h.reload({ endpoint: vpn, account: reset }); assert.equal(next.w.SchoolPassword.shouldAutoPrompt395(), true);
  assert.equal(next.w.SchoolPassword.showForced(), true);
});
test('linked change uses returned completion metadata and waits for durable save before native session persistence', async () => {
  const h = harness({ linked: true, native: true }); const server = copy(h.account);
  await C.securePassword(server, newPassword, webcrypto);
  Object.assign(server, { password: '', temporaryPassword: '', mustChangePassword: false, forcePasswordChange: false,
    passwordChangedAt: '2026-10-28T13:00:00Z', firstLoginCompletedAt: '2026-10-28T13:00:00Z', passwordSetupVersion: server.passwordVersion, sessionVersion: 4 });
  h.w.v1392SyncRequest = async (action, body) => { h.calls.push({ action, body }); return { ok: true, revision: 4, credential: copy(server) }; };
  await h.w.SchoolPassword.change(oldPassword, newPassword, newPassword);
  assert.equal(h.calls.length, 1); assert.equal(h.calls[0].action, 'change_password');
  assert.equal(h.calls[0].body.password, oldPassword); assert.equal(h.calls[0].body.newPassword, newPassword);
  assert.equal(h.account.passwordChangedAt, server.passwordChangedAt); assert.equal(h.account.firstLoginCompletedAt, server.firstLoginCompletedAt);
  assert.equal(h.account.passwordHash, server.passwordHash); assert.equal(h.reload().w.SchoolPassword.showForced(), false);
  assert(h.events.indexOf('save') < h.events.indexOf('committed'));
  assert(h.events.indexOf('committed') < h.events.indexOf('schoolapp://session-set'));
});
test('legacy linked replies do not invent a server completion timestamp', async () => {
  const h = harness({ linked: true }); h.w.v1392SyncRequest = async () => ({ ok: true, revision: 4 });
  await h.w.SchoolPassword.change(oldPassword, newPassword, newPassword);
  assert.equal(h.account.firstLoginCompletedAt, undefined); assert.equal(h.account.passwordChangedAt, undefined);
  assert.equal(h.account.passwordSetupVersion, undefined); assert.equal(h.w.SchoolPassword.shouldPrompt(), false);
});
test('an incorrect current password neither changes the account nor contacts the password endpoint', async () => {
  const h = harness({ linked: true }), before = JSON.stringify(h.account);
  await assert.rejects(h.w.SchoolPassword.change('Wrong452', newPassword, newPassword), /الحالية غير صحيحة/);
  assert.equal(JSON.stringify(h.account), before); assert.equal(h.calls.length, 0); assert.equal(h.events.length, 0);
});
test('a failed password request never records a completion or suppresses the pending form', async () => {
  const h = harness({ linked: true }), before = JSON.stringify(h.account);
  h.w.v1392SyncRequest = async () => { throw Error('Synthetic endpoint rejection'); };
  await assert.rejects(h.w.SchoolPassword.change(oldPassword, newPassword, newPassword), /Synthetic endpoint rejection/);
  assert.equal(JSON.stringify(h.account), before); assert.equal(h.store.size, 0); assert.equal(h.w.SchoolPassword.shouldAutoPrompt395(), true);
});
test('storage failure does not silently mark a pending change as deferred or completed', () => {
  const h = harness(); h.storage.getItem = () => { throw Error('Synthetic read failure'); };
  assert.equal(h.w.SchoolPassword.shouldAutoPrompt395(), true);
  assert.equal(h.w.SchoolPassword.showForced(), true);
  h.storage.setItem = () => { throw Error('Synthetic write failure'); };
  h.fields.get('opFirstLater395').onclick(); assert(h.fields.get('opPasswordMask'));
  assert.match(h.fields.get('opFirstError').textContent, /تعذر حفظ التأجيل/);
});
