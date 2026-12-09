'use strict';
// Actual production page, synthetic fixture, ordinary UI navigation and input.
// Geometry is observed with the DOM; scrolling and submissions use mouse input.
// This browser diagnostic neither supplies nor relaxes Android native ACKs.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.SCHOOL_PLAYWRIGHT_PATH || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = process.env.GITHUB_WORKSPACE || '/workspace/scratch/bde607f2d735/work/newrepo734-source';
const app = path.resolve(root, 'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement');
const S = require(path.join(app, 'Tests/Stability730/support.cjs'));
const out = path.resolve(process.env.SCHOOL_GEOMETRY_OUTPUT || '/workspace/scratch/bde607f2d735/work/school-save734-fix/browser-proof');
fs.mkdirSync(out, {recursive: true});
const NAME = 'SyntheticSchool734Edited';
const result = {
  format: 1, applicationTree: 'af68de8f09b35a529acba385245cbac2ebddc7b2',
  syntheticBrowserOnly: true, viewport: {width: 720, height: 1224}, deviceScaleFactor: 1.5,
  nativeAndroidAcceptance: false, nativeDurableAckClaimed: false,
  applicationSourceChanged: false, cases: [],
};

async function openProfile(browser, label) {
  const context = await browser.newContext({
    viewport: result.viewport, deviceScaleFactor: 1.5, locale: 'ar',
    timezoneId: 'Asia/Aden', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const report = {label, steps: [], pageErrors: [], coordinateTapCount: 0};
  result.cases.push(report);
  page.on('pageerror', error => report.pageErrors.push(String(error.message)));
  await context.route('**/*', async route => {
    const asset = S.resolveAsset(route.request().url());
    if (asset) return route.fulfill({path: asset});
    return route.fulfill({status: 400, contentType: 'application/json',
      body: JSON.stringify({ok: false, code: 'SYNTHETIC_OFFLINE_NO_ACK'})});
  });
  const fixture = S.school();
  await page.addInitScript(data => {
    localStorage.setItem('school.workspace.official-locked.v1', '1');
    localStorage.setItem('school.official234.school.management.full.v1', JSON.stringify(data.db));
    localStorage.setItem('school.official234.school.v1393.installation.id', data.installationId);
  }, {db: fixture.db, installationId: fixture.installationId});
  await page.goto(S.origin + '/', {waitUntil: 'load', timeout: 90000});
  await page.locator('#spLoginSubmit').waitFor({state: 'visible'});
  await page.evaluate(S.establishApprovedBaseline);
  await page.locator('#spLoginUsername').fill(fixture.credentials.username);
  await page.locator('#spLoginSchoolCode').fill(fixture.credentials.schoolId);
  await page.locator('#spLoginPassword').fill(fixture.credentials.password);
  await page.locator('#spLoginSubmit').click();
  await page.waitForFunction(() => window.currentUser?.id === 'ADM' &&
    !document.getElementById('shellView').classList.contains('hidden') && !SchoolLogin.isBusy(),
    null, {timeout: 60000});
  await page.waitForTimeout(1300);
  await page.getByRole('button', {name: 'فتح القائمة', exact: true}).click();
  const route = page.locator('#drawer [data-sn-route="settingsHub293"]');
  const group = route.locator('xpath=ancestor::details[1]');
  if (await group.count() && !await group.evaluate(element => element.open))
    await group.locator(':scope > summary').click();
  await route.click();
  await page.waitForFunction(() => !document.getElementById('drawer').classList.contains('open'));
  await page.locator('[data-sh-department="school"] > summary').click();
  const profile = page.locator('[data-sh-card="profile"]');
  if (!await profile.evaluate(element => element.open)) await profile.locator(':scope > summary').click();
  await profile.locator('button[data-sh-action="profile"][data-sh-action-index="0"]').click();
  report.beforeName = await page.evaluate(() => db.settings.schoolName);
  await page.locator('#cfg_name').fill(NAME);
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#cfg_name').inputValue(), NAME);
  return {context, page, report};
}

async function geometry(page) {
  return page.evaluate(() => {
    const save = [...document.querySelectorAll('#cfgForm-profile button[type="submit"]')];
    const students = [...document.querySelectorAll('#v12TopTabs button[aria-label="الطلاب"]')];
    if (save.length !== 1 || students.length !== 1) throw Error('Ambiguous observed controls');
    const rect = element => {const r = element.getBoundingClientRect();
      return {left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height};};
    const button = save[0], b = rect(button), bar = document.getElementById('v12TopTabs');
    const f = rect(bar), s = rect(students[0]);
    const clipped = {left: Math.max(0, b.left), top: Math.max(0, b.top),
      right: Math.min(innerWidth, b.right), bottom: Math.min(innerHeight, b.bottom)};
    const nonempty = clipped.right > clipped.left && clipped.bottom > clipped.top && !button.disabled;
    const center = {x: (clipped.left + clipped.right) / 2, y: (clipped.top + clipped.bottom) / 2};
    const top = nonempty ? document.elementFromPoint(center.x, center.y) : null;
    const topButton = top?.closest('button');
    return {save: b, footer: f, students: s, clipped, center,
      legacyNonemptyBoundsEligible: nonempty, buttonEnabled: !button.disabled,
      footerVisible: f.width > 0 && f.height > 0 && getComputedStyle(bar).display !== 'none',
      topIsSave: top === button || button.contains(top), topIsStudents: topButton === students[0],
      hit: topButton ? {tag: topButton.tagName, ariaLabel: topButton.getAttribute('aria-label'),
        route: topButton.dataset.srRoute || null, text: topButton.textContent.trim().slice(0, 120)} : null};
  });
}

async function positionByWheel(page, report, unsafe) {
  const deadline = Date.now() + 150000;
  for (let scrolls = 0; scrolls <= 30; scrolls++) {
    if (Date.now() >= deadline) throw Error('Original 150 second positioning budget exhausted');
    const g = await geometry(page);
    report.steps.push({scrolls, geometry: g});
    assert(g.footerVisible && g.students.width > 0, 'Observed bottom navigation is required');
    const accepted = unsafe ? g.legacyNonemptyBoundsEligible && g.topIsStudents :
      g.legacyNonemptyBoundsEligible && g.topIsSave && g.save.top >= 0 &&
      g.save.bottom < g.footer.top;
    if (accepted) return g;
    if (scrolls === 30) break;
    const targetY = unsafe ? (g.students.top + g.students.bottom) / 2 :
      Math.min(g.footer.top - g.save.height / 2 - 12, 1224 * .6);
    const delta = (g.save.top + g.save.bottom) / 2 - targetY;
    if (Math.abs(delta) < 1) throw Error('Desired geometry reached without expected hit target');
    await page.mouse.move(360, Math.min(900, g.footer.top - 40));
    await page.mouse.wheel(0, Math.max(-760, Math.min(760, delta)));
    await page.waitForTimeout(350);
  }
  throw Error('Expected observed save geometry was not reached within 30 scrolls');
}

async function runCase(browser, label, unsafe) {
  let state;
  try {
    state = await openProfile(browser, label);
    const {page, report} = state;
    const g = await positionByWheel(page, report, unsafe);
    // A fresh hit observation immediately precedes the only coordinate tap.
    const fresh = await geometry(page);
    assert(unsafe ? fresh.topIsStudents : fresh.topIsSave, 'Hit target changed before tap');
    assert.deepEqual(fresh.center, g.center, 'Geometry moved between observation and tap');
    report.beforeTap = fresh;
    await page.screenshot({path: path.join(out, label + '-before.png')});
    report.coordinateTapCount++;
    await page.mouse.click(fresh.center.x, fresh.center.y);
    if (unsafe) await page.waitForTimeout(1600);
    else await page.waitForFunction(name => db.settings.schoolName === name &&
      document.querySelector('[data-cfg-section="profile"]')?.open === false,
      NAME, {timeout: 30000});
    report.after = {title: await page.locator('#headerTitle').innerText(),
      name: await page.evaluate(() => db.settings.schoolName),
      saveButtonCount: await page.locator('#cfgForm-profile button[type="submit"]').count(),
      profileOpen: await page.locator('[data-cfg-section="profile"]').evaluate(el => el.open).catch(() => null),
      error: await page.locator('#cfgError-profile').textContent().catch(() => null)};
    await page.screenshot({path: path.join(out, label + '-after.png')});
    if (unsafe) {
      assert.equal(report.after.name, report.beforeName, 'Unsafe tap unexpectedly saved school name');
      assert.match(report.after.title, /طلاب/, 'Unsafe tap did not open the observed Students shortcut');
      report.occludedNonemptyBoundsTapMisrouted = true;
    } else {
      assert.equal(report.after.name, NAME);
      assert.equal(report.after.profileOpen, false);
      assert.equal(report.after.error, '');
      report.ordinarySafeSubmitSavedName = true;
    }
    assert.equal(report.coordinateTapCount, 1);
  } catch (error) {
    if (state) {
      state.report.failure = String(error.message);
      await state.page.screenshot({path: path.join(out, label + '-failure.png')}).catch(() => {});
    }
    throw error;
  } finally {if (state) await state.context.close();}
}

(async () => {
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  try {
    await runCase(browser, 'unsafe-under-footer', true);
    await runCase(browser, 'safe-above-footer', false);
    result.occlusionMechanismReproduced = true;
  } catch (error) {result.failure = String(error.message); process.exitCode = 1;}
  finally {
    fs.writeFileSync(path.join(out, 'SAVE_OCCLUSION734.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
    await browser.close();
  }
})().catch(error => {console.error(error.message); process.exitCode = 1;});
