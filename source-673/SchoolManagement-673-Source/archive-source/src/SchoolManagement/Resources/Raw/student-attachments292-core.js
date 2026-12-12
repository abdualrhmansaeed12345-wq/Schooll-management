(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SchoolStudentAttachments292 = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const MIME_EXTENSIONS = Object.freeze({
    'image/jpeg': ['jpg', 'jpeg'],
    'image/png': ['png'],
    'image/webp': ['webp'],
    'application/pdf': ['pdf'],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx']
  });
  const STATUS_LABELS = Object.freeze({
    new: 'جديد', pending_review: 'قيد المراجعة', approved: 'معتمد', rejected: 'مرفوض',
    expired: 'منتهي', needs_update: 'يحتاج تحديث'
  });
  const DEFAULT_TYPES = Object.freeze([
    { id: 'studentPhoto', label: 'صورة الطالب', ownerType: 'student', required: false, expires: false, requiresReview: false, critical: false },
    { id: 'birthCertificate', label: 'شهادة الميلاد', ownerType: 'student', required: true, expires: false, requiresReview: true, critical: true },
    { id: 'guardianId', label: 'بطاقة ولي الأمر', ownerType: 'guardian', required: true, expires: true, requiresReview: true, critical: true },
    { id: 'passport', label: 'جواز السفر', ownerType: 'student', required: false, expires: true, requiresReview: true, critical: true },
    { id: 'previousCertificate', label: 'شهادة سابقة', ownerType: 'student', required: false, expires: false, requiresReview: true, critical: true },
    { id: 'transferLetter', label: 'خطاب نقل', ownerType: 'student', required: false, expires: false, requiresReview: true, critical: true },
    { id: 'registrationDocument', label: 'مستند تسجيل', ownerType: 'student', required: false, expires: false, requiresReview: true, critical: true },
    { id: 'bankTransfer', label: 'صورة تحويل بنكي', ownerType: 'student', required: false, expires: false, requiresReview: true, critical: true },
    { id: 'report', label: 'تقرير', ownerType: 'student', required: false, expires: false, requiresReview: true, critical: false },
    { id: 'other', label: 'مستند آخر', ownerType: 'student', required: false, expires: false, requiresReview: false, critical: false, multiple: true }
  ]);
  const DEFAULT_SETTINGS = Object.freeze({
    maxFileBytes: 5 * 1024 * 1024,
    maxStudentBytes: 20 * 1024 * 1024,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    storageMode: 'school-snapshot',
    namingPattern: 'student-type-version',
    preserveVersions: true,
    compressImages: true,
    types: DEFAULT_TYPES
  });
  const stateValidationCache = new WeakMap();

  const text = value => String(value == null ? '' : value).trim();
  const same = (a, b) => String(a == null ? '' : a) === String(b == null ? '' : b);
  const clone = value => JSON.parse(JSON.stringify(value == null ? null : value));
  const rows = (db, key) => Array.isArray(db && db[key]) ? db[key] : [];
  const nowIso = value => value || new Date().toISOString();
  const activeUser = user => !!user && user.disabled !== true && !!permissionCore()?.activeUser?.(user);
  const isAdmin = user => {
    const role = text(user && user.role).toLowerCase().replace(/[\s_-]/g, '');
    return activeUser(user) && (text(user.username).toLowerCase() === 'admin' || user.isFullAdmin === true || ['admin', 'manager', 'principal', 'schoolmanager', 'مدير', 'مديرالنظام', 'مديرالمدرسة', 'مديرالمدرسه'].includes(role));
  };
  function permissionCore() {
    if (typeof module === 'object' && module.exports) {
      try { return require('./role-permissions292-core.js'); } catch (_) { return null; }
    }
    return globalThis.SchoolRolePermissions292Core || null;
  }
  function student(db, id) { return rows(db, 'students').find(row => same(row.id, id)); }
  function ownsInternal495(db, user, studentId, read495) {
    if (!activeUser(user)) return false;
    if (same(user.studentId, studentId)) return true;
    if (text(user.guardianId) === '') return false;
    const pupil = read495 ? read495.student(studentId) : student(db, studentId);
    if (!pupil) return false;
    if (same(user.guardianId, pupil.guardianId || pupil.parentId)) return true;
    const portal = typeof module === 'object' && module.exports ? require('./portal-core.js') : globalThis.SchoolPortalCore;
    return !!portal?.guardianStudentIds?.(db, user.guardianId)?.has(String(studentId));
  }
  function owns(db, user, studentId) { return ownsInternal495(db, user, studentId, null); }
  function scopedAction495(core, db, user, module, action, context, read495) {
    if (!read495) return core.can(db, user, module, action, context);
    // Keep the existing action authority and its system-admin early return.
    // Only its duplicate row-scope preparation is reused for this immutable read.
    return core.can(db, user, module, action) && (core.isSystemAdmin(user) || read495.scope(context.record, { module }));
  }
  function canInternal495(db, user, action, record, read495) {
    if (!activeUser(user)) return false;
    const portalRole=typeof module==='object'&&module.exports?require('./portal-core.js').profileRole(user):globalThis.SchoolPortalCore?.profileRole(user);
    if(action==='view'&&['parent','student'].includes(portalRole)&&record&&(record.administrationOnly700===true||record.familyShared701===true&&(record.status!=='approved'||record.current===false||record.deletedAt||record.active===false)))return false;
    if (action === 'view' && ownsInternal495(db, user, record && record.studentId, read495)) return true;
    if (isAdmin(user)) return true;
    const core = permissionCore(), context = { record: record || {} };
    if (!core || !(read495 ? read495.scope(context.record, { module: 'documents' }) : core.recordAllowed(db, user, context.record, { module: 'documents' }))) return false;
    const branch = core.recordBranch(db, context.record);
    if (text(user.branchId) && branch && !same(user.branchId, branch)) return false;
    const template = core.template(db, user.role, true), own = (value, key) => !!value && Object.prototype.hasOwnProperty.call(value, key);
    if (template && (template.active === false || template.deletedAt || template.accountStatus === 'deleted' || template.roleTemplateActive === false)) return false;
    if (template) return scopedAction495(core, db, user, own(template.permissions, 'documents') ? 'documents' : 'students', action, context, read495);
    if (!template) {
      const copied = user.roleTemplatePermissions;
      if (own(copied, 'documents')) return false; // A copied role cannot resurrect a missing live template.
      for (const permissions of [user.officePermissions, user.permissionsV1393T, user.v12Permissions]) {
        if (own(permissions, 'documents')) return core.actionAllowed(permissions, 'documents', action);
      }
    }
    // Existing accounts/templates without this module keep their previous attachment authority.
    if (scopedAction495(core, db, user, 'students', action, context, read495)) return true;
    const legacy = user.permissionsV1393T && user.permissionsV1393T.students;
    return !!(legacy && legacy[action]);
  }
  function can(db, user, action, record) { return canInternal495(db, user, action, record, null); }
  function createReadPermissionChecker495(db, user) {
    const core = permissionCore(), pupils = rows(db, 'students'), byId = new Map();
    // Preserve Array.find's first-match identity semantics. Malformed rows use
    // the original path rather than silently changing an existing failure.
    const indexed = pupils.every(row => !!row && typeof row === 'object' && !Array.isArray(row));
    if (indexed) for (const row of pupils) { const id = String(row.id == null ? '' : row.id); if (!byId.has(id)) byId.set(id, row); }
    const find = id => indexed ? byId.get(String(id == null ? '' : id)) : student(db, id);
    const view = indexed ? { ...db, students: [] } : db;
    const read495 = { student: find, scope: core.createReadScopeChecker(view, user) };
    // This closure belongs to one immutable project() invocation. It accepts
    // only view checks; all mutation APIs continue to call fresh can(). Other
    // authoritative tables/settings and the original pupil objects are retained.
    return record => {
      if (indexed) {
        const own = find(record && record.studentId), scoped = find(record && (record.studentId || record.pupilId));
        view.students = own ? scoped && scoped !== own ? [own, scoped] : [own] : scoped ? [scoped] : [];
      }
      return canInternal495(view, user, 'view', record, read495);
    };
  }
  function requireCan(db, user, action, record) {
    if (!can(db, user, action, record)) throw Error('ليست لديك صلاحية ' + ({ view: 'عرض', add: 'إضافة', edit: 'تعديل', approve: 'اعتماد', reject: 'رفض', delete: 'حذف' }[action] || action) + ' مرفقات الطالب.');
  }

  function normalizeType(source, fallback) {
    const base = Object.assign({}, fallback || {}), input = source && typeof source === 'object' ? source : {};
    const id = text(input.id || base.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 50);
    if (!id) throw Error('معرف نوع المرفق غير صالح.');
    return {
      id,
      label: text(input.label || base.label || id).slice(0, 80),
      ownerType: input.ownerType === 'guardian' ? 'guardian' : 'student',
      required: input.required === true,
      expires: input.expires === true,
      requiresReview: input.requiresReview !== false,
      critical: input.critical === true,
      multiple: input.multiple === true,
      active: input.active !== false
    };
  }
  function settings(db) {
    const source = db && db.settings && db.settings.attachmentSettings292 || {};
    const allowed = Array.isArray(source.allowedMimes) ? source.allowedMimes.filter(mime => MIME_EXTENSIONS[mime]) : DEFAULT_SETTINGS.allowedMimes.slice();
    const types = Array.isArray(source.types) && source.types.length
      ? source.types.map(item => normalizeType(item, DEFAULT_TYPES.find(type => type.id === item.id)))
      : DEFAULT_TYPES.map(type => normalizeType(type, type));
    return {
      version: 292,
      maxFileBytes: Math.max(256 * 1024, Math.min(10 * 1024 * 1024, Number(source.maxFileBytes) || DEFAULT_SETTINGS.maxFileBytes)),
      maxStudentBytes: Math.max(256 * 1024, Math.min(100 * 1024 * 1024, Number(source.maxStudentBytes) || DEFAULT_SETTINGS.maxStudentBytes)),
      allowedMimes: allowed.length ? Array.from(new Set(allowed)) : DEFAULT_SETTINGS.allowedMimes.slice(),
      storageMode: 'school-snapshot',
      namingPattern: 'student-type-version',
      preserveVersions: true,
      compressImages: source.compressImages !== false,
      types
    };
  }
  function typeOf(db, id) {
    const found = settings(db).types.find(type => type.id === id && type.active !== false);
    if (!found) throw Error('نوع المرفق غير معرف أو موقوف في إعدادات المدرسة.');
    return found;
  }
  function saveSettings(db, actor, input, at) {
    if (!isAdmin(actor)) throw Error('إعداد أنواع وأحجام المرفقات متاح لمدير النظام فقط.');
    const maxFileBytes = Number(input.maxFileBytes), maxStudentBytes = Number(input.maxStudentBytes);
    if (!Number.isInteger(maxFileBytes) || maxFileBytes < 256 * 1024 || maxFileBytes > 10 * 1024 * 1024) throw Error('الحد الأقصى للملف يجب أن يكون بين 256 كيلوبايت و10 ميجابايت.');
    if (!Number.isInteger(maxStudentBytes) || maxStudentBytes < maxFileBytes || maxStudentBytes > 100 * 1024 * 1024) throw Error('إجمالي الطالب يجب أن يكون بين حد الملف و100 ميجابايت.');
    const allowedMimes = Array.from(new Set((input.allowedMimes || []).filter(mime => MIME_EXTENSIONS[mime])));
    if (!allowedMimes.length) throw Error('حدد نوع ملف مسموحًا واحدًا على الأقل.');
    const types = (input.types || []).map(item => normalizeType(item, DEFAULT_TYPES.find(type => type.id === item.id)));
    if (!types.length || new Set(types.map(type => type.id)).size !== types.length || types.some(type => !type.label)) throw Error('تعريفات أنواع المرفقات ناقصة أو مكررة.');
    db.settings = db.settings || {};
    const before = clone(db.settings.attachmentSettings292 || null);
    const transferPolicy = input.transferPolicy748 ?? before?.transferPolicy748;
    if (transferPolicy !== undefined && !['manual','automatic'].includes(transferPolicy)) throw Error('سياسة مزامنة المرفقات غير صالحة.');
    db.settings.attachmentSettings292 = { ...(transferPolicy ? {transferPolicy748: transferPolicy} : {}), version: 292, maxFileBytes, maxStudentBytes, allowedMimes, storageMode: 'school-snapshot', namingPattern: 'student-type-version', preserveVersions: true, compressImages: input.compressImages !== false, types };
    audit(db, actor, 'settings', 'attachmentSettings292', before, db.settings.attachmentSettings292, '', at);
    return db.settings.attachmentSettings292;
  }

  function decodeSlice(encoded) {
    if (typeof Buffer !== 'undefined') return Buffer.from(encoded, 'base64');
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  function wordMarkers(encoded) {
    const types = '[Content_Types].xml', directory = 'word/';
    let tail = '', hasTypes = false, hasDirectory = false;
    // Keep a suffix so ZIP entry names crossing a block boundary also match.
    for (let offset = 0; offset < encoded.length; offset += 8192) {
      const block = tail + String.fromCharCode(...decodeSlice(encoded.slice(offset, offset + 8192)));
      hasTypes = hasTypes || block.includes(types);
      hasDirectory = hasDirectory || block.includes(directory);
      if (hasTypes && hasDirectory) return true;
      tail = block.slice(1 - types.length);
    }
    return false;
  }
  function signatureMatches(mime, bytes, encoded) {
    if (mime === 'application/pdf') return bytes.length > 4 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
    if (mime === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (mime === 'image/png') return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    if (mime === 'image/webp') return bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
    if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      if (!(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) return false;
      return wordMarkers(encoded);
    }
    return false;
  }
  function extension(name) { const match = /\.([A-Za-z0-9]{1,8})$/.exec(text(name)); return match ? match[1].toLowerCase() : ''; }
  function safeOriginalName(name) {
    const value = text(name);
    if (!value || value.length > 150 || /[\\/:*?"<>\x00-\x1f]/.test(value) || value === '.' || value === '..') throw Error('اسم الملف غير صالح.');
    return value;
  }
  function validateFile(db, file) {
    const config = settings(db), name = safeOriginalName(file && (file.name || file.originalName)), data = text(file && (file.data || file.dataUrl));
    const header = /^data:([^;,]+);base64,/.exec(data);
    if (!header) throw Error('محتوى الملف غير صالح أو ليس Base64 آمنًا.');
    const declaredMime = header[1].toLowerCase(), mime = text(file.mime || declaredMime).toLowerCase();
    if (mime !== declaredMime || !config.allowedMimes.includes(mime) || !MIME_EXTENSIONS[mime]) throw Error('نوع الملف أو MIME غير مسموح في إعدادات المدرسة.');
    const encoded = data.slice(header[0].length);
    if (encoded.length > 4 * Math.ceil(config.maxFileBytes / 3)) throw Error('حجم الملف يتجاوز الحد المسموح.');
    const padding = encoded.endsWith('==') ? 2 : Number(encoded.endsWith('='));
    const digits = encoded.length - padding;
    if (!digits || digits % 4 === 1 || (padding && encoded.length % 4 !== 0) || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw Error('محتوى الملف غير صالح أو ليس Base64 آمنًا.');
    const size = Math.floor(digits * 3 / 4);
    const ext = extension(name);
    if (!ext || !MIME_EXTENSIONS[mime].includes(ext)) throw Error('امتداد الملف لا يطابق نوعه الحقيقي.');
    if (!signatureMatches(mime, decodeSlice(encoded.slice(0, 20)), encoded)) throw Error('توقيع الملف لا يطابق نوعه؛ رُفض الملف للحماية.');
    if (!size || size > config.maxFileBytes || file.size != null && Number(file.size) !== size) throw Error('حجم الملف غير صالح أو يتجاوز الحد المسموح.');
    return { name, mime, size, data };
  }
  function totalBytes(db, studentId) {
    return rows(db, 'studentAttachments292').filter(row => same(row.studentId, studentId) && !row.deletedAt).reduce((sum, row) => sum + Number(row.size || 0), 0);
  }
  function hash(value) {
    let h = 2166136261;
    for (const char of String(value)) { h ^= char.charCodeAt(0); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  function safeId(value) { return text(value).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 36) || 'student'; }
  function nextStorageName(studentId, typeId, version, mime) {
    return ['STU', safeId(studentId), safeId(typeId), String(version).padStart(3, '0')].join('-') + '.' + MIME_EXTENSIONS[mime][0];
  }
  function actorName(actor) { return text(actor && (actor.fullName || actor.name || actor.username)); }
  function metadata(row) {
    if (!row) return null;
    const copy = {}; for (const key of Object.keys(row)) if (key !== 'data' && key !== 'dataUrl') copy[key] = row[key];
    return clone(copy);
  }
  function audit(db, actor, action, recordId, before, after, reason, at) {
    db.v12 = db.v12 || {}; db.v12.operationLedger = Array.isArray(db.v12.operationLedger) ? db.v12.operationLedger : [];
    const stamp = nowIso(at), id = 'ATT-AUDIT-' + hash([recordId, action, stamp, actor && actor.id, db.v12.operationLedger.length].join('|'));
    const entry = { id, operationId: id, table: 'studentAttachments292', kind: 'studentAttachment292', action, recordId: text(recordId), studentId: text((after || before || {}).studentId), userId: actor && (actor.id || actor.username) || '', userName: actorName(actor), at: stamp, reason: text(reason), before: metadata(before), after: metadata(after) };
    db.v12.operationLedger.push(entry); return entry;
  }
  function validateLink(db, pupil, type, input) {
    const ownerType = input.ownerType === 'guardian' || type.ownerType === 'guardian' ? 'guardian' : 'student';
    const ownerId = ownerType === 'guardian' ? text(input.ownerId || pupil.guardianId || pupil.parentId) : text(input.ownerId || pupil.id);
    if (ownerType === 'student' && !same(ownerId, pupil.id)) throw Error('مالك المرفق لا يطابق الطالب.');
    if (ownerType === 'guardian' && (!ownerId || !rows(db, 'guardians').some(row => same(row.id, ownerId)) || !same(ownerId, pupil.guardianId || pupil.parentId))) throw Error('بطاقة ولي الأمر يجب أن ترتبط بولي أمر الطالب نفسه.');
    const relatedType = ['registration', 'dataRequest', 'payment', 'invoice'].includes(input.relatedType) ? input.relatedType : '';
    const relatedId = text(input.relatedId);
    if (relatedType && !relatedId) throw Error('حدد السجل المرتبط بالمرفق.');
    const lists = { registration: db.v12 && db.v12.registrationRequests, dataRequest: db.v12 && db.v12.dataChangeRequests, payment: db.v12 && db.v12.onlinePaymentRequests, invoice: db.invoices };
    if (relatedType && !(Array.isArray(lists[relatedType]) && lists[relatedType].some(row => same(row.id, relatedId) && (!row.studentId || same(row.studentId, pupil.id))))) throw Error('السجل المرتبط بالمرفق غير موجود أو لا يخص الطالب.');
    return { ownerType, ownerId, relatedType, relatedId };
  }
  function logicalKey(studentId, type, link, slot) {
    return [studentId, type.id, link.ownerType, link.ownerId, link.relatedType, link.relatedId, type.multiple ? text(slot) : 'single'].join('|');
  }
  function ensureNewIdentity(db, id) {
    // A deleted or superseded version still owns its identity.
    if (find(db, id)) throw Error('معرّف المرفق مسجل في تاريخ الطالب. راجع الإصدارات أو أعد اختيار الملف لإضافته من جديد.');
  }
  function ensureUniqueCurrent(db, key, exceptId) {
    if (rows(db, 'studentAttachments292').some(row => row.current !== false && !row.deletedAt && same(row.logicalKey, key) && !same(row.id, exceptId))) throw Error('يوجد مرفق حالي من هذا النوع؛ استخدم الاستبدال ليبقى الإصدار السابق محفوظًا.');
  }
  function create(db, actor, input, file, at) {
    const pupil = student(db, input.studentId); if (!pupil) throw Error('الطالب غير موجود.');
    requireCan(db, actor, 'add', { studentId: pupil.id, classId: pupil.classId, yearId: input.yearId || db.settings?.academicYearId || '' });
    init(db); const type = typeOf(db, input.typeId), checked = validateFile(db, file), config = settings(db);
    if (totalBytes(db, pupil.id) + checked.size > config.maxStudentBytes) throw Error('تجاوزت مرفقات الطالب الحد الإجمالي المحدد في الإعدادات.');
    const link = validateLink(db, pupil, type, input), stamp = nowIso(at), slot = type.multiple ? text(input.slot || stamp + '-' + checked.name) : '', key = logicalKey(pupil.id, type, link, slot);
    ensureUniqueCurrent(db, key);
    const version = 1, id = 'ATT-' + hash([pupil.id, key, stamp, checked.size, checked.name].join('|'));
    ensureNewIdentity(db, id);
    const row = { id, studentId: pupil.id, classId: pupil.classId || '', yearId: input.yearId || db.settings && db.settings.academicYearId || '', typeId: type.id, typeLabel: type.label, logicalKey: key, ownerType: link.ownerType, ownerId: link.ownerId, relatedType: link.relatedType, relatedId: link.relatedId, originalName: checked.name, fileName: nextStorageName(pupil.id, type.id, version, checked.mime), mime: checked.mime, size: checked.size, data: checked.data, version, current: true, status: type.requiresReview ? 'pending_review' : 'approved', required: type.required, critical: type.critical, expires: type.expires, expirationDate: type.expires ? text(input.expirationDate) : '', uploadedAt: stamp, uploadedBy: actor && (actor.id || actor.username) || '', uploadedByName: actorName(actor), reviewedAt: type.requiresReview ? '' : stamp, reviewedBy: type.requiresReview ? '' : actor && (actor.id || actor.username) || '', active: true, attachmentVersion: 292 };
    if (type.expires && row.expirationDate && !/^\d{4}-\d{2}-\d{2}$/.test(row.expirationDate)) throw Error('تاريخ انتهاء المرفق غير صالح.');
    if(input.administrationOnly700===true)row.administrationOnly700=true;
    else if(input.administrationOnly700===false)row.familyShared701=true;
    db.studentAttachments292.push(row); audit(db, actor, 'add', row.id, null, row, '', stamp); return row;
  }
  function find(db, id) { return rows(db, 'studentAttachments292').find(row => same(row.id, id)); }
  function replace(db, actor, id, input, file, at) {
    init(db); const old = find(db, id); if (!old || old.deletedAt || old.current === false) throw Error('المرفق الحالي غير موجود.');
    const replacementReason = text(input && input.reason); if (replacementReason.length < 5) throw Error('سبب استبدال المرفق مطلوب ويكون واضحًا.');
    requireCan(db, actor, 'edit', old); const pupil = student(db, old.studentId), type = typeOf(db, old.typeId), checked = validateFile(db, file), config = settings(db);
    if (totalBytes(db, old.studentId) + checked.size > config.maxStudentBytes) throw Error('تجاوزت مرفقات الطالب الحد الإجمالي مع حفظ النسخة السابقة.');
    const link = validateLink(db, pupil, type, Object.assign({}, old, input || {})), stamp = nowIso(at), version = Number(old.version || 1) + 1;
    const next = { ...old, id: 'ATT-' + hash([old.id, version, stamp, checked.size, checked.name].join('|')), originalName: checked.name, fileName: nextStorageName(old.studentId, old.typeId, version, checked.mime), mime: checked.mime, size: checked.size, data: checked.data, version, current: true, status: type.requiresReview ? 'pending_review' : 'approved', expirationDate: type.expires ? text(input && input.expirationDate) : '', uploadedAt: stamp, uploadedBy: actor && (actor.id || actor.username) || '', uploadedByName: actorName(actor), reviewedAt: type.requiresReview ? '' : stamp, reviewedBy: type.requiresReview ? '' : actor && (actor.id || actor.username) || '', reviewReason: '', replacementReason, replacesId: old.id, supersededById: '', updatedAt: stamp };
    if (type.expires && next.expirationDate && !/^\d{4}-\d{2}-\d{2}$/.test(next.expirationDate)) throw Error('تاريخ انتهاء المرفق غير صالح.');
    ensureNewIdentity(db, next.id);
    const before = metadata(old); old.current = false; old.supersededById = next.id; old.updatedAt = stamp;
    db.studentAttachments292.push(next); audit(db, actor, 'replace', next.id, before, next, replacementReason, stamp); return next;
  }
  // Only retain requested row references, preserving the first-match semantics of find().
  // Rebuild at each synchronous phase; never retain authority or rows across awaits.
  function reviewLookup645(db, ids) {
    const wanted = new Set(ids.map(id => String(id == null ? '' : id))), found = new Map();
    for (const row of rows(db, 'studentAttachments292')) {
      const id = String(row.id == null ? '' : row.id);
      if (wanted.has(id) && !found.has(id)) found.set(id, row);
      if (found.size === wanted.size) break;
    }
    return id => found.get(String(id == null ? '' : id));
  }
  function review(db, actor, id, decision, reason, at) {
    init(db); return reviewRecord645(db, actor, find(db, id), decision, reason, at);
  }
  function reviewMany645(db, actor, ids, decision, reason, at) {
    init(db); const lookup = reviewLookup645(db, ids);
    return ids.map(id => reviewRecord645(db, actor, lookup(id), decision, reason, at));
  }
  function reviewRecord645(db, actor, row, decision, reason, at) {
    if (!row || row.deletedAt || row.current === false) throw Error('لا يمكن مراجعة نسخة سابقة من المرفق.');
    const action = decision === 'approved' ? 'approve' : 'reject'; requireCan(db, actor, action, row);
    if (!['approved', 'rejected', 'needs_update'].includes(decision)) throw Error('قرار المراجعة غير صالح.');
    if (decision !== 'approved' && text(reason).length < 5) throw Error('اكتب سبب الرفض أو طلب التحديث.');
    const stamp = nowIso(at);
    if (decision === 'approved' && approvalExpired(row, stamp)) throw Error('انتهت صلاحية المرفق. اطلب تحديثه قبل الاعتماد.');
    const before = metadata(row); row.status = decision; row.reviewReason = text(reason); row.reviewedAt = stamp; row.reviewedBy = actor && (actor.id || actor.username) || ''; row.reviewedByName = actorName(actor); row.updatedAt = stamp;
    audit(db, actor, action, row.id, before, row, reason, stamp); return row;
  }
  function remove(db, actor, id, reason, at) {
    init(db); const row = find(db, id); if (!row || row.deletedAt || row.current === false) throw Error('لا يمكن حذف نسخة سابقة محفوظة في سجل الإصدارات.');
    requireCan(db, actor, 'delete', row); if (text(reason).length < 5) throw Error('اكتب سبب حذف المرفق.');
    const before = metadata(row), stamp = nowIso(at); row.deletedAt = stamp; row.deletedBy = actor && (actor.id || actor.username) || ''; row.deletedByName = actorName(actor); row.deleteReason = text(reason); row.current = false; row.active = false; row.updatedAt = stamp;
    audit(db, actor, 'delete', row.id, before, row, reason, stamp); return row;
  }
  function approvalExpired(row, at) {
    return !!(row && row.expires && row.expirationDate && row.expirationDate < at.slice(0, 10));
  }
  function effectiveStatus(row, today) {
    if (!row) return '';
    const day = text(today || new Date().toISOString().slice(0, 10));
    if (approvalExpired(row, day) && !['rejected', 'needs_update'].includes(row.status)) return 'expired';
    return STATUS_LABELS[row.status] ? row.status : 'new';
  }
  function visible(db, user, studentId, options) {
    init(db); requireCan(db, user, 'view', { studentId });
    const management = can(db, user, 'edit', { studentId }), includeHistory = options && options.includeHistory === true;
    return rows(db, 'studentAttachments292').filter(row => same(row.studentId, studentId) && !row.deletedAt && (management || row.administrationOnly700!==true&&(!row.familyShared701||row.status==='approved'&&row.active!==false)&&['approved', 'expired', 'needs_update'].includes(effectiveStatus(row))) && (includeHistory || row.current !== false)).sort((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')));
  }
  // Pure display resolution: no migration, record writes or extra image storage.
  function profilePhotoState599(db, pupil, source, includeInternal=false) {
    const result={managed:false,photo:''};
    if(!pupil||pupil.id==null||text(pupil.id)==='')return result;
    const managed=(Array.isArray(source)?source:rows(db,'studentAttachments292')).filter(r=>r&&same(r.studentId,pupil.id)&&r.typeId==='studentPhoto'&&r.ownerType==='student'&&same(r.ownerId,pupil.id));
    if(!managed.length)return result;
    result.managed=true;
    const current=managed.filter(r=>r.current===true&&!r.deletedAt&&r.active!==false);
    if(current.length!==1)return result;
    const r=current[0];
    if ((!includeInternal && r.administrationOnly700===true) || r.status!=='approved' || !['image/jpeg','image/png','image/webp'].includes(r.mime)) return result;
    const data=r.data;
    if (typeof data==='string' && data.length<=2000023 && data.startsWith('data:'+r.mime+';base64,') && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) result.photo=data;
    return result;
  }
  function displayPhoto599(db,pupil,actor,source) {
    const legacy=()=>['photo','photoData','photoUrl','image','avatar'].map(k=>pupil?.[k]).find(v=>typeof v==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(v))||'';
    if(actor&&!can(db,actor,'view',{studentId:pupil?.id}))return legacy();
    const resolved=profilePhotoState599(db,pupil,source,!!actor&&can(db,actor,'edit',{studentId:pupil?.id}));
    return resolved.managed?resolved.photo:legacy();
  }
  function photoIndex599(db) {
    const index=new Map();
    for(const row of rows(db,'studentAttachments292'))if(row?.typeId==='studentPhoto'){
      const key=String(row.studentId),group=index.get(key)||[];group.push(row);index.set(key,group);
    }
    return index;
  }
  function missingRequired(db, studentId) {
    return completeness(db, studentId).missing;
  }
  function completeness(db, studentId) {
    const records = stateRecords(db, studentId), current = records.filter(row => ['approved', 'pending_review', 'new'].includes(effectiveStatus(row)));
    return { records, missing: settings(db).types.filter(type => type.active !== false && type.required && !current.some(row => row.typeId === type.id)) };
  }
  function legacyType(key, row) {
    const value = text(key || row && (row.typeId || row.kind || row.type)).toLowerCase();
    const map = { photo: 'studentPhoto', studentphoto: 'studentPhoto', birthcertificate: 'birthCertificate', birth: 'birthCertificate', guardianid: 'guardianId', parentid: 'guardianId', passport: 'passport', previouscertificate: 'previousCertificate', transferletter: 'transferLetter', vaccination: 'report', registrationdocument: 'registrationDocument', banktransfer: 'bankTransfer', report: 'report', other: 'other' };
    return map[value.replace(/[^a-z]/g, '')] || 'other';
  }
  function legacyItems(pupil) {
    const out = [], add = (key, row) => { if (row && typeof row === 'object' && (row.data || row.dataUrl)) out.push({ key, row }); };
    if (Array.isArray(pupil.documents)) pupil.documents.forEach((row, index) => add(row && row.id || 'documents-' + index, row));
    else if (pupil.documents && typeof pupil.documents === 'object') Object.entries(pupil.documents).forEach(([key, row]) => add(key, row));
    if (Array.isArray(pupil.attachments)) pupil.attachments.forEach((row, index) => add(row && row.id || 'attachments-' + index, row));
    if (text(pupil.photo).startsWith('data:image/')) add('studentPhoto', { name: 'student-photo.' + (pupil.photo.startsWith('data:image/png') ? 'png' : pupil.photo.startsWith('data:image/webp') ? 'webp' : 'jpg'), mime: pupil.photo.slice(5, pupil.photo.indexOf(';')), data: pupil.photo, size: null, verified: true, uploadedAt: pupil.updatedAt || pupil.createdAt });
    return out;
  }
  // A list/profile read must not migrate files or create sync operations.
  // Managed history (including rejection/deletion) takes precedence over its
  // retained legacy source. Only valid, not-yet-managed legacy files count.
  function stateRecords(db, studentId) {
    const managed = rows(db, 'studentAttachments292').filter(row => same(row.studentId, studentId));
    const result = managed.filter(row => row.current !== false && !row.deletedAt).map(row => ({
      id: row.id, typeId: row.typeId, status: row.status, expires: row.expires, expirationDate: row.expirationDate
    }));
    const pupil = student(db, studentId); if (!pupil) return result;
    const config = settings(db);
    for (const item of legacyItems(pupil)) {
      const typeId = legacyType(item.key, item.row), type = config.types.find(row => row.id === typeId && row.active !== false);
      if (!type) continue;
      const source = 'student:' + pupil.id + ':' + item.key;
      if (managed.some(row => row.legacySourceKey === source || !type.multiple && row.typeId === typeId)) continue;
      try {
        const data = item.row.data || item.row.dataUrl, header = /^data:([^;,]+);base64,/.exec(text(data));
        const mime = text(item.row.mime || item.row.type || header && header[1]).toLowerCase(), ext = MIME_EXTENSIONS[mime] && MIME_EXTENSIONS[mime][0];
        const name = item.row.name || item.row.fileName || item.key + '.' + (ext || 'bin'), policy = config.maxFileBytes + '|' + config.allowedMimes.join('|');
        // Decode a file only once while its bytes/name/MIME/policy are unchanged.
        // Weak keys do not retain discarded school snapshots or affect storage.
        let cached = stateValidationCache.get(item.row);
        if (!cached || cached.data !== data || cached.name !== name || cached.mime !== mime || cached.policy !== policy) {
          let valid = false; try { validateFile(db, { name, mime, data }); valid = true; } catch (_) {}
          cached = { data, name, mime, policy, valid }; stateValidationCache.set(item.row, cached);
        }
        if (!cached.valid) continue;
        validateLink(db, pupil, type, {});
      } catch (_) { continue; }
      result.push({ id: source, typeId: type.id, status: item.row.verified ? 'approved' : type.requiresReview ? 'pending_review' : 'approved', expires: type.expires, expirationDate: text(item.row.expirationDate) });
    }
    return result;
  }
  function legacyFile(item) {
    const data = text(item.row.data || item.row.dataUrl);
    const header = /^data:([^;,]+);base64,/.exec(data);
    const mime = text(item.row.mime || item.row.type || header?.[1]).toLowerCase();
    const name = item.row.name || item.row.fileName || item.key + '.' + (MIME_EXTENSIONS[mime]?.[0] || 'bin');
    return { name, mime, data };
  }
  function legacyMigration(db, pupil, item, file, at) {
    const config = settings(db), source = 'student:' + pupil.id + ':' + item.key;
    const history = rows(db, 'studentAttachments292');
    if (totalBytes(db, pupil.id) + file.size > config.maxStudentBytes) return null;
    const signature = hash([file.mime, file.size, file.name, file.data.slice(0, 80), file.data.slice(-80)].join('|'));
    // A tombstone takes precedence over the retained legacy file, including a
    // changed copy at that source. A new upload remains an explicit action.
    if (history.some(row => row.legacySourceKey === source && (row.deletedAt || row.contentSignature === signature))) return null;
    const typeId = legacyType(item.key, item.row);
    const type = config.types.find(row => row.id === typeId) || config.types.find(row => row.id === 'other');
    if (!type || type.active === false) return null;
    const link = validateLink(db, pupil, type, {});
    const key = logicalKey(pupil.id, type, link, type.multiple ? source : '');
    const prior = history.find(row => row.legacySourceKey === source && row.current !== false && !row.deletedAt);
    if (history.some(row => row !== prior && row.current !== false && !row.deletedAt && row.logicalKey === key)) return null;
    const version = Number(prior?.version || 0) + 1;
    const legacyAt = Date.parse(item.row.uploadedAt || item.row.createdAt || pupil.updatedAt || pupil.createdAt || '');
    const stamp = Number.isFinite(legacyAt) ? new Date(legacyAt).toISOString() : nowIso(at);
    const id = 'ATT-LEGACY-' + hash([source, signature].join('|'));
    if (history.some(row => same(row.id, id))) return null;
    const verified = item.row.verified === true;
    const expirationDate = text(item.row.expirationDate);
    const expirationTime = Date.parse(expirationDate + 'T12:00:00Z');
    const expiresOn = type.expires && /^\d{4}-\d{2}-\d{2}$/.test(expirationDate) && Number.isFinite(expirationTime) &&
      new Date(expirationTime).toISOString().slice(0, 10) === expirationDate ? expirationDate : '';
    const row = {
      id, studentId: pupil.id, classId: pupil.classId || '', yearId: db.settings?.academicYearId || '',
      typeId: type.id, typeLabel: type.label, logicalKey: key, ...link,
      originalName: file.name, fileName: nextStorageName(pupil.id, type.id, version, file.mime),
      mime: file.mime, size: file.size, data: file.data, version, current: true,
      status: verified || !type.requiresReview ? 'approved' : 'pending_review',
      required: type.required, critical: type.critical, expires: type.expires, expirationDate: expiresOn,
      uploadedAt: stamp, uploadedBy: item.row.uploadedBy || '',
      uploadedByName: item.row.uploadedByName || 'ترحيل من سجل الطالب',
      reviewedAt: verified ? stamp : '', reviewedBy: verified ? item.row.uploadedBy || '' : '',
      active: true, attachmentVersion: 292, legacySourceKey: source, contentSignature: signature,
      replacementReason: prior ? 'ترحيل نسخة قديمة' : '', replacesId: prior?.id || ''
    };
    return { row, prior };
  }
  // The server validates the submitted body with its native file checks. The
  // replay must additionally match that exact body to one stored legacy file.
  function replayLegacyMigration(db, pupil, submitted, at) {
    const sources = legacyItems(pupil).filter(item => 'student:' + pupil.id + ':' + item.key === submitted.legacySourceKey);
    for (const item of sources) {
      const file = legacyFile(item);
      const name = safeOriginalName(file.name), encoded = /^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(file.data);
      if (!encoded || encoded[1].toLowerCase() !== file.mime || encoded[2].length % 4 !== 0 ||
        file.data !== submitted.data || file.mime !== submitted.mime || name !== submitted.originalName) continue;
      const size = encoded[2].length * 3 / 4 - (encoded[2].endsWith('==') ? 2 : encoded[2].endsWith('=') ? 1 : 0);
      if (size !== submitted.size) continue;
      return legacyMigration(db, pupil, item, { ...file, name, size }, at);
    }
    return null;
  }
  function migrate(db, actor, at, studentId) {
    db.studentAttachments292 = Array.isArray(db.studentAttachments292) ? db.studentAttachments292 : [];
    if (!actor) return 0;
    let added = 0;
    const pupils = studentId == null ? rows(db, 'students') : rows(db, 'students').filter(row => same(row.id, studentId));
    for (const pupil of pupils) {
      if (!can(db, actor, 'edit', { studentId: pupil.id, classId: pupil.classId })) continue;
      for (const item of legacyItems(pupil)) {
        let plan;
        try { plan = legacyMigration(db, pupil, item, validateFile(db, legacyFile(item)), at); }
        catch (_) { continue; } // A damaged legacy file stays in its original record.
        if (!plan) continue;
        const { row, prior } = plan, before = metadata(prior), stamp = row.uploadedAt;
        if (prior) { prior.current = false; prior.supersededById = row.id; prior.updatedAt = stamp; }
        db.studentAttachments292.push(row);
        audit(db, actor, prior ? 'migrateReplace' : 'migrate', row.id, before, row,
          prior ? 'ترحيل نسخة قديمة' : 'ترحيل مرفق قديم', stamp);
        added++;
      }
    }
    return added;
  }
  function init(db) { if (!db) throw Error('قاعدة البيانات غير متاحة.'); db.settings = db.settings || {}; db.v12 = db.v12 || {}; db.studentAttachments292 = Array.isArray(db.studentAttachments292) ? db.studentAttachments292 : []; return db.studentAttachments292; }

  // Exact student-number matching, never a name guess. The selected type is
  // explicit; an optional __suffix distinguishes files of multiple types.
  function bulkPlan597(db,actor,files,typeId) {
    // Actual writes always repeat the complete check synchronously.
    return bulkPreviewSteps768(db,actor,files,typeId,false).next().value;
  }
  function* bulkPreviewSteps768(db,actor,files,typeId,sliced=true) {
    const type=typeOf(db,typeId), index=new Map();
    let scanned=0;
    const numberOf=file=>text(file.name).replace(/\.[^.]+$/,'').split('__')[0].trim();
    const pupils=rows(db,'students');
    if(files.length===1){
      const code=numberOf(files[0]), matches=[];
      if(code)for(const pupil of pupils){
        if(sliced&&++scanned%64===0)yield;
        if(text(pupil.studentNo)===code||text(pupil.code)===code||text(pupil.academicRecordNo)===code||text(pupil.academicRecordNumber)===code){
          matches.push(pupil);
          if(matches.length===2)break; // A second pupil makes this name ambiguous.
        }
      }
      index.set(code,matches);
    }else{
      const wanted=new Set(files.map(numberOf).filter(Boolean));
      for(const pupil of pupils){
       if(sliced&&++scanned%64===0)yield;
       for(const code of new Set([pupil.studentNo,pupil.code,pupil.academicRecordNo,pupil.academicRecordNumber].map(text).filter(Boolean))){
        if(!wanted.has(code))continue;
        const matches=index.get(code)||[];matches.push(pupil);index.set(code,matches);
       }
      }
    }
    const used=new Set(), currentSlots=files.length>1?new Set():null;
    if(currentSlots)for(const row of rows(db,'studentAttachments292')){
      if(sliced&&++scanned%64===0)yield;
      if(row.typeId===type.id&&row.current!==false&&!row.deletedAt)
        currentSlots.add(JSON.stringify([String(row.studentId),type.id,type.multiple?row.originalName:'single']));
    }
    const matchFile=(file,i)=>{
      const name=text(file.name),number=name.replace(/\.[^.]+$/,'').split('__')[0].trim(),matches=index.get(number)||[];
      const fail=error=>({index:i,name,number,error});
      if(!number||matches.length!==1)return fail(matches.length?'رقم الطالب مكرر؛ راجع السجل.':'رقم الطالب غير مطابق.');
      const p=matches[0],studentId=p.id;
      if(!can(db,actor,'add',{studentId,classId:p.classId,yearId:db.settings?.academicYearId||''}))return fail('لا توجد صلاحية لهذا الطالب.');
      const slot=type.multiple?name:'single',key=JSON.stringify([String(studentId),type.id,slot]);
      if(used.has(key))return fail('ملف مكرر في الاختيار أو نوع لا يقبل أكثر من مرفق.');
      used.add(key);
      const existing=currentSlots?currentSlots.has(key):rows(db,'studentAttachments292').some(r=>same(r.studentId,studentId)&&r.typeId===type.id&&r.current!==false&&!r.deletedAt&&(!type.multiple||r.originalName===name));
      if(existing)return fail('يوجد مرفق حالي؛ استخدم الاستبدال الفردي عند الحاجة.');
      return {index:i,name,number,studentId,studentName:text(p.fullName||p.name),typeId:type.id,slot};
    };
    const result=new Array(files.length);
    for(let i=0;i<files.length;i++){
      if(i in files)result[i]=matchFile(files[i],i);
      if(sliced&&(i&7)===7)yield;
    }
    return result;
  }
  function bulkCreate597(db,actor,item,file,administrationOnly700=null){
    const p=student(db,item.studentId);
    if(!p||!can(db,actor,'add',{studentId:p.id,classId:p.classId,yearId:db.settings?.academicYearId||''}))throw Error('تغيرت صلاحية الطالب.');
    const plan=bulkPlan597(db,actor,[{name:item.name}],item.typeId)[0];
    if(plan.error||!same(plan.studentId,item.studentId))throw Error(plan.error||'تغير رقم الطالب بعد المعاينة.');
    if(rows(db,'studentAttachments292').some(r=>same(r.studentId,p.id)&&r.typeId===item.typeId&&r.current!==false&&!r.deletedAt&&(r.data||r.dataUrl)===file.data))throw Error('محتوى المرفق موجود سابقًا.');
    return create(db,actor,{studentId:p.id,typeId:item.typeId,slot:item.slot,administrationOnly700},file);
  }

  return { canManageTransfer748: isAdmin, profilePhotoState599, displayPhoto599, photoIndex599, bulkPlan597, bulkPreviewSteps768, bulkCreate597, MIME_EXTENSIONS, STATUS_LABELS, DEFAULT_TYPES, DEFAULT_SETTINGS, settings, saveSettings, typeOf, init, migrate, replayLegacyMigration, can, createReadPermissionChecker495, owns, validateFile, totalBytes, create, replace, review, reviewLookup645, reviewMany645, remove, find, visible, effectiveStatus, approvalExpired, missingRequired, completeness, stateRecords, metadata };
});
