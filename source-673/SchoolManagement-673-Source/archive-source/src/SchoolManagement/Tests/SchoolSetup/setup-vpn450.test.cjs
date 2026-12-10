'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), https = require('node:https'), net = require('node:net'), { execFileSync, spawn } = require('node:child_process');
const source = process.env.SCHOOL_SETUP450_SOURCE || path.resolve(__dirname, '../../Tools/SchoolSetup');
const vpn = require(path.join(source, 'vpn-route450.cjs'));
const phone = require(path.join(source, 'phone-test.cjs'));
const area = fs.mkdtempSync(path.join(os.tmpdir(), 'SchoolManagement-Regression450-Setup-'));
const school = 'SCH-ABCDEFGH2345';
const baseProfile = { version: 1, schoolId: school, authorityId: 'LAN435-' + 'a'.repeat(32), localEndpoint: 'https://192.168.87.2:7443/api/sync', cloudEndpoint: '', certificateSha256: 'b'.repeat(64), mode: 'local-relay' };
const configured = { ...baseProfile, privateEndpoint: 'https://100.75.8.9:7443/api/sync' };
function fixture(label) {
  const root = fs.mkdtempSync(path.join(area, label + '-')), home = path.join(root, 'artifacts', 'LocalHost435', school), bridge = path.join(home, 'bridge');
  fs.mkdirSync(bridge, { recursive: true }); fs.mkdirSync(path.join(root, 'Public'));
  fs.writeFileSync(path.join(root, 'artifacts', 'LocalHost435', 'selected-school.json'), JSON.stringify({ schoolId: school }));
  for (const file of [path.join(bridge, 'school-connection.public.json'), path.join(root, 'Public', 'school-connection.public.json')]) fs.writeFileSync(file, JSON.stringify(baseProfile));
  fs.writeFileSync(path.join(root, 'Public', 'school-provisioning449.public.json'), JSON.stringify({ protocol: 1, schoolId: school, ownerKeyFingerprint: 'c'.repeat(64), reserved: true, profile: baseProfile }));
  fs.writeFileSync(path.join(bridge, 'local-host.json'), JSON.stringify({ profile: baseProfile, listen: '0.0.0.0:7443', backend: 'http://127.0.0.1:5153/api/sync', keyFile: 'fixture-key', certFile: 'fixture-cert', peerSecretFile: 'not-read', maxRequestBytes: 8388608, maxResponseBytes: 8388608 }));
  return { root, home, bridge, profile: path.join(bridge, 'school-connection.public.json') };
}
function status(hostName = school.toLowerCase(), nodeId = 'node-fixture-a') { return { BackendState: 'Running', CurrentTailnet: { Name: 'synthetic.invalid' }, Self: { ID: nodeId, HostName: hostName, Online: true, TailscaleIPs: ['100.75.8.9', 'fd7a:115c::1'], DNSName: '' } }; }
const readyCommand = async args => args[0] === 'status' ? JSON.stringify(status()) : '';
const noopProbe = async () => ({ ok: true });
const noReload = async () => 'fixture-reload';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const contentHash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

