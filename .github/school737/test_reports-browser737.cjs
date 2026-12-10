'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { adaptSource737, inspectConciseCatalog737, HELPER_INSERT, CHECK_INSERT } = require('./reports-browser737.cjs');
const root = path.resolve(__dirname, '../..');
const config = JSON.parse(fs.readFileSync(path.join(root, '.github/school725/inputs.json'), 'utf8'));
const source = fs.readFileSync(path.join(root, config.applicationPath, 'Tests/Update734/reports.browser.cjs'), 'utf8');

function pageFixture(options = {}) {
  let checked = false;
  const calls = [];
  const details = {
    count: async () => 1, isVisible: async () => true, isChecked: async () => checked,
    check: async () => { calls.push('check actual detailed checkbox'); if (!options.brokenSwitch) checked = true; }
  };
  const selector = { locator: query => ({ count: async () => query.includes('managerFinance737') ? (options.missingManager ? 0 : 1) : (checked ? 1 : 0) }) };
  return { calls, locator: query => {
    if (query === '[data-r292-field="category"]') return { selectOption: async value => calls.push('select ' + value) };
    if (query === '[data-r292-detailed736]') return details;
    if (query === '[data-r292-field="selectedReportId"],[data-r292-base-selector]') return selector;
    throw new Error('Unexpected selector: ' + query);
  } };
}

test('737 adds real catalog navigation and leaves every original assertion and operation byte-for-byte intact', () => {
  const adapted = adaptSource737(source);
  assert.equal(adapted.replace(HELPER_INSERT, '').replace(CHECK_INSERT, ''), source);
  assert.equal(adapted.split("await choose(page,'المالية','journalEntries');await run(page);").length, 2);
  assert.doesNotThrow(() => new vm.Script(adapted, { filename: 'reports.browser.cjs' }));
  assert.equal(source.includes('inspectConciseCatalog737'), false, 'the application test file is unchanged');
});

test('737 fails closed if the historical acceptance test changes or the adapter is applied twice', () => {
  assert.throws(() => adaptSource737(source.replace('async function choose(page,category,id){', 'async function chooseChanged(){')), /exactly one unchanged historical anchor/);
  assert.throws(() => adaptSource737(source + "\n    await choose(page,'المالية','journalEntries');await run(page);"), /exactly one unchanged historical anchor/);
  assert.throws(() => adaptSource737(adaptSource737(source)), /exactly one unchanged historical anchor/);
});

test('the interaction selects the financial category and clicks the actual detail checkbox', async () => {
  const page = pageFixture();
  assert.deepEqual(await inspectConciseCatalog737(page), { managerVisible: true, conciseDefault: true, detailedSwitchClicked: true, legacyJournalReachable: true });
  assert.deepEqual(page.calls, ['select المالية', 'check actual detailed checkbox']);
});

test('missing manager entry or a nonfunctional production switch fails acceptance', async () => {
  await assert.rejects(inspectConciseCatalog737(pageFixture({ missingManager: true })), /manager finance is available/);
  await assert.rejects(inspectConciseCatalog737(pageFixture({ brokenSwitch: true })), /production checkbox changes/);
});
