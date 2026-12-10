'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../../Resources/Raw/school-connection.js'), 'utf8');
function setup({ known = false, native = true } = {}) {
  const code = 'SCH-CRNUKFGMPKUUSWHS443YNU6X';
  const elements = new Map(), handlers = {};
  const parent = { appendChild(node) { elements.set(node.id, node); node.parentNode = this; } };
  const form = { id: 'spLoginForm', parentNode: parent };
  elements.set('spLoginForm', form);
  elements.set('spLoginSchoolCode', { id: 'spLoginSchoolCode', value: code });
  elements.set('spLoginError', { id: 'spLoginError', textContent: '' });
  const document = {
    readyState: 'loading',
    getElementById(id) { return elements.get(id) || null; },
    createElement(tag) {
      return {
        tag, innerHTML: '', id: '', className: '',
        querySelector(selector) { return selector === '#schoolHostedEndpoint490' ? { focus() {} } : null; },
        remove() { elements.delete(this.id); }
      };
    },
    addEventListener(kind, fn) { (handlers[kind] ||= []).push(fn); },
    querySelector() { return null; }
  };
  const db = { settings: known ? {
    schoolCode: code, workspaceOfficialAuthenticated: true,
    syncUrl: 'https://example.school.test/api/sync'
  } : {} };
  const window = {
    db, currentUser: null, __workspaceEpoch: 1, __schoolUiGeneration313: 1,
    __schoolNativeHost: native,
    SchoolSyncProfileCore: { schoolCode: x => String(x).trim().toUpperCase() },
    SchoolLogin: { isBusy: () => false },
    SchoolConnectionCore: {}
  };
  vm.runInNewContext(source, { window, document, console, URL, Error }, { filename: 'school-connection.js', timeout: 3500 });
  return { window, document, handlers, elements, code, db };
}

test('directory failure offers a visible explicit first-time hosted pairing action', () => {
  const { window, elements } = setup();
  assert.equal(window.SchoolConnection.firstLoginRequired523({
    code: 'SCHOOL_DIRECTORY_UNAVAILABLE', message: 'School directory unavailable'
  }), true);
  const help = elements.get('schoolConnectionHelp509');
  assert(help, 'first-link helper is visible on the login form');
  assert.match(help.innerHTML, /data-school-connection-setup509/);
  assert.match(help.innerHTML, /ربط استضافة المدرسة/);
  assert.equal(window.SchoolConnection.pairingPending(), false);
});

test('the explicit pairing action opens verified one-time URL setup without submitting credentials', () => {
  const { window, elements, handlers } = setup();
  window.SchoolConnection.showPairing();
  const target = { closest: selector => selector === '[data-school-connection-setup509]' ? {} : null };
  let prevented = 0;
  for (const fn of handlers.click || []) fn({ target, preventDefault() { prevented++; } });
  assert.equal(prevented, 1);
  const pane = elements.get('schoolFirstLink440');
  assert(pane && pane.open === true);
  assert.match(pane.innerHTML, /schoolHostedEndpoint490/);
  assert.match(pane.innerHTML, /data-school-hosted-link490/);
  assert.equal(window.SchoolConnection.pairingPending(), false);
  assert.equal(elements.get('spLoginSchoolCode').value, 'SCH-CRNUKFGMPKUUSWHS443YNU6X');
});

test('already paired schools do not get asked to change their verified route', () => {
  const { window, elements } = setup({ known: true });
  assert.equal(window.SchoolConnection.showPairing(), false);
  assert.equal(elements.has('schoolConnectionHelp509'), false);
});

test('browser without the trusted native host cannot open a route override', () => {
  const { window, elements } = setup({ native: false });
  assert.equal(window.SchoolConnection.showPairing(), false);
  assert.equal(window.SchoolConnection.openConnectionSetup509(), false);
  assert.equal(elements.has('schoolConnectionHelp509'), false);
});

test('the regular login still requires an attested matching school endpoint, not an arbitrary URL', () => {
  assert.match(source, /SchoolHosted489\.connectExisting490\(address,code\)/);
  assert.match(source, /verified\?\.schoolId!==code/);
  assert.match(source, /schoolConnectionHelp509/);
  assert.doesNotMatch(source, /schoolConnectionHelp509[^\n]*\.send\(/);
});
