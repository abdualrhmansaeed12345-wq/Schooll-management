'use strict';
// Executes the active native request/reply block extracted from index.html.
// A deterministic clock models a lost native reply without waiting100seconds.
// Only synthetic requests/data are used; there is no HTTP, native host or DB IO.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const test = require('node:test'), assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../../Resources/Raw/index.html'), 'utf8');
const start = source.indexOf('var syncSeq1392=0;window.__v131SyncPending=');
const complete = source.indexOf('window.v131NativeSyncComplete=function(id,ok,b64,error){', start);
const end = source.indexOf('\n};', complete) + 4;
assert(start >= 0 && complete > start && end > complete, 'Active native bridge markers must exist');
assert.equal(source.indexOf('var syncSeq1392=0;window.__v131SyncPending=', start + 1), -1);
const code = source.slice(start, end);
const encode = value => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value), 'utf8').toString('base64');
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const flush = () => new Promise(resolve => setImmediate(resolve));

function harness(options = {}) {
  let now = 0, counter = 0, parseCalls = 0; const timers = new Map(), navigations = [], replies = [];
  const w = { __schoolNativeHost: true, __schoolDesktopHost: true, db: { schoolId: 'SCH-QAREPLY478', outbox: [{ operationId: 'QA-478-PENDING', state: 'Pending', payload: 'original bytes' }] }, currentUser: { id: 'QA-USER478' }, __workspaceEpoch: 'QA-EPOCH478' };
  if (options.background) w.SchoolBackgroundSync349 = options.background;
  if (options.protocol !== undefined) w.__schoolBackgroundProtocol368 = options.protocol;
  w.schoolAppNavigate = url => { navigations.push(url); if (options.throwOnNavigate) throw options.throwOnNavigate; return options.bridgeReady !== false; };
  const sandbox = { window: w, Promise, Error, TextEncoder, TextDecoder, Date, JSON, Uint8Array,
    normalizeRequestBody1392: body => ({ ...body }), syncDeviceIdentity1392: () => 'QA-DEVICE478',
    utf8b641392: text => encode(text), b64utf81392: value => Buffer.from(value, 'base64').toString('utf8'),
    parseServerJson1392: text => { parseCalls++; return JSON.parse(text); },
    setTimeout: (fn, delay) => { const id = ++counter; timers.set(id, { fn, due: now + delay }); return id; },
    clearTimeout: id => timers.delete(id) };
  vm.createContext(sandbox); vm.runInContext(code, sandbox, { filename: 'Resources/Raw/index.html:native-reply', timeout: 1000 });
  function request(body = { action: 'synthetic_read478', schoolId: 'SCH-QAREPLY478' }) {
    const p = w.v131NativeRequest('https://example.invalid/api/sync', body), result = { state: 'pending', promise: p };
    p.then(value => { result.state = 'resolved'; result.value = value; replies.push(result); }, error => { result.state = 'rejected'; result.error = error; replies.push(result); });
    result.id = navigations.length ? new URL(navigations.at(-1)).searchParams.get('id') : Object.keys(w.__v131SyncPending).at(-1);
    return result;
  }
  function tick(ms) { now += ms; let guard = 0; for (;;) { const due = [...timers].filter(([, value]) => value.due <= now).sort((a, b) => a[1].due - b[1].due)[0]; if (!due) break; assert(++guard < 100); timers.delete(due[0]); due[1].fn(); } }
  return { w, request, tick, timers, navigations, replies, parseCalls: () => parseCalls, pending: () => Object.keys(w.__v131SyncPending), outbox: () => JSON.stringify(w.db.outbox) };
}

