'use strict';
// A short-lived LAN/VPN diagnostic. Browser reachability is separate from application login and sync.
const fs = require('node:fs'), https = require('node:https'), crypto = require('node:crypto'), path = require('node:path'), os = require('node:os');
const { canonicalProfile, vpnAddress, probePinned } = require('./vpn-route450.cjs');
function localAddresses(interfaces) {
  return new Set(['127.0.0.1', '::1', ...Object.values(interfaces).flat().filter(Boolean).map(x => x.address)]);
}
function allowedRemote(address, mode, interfaces) {
  address = String(address || '').replace(/^::ffff:/, '');
  if (localAddresses(interfaces).has(address)) return false;
  if (mode === 'vpn') return vpnAddress(address);
  const bytes = address.split('.').map(Number);
  if (bytes.length !== 4 || bytes.some(x => !Number.isInteger(x) || x < 0 || x > 255)) return false;
  return Object.values(interfaces).flat().filter(Boolean).some(net => {
    if (net.internal || net.family !== 'IPv4' || vpnAddress(net.address)) return false;
    const own = net.address.split('.').map(Number), mask = net.netmask.split('.').map(Number);
    return mask.length === 4 && bytes.every((x, i) => (x & mask[i]) === (own[i] & mask[i]));
  });
}
function html(mode) {
  const instructions = mode === 'vpn'
    ? 'هذا اختبار الاتصال البعيد. أبقِ الإنترنت وTailscale متصلين على الهاتف، واستخدم شبكة VPN نفسها الخاصة بالمدرسة. لا توقف بيانات الهاتف في هذا الاختبار.'
    : 'هذا اختبار شبكة المدرسة المحلية. اتصل بشبكة Wi-Fi نفسها؛ إذا كان الهاتف يستخدم VPN فأوقفه لهذا الاختبار. يمكنك إيقاف بيانات الهاتف للتأكد من المسار المحلي.';
  return `<!doctype html><html lang="ar" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>اختبار اتصال الهاتف</title><body style="font:20px Tahoma;padding:24px;line-height:1.9"><h2>وصل متصفح الهاتف إلى اختبار المدرسة</h2><p>${instructions}</p><p>اضغط الزر لتأكيد وصول الهاتف إلى المعالج. هذا الفحص لا يسجل دخولًا إلى التطبيق ولا يثبت مزامنة الحسابات أو البيانات.</p><form method="post"><input type="hidden" name="confirm" value="1"><button style="font:inherit;padding:12px">تأكيد وصول الهاتف وإنهاء اختبار الشبكة</button><details><summary>نتائج اختبار التطبيق التي أجريتها بنفسي — اختيارية</summary><label><input name="offline" type="checkbox"> اختبرت الشبكة المحلية مع إيقاف الإنترنت</label><br><label><input name="login" type="checkbox"> اختبرت الدخول داخل التطبيق ونجح</label><br><label><input name="permissions" type="checkbox"> اختبرت الصلاحيات داخل التطبيق ونجحت</label><br><label><input name="sync" type="checkbox"> اختبرت الحفظ وACK والتنزيل على جهاز آخر ونجحت</label></details></form><p>خيارات التطبيق إقرار يدوي فقط. لا يكفي اختفاء العمليات المعلقة للحكم على المزامنة.</p></body></html>`;
}
async function startPhoneTest(home, port, mode = 'lan', options = {}) {
  if (!['lan', 'vpn'].includes(mode) || !Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PHONE_TEST_ARGUMENTS');
  home = path.resolve(home);
  const cfg = JSON.parse(fs.readFileSync(path.join(home, 'bridge/local-host.json'), 'utf8'));
  const publicProfile = JSON.parse(fs.readFileSync(path.join(home, 'bridge/school-connection.public.json'), 'utf8'));
  const profile = canonicalProfile(publicProfile, cfg.profile.schoolId);
  if (profile.schoolId !== cfg.profile.schoolId || profile.authorityId !== cfg.profile.authorityId || profile.certificateSha256 !== cfg.profile.certificateSha256 || profile.localEndpoint !== cfg.profile.localEndpoint) throw new Error('PHONE_TEST_IDENTITY_MISMATCH');
  const endpoint = mode === 'vpn' ? profile.privateEndpoint : profile.localEndpoint;
  if (!endpoint || mode === 'vpn' && !vpnAddress(new URL(endpoint).hostname)) throw new Error('PHONE_VPN_ROUTE_MISSING: أكمل ربط VPN والتحقق من مساره قبل اختبار الهاتف البعيد.');
  // This is a pinned local prerequisite only; it does not pretend to be a request from the phone.
  await (options.probe || probePinned)(profile, endpoint);
  const nonce = crypto.randomBytes(24).toString('hex');
  const certificate = fs.readFileSync(cfg.certFile);
  if (crypto.createHash('sha256').update(new crypto.X509Certificate(certificate).raw).digest('hex') !== profile.certificateSha256)
    throw new Error('PHONE_CERTIFICATE_MISMATCH: شهادة اختبار الهاتف لا تطابق بصمة المدرسة.');
  const log = options.log || console.log;
  const report = { protocol: 2, schoolId: profile.schoolId, mode, startedAtUtc: new Date().toISOString(), state: 'AwaitingPhone',
    serviceIdentityVerifiedFromComputer: true, phoneReachabilityObserved: false, phonePostConfirmationObserved: false,
    internetDisabledUserConfirmed: false, loginUserConfirmed: false, permissionsUserConfirmed: false, syncAckAndSecondDeviceUserConfirmed: false, applicationChecksAutomated: false };
  const save = () => {
    const bytes = JSON.stringify(report, null, 2);
    for (const name of ['phone-acceptance.json', 'phone-acceptance-' + mode + '.json']) {
      const target = path.join(home, name), temp = target + '.' + crypto.randomUUID() + '.tmp';
      fs.writeFileSync(temp, bytes, { flag: 'wx' }); fs.renameSync(temp, target);
    }
  };
  let resolveDone, finished = false, timer, url;
  const done = new Promise(resolve => { resolveDone = resolve; });
  const finish = (code, state) => {
    if (finished) return;
    finished = true; clearTimeout(timer); report.state = state; report.finishedAtUtc = new Date().toISOString(); save();
    server.close(() => resolveDone({ code, report: { ...report } }));
    const force = setTimeout(() => { server.closeAllConnections(); resolveDone({ code, report: { ...report } }); }, 1500); force.unref();
  };
  const server = https.createServer({ key: fs.readFileSync(cfg.keyFile), cert: certificate, minVersion: 'TLSv1.2' }, (req, res) => {
    const remote = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
    const accept = options.acceptRemote || ((address, chosenMode) => allowedRemote(address, chosenMode, os.networkInterfaces()));
    if (finished || req.url !== '/' + nonce || !accept(remote, mode)) { res.writeHead(403); res.end('Open this current link from another device on the selected school network.'); return; }
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method === 'GET') {
      report.phoneReachabilityObserved = true; report.remoteAddress = remote; report.pageReachedAtUtc = new Date().toISOString(); report.state = 'PhonePageReachedAwaitingConfirmation'; save();
      log('وصلت صفحة الاختبار إلى جهاز آخر. اضغط «تأكيد وصول الهاتف» في الصفحة لإكمال الفحص؛ لم يُختبر دخول التطبيق بعد.');
      res.end(html(mode)); return;
    }
    if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
    if (req.headers.origin && req.headers.origin !== new URL(url).origin || !String(req.headers['content-type'] || '').startsWith('application/x-www-form-urlencoded')) { res.writeHead(400); res.end('Invalid confirmation'); return; }
    let size = 0; const chunks = [];
    req.on('data', chunk => { size += chunk.length; if (size > 1024) req.destroy(); else chunks.push(chunk); });
    req.on('end', () => {
      const fields = new URLSearchParams(Buffer.concat(chunks).toString('utf8'));
      if (!report.phoneReachabilityObserved || report.remoteAddress !== remote || fields.get('confirm') !== '1' || [...fields.keys()].some(k => !['confirm', 'offline', 'login', 'permissions', 'sync'].includes(k)) || [...new Set(fields.keys())].some(k => fields.getAll(k).length !== 1)) { res.writeHead(400); res.end('Open the page, then confirm this test'); return; }
      Object.assign(report, { phonePostConfirmationObserved: true, checkedUtc: new Date().toISOString(), internetDisabledUserConfirmed: mode === 'lan' && fields.has('offline'), loginUserConfirmed: fields.has('login'), permissionsUserConfirmed: fields.has('permissions'), syncAckAndSecondDeviceUserConfirmed: fields.has('sync') });
      res.end('<html dir="rtl"><meta charset="utf-8">تأكد وصول متصفح الهاتف وحُفظت النتيجة. ارجع إلى المعالج. تسجيل الدخول والمزامنة يحتاجان الاختبار داخل التطبيق.</html>');
      log('تأكد وصول الهاتف وإرسال تأكيده. نتيجة دخول التطبيق والصلاحيات والمزامنة مستقلة عن اختبار الشبكة.');
      setTimeout(() => finish(0, 'PhoneReachabilityConfirmed'), 100);
    });
  });
  server.headersTimeout = 10000; server.requestTimeout = 15000;
  server.once('error', error => { if (!finished) { report.errorCode = error.code || 'PHONE_LISTENER_FAILED'; finish(1, 'ListenerFailed'); } });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, options.bindAddress || '0.0.0.0', resolve); });
  url = 'https://' + new URL(endpoint).hostname + ':' + server.address().port + '/' + nonce;
  save();
  log('PHONE_TEST_LINK450:' + JSON.stringify({ mode, url, certificateSha256: profile.certificateSha256 }));
  log((mode === 'vpn' ? 'اختبار VPN: أبقِ إنترنت الهاتف وTailscale متصلين.' : 'اختبار محلي: صِل الهاتف بشبكة Wi-Fi نفسها.') + ' افتح الرابط على الهاتف واضغط زر تأكيد الوصول. الشهادة محلية؛ طابق بصمتها المعروضة. المهلة خمس دقائق.');
  timer = setTimeout(() => {
    if (report.phoneReachabilityObserved) { log('وصلت الصفحة، لكن لم يصل ضغط زر التأكيد من الهاتف. لم يُسجل الاختبار مكتملًا، ولم يُختبر دخول التطبيق.'); finish(3, 'PageReachedConfirmationMissing'); }
    else { log('لم يصل أي طلب من الهاتف. تحقق من فتح الرابط الحالي على الهاتف، ومسار LAN أو VPN المختار، وعدم عزل Wi-Fi بين الأجهزة.'); finish(2, 'PhoneNotReached'); }
  }, options.timeoutMs || 300000);
  timer.unref();
  return { server, url, done, stop: () => finish(4, 'Cancelled'), report };
}
module.exports = { allowedRemote, localAddresses, startPhoneTest };
if (require.main === module) {
  startPhoneTest(process.argv[2], Number(process.argv[3]), process.argv[4] || 'lan').then(test => test.done).then(result => { console.log(JSON.stringify(result.report)); process.exitCode = result.code; }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
