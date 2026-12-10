'use strict';
// The complete authorized responses in this fixture came from the unchanged
// previous Office projection. SQL/HTTP tests separately verify the bounded
// database reader; these local tests do not claim database or network coverage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = process.env.SCHOOL_SYNC_MEDIA_SOURCE_ROOT || path.resolve(__dirname, '../..');
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'office-native-fixtures454.json'), 'utf8'));
assert.equal(fixture.syntheticOnly, true);
assert.equal(fixture.productionTouched, false);
assert.equal(fixture.cases.length, 20);

function environment() {
  const context = vm.createContext({
    console,
    queueMicrotask() {},
    structuredClone: value => JSON.parse(JSON.stringify(value)),
    setTimeout: () => 1,
    clearTimeout() {}
  });
  context.window = context;
  context.SchoolNativeApi337 = {};
  for (const name of [
    'financial-year326-core', 'erp-core', 'finance-core', 'accounting-v56-core',
    'operation-delta250', 'role-permissions292-core', 'financial-management292-core', 'student-attachments292-core'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(root, 'Resources/Raw', name + '.js'), 'utf8'), context, { filename: name + '.js' });
  }
  const office = 'ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-office.js';
  vm.runInContext(fs.readFileSync(path.join(root, office), 'utf8'), context, { filename: office });
  return context;
}

function pointer(value, location) {
  assert(location === '' || location.startsWith('/'));
  if (location === '') return value;
  for (const token of location.slice(1).split('/')) {
    const key = token.replaceAll('~1', '/').replaceAll('~0', '~');
    assert(value !== null && value !== undefined && Object.hasOwn(value, key), 'Missing response field: ' + location);
    value = value[key];
  }
  return value;
}

for (const entry of fixture.cases) {
  test(entry.name, () => {
    const context = environment();
    const input = JSON.parse(JSON.stringify(entry.input));
    const original = JSON.stringify(input);
    assert(['officePlan403', 'officeProject403'].includes(entry.method));
    const method = entry.method === 'officePlan403' ? 'plan' : 'project';
    const output = JSON.parse(JSON.stringify(context.SchoolNativeOffice403[method](input)));
    for (const expected of entry.assertions) {
      assert(Object.hasOwn(expected, 'equals'));
      assert.deepEqual(pointer(output, expected.path), expected.equals, entry.name + ': ' + expected.path);
    }
    assert.equal(JSON.stringify(input), original, 'Read planning and projection must preserve their input');
  });
}
