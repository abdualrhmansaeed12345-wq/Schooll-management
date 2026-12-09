'use strict';
// Called by the owned Windows HTTP/PostgreSQL fixture with two normally
// registered synthetic schools. This module creates no server or stored data.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

module.exports = async function managerFirstLogin452({ post, note, schoolA, schoolB }) {
  const a = schoolA.first.auth, b = schoolB.first.auth;
  assert.notEqual(a.schoolId, b.schoolId);
  assert.equal(a.username, b.username, 'Cross-school rejection must exercise a real matching username');
  assert.notEqual(a.password, b.password, 'Independent school credentials are required');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let unknown;
  do { unknown = 'SCH-' + Array.from({ length: 12 }, () => alphabet[crypto.randomInt(alphabet.length)]).join(''); }
  while ([a.schoolId, b.schoolId].includes(unknown));
  function packet(auth, changes = {}) {
    const installationId = 'SYNTHETIC452-FIRSTLOGIN-' + crypto.randomBytes(10).toString('hex');
    return { action: 'account_login', schoolId: auth.schoolId, username: auth.username, password: auth.password,
      installationId, deviceId: installationId, managerCredential375Version: 1, passwordOnlyLogin461Version: 1, ...changes };
  }
  function refused(body) {
    assert.equal(body.ok, false); assert.equal(body.code, 'LOGIN_FAILED');
    for (const key of ['database', 'data', 'user', 'managerCredential375', 'transfer']) assert.equal(body[key], undefined, 'No school/account/grant on refused login');
  }
  async function rejected(label, auth, changes) {
    const request = packet(auth, changes);
    assert(!Object.hasOwn(request, 'token') && !Object.hasOwn(request, 'managerCredential375'));
    refused((await post(request, 'auth452 ' + label)).body); note('auth452 ' + label);
  }
  await rejected('first manager login rejects an incorrect password', a, { password: a.password + '-wrong' });
  await rejected('valid manager password cannot enter another school with the same username', a, { schoolId: b.schoolId });
  await rejected('valid manager password cannot enter an unknown school', a, { schoolId: unknown });
  const grants = [];
  for (const [label, fixture] of [['A', schoolA], ['B', schoolB]]) {
    const auth = fixture.first.auth, request = packet(auth);
    assert(!Object.hasOwn(request, 'token') && !Object.hasOwn(request, 'managerCredential375'));
    const body = (await post(request, 'auth452 correct first manager login ' + label)).body;
    assert.equal(body.ok, true, body.code || body.message); assert.equal(body.accountAuthenticated, true);
    assert.equal(body.schoolId, auth.schoolId); assert.equal(body.passwordOnlyLogin461Version, 1);
    assert.equal(body.adminKeyVerified, true); assert.equal(body.syncAuthorized, true); assert.equal(body.scoped, false);
    assert.equal(body.database.settings.schoolCode, auth.schoolId);
    const owner = fixture.database.users.find(user => user.username === auth.username);
    assert(owner); assert.equal(String(body.user.id), String(owner.id)); assert.equal(body.user.username, auth.username);
    assert(body.database.users.some(user => String(user.id) === String(owner.id) && user.username === auth.username));
    assert.match(body.managerCredential375, /^MG375-[a-f0-9]{64}$/);
    assert.notEqual(body.managerCredential375, auth.managerCredential375, 'The new phone receives its own installation-bound grant');
    grants.push(body.managerCredential375);
    note('auth452 school ' + label + ' first manager login verifies school/account/password without an extra approval');
  }
  assert.notEqual(grants[0], grants[1]);
  return { checks: 5, realHttpRequired: true, credentialsPersisted: false, productAuthChanged: false };
};
