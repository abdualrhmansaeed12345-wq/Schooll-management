'use strict';
// Exercise the loaded workspace/session modules with a deterministic native
// transport and clock. These are synthetic boundary tests, not device proof.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const app = path.resolve(__dirname, '../..');
const entrySource = fs.readFileSync(process.env.SCHOOL_SESSION737_ENTRY || path.join(app, 'Resources/Raw/entry-workspace.js'), 'utf8');
const sessionSource = fs.readFileSync(path.join(app, 'Resources/Raw/session-continuity250.js'), 'utf8');
const index = fs.readFileSync(path.join(app, 'Resources/Raw/index.html'), 'utf8');
assert(index.includes('<script src="entry-workspace.js"></script>'));
assert(index.includes('<script src="session-continuity250.js"></script>'));

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return {promise, resolve};
}
async function microtasks() { for (let i = 0; i < 12; i++) await Promise.resolve(); }
function observe(promise) {
  const state = {settled: false};
  promise.then(value => Object.assign(state, {settled: true, value}), error => Object.assign(state, {settled: true, error}));
  return state;
}

function host(options = {}) {
  let now = 0, nextTimer = 1;
  const timers = new Map(), storage = new Map([['school.session.view250', 'synthetic-view737']]);
  const calls = {navigate: [], save: 0, committed: 0, pause: 0, resume: 0, presentation: [], toasts: []};
  const errorNode = {textContent: ''};
  const user = {id: 'SYNTHETIC-USER737', username: 'synthetic-manager737', role: 'admin'};
  const credentials = {username: user.username, password: 'synthetic-test-only737', schoolId: 'SCH-SYNTH737'};
  const persisted = {username: user.username}, biometric = {synthetic: true};
  const w = {
    currentUser: user, __workspaceEpoch: 'SYNTHETIC-EPOCH737-A',
    __schoolNativeSession: credentials, __schoolSessionPersist: persisted, __spBiometricEnrollment: biometric,
    db: {settings: {schoolCode: credentials.schoolId}, users: [user],
      v12: {tenant: {registered: true, schoolId: credentials.schoolId}},
      _localSyncV2: options.missingManagerMarker ? {} : {workspaceManagerId720: user.id},
      _localSyncAck317: {operations: [{operationId: 'KEEP-OP737', payloadHash: 'synthetic-hash737', status: 'Pending'}]}},
    SchoolEntryIsolation: {native: true, demo: false, locked: () => true},
    SchoolAdminSchoolLink: {manager: account => account === user},
    SchoolAutoSync: {
      pause() { calls.pause++; return () => calls.resume++; },
      saveLocal370(data) { calls.save++; assert.equal(data, w.db); return options.save ? options.save.promise : Promise.resolve(true); },
    },
    SchoolOfflineData: {committed() { calls.committed++; return options.committed ? options.committed.promise : Promise.resolve(true); }},
    SchoolV1393Targeted: {logoutToLogin(refocus, preserveUsername) {
      assert.equal(w.__schoolNativeSession, null);
      assert.equal(w.__schoolSessionPersist, null);
      assert.equal(w.__spBiometricEnrollment, null);
      calls.presentation.push({refocus, preserveUsername}); w.currentUser = null;
    }},
    schoolAppNavigate(value) { calls.navigate.push(new URL(value)); return true; },
    toast: message => calls.toasts.push(message),
  };
  const d = {readyState: 'loading', addEventListener() {}, getElementById: id => ['entryError', 'spLoginError'].includes(id) ? errorNode : null};
  class ClockDate extends Date { static now() { return now; } }
  const context = vm.createContext({window: w, document: d, URL, URLSearchParams, Date: ClockDate, console,
    localStorage: {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key)},
    setTimeout: (callback, delay) => { const id = nextTimer++; timers.set(id, {callback, at: now + delay}); return id; },
    clearTimeout: id => timers.delete(id)});
  vm.runInContext(entrySource, context, {filename: 'actual-entry-workspace.js'});
  vm.runInContext(sessionSource, context, {filename: 'actual-session-continuity250.js'});
  async function advance(milliseconds) {
    const end = now + milliseconds;
    for (;;) {
      const item = [...timers].filter(([, value]) => value.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!item) break;
      now = item[1].at; timers.delete(item[0]); item[1].callback(); await microtasks();
    }
    now = end; await microtasks();
  }
  function retained() {
    assert.equal(w.currentUser, user);
    assert.equal(w.__schoolNativeSession, credentials);
    assert.equal(w.__schoolSessionPersist, persisted);
    assert.equal(w.__spBiometricEnrollment, biometric);
    assert.equal(storage.get('school.session.view250'), 'synthetic-view737');
    assert.deepEqual(calls.presentation, []);
  }
  function receive(request, result) { w.SchoolWorkspaceEntry.receive(request.searchParams.get('id'), result); }
  return {w, calls, storage, timers, advance, retained, receive, errorNode};
}

