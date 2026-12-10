'use strict';
// Reviewed preparation only until the parent explicitly authorizes execution.
// The only launched program is the literal Chrome executable with an owned profile.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { fixture495, reportFixture495 } = require('./fixture495.cjs');
const root = path.resolve(__dirname, '../..');
const raw = path.join(root, 'Resources/Raw');
const chromeExe = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const selectedScripts = new Set([
  'grade-policy-core.js', 'record-ids302.js', 'account-management292.js',
  'experience-core.js', 'academic-core.js', 'attendance-core.js', 'portal-core.js',
  'workspace-core.js', 'query326.js', 'workspace.js', 'navigation.js',
  'student-attachments292-core.js', 'attendance-ui.js', 'financial-year326-core.js',
  'finance-core.js', 'finance-ui.js', 'attachment-compression326.js', 'student-files.js',
  'student-attachments292.js', 'operations.js', 'erp-core.js', 'purchase-grade415-core.js',
  'erp.js', 'office.js', 'erp-integration.js', 'experience.js',
  'school-design-core.js', 'school-design.js', 'navigation-redesign.js',
  'roles-finance-v30.js', 'admin-roles-v40.js', 'finance-center-v54.js',
  'accounting-v56-core.js', 'reports-center-v56.js', 'v60-core.js', 'fee-settings292-core.js',
  'fee-policy250-core.js', 'academic-structure292-core.js',
  'role-permissions292-core.js', 'role-templates250.js', 'role-templates253.js',
  'route-final250.js', 'student-management292-core.js', 'student-management292.js',
  'financial-management292-core.js', 'financial-management292.js',
  'inventory-management292-core.js', 'inventory-management292.js', 'reports-center292.js'
]);

function noLinks(target) {
  const absolute = path.resolve(target), volume = path.parse(absolute).root;
  let next = volume;
  for (const part of absolute.slice(volume.length).split(path.sep).filter(Boolean)) {
    next = path.join(next, part);
    if (fs.existsSync(next)) assert(!fs.lstatSync(next).isSymbolicLink(), 'Refuse a linked path: ' + next);
  }
}
function exclusive(file, bytes) { noLinks(path.dirname(file)); fs.writeFileSync(file, bytes, { flag: 'wx' }); }
function sourceBundle() {
  const records = new Map();
  function read(relative) {
    assert(/^[A-Za-z0-9_./-]+$/.test(relative) && !relative.split('/').includes('..'));
    const full = path.resolve(root, relative); assert(full.startsWith(root + path.sep)); noLinks(full);
    const bytes = fs.readFileSync(full); records.set(relative, { path: relative, bytes: bytes.length, sha256: hash(bytes) });
    return bytes.toString('utf8');
  }
  const index = read('Resources/Raw/index.html');
  const withoutScripts = index.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '');
  const styles = [...withoutScripts.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*href=["']([^"']+\.css(?:\?[^"']*)?)["'][^>]*>/gi)].map(match => {
    if (match[1] !== undefined) return match[1];
    const name = match[2].split('?')[0]; assert(/^[A-Za-z0-9_.-]+\.css$/.test(name), 'Only an in-project CSS basename is permitted');
    return read('Resources/Raw/' + name);
  });
  const ordered = [...index.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map(match => match[1]);
  const scripts = ordered.filter(name => selectedScripts.has(name)).map(name => ({ name, source: read('Resources/Raw/' + name) }));
  assert.equal(scripts.length, selectedScripts.size, 'Every selected script must occur exactly once in the active index');
  const start = index.indexOf('function goRevision(route,arg){'), end = index.indexOf('\nAPI.go=goRevision;', start);
  assert(start >= 0 && end > start, 'The actual inline dispatcher marker changed; inspect before adapting');
  const dispatcher = index.slice(start, end);
  assert(dispatcher.endsWith('}'));
  for (const relative of ['Tests/UI495/browser495.cjs', 'Tests/UI495/fixture495.cjs', 'Tests/SyncAudit463/inventory-fixtures463.json']) read(relative);
  return { styles, scripts, dispatcher, records, indexSha256: hash(Buffer.from(index)), verify() {
    for (const record of records.values()) assert.equal(hash(fs.readFileSync(path.join(root, record.path))), record.sha256, 'Source changed while the browser gate was running: ' + record.path);
  } };
}

