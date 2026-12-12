'use strict';
// The production observer guard and logout functions run unchanged in a small
// deterministic DOM fixture. This tests the post-native-confirmation presentation
// boundary; it does not fabricate or claim authentication, disk ACK or Android acceptance.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const app = process.env.SCHOOL_LOGOUT735_SOURCE || path.resolve(__dirname, '../..');
const read = name => fs.readFileSync(path.join(app, name), 'utf8');
const html = read('Resources/Raw/index.html');
const extractScript = id => {
  const match = html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'));
  assert(match, 'Actual production script missing: ' + id);
  return match[1];
};
const guard = extractScript('school-login-observer-guard');
const visibility = extractScript('school-v1362-login-fix');
const base = html.match(/function logout\(\)\{[^\n]*\}/)?.[0];
const begin = html.indexOf('function logoutToLogin(refocus = true, preserveUsername = true) {');
const end = html.indexOf('\nAPI.exitSession =', begin);
assert(base && begin > 0 && end > begin);
const actualLogout = html.slice(begin, end);

function host(logoutSource, preserveUsername) {
  const elements = new Map(), observers = [], timers = [], events = [];
  let clock = 0;
  function mutation(element, attribute) {
    for (const observer of observers) {
      const options = observer.targets.get(element);
      if (options?.attributes && (!options.attributeFilter || options.attributeFilter.includes(attribute))) {
        observer.records.push({target: element, type: 'attributes', attributeName: attribute});
      }
    }
  }
  function make(id, initialClasses = []) {
    const attrs = new Map(), classes = new Set(initialClasses);
    const node = {id, value: '', type: 'text', textContent: '', innerHTML: '',
      getAttribute: key => attrs.get(key) ?? null,
      setAttribute: (key, value) => { attrs.set(key, String(value)); mutation(node, key); },
      removeAttribute: key => { if (attrs.delete(key)) mutation(node, key); },
      remove: () => elements.delete(id), focus: () => events.push('focus:' + id),
      classList: {
        contains: value => classes.has(value),
        add: value => { if (!classes.has(value)) { classes.add(value); mutation(node, 'class'); } },
        remove: value => { if (classes.delete(value)) mutation(node, 'class'); },
      },
    };
    elements.set(id, node);
    return node;
  }
  const login = make('loginView', ['sp-login', 'hidden']), shell = make('shellView');
  make('drawer', ['open']); make('drawerMask'); make('modalRoot');
  for (const id of ['loginUser', 'loginPass', 'spLoginUsername', 'spLoginPassword', 'v1393rLoginPass',
                    'spLoginError', 'spEnrollCheckbox', 'spTogglePassword']) make(id);
  for (const id of ['loginPass', 'spLoginPassword', 'v1393rLoginPass']) elements.get(id).value = 'synthetic-secret';
  const body = make('body', ['v1393t-simple-portal']);
  class NativeObserver {
    constructor(callback) { this.callback = callback; this.targets = new Map(); this.records = []; observers.push(this); }
    observe(target, options) { this.targets.set(target, options); }
    disconnect() { this.targets.clear(); this.records = []; }
  }
  const d = {body, readyState: 'complete', activeElement: {blur: () => events.push('blur')},
    getElementById: id => elements.get(id) || null,
    querySelector: selector => selector.startsWith('#') ? elements.get(selector.slice(1)) || null : null,
    addEventListener() {},
  };
  let ctx;
  const globals = {
    document: d, MutationObserver: NativeObserver, currentUser: {id: 'SYNTHETIC', username: 'synthetic-user'},
    db: {settings: {}}, console,
    setTimeout: (fn, delay) => { const item = {fn, at: clock + delay}; timers.push(item); return item; },
    clearTimeout: item => { const i = timers.indexOf(item); if (i >= 0) timers.splice(i, 1); },
    schoolRefreshProductTitle719() {},
    SchoolWorkspaceEntry: {isLeaving: () => true}, // Presentation is called only after the real native path finishes.
    SchoolLogin: {rememberedUsername: () => ''},
    SchoolPortal: {syncSession: () => events.push('portal-session-refresh')},
    SchoolWorkspace: {clearCredentials: () => events.push('credential-cache-cleared')},
    __schoolNativeHost: true,
    schoolAppNavigate: route => { assert.equal(route, 'schoolapp://session-clear'); events.push(route); return true; },
    byId: id => elements.get(id) || null,
    U: () => globals.currentUser,
    setUser: user => { globals.currentUser = user; },
    closeDrawer: () => { elements.get('drawer').classList.remove('open'); elements.get('drawerMask').classList.add('hidden'); },
  };
  globals.window = globals;
  ctx = vm.createContext(globals);
  vm.runInContext(guard, ctx, {filename: 'index.html#school-login-observer-guard'});
  vm.runInContext(visibility, ctx, {filename: 'index.html#school-v1362-login-fix'});
  vm.runInContext(base, ctx, {filename: 'index.html#logout'});
  vm.runInContext(logoutSource, ctx, {filename: 'index.html#logoutToLogin'});
  function drainTimers() {
    for (let i = 0; timers.length; i++) {
      assert(i < 10, 'Unexpected timer loop');
      timers.sort((a, b) => a.at - b.at);
      const next = timers.shift(); clock = next.at; next.fn();
    }
  }
  function drainObservers() {
    for (let i = 0; i < 10; i++) {
      let delivered = false;
      for (const observer of observers) {
        if (observer.records.length) {
          const records = observer.records; observer.records = [];
          observer.callback(records, observer); delivered = true;
        }
      }
      if (!delivered) return;
    }
    assert.fail('Unexpected observer loop');
  }
  drainTimers(); drainObservers();
  const before = {currentUser: !!globals.currentUser, shellHidden: shell.classList.contains('hidden'),
                  loginHidden: login.classList.contains('hidden'), loginAriaHidden: login.getAttribute('aria-hidden')};
  assert.equal(before.loginAriaHidden, 'true', 'Production visibility installer did not establish the original hidden accessibility state');
  let protectedCallbackCount = 0;
  new globals.MutationObserver(() => protectedCallbackCount++).observe(shell, {attributes: true, attributeFilter: ['class']});
  globals.logoutToLogin(false, preserveUsername);
  drainObservers(); drainTimers(); drainObservers();
  const after = {currentUser: !!globals.currentUser, shellHidden: shell.classList.contains('hidden'),
                 loginHidden: login.classList.contains('hidden'), loginAriaHidden: login.getAttribute('aria-hidden'),
                 drawerOpen: elements.get('drawer').classList.contains('open'),
                 drawerMaskHidden: elements.get('drawerMask').classList.contains('hidden'),
                 passwordFieldsCleared: ['loginPass', 'spLoginPassword', 'v1393rLoginPass'].every(id => elements.get(id).value === ''),
                 username: elements.get('spLoginUsername').value,
                 protectedCallbackCount};
  assert.equal(after.currentUser, false); assert.equal(after.shellHidden, true); assert.equal(after.loginHidden, false);
  assert.equal(after.drawerOpen, false); assert.equal(after.drawerMaskHidden, true);
  assert.equal(after.passwordFieldsCleared, true); assert.equal(after.protectedCallbackCount, 0);
  assert.equal(after.username, preserveUsername ? 'synthetic-user' : '');
  return {before, after, events};
}