test('VPN address parser rejects malformed, public and noncanonical addresses', () => {
  for (const value of ['100.63.2.1', '100.128.1.1', '100.75.999.1', '100.75.08.9', '127.0.0.1', '8.8.8.8', '', null]) assert.equal(vpn.vpnAddress(value), false);
  assert.equal(vpn.vpnAddress('100.64.0.0'), true); assert.equal(vpn.vpnAddress('100.127.255.255'), true);
});
test('delayed Tailscale HostName is polled on the same node, without premature rollback or DNS dependency', async () => {
  const f = fixture('eventual-name'); const commands = []; let statusReads = 0;
  const result = await vpn.prepare(f.root, school, 'unused', { command: async args => { commands.push(args); return args[0] === 'status' ? JSON.stringify(status(++statusReads < 4 ? 'original-host' : school.toLowerCase())) : ''; }, wait: async () => {} });
  assert.equal(result.stage, 'VpnDeviceConfirmed'); assert.equal(result.dnsReady, false); assert.equal(statusReads, 4);
  assert.deepEqual(commands.filter(a => a[0] === 'set'), [['set', '--unattended=true', '--hostname=' + school.toLowerCase()]]);
  assert.deepEqual(read(f.profile), baseProfile);
});
test('name still pending is explicit and does not change school metadata or rollback a successful Tailscale command', async () => {
  const f = fixture('pending-name'); const original = contentHash(f.profile); const sets = [];
  await assert.rejects(vpn.prepare(f.root, school, 'unused', { command: async args => { if (args[0] === 'set') { sets.push(args); return ''; } return JSON.stringify(status('original-host')); }, attempts: 3, wait: async () => {} }), /VPN_NAME_PENDING/);
  assert.equal(sets.length, 1); assert.equal(contentHash(f.profile), original); assert.equal(fs.existsSync(path.join(f.bridge, 'vpn-route450.pending.json')), false);
});
test('another school or changed VPN node cannot be rebound into this school', async () => {
  const f = fixture('other-school'); let sets = 0;
  await assert.rejects(vpn.prepare(f.root, school, 'unused', { command: async args => { if (args[0] === 'set') sets++; return JSON.stringify(status('sch-qrstuvwx2345')); } }), /VPN_OTHER_SCHOOL/); assert.equal(sets, 0);
  let count = 0;
  await assert.rejects(vpn.prepare(f.root, school, 'unused', { command: async args => args[0] === 'set' ? '' : JSON.stringify(status(school.toLowerCase(), ++count === 1 ? 'node-a' : 'node-b')), wait: async () => {} }), /VPN_DEVICE_CHANGED/);
  assert.deepEqual(read(f.profile), baseProfile);
});
test('verified route commits authoritative profile, public copy, seed and gateway config with original identity and a durable journal', async () => {
  const f = fixture('commit'); const config = read(path.join(f.bridge, 'local-host.json'));
  await vpn.prepare(f.root, school, 'unused', { command: readyCommand });
  const result = await vpn.commit(f.root, school, 'unused', { command: readyCommand, probe: noopProbe, reload: async profile => { assert.deepEqual(profile, configured); return 'ready'; } });
  assert.deepEqual(read(f.profile), configured); assert.deepEqual(read(path.join(f.root, 'Public', 'school-connection.public.json')), configured);
  assert.deepEqual(read(path.join(f.root, 'Public', 'school-provisioning449.public.json')).profile, configured);
  assert.deepEqual(read(path.join(f.bridge, 'local-host.json')), { ...config, profile: configured });
  assert.equal(result.publicDirectoryConfirmed, false); assert.equal(result.stage, 'LocalVpnRouteVerified');
  assert.equal(read(path.join(f.bridge, 'vpn-route450-history', result.transactionId + '.json')).state, 'Committed');
});
test('repeat binding keeps one school identity and does not change account/DB data', async () => {
  const f = fixture('repeat'); const business = path.join(f.home, 'synthetic-database-preserve.txt'); fs.writeFileSync(business, 'synthetic-data');
  for (let i = 0; i < 2; i++) { await vpn.prepare(f.root, school, 'unused', { command: readyCommand }); await vpn.commit(f.root, school, 'unused', { command: readyCommand, probe: noopProbe, reload: noReload }); }
  assert.deepEqual(read(f.profile), configured); assert.equal(fs.readFileSync(business, 'utf8'), 'synthetic-data');
});
test('TLS identity failure, expired plan, or changed node leaves route unchanged', async () => {
  for (const mode of ['pin', 'stale', 'node']) {
    const f = fixture('reject-' + mode); await vpn.prepare(f.root, school, 'unused', { command: readyCommand });
    if (mode === 'stale') { const file = path.join(f.bridge, 'vpn-route450.pending.json'), plan = read(file); plan.createdAtUtc = 'invalid'; fs.writeFileSync(file, JSON.stringify(plan)); }
    await assert.rejects(vpn.commit(f.root, school, 'unused', { command: mode === 'node' ? async () => JSON.stringify(status(school.toLowerCase(), 'another-node')) : readyCommand,
      probe: mode === 'pin' ? async () => { throw new Error('PIN_MISMATCH'); } : noopProbe, reload: noReload }));
    assert.deepEqual(read(f.profile), baseProfile);
  }
});
test('partial file write rolls back exact files and retains a failure journal', async () => {
  const f = fixture('write-failure'); await vpn.prepare(f.root, school, 'unused', { command: readyCommand }); let writes = 0;
  await assert.rejects(vpn.commit(f.root, school, 'unused', { command: readyCommand, probe: noopProbe, reload: noReload, write: (file, bytes) => { if (++writes === 3) throw new Error('SYNTHETIC_WRITE_FAILURE'); fs.writeFileSync(file, bytes); } }), /SYNTHETIC_WRITE_FAILURE/);
  assert.deepEqual(read(f.profile), baseProfile); assert.deepEqual(read(path.join(f.root, 'Public', 'school-connection.public.json')), baseProfile);
  const history = path.join(f.bridge, 'vpn-route450-history'); assert.equal(read(path.join(history, fs.readdirSync(history)[0])).state, 'RolledBack');
});
test('failed gateway activation rolls back runtime config and public route', async () => {
  const f = fixture('reload-failure'); const before = contentHash(path.join(f.bridge, 'local-host.json'));
  await vpn.prepare(f.root, school, 'unused', { command: readyCommand });
  await assert.rejects(vpn.commit(f.root, school, 'unused', { command: readyCommand, probe: noopProbe, reload: async () => { throw new Error('RELOAD_NOT_READY'); } }), /RELOAD_NOT_READY/);
  assert.deepEqual(read(f.profile), baseProfile); assert.equal(contentHash(path.join(f.bridge, 'local-host.json')), before);
});
test('concurrent source or public-copy changes are preserved instead of overwritten', async () => {
  const f = fixture('concurrent'); await vpn.prepare(f.root, school, 'unused', { command: readyCommand });
  await assert.rejects(vpn.commit(f.root, school, 'unused', { command: readyCommand, probe: async () => { fs.writeFileSync(f.profile, JSON.stringify({ ...baseProfile, privateEndpoint: 'https://100.85.8.9:7443/api/sync' })); }, reload: noReload }), /VPN_PROFILE_CHANGED_DURING_PROBE/);
  assert.equal(read(f.profile).privateEndpoint, 'https://100.85.8.9:7443/api/sync');
});
test('interrupted known transaction restores exact prior files and retains recovery evidence', async () => {
  const f = fixture('interrupted'); await vpn.prepare(f.root, school, 'unused', { command: readyCommand });
  const result = await vpn.commit(f.root, school, 'unused', { command: readyCommand, probe: noopProbe, reload: noReload });
  const journalFile = path.join(f.bridge, 'vpn-route450-history', result.transactionId + '.json'), journal = read(journalFile);
  journal.state = 'Prepared'; fs.writeFileSync(journalFile, JSON.stringify(journal));
  // Emulate interruption after the first two atomic writes, before the gateway request.
  for (const entry of journal.entries.slice(2)) { const file = path.join(f.root, entry.relative); if (entry.before === null) fs.unlinkSync(file); else fs.writeFileSync(file, Buffer.from(entry.before, 'base64')); }
  vpn.recoverInterrupted(f.root, school);
  assert.deepEqual(read(f.profile), baseProfile); assert.deepEqual(read(path.join(f.bridge, 'local-host.json')).profile, baseProfile); assert.equal(read(journalFile).state, 'RolledBack');
});
test('interrupted recovery preserves an unrelated later edit without partial rollback', async () => {
  const f = fixture('recovery-conflict'); await vpn.prepare(f.root, school, 'unused', { command: readyCommand });
  const result = await vpn.commit(f.root, school, 'unused', { command: readyCommand, probe: noopProbe, reload: noReload });
  const journalFile = path.join(f.bridge, 'vpn-route450-history', result.transactionId + '.json'), journal = read(journalFile); journal.state = 'Prepared'; fs.writeFileSync(journalFile, JSON.stringify(journal));
  const other = { ...configured, privateEndpoint: 'https://100.90.8.9:7443/api/sync' }; fs.writeFileSync(path.join(f.root, 'Public', 'school-connection.public.json'), JSON.stringify(other));
  await assert.rejects(async () => vpn.recoverInterrupted(f.root, school), /VPN_RECOVERY_CONFLICT/);
  assert.deepEqual(read(f.profile), configured); assert.deepEqual(read(path.join(f.root, 'Public', 'school-connection.public.json')), other);
});