class CDP {
  constructor(socket, report) {
    this.socket = socket; this.report = report; this.sequence = 0; this.pending = new Map();
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id); if (!pending) return;
        this.pending.delete(message.id); clearTimeout(pending.timer);
        message.error ? pending.reject(Error(JSON.stringify(message.error))) : pending.resolve(message.result);
      } else if (message.method === 'Runtime.exceptionThrown') report.browserErrors.push({ sessionId: message.sessionId, detail: message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text });
      else if (message.method === 'Fetch.requestPaused') {
        const request = message.params;
        report.blockedRequests.push({ url: request.request.url, method: request.request.method, sessionId: message.sessionId });
        this.send('Fetch.failRequest', { requestId: request.requestId, errorReason: 'BlockedByClient' }, message.sessionId).catch(error => report.boundaryErrors.push(String(error)));
      }
    });
    socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) { clearTimeout(pending.timer); pending.reject(Error('Owned Chrome CDP connection closed')); }
      this.pending.clear();
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(Error('CDP timeout: ' + method)); }, 30000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  async evaluate(sessionId, expression) {
    const result = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
}
async function until(callback, title, duration = 12000) {
  const end = Date.now() + duration;
  while (Date.now() < end) { const result = await callback(); if (result) return result; await pause(60); }
  throw Error('Timed out: ' + title);
}

