(function (w, d) {
'use strict';

const VERSION = 2;
const STORAGE_KEY = 'school.v1393.fixed-identity';
const now = () => new Date().toISOString();
const database = () => w.db || null;
const currentUser = () => w.currentUser || null;
const norm = value => String(value || '').trim();
function generatedKeyPresentation509(value) {
  const candidate = norm(value).normalize('NFKC').replace(/[\u2010-\u2015\u2212\ufe63\uff0d]/g, '-').toUpperCase();
  return /^SK-(?:[A-HJ-NP-Z2-9]{24}|[A-HJ-NP-Z2-9]{12}-[A-HJ-NP-Z2-9]{12})$/.test(candidate) ? candidate : '';
}
function cacheWarning509(failed) {
  const message = failed ? 'تعذر تأكيد حفظ نسخة رمز الأمان على هذا الجهاز. احتفظ بالرمز وراجع مساحة التخزين قبل إغلاق إعداد المدرسة.' : '';
  const changed = w.__schoolIdentityCacheWarning509 !== message;
  w.__schoolIdentityCacheWarning509 = message;
  if (changed && failed) {
    if (typeof w.CustomEvent === 'function') d.dispatchEvent?.(new w.CustomEvent('school-identity-cache509', { detail: { message } }));
    w.toast?.(message);
  }
  return message;
}
const schoolCodeValid = value => /^SCH-[A-Z0-9-]{6,48}$/i.test(norm(value));
const securityCodeValid = value => norm(value).length >= 10 && !/^CHANGE[-_ ]?ME/i.test(norm(value));
const placeholderSchoolCode = value => !norm(value) || /^SCHOOL(?:0*1)?$/i.test(norm(value));
const placeholderSecurityCode = value => !norm(value) || /^CHANGE[-_ ]?ME/i.test(norm(value));
const connected = settings => /^https?:\/\//i.test(norm(settings?.syncUrl || settings?.syncApiUrl || settings?.syncV6?.endpoint || settings?.syncEndpoint));

function readStored() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch (_) {
    return {};
  }
}

function readConnection() {
  try {
    const value = JSON.parse(localStorage.getItem('school.v8.connection') || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch (_) {
    return {};
  }
}

function writeStored(identity) {
  try {
    const text = JSON.stringify({
      version: VERSION,
      schoolCode: identity.schoolCode,
      securityCode: identity.securityCode,
      nativeDeviceCode: identity.nativeDeviceCode || '',
      updatedAt: now()
    });
    localStorage.setItem(STORAGE_KEY, text);
    if (localStorage.getItem(STORAGE_KEY) !== text) throw Error('IDENTITY_CACHE_NOT_CONFIRMED');
    cacheWarning509(false); return true;
  } catch (_) { cacheWarning509(true); return false; }
}

function randomCode(prefix, length) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(length);
  if (!w.crypto?.getRandomValues) throw new Error('مولّد الرموز العشوائي الآمن غير متاح؛ لم تُنشأ هوية بديلة. حدّث WebView ثم أعد المحاولة.');
  w.crypto.getRandomValues(bytes);
  let value = prefix;
  for (let index = 0; index < bytes.length; index++) value += chars[bytes[index] % chars.length];
  return value;
}

function generatedSchoolCode() {
  return 'SCH-' + randomCode('', 24);
}

function generatedSecurityCode() {
  return 'SK-' + randomCode('', 12) + '-' + randomCode('', 12);
}

function first(values, predicate) {
  return values.map(norm).find(value => predicate(value)) || '';
}

function ensure(db = database()) {
  if (!db || typeof db !== 'object') return { changed: false, schoolCode: '', securityCode: '' };
  // Scoped parent/teacher/driver snapshots never borrow a manager's cache.
  if(db.settings?.portalScoped||db.settings?.isScopedDevice||db.v12?.scopedBootstrap)
    return {changed:false,schoolCode:norm(db.settings?.schoolCode||db.v12?.tenant?.schoolId),securityCode:'',cacheSaved:true};
  const settings = db.settings || (db.settings = {}), sync = settings.syncV6 || {}, tenant = db.v12?.tenant || {}, stored = readStored(), connection = readConnection();
  const nativeDeviceCode = norm(w.__schoolNativeDeviceCode);
  const onlineConnection = connected(settings)||tenant.registered===true||settings.workspaceOfficialAuthenticated===true;
  // The database is authoritative both online and after an offline restore.
  // Device cache is only a fallback for a pristine workspace; it may belong to another school.
  // A native activation/device code is not a newly generated school identity.
  const savedSchoolCode = first(onlineConnection ? [
    settings.schoolCode, sync.schoolId, tenant.schoolId, connection.schoolId,
    settings.fixedSchoolCode, stored.schoolCode
  ] : [
    settings.schoolCode, sync.schoolId, tenant.schoolId, settings.fixedSchoolCode,
    stored.schoolCode, connection.schoolId
  ], schoolCodeValid);
  const schoolCode = savedSchoolCode || generatedSchoolCode();
  const savedSecurityCode = first(onlineConnection ? [
    settings.syncToken, sync.token, tenant.token,
    connection.schoolId===schoolCode&&connection.endpoint===(settings.syncUrl||settings.syncApiUrl||sync.endpoint||settings.syncEndpoint)?connection.token:''
  ] : [
    settings.syncToken, sync.token, tenant.token, settings.fixedSecurityCode,
    stored.schoolCode===schoolCode?stored.securityCode:'',
    connection.schoolId===schoolCode?connection.token:''
  ], securityCodeValid);
  const securityCode = savedSecurityCode || (onlineConnection ? '' : generatedSecurityCode());
  let changed = false;
  const put = (key, value) => { if (settings[key] !== value) { settings[key] = value; changed = true; } };
  if (placeholderSchoolCode(settings.schoolCode) || !schoolCodeValid(settings.schoolCode)) put('schoolCode', schoolCode);
  // Do not turn a locally generated display code into a server credential when an
  // administrator has already entered a server URL but has not supplied its token yet.
  if (!onlineConnection && (placeholderSecurityCode(settings.syncToken) || !securityCodeValid(settings.syncToken))) put('syncToken', securityCode);
  put('fixedSchoolCode', schoolCode);
  if(securityCode)put('fixedSecurityCode', securityCode);
  put('schoolIdentityVersion', VERSION);
  if (settings.syncV6 && typeof settings.syncV6 === 'object') {
    if (!schoolCodeValid(settings.syncV6.schoolId)) { settings.syncV6.schoolId = schoolCode; changed = true; }
    if (!onlineConnection && !securityCodeValid(settings.syncV6.token)) { settings.syncV6.token = securityCode; changed = true; }
  }
  if (db.v12?.tenant && typeof db.v12.tenant === 'object') {
    if (!schoolCodeValid(db.v12.tenant.schoolId)) { db.v12.tenant.schoolId = schoolCode; changed = true; }
    if (!onlineConnection && !securityCodeValid(db.v12.tenant.token)) { db.v12.tenant.token = securityCode; changed = true; }
  }
  const cacheSaved = securityCode || !onlineConnection ? writeStored({ schoolCode, securityCode, nativeDeviceCode }) : true;
  return { changed, schoolCode, securityCode, nativeDeviceCode, cacheSaved,
    cacheWarning509: cacheSaved ? '' : w.__schoolIdentityCacheWarning509 };
}

function update(values = {}, db = database()) {
  if (!db || typeof db !== 'object') throw new Error('بيانات المدرسة غير متاحة.');
  const current = ensure(db), has = key => Object.prototype.hasOwnProperty.call(values, key);
  const schoolCode = has('schoolCode') ? norm(values.schoolCode).toUpperCase() : current.schoolCode;
  const securityCode = has('securityCode') ? norm(values.securityCode) : current.securityCode;
  if (!schoolCodeValid(schoolCode)) throw new Error('رمز المدرسة غير صالح.');
  if (!securityCodeValid(securityCode)) throw new Error('رمز الأمان يجب أن يكون 10 خانات على الأقل.');
  const keys = [STORAGE_KEY, 'school.v8.connection'], saved = keys.map(key => localStorage.getItem(key));
  let connection = {};
  try { connection = JSON.parse(saved[1] || '{}') || {}; } catch (_) {}
  const next = [JSON.stringify({ version: VERSION, schoolCode, securityCode, nativeDeviceCode: current.nativeDeviceCode || '', updatedAt: now() }),
    JSON.stringify({ ...connection, schoolId: schoolCode, token: securityCode })];
  try {
    keys.forEach((key, index) => { localStorage.setItem(key, next[index]); if (localStorage.getItem(key) !== next[index]) throw Error('IDENTITY_CACHE_NOT_CONFIRMED'); });
    cacheWarning509(false);
  } catch (_) {
    keys.forEach((key, index) => { try { if (localStorage.getItem(key) === next[index]) saved[index] === null ? localStorage.removeItem(key) : localStorage.setItem(key, saved[index]); } catch (_) {} });
    throw Error(cacheWarning509(true));
  }
  const settings = db.settings || (db.settings = {}), sync = settings.syncV6 || (settings.syncV6 = {});
  db.v12 = db.v12 || {};
  const tenant = db.v12.tenant || (db.v12.tenant = {}), previousSchoolCode = current.schoolCode;
  const changed = previousSchoolCode !== schoolCode || current.securityCode !== securityCode;
  Object.assign(settings, { schoolCode, fixedSchoolCode: schoolCode, syncToken: securityCode, fixedSecurityCode: securityCode, schoolIdentityVersion: VERSION });
  Object.assign(sync, { schoolId: schoolCode, token: securityCode });
  Object.assign(tenant, { schoolId: schoolCode, token: securityCode });
  if (settings.offlineAccount && typeof settings.offlineAccount === 'object') settings.offlineAccount.schoolId = schoolCode;
  return { changed, schoolCode, securityCode, previousSchoolCode, nativeDeviceCode: current.nativeDeviceCode };
}

function saveIfReady() {
  const db = database();
  if (!db || db.settings?.portalScoped || db.settings?.isScopedDevice || db.v12?.scopedBootstrap) return false;
  const identity = ensure(db);
  if (identity.changed && currentUser() && typeof w.saveDb === 'function') return w.saveDb('تهيئة رمز المدرسة ورمز الأمان الثابتين');
  return identity.changed;
}

function installSaveHook() {
  const original = w.saveDb;
  if (typeof original !== 'function' || original.__schoolIdentityFixed) return;
  function wrapped() {
    ensure(database());
    return original.apply(this, arguments);
  }
  wrapped.__schoolIdentityFixed = true;
  w.saveDb = wrapped;
}

function install() {
  ensure(database());
  installSaveHook();
  // The V9 activation is scoped to this fixed school code.  Identity is loaded
  // after the legacy application scripts, therefore re-check a synchronized
  // school license once the code is available instead of leaving a phone in a
  // device-local trial state until its next restart.
  const refreshSchoolLicense = () => {
    try { w.schoolV9ReconcileSharedLicense?.(); } catch (_) {}
    try { w.schoolV9RevalidateLicense?.(); } catch (_) {}
  };
  refreshSchoolLicense();
  const shell = d.getElementById('shellView');
  if (shell && w.MutationObserver) new MutationObserver(() => {
    if (!shell.classList.contains('hidden')) { saveIfReady(); refreshSchoolLicense(); }
  }).observe(shell, { attributes: true, attributeFilter: ['class'] });
  [300, 1800, 5000].forEach(delay => w.setTimeout(() => { installSaveHook(); saveIfReady(); refreshSchoolLicense(); }, delay));
}

w.SchoolIdentity = { VERSION, ensure, update, saveIfReady, schoolCodeValid, securityCodeValid, generatedSchoolCode,
  generatedSecurityCode, generatedKeyPresentation509, cacheWarning509: () => w.__schoolIdentityCacheWarning509 || '' };
if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', install, { once: true }); else install();
})(window, document);