let cert, key;
test.before(() => {
  if (process.env.SCHOOL_SETUP450_CERT_DIR) { cert = fs.readFileSync(path.join(process.env.SCHOOL_SETUP450_CERT_DIR, 'server-cert.pem')); key = fs.readFileSync(path.join(process.env.SCHOOL_SETUP450_CERT_DIR, 'server-key.pem')); }
  else {
    const certFile = path.join(area, 'test-cert.pem'), keyFile = path.join(area, 'test-key.pem');
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyFile, '-out', certFile, '-days', '1', '-subj', '/CN=School450Fixture'], { stdio: 'ignore' });
    cert = fs.readFileSync(certFile); key = fs.readFileSync(keyFile);
  }
});
const pin = () => crypto.createHash('sha256').update(new crypto.X509Certificate(cert).raw).digest('hex');
function request(url, method = 'GET', body, contentType = 'application/x-www-form-urlencoded') {
  return new Promise((resolve, reject) => {
    const u = new URL(url); u.hostname = '127.0.0.1';
    const req = https.request(u, { rejectUnauthorized: false, method, headers: body ? { 'content-type': contentType } : {} }, res => { const chunks = []; res.on('data', x => chunks.push(x)); res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString() })); });
    req.once('error', reject); req.end(body);
  });
}
test('real HTTPS pin, identity and advertised route are verified before a route is accepted', async () => {
  let requests = 0, advertised = false, wrongSchool = false, cloudReplica = false, wrongCloud = false;
  const profile = { ...configured, certificateSha256: pin() };
  const server = https.createServer({ key, cert }, (req, res) => { requests++; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: true, hybridProtocol: 435, schoolId: wrongSchool ? 'SCH-ZYXWVUTS2345' : school, authorityId: profile.authorityId, role: 'local', backendReady: true, cloudReplicaReady: cloudReplica, cloudEndpoint: wrongCloud ? 'https://unexpected.example/hybrid435/' + school + '/api/sync' : profile.cloudEndpoint, ...(advertised ? { privateEndpoint: profile.privateEndpoint } : {}) })); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); const endpoint = 'https://127.0.0.1:' + server.address().port + '/api/sync';
  try {
    await vpn.probePinned(profile, endpoint); const count = requests;
    await assert.rejects(vpn.probePinned({ ...profile, certificateSha256: 'f'.repeat(64) }, endpoint), /VPN_TLS_PIN_MISMATCH/); assert.equal(requests, count);
    await assert.rejects(vpn.probePinned(profile, endpoint, { requirePrivateEndpoint: true }), /VPN_ROUTE_NOT_ADVERTISED/);
    advertised = true; await vpn.probePinned(profile, endpoint, { requirePrivateEndpoint: true });
    cloudReplica = true; await assert.rejects(vpn.probePinned(profile, endpoint), /VPN_IDENTITY_MISMATCH/); cloudReplica = false;
    wrongCloud = true; await assert.rejects(vpn.probePinned(profile, endpoint), /VPN_IDENTITY_MISMATCH/); wrongCloud = false;
    wrongSchool = true; await assert.rejects(vpn.probePinned(profile, endpoint), /VPN_IDENTITY_MISMATCH/);
  } finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
});
function phoneFixture(label) {
  const f = fixture(label), profile = { ...configured, certificateSha256: pin() };
  fs.writeFileSync(f.profile, JSON.stringify(profile));
  const certFile = path.join(f.bridge, 'server-cert.pem'), keyFile = path.join(f.bridge, 'server-key.pem'); fs.writeFileSync(certFile, cert); fs.writeFileSync(keyFile, key);
  fs.writeFileSync(path.join(f.bridge, 'local-host.json'), JSON.stringify({ profile, certFile, keyFile }));
  return f;
}
test('LAN and VPN peer guards exclude the computer and unrelated subnets', () => {
  const interfaces = { lan: [{ address: '192.168.87.2', family: 'IPv4', netmask: '255.255.255.0', internal: false }], vpn: [{ address: '100.75.8.9', family: 'IPv4', netmask: '255.255.255.255', internal: false }] };
  assert.equal(phone.allowedRemote('192.168.87.3', 'lan', interfaces), true);
  for (const address of ['127.0.0.1', '192.168.87.2', '192.168.88.3', '100.75.8.10']) assert.equal(phone.allowedRemote(address, 'lan', interfaces), false);
  assert.equal(phone.allowedRemote('100.75.8.10', 'vpn', interfaces), true); assert.equal(phone.allowedRemote('100.75.8.9', 'vpn', interfaces), false); assert.equal(phone.allowedRemote('192.168.87.3', 'vpn', interfaces), false);
});
test('phone GET is observed separately from explicit POST and never claims automated app login/sync', async () => {
  const f = phoneFixture('phone-confirm'); const run = await phone.startPhoneTest(f.home, 0, 'vpn', { probe: noopProbe, acceptRemote: () => true, bindAddress: '127.0.0.1', timeoutMs: 5000, log: () => {} });
  try {
    assert.equal((await request(run.url, 'POST', 'confirm=1')).status, 400);
    assert.equal((await request(run.url)).status, 200);
    let report = read(path.join(f.home, 'phone-acceptance.json')); assert.equal(report.phoneReachabilityObserved, true); assert.equal(report.phonePostConfirmationObserved, false); assert.equal(report.applicationChecksAutomated, false);
    assert.equal((await request(run.url, 'POST', 'confirm=1')).status, 200);
    const result = await run.done; assert.equal(result.code, 0); assert.equal(result.report.phonePostConfirmationObserved, true);
    for (const key of ['internetDisabledUserConfirmed', 'loginUserConfirmed', 'permissionsUserConfirmed', 'syncAckAndSecondDeviceUserConfirmed', 'applicationChecksAutomated']) assert.equal(result.report[key], false);
  } finally { run.stop(); }
});
test('phone test distinguishes page reached without POST from no phone request', async () => {
  for (const get of [false, true]) {
    const f = phoneFixture('phone-timeout'); const run = await phone.startPhoneTest(f.home, 0, 'lan', { probe: noopProbe, acceptRemote: () => true, bindAddress: '127.0.0.1', timeoutMs: 120, log: () => {} });
    if (get) await request(run.url);
    const result = await run.done; assert.equal(result.code, get ? 3 : 2); assert.equal(result.report.state, get ? 'PageReachedConfirmationMissing' : 'PhoneNotReached'); assert.equal(result.report.phonePostConfirmationObserved, false);
  }
});
test('localhost and wrong nonce cannot provide phone confirmation', async () => {
  const f = phoneFixture('phone-self'); const run = await phone.startPhoneTest(f.home, 0, 'lan', { probe: noopProbe, bindAddress: '127.0.0.1', timeoutMs: 5000, log: () => {} });
  assert.equal((await request(run.url)).status, 403); assert.equal(run.report.phoneReachabilityObserved, false); run.stop(); await run.done;
  const other = await phone.startPhoneTest(f.home, 0, 'lan', { probe: noopProbe, acceptRemote: () => true, bindAddress: '127.0.0.1', timeoutMs: 5000, log: () => {} });
  assert.equal((await request(other.url + '-wrong')).status, 403); assert.equal(other.report.phoneReachabilityObserved, false); other.stop(); await other.done;
});
test('Node transaction and actual C# gateway supervisor complete the same reload protocol with pinned readback', { skip: !process.env.SCHOOL_SETUP450_BRIDGE_TEST_DLL }, async () => {
  const f = fixture('combined-supervisor'); const listener = net.createServer(); await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve)); const port = listener.address().port; await new Promise(resolve => listener.close(resolve));
  const profile = { ...baseProfile, certificateSha256: pin(), localEndpoint: 'https://192.168.87.2:' + port + '/api/sync' };
  for (const file of [f.profile, path.join(f.root, 'Public', 'school-connection.public.json')]) fs.writeFileSync(file, JSON.stringify(profile));
  const seedFile = path.join(f.root, 'Public', 'school-provisioning449.public.json'), seed = read(seedFile); seed.profile = profile; fs.writeFileSync(seedFile, JSON.stringify(seed));
  const certFile = path.join(f.bridge, 'server-cert.pem'), keyFile = path.join(f.bridge, 'server-key.pem'); fs.writeFileSync(certFile, cert); fs.writeFileSync(keyFile, key);
  fs.writeFileSync(path.join(f.bridge, 'local-host.json'), JSON.stringify({ profile, listen: '0.0.0.0:' + port, backend: 'http://127.0.0.1:5153/api/sync', certFile, keyFile, peerSecretFile: 'not-read', maxRequestBytes: 8388608, maxResponseBytes: 8388608 }));
  const supervisor = spawn('dotnet', [process.env.SCHOOL_SETUP450_BRIDGE_TEST_DLL, '--supervisor', f.home], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = ''; supervisor.stdout.on('data', x => { output += x; }); supervisor.stderr.on('data', x => { output += x; });
  const exited = new Promise(resolve => supervisor.once('exit', resolve));
  const probe = (p, endpoint, options) => vpn.probePinned(p, 'https://127.0.0.1:' + new URL(endpoint).port + '/api/sync', options);
  try {
    let ready = false;
    for (let i = 0; i < 50; i++) { try { await probe(profile, profile.localEndpoint); ready = true; break; } catch (_) { await new Promise(resolve => setTimeout(resolve, 100)); } }
    assert.equal(ready, true, 'Synthetic owned gateway did not start: ' + output);
    await vpn.prepare(f.root, school, 'unused', { command: readyCommand });
    const result = await vpn.commit(f.root, school, 'unused', { command: readyCommand, probe });
    assert.equal(result.stage, 'LocalVpnRouteVerified'); assert.equal(read(path.join(f.bridge, 'route-reload450.result.json')).state, 'Ready');
    assert.equal(read(f.profile).privateEndpoint, 'https://100.75.8.9:' + port + '/api/sync');
    await probe(read(f.profile), read(f.profile).privateEndpoint, { requirePrivateEndpoint: true });
  } finally {
    fs.writeFileSync(path.join(f.bridge, 'supervisor-stop.test'), 'stop');
    const code = await Promise.race([exited, new Promise(resolve => setTimeout(() => resolve('timeout'), 5000))]);
    if (code === 'timeout') { supervisor.kill(); await exited; }
    fs.writeFileSync(path.join(f.home, 'supervisor-test.log'), output); assert.equal(code, 0, 'Owned supervisor did not stop normally');
  }
});
test.after(() => { fs.writeFileSync(path.join(area, 'fixture-info.json'), JSON.stringify({ source, actualPhoneUsed: false, productionNetworkChanged: false, fixturesRetained: true })); console.log('SETUP450_FIXTURES=' + area); });