// All adapters below are shell/persistence/native boundaries, not permission substitutes.
function installFixture(fixture) {
  window.db = fixture.db; window.currentUser = db.users.find(user => user.id === fixture.actorId);
  window.__ui495 = { saves: [], attemptedNetwork: [], attemptedNative: [], notifications: [], unsupportedRoutes: [] };
  const blocked = label => function () { __ui495.attemptedNetwork.push(label); throw Error('UI495 blocked ' + label); };
  window.fetch = blocked('fetch'); window.XMLHttpRequest = blocked('XMLHttpRequest');
  window.WebSocket = blocked('WebSocket'); window.EventSource = blocked('EventSource');
  navigator.sendBeacon = blocked('sendBeacon'); window.open = blocked('window.open');
  window.schoolAppNavigate = function () { __ui495.attemptedNative.push('schoolAppNavigate'); throw Error('UI495 forbids native dispatch'); };
  window.print = () => { throw Error('The browser gate never opens an OS print dialog'); };
  const memory = new Map();
  const storage = { getItem: key => memory.get(String(key)) ?? null, setItem: (key, value) => memory.set(String(key), String(value)), removeItem: key => memory.delete(String(key)), clear: () => memory.clear(), key: index => [...memory.keys()][index] ?? null, get length() { return memory.size; } };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
  Object.defineProperty(window, 'sessionStorage', { configurable: true, value: storage });
  window.saveDb = reason => { __ui495.saves.push(String(reason)); return true; };
  window.SchoolOfflineData = { committed: async () => true };
  window.toast = message => { __ui495.notifications.push(String(message)); };
  window.closeDrawer = () => document.getElementById('drawer').classList.remove('open');
  window.toggleDrawer = () => document.getElementById('drawer').classList.toggle('open');
  window.closeModal = () => document.getElementById('modalRoot')?.remove();
  window.setContent = function (title, html) {
    document.activeElement?.blur(); window.SchoolBack?.content(title); window.currentPage = title;
    document.getElementById('headerTitle').textContent = title; document.getElementById('content').innerHTML = html; window.scrollTo(0, 0);
  };
  window.confirm = () => false;
  window.saveBlob = () => { throw Error('This visual gate must not export or download data'); };
}
function shellHtml(styles) {
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src \'none\'; frame-src \'none\'; worker-src \'none\'; form-action \'none\'; base-uri \'none\'">' +
    styles.map(style => '<style>' + style.replace(/<\/style/gi, '<\\/style') + '</style>').join('') + '</head><body class="school-themed"><div id="app" class="app"><section id="shellView" class="shell">' +
    '<header class="topbar"><button class="icon-btn" aria-label="القائمة" onclick="toggleDrawer()">☰</button><div class="top-title"><strong id="headerTitle">اختبار الواجهة</strong><small id="headerContext">بيانات تجريبية معزولة</small></div><button class="icon-btn" aria-label="بحث">⌕</button></header>' +
    '<div id="drawerMask" class="drawer-mask hidden"></div><aside id="drawer" class="drawer"><div class="drawer-head"><div class="mini-logo">🏫</div><h3 id="drawerSchool">مدرسة اختبار الواجهات</h3><small id="drawerUser">حساب تجريبي</small></div><nav class="menu"></nav></aside><main id="content" class="content"></main></section></div></body></html>';
}
function routePrelude(dispatcher) {
  return '(function(){const U=()=>window.currentUser,state={};const callBase=route=>{window.__ui495.unsupportedRoutes.push(route);throw Error("UI495 unsupported legacy route: "+route)};const showReportsCenter=()=>window.SchoolReportsCenter292.show();' + dispatcher + ';window.SchoolV1393Revision={go:goRevision};window.go=goRevision;})();';
}
function pageMetrics() {
  const content = document.getElementById('content'), rect = content.getBoundingClientRect();
  return { title: document.getElementById('headerTitle').textContent, viewport: innerWidth, pageWidth: document.documentElement.scrollWidth, content: { x: rect.x, width: rect.width }, saves: __ui495.saves.length, notifications: __ui495.notifications.slice(), text: content.innerText.slice(0, 1500) };
}
function modalMetrics() {
  const modal = document.querySelector('.im292-modal'), panel = modal?.querySelector('section'), body = modal?.querySelector('.im292-modal-body');
  if (!modal || !panel || !body) throw Error('No actual inventory dialog');
  const rect = element => { const x = element.getBoundingClientRect(); return { left: x.left, right: x.right, top: x.top, bottom: x.bottom, width: x.width, height: x.height }; };
  const submit = body.querySelector('[type="submit"]'), field = body.querySelector('input:not([type="checkbox"]),select,textarea');
  const css = getComputedStyle(modal), style = field && getComputedStyle(field);
  return { panel: rect(panel), body: rect(body), header: rect(panel.querySelector('header')), submit: submit && rect(submit), scrollHeight: body.scrollHeight, clientHeight: body.clientHeight, scrollTop: body.scrollTop, viewport: { width: innerWidth, height: innerHeight }, variables: Object.fromEntries(['--im-ink', '--im-green', '--im-line', '--im-muted'].map(name => [name, css.getPropertyValue(name).trim()])), field: style && { borderWidth: parseFloat(style.borderTopWidth), borderStyle: style.borderTopStyle, background: style.backgroundColor, color: style.color } };
}

