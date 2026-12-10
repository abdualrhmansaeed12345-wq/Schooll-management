'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../../Resources/Raw/index.html'), 'utf8');
function script(id) {
  const opening = '<script id="' + id + '">';
  const start = html.indexOf(opening);
  assert.ok(start >= 0, 'Production script missing: ' + id);
  return html.slice(start + opening.length, html.indexOf('</script>', start));
}
const loadCode = html.slice(html.indexOf('function defaultDb(){'), html.indexOf('\nfunction saveDb('));
assert.ok(loadCode.includes('function loadDb(){'), 'Production loader was not extracted.');
const generation = 'a'.repeat(32);
const school = 'SCH-ABC234';
const sample = {
  settings: { schoolCode: school, workspaceOfficialAuthenticated: true, marker723: 'preserve' },
  users: [{ id: 'manager-1', username: 'manager', role: 'admin' }],
  payments: [{ id: 'P-1', amount: 235, idempotencyKey: 'payment-exact-key' }],
  _localSync302: { changes: [{ operationId: 'O-1', status: 'pending', hash: 'unchanged-hash' }] },
  _localSyncAck317: { userId: 'manager-1', groups: [{ id: 'G-1', completed: false }] }
};
let checks = 0;
function harness(options = {}) {
  const events = [], navigation = [], timers = new Map();
  let serial = 0, cacheReads = 0, provisioningCalls = 0, nativeReads = 0;
  class Storage {
    constructor() { this.values = new Map([['school.management.full.v1', options.stale || JSON.stringify({ settings: { schoolCode: 'SCH-OTHER2' }, users: [{ id: 'other-user' }] })]]); }
    getItem(key) { cacheReads++; return this.values.get(key) || null; }
    setItem(key, value) { this.values.set(String(key), String(value)); }
  }
  const storage = new Storage(), originalCache = storage.values.get('school.management.full.v1');
  const context = {
    DB_KEY: 'school.management.full.v1', Storage, localStorage: storage,
    console: { error() {}, warn() {} }, TextEncoder, TextDecoder,
    btoa: text => Buffer.from(text, 'binary').toString('base64'), atob: text => Buffer.from(text, 'base64').toString('binary'),
    setTimeout: fn => { timers.set(++serial, fn); return serial; }, clearTimeout: id => timers.delete(id), queueMicrotask: fn => events.push(fn),
    performance: { now: () => 0 },
    document: { readyState: 'loading', addEventListener: (name, fn) => { if (name === 'DOMContentLoaded') events.push(fn); }, getElementById: () => null, dispatchEvent() {} },
    __schoolNativeHost: options.native !== false,
    __schoolStartupIntegrity723: true,
    __schoolUiGeneration313: generation,
    __workspaceSchool: options.pristine ? '' : school,
    __schoolStartupWorkspace723: options.manifest || { version: 1, generation, hasSnapshot: !options.pristine, pristine: !!options.pristine, schoolId: options.pristine ? '' : school, isDemo: false },
    SchoolGradePolicyCore: { newYearDefaults326: () => ({}) },
    SchoolProvisioning449: { applyPristine(data) { provisioningCalls++; data.settings.schoolCode = school; } },
    schoolAppNavigate(url) { navigation.push(url); return true; }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(script('school-startup-integrity723'), context);
  vm.runInContext(script('school-v139-native-storage'), context);
  context.v139NativeDatabaseJson = () => {
    nativeReads++;
    if (options.readError) throw options.readError;
    return Object.prototype.hasOwnProperty.call(options, 'raw') ? options.raw : JSON.stringify(sample);
  };
  vm.runInContext(loadCode, context);
  return {
    context, navigation, storage, originalCache,
    load() { const value = vm.runInContext('loadDb()', context); context.db = value; return value; },
    finish() { events.splice(0).forEach(fn => fn()); },
    get cacheReads() { return cacheReads; }, get nativeReads() { return nativeReads; }, get provisioningCalls() { return provisioningCalls; }
  };
}
function blocked(name, options, code) {
  const h = harness(options);
  assert.throws(() => h.load(), error => error.startupCode723 === code, name);
  assert.equal(h.context.__schoolStartupFailure723.code, code, name);
  assert.equal(h.cacheReads, 0, name + ': a foreign browser cache was consulted');
  assert.equal(h.provisioningCalls, 0, name + ': a replacement school was provisioned');
  assert.equal(h.storage.values.get('school.management.full.v1'), h.originalCache, name + ': browser data changed');
  h.finish();
  assert.equal(h.context.v139NativeSaveJson('{}'), false, name + ': JSON writer bypassed integrity failure');
  assert.equal(h.context.v139NativeSaveDatabase403(sample), false, name + ': object writer bypassed integrity failure');
  assert.equal(h.context.v139NativeSavePrepared370({ payload: 'e30=', characters: 2 }), false, name + ': prepared writer bypassed integrity failure');
  assert.equal(h.context.v139FlushNativeSave(true), false, name + ': flush bypassed integrity failure');
  h.storage.setItem('school.management.full.v1', JSON.stringify(sample));
  assert.equal(h.storage.values.get('school.management.full.v1'), h.originalCache, name + ': legacy localStorage writer changed data');
  delete h.context.__schoolBaselineError428;
  assert.equal(h.context.v139NativeSaveJson('{}'), false, name + ': startup latch was cleared by unrelated baseline state');
  assert.equal(h.navigation.filter(url => url.startsWith('schoolapp://db-save')).length, 0, name + ': a disk save was dispatched');
  assert.equal(h.navigation.filter(url => url.includes('startup-failed723')).length, 1, name + ': native recovery did not receive the cause');
  checks++;
}

blocked('Corrupt persisted JSON', { raw: '{broken' }, 'JSON_INVALID');
blocked('Native getter throws with another school in WebView cache', { readError: new Error('synthetic bridge failure') }, 'READ_FAILED');
blocked('Native payload missing with another school in WebView cache', { raw: '' }, 'SNAPSHOT_MISSING');
blocked('Native getter returns a non-string', { raw: null }, 'READ_FAILED');
blocked('A different school reached the new renderer', { raw: JSON.stringify({ settings: { schoolCode: 'SCH-OTHER2' } }) }, 'SCHOOL_MISMATCH');
blocked('A missing school identity reached the new renderer', { raw: JSON.stringify({ settings: {}, users: [] }) }, 'SCHOOL_MISMATCH');
blocked('A demo payload reached the official workspace', { raw: JSON.stringify({ settings: { schoolCode: school, demoOffline: true } }) }, 'DEMO_MISMATCH');
blocked('A scalar JSON payload reached the new renderer', { raw: '7' }, 'SHAPE_INVALID');
blocked('A JSON array reached the new renderer', { raw: '[]' }, 'SHAPE_INVALID');
blocked('A null JSON payload reached the new renderer', { raw: 'null' }, 'SHAPE_INVALID');
blocked('Stale startup manifest', { manifest: { version: 1, generation: 'b'.repeat(32), hasSnapshot: true, pristine: false, schoolId: school, isDemo: false } }, 'MANIFEST_INVALID');
blocked('Missing snapshot cannot become a new school', { raw: '', manifest: { version: 1, generation, hasSnapshot: false, pristine: false, schoolId: school, isDemo: false } }, 'SNAPSHOT_MISSING');
blocked('A snapshot cannot enter an explicitly pristine workspace', { manifest: { version: 1, generation, hasSnapshot: false, pristine: true, schoolId: '', isDemo: false } }, 'SNAPSHOT_UNEXPECTED');

const healthy = harness();
const loaded = healthy.load();
assert.equal(loaded.settings.schoolCode, school);
for (const field of ['users', 'payments', '_localSync302', '_localSyncAck317'])
  assert.equal(JSON.stringify(loaded[field]), JSON.stringify(sample[field]), 'Preserved records changed: ' + field);
healthy.finish();
assert.equal(healthy.context.__schoolNativeSavePending, true, 'Healthy startup no longer queues the ordinary native save');
assert.equal(healthy.cacheReads, 0);
assert.equal(healthy.context.__schoolStartupFailure723, undefined);
checks++;

const pristine = harness({ pristine: true, raw: '' });
const fresh = pristine.load();
assert.equal(pristine.provisioningCalls, 1, 'A verified new installation no longer follows existing provisioning');
assert.equal(pristine.cacheReads, 0, 'New native setup adopted another school from WebView cache');
assert.equal(fresh.settings.schoolCode, school);
pristine.finish();
assert.equal(pristine.context.__schoolNativeSavePending, true);
checks++;

const baseline = harness({ raw: JSON.stringify({ ...sample, _localSync302: { basePatch428: {} } }) });
const baselineData = baseline.load();
assert.equal(baselineData.settings.schoolCode, school, 'An unavailable patch decoder discarded the saved identity');
assert.ok(baseline.context.__schoolBaselineError428, 'Existing baseline read-only protection was lost');
assert.equal(baseline.context.__schoolStartupFailure723, undefined, 'The established baseline recovery path was replaced');
baseline.finish();
assert.equal(baseline.context.v139NativeSaveDatabase403(baselineData), false);
checks++;

console.log(JSON.stringify({ ok: true, checks, test: 'production loadDb, native save entry points, recovery latch and pristine provisioning' }));