test('lost native reply expires at100seconds, settles once and releases pending payload/timer', async () => {
  const h = harness(), before = h.outbox(), request = h.request();
  h.tick(99_999); await flush(); assert.equal(request.state, 'pending'); assert.equal(h.pending().length, 1);
  h.tick(1); await flush(); assert.equal(request.state, 'rejected'); assert.match(request.error.message, /مهلة/);
  assert.deepEqual(h.pending(), []); assert.equal(h.timers.size, 0); assert.equal(h.replies.length, 1); assert.equal(h.outbox(), before);
});
test('a subsequent request works after a missing-reply timeout', async () => {
  const h = harness(), first = h.request(); h.tick(100_000); await flush(); assert.equal(first.state, 'rejected');
  const second = h.request(); assert.notEqual(first.id, second.id);
  h.w.v131NativeSyncComplete(second.id, true, encode({ ok: true, marker: 'new request' }), ''); await flush();
  assert.equal(second.state, 'resolved'); assert.equal(second.value.marker, 'new request'); assert.equal(h.pending().length, 0);
});
test('bridge-unavailable rejection removes the timer and request immediately', async () => {
  const h = harness({ bridgeReady: false }), request = h.request(); await flush();
  assert.equal(request.state, 'rejected'); assert.equal(request.error.code, 'NATIVE_BRIDGE_UNAVAILABLE'); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
});
test('a synchronous navigation error does not leave a busy native request', async () => {
  const error = new Error('synthetic navigation failure'), h = harness({ throwOnNavigate: error }), request = h.request(); await flush();
  assert.equal(request.error, error); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
});
test('normal completion resolves once and cancels its deadline', async () => {
  const h = harness(), request = h.request(); h.w.v131NativeSyncComplete(request.id, true, encode({ ok: true, marker: 478 }), ''); await flush();
  assert.equal(request.state, 'resolved'); assert.equal(request.value.marker, 478); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
  h.tick(200_000); h.w.v131NativeSyncComplete(request.id, false, '', 'late failure'); await flush(); assert.equal(h.replies.length, 1); assert.equal(request.state, 'resolved');
});
test('structured server rejection preserves its diagnostic and releases the request', async () => {
  const h = harness(), request = h.request(); h.w.v131NativeSyncComplete(request.id, false, '', '__SCHOOL_SERVER_ERROR__' + JSON.stringify({ ok: false, code: 'QA_REJECT478', httpStatus: 409, message: 'synthetic conflict' })); await flush();
  assert.equal(request.state, 'rejected'); assert.equal(request.error.code, 'QA_REJECT478'); assert.equal(request.error.status, 409); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
});
test('malformed response JSON rejects rather than retaining a spinner indefinitely', async () => {
  const h = harness(), request = h.request(); h.w.v131NativeSyncComplete(request.id, true, encode('not JSON'), ''); await flush();
  assert.equal(request.state, 'rejected'); assert.match(request.error.message, /استجابة/); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
});
test('an ordered multipart reply resolves the complete original result', async () => {
  const h = harness(), request = h.request(), payload = encode({ ok: true, marker: 'multipart478' });
  h.w.v131NativeSyncBegin(request.id, payload.length); h.w.v131NativeSyncChunk(request.id, 0, payload.slice(0, 13)); h.w.v131NativeSyncChunk(request.id, 13, payload.slice(13)); h.w.v131NativeSyncComplete(request.id, true, '', ''); await flush();
  assert.equal(request.state, 'resolved'); assert.equal(request.value.marker, 'multipart478'); assert.equal(h.pending().length, 0);
});
test('out-of-order response chunks reject without accepting partial data', async () => {
  const h = harness(), request = h.request(), payload = encode({ ok: true });
  h.w.v131NativeSyncBegin(request.id, payload.length); h.w.v131NativeSyncChunk(request.id, 1, payload); h.w.v131NativeSyncComplete(request.id, true, '', ''); await flush();
  assert.equal(request.state, 'rejected'); assert.equal(h.parseCalls(), 0); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
});
test('incomplete response chunks reject without accepting partial data', async () => {
  const h = harness(), request = h.request(), payload = encode({ ok: true });
  h.w.v131NativeSyncBegin(request.id, payload.length); h.w.v131NativeSyncChunk(request.id, 0, payload.slice(0, -1)); h.w.v131NativeSyncComplete(request.id, true, '', ''); await flush();
  assert.equal(request.state, 'rejected'); assert.equal(h.parseCalls(), 0); assert.equal(h.pending().length, 0);
});
test('a stalled background parser retains the deadline and late completion cannot accept data', async () => {
  const work = deferred(), h = harness({ background: { planningAvailable368: () => true, response434: () => work.promise } }), request = h.request(), before = h.outbox();
  h.w.v131NativeSyncComplete(request.id, true, 'a'.repeat(512 * 1024 + 1), '');
  assert.equal(h.w.__v131SyncPending[request.id].parsing434, true); assert.equal(h.timers.size, 1);
  h.tick(100_000); await flush(); assert.equal(request.state, 'rejected'); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
  work.resolve({ ok: true, marker: 'too late' }); await flush(); assert.equal(h.replies.length, 1); assert.equal(request.state, 'rejected'); assert.equal(h.outbox(), before);
});
test('background parser rejection releases payload and timer', async () => {
  const work = deferred(), h = harness({ background: { planningAvailable368: () => true, response434: () => work.promise } }), request = h.request();
  h.w.v131NativeSyncComplete(request.id, true, 'a'.repeat(512 * 1024 + 1), ''); work.reject(new Error('synthetic parser failure')); await flush();
  assert.equal(request.state, 'rejected'); assert.match(request.error.message, /synthetic parser/); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
});
test('a workspace change during background parsing rejects the old result', async () => {
  const work = deferred(), h = harness({ background: { planningAvailable368: () => true, response434: () => work.promise } }), request = h.request();
  h.w.v131NativeSyncComplete(request.id, true, 'a'.repeat(512 * 1024 + 1), ''); h.w.__workspaceEpoch = 'DIFFERENT-QA-EPOCH'; work.resolve({ ok: true }); await flush();
  assert.equal(request.state, 'rejected'); assert.equal(request.error.code, 'SESSION_CHANGED'); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
});
test('duplicate completion while parsing starts only one background parse', async () => {
  const work = deferred(); let calls = 0; const h = harness({ background: { planningAvailable368: () => true, response434: () => { calls++; return work.promise; } } }), request = h.request(), payload = 'a'.repeat(512 * 1024 + 1);
  h.w.v131NativeSyncComplete(request.id, true, payload, ''); h.w.v131NativeSyncComplete(request.id, true, payload, ''); assert.equal(calls, 1);
  work.resolve({ ok: true }); await flush(); assert.equal(request.state, 'resolved'); assert.equal(h.replies.length, 1); assert.equal(h.pending().length, 0);
});
test('late begin/chunk/completion for expired request cannot release a newer request', async () => {
  const h = harness(), first = h.request(); h.tick(100_000); await flush(); const second = h.request(), payload = encode({ ok: true });
  h.w.v131NativeSyncBegin(first.id, payload.length); h.w.v131NativeSyncChunk(first.id, 0, payload); h.w.v131NativeSyncComplete(first.id, true, '', ''); await flush();
  assert.deepEqual(h.pending(), [second.id]); assert.equal(second.state, 'pending'); assert.equal(h.timers.size, 1); assert.equal(h.parseCalls(), 0);
  h.w.v131NativeSyncComplete(second.id, true, payload, ''); await flush(); assert.equal(second.state, 'resolved'); assert.equal(h.replies.length, 2); assert.equal(h.pending().length, 0);
});
test('required background protocol fails explicitly when its worker is unavailable', async () => {
  const h = harness({ protocol: 1 }), request = h.request(); h.w.v131NativeSyncComplete(request.id, true, 'a'.repeat(512 * 1024 + 1), ''); await flush();
  assert.equal(request.state, 'rejected'); assert.equal(request.error.code, 'BACKGROUND_RESPONSE_UNAVAILABLE'); assert.equal(h.parseCalls(), 0); assert.equal(h.pending().length, 0); assert.equal(h.timers.size, 0);
});
