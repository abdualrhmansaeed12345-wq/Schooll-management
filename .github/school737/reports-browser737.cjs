'use strict';
// Exercise the actual 736/737 concise-catalog switch before the unchanged
// historical journal/CSV/driver/permission checks. No production source edits.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const Module = require('node:module');

const CHOOSE_ANCHOR = 'async function choose(page,category,id){';
const JOURNAL_ANCHOR = "    await choose(page,'المالية','journalEntries');await run(page);";

async function inspectConciseCatalog737(page) {
  const category = page.locator('[data-r292-field="category"]');
  await category.selectOption('المالية');
  const selector = page.locator('[data-r292-field="selectedReportId"],[data-r292-base-selector]');
  const details = page.locator('[data-r292-detailed736]');
  assert.equal(await details.count(), 1, 'one real detailed-report switch');
  assert.equal(await details.isVisible(), true, 'detailed-report switch is visible');
  assert.equal(await details.isChecked(), false, 'concise catalog is the default');
  assert.equal(await selector.locator('option[value="managerFinance737"]').count(), 1, 'manager finance is available in the default financial catalog');
  assert.equal(await selector.locator('option[value="journalEntries"]').count(), 0, 'legacy journal detail is not duplicated in the concise catalog');
  await details.check();
  assert.equal(await details.isChecked(), true, 'the production checkbox changes the catalog');
  assert.equal(await selector.locator('option[value="managerFinance737"]').count(), 1, 'manager finance remains available');
  assert.equal(await selector.locator('option[value="journalEntries"]').count(), 1, 'the real detailed catalog exposes the original journal report');
  return { managerVisible: true, conciseDefault: true, detailedSwitchClicked: true, legacyJournalReachable: true };
}

const HELPER_INSERT = inspectConciseCatalog737.toString() + '\n';
const CHECK_INSERT = '    report.catalog737 = report.catalog737 || [];\n' +
  '    report.catalog737.push({width, ...await inspectConciseCatalog737(page)});\n';

function replaceExactlyOnce(source, anchor, replacement) {
  if (source.split(anchor).length !== 2) throw new Error('737 report adapter requires exactly one unchanged historical anchor: ' + anchor);
  return source.replace(anchor, replacement);
}

function adaptSource737(source) {
  if (source.includes('async function inspectConciseCatalog737(page)')) throw new Error('737 report adapter requires exactly one unchanged historical anchor: source is already adapted');
  source = replaceExactlyOnce(source, CHOOSE_ANCHOR, HELPER_INSERT + CHOOSE_ANCHOR);
  return replaceExactlyOnce(source, JOURNAL_ANCHOR, CHECK_INSERT + JOURNAL_ANCHOR);
}

function main() {
  const root = path.resolve(__dirname, '../..');
  const config = JSON.parse(fs.readFileSync(path.join(root, '.github/school725/inputs.json'), 'utf8'));
  assert.ok([737, 739].includes(config.versionCode), 'unsupported release for report interaction checks');
  const target = path.join(root, config.applicationPath, 'Tests/Update734/reports.browser.cjs');
  const compiled = new Module(target, module);
  compiled.filename = target;
  compiled.paths = Module._nodeModulePaths(path.dirname(target));
  compiled._compile(adaptSource737(fs.readFileSync(target, 'utf8')), target);
}

module.exports = { adaptSource737, inspectConciseCatalog737, HELPER_INSERT, CHECK_INSERT };
if (require.main === module) main();
