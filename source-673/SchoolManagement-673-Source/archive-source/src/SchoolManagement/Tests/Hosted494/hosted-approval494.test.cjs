'use strict';
// Regression fixture: actual hosted JS/policy/password modules.
// Synthetic native boundary stages an immutable draft before checking admission;
// that boundary is separately exercised by the compiled Hosted494 handler target.
// All identities/accounts are synthetic. No network, OS helper, grant issuer,
// production database, or MAUI entry point is available in this fixture.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const root = process.env.HOSTED494_SOURCE_ROOT || path.resolve(__dirname, '../..');
const raw = path.join(root, 'Resources', 'Raw');
const core = require(path.join(raw, 'hosted-school489-core.js'));
const setup = require(path.join(raw, 'school-setup-core.js'));
const workspace = require(path.join(raw, 'workspace-core.js'));
const source = fs.readFileSync(process.env.HOSTED494_CLIENT_FILE || path.join(raw, 'hosted-school489.js'), 'utf8');
const endpoint = 'https://synthetic-audit494.example/api/sync';
const input = { endpoint, schoolName: 'Synthetic Audit School 494', username: 'owner494',
  password: 'Fixture494Pass1', confirmPassword: 'Fixture494Pass1', invite: 'A'.repeat(43) };
const clone = value => JSON.parse(JSON.stringify(value));
function newState() {
  return { drafts: new Map(), approved: new Set(), requested: [], incoming: [],
    network: [], trust: [], mounts: [], server: new Map() };
}
function harness(state) {
  const original = { settings: { schoolCode: 'SCH-AAAAAA' }, students: [{ id: 9 }],
    _localSyncAck317: { operations: [{ id: 'keep-original', status: 'Pending' }] } };
  const before = JSON.stringify(original);
  const document = { readyState: 'loading', addEventListener() {}, getElementById() { return null; } };
  const w = { document, currentUser: null, db: original, crypto: webcrypto,
    __schoolNativeHosted489: true, __schoolNativeMultiSchool489: true,
    __workspaceEpoch: 'synthetic-epoch494', __schoolUiGeneration313: 'synthetic-document494',
    SchoolHostedCore489: core, SchoolSetupCore: setup, SchoolWorkspaceCore: workspace,
    SchoolEntryIsolation: { demo: false },
    SchoolOfflineData: { installationId: () => 'synthetic-device494' },
    defaultDb: () => ({ settings: {}, users: [], students: [] }),
    localStorage: { setItem() {}, getItem() { return null; } },
    SchoolWorkspaceEntry: { async loginSchool489(username, password, schoolId) {
      assert.equal(username, input.username); assert.equal(password, input.password);
      state.mounts.push(schoolId);
    } }
  };
  function requireAdmission(school) {
    if (!state.approved.has(school)) {
      state.requested.push(school);
      throw Object.assign(Error('SYNTHETIC_DEVICE_APPROVAL_REQUIRED'), { code: 'DEVICE_APPROVAL_REQUIRED' });
    }
  }
  w.schoolAppNavigate = text => {
    const url = new URL(text), id = url.searchParams.get('id');
    const request = clone(w.__schoolHostedRequests489[id]);
    queueMicrotask(() => {
      try {
        const key = request.endpoint + '\n' + request.username;
        let result;
        if (request.action === 'draft-read') {
          const saved = state.drafts.get(key);
          if (saved) requireAdmission(saved.settings.schoolCode);
          result = { ok: true, database: saved ? clone(saved) : null };
        } else if (request.action === 'draft-save') {
          state.incoming.push(clone(request.database));
          core.validateDraft(request.database, request.endpoint, request.username);
          if (state.drafts.has(key) && JSON.stringify(state.drafts.get(key)) !== JSON.stringify(request.database)) throw Error('SYNTHETIC_DRAFT_CONFLICT');
          if (!state.drafts.has(key)) state.drafts.set(key, clone(request.database));
          requireAdmission(state.drafts.get(key).settings.schoolCode);
          result = { ok: true, database: clone(request.database) };
        } else if (request.action === 'trust') {
          requireAdmission(request.schoolId); state.trust.push(request.schoolId);
          result = { ok: true, profile: { version: 1, schoolId: request.schoolId,
            endpoint: request.endpoint, mode: 'hosted-primary489' } };
        } else throw Error('Unexpected bridge action: ' + request.action);
        w.SchoolHosted489.receive(id, result);
      } catch (error) { w.SchoolHosted489.receive(id, { ok: false, code: error.code, message: error.message }); }
    });
    return true;
  };
  w.v1392WebPost = async (url, body) => {
    assert.equal(url, endpoint);
    if (body.action !== 'ping' && !body.schoolId) throw Error('WINDOWS_NATIVE_REQUIRES_ADMITTED_SCHOOL_ID');
    if (body.schoolId) requireAdmission(core.school(body.schoolId));
    state.network.push(clone(body));
    if (body.action === 'health') return { ok: true, hostedPrimary489Version: 1,
      hostedRegistration489Enabled: true, hostedEndpoint489: endpoint, storageWritable: true,
      syncAckVersion: 317, operationDeltaVersion: 1 };
    if (body.action === 'ping') {
      if (!state.server.has(body.schoolId)) throw Object.assign(Error('SYNTHETIC_MISSING'), { code: 'SCHOOL_NOT_REGISTERED' });
      return { ok: true, schoolId: body.schoolId, revision: 0 };
    }
    if (body.action === 'hosted_register489') {
      state.server.set(body.schoolId, clone(body.database));
      return { ok: true, schoolId: body.schoolId, revision: 0, roundtripVerified: true,
        hostedPrimary489Version: 1, endpoint };
    }
    throw Error('Unexpected synthetic HTTP action');
  };
  w.window = w;
  vm.runInNewContext(source, { window: w, document, URL, setTimeout, clearTimeout,
    TextEncoder, TextDecoder, Uint8Array, console }, { filename: 'actual-hosted-school489.js' });
  return { create: changes => w.SchoolHosted489.create({ ...input, ...changes }),
    unchanged: () => assert.equal(JSON.stringify(original), before) };
}

