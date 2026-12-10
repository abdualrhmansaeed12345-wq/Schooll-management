'use strict';
// Actual ASP.NET/HTTPS/PostgreSQL import regression. This module owns synthetic
// schools only and runs before and after the runner's reviewed backend upgrade.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const F = require('../FinanceAdmin490/fixtures.cjs');
const M = require('../FinanceAdmin490/matrix.cjs');

async function makeDatabase() {
  const ctx = F.H.context448(), seed = M.base(ctx);
  seed.users[0].username = 'nativeimport490';
  seed.users[0].name = 'Synthetic import display name';
  const dates = Object.fromEntries(['term1Start', 'term1End', 'term2Start', 'term2End'].map(k => [k, seed.settings[k]]));
  const saved = await F.calendar(0, {database: seed, values: {...dates, lessonsPerDay: 5, weeklyPeriods: 25}});
  const database = F.copy(saved.after), audit = database.v6AuditLog[0];
  assert(audit && Object.hasOwn(audit, 'username') && Object.hasOwn(audit, 'userName'));
  assert.equal(audit.username, 'nativeimport490');
  assert.equal(audit.userName, 'Synthetic import display name');
  assert.notEqual(audit.username, audit.userName);
  return {database, audit: F.copy(audit), actualCalendarSaveCount: saved.saveCount};
}