for (const delay of [75000, 305000]) {
  test('delayed native ACK after ' + delay + 'ms still completes the actual logout without an early session clear', async () => {
    const h = host(), original = JSON.stringify(h.w.db);
    const operation = h.w.SchoolWorkspaceEntry.logout(true), state = observe(operation);
    await microtasks();
    assert.equal(h.calls.navigate.length, 1); const request = h.calls.navigate[0];
    assert.equal(request.hostname, 'workspace-logout');
    assert.equal(request.searchParams.get('epoch'), 'SYNTHETIC-EPOCH737-A');
    await h.advance(delay);
    assert.equal(state.settled, false, 'The real native save is still pending; no success or early timeout is allowed.');
    assert.equal(h.w.SchoolWorkspaceEntry.isLeaving(), true); h.retained();
    // The native host updates its epoch after its real flush and before replying.
    h.w.__workspaceEpoch = 'SYNTHETIC-EPOCH737-B';
    h.receive(request, {ok: true});
    assert.equal(await operation, true); await microtasks();
    assert.equal(state.value, true); assert.equal(h.w.currentUser, null);
    assert.equal(h.storage.has('school.session.view250'), false);
    assert.deepEqual(h.calls.presentation, [{refocus: false, preserveUsername: true}]);
    assert.equal(h.w.SchoolWorkspaceEntry.isLeaving(), false); assert.equal(h.timers.size, 0);
    assert.equal(JSON.stringify(h.w.db), original); assert.equal(h.calls.resume, 0);
  });
}

test('logout expires at its bounded360000ms deadline and a late successful reply cannot clear the session', async () => {
  const h = host(), operation = h.w.SchoolWorkspaceEntry.logout(), state = observe(operation);
  await microtasks(); const request = h.calls.navigate[0];
  await h.advance(359999); assert.equal(state.settled, false); h.retained();
  await h.advance(1); assert.equal(await operation, false);
  assert.equal(h.w.SchoolWorkspaceEntry.isLeaving(), false); assert.match(h.errorNode.textContent, /تأخر تأكيد/);
  h.receive(request, {ok: true}); await microtasks(); h.retained();
  assert.equal(h.calls.resume, 0, 'An uncertain timeout must keep the original sync pause.');
  assert.equal(h.timers.size, 0);
});

test('a rejected native ACK retains credentials, original operations and the authenticated view', async () => {
  const h = host(), original = JSON.stringify(h.w.db), operation = h.w.SchoolWorkspaceEntry.logout();
  await microtasks(); await h.advance(75000);
  h.receive(h.calls.navigate[0], {ok: false, message: 'synthetic flush rejected737'});
  assert.equal(await operation, false); h.retained();
  assert.equal(h.errorNode.textContent, 'synthetic flush rejected737');
  assert.equal(h.calls.resume, 1); assert.equal(h.w.SchoolWorkspaceEntry.isLeaving(), false);
  assert.equal(JSON.stringify(h.w.db), original); assert.equal(h.timers.size, 0);
});

test('a stale reply from an expired request cannot finish a later logout in the new native epoch', async () => {
  const h = host(), first = h.w.SchoolWorkspaceEntry.logout();
  await microtasks(); const old = h.calls.navigate[0];
  await h.advance(360000); assert.equal(await first, false);
  h.w.__workspaceEpoch = 'SYNTHETIC-EPOCH737-B';
  const second = h.w.SchoolWorkspaceEntry.logout(), state = observe(second);
  await microtasks(); const current = h.calls.navigate[1];
  assert.notEqual(current.searchParams.get('id'), old.searchParams.get('id'));
  assert.equal(current.searchParams.get('epoch'), 'SYNTHETIC-EPOCH737-B');
  h.receive(old, {ok: true}); h.w.SchoolWorkspaceEntry.receive('UNKNOWN737', {ok: true});
  await h.advance(75000); assert.equal(state.settled, false); h.retained();
  h.w.__workspaceEpoch = 'SYNTHETIC-EPOCH737-C'; h.receive(current, {ok: true});
  assert.equal(await second, true); assert.equal(h.calls.presentation.length, 1);
});

test('concurrent logout clicks share one native request and one ACK without replacing the first options', async () => {
  const h = host(), first = h.w.SchoolWorkspaceEntry.logout(false), second = h.w.SchoolWorkspaceEntry.logout(true);
  assert.equal(first, second); await microtasks();
  assert.equal(h.calls.navigate.length, 1); assert.equal(h.calls.pause, 1);
  await h.advance(75000); h.retained(); h.receive(h.calls.navigate[0], {ok: true});
  assert.equal(await first, true); assert.equal(await second, true);
  assert.deepEqual(h.calls.presentation, [{refocus: false, preserveUsername: false}]);
});

test('the manager-marker save and committed guard remain mandatory before sending native logout', async () => {
  const save = deferred(), committed = deferred(), h = host({missingManagerMarker: true, save, committed});
  const operations = JSON.stringify(h.w.db._localSyncAck317), operation = h.w.SchoolWorkspaceEntry.logout();
  await microtasks(); assert.equal(h.calls.save, 1); assert.equal(h.calls.committed, 0);
  await h.advance(75000); h.retained(); assert.equal(h.calls.navigate.length, 0);
  save.resolve(true); await microtasks(); assert.equal(h.calls.committed, 1);
  assert.equal(h.calls.navigate.length, 0); h.retained();
  committed.resolve(false); assert.equal(await operation, false); h.retained();
  assert.equal(h.calls.navigate.length, 0); assert.match(h.errorNode.textContent, /لم يؤكد الجهاز حفظ/);
  assert.equal(JSON.stringify(h.w.db._localSyncAck317), operations);
  assert.equal(h.w.db._localSyncV2.workspaceManagerId720, 'SYNTHETIC-USER737');
});

test('ordinary native workspace commands keep their existing60000ms deadline', async () => {
  const h = host(), state = observe(h.w.SchoolWorkspaceEntry.back());
  await microtasks(); assert.equal(h.calls.navigate[0].hostname, 'workspace-switch');
  await h.advance(59999); assert.equal(state.settled, false);
  await h.advance(1); assert.equal(state.settled, true);
  assert.equal(state.error?.code, 'WORKSPACE_COMMAND_TIMEOUT495'); h.retained();
});
