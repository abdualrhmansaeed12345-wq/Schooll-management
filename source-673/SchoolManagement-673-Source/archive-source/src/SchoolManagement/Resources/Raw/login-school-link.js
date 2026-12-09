/* Credential-only login support.  No server link, school code, or school
   security token is displayed to a student, parent, teacher, or class head. */
(function (w, d) {
'use strict';
function management(account) {
  const role = String(account?.role || '').replace(/[\s_-]/g, '').toLowerCase();
  return !!account && (account.isFullAdmin === true || String(account.username || '').toLowerCase() === 'admin' ||
    ['admin', 'manager', 'schoolmanager', 'مدير', 'مديرالنظام', 'مديرالمدرسة', 'مديرالمدرسه'].includes(role));
}
function validSchoolCode(value) {
  return /^SCH-[A-Z0-9-]{6,48}$/i.test(String(value || '').trim());
}
function validSecurityCode(value) {
  const code = String(value || '').trim();
  return code.length >= 16 && !/^CHANGE[-_ ]?ME/i.test(code);
}
function first(values, valid) {
  return values.map(value => String(value || '').trim()).find(valid) || '';
}
function identityFromResult(result) {
  const incoming = result?.database || result?.data || {}, incomingSettings = incoming.settings || {}, incomingSync = incomingSettings.syncV6 || {}, incomingTenant = incoming.v12?.tenant || {};
  return {
    schoolCode: first([incomingSettings.schoolCode, incomingSync.schoolId, incomingTenant.schoolId], validSchoolCode),
    securityCode: result?.managerConnection375 ? '' : first([incomingSettings.syncToken, incomingSync.token, incomingTenant.token, incomingSettings.fixedSecurityCode], validSecurityCode)
  };
}
function mirrorManagementIdentity(identity, connection, account) {
  if (!management(account)) return;
  const schoolCode = String(identity?.schoolCode || '').trim();
  const securityCode = String(identity?.securityCode || '').trim();
  if (!schoolCode && !securityCode) return;

  // applyBootstrapDatabase121 preserves the device connection after loading a
  // remote database.  For a manager that could put an old locally saved token
  // back over the newly synchronized school token.  Promote the authoritative
  // values from the management database after bootstrap instead.
  const data = w.db || {}, settings = data.settings || (data.settings = {}), sync = settings.syncV6 || (settings.syncV6 = {});
  data.v12 = data.v12 || {};
  const tenant = data.v12.tenant || (data.v12.tenant = {});
  if (schoolCode) {
    settings.schoolCode = schoolCode;
    settings.fixedSchoolCode = schoolCode;
    sync.schoolId = schoolCode;
    tenant.schoolId = schoolCode;
  }
  if (!securityCode && connection && Object.prototype.hasOwnProperty.call(connection,'token') && !connection.token) {
    settings.syncToken = ''; settings.fixedSecurityCode = ''; sync.token = ''; tenant.token = '';
    try { const id = JSON.parse(w.localStorage.getItem('school.v1393.fixed-identity') || '{}'); delete id.securityCode; w.localStorage.setItem('school.v1393.fixed-identity',JSON.stringify(id)); const c = JSON.parse(w.localStorage.getItem('school.v8.connection') || '{}'); c.token=''; w.localStorage.setItem('school.v8.connection',JSON.stringify(c)); } catch (_) {}
  }
  if (securityCode) {
    settings.syncToken = securityCode;
    settings.fixedSecurityCode = securityCode;
    sync.token = securityCode;
    tenant.token = securityCode;
  }
  try {
    const saved = JSON.parse(w.localStorage.getItem('school.v8.connection') || '{}') || {};
    const next = { ...saved, ...(connection || {}), schoolId: schoolCode || saved.schoolId || '', token: securityCode || saved.token || '' };
    w.localStorage.setItem('school.v8.connection', JSON.stringify(next));
    const identity = JSON.parse(w.localStorage.getItem('school.v1393.fixed-identity') || '{}') || {};
    if (schoolCode) identity.schoolCode = schoolCode;
    if (securityCode) identity.securityCode = securityCode;
    w.localStorage.setItem('school.v1393.fixed-identity', JSON.stringify(identity));
  } catch (_) {}
}
function removeSecurityToken(account, connection) {
  // A scoped account never needs the school-wide token after the server has
  // authenticated its own username and password.
  if (management(account)) return;
  const data = w.db || {}, settings = data.settings || (data.settings = {}), tenant = data.v12?.tenant;
  delete settings.syncToken;
  delete settings.fixedSecurityCode;
  delete settings.managerCredential375;
  if (settings.syncV6) delete settings.syncV6.token;
  if (tenant) delete tenant.token;
  try {
    w.localStorage.setItem('school.v8.connection', JSON.stringify({
      endpoint: connection?.endpoint || settings.syncUrl || '',
      schoolId: connection?.schoolId || settings.schoolCode || '', token: ''
    }));
    const identity = JSON.parse(w.localStorage.getItem('school.v1393.fixed-identity') || '{}') || {};
    identity.schoolCode = connection?.schoolId || settings.schoolCode || identity.schoolCode || '';
    delete identity.securityCode;
    w.localStorage.setItem('school.v1393.fixed-identity', JSON.stringify(identity));
  } catch (_) {}
}
function adoptAuthenticated449(input) {
  const { result, connection, account, database: target, previousDatabase: previous, serverDatabase, administrative } = input || {};
  const core = w.SchoolSyncProfileCore, schoolId = String(connection?.schoolId || '').trim().toUpperCase();
  const username = String(account?.username || '').trim().toLowerCase();
  const verifiedAccount = serverDatabase?.users?.find(row => String(row?.id) === String(account?.id) && String(row?.username || '').trim().toLowerCase() === username);
  const allowed = row => !!row && row.active !== false && !row.deletedAt && !['disabled', 'deleted'].includes(String(row.accountStatus || '').toLowerCase());
  if (!core || result?.ok !== true || result.authorizationOnly === true || result.accountAuthenticated === false || !target || !serverDatabase || !allowed(verifiedAccount) || !allowed(account) || !username || !core.schoolValid(schoolId) || !/^https:\/\//i.test(String(connection?.endpoint || '')))
    throw Error('لم يكتمل تأكيد هوية المدرسة والحساب من الخادم؛ لم يتغير ربط الجهاز.');
  core.assertResponse({ schoolId: result.schoolId, database: serverDatabase }, { ...connection, schoolId });
  core.assertResponse({ database: target }, { ...connection, schoolId });
  if (String(result.schoolId || '').trim().toUpperCase() !== schoolId || result.user && (String(result.user.id) !== String(account.id) || String(result.user.username || '').trim().toLowerCase() !== username))
    throw Error('حساب الدخول أو هوية المدرسة لا يطابقان رد الخادم.');
  const previousSchool = String(core.config(previous).schoolId || '').trim().toUpperCase();
  const journal = previous?._localSyncAck317;
  const scoped = administrative !== true || target.v12?.scopedBootstrap === true || target.settings?.isScopedDevice === true || target.settings?.portalScoped === true;
  const unresolved = journal?.operations?.some(row => !['Acknowledged', 'Skipped'].includes(row?.status)) || journal?.groups?.some(group => !group?.completed);
  if (previousSchool === schoolId && scoped && unresolved)
    throw Error('توجد عمليات إدارية غير محسومة على هذا الجهاز. ادخل بحساب الإدارة صاحب العمليات لإكمال تصحيحها أو مزامنتها قبل فتح حساب محدود الصلاحيات. احتُفظ بالبيانات.');
  if (previous && previousSchool && previousSchool !== schoolId) {
    if (journal?.operations?.some(row => !['Acknowledged', 'Skipped'].includes(row?.status)) || journal?.groups?.some(group => !group?.completed) || previous.v12?.portalQueue?.length || previous._localSync302?.changes?.length)
      throw Error('توجد عمليات غير محسومة للمدرسة الحالية؛ أكمل تصحيحها واعتمادها قبل ربط مدرسة مختلفة.');
    const tables = ['students', 'staff', 'grades', 'attendance', 'invoices', 'bookPurchases', 'financialVouchers', 'payments', 'expenses', 'schoolBooks', 'bookDistributions'];
    const hasData = tables.some(key => (Array.isArray(previous[key]) ? previous[key] : []).some(row => row && row.demo !== true && row.demoSource !== true && row.sample !== true && row.seed !== true));
    if (core.linked(previous) || hasData)
      throw Error('هذا الجهاز يحتوي بيانات مدرسة أخرى؛ لم تُستبدل بياناتها أو عملياتها.');
  }
  const token = management(account) ? String(connection.token || '').trim() : '';
  const keys = ['school.v1393.fixed-identity', 'school.v8.connection'], saved = keys.map(key => w.localStorage.getItem(key));
  const object = value => { try { const parsed = JSON.parse(value || '{}'); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}; } catch (_) { return {}; } };
  const fixed = { ...object(saved[0]), version: 2, schoolCode: schoolId, updatedAt: new Date().toISOString() };
  if (token) fixed.securityCode = token; else delete fixed.securityCode;
  const next = [JSON.stringify(fixed), JSON.stringify({ ...object(saved[1]), ...connection, schoolId, token })];
  const restore = () => keys.forEach((key, index) => {
    try { if (w.localStorage.getItem(key) === next[index]) { if (saved[index] === null) w.localStorage.removeItem(key); else w.localStorage.setItem(key, saved[index]); } } catch (_) {}
  });
  try {
    keys.forEach((key, index) => { w.localStorage.setItem(key, next[index]); if (w.localStorage.getItem(key) !== next[index]) throw Error('لم يؤكد الجهاز حفظ هوية المدرسة.'); });
  } catch (error) { restore(); throw error; }
  // The caller has authenticated this exact response and accepted its data.
  // Promote the fixed cache before any legacy normalizer can select an old school.
  const settings = target.settings || (target.settings = {}), sync = settings.syncV6 || (settings.syncV6 = {});
  target.v12 = target.v12 || {}; const tenant = target.v12.tenant || (target.v12.tenant = {});
  Object.assign(settings, { schoolCode: schoolId, fixedSchoolCode: schoolId, syncUrl: connection.endpoint, syncApiUrl: connection.endpoint });
  Object.assign(sync, { schoolId, endpoint: connection.endpoint }); Object.assign(tenant, { schoolId, endpoint: connection.endpoint });
  if (token) { settings.syncToken = settings.fixedSecurityCode = sync.token = tenant.token = token; }
  else { delete settings.syncToken; delete settings.fixedSecurityCode; delete sync.token; delete tenant.token; }
  // A reauthentication refresh must retain this device's exact unresolved operations.
  // The identity guard above prevents this journal from crossing school boundaries.
  if (previousSchool === schoolId && previous !== target && journal && !scoped)
    target._localSyncAck317 = journal;
  // Completed management history also stays out of a restricted projection.
  // Its original journal was not edited; unresolved originals were guarded above.
  else if (scoped) delete target._localSyncAck317;
  return { schoolId, restore };
}
function wrapBootstrap() {
  const base = w.applyBootstrapDatabase121;
  if (typeof base !== 'function' || base.schoolCredentialOnlyWrapped) return;
  const wrapped = function (result, connection) {
    // The legacy bootstrap mutates result.database while applying the local
    // connection.  Capture the server identity first, before that mutation.
    const identity = identityFromResult(result);
    const account = base.apply(this, arguments);
    mirrorManagementIdentity(identity, connection || {}, account);
    w.SchoolReliableSync?.rememberManager375?.(result,connection,account);
    removeSecurityToken(account, connection || {});
    return account;
  };
  wrapped.schoolCredentialOnlyWrapped = true;
  w.applyBootstrapDatabase121 = wrapped;
}
function install() {
  // The main revision is installed late in the legacy bundle, so retry only to
  // attach the token cleanup hook.  This creates no controls or second screen.
  [0, 500, 4500].forEach(delay => w.setTimeout(wrapBootstrap, delay));
}
w.SchoolLoginLink = {
  install,
  fill: function () {},
  toggleManager: function () { return false; },
  toggleAccess: function () { return false; },
  removeSecurityToken,
  adoptAuthenticated449
};
if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', install, { once: true }); else install();
})(window, document);