for (const preserveUsername of [false, true]) {
  test('actual mounted logout restores login accessibility, preserveUsername=' + preserveUsername, () => {
    const observed = host(actualLogout, preserveUsername);
    assert.equal(observed.before.loginAriaHidden, 'true');
    assert.equal(observed.after.loginAriaHidden, null,
      'The revealed login must not retain aria-hidden after the observer guard suppresses its cleanup callback');
    assert.equal(observed.after.currentUser, false);
    assert.equal(observed.after.shellHidden, true);
    assert.equal(observed.after.loginHidden, false);
    assert.equal(observed.after.drawerOpen, false);
    assert.equal(observed.after.drawerMaskHidden, true);
    assert.equal(observed.after.passwordFieldsCleared, true);
    assert.equal(observed.after.protectedCallbackCount, 0, 'Static-login observer protection must remain enabled');
  });
}

test('removing only the authoritative accessibility cleanup reproduces the observed mounted-document defect', () => {
  const cleanup = "    byId('loginView')?.removeAttribute('aria-hidden');\n";
  assert.equal(actualLogout.split(cleanup).length, 2, 'Expected one explicit accessibility transition');
  const oldBehavior = host(actualLogout.replace(cleanup, ''), false);
  assert.equal(oldBehavior.after.loginAriaHidden, 'true');
  assert.equal(oldBehavior.after.protectedCallbackCount, 0);
  assert.equal(oldBehavior.after.drawerOpen, false, 'The stale attribute is independent of an open drawer');
  assert.equal(oldBehavior.after.drawerMaskHidden, true);
});