async function main() {
  assert.equal(process.platform, 'win32', 'Only the reviewed Windows Chrome executable is supported');
  assert.equal(process.argv.length, 2, 'No arbitrary root, profile, executable or endpoint arguments are accepted');
  assert(fs.existsSync(chromeExe), 'The fixed Chrome executable is missing'); noLinks(chromeExe); noLinks(root);
  const bundle = sourceBundle(), nonce = crypto.randomUUID();
  const outputParent = path.join(root, 'artifacts/Update495/UI495'); noLinks(outputParent); fs.mkdirSync(outputParent, { recursive: true }); noLinks(outputParent);
  const out = path.join(outputParent, 'Run-' + new Date().toISOString().replace(/[:.]/g, '-') + '-' + nonce);
  fs.mkdirSync(out); exclusive(path.join(out, 'OWNER495.json'), JSON.stringify({ nonce, pid: process.pid, root, createdAt: new Date().toISOString() }));
  const profile = path.join(out, 'profile'), temp = path.join(out, 'temp'); fs.mkdirSync(profile); fs.mkdirSync(temp);
  const report = { version: 495, mode: 'synthetic-actual-scripts-and-inline-dispatcher', root, out, nonce, startedAt: new Date().toISOString(), syntheticOnly: true, productionTouched: false, networkPolicy: 'All renderer requests denied before source loading; additional CSP and JS/native traps', source: [...bundle.records.values()], scripts: bundle.scripts.map(x => x.name), cssEntries: bundle.styles.length, indexSha256: bundle.indexSha256, browserErrors: [], boundaryErrors: [], blockedRequests: [], checks: [], screenshots: [], passed: false, limits: ['No native session, server sync, real storage, Android WebView, OS file picker or printing is exercised.', 'Shell and save adapters are synthetic; production permission cores, selected UI modules, exact inline dispatcher and final router are used without patches.'] };
  exclusive(path.join(out, 'BROWSER495_START.json'), JSON.stringify(report, null, 2));
  const chromeLog = fs.openSync(path.join(out, 'chrome.stdout.log'), 'wx'), chromeErr = fs.openSync(path.join(out, 'chrome.stderr.log'), 'wx');
  const browser = spawn(chromeExe, ['--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-extensions', '--disable-sync', '--disable-default-apps', '--disable-features=MediaRouter,OptimizationHints', '--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank'], { cwd: out, shell: false, windowsHide: true, stdio: ['ignore', chromeLog, chromeErr], env: { SystemRoot: 'C:\\Windows', WINDIR: 'C:\\Windows', SystemDrive: 'C:', ComSpec: 'C:\\Windows\\System32\\cmd.exe', PATH: 'C:\\Windows\\System32;C:\\Windows', TEMP: temp, TMP: temp, APPDATA: path.join(profile, 'AppData'), LOCALAPPDATA: path.join(profile, 'LocalAppData') } });
  fs.closeSync(chromeLog); fs.closeSync(chromeErr);
  let cdp, socket, fatal, currentSession;
  browser.on('error', error => { fatal = error; });
  const check = (name, data) => report.checks.push({ name, passed: true, ...data });
  try {
    const active = path.join(profile, 'DevToolsActivePort');
    const parts = await until(() => {
      if (fatal) throw fatal; if (browser.exitCode !== null) throw Error('Owned Chrome exited before CDP initialization');
      if (!fs.existsSync(active)) return false; noLinks(active);
      const lines = fs.readFileSync(active, 'utf8').trim().split(/\r?\n/); return lines.length === 2 ? lines : false;
    }, 'owned Chrome CDP endpoint', 20000);
    assert(/^\d{1,5}$/.test(parts[0]) && Number(parts[0]) > 0 && Number(parts[0]) <= 65535);
    assert(/^\/devtools\/browser\/[0-9a-f-]+$/i.test(parts[1]));
    socket = new WebSocket('ws://127.0.0.1:' + parts[0] + parts[1]);
    await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('Owned CDP connection timeout')), 10000); socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true }); socket.addEventListener('error', error => { clearTimeout(timer); reject(error); }, { once: true }); });
    cdp = new CDP(socket, report); report.browser = await cdp.send('Browser.getVersion'); report.browserPid = browser.pid;
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'deny' });
    const evaluate = expression => cdp.evaluate(currentSession, expression);
    const evaluateFunction = (fn, ...args) => evaluate('(' + fn.toString() + ')(' + args.map(x => JSON.stringify(x)).join(',') + ')');
    const settled = () => evaluate('document.fonts.ready.then(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))');
    const selectInventory = key => evaluateFunction(value => {const picker=document.querySelector('[data-im292-section]');picker.value=value;picker.dispatchEvent(new Event('change',{bubbles:true}));},key);
    const click = async selector => { await evaluateFunction(selector => { const element = document.querySelector(selector); if (!element) throw Error('Required UI control missing: ' + selector); if (element.disabled) throw Error('Required UI control is disabled: ' + selector); element.click(); }, selector); await settled(); };
    const screenshot = async name => {
      assert(/^[a-z0-9-]+$/.test(name));
      const result = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, currentSession);
      const bytes = Buffer.from(result.data, 'base64'), file = name + '.png'; exclusive(path.join(out, file), bytes); report.screenshots.push({ file, bytes: bytes.length, sha256: hash(bytes) });
    };
    const bounds = async name => { const result = await evaluateFunction(pageMetrics); assert(result.pageWidth <= result.viewport + 2, name + ' page overflow: ' + JSON.stringify(result)); check(name, result); return result; };
    const open = async (role, width, fixture = fixture495(root, role)) => {
      const target = await cdp.send('Target.createTarget', { url: 'about:blank' });
      currentSession = (await cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId;
      await cdp.send('Page.enable', {}, currentSession); await cdp.send('Runtime.enable', {}, currentSession); await cdp.send('Network.enable', {}, currentSession);
      await cdp.send('Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'ws://*', 'wss://*', 'ftp://*', 'file://*'] }, currentSession);
      await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] }, currentSession);
      await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 }, currentSession);
      const frame = (await cdp.send('Page.getFrameTree', {}, currentSession)).frameTree.frame.id;
      await cdp.send('Page.setDocumentContent', { frameId: frame, html: shellHtml(bundle.styles) }, currentSession);
      await evaluateFunction(installFixture, fixture); await evaluate(routePrelude(bundle.dispatcher));
      for (const script of bundle.scripts) await evaluate(script.source + '\n//# sourceURL=ui495/' + script.name);
      await pause(800); await settled();
      const readiness = await evaluate('({school:db.settings.schoolCode, role:currentUser.role, router:SchoolRouteFinal250.owner(), native:!!window.__schoolNativeHost, query:SchoolQuery326.available(), lateStudent:!!SchoolStudentManagement292, lateFinance:!!SchoolFinancialManagement292, lateInventory:!!SchoolInventoryManagement292, lateReports:!!SchoolReportsCenter292, ledger:typeof window.SchoolV60Core?.ledger==="function"})');
      assert.equal(readiness.school, 'SCH-UI495-SYNTHETIC'); assert.equal(readiness.role, role); assert.equal(readiness.router, true); assert.equal(readiness.native, false); assert.equal(readiness.query, false);
      assert(readiness.lateStudent && readiness.lateFinance && readiness.lateInventory && readiness.lateReports && readiness.ledger);
      check(role + '-loaded-' + width, readiness);
      return target.targetId;
    };
    const close = async targetId => {
      const boundary = await evaluate('({network:__ui495.attemptedNetwork,native:__ui495.attemptedNative,unsupported:__ui495.unsupportedRoutes,saves:__ui495.saves})');
      assert.deepEqual(boundary.network, []); assert.deepEqual(boundary.native, []); assert.deepEqual(boundary.unsupported, []); assert.deepEqual(boundary.saves, [], 'Opening and inspecting screens must not save a transaction');
      await cdp.send('Target.closeTarget', { targetId }); currentSession = null;
    };
    const route = async value => { await evaluate('window.go(' + JSON.stringify(value) + ')'); await settled(); };
    const sidebar = async width => {
      await evaluate('SchoolNavigation.render(document.querySelector("#drawer nav"));SchoolDesign.enhance();toggleDrawer()'); await settled();
      const colors = await evaluate('[...document.querySelectorAll("#snMenu .sn-section>button")].map(el=>({label:el.textContent.trim(),color:getComputedStyle(el).color,labelColor:getComputedStyle(el.querySelector(".sn-child-label")||el).color,active:el.getAttribute("aria-current")}))');
      (report.sidebarMeasurements ??= []).push({ width, bodyClasses: await evaluate('document.body.className'), colors });
      assert(colors.length > 0); assert(colors.every(x => x.color === 'rgb(0, 0, 0)' && x.labelColor === 'rgb(0, 0, 0)'), 'Actual sidebar buttons and readable child labels must be black');
      check('sidebar-black-' + width, { colors }); await evaluate('closeDrawer()');
    };
    for (const width of [390, 1440]) {
      for (const role of ['accountant', 'archivist', 'cashier', 'storekeeper']) {
        const target = await open(role, width); await route('dashboard');
        const home = await bounds(role + '-home-' + width); assert(home.text.length > 20);
        const homes = await evaluateFunction(selector => document.querySelectorAll(selector).length, '[data-v30-office-department="495"]'); assert.equal(homes, 1, 'Only the current role home is rendered');
        await screenshot(role + '-home-' + width); if (role === 'accountant') await sidebar(width);
        if (role === 'accountant') {
          await route('feesHubV15');
          assert.equal(await evaluateFunction(selector => !!document.querySelector(selector), '[data-fc-tab="suppliers"]'), true, 'Accountant supplier tab is present');
          await click('[data-fc-tab="suppliers"]'); await bounds('accountant-supplier-tab-' + width);
          await route('bookSuppliers'); const suppliers = await bounds('accountant-suppliers-' + width);
          assert(suppliers.text.includes('مورد معتمد أنشأته الإدارة')); assert.equal(await evaluate('db.suppliers[0].id'), 'SUP-ADMIN495'); await screenshot('accountant-suppliers-' + width);
          await route('classFees'); const fees = await bounds('accountant-fees-' + width);
          assert(fees.text.includes('120,000') || fees.text.includes('120000')); assert.equal(await evaluate('db.feePlans[0].id'), 'FEE-ADMIN495');
          assert.equal(await evaluateFunction(selector => !!document.querySelector(selector), '[data-erp="fee"],[data-erp="fee-range"],[data-erp="fee-import"],[data-erp="fee-policy"],[data-erp="remove-fee"],[data-erp="delete-fee307"],[data-erp="delete-fee-range307"]'), false);
          await screenshot('accountant-fees-' + width);
        } else if (role === 'archivist') {
          await route('students'); const registry = await bounds('archivist-registry-' + width); assert.equal(registry.title, 'إدارة الطلاب');
          assert.equal(await evaluateFunction(selector => !!document.querySelector(selector), '[data-sm292="export"]'), true);
          assert.equal(await evaluateFunction(selector => !!document.querySelector(selector), '[data-sm292="add"],[data-sm292="archive"],[data-sm292="statuses"]'), false);
          await evaluate('SchoolStudentManagement292.profile("S1","documents")'); await settled();
          assert.equal(await evaluateFunction(selector => !!document.querySelector(selector), '#att292Root [data-att292="pick"]'), true);
          assert.equal(await evaluateFunction(selector => !!document.querySelector(selector), '#att292Root [data-att292="approve"],#att292Root [data-att292="delete"]'), false);
          await evaluate('document.querySelector("details.att292-upload").open=true'); await settled(); await bounds('archivist-documents-' + width); await screenshot('archivist-documents-' + width);
        } else if (role === 'cashier') {
          await route('feesHubV15'); const cash = await bounds('cashier-finance-' + width);
          assert.equal(await evaluateFunction(selector => !!document.querySelector(selector), '[data-fc-action="student-invoice"],[data-fc-action="purchase-invoice"],[data-fc-route="classFees"],[data-fc-route="bookPurchases"]'), false);
          assert.equal(await evaluate('SchoolErpCore.canDocument495(db,currentUser,"invoice","add")'), false);
          await screenshot('cashier-finance-' + width);
          await evaluate('SchoolFinance.open("receipt")'); await settled();
          const accounts = await evaluate('[...document.querySelectorAll("#sfAccount option")].map(x=>x.value).filter(Boolean)');
          assert(accounts.includes('CASH-495')); assert(!accounts.includes('CASH-OTHER495')); check('cashier-assigned-account-' + width, { accounts }); await bounds('cashier-receipt-' + width);
        } else {
          await route('inventory'); await bounds('storekeeper-inventory-' + width);
          assert.equal(await evaluate('!!document.querySelector(".im292-page")'), true);
          const labels = await evaluate('[...document.querySelectorAll("[data-im292-section] option")].map(x=>({text:x.textContent,color:getComputedStyle(x).color,active:x.selected}))');
          assert(labels.length >= 6); assert(labels.some(x=>x.active)); check('inventory-sections-' + width, { labels });
          assert.equal(await evaluate('SchoolErpCore.canDocument495(db,currentUser,"purchase","add")'), false);
          await selectInventory('students'); await bounds('storekeeper-students-' + width);
          await selectInventory('counts'); await bounds('storekeeper-counts-' + width); await screenshot('storekeeper-inventory-' + width);
        }
        await close(target);
      }
      const adminTarget = await open('admin', width); await route('booksInventoryHubV16');
      for (const entry of [{ tab: 'settings', action: 'settings-edit', form: 'im292Settings', name: 'policy' }, { tab: 'counts', action: 'count-new', form: 'im292CountForm', name: 'count' }, { tab: 'students', action: 'student-request', form: 'im292StudentRequest', name: 'request' }]) {
        await selectInventory(entry.tab); await click('[data-im292="' + entry.action + '"]');
        assert.equal(await evaluate('!!document.getElementById(' + JSON.stringify(entry.form) + ')'), true);
        const initial = await evaluateFunction(modalMetrics); assert(Object.values(initial.variables).every(Boolean), 'Body-appended modal inherits its own variable definitions');
        assert(initial.panel.left >= -1 && initial.panel.right <= width + 1 && initial.panel.top >= -1 && initial.panel.bottom <= 901);
        assert(initial.field.borderWidth > 0 && initial.field.borderStyle !== 'none');
        await evaluate('document.querySelector(".im292-modal-body").scrollTop=document.querySelector(".im292-modal-body").scrollHeight'); await settled();
        const final = await evaluateFunction(modalMetrics); assert(final.submit.top >= final.body.top - 1 && final.submit.bottom <= final.body.bottom + 1, 'Form submit remains reachable inside the scrollable modal');
        check('inventory-modal-' + entry.name + '-' + width, { initial, final }); await screenshot('inventory-' + entry.name + '-' + width); await click('.im292-modal [data-im292="close"]');
      }
      await route('attendance'); await settled();
      const attendance = await evaluate('[...document.querySelectorAll("#sdAttendanceTabs>button")].map(x=>({label:x.textContent.trim(),color:getComputedStyle(x).color}))');
      assert(attendance.length > 0); assert(attendance.every(x => x.color === 'rgb(0, 0, 0)')); check('attendance-black-labels-' + width, { attendance }); await close(adminTarget);

      const reportTarget = await open('controller', width, reportFixture495(root, 1200)); await route('reportsV1393R');
      await evaluate('SchoolReportsCenter292.open("student")'); await settled();
      await evaluate('window.__enrollmentReads495=0;db.enrollments=new Proxy(db.enrollments,{get(target,key,receiver){if(typeof key==="string"&&/^\\d+$/.test(key))window.__enrollmentReads495++;return Reflect.get(target,key,receiver)}})');
      const direct = await evaluate('(()=>{const a=SchoolReportsCenterV54;Object.assign(a.state,{type:"student",yearId:"Y1",studentQuery:"طالب تقرير",classId:"",studentId:"",applied:false});const start=performance.now();a.render();return{milliseconds:performance.now()-start,reads:__enrollmentReads495,count:db.enrollments.length}})()');
      assert(direct.reads <= direct.count * 40, 'Report enrollment lookups remain linear'); assert(direct.milliseconds < 2500, 'A 1200-student render must not block for seconds'); check('controller-render-' + width, direct);
      await settled();
      const search = await evaluate('(async()=>{const field=document.querySelector("[data-v55-field=studentQuery]");if(!field)throw Error("Actual base report search is absent");field.value="طالب تقرير 120";const start=performance.now();field.dispatchEvent(new Event("input",{bubbles:true}));await new Promise((resolve,reject)=>{const deadline=performance.now()+3000;const poll=()=>{const next=document.querySelector("[data-v55-field=studentQuery]");if(next&&next!==field)return resolve();if(performance.now()>deadline)return reject(Error("Report search did not finish"));setTimeout(poll,20)};poll()});return{milliseconds:performance.now()-start,ids:[...document.querySelectorAll("[data-v55-field=studentId] option")].map(x=>x.value).filter(Boolean),classId:SchoolReportsCenterV54.state.classId}})()');
      assert(search.ids.includes('RS120')); assert(!search.ids.some(id => Number(id.slice(2)) % 12 >= 6)); assert.equal(search.classId, ''); check('controller-live-search-' + width, search);
      const classResult = await evaluate('(()=>{const field=document.querySelector("[data-v55-field=classId]");field.value="RC0";field.dispatchEvent(new Event("change",{bubbles:true}));return [...document.querySelectorAll("[data-v55-field=studentId] option")].map(x=>x.value).filter(Boolean)})()');
      assert(classResult.every(id => Number(id.slice(2)) % 12 === 0)); check('controller-class-filter-' + width, { studentIds: classResult });
      await evaluate('SchoolReportsCenterV54.state.studentId="RS120";SchoolReportsCenterV54.state.applied=true;SchoolReportsCenterV54.render()'); await settled();
      await until(async () => evaluate('Number(document.querySelector(".school-report-preview476")?.style.getPropertyValue("--school-report-scale495"))>0'), 'actual report preview fitted');
      const paperState = () => evaluate('(()=>{const box=document.querySelector(".school-report-preview476"),paper=box.querySelector(":scope>.school-report-paper476"),b=box.getBoundingClientRect(),p=paper.getBoundingClientRect();return{scale:Number(box.style.getPropertyValue("--school-report-scale495")),boxWidth:b.width,paperWidth:p.width,left:p.left,right:p.right,boxLeft:b.left,boxRight:b.right,scrollWidth:box.scrollWidth,clientWidth:box.clientWidth,mode:box.dataset.schoolReportMode495}})()');
      const fitted = await paperState(); assert(fitted.scale > 0 && fitted.scale <= 1); assert(fitted.paperWidth <= fitted.boxWidth + 2); await bounds('report-fit-' + width); await screenshot('controller-report-fit-' + width);
      await click('[data-school-report-size495="actual"]'); const actual = await paperState(); assert.equal(actual.scale, 1); assert.equal(actual.mode, 'actual');
      await click('[data-school-report-size495="fit"]'); const restored = await paperState(); assert(restored.paperWidth <= restored.boxWidth + 2);
      await cdp.send('Emulation.setEmulatedMedia', { media: 'print' }, currentSession);
      const printScale = await evaluate('getComputedStyle(document.querySelector(".school-report-paper476")).zoom'); assert(Number(printScale) === 1 || printScale === 'normal');
      await cdp.send('Emulation.setEmulatedMedia', { media: 'screen' }, currentSession); check('report-fit-actual-print-' + width, { fitted, actual, restored, printScale }); await close(reportTarget);
    }
    bundle.verify(); assert.deepEqual(report.browserErrors, []); assert.deepEqual(report.boundaryErrors, []); report.passed = true;
  } catch (error) {
    report.error = { message: String(error?.message || error), stack: String(error?.stack || '') }; process.exitCode = 1;
    if (cdp && currentSession) {
      try { const png = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }, currentSession); const bytes = Buffer.from(png.data, 'base64'); exclusive(path.join(out, 'failure.png'), bytes); report.screenshots.push({ file: 'failure.png', sha256: hash(bytes), bytes: bytes.length }); } catch (captureError) { report.failureCaptureError = String(captureError); }
    }
  } finally {
    if (cdp) { try { await cdp.send('Browser.close'); } catch (error) { report.browserCloseError = String(error); } }
    socket?.close();
    const exited = () => browser.exitCode !== null || browser.signalCode !== null;
    if (!exited()) { await Promise.race([new Promise(resolve => browser.once('exit', resolve)), pause(5000)]); }
    if (!exited()) {
      report.ownedBrowserTerminated = browser.kill();
      await Promise.race([new Promise(resolve => browser.once('exit', resolve)), pause(5000)]);
    }
    report.browserExited = exited(); report.browserExitCode = browser.exitCode; report.browserSignal = browser.signalCode;
    if (!report.browserExited || report.boundaryErrors.length) {
      report.passed = false; process.exitCode = 1;
      report.error ??= { message: report.browserExited ? 'A browser isolation boundary failed' : 'Owned Chrome cleanup was not confirmed' };
    }
    report.finishedAt = new Date().toISOString(); report.checkCount = report.checks.length;
    exclusive(path.join(out, 'BROWSER495_RESULT.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ passed: report.passed, checks: report.checkCount, screenshots: report.screenshots.length, out, receipt: path.join(out, 'BROWSER495_RESULT.json'), receiptSha256: hash(fs.readFileSync(path.join(out, 'BROWSER495_RESULT.json'))), error: report.error?.message }));
  }
}
if (require.main === module) main().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