module.exports = async function nativeImport490(h) {
  const phase = h.nativeImportPhase;
  assert(['before', 'after'].includes(phase));
  assert.equal(typeof h.rawInternal, 'function');
  const rows = [], family = 'native-import-contract';
  const reportPath = path.join(h.area, 'NATIVE_IMPORT_' + phase.toUpperCase() + '490.json');
  assert(!fs.existsSync(reportPath), 'Preserve earlier import evidence');
  const tableNames = h.sqlJson("SELECT COALESCE(json_agg(tablename ORDER BY tablename),'[]'::json) FROM pg_catalog.pg_tables WHERE schemaname='public'");
  assert(Array.isArray(tableNames) && tableNames.includes('schools') && tableNames.includes('native_migrations'));
  // Fingerprint all application table contents without exporting account data.
  // MD5 is only an equality checksum here; no authentication uses this value.
  function databaseState() {
    const selects = tableNames.map(name => {
      const table = '"' + name.replaceAll('"', '""') + '"';
      return 'SELECT ' + h.q(name) + " AS name, jsonb_build_object('count',COUNT(*),'checksum',md5(COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]'))) AS value FROM public." + table + ' t';
    });
    return h.sqlJson("SELECT COALESCE(jsonb_object_agg(name,value),'{}'::jsonb) FROM (" + selects.join(' UNION ALL ') + ') states');
  }
  function unchanged(before, row, label) {
    const after = databaseState();
    row.databaseBeforeSha256 = h.sha(JSON.stringify(before));
    row.databaseAfterSha256 = h.sha(JSON.stringify(after));
    row.tablesVerified = tableNames.length;
    h.check(JSON.stringify(before) === JSON.stringify(after), label + ' changes no application table contents');
  }
  async function scenario(name, fn) {
    const row = await h.scenario('native-import.' + phase + '.' + name, family, fn);
    rows.push(row);
    return row;
  }
  async function makeExport() {
    const fixture = await makeDatabase(), database = fixture.database, schoolId = h.school();
    const administrator = h.secure(database.users[0]), token = 'SYNTHETIC-IMPORT490-' + crypto.randomUUID();
    database.users = database.users.map(user => String(user.id) === String(administrator.id) ? h.copy(administrator) : user);
    database.settings = {...database.settings, schoolCode: schoolId, syncUrl: h.api, syncApiUrl: h.api};
    database.v12.tenant = {...database.v12.tenant, schoolId, endpoint: h.api, registered: true, revision: 1};
    const packet = {
      format: 'school-ack317-export337',
      meta: {schoolId, revision: 1, tokenHash: h.sha(token)},
      database, operations: [], transactions: [], parts: [], changes: [], devices: {}, deviceCommands: []
    };
    return {...fixture, packet, administrator, token, schoolId};
  }
  let accepted;
  await scenario('distinct-audit-keys', async row => {
    const fixture = await makeExport(), body = JSON.stringify(fixture.packet);
    row.inputSha256 = h.sha(body);
    row.auditGeneratedByActualSchoolSettings = true;
    row.actualCalendarSaveCount = fixture.actualCalendarSaveCount;
    row.auditKeys = ['username', 'userName'];
    row.expectedDistinctValues = [fixture.audit.username, fixture.audit.userName];
    if (phase === 'before') {
      const before = databaseState(), response = await h.rawInternal(body);
      row.http = response.http; row.code = response.code;
      row.expectedBaselineFailure = true;
      unchanged(before, row, 'Baseline import failure');
      h.check(response.http === 500 && response.code === 'SERVER_ERROR', 'Actual old HTTP binding rejects legitimate distinct audit fields with the recorded SERVER_ERROR');
      row.baselineBugReproduced = true;
      return;
    }
    const response = await h.rawInternal(body);
    row.http = response.http; row.code = response.code || null;
    h.check(response.http === 200 && response.ok === true && response.schoolId === fixture.schoolId &&
      response.roundtripVerified === true && response.revision === 1 &&
      /^[a-f0-9]{64}$/.test(response.sourceDigest || ''), 'Case-sensitive native import verifies the actual complete snapshot roundtrip');
    accepted = fixture;
    const installationId = 'SYNTHETIC-IMPORT490-READER-' + fixture.schoolId;
    const login = await h.post({
      action: 'account_login', schoolId: fixture.schoolId, username: fixture.administrator.username,
      password: h.password, installationId, deviceId: installationId,
      managerCredential375Version: 1, passwordOnlyLogin461Version: 1, pagedBootstrap373Version: 1
    });
    h.check(login.ok === true && !!login.managerCredential375, 'Imported audit fixture authenticates its own administrator');
    const download = await h.post({
      action: 'pull', schoolId: fixture.schoolId, token: fixture.token,
      username: fixture.administrator.username, password: h.password,
      installationId, deviceId: installationId, managerCredential375: login.managerCredential375
    });
    h.check(download.ok === true && download.schoolId === fixture.schoolId && download.database,
      'Imported audit fixture downloads through its authenticated school API');
    const audit = download.database.v6AuditLog.find(item => String(item.id) === String(fixture.audit.id));
    h.check(audit && Object.hasOwn(audit, 'username') && Object.hasOwn(audit, 'userName') &&
      audit.username === fixture.audit.username && audit.userName === fixture.audit.userName &&
      h.D.equal(audit, fixture.audit), 'Full server download preserves both distinct audit keys and the complete original audit record');
    const serialized = JSON.stringify(download.database), roundtrip = JSON.parse(serialized).v6AuditLog.find(item => String(item.id) === String(fixture.audit.id));
    h.check(h.D.equal(roundtrip, fixture.audit), 'Reserializing the downloaded snapshot preserves both audit values');
    row.downloadedAuditSha256 = h.sha(JSON.stringify(audit));
    row.sourceDigest = response.sourceDigest;
    row.fullServerDownloadVerified = true;
    row.nativeSqliteExportExercised = false;
    const beforeRepeat = databaseState(), repeated = await h.rawInternal(body);
    unchanged(beforeRepeat, row, 'Exact native import replay');
    h.check(repeated.http === 200 && repeated.ok === true && repeated.alreadyImported === true &&
      repeated.sourceDigest === response.sourceDigest && repeated.schoolId === fixture.schoolId,
      'Exact import replay retains its source digest and makes no duplicate effects');
    row.alreadyImported = repeated.alreadyImported;
    row.requestBodyUnchanged = h.sha(body) === row.inputSha256;
    h.check(row.requestBodyUnchanged, 'Import regression retains the original serialized source bytes');
  });
  if (phase === 'after') {
    await scenario('malformed-json', async row => {
      const before = databaseState();
      const response = await h.rawInternal('{"format":"school-ack317-export337","database":');
      row.http = response.http; row.code = response.code;
      unchanged(before, row, 'Malformed import JSON');
      h.check(response.http === 400 && response.code === 'IMPORT_FORMAT_INVALID', 'Malformed import JSON returns a controlled format error');
    });
    await scenario('non-object-root', async row => {
      const before = databaseState(), responses = [];
      for (const body of ['[]', 'null', '"synthetic snapshot"'])
        responses.push(await h.rawInternal(body));
      row.responses = responses.map(response => ({http: response.http, code: response.code}));
      unchanged(before, row, 'Non-object import roots');
      h.check(responses.every(response => response.http === 400 && response.code === 'IMPORT_FORMAT_INVALID'),
        'Array null and string import roots return controlled format errors');
    });
    await scenario('unauthorized-bootstrap', async row => {
      const fixture = await makeExport(), before = databaseState();
      const deniedNew = await h.rawInternal(JSON.stringify(fixture.packet), {authorized: false});
      const responses = [deniedNew];
      if (accepted) {
        const attemptedReplacement = h.copy(accepted.packet);
        attemptedReplacement.database.v6AuditLog[0].userName = 'Synthetic denied replacement';
        responses.push(await h.rawInternal(JSON.stringify(attemptedReplacement), {authorized: false}));
      }
      row.responses = responses.map(response => ({http: response.http, code: response.code}));
      unchanged(before, row, 'Unauthorized native imports');
      h.check(responses.length === 2 && responses.every(response => response.http === 403 && response.code === 'IMPORT_AUTH_REQUIRED'),
        'A wrong bootstrap key cannot create a school or replace an imported audit record');
      row.newAndExistingTargetsVerified = true;
    });
  }
  const result = {
    ok: rows.every(row => row.ok), phase, actualAspNetEndpoint: true, actualTls: true,
    actualPostgreSql: true, syntheticSchoolsOnly: true, productionTouched: false,
    beforeBackendSha256: h.report.baselineBackend?.sha256 || null,
    backendUnderTestSha256: phase === 'before' ? h.report.baselineBackend?.sha256 : h.report.backendSha256,
    testSourceSha256: h.sha(fs.readFileSync(__filename)),
    scenarios: rows,
    boundaries: ['The database and credentials are synthetic.', 'Full authenticated server download and JSON roundtrip are exercised; a native SQLite export tool is not executed.']
  };
  fs.writeFileSync(reportPath, JSON.stringify(result, null, 2) + '\n', {flag: 'wx'});
  return result;
};
module.exports.makeDatabase = makeDatabase;
