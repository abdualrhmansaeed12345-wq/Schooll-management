(function (w, d) {
'use strict';

const VERSION = 1;
const $ = id => d.getElementById(id);
const db = () => w.db || null;
const user = () => w.currentUser || null;
const now = () => new Date().toISOString();
const text = value => String(value == null ? '' : value);
const esc = value => text(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const norm = value => text(value).normalize('NFKD').replace(/\p{M}+/gu, '').replace(/ـ/g, '').replace(/[إأآٱ]/g, 'ا').replace(/[ىۍې]/g, 'ي').replace(/ة/g, 'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '').trim();
const same = (left, right) => left != null && right != null && String(left) === String(right);
const rows = (data, key) => Array.isArray(data?.[key]) ? data[key] : (data[key] = []);
const active = item => item && item.active !== false && !item.deletedAt && !item.archived;

const SUBJECTS = {
  QURAN: { code: 'QURAN', name: 'القرآن الكريم', periods: 3, aliases: ['القران الكريم', 'القرآن', 'قران'] },
  ISL: { code: 'ISL', name: 'التربية الإسلامية', periods: 2, aliases: ['التربية الاسلامية', 'التربيه الاسلاميه', 'الاسلامية', 'الإسلامية'] },
  AR: { code: 'AR', name: 'اللغة العربية', periods: 6, aliases: ['اللغة العربيه', 'العربية', 'العربيه'] },
  SCI: { code: 'SCI', name: 'العلوم', periods: 4, aliases: ['علوم'] },
  SOC: { code: 'SOC', name: 'الاجتماعيات', periods: 3, aliases: ['الدراسات الاجتماعية', 'الدراسات الاجتماعيه', 'اجتماعيات'] },
  MATH: { code: 'MATH', name: 'الرياضيات', periods: 5, aliases: ['الرياضيات', 'رياضيات'] },
  EN: { code: 'EN', name: 'اللغة الإنجليزية', periods: 4, aliases: ['اللغة الانجليزية', 'الإنجليزية', 'الانجليزية', 'English'] },
  CHEM: { code: 'CHEM', name: 'الكيمياء', periods: 3, aliases: ['كيمياء'] },
  PHY: { code: 'PHY', name: 'الفيزياء', periods: 3, aliases: ['فيزياء'] },
  BIO: { code: 'BIO', name: 'الأحياء', periods: 3, aliases: ['الاحياء', 'أحياء'] },
  CIV: { code: 'CIV', name: 'المجتمع المدني', periods: 2, aliases: ['التربية المدنية', 'التربيه المدنيه', 'مدنية', 'مدنيه'] },
  GEO: { code: 'GEO', name: 'الجغرافيا', periods: 2, aliases: ['جغرافيا'] },
  HIST: { code: 'HIST', name: 'التاريخ', periods: 2, aliases: ['تاريخ'] }
};

const COMMON = ['QURAN', 'ISL', 'AR', 'SCI', 'SOC', 'MATH'];
const SECONDARY = ['QURAN', 'ISL', 'AR', 'MATH', 'EN', 'PHY', 'CHEM', 'BIO'];
let sequence = 0;
let saving = false;

function id(list, prefix) {
  let value;
  do value = prefix + '-' + Date.now().toString(36) + '-' + (++sequence).toString(36);
  while (list.some(item => same(item.id, value)));
  return value;
}

function management(account = user()) {
  const role = norm(account?.role), username = text(account?.username).trim().toLowerCase();
  return username === 'admin' || account?.isFullAdmin === true || ['admin', 'manager', 'schoolmanager', 'مدير', 'مديرالنظام', 'مديرالمدرسه', 'ادارهالمدرسه'].includes(role);
}

function scoped(data) {
  return !!(data?.settings?.portalScoped || data?.settings?.isScopedDevice || data?.v12?.scopedBootstrap);
}

function activeYear(data) {
  const years = rows(data, 'years'), configured = data?.settings?.academicYearId;
  return years.find(year => same(year.id, configured)) || years.find(year => year.active !== false && !year.archived) || years[0] || null;
}

function gradeOf(classroom) {
  if(w.SchoolCurriculumBooksCore389)return w.SchoolCurriculumBooksCore389.gradeOf(classroom);
  const direct = Number(classroom?.gradeOrder ?? classroom?.order ?? classroom?.grade);
  if (Number.isInteger(direct) && direct >= 1 && direct <= 12) return direct;
  const value = norm([classroom?.name, classroom?.gradeName, classroom?.gradeKey, classroom?.stage].filter(Boolean).join(' '));
  const map = [
    [12, ['الثالثالثانوي', 'ثالثثانوي', 'الثانيعشر', '12']], [11, ['الثانيالثانوي', 'ثانيثانوي', 'الحاديعشر', '11', 'اوليعشر']],
    [10, ['الاولالثانوي', 'الاولثانوي', 'اولثانوي', '10']], [9, ['التاسع', '9']], [8, ['الثامن', '8']],
    [7, ['السابع', '7']], [6, ['السادس', '6']], [5, ['الخامس', '5']], [4, ['الرابع', '4']],
    [3, ['الثالث', '3']], [2, ['الثاني', '2']], [1, ['الاول', '1']]
  ];
  for (const [grade, names] of map) if (names.some(name => value.includes(name))) return grade;
  return 0;
}

function standardCodes(classroom) {
  const grade = gradeOf(classroom);
  if (grade >= 1 && grade <= 3) return COMMON.filter(code=>code!=='SOC');
  if (grade >= 4 && grade <= 6) return COMMON;
  if (grade >= 7 && grade <= 9) return [...COMMON, 'EN'];
  if (grade >= 10 && grade <= 12) return [...SECONDARY, ...(grade === 10 ? ['CIV', 'GEO', 'HIST'] : [])];
  return [];
}

function subjectMatches(subject, spec) {
  const code = norm(subject?.code || subject?.subjectCode || subject?.key || '');
  const names = [spec.name, ...spec.aliases].map(norm);
  return code === norm(spec.code) || names.includes(norm(subject?.name || subject?.fullName));
}

function ensureSubject(data, spec) {
  const list = rows(data, 'subjects');
  let subject = list.find(item => subjectMatches(item, spec));
  if (subject) return { subject, changed: false };
  subject = {
    id: id(list, 'SUB-' + spec.code), code: spec.code, subjectCode: spec.code, name: spec.name,
    fullName: spec.name, weeklyPeriods: spec.periods, active: true, standardSubject: true,
    autoCurriculum: true, createdAt: now(), updatedAt: now()
  };
  list.push(subject);
  return { subject, changed: true };
}

function classEntries(data, classId, yearId) {
  return rows(data, 'classCurricula').filter(item => same(item.classId, classId) && same(item.yearId, yearId) && active(item));
}

function ensureCurriculum(data, classroom) {
  if(w.SchoolCurriculumBooksCore389)return w.SchoolCurriculumBooksCore389.ensureCurriculum(data, classroom, { id, now });
  const year = activeYear(data);
  if (!classroom || !year || ((classroom.yearId != null || classroom.academicYearId != null) && !same(classroom.yearId || classroom.academicYearId, year.id))) return { changed: false, entries: [] };
  const list = rows(data, 'classCurricula'), current = classEntries(data, classroom.id, year.id), entries = current.slice();
  if(data.settings?.curriculumConfiguredScopes?.includes(String(year.id)+'|'+String(classroom.id)))return {changed:false,entries};
  let changed = false;
  for (const code of standardCodes(classroom)) {
    const spec = SUBJECTS[code], created = ensureSubject(data, spec), subject = created.subject;
    if (created.changed) changed = true;
    if (current.some(item => same(item.subjectId, subject.id))) continue;
    const item = {
      id: id(list, 'CUR'), classId: classroom.id, yearId: year.id, subjectId: subject.id,
      weeklyPeriods: spec.periods, active: true, standardAutoAssigned: true,
      createdAt: now(), updatedAt: now()
    };
    list.push(item);
    entries.push(item);
    changed = true;
  }
  return { changed, entries };
}

function bookName(classroom, subject) {
  return 'كتاب ' + text(subject?.name || subject?.fullName || 'مادة') + ' — ' + text(classroom?.name || 'الفصل');
}

function ensureBooksForClass(classId, data = db()) {
  if(w.SchoolCurriculumBooksCore389)return w.SchoolCurriculumBooksCore389.ensureBooksForClass(data, classId, { id, now, erp: w.SchoolErpCore });
  if (!data) return { changed: false, created: 0 };
  const classroom = rows(data, 'classes').find(item => same(item.id, classId));
  const year = activeYear(data);
  if (!classroom || !year || ((classroom.yearId != null || classroom.academicYearId != null) && !same(classroom.yearId || classroom.academicYearId, year.id))) return { changed: false, created: 0 };
  const entries = classEntries(data, classroom.id, year.id), books = rows(data, 'schoolBooks');
  let changed = false, created = 0;
  for (const entry of entries) {
    const subject = rows(data, 'subjects').find(item => same(item.id, entry.subjectId));
    if (!active(subject)) continue;
    const existing = books.find(book => same(book.classId, classroom.id) && same(book.subjectId, subject.id) && !book.deletedAt);
    if (existing) continue;
    const basePrice = Number(subject.bookPrice || data.settings?.defaultBookPrice || 0) || 0;
    const record = {
      id: id(books, 'BOOK'), code: 'AUTO-' + String(gradeOf(classroom) || classroom.id) + '-' + (subject.code || subject.subjectCode || subject.id),
      name: bookName(classroom, subject), classId: classroom.id, subjectId: subject.id,
      basePrice, price: basePrice, active: true, autoCreated: true, curriculumId: entry.id, createdAt: now(), updatedAt: now()
    };
    const rule = w.SchoolErpCore?.priceRuleForBook?.(data, record);
    if (rule) { record.price = w.SchoolErpCore.bookPrice(data, record); record.priceRuleId = rule.id; }
    books.push(record);
    changed = true;
    created++;
  }
  return { changed, created };
}

function autoSnapshot526(data){
 const fields=['subjects','classCurricula','schoolBooks'].map(key=>({key,present:Object.hasOwn(data,key),value:Array.isArray(data[key])?data[key].slice():data[key]}));
 return()=>{if(db()!==data)return;for(const f of fields){if(f.present)data[f.key]=f.value;else delete data[f.key];}};
}
function ensureClass(classId, options = {}) {
  const data = db();
  if (!data || scoped(data) || !management() || w.SchoolPortalCore?.yearClosed?.(data, data.settings?.academicYearId)) return { changed: false, createdBooks: 0 };
  const classroom = rows(data, 'classes').find(item => same(item.id, classId) && item.active !== false);
  if (!classroom) return { changed: false, createdBooks: 0 };
  const rollback526=autoSnapshot526(data);let curriculum,books;try{curriculum=ensureCurriculum(data,classroom);books=ensureBooksForClass(classroom.id,data);}catch(error){rollback526();throw error;}
  const result = { changed: curriculum.changed || books.changed, createdBooks: books.created, entries: curriculum.entries };
  if (result.changed && options.persist && typeof w.saveDb === 'function' && !saving) {
    saving = true;
    try { if(w.saveDb('تعيين مواد الفصل وإنشاء عناوين الكتب تلقائياً')===false)throw Error('تعذر حفظ مواد الفصل المقترحة؛ بقيت البيانات السابقة محفوظة.'); } catch(error){rollback526();throw error;} finally { saving = false; }
  }
  return result;
}

function ensureAll(options = {}) {
  const data = db();
  if (!data || scoped(data) || !management() || w.SchoolPortalCore?.yearClosed?.(data, data.settings?.academicYearId)) return { changed: false, createdBooks: 0, classes: 0 };
  const rollback526=autoSnapshot526(data);let changed = false, createdBooks = 0, classes = 0;
  const year = activeYear(data);
  try { for (const classroom of rows(data, 'classes').filter(item => item.active !== false && (!year || (item.yearId == null && item.academicYearId == null) || same(item.yearId || item.academicYearId, year.id)))) {
    if (!standardCodes(classroom).length) continue;
    const result = ensureClass(classroom.id, { persist: false });
    if (result.changed) { changed = true; classes++; createdBooks += result.createdBooks; }
  }
  } catch(error){rollback526();throw error;}
  if (changed && options.persist && typeof w.saveDb === 'function' && !saving) {
    saving = true;
    try { if(w.saveDb('تعيين مواد الفصول وإنشاء عناوين الكتب تلقائياً')===false)throw Error('تعذر حفظ مواد الفصول المقترحة.'); }catch(error){rollback526();throw error;} finally { saving = false; }
  }
  return { changed, createdBooks, classes };
}

function detailsFor(classroom) {
  const grade = gradeOf(classroom), codes = standardCodes(classroom);
  if (!codes.length) return 'حدد ترتيب الصف من 1 إلى 12 ليتم اقتراح المواد تلقائياً.';
  if (grade <= 3) return 'للصفوف الأول والثاني والثالث: القرآن الكريم، الإسلامية، العربية، العلوم، والرياضيات؛ الاجتماعيات غير محددة تلقائياً.';
  if (grade <= 6) return 'للصفوف الرابع إلى السادس: القرآن الكريم، الإسلامية، العربية، العلوم، الاجتماعيات، والرياضيات.';
  if (grade <= 9) return 'للصفوف السابع إلى التاسع: المواد الأساسية مع اللغة الإنجليزية.';
  return grade === 10 ? 'للأول الثانوي: مواد الثانوي الأساسية مع المجتمع المدني والجغرافيا والتاريخ.' : 'للثانوي: القرآن، الإسلامية، العربية، الرياضيات، الإنجليزية، الفيزياء، الكيمياء، والأحياء.';
}

function decorate(classId) {
  const root = $('acPage'), list = $('acSubjects'), classroom = rows(db(), 'classes').find(item => same(item.id, classId));
  if (!root || !list || !classroom) return;
  $('schoolCurriculumAutoNote')?.remove();
  const note = d.createElement('div');
  note.id = 'schoolCurriculumAutoNote';
  note.className = 'alert success school-curriculum-auto-note';
  note.innerHTML = '<b>مواد الفصل وعناوين الكتب</b><p>' + esc(detailsFor(classroom)) + '</p><p>يمكن للمدرسة اختيار المواد أو إلغاء اختيارها؛ وعند الحفظ يُنشأ عنوان كتاب لكل مادة محددة، ثم تُضاف النسخ عبر فاتورة شراء الكتب.</p><button type="button" class="btn outline small" data-school-curriculum="sync-books">تحديث عناوين الكتب من المواد المحددة</button>';
  list.before(note);
}

function syncFromScreen() {
  const data = db(), classId = $('acClass')?.value;
  if (!data || !classId) return;
  const result = ensureBooksForClass(classId, data);
  if (result.changed && typeof w.saveDb === 'function') w.saveDb('إنشاء عناوين الكتب من مواد الفصل');
  w.toast?.(result.created ? 'تم إنشاء ' + result.created + ' عنوان كتاب من مواد الفصل.' : 'عناوين الكتب مرتبطة بالفعل بكل مواد الفصل.');
}

function wrapAcademic() {
  const academic = w.SchoolAcademic;
  if (!academic || academic.__curriculumBooksAuto) return false;
  const originalShow = academic.show;
  academic.show = function (route) {
    // academic.show loads the current year's full scope in one guarded save.
    // The old pre-save selected classes[0] even when it belonged to another year.
    return originalShow.apply(this, arguments);
  };
  academic.__curriculumBooksAuto = true;
  return true;
}

function installSaveHook() {
  const original = w.saveDb;
  if (typeof original !== 'function' || original.__curriculumBooksAuto) return;
  let lastDatabase = null, lastKey = '';
  const keyFor = data => JSON.stringify([
    data.settings?.academicYearId, data.settings?.curriculumConfiguredScopes,
    rows(data,'classes').map(x=>[x.id,x.yearId,x.academicYearId,x.active,x.deletedAt,x.name,x.gradeOrder,x.order,x.grade,x.gradeName,x.gradeKey,x.stage]),
    rows(data,'subjects').map(x=>[x.id,x.code,x.subjectCode,x.name,x.fullName,x.active,x.deletedAt,x.archived]),
    rows(data,'classCurricula').map(x=>[x.id,x.yearId,x.classId,x.subjectId,x.active,x.deletedAt,x.archived]),
    rows(data,'schoolBooks').map(x=>[x.id,x.classId,x.subjectId,x.deletedAt])
  ]);
  function wrapped() {
    const data=db(),rollback526=data?autoSnapshot526(data):()=>{};
    const reason=String(arguments[0]||'');
    const structural415=/إضافة فصل|إضافة صف|إضافة شعبة|تجهيز الصفوف|تجهيز الشعب|مواد الفصل|مواد الفصول|مناهج|منهج|تعيين مواد|إنشاء سنة|سنة دراسية جديدة/i.test(reason);
    if (!saving && structural415 && management() && data && !scoped(data)) {
      const key=keyFor(data);
      if(data!==lastDatabase||key!==lastKey){ensureAll();lastDatabase=data;lastKey=keyFor(data);}
    }
    try { const result=original.apply(this, arguments);if(result===false){rollback526();lastDatabase=null;lastKey='';}return result; }
    catch(error){rollback526();lastDatabase=null;lastKey='';throw error;}
  }
  wrapped.__curriculumBooksAuto = true;
  w.saveDb = wrapped;
}

function install() {
  installSaveHook();
  wrapAcademic();
  d.addEventListener('click', event => {
    const button = event.target.closest('[data-school-curriculum]');
    if (!button || button.dataset.schoolCurriculum !== 'sync-books') return;
    event.preventDefault();
    syncFromScreen();
  });
  [250, 1200, 4200].forEach(delay => w.setTimeout(() => { installSaveHook(); wrapAcademic(); }, delay));
}

w.SchoolCurriculumBooks = { VERSION, subjects: SUBJECTS, gradeOf, standardCodes, ensureClass, ensureAll, ensureBooksForClass, decorate, syncFromScreen };
if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', install, { once: true }); else install();
})(window, document);
