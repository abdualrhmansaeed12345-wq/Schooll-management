(function (w, d) {
'use strict';

const VERSION = 1;
const GENERIC_NAMES = new Set(['', 'نظام اداره المدارس المتكامل', 'نظام إدارة المدارس المتكامل', 'school management system']);
const $ = id => d.getElementById(id);
const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const norm = value => String(value || '').normalize('NFKD').replace(/\p{M}+/gu, '').replace(/\u0640/g, '').replace(/[إأآٱ]/g, 'ا').replace(/[ىۍې]/g, 'ي').replace(/ة/g, 'ه').toLowerCase().replace(/\s+/g, ' ').trim();

function database() { return w.db || null; }
function user() { return w.currentUser || null; }
function isManagement(account) {
  const role = norm(account && account.role), username = String(account && account.username || '').trim().toLowerCase();
  return username === 'admin' || account && account.isFullAdmin === true || ['admin', 'manager', 'مدير', 'مدير النظام', 'مدير المدرسه'].map(norm).includes(role);
}
function shellVisible() {
  const shell = $('shellView');
  return !!user() && (!shell || !shell.classList.contains('hidden'));
}
function settingsProfile(db) { return Object.assign({}, db && db.settings && db.settings.schoolProfile, db && db.v12 && db.v12.schoolProfile); }
function hasRealSchoolName(db) {
  const settings = db && db.settings || {}, profile = settingsProfile(db), name = String(settings.schoolName || profile.name || '').trim();
  return !!name && !GENERIC_NAMES.has(name) && !GENERIC_NAMES.has(norm(name));
}
function required(db) {
  if(w.SchoolSchoolSetup?.localSession())return false;
  if (!db || !db.settings || db.settings.firstRunSchoolSetupCompleted === true) return false;
  const profile = settingsProfile(db);
  if (profile && profile.configured === true && hasRealSchoolName(db)) return false;
  return !hasRealSchoolName(db);
}
function currentYear(db) {
  const years = Array.isArray(db.years) ? db.years : [], id = db.settings && db.settings.academicYearId;
  return years.find(year => String(year.id) === String(id)) || years.find(year => year.active && !year.archived) || years[0] || null;
}
function show() {
  const db = database();
  if (!required(db) || !shellVisible() || !isManagement(user()) || $('schoolFirstRunSetup')) return false;
  const settings = db.settings || {}, profile = settingsProfile(db), year = currentYear(db), overlay = d.createElement('div');
  overlay.id = 'schoolFirstRunSetup';
  overlay.innerHTML = '<form class="frs-card" id="schoolFirstRunForm" novalidate>' +
    '<header class="frs-head"><div class="frs-logo">🏫</div><div><h1>بيانات المدرسة لأول مرة</h1><p>اكتب بيانات مدرستك مرة واحدة. بعد الحفظ ستظهر تلقائياً في الدخول والفواتير والتقارير ولن تُطلب منك مجدداً.</p></div></header>' +
    '<div class="frs-grid">' +
      '<label class="frs-wide">اسم المدرسة *<input id="frsSchoolName" value="' + esc(hasRealSchoolName(db) ? settings.schoolName || profile.name : '') + '" maxlength="150" autocomplete="organization" required autofocus></label>' +
      '<label>نوع المدرسة<select id="frsSchoolType"><option value="أهلية">أهلية / خاصة</option><option value="حكومية">حكومية</option><option value="مجتمعية">مجتمعية</option></select></label>' +
      '<label>هاتف المدرسة<input id="frsSchoolPhone" type="tel" value="' + esc(settings.schoolPhone || profile.phone || '') + '" maxlength="30" inputmode="tel"></label>' +
      '<label class="frs-wide">عنوان المدرسة<input id="frsSchoolAddress" value="' + esc(settings.schoolAddress || profile.address || '') + '" maxlength="200"></label>' +
      '<label>العام الدراسي<input id="frsAcademicYear" value="' + esc(year && year.name || '') + '" maxlength="40"></label>' +
      '<label>اسم المدرسة بالإنجليزية<input id="frsSchoolNameEn" dir="ltr" value="' + esc(settings.schoolNameEn || '') + '" maxlength="150"></label>' +
    '</div><div id="frsError" class="frs-error" role="alert" aria-live="polite"></div><button id="frsSave" type="submit">حفظ بيانات المدرسة وبدء العمل</button></form>';
  d.body.appendChild(overlay);
  d.body.classList.add('school-first-run-open');
  $('frsSchoolType').value = settings.schoolType || (profile.schoolType === 'government' ? 'حكومية' : profile.schoolType === 'community' ? 'مجتمعية' : 'أهلية');
  $('schoolFirstRunForm').onsubmit = save;
  setTimeout(() => $('frsSchoolName') && $('frsSchoolName').focus(), 30);
  return true;
}
function save(event) {
  event && event.preventDefault();
  const db = database(), name = String($('frsSchoolName') && $('frsSchoolName').value || '').trim(), error = $('frsError'), button = $('frsSave');
  if (!name || GENERIC_NAMES.has(name) || GENERIC_NAMES.has(norm(name))) {
    if (error) error.textContent = 'اكتب اسم المدرسة الحقيقي قبل الحفظ.';
    return false;
  }
  if (button) button.disabled = true;
  const previousSettings=db.settings,previousV12=db.v12,previousFunds=db.financialAccounts,previousYear=currentYear(db),previousYearName=previousYear?.name;
  let saved=false;
  try {
    db.settings={...previousSettings};db.v12={...previousV12};
    w.SchoolSetupCore.seedInitialFunds(db,user());
    const settings = db.settings || (db.settings = {}), type = $('frsSchoolType').value, phone = $('frsSchoolPhone').value.trim(), address = $('frsSchoolAddress').value.trim(), nameEn = $('frsSchoolNameEn').value.trim(), yearName = $('frsAcademicYear').value.trim(), completedAt = new Date().toISOString();
    Object.assign(settings, {
      schoolName: name, schoolNameEn: nameEn, schoolPhone: phone, schoolAddress: address, schoolType: type,
      firstRunSetupRequired: false, firstRunSchoolSetupCompleted: true, firstRunSchoolSetupVersion: VERSION,
      firstRunSchoolSetupCompletedAt: completedAt
    });
    const profile = Object.assign({}, settings.schoolProfile, db.v12 && db.v12.schoolProfile, {
      name, phone, address, configured: true, configuredAt: completedAt,
      schoolType: ({ 'حكومية': 'government', 'أهلية': 'private', 'مجتمعية': 'community' })[type] || 'private'
    });
    settings.schoolProfile = profile;
    db.v12 = db.v12 || {};
    db.v12.schoolProfile = Object.assign({}, profile);
    const year = currentYear(db);
    if (year && yearName) year.name = yearName;
    const ok = typeof w.saveDb === 'function' ? w.saveDb('حفظ تهيئة بيانات المدرسة لأول مرة') : false;
    saved=ok!==false;
    if (ok === false) throw new Error('تعذر كتابة البيانات في ذاكرة التطبيق.');
    $('schoolFirstRunSetup') && $('schoolFirstRunSetup').remove();
    d.body.classList.remove('school-first-run-open');
    w.refreshHeader && w.refreshHeader();
    w.SchoolLogin && w.SchoolLogin.refresh && w.SchoolLogin.refresh();
    if (typeof w.go === 'function') w.go('dashboard');
    if (typeof w.toast === 'function') w.toast('تم حفظ بيانات المدرسة بنجاح.');
    return true;
  } catch (exception) {
    if(!saved){
      db.settings=previousSettings;
      if(previousV12===undefined)delete db.v12;else db.v12=previousV12;
      if(previousFunds===undefined)delete db.financialAccounts;else db.financialAccounts=previousFunds;
      if(previousYear)previousYear.name=previousYearName;
    }
    if (error) error.textContent = 'لم يتم الحفظ: ' + (exception && exception.message || exception);
    if (button) button.disabled = false;
    return false;
  }
}
function check() { setTimeout(show, 30); }
function install() {
  const shell = $('shellView');
  if (shell && w.MutationObserver) new MutationObserver(check).observe(shell, { attributes: true, attributeFilter: ['class'] });
  check();
}
w.SchoolFirstRunSetup = { check, show, save, required };
if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', install, { once: true }); else install();
})(window, document);