async function pending() {
  const state = newState(), first = harness(state);
  await assert.rejects(first.create(), { code: 'DEVICE_APPROVAL_REQUIRED' });
  assert.equal(state.drafts.size, 1);
  const draft = [...state.drafts.values()][0], school = draft.settings.schoolCode;
  assert.deepEqual(state.requested, [school]);
  assert.equal(state.network.length, 0); assert.equal(state.trust.length, 0); assert.equal(state.mounts.length, 0);
  assert.equal(state.approved.size, 0); first.unchanged();
  assert.equal(JSON.stringify(draft).includes(input.password), false);
  assert.equal(JSON.stringify(draft).includes(input.invite), false);
  return { state, first, draft, school, before: JSON.stringify(draft) };
}
for (const reload of [false, true]) test('one exact admission resumes the durable draft, reload=' + reload, async () => {
  const { state, first, school, before } = await pending();
  state.approved.add(school);
  const retry = reload ? harness(state) : first;
  await retry.create();
  assert.deepEqual(state.requested, [school]); assert.equal(state.incoming.length, 1);
  assert.deepEqual(state.mounts, [school]); assert.deepEqual(state.trust, [school]);
  assert.equal(JSON.stringify([...state.drafts.values()][0]), before);
  assert.equal(state.network.find(x => x.action === 'hosted_register489').schoolId, school);
  first.unchanged(); retry.unchanged();
});
test('rejected approval and page reload never expose, regenerate, send or mount the pending school', async () => {
  const { state, first, school, before } = await pending();
  const retry = harness(state); await assert.rejects(retry.create(), { code: 'DEVICE_APPROVAL_REQUIRED' });
  assert.deepEqual(state.requested, [school, school]); assert.equal(state.incoming.length, 1);
  assert.equal(state.network.length, 0); assert.equal(state.trust.length, 0); assert.equal(state.mounts.length, 0);
  assert.equal(JSON.stringify([...state.drafts.values()][0]), before); assert.equal(state.approved.size, 0);
  first.unchanged(); retry.unchanged();
});
test('approval of a different school does not authorize the saved draft', async () => {
  const { state, school, before } = await pending(); state.approved.add('SCH-ZZZZZZ');
  const retry = harness(state); await assert.rejects(retry.create(), { code: 'DEVICE_APPROVAL_REQUIRED' });
  assert.deepEqual(state.requested, [school, school]); assert.equal(state.incoming.length, 1);
  assert.deepEqual([...state.approved], ['SCH-ZZZZZZ']); assert.equal(state.network.length, 0);
  assert.equal(JSON.stringify([...state.drafts.values()][0]), before); retry.unchanged();
});
test('health identifies only the admitted draft school and carries no registration credential', async () => {
  const { state, school } = await pending(); state.approved.add(school); await harness(state).create();
  const health = state.network.find(x => x.action === 'health');
  assert.deepEqual(health, { action: 'health', schoolId: school });
});
for (const change of ['name', 'password']) test('changed ' + change + ' cannot replace an admitted saved draft or reach HTTP', async () => {
  const { state, school, before } = await pending(); state.approved.add(school);
  const retry = harness(state);
  await assert.rejects(retry.create(change === 'name' ? { schoolName: 'Different synthetic school' } :
    { password: 'Different494Pass2', confirmPassword: 'Different494Pass2' }));
  assert.equal(state.incoming.length, 1); assert.equal(state.network.length, 0); assert.equal(state.mounts.length, 0);
  assert.equal(JSON.stringify([...state.drafts.values()][0]), before); retry.unchanged();
});