test('765 release metadata retains the original production identity and native version injection', () => {
  const project = read('SchoolManagement.Mobile.csproj');
  assert.equal(project.match(/<ApplicationVersion>(\d+)<\/ApplicationVersion>/)?.[1], '765');
  assert.equal(project.match(/<ApplicationDisplayVersion>([^<]+)<\/ApplicationDisplayVersion>/)?.[1], '13.10.573');
  assert.match(project, /<SupportedOSPlatformVersion Condition="[^"]*SchoolDesktop[^"]*">10\.0\.17763\.0<\/SupportedOSPlatformVersion>/);
  assert.equal(project.match(/<ApplicationId>([^<]+)<\/ApplicationId>/)?.[1], 'com.alhumairi.schoolmanagement');
  assert(project.includes('<AssemblyMetadata Include="SchoolClientBuild" Value="$(ApplicationVersion)" />'));
  assert(project.includes('<AssemblyMetadata Include="SchoolClientVersion" Value="$(ApplicationDisplayVersion)" />'));
  const native = read('MainPage.cs');
  assert(native.includes('a.Key == "SchoolClientVersion"') && native.includes('a.Key == "SchoolClientBuild"'));
  assert(native.includes('window.__schoolClientVersion=') && native.includes('window.__schoolClientBuild='));
});

function notice(packaged = {}) {
  const w = {...packaged, db: {settings: {appVersion: '13.10.40'}, v12: {}}, currentUser: null};
  const d = {readyState: 'loading', addEventListener() {}};
  vm.runInNewContext(read('Resources/Raw/update-notice250.js'), {window: w, document: d});
  return w;
}
test('the active browser fallback matches765 without rewriting a historical database version', () => {
  const w = notice();
  assert.equal(w.SchoolUpdateNotice250.BUILD, 765);
  assert.equal(w.SchoolUpdateNotice250.VERSION, '13.10.573');
  assert.equal(w.db.settings.appVersion, '13.10.40');
});
test('packaged build and version still take precedence over the browser fallback', () => {
  const w = notice({__schoolClientBuild: '738', __schoolClientVersion: '13.10.546'});
  assert.equal(w.SchoolUpdateNotice250.BUILD, 738);
  assert.equal(w.SchoolUpdateNotice250.VERSION, '13.10.546');
});
test('current title and footer render the packaged735 version through their actual controllers', () => {
  const w = notice({__schoolClientBuild: '735', __schoolClientVersion: '13.10.543'});
  w.addEventListener = () => {};
  const title = {textContent: ''}, footer = {textContent: 'نسخة 13.10.142'};
  const d = {title: '', readyState: 'complete', querySelector: s => s === '#spLoginSchoolName' ? title : s === '.sp-login-footer>span' ? footer : null};
  const titleController = html.match(/window\.schoolRefreshProductTitle719 = function \(\) \{[\s\S]*?\};\nwindow\.schoolRefreshProductTitle719\(\);/)?.[0];
  assert(titleController);
  vm.runInNewContext(titleController, {window: w, document: d});
  vm.runInNewContext(read('Resources/Raw/login-top-school.js'), {window: w, document: d});
  assert.equal(d.title, 'نظام إدارة المدارس المتكامل v13.10.543');
  assert.equal(footer.textContent, 'نسخة 13.10.543');
  assert.equal(w.db.settings.appVersion, '13.10.40');
});
test('the reviewed script-order fixture still covers the exact current index and all 323 external scripts', () => {
  const fixture = JSON.parse(read('Tests/TransportRepair512/index-script-order512.json'));
  const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"[^>]*>/g)].map(x => x[1]);
  assert.equal(fixture.indexSha256, crypto.createHash('sha256').update(html).digest('hex'));
  assert.equal(scripts.length, 323);
  assert.deepEqual(scripts, fixture.scripts);
  assert.equal(fixture.scriptsSha256, '20a49d5d1343fbc1486ebc0511f471a5862506e856cf664bf8c8986512892b49');
});
