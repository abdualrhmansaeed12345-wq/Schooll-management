'use strict';
// Public routing metadata only. School credentials, databases and signing keys are never read here.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const https = require('node:https');
const tls = require('node:tls');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const runFile = promisify(execFile);
const schoolPattern = /^SCH-[A-Z2-9]{6,24}$/;
const digest = data => crypto.createHash('sha256').update(data).digest('hex');
function fail(code, message) { const error = new Error(code + ': ' + message); error.code = code; throw error; }
function vpnAddress(value) {
  if (typeof value !== 'string' || !/^\d+\.\d+\.\d+\.\d+$/.test(value)) return false;
  const b = value.split('.').map(Number);
  return b.every((x, i) => Number.isInteger(x) && x >= 0 && x <= 255 && String(x) === value.split('.')[i]) && b[0] === 100 && b[1] >= 64 && b[1] <= 127;
}
function privateAddress(value) {
  const b = value.split('.').map(Number);
  return /^\d+\.\d+\.\d+\.\d+$/.test(value) && b.every((x, i) => x >= 0 && x <= 255 && String(x) === value.split('.')[i]) &&
    (b[0] === 10 || b[0] === 172 && b[1] >= 16 && b[1] <= 31 || b[0] === 192 && b[1] === 168 || vpnAddress(value));
}
function canonicalProfile(value, school) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1 || value.schoolId !== school || !schoolPattern.test(school) ||
      value.mode !== 'local-relay' || !/^LAN435-[a-f0-9]{32}$/.test(value.authorityId) || !/^[a-f0-9]{64}$/.test(value.certificateSha256) ||
      Object.keys(value).some(k => !['version', 'schoolId', 'authorityId', 'localEndpoint', 'cloudEndpoint', 'certificateSha256', 'mode', 'privateEndpoint'].includes(k)))
    fail('VPN_PROFILE_INVALID', 'ملف اتصال المدرسة غير صالح. لم تتغير الهوية أو الشهادة.');
  function endpoint(text, privateOnly) {
    if (typeof text !== 'string' || text.length > 1024 || /[\x00-\x20\x7f-\uffff\\]/.test(text)) throw new Error('Invalid endpoint');
    const u = new URL(text);
    if (u.protocol !== 'https:' || u.pathname !== '/api/sync' || u.username || u.password || u.search || u.hash || Number(u.port) < 1024 || !privateAddress(u.hostname) || privateOnly && !vpnAddress(u.hostname)) throw new Error('Invalid endpoint');
    return u;
  }
  const local = endpoint(value.localEndpoint, false);
  if (vpnAddress(local.hostname)) fail('VPN_PRIMARY_INVALID', 'العنوان المحلي الأصلي ليس عنوان شبكة المدرسة.');
  if (value.privateEndpoint) endpoint(value.privateEndpoint, false);
  const cloud = value.cloudEndpoint || '';
  if (cloud) {
    const u = new URL(cloud);
    if (u.protocol !== 'https:' || !u.hostname.includes('.') || privateAddress(u.hostname) || u.pathname !== '/hybrid435/' + school + '/api/sync' || u.username || u.password || u.search || u.hash) throw new Error('Invalid cloud route');
  }
  const result = { version: 1, schoolId: school, authorityId: value.authorityId, localEndpoint: value.localEndpoint, cloudEndpoint: cloud, certificateSha256: value.certificateSha256, mode: 'local-relay' };
  if (value.privateEndpoint) result.privateEndpoint = value.privateEndpoint;
  return result;
}
function stateIdentity(state) {
  const self = state && state.Self;
  const addresses = self && Array.isArray(self.TailscaleIPs) ? self.TailscaleIPs.filter(vpnAddress) : [];
  if (!self || state.BackendState !== 'Running' || self.Online !== true || addresses.length !== 1 || typeof self.ID !== 'string' || !self.ID || self.ID.length > 200 ||
      typeof self.HostName !== 'string' || self.HostName.length > 253 || /[\x00-\x20\x7f]/.test(self.HostName))
    fail('VPN_NOT_READY', 'لم يثبت اتصال جهاز VPN وعنوانه. أعد فحص Tailscale.');
  const tailnet = state.CurrentTailnet && state.CurrentTailnet.Name;
  return { nodeId: self.ID, hostName: self.HostName, vpnIPv4: addresses[0], dnsName: typeof self.DNSName === 'string' ? self.DNSName : '', tailnet: typeof tailnet === 'string' ? tailnet : '' };
}
function sameNode(expected, actual) {
  if (actual.nodeId !== expected.nodeId || actual.vpnIPv4 !== expected.vpnIPv4 || actual.tailnet !== expected.tailnet)
    fail('VPN_DEVICE_CHANGED', 'تغير جهاز VPN أو شبكته أثناء الربط. لم يتغير اتصال المدرسة.');
}
async function waitForName(command, before, target, options = {}) {
  const wait = options.wait || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const attempts = options.attempts || 20;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const after = stateIdentity(JSON.parse(await command(['status', '--json', '--peers=false'])));
    sameNode(before, after);
    if (after.hostName.toLowerCase() === target) return after;
    if (attempt + 1 < attempts) await wait(750);
  }
  fail('VPN_NAME_PENDING', 'قبل Tailscale الاسم المطلوب لكن لم يؤكده بعد. انتظر قليلًا ثم أعد «ربط VPN». احتُفظ بالاسم المطلوب ولم تُبدل هوية المدرسة.');
}
function safeFile(root, relative) {
  const full = path.resolve(root, relative);
  if (!full.startsWith(path.resolve(root) + path.sep)) throw new Error('Path outside installation');
  for (let cursor = full; cursor && cursor !== path.dirname(cursor); cursor = path.dirname(cursor)) {
    if (fs.existsSync(cursor) && fs.lstatSync(cursor).isSymbolicLink()) throw new Error('Linked installation path');
  }
  return full;
}
function readPublic(file, limit = 16384) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > limit) throw new Error('Invalid public metadata file');
  return fs.readFileSync(file);
}
function atomic(file, bytes) {
  const tmp = file + '.450-' + crypto.randomUUID() + '.tmp';
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}
function context(root, school) {
  root = path.resolve(root);
  if (!schoolPattern.test(school)) throw new Error('Invalid school code');
  const relative = path.join('artifacts', 'LocalHost435', school);
  const host = safeFile(root, path.join(relative, 'bridge', 'school-connection.public.json'));
  const selected = JSON.parse(readPublic(safeFile(root, 'artifacts/LocalHost435/selected-school.json')));
  if (selected.schoolId !== school) fail('VPN_SCHOOL_MISMATCH', 'رمز المدرسة لا يطابق التثبيت.');
  const bytes = readPublic(host);
  const profile = canonicalProfile(JSON.parse(bytes), school);
  return { root, school, relative, host, bytes, profile, pending: safeFile(root, path.join(relative, 'bridge', 'vpn-route450.pending.json')) };
}
async function commandRunner(cli, args) {
  const result = await runFile(cli, args, { windowsHide: true, timeout: 12000, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8' });
  return result.stdout;
}
async function prepare(root, school, cli, options = {}) {
  recoverInterrupted(root, school);
  const ctx = context(root, school);
  const command = options.command || (args => commandRunner(cli, args));
  const before = stateIdentity(JSON.parse(await command(['status', '--json', '--peers=false'])));
  const target = school.toLowerCase();
  if (/^sch-[a-z2-9]{6,24}$/i.test(before.hostName) && before.hostName.toLowerCase() !== target)
    fail('VPN_OTHER_SCHOOL', 'جهاز VPN يحمل رمز مدرسة أخرى. لم تتغير إعداداته.');
  await command(['set', '--unattended=true', '--hostname=' + target]);
  const after = await waitForName(command, before, target, options);
  const privateEndpoint = 'https://' + after.vpnIPv4 + ':' + new URL(ctx.profile.localEndpoint).port + '/api/sync';
  const plan = { protocol: 1, schoolId: school, createdAtUtc: new Date().toISOString(), sourceHash: digest(ctx.bytes), profile: ctx.profile, privateEndpoint, previousMachineName: before.hostName, node: after };
  atomic(ctx.pending, Buffer.from(JSON.stringify(plan)));
  return { schoolId: school, stage: 'VpnDeviceConfirmed', machineName: after.hostName, vpnIPv4: after.vpnIPv4, dnsReady: after.dnsName.toLowerCase().startsWith(target + '.') };
}
class PinnedAgent extends https.Agent {
  constructor(pin) { super({ keepAlive: false }); this.pin = pin; }
  createConnection(options, callback) {
    let completed = false;
    const finish = (error, socket) => { if (!completed) { completed = true; callback(error, socket); } };
    const socket = tls.connect({ host: options.host, port: options.port, minVersion: 'TLSv1.2', rejectUnauthorized: false });
    socket.setTimeout(4500, () => socket.destroy(new Error('VPN_TLS_TIMEOUT')));
    socket.once('error', error => finish(error));
    socket.once('secureConnect', () => {
      try {
        const cert = socket.getPeerCertificate(true);
        if (!cert.raw || digest(cert.raw) !== this.pin || Date.now() < Date.parse(cert.valid_from) || Date.now() > Date.parse(cert.valid_to)) throw new Error('VPN_TLS_PIN_MISMATCH');
        finish(null, socket);
      } catch (error) { socket.destroy(error); finish(error); }
    });
  }
}
async function probePinned(profile, endpoint, options = {}) {
  const url = new URL(endpoint); url.pathname = '/hybrid435/identity';
  const agent = new PinnedAgent(profile.certificateSha256);
  try {
    const identity = await new Promise((resolve, reject) => {
      const request = https.get(url, { agent, headers: { Accept: 'application/json' } }, response => {
        if (response.statusCode !== 200) { response.resume(); reject(new Error('VPN_IDENTITY_STATUS')); return; }
        let size = 0; const chunks = [];
        response.on('data', chunk => { size += chunk.length; if (size > 12000) response.destroy(new Error('VPN_IDENTITY_LIMIT')); else chunks.push(chunk); });
        response.once('error', reject);
        response.once('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (error) { reject(error); } });
      });
      request.setTimeout(4500, () => request.destroy(new Error('VPN_IDENTITY_TIMEOUT')));
      request.once('error', reject);
    });
    if (!identity || identity.ok !== true || identity.hybridProtocol !== 435 || identity.schoolId !== profile.schoolId || identity.authorityId !== profile.authorityId || identity.role !== 'local' || identity.backendReady !== true || identity.cloudReplicaReady !== false || typeof identity.cloudEndpoint !== 'string' || identity.cloudEndpoint !== profile.cloudEndpoint)
      fail('VPN_IDENTITY_MISMATCH', 'الخدمة عبر VPN لم تثبت هوية المدرسة وقاعدة بياناتها.');
    if (options.requirePrivateEndpoint && (identity.privateEndpoint || '') !== (profile.privateEndpoint || ''))
      fail('VPN_ROUTE_NOT_ADVERTISED', 'الخادم لم يعلن مسار VPN الحالي بعد.');
    return identity;
  } finally { agent.destroy(); }
}
async function commitFiles(ctx, next, metadata, options = {}) {
  const targets = [{ file: ctx.host, bytes: Buffer.from(JSON.stringify(next)) }];
  const publicPath = safeFile(ctx.root, 'Public/school-connection.public.json');
  if (JSON.stringify(canonicalProfile(JSON.parse(readPublic(publicPath)), ctx.school)) !== JSON.stringify(ctx.profile))
    fail('VPN_PUBLIC_PROFILE_CHANGED', 'ملف الربط العام لا يطابق الخدمة. افحص التهيئة قبل تغيير VPN.');
  targets.push({ file: publicPath, bytes: Buffer.from(JSON.stringify(next)) });
  const seedPath = safeFile(ctx.root, 'Public/school-provisioning449.public.json');
  if (fs.existsSync(seedPath)) {
    const seed = JSON.parse(readPublic(seedPath));
    if (seed.protocol !== 1 || seed.schoolId !== ctx.school || seed.reserved !== true || !/^[a-f0-9]{64}$/.test(seed.ownerKeyFingerprint) ||
        JSON.stringify(canonicalProfile(seed.profile, ctx.school)) !== JSON.stringify(ctx.profile)) throw new Error('VPN_SEED_MISMATCH');
    targets.push({ file: seedPath, bytes: Buffer.from(JSON.stringify({ ...seed, profile: next })) });
  }
  const configPath = safeFile(ctx.root, path.join(ctx.relative, 'bridge', 'local-host.json'));
  const config = JSON.parse(readPublic(configPath));
  if (JSON.stringify(canonicalProfile(config.profile, ctx.school)) !== JSON.stringify(ctx.profile) || config.listen !== '0.0.0.0:' + new URL(next.localEndpoint).port)
    fail('VPN_GATEWAY_PROFILE_MISMATCH', 'إعداد البوابة لا يطابق هوية المدرسة ومسارها المحلي.');
  targets.push({ file: configPath, bytes: Buffer.from(JSON.stringify({ ...config, profile: next })) });
  const metadataPath = safeFile(ctx.root, path.join(ctx.relative, 'bridge', 'school-vpn459.public.json'));
  targets.push({ file: metadataPath, bytes: Buffer.from(JSON.stringify(metadata)) });
  const history = safeFile(ctx.root, path.join(ctx.relative, 'bridge', 'vpn-route450-history'));
  fs.mkdirSync(history, { recursive: true });
  const id = crypto.randomUUID();
  const journal = path.join(history, id + '.json');
  const entries = targets.map(target => ({ relative: path.relative(ctx.root, target.file), before: fs.existsSync(target.file) ? readPublic(target.file).toString('base64') : null, after: target.bytes.toString('base64'), afterHash: digest(target.bytes) }));
  const receipt = { protocol: 1, transactionId: id, schoolId: ctx.school, createdAtUtc: new Date().toISOString(), state: 'Prepared', entries };
  atomic(journal, Buffer.from(JSON.stringify(receipt)));
  const write = options.write || atomic; const written = []; let reloadRequest;
  try {
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i], entry = entries[i];
      if (entry.before === null ? fs.existsSync(target.file) : !fs.existsSync(target.file) || digest(readPublic(target.file)) !== digest(Buffer.from(entry.before, 'base64')))
        throw new Error('VPN_PROFILE_CHANGED_DURING_COMMIT');
      write(target.file, target.bytes); written.push(i);
    }
    await requestReload(ctx, next, { ...options, onReloadRequest: id => { reloadRequest = id; receipt.reloadRequestId = id; atomic(journal, Buffer.from(JSON.stringify(receipt))); } });
    receipt.state = 'Committed'; receipt.completedAtUtc = new Date().toISOString(); atomic(journal, Buffer.from(JSON.stringify(receipt)));
    return { transactionId: id, profileHash: digest(Buffer.from(JSON.stringify(next))) };
  } catch (error) {
    let rollbackComplete = true;
    for (const i of written.reverse()) {
      const entry = entries[i], file = targets[i].file;
      try {
        const current = fs.existsSync(file) ? readPublic(file) : null;
        if (entry.before === null && current === null || entry.before !== null && current !== null && digest(current) === digest(Buffer.from(entry.before, 'base64'))) continue;
        if (current === null || digest(current) !== entry.afterHash) { rollbackComplete = false; continue; }
        if (entry.before === null) fs.unlinkSync(file); else atomic(file, Buffer.from(entry.before, 'base64'));
      } catch (_) { rollbackComplete = false; }
    }
    // The service may have loaded the candidate before a later failure. Restore only our exact request.
    const requestPath = safeFile(ctx.root, path.join(ctx.relative, 'bridge', 'route-reload450.request.json'));
    if (rollbackComplete && reloadRequest && fs.existsSync(requestPath)) {
      try {
        const request = JSON.parse(readPublic(requestPath));
        if (request.requestId === reloadRequest && request.profileHash === digest(Buffer.from(JSON.stringify(next)))) await requestReload(ctx, ctx.profile, options);
        else rollbackComplete = false;
      } catch (_) { rollbackComplete = false; }
    }
    receipt.state = rollbackComplete ? 'RolledBack' : 'NeedsReview'; receipt.failureCode = error.code || error.message; atomic(journal, Buffer.from(JSON.stringify(receipt)));
    throw error;
  }
}
async function requestReload(ctx, profile, options = {}) {
  if (options.reload) return options.reload(profile);
  const hash = digest(Buffer.from(JSON.stringify(profile))), requestId = crypto.randomUUID();
  const requestPath = safeFile(ctx.root, path.join(ctx.relative, 'bridge', 'route-reload450.request.json'));
  if (options.onReloadRequest) options.onReloadRequest(requestId);
  atomic(requestPath, Buffer.from(JSON.stringify({ protocol: 1, schoolId: ctx.school, requestId, profileHash: hash, createdAtUtc: new Date().toISOString() })));
  const wait = options.wait || (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const probe = options.probe || probePinned;
  const resultPath = safeFile(ctx.root, path.join(ctx.relative, 'bridge', 'route-reload450.result.json'));
  for (let attempt = 0; attempt < 30; attempt++) {
    if (fs.existsSync(resultPath)) {
      const result = JSON.parse(readPublic(resultPath));
      if (result.requestId === requestId && result.schoolId === ctx.school && result.profileHash === hash) {
        if (result.state !== 'Ready') fail('VPN_GATEWAY_RELOAD_FAILED', 'لم تعتمد البوابة المسار الجديد؛ أُعيد إعدادها السابق. راجع سجل الخدمة.');
        await probe(profile, profile.privateEndpoint || profile.localEndpoint, { requirePrivateEndpoint: true });
        return requestId;
      }
    }
    await wait(750);
  }
  fail('VPN_GATEWAY_RELOAD_TIMEOUT', 'لم يؤكد خادم المدرسة تحميل المسار الجديد. تأكد من تشغيل خدمة إصدار 450 ثم أعد الربط.');
}
function recoverInterrupted(root, school) {
  if (!schoolPattern.test(school)) throw new Error('Invalid school code');
  const relative = path.join('artifacts', 'LocalHost435', school);
  const history = safeFile(root, path.join(relative, 'bridge', 'vpn-route450-history'));
  if (!fs.existsSync(history)) return;
  const names = fs.readdirSync(history).filter(name => /^[a-f0-9-]{36}\.json$/.test(name));
  if (names.length > 2000) throw new Error('VPN_HISTORY_LIMIT');
  const allowed = new Set([path.join(relative, 'bridge', 'school-connection.public.json'), path.join(relative, 'bridge', 'local-host.json'), path.join('Public', 'school-connection.public.json'), path.join('Public', 'school-provisioning449.public.json'), path.join(relative, 'bridge', 'school-vpn459.public.json')]);
  for (const name of names) {
    const journal = path.join(history, name);
    const receipt = JSON.parse(readPublic(journal, 128 * 1024));
    if (receipt.state !== 'Prepared') continue;
    if (receipt.protocol !== 1 || receipt.schoolId !== school || !Array.isArray(receipt.entries) || receipt.entries.length < 4 || receipt.entries.length > 5 || new Set(receipt.entries.map(x => x.relative)).size !== receipt.entries.length) throw new Error('VPN_JOURNAL_INVALID');
    const reloadPath = safeFile(root, path.join(relative, 'bridge', 'route-reload450.request.json'));
    if (receipt.reloadRequestId && fs.existsSync(reloadPath) && JSON.parse(readPublic(reloadPath)).requestId !== receipt.reloadRequestId)
      fail('VPN_RECOVERY_REQUEST_CONFLICT', 'تغير طلب تحميل البوابة بعد محاولة غير مكتملة. حُفظت الملفات للمراجعة ولم يُستبدل طلب آخر.');
    const changes = receipt.entries.map(entry => {
      if (!allowed.has(entry.relative) || typeof entry.after !== 'string' || entry.after.length > 24000 || entry.before !== null && (typeof entry.before !== 'string' || entry.before.length > 24000)) throw new Error('VPN_JOURNAL_INVALID');
      const file = safeFile(root, entry.relative), after = Buffer.from(entry.after, 'base64'), before = entry.before === null ? null : Buffer.from(entry.before, 'base64');
      if (after.toString('base64') !== entry.after || before && before.toString('base64') !== entry.before || digest(after) !== entry.afterHash) throw new Error('VPN_JOURNAL_INVALID');
      const current = fs.existsSync(file) ? readPublic(file) : null;
      const isBefore = current === null ? before === null : before !== null && digest(current) === digest(before);
      const isAfter = current !== null && digest(current) === entry.afterHash;
      if (!isBefore && !isAfter) fail('VPN_RECOVERY_CONFLICT', 'تغير ملف اتصال أثناء تحديث غير مكتمل. حُفظ سجل الاسترداد ولم يُستبدل الملف.');
      return { file, before, isBefore };
    });
    // All entries are checked before restoring any. Never overwrite an unrecognized concurrent change.
    for (const entry of changes.reverse()) {
      if (entry.isBefore) continue;
      if (entry.before === null) fs.unlinkSync(entry.file); else atomic(entry.file, entry.before);
    }
    const publicFile = safeFile(root, path.join(relative, 'bridge', 'school-connection.public.json'));
    const restored = canonicalProfile(JSON.parse(readPublic(publicFile)), school);
    receipt.state = 'RolledBack'; receipt.failureCode = 'RecoveredInterruptedWrite'; receipt.completedAtUtc = new Date().toISOString(); atomic(journal, Buffer.from(JSON.stringify(receipt)));
    if (receipt.reloadRequestId) atomic(reloadPath, Buffer.from(JSON.stringify({ protocol: 1, schoolId: school, requestId: crypto.randomUUID(), profileHash: digest(Buffer.from(JSON.stringify(restored))), createdAtUtc: new Date().toISOString() })));
  }
}
async function commit(root, school, cli, options = {}) {
  const ctx = context(root, school);
  const plan = JSON.parse(readPublic(ctx.pending));
  if (plan.protocol !== 1 || plan.schoolId !== school || !plan.node || !Number.isFinite(Date.parse(plan.createdAtUtc)) || Date.now() - Date.parse(plan.createdAtUtc) > 120000 || Date.parse(plan.createdAtUtc) > Date.now() + 10000 ||
      digest(ctx.bytes) !== plan.sourceHash || JSON.stringify(canonicalProfile(plan.profile, school)) !== JSON.stringify(ctx.profile))
    fail('VPN_PLAN_STALE', 'تغير الاتصال أو انتهت مهلة التحقق. أعد خطوة ربط VPN.');
  const command = options.command || (args => commandRunner(cli, args));
  const current = stateIdentity(JSON.parse(await command(['status', '--json', '--peers=false'])));
  sameNode(plan.node, current);
  if (current.hostName.toLowerCase() !== school.toLowerCase()) fail('VPN_NAME_CHANGED', 'تغير اسم جهاز VPN قبل حفظ الربط.');
  const endpoint = 'https://' + current.vpnIPv4 + ':' + new URL(ctx.profile.localEndpoint).port + '/api/sync';
  if (endpoint !== plan.privateEndpoint) throw new Error('VPN_PLAN_ROUTE_MISMATCH');
  const next = canonicalProfile({ ...ctx.profile, privateEndpoint: endpoint }, school);
  await (options.probe || probePinned)(next, endpoint);
  // Recheck public source bytes after the asynchronous TLS proof before writing any route.
  if (digest(readPublic(ctx.host)) !== plan.sourceHash) throw new Error('VPN_PROFILE_CHANGED_DURING_PROBE');
  const metadata = { version: 2, schoolId: school, machineName: current.hostName, previousMachineName: plan.previousMachineName, vpnIPv4: current.vpnIPv4, dnsName: current.dnsName,
    nodeId: current.nodeId, privateEndpoint: endpoint, certificateSha256: next.certificateSha256, verifiedAtUtc: new Date().toISOString(), publicDirectoryConfirmed: false };
  return { schoolId: school, stage: 'LocalVpnRouteVerified', privateEndpoint: endpoint, publicDirectoryConfirmed: false, ...await commitFiles(ctx, next, metadata, options) };
}
module.exports = { vpnAddress, canonicalProfile, stateIdentity, sameNode, waitForName, prepare, commit, probePinned, commitFiles, recoverInterrupted };
if (require.main === module) {
  const [action, root, school, cli] = process.argv.slice(2);
  if (!['prepare', 'commit'].includes(action) || !root || !school || !cli) { console.error('Invalid VPN setup arguments'); process.exitCode = 1; }
  else (action === 'prepare' ? prepare(root, school, cli) : commit(root, school, cli)).then(result => console.log(JSON.stringify(result))).catch(error => { console.error(error.message); process.exitCode = 1; });
}
