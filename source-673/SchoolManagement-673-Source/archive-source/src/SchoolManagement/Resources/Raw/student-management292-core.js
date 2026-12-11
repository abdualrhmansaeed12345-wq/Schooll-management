(function (root, factory) {
  'use strict';
  const api = factory(root || globalThis);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SchoolStudentManagement292Core = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const STATUS = Object.freeze({
    active: 'نشط', registered: 'مسجل', pending_registration: 'بانتظار التسجيل', passed: 'ناجح', failed: 'راسب',
    transferred_in: 'منقول إلى المدرسة', transferred_out: 'منقول من المدرسة', transferred: 'منقول',
    withdrawn: 'منسحب', suspended: 'موقوف', graduated: 'متخرج', deceased: 'متوفى', archived: 'مؤرشف'
  });
  const STATUS_ALIASES = Object.freeze({
    'نشط': 'active', active: 'active', enrolled: 'active',
    'مسجل': 'registered', registered: 'registered', 'بانتظار التسجيل': 'pending_registration', pending_registration: 'pending_registration',
    'ناجح': 'passed', passed: 'passed', pass: 'passed', promoted: 'passed',
    'راسب': 'failed', failed: 'failed', fail: 'failed', repeat: 'failed',
    'منقول': 'transferred', transferred: 'transferred', transfer: 'transferred',
    'منقول إلى المدرسة': 'transferred_in', transferred_in: 'transferred_in',
    'منقول من المدرسة': 'transferred_out', transferred_out: 'transferred_out',
    'منسحب': 'withdrawn', withdrawn: 'withdrawn', stopped: 'withdrawn', 'متوقف': 'withdrawn',
    'موقوف': 'suspended', suspended: 'suspended', blocked: 'suspended',
    'متخرج': 'graduated', graduated: 'graduated', graduate: 'graduated',
    'متوفى': 'deceased', deceased: 'deceased',
    'مؤرشف': 'archived', archived: 'archived', deleted: 'archived'
  });
  const PROFILE_TABS = Object.freeze([
    ['overview', 'الملخص'], ['personal', 'البيانات الشخصية'], ['academic', 'البيانات الأكاديمية'],
    ['guardians', 'أولياء الأمور'], ['enrollments', 'القيود السنوية'], ['timeline', 'التسلسل الزمني'],
    ['grades', 'الدرجات'], ['history', 'السجل الأكاديمي'], ['certificates', 'الشهادات'],
    ['attendance', 'الحضور'], ['finance', 'المالية'], ['receipts', 'السندات'],
    ['services', 'الخدمات'], ['transport', 'المواصلات'], ['books', 'الكتب والزي'],
    ['documents', 'المرفقات'], ['requests', 'الطلبات'], ['notifications', 'الإشعارات'],
    ['notes', 'الملاحظات'], ['health', 'الصحة'], ['audit', 'التدقيق']
  ]);
  const DEFAULT_COLUMNS = Object.freeze(['number', 'name', 'gender', 'branch', 'class', 'year', 'guardian', 'phone', 'status', 'enrollment', 'balance', 'file', 'updated']);

  const text = value => String(value == null ? '' : value).trim().replace(/\s+/g, ' ');
  const same = (a, b) => a != null && b != null && String(a) === String(b);
  const clone = value => JSON.parse(JSON.stringify(value == null ? null : value));
  const rows = (db, key) => Array.isArray(db && db[key]) ? db[key] : [];
  const vrows = (db, key) => Array.isArray(db && db.v12 && db.v12[key]) ? db.v12[key] : [];
  const active = row => !!row && row.active !== false && !row.deletedAt && !row.cancelledAt && !['deleted', 'cancelled', 'ملغى', 'محذوف'].includes(String(row.status || '').toLowerCase());
  const now = () => new Date().toISOString();
  const uid = prefix => prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  const phone = value => String(value == null ? '' : value).replace(/\D/g, '');
  const normalize = value => text(value).normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g, '').replace(/\u0640/g, '').replace(/[أإآٱ]/g, 'ا').replace(/[ىۍې]/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const statusCode = value => STATUS_ALIASES[text(value).toLowerCase()] || STATUS_ALIASES[text(value)] || (text(value) || 'active');
  const statusLabel = (value, db) => {
    db = db || root.db || root.SchoolDB || null;
    const code = statusCode(value), configured = Array.isArray(db?.settings?.studentStatuses292) ? db.settings.studentStatuses292.find(row => row && row.active !== false && text(row.id) === code) : null;
    return text(configured?.label) || STATUS[code] || text(value) || STATUS.active;
  };
  const studentName = row => text(row && (row.fullName || row.name || row.studentName)) || 'طالب';
  const actorName = row => text(row && (row.name || row.fullName || row.username)) || 'مستخدم';
  const studentNumber = row => text(row && (row.studentNo || row.studentNumber || row.number || row.code || row.id));
  const enrollmentActive = row => active(row) && !['excluded', 'notcopied', 'غير منسوخ'].includes(String(row.status || '').replace(/\s/g, '').toLowerCase());

  function ensure(db, actor) {
    if (!db || typeof db !== 'object') throw Error('قاعدة بيانات المدرسة غير متاحة.');
    db.settings = db.settings || {}; db.v12 = db.v12 || {};
    for (const key of ['students', 'guardians', 'enrollments', 'studentGuardians292', 'studentLifecycle292', 'studentNotes292', 'studentHealth292', 'studentPrivacy292']) if (!Array.isArray(db[key])) db[key] = [];
    if (!Array.isArray(db.v12.operationLedger)) db.v12.operationLedger = [];
    let migrated = 0;
    const guardianPairs = new Set(db.studentGuardians292.filter(link => active(link) && link.studentId != null && link.guardianId != null).map(link => JSON.stringify([String(link.studentId), String(link.guardianId)])));
    for (const pupil of db.students) {
      if (!pupil || pupil.id == null || pupil.id === '') continue;
      if (!pupil.studentIdentityVersion292) { pupil.studentIdentityVersion292 = 1; migrated++; }
      const guardianPair = JSON.stringify([String(pupil.id), String(pupil.guardianId)]);
      if (pupil.guardianId != null && pupil.guardianId !== '' && !guardianPairs.has(guardianPair)) {
        db.studentGuardians292.push({ id: 'SG292-' + String(pupil.id) + '-' + String(pupil.guardianId), studentId: pupil.id, guardianId: pupil.guardianId, relation: pupil.guardianRelation || 'ولي أمر', isPrimary: true, canReceive: true, canCollect: true, canApprove: true, active: true, createdAt: pupil.createdAt || now(), createdBy: actor && actor.id || '' }); migrated++;
        guardianPairs.add(guardianPair);
      }
    }
    const seen = new Set();
    for (const enrollment of db.enrollments) {
      if (!enrollmentActive(enrollment)) continue;
      const key = String(enrollment.yearId || '') + '|' + String(enrollment.studentId || '');
      if (!enrollment.yearId || !enrollment.studentId) continue;
      if (seen.has(key)) throw Error('يوجد أكثر من قيد فعال للطالب نفسه في السنة نفسها: ' + key);
      seen.add(key);
    }
    db.settings.studentCenter292 = Object.assign({ version: 1, columns: DEFAULT_COLUMNS.slice(), pageSize: 50 }, db.settings.studentCenter292 || {});
    if (!Array.isArray(db.settings.studentStatuses292) || !db.settings.studentStatuses292.length) db.settings.studentStatuses292 = Object.entries(STATUS).map(([id, label]) => ({ id, label, active: true }));
    return { migrated };
  }

  function statusRows(db) {
    const configured = Array.isArray(db?.settings?.studentStatuses292) ? db.settings.studentStatuses292 : [];
    const seen = new Set(), out = [];
    for (const row of configured) { const id = text(row && row.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40), label = text(row && row.label).slice(0, 80); if (!id || !label || row.active === false || seen.has(id)) continue; seen.add(id); out.push({ id, label }); }
    for (const [id, label] of Object.entries(STATUS)) if (!seen.has(id)) out.push({ id, label });
    return out;
  }

  function currentYearId(db) { return text(db && db.settings && db.settings.academicYearId) || text(rows(db, 'years').find(row => row.active === true && !row.archived)?.id); }
  function currentEnrollment(db, studentId, yearId) {
    const target = text(yearId || currentYearId(db));
    return rows(db, 'enrollments').filter(enrollmentActive).filter(row => same(row.studentId, studentId) && (!target || same(row.yearId, target))).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))[0] || null;
  }
  function allEnrollments(db, studentId) {
    const order = new Map(rows(db, 'years').slice().sort((a, b) => String(a.start || a.name || a.id).localeCompare(String(b.start || b.name || b.id))).map((row, index) => [String(row.id), index]));
    return rows(db, 'enrollments').filter(row => same(row.studentId, studentId)).slice().sort((a, b) => (order.get(String(b.yearId)) ?? -1) - (order.get(String(a.yearId)) ?? -1));
  }
  function classOf(db, student, yearId) {
    const enrollment = currentEnrollment(db, student && student.id, yearId), id = enrollment && enrollment.classId || student && (student.classId || student.classroomId || student.gradeId);
    return rows(db, 'classes').find(row => same(row.id, id)) || null;
  }
  function branchOf(db, student, yearId) {
    const klass = classOf(db, student, yearId), id = klass && klass.branchId || student && student.branchId;
    return [...rows(db, 'branches'), ...vrows(db, 'branches250')].find(row => same(row.id, id)) || null;
  }
  function stageOf(db, klass) { const id = klass && (klass.stageId || klass.academicStageId); return rows(db, 'academicStages292').find(row => same(row.id, id)) || null; }
  function gradeOf(db, klass) { const id = klass && (klass.gradeLevelId || klass.gradeId || klass.levelId); return rows(db, 'gradeLevels292').find(row => same(row.id, id)) || null; }
  function guardianLinks(db, studentId) {
    const linked = rows(db, 'studentGuardians292').filter(row => active(row) && same(row.studentId, studentId));
    return linked.map(link => ({ link, guardian: rows(db, 'guardians').find(row => same(row.id, link.guardianId)) })).filter(item => item.guardian).sort((a, b) => Number(b.link.isPrimary === true) - Number(a.link.isPrimary === true));
  }
  // The directory/profile can display an unmigrated legacy relationship without
  // changing the school, creating records or granting additional permissions.
  function displayGuardianLinks730(db, student, linked, guardianIndex) {
    const list=linked||guardianLinks(db,student?.id),id=student?.guardianId;
    if(id==null||id===''||list.some(item=>same(item.link.guardianId,id)))return list;
    const guardian=guardianIndex?guardianIndex.get(String(id)):rows(db,'guardians').find(row=>same(row.id,id));
    if(!guardian)return list;
    return [...list,{link:{guardianId:id,relation:student.guardianRelation||'ولي أمر',isPrimary:true,canReceive:true,canCollect:true,canApprove:true,active:true},guardian}].sort((a,b)=>Number(b.link.isPrimary===true)-Number(a.link.isPrimary===true));
  }
  function primaryGuardian(db, student) { return guardianLinks(db, student && student.id)[0]?.guardian || rows(db, 'guardians').find(row => same(row.id, student && (student.guardianId || student.parentId))) || null; }
  function guardianRelationIssues(db) {
    const studentRows = rows(db, 'students'), guardianRows = rows(db, 'guardians'), links = rows(db, 'studentGuardians292').filter(active);
    const students = new Map(studentRows.filter(row => row && row.id != null).map(row => [text(row.id), row]));
    const guardians = new Map(guardianRows.filter(row => active(row) && row.id != null).map(row => [text(row.id), row]));
    const classes = new Map(rows(db, 'classes').filter(row => row && row.id != null).map(row => [text(row.id), row]));
    const issues = [], pairs = new Map(), byStudent = new Map();
    const describe = (studentId, guardianId) => {
      const student = students.get(studentId), guardian = guardians.get(guardianId), klass = classes.get(text(student?.classId || student?.classroomId || student?.gradeId));
      return { studentId, studentName: studentName(student), studentNo: studentNumber(student), className: text(klass?.name), guardianId, guardianName: text(guardian?.fullName || guardian?.name) || 'ولي أمر غير موجود', guardianPhone: text(guardian?.phone || guardian?.mobile) };
    };
    for (let index = 0; index < links.length; index++) {
      const link = links[index], studentId = text(link.studentId), guardianId = text(link.guardianId), linkId = text(link.id) || 'LINK-' + index;
      if (!link.id || !studentId || !guardianId || !students.has(studentId) || !guardians.has(guardianId)) {
        const item = describe(studentId, guardianId);
        issues.push({ ...item, id: 'orphan:' + linkId, type: 'orphan', title: 'رابط يتيم', linkIds: [linkId], count: 1, canAutoResolve: true, reason: !students.has(studentId) ? 'الطالب غير موجود أو محذوف' : !guardians.has(guardianId) ? 'ولي الأمر غير موجود أو مؤرشف' : 'معرف الرابط ناقص' });
        continue;
      }
      const key = studentId + '|' + guardianId, pair = pairs.get(key) || [];
      pair.push(link); pairs.set(key, pair);
      const studentLinks = byStudent.get(studentId) || [];
      studentLinks.push(link); byStudent.set(studentId, studentLinks);
    }
    for (const [key, pair] of pairs) if (pair.length > 1) {
      const [studentId, guardianId] = key.split('|'), item = describe(studentId, guardianId);
      issues.push({ ...item, id: 'duplicate:' + key, type: 'duplicate', title: 'تكرر ربط ولي الأمر بالطالب', linkIds: pair.map(row => text(row.id)).filter(Boolean), count: pair.length, canAutoResolve: true, reason: 'يوجد ' + pair.length + ' روابط نشطة للطالب وولي الأمر نفسيهما' });
    }
    for (const [studentId, studentLinks] of byStudent) {
      const primary = studentLinks.filter(row => row.isPrimary === true);
      if (primary.length > 1) {
        const guardianId = text(students.get(studentId)?.guardianId) || text(primary[0]?.guardianId), item = describe(studentId, guardianId);
        issues.push({ ...item, id: 'multiple-primary:' + studentId, type: 'multiple_primary', title: 'أكثر من ولي أمر رئيسي', linkIds: primary.map(row => text(row.id)).filter(Boolean), guardianChoices: studentLinks.map(row => { const guardian = guardians.get(text(row.guardianId)); return { guardianId: text(row.guardianId), guardianName: text(guardian?.fullName || guardian?.name), guardianPhone: text(guardian?.phone || guardian?.mobile) }; }), count: primary.length, canAutoResolve: true, reason: 'الطالب مرتبط بأكثر من ولي أمر محدد كرئيسي' });
      }
      const requested = text(students.get(studentId)?.guardianId || students.get(studentId)?.parentId), primaryLink = primary[0];
      if (requested && guardians.has(requested) && primaryLink && !same(primaryLink.guardianId, requested)) {
        const item = describe(studentId, requested);
        issues.push({ ...item, id: 'primary-mismatch:' + studentId, type: 'primary_mismatch', title: 'ولي الأمر الرئيسي غير متطابق', linkIds: [text(primaryLink.id)].filter(Boolean), guardianChoices: studentLinks.map(row => { const guardian = guardians.get(text(row.guardianId)); return { guardianId: text(row.guardianId), guardianName: text(guardian?.fullName || guardian?.name), guardianPhone: text(guardian?.phone || guardian?.mobile) }; }), count: 1, canAutoResolve: true, reason: 'ولي الأمر في ملف الطالب يختلف عن الرابط المحدد كرئيسي' });
      }
    }
    return issues.sort((a, b) => String(a.studentName).localeCompare(String(b.studentName), 'ar') || String(a.type).localeCompare(String(b.type)));
  }
  function resolveGuardianRelationIssue(db, actor, issueId, choice) {
    const issue = guardianRelationIssues(db).find(row => row.id === issueId);
    if (!issue) return { changed: false, remaining: guardianRelationIssues(db) };
    const stamp = now(), actorId = actor && actor.id || '', links = rows(db, 'studentGuardians292');
    const retire = row => Object.assign(row, { active: false, deletedAt: stamp, endedAt: stamp, endReason: 'حل مشكلة ربط ولي الأمر من شاشة المعالجة', repairReason: issue.title, repairedAt: stamp, repairedBy: actorId });
    if (issue.type === 'orphan') {
      const row = links.find(link => (text(link.id) || 'LINK-' + links.indexOf(link)) === issue.linkIds[0]); if (row) retire(row);
    } else if (issue.type === 'duplicate') {
      const matches = links.filter(row => active(row) && same(row.studentId, issue.studentId) && same(row.guardianId, issue.guardianId));
      const keep = matches.find(row => same(row.id, choice?.keepLinkId)) || matches[0];
      for (const row of matches) if (row !== keep) { for (const permission of ['canReceive', 'canCollect', 'canApprove', 'canRegister', 'canPay', 'canRequestChanges']) keep[permission] = keep[permission] === true || row[permission] === true; keep.isPrimary = keep.isPrimary === true || row.isPrimary === true; retire(row); row.mergedIntoLinkId = keep.id || ''; }
    } else {
      const studentLinks = links.filter(row => active(row) && same(row.studentId, issue.studentId));
      const requested = text(choice?.guardianId || rows(db, 'students').find(row => same(row.id, issue.studentId))?.guardianId || studentLinks[0]?.guardianId);
      for (const row of studentLinks) { row.isPrimary = same(row.guardianId, requested); row.repairedAt = stamp; row.repairedBy = actorId; }
      const student = rows(db, 'students').find(row => same(row.id, issue.studentId)), guardian = rows(db, 'guardians').find(row => active(row) && same(row.id, requested));
      if (student && guardian) Object.assign(student, { guardianId: guardian.id, guardianName: text(guardian.fullName || guardian.name), guardianPhone: text(guardian.phone || guardian.mobile), updatedAt: stamp, updatedBy: actorId });
    }
    db.v12 = db.v12 || {}; db.v12.guardianIssueResolutions292 = Array.isArray(db.v12.guardianIssueResolutions292) ? db.v12.guardianIssueResolutions292 : [];
    db.v12.guardianIssueResolutions292.push({ id: uid('GIR292'), issueId, type: issue.type, studentId: issue.studentId, guardianId: choice?.guardianId || issue.guardianId || '', at: stamp, actorId, actorName: actorName(actor) });
    db.v12.guardianIssueResolutions292 = db.v12.guardianIssueResolutions292.slice(-500);
    return { changed: true, issue, remaining: guardianRelationIssues(db) };
  }
  function repairGuardianRelations(db, actor) {
    if (!db || typeof db !== 'object') throw Error('قاعدة بيانات المدرسة غير متاحة.');
    db.v12 = db.v12 || {};
    for (const key of ['students', 'guardians', 'studentGuardians292', 'guardianLinks']) if (!Array.isArray(db[key])) db[key] = [];
    const stamp = now(), students = new Map(rows(db, 'students').filter(row => row && row.id != null).map(row => [String(row.id), row])), guardians = new Map(rows(db, 'guardians').filter(row => active(row) && row.id != null).map(row => [String(row.id), row]));
    let archived = 0, merged = 0, created = 0, primaryFixed = 0, studentsFixed = 0;
    const retire = (row, reason, mergedIntoLinkId) => {
      if (!active(row)) return;
      Object.assign(row, { active: false, deletedAt: stamp, endedAt: stamp, endReason: reason, repairReason: reason, repairedAt: stamp, repairedBy: actor && actor.id || '' });
      if (mergedIntoLinkId) row.mergedIntoLinkId = mergedIntoLinkId;
      archived++;
    };
    const canonical = new Map();
    for (const row of db.studentGuardians292) {
      if (!active(row)) continue;
      const studentId = text(row.studentId), guardianId = text(row.guardianId), key = studentId + '|' + guardianId;
      if (!studentId || !guardianId || !students.has(studentId) || !guardians.has(guardianId)) { retire(row, 'أُرشف رابط ولي أمر يتيم محليًا قبل المزامنة.'); continue; }
      const keep = canonical.get(key);
      if (!keep) { canonical.set(key, row); continue; }
      for (const permission of ['canReceive', 'canCollect', 'canApprove', 'canRegister', 'canPay', 'canRequestChanges']) keep[permission] = keep[permission] === true || row[permission] === true;
      keep.isPrimary = keep.isPrimary === true || row.isPrimary === true;
      retire(row, 'أُرشف رابط ولي أمر مكرر محليًا قبل المزامنة.', keep.id); merged++;
    }
    for (const row of db.guardianLinks) {
      if (!active(row)) continue;
      const studentId = text(row.studentId), guardianId = text(row.guardianId), key = studentId + '|' + guardianId;
      if (!studentId || !guardianId || !students.has(studentId) || !guardians.has(guardianId)) { retire(row, 'أُرشف رابط ولي أمر قديم يتيم محليًا قبل المزامنة.'); continue; }
      if (!canonical.has(key)) {
        const link = { id: uid('SG292'), studentId, guardianId, relation: text(row.relation || row.relationship) || 'ولي أمر', isPrimary: row.isPrimary === true || same(students.get(studentId)?.guardianId, guardianId), canReceive: row.canReceive !== false, canCollect: row.canCollect !== false, canApprove: row.canApprove !== false, canRegister: row.canRegister !== false, canPay: row.canPay !== false, canRequestChanges: row.canRequestChanges !== false, active: true, createdAt: row.createdAt || stamp, createdBy: row.createdBy || actor && actor.id || '', migratedFromGuardianLinkId: row.id || '' };
        db.studentGuardians292.push(link); canonical.set(key, link); created++;
      }
      retire(row, 'نُقل الرابط القديم إلى سجل أولياء الأمور الموحد.', canonical.get(key)?.id);
    }
    // Index the final canonical links once, after legacy migration and retirement.
    // Preserve insertion order and the original exact String-ID comparison.
    const linksByStudent643 = new Map();
    for (const row of canonical.values()) {
      if (!active(row) || row.studentId == null) continue;
      const id = String(row.studentId);
      let list = linksByStudent643.get(id);
      if (!list) linksByStudent643.set(id, list = []);
      list.push(row);
    }
    for (const [studentId, student] of students) {
      const linked = linksByStudent643.get(studentId) || [];
      const requested = text(student.guardianId || student.parentId), requestedValid = requested && guardians.has(requested);
      let primary = requestedValid ? linked.find(row => same(row.guardianId, requested)) : null;
      primary = primary || linked.find(row => row.isPrimary === true) || linked[0] || null;
      for (const row of linked) { const next = !!primary && same(row.id, primary.id); if (row.isPrimary !== next) { row.isPrimary = next; row.repairedAt = stamp; row.repairedBy = actor && actor.id || ''; primaryFixed++; } }
      if (primary) {
        const guardian = guardians.get(String(primary.guardianId));
        if (!same(student.guardianId, primary.guardianId) || text(student.guardianName) !== text(guardian?.fullName || guardian?.name) || text(student.guardianPhone) !== text(guardian?.phone || guardian?.mobile)) {
          student.guardianId = primary.guardianId; student.guardianName = text(guardian?.fullName || guardian?.name); student.guardianPhone = text(guardian?.phone || guardian?.mobile); student.updatedAt = stamp; student.updatedBy = actor && actor.id || ''; studentsFixed++;
        }
      } else if (requested && !requestedValid) {
        for (const key of ['guardianId', 'parentId', 'guardianName', 'parentName', 'guardianPhone', 'parentPhone']) if (student[key] != null && student[key] !== '') student[key] = '';
        student.updatedAt = stamp; student.updatedBy = actor && actor.id || ''; studentsFixed++;
      }
    }
    const changed = archived + created + primaryFixed + studentsFixed > 0;
    if (changed) {
      if (!Array.isArray(db.v12.guardianLinkRepairs292)) db.v12.guardianLinkRepairs292 = [];
      db.v12.guardianLinkRepairs292.push({ id: uid('GLR292'), at: stamp, actorId: actor && actor.id || '', actorName: actorName(actor), archived, merged, created, primaryFixed, studentsFixed });
      db.v12.guardianLinkRepairs292 = db.v12.guardianLinkRepairs292.slice(-200);
    }
    return { changed, archived, merged, created, primaryFixed, studentsFixed };
  }
  function balance(db, studentId, yearId) {
    if (root.SchoolPortalCore?.studentAccount) return root.SchoolPortalCore.studentAccount(db,studentId,yearId||currentYearId(db)).remaining;
    const invoices = rows(db, 'invoices').filter(row => active(row) && same(row.studentId, studentId) && (!yearId || !row.yearId || same(row.yearId, yearId)));
    return invoices.reduce((sum, row) => sum + Math.max(0, Number(row.total ?? row.grandTotal ?? row.netTotal ?? row.amount ?? 0) - Number(row.paid ?? row.paidAmount ?? 0)), 0);
  }
  function attachmentState(db, studentId) {
    const core = root.SchoolStudentAttachments292, state = core?.completeness?.(db, studentId);
    if (core && typeof core.missingRequired === 'function') {
      const missing = state ? state.missing : core.missingRequired(db, studentId); if (missing.length) return { code: 'missing', label: 'ناقص (' + missing.length + ')', missing };
    }
    const list = state ? state.records : rows(db, 'studentAttachments292').filter(row => same(row.studentId, studentId) && row.current !== false && !row.deletedAt);
    if (list.some(row => ['new', 'pending_review', 'rejected', 'needs_update'].includes(core?.effectiveStatus?.(row) || row.status))) return { code: 'review', label: 'يحتاج مراجعة', missing: [] };
    return { code: list.length ? 'complete' : 'empty', label: list.length ? 'مكتمل' : 'لا توجد مرفقات', missing: [] };
  }

  function permission(db, user, action, student) {
    if (!user) return false;
    const permissions = root.SchoolRolePermissions292Core, workspace = root.SchoolWorkspaceCore;
    if (permissions?.isSystemAdmin?.(user) || workspace?.admin?.(user)) return true;
    if (action === 'finance' || action === 'financeAdd') {
      const financeAction = action === 'financeAdd' ? 'add' : 'view';
      if (permissions?.can) return permissions.can(db, user, 'finance', financeAction, student ? { record: student, module: 'finance', dataType: 'financial' } : undefined);
      const financeRule = user.roleTemplatePermissions?.finance || user.permissionsV1393T?.finance || user.v12Permissions?.finance || user.officePermissions?.finance || {};
      return financeRule === true || financeRule[financeAction] === true;
    }
    const map = { view: 'view', add: 'add', edit: 'edit', status: 'edit', guardian: 'edit', archive: 'delete', print: 'print', export: 'export', sensitive: 'edit', merge: 'delete' };
    if (permissions?.can) {
      const context = student ? { record: student, module: 'students', dataType: 'personnel' } : undefined;
      if (permissions.can(db, user, 'students', map[action] || action, context)) return true;
      const erp = root.SchoolErpCore;
      if (erp?.role?.(user) !== 'archivist' || !['view','print','export'].includes(action) || !erp.can(db, user, 'students', action)) return false;
      if (!student) return true;
      const branch = permissions.recordBranch(db, student);
      return (!text(user.branchId) || !branch || same(user.branchId, branch)) && permissions.recordAllowed(db, user, student, { module: 'students', dataType: 'personnel' });
    }
    const rule = user.roleTemplatePermissions?.students || user.permissionsV1393T?.students || user.v12Permissions?.students || {};
    return rule[map[action] || action] === true;
  }
  function visibleStudents(db, user) {
    if (!user) return [];
    if (root.SchoolRolePermissions292Core?.isSystemAdmin?.(user) || root.SchoolWorkspaceCore?.admin?.(user)) return rows(db, 'students');
    return rows(db, 'students').filter(student => permission(db, user, 'view', student));
  }

  function requestRows(db) { return [...vrows(db, 'registrationRequests'), ...vrows(db, 'dataRequests'), ...rows(db, 'dataRequests')]; }
  // One-build indexes: no school data is cached across edits or year changes.
  function searchLookups(db, yearId, includeSearch = true) {
    const firstById = list => { const map = new Map(); for (const row of list) if (row && row.id != null && !map.has(String(row.id))) map.set(String(row.id), row); return map; };
    const group = (list, key) => { const map = new Map(); for (const row of list) { const id = key(row); if (id == null) continue; const k = String(id), bucket = map.get(k) || []; bucket.push(row); map.set(k, bucket); } return map; };
    const target = text(yearId || currentYearId(db)), enrollments = group(rows(db, 'enrollments').filter(row => enrollmentActive(row) && (!target || same(row.yearId, target))), row => row.studentId);
    for (const [id, list] of enrollments) enrollments.set(id, list.slice().sort((a,b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))[0]);
    const guardians = firstById(rows(db, 'guardians')), links = group(rows(db, 'studentGuardians292').filter(active), row => row.studentId);
    for (const [id, list] of links) links.set(id, list.map(link => ({ link, guardian: link.guardianId == null ? null : guardians.get(String(link.guardianId)) })).filter(item => item.guardian).sort((a,b) => Number(b.link.isPrimary === true) - Number(a.link.isPrimary === true)));
    return { enrollments, links, guardians, classes: firstById(rows(db,'classes')), branches: firstById([...rows(db,'branches'),...vrows(db,'branches250')]), stages: firstById(rows(db,'academicStages292')), grades: firstById(rows(db,'gradeLevels292')), requests: includeSearch ? group(requestRows(db), row => row.studentId || row.targetId) : new Map(), seats: includeSearch ? group(rows(db,'examSeats'), row => row.studentId) : new Map() };
  }
  function searchDocuments(db, student, yearId, lookup, includeSearch = true) {
    const get = (map, key) => key == null ? null : map.get(String(key)) || null;
    const enrollment = lookup ? get(lookup.enrollments, student.id) : currentEnrollment(db, student.id, yearId);
    const classId = enrollment?.classId || student.classId || student.classroomId || student.gradeId;
    const klass = lookup ? get(lookup.classes, classId) : classOf(db, student, yearId);
    const branch = lookup ? get(lookup.branches, klass?.branchId || student.branchId) : branchOf(db, student, yearId);
    const stage = lookup ? get(lookup.stages, klass?.stageId || klass?.academicStageId) : stageOf(db, klass);
    const grade = lookup ? get(lookup.grades, klass?.gradeLevelId || klass?.gradeId || klass?.levelId) : gradeOf(db, klass);
    const guardians = displayGuardianLinks730(db,student,lookup ? get(lookup.links, student.id) || [] : undefined,lookup?.guardians);
    if (!includeSearch) return { student, enrollment, klass, branch, stage, grade, guardians };
    const requests = lookup ? get(lookup.requests, student.id) || [] : requestRows(db).filter(row => same(row.studentId || row.targetId, student.id));
    const seats = lookup ? get(lookup.seats, student.id) || [] : rows(db, 'examSeats').filter(row => same(row.studentId, student.id));
    const fields = [studentName(student), student.firstName, student.secondName, student.thirdName, student.familyName, studentNumber(student), student.nationalId, student.studentNationalId, student.identityNo, student.birthCertificateNo, student.phone, student.mobile, student.guardianName, student.guardianPhone, student.status, statusLabel(student.status, db), klass?.name, branch?.name, stage?.name, grade?.name, enrollment?.status, enrollment?.registrationNo, enrollment?.seatNo, rows(db, 'years').find(row => same(row.id, enrollment?.yearId))?.name];
    for (const item of guardians) fields.push(item.guardian.name, item.guardian.fullName, item.guardian.phone, item.guardian.mobile, item.guardian.nationalId, item.link.relation);
    for (const row of requests) fields.push(row.id, row.number, row.registrationNo, row.status);
    for (const row of seats) fields.push(row.number, row.seatNo);
    return { student, enrollment, klass, branch, stage, grade, guardians, normalized: normalize(fields.filter(Boolean).join(' ')) };
  }
  // A queried page has already been filtered. It needs visible labels and
  // relationships only, not a second school-wide admission/seat search index.
  function displayDocuments730(db, students, yearId) {
    const lookup = searchLookups(db, yearId, false);
    return students.map(student => searchDocuments(db, student, yearId, lookup, false));
  }
  function createSearchIndex(db, students, yearId) {
    const lookup = searchLookups(db, yearId);
    const docs = (students || rows(db, 'students')).map(student => searchDocuments(db, student, yearId, lookup)), prefixes = new Map();
    docs.forEach((doc, index) => { const tokens = [...new Set(doc.normalized.split(' ').filter(Boolean))]; doc.tokens = tokens; for (const token of tokens) for (let size = 1; size <= Math.min(5, token.length); size++) { const key = token.slice(0, size); const list = prefixes.get(key) || []; if (list[list.length - 1] !== index) list.push(index); prefixes.set(key, list); } });
    function find(query, filters, limit) {
      const q = normalize(query), terms = q.split(' ').filter(Boolean), seed = terms.length ? (prefixes.get(terms[0].slice(0, Math.min(5, terms[0].length))) || []) : docs.map((_, index) => index), out = [];
      // Group current rows only when a candidate needs these filters. Later
      // searches, including on the same index after a sync, see current data.
      const groups = new Map();
      function recordsFor(collection, studentId) {
        if (!groups.has(collection)) {
          const byStudent = new Map();
          for (const row of rows(db, collection)) {
            if (row?.studentId == null) continue;
            const id = String(row.studentId);
            if (!byStudent.has(id)) byStudent.set(id, []);
            byStudent.get(id).push(row);
          }
          groups.set(collection, byStudent);
        }
        return groups.get(collection).get(String(studentId)) || [];
      }
      for (const index of seed) {
        const doc = docs[index], s = doc.student, e = doc.enrollment;
        if (terms.length && !terms.every(term => doc.normalized.includes(term))) continue;
        if (filters?.branchId && !same(doc.branch?.id, filters.branchId)) continue;
        if (filters?.stageId && !same(doc.stage?.id, filters.stageId)) continue;
        if (filters?.gradeId && !same(doc.grade?.id, filters.gradeId)) continue;
        if (filters?.classId && !same(doc.klass?.id, filters.classId)) continue;
        if (filters?.status && statusCode(s.status) !== statusCode(filters.status)) continue;
        if (filters?.gender && text(s.gender || s.sex) !== text(filters.gender)) continue;
        if (filters?.enrollment === 'enrolled' && !e) continue;
        if (filters?.enrollment === 'not_enrolled' && e) continue;
        if (filters?.enrollment === 'archived' && !s.archivedAt && statusCode(s.status) !== 'archived') continue;
        if (filters?.guardian === 'missing' && (doc.guardians.length || s.guardianId)) continue;
        if (filters?.result) {
          const view = { __proto__: db, certificates: recordsFor('certificates', s.id), enrollments: recordsFor('enrollments', s.id) };
          if (annualResult(view, s.id, filters.yearId) !== filters.result) continue;
        }
        if (filters?.file) {
          const view = { __proto__: db, students: [s], studentAttachments292: recordsFor('studentAttachments292', s.id) };
          if (attachmentState(view, s.id).code !== filters.file) continue;
        }
        out.push(doc); if (limit && out.length >= limit) break;
      }
      return out;
    }
    return { size: docs.length, docs, find };
  }

  function annualResult(db, studentId, yearId) {
    const certificate = rows(db, 'certificates').filter(row => same(row.studentId, studentId) && (!yearId || same(row.yearId, yearId)) && row.active !== false && !row.withdrawn && !row.cancelledAt).sort((a, b) => String(b.issuedAt || b.publishedAt || '').localeCompare(String(a.issuedAt || a.publishedAt || '')))[0];
    const enrollment = currentEnrollment(db, studentId, yearId), value = certificate?.result || enrollment?.resultStatus || enrollment?.annualResult || enrollment?.finalResult || '';
    return statusCode(value);
  }
  function metrics(db, students, yearId) {
    const list = students || rows(db, 'students'), today = new Date().toISOString().slice(0, 10), current = text(yearId || currentYearId(db)), enrollments = rows(db, 'enrollments').filter(enrollmentActive).filter(row => !current || same(row.yearId, current)), enrolled = new Set(enrollments.map(row => String(row.studentId))), statuses = {};
    for (const key of Object.keys(STATUS)) statuses[key] = 0;
    for (const student of list) statuses[statusCode(student.status)] = (statuses[statusCode(student.status)] || 0) + 1;
    let passed = 0, failed = 0; for (const student of list) { const result = annualResult(db, student.id, current); if (result === 'passed') passed++; if (result === 'failed') failed++; }
    const pendingRequests = requestRows(db).filter(row => ['pending', 'new', 'قيد المراجعة', 'جديد'].includes(String(row.status || '').toLowerCase())).length;
    const attendance = rows(db, 'attendance').filter(row => row.date === today), absent = attendance.filter(row => /غائب|absent/i.test(String(row.status || ''))).length, late = attendance.filter(row => /متأخر|late/i.test(String(row.status || ''))).length;
    const attachments = list.map(student => attachmentState(db, student.id));
    return { total: list.length, active: statuses.active || 0, enrolled: list.filter(student => enrolled.has(String(student.id))).length, notEnrolled: list.filter(student => !enrolled.has(String(student.id)) && !['withdrawn', 'graduated', 'archived'].includes(statusCode(student.status))).length, passed, failed, transferred: statuses.transferred || 0, withdrawn: statuses.withdrawn || 0, suspended: statuses.suspended || 0, graduated: statuses.graduated || 0, archived: statuses.archived || 0, noGuardian: list.filter(student => guardianLinks(db, student.id).length === 0 && !student.guardianId).length, missingFiles: attachments.filter(row => row.code === 'missing' || row.code === 'empty').length, filesReview: attachments.filter(row => row.code === 'review').length, pendingRequests, balances: list.reduce((sum, student) => sum + balance(db, student.id, current), 0), absent, late };
  }

  // Reuse existing result/attachment/finance semantics against indexed per-student views.
  // This avoids rescanning all school transactions for each KPI student.
  function metricViews336(db) {
    const rootKeys=['enrollments','certificates','studentAttachments292','studentGuardians292','guardianLinks','invoices','payments','financialVouchers','openingBalances','studentCreditApplications326'];
    const nestedKeys=['partyOpeningBalances','openingBalances','studentCreditApplications326'];
    const index=(source)=>{const map=new Map(),general=[];for(const row of source){const id=row.studentId??(row.partyType==='student'?row.partyId:null);if(id==null)general.push(row);else{const key=String(id),list=map.get(key)||[];list.push(row);map.set(key,list);}}return {map,general};};
    const roots=new Map(rootKeys.map(key=>[key,index(rows(db,key))])),nested=new Map(nestedKeys.map(key=>[key,index(rows(db.v12,key))])),guardians=new Map(rows(db,'guardians').map(row=>[String(row.id),row]));
    // Validate manual journals against the complete school once per render.
    // The projection belongs only to these read views, never the saved database.
    const adjustments=root.SchoolFinancialYear326?.studentAdjustments?index(root.SchoolFinancialYear326.studentAdjustments(db)):null;
    return student=>{const id=String(student.id),view={...db,students:[student],v12:{...db.v12}};for(const[key,{map,general}]of roots)view[key]=general.concat(map.get(id)||[]);for(const[key,{map,general}]of nested)view.v12[key]=general.concat(map.get(id)||[]);if(adjustments){view.settings={...db.settings,studentAdjustmentsProjected326:true};view.v12.studentAdjustments326=adjustments.general.concat(adjustments.map.get(id)||[]);}const ids=new Set([String(student.guardianId||''),...view.studentGuardians292.map(row=>String(row.guardianId))]);view.guardians=[...ids].map(id=>guardians.get(id)).filter(Boolean);return view;};
  }
  function metricScan403(db, students, yearId) {
    const list=students||rows(db,'students'),viewOf=metricViews336(db),current=text(yearId||currentYearId(db)),today=new Date().toISOString().slice(0,10),ids=new Set(list.map(s=>String(s.id))),enrolled=new Set(rows(db,'enrollments').filter(enrollmentActive).filter(r=>!current||same(r.yearId,current)).map(r=>String(r.studentId))),statuses={};
    const m={total:list.length,active:0,enrolled:0,notEnrolled:0,passed:0,failed:0,transferred:0,withdrawn:0,suspended:0,graduated:0,archived:0,noGuardian:0,missingFiles:0,filesReview:0,pendingRequests:requestRows(db).filter(r=>['pending','new','قيد المراجعة','جديد'].includes(String(r.status||'').toLowerCase())).length,balances:0,absent:0,late:0};
    const add=student=>{const view=viewOf(student),status=statusCode(student.status),result=annualResult(view,student.id,current),file=attachmentState(view,student.id);statuses[status]=(statuses[status]||0)+1;if(enrolled.has(String(student.id)))m.enrolled++;else if(!['withdrawn','graduated','archived'].includes(status))m.notEnrolled++;if(result==='passed')m.passed++;if(result==='failed')m.failed++;if(!guardianLinks(view,student.id).length&&!student.guardianId)m.noGuardian++;if(['missing','empty'].includes(file.code))m.missingFiles++;if(file.code==='review')m.filesReview++;m.balances+=balance(view,student.id,current);};
    const finish=()=>{for(const key of ['active','transferred','withdrawn','suspended','graduated','archived'])m[key]=statuses[key]||0;
      for(const row of rows(db,'attendance'))if(row.date===today&&ids.has(String(row.studentId))&&(!row.yearId||same(row.yearId,current))){if(/غائب|absent/i.test(String(row.status||'')))m.absent++;if(/متأخر|late/i.test(String(row.status||'')))m.late++;}return m;};
    return {list,add,finish};
  }
  function metrics336(db, students, yearId) {const scan=metricScan403(db,students,yearId);for(const student of scan.list)scan.add(student);return scan.finish();}
  // Display only. The caller guards workspace, account, year and local edits.
  // Keep the financial calculation unchanged and publish only a complete result.
  async function metricsAsync403(db,students,yearId,current=()=>true,yieldUi=()=>new Promise(resolve=>setTimeout(resolve,0))){
    await yieldUi();if(!current())return null;
    const scan=metricScan403(db,students,yearId);
    for(let offset=0;offset<scan.list.length;){const began=Date.now(),end=Math.min(scan.list.length,offset+32);do{scan.add(scan.list[offset++]);}while(offset<end&&Date.now()-began<6);await yieldUi();if(!current())return null;}
    return current()?scan.finish():null;
  }
  function audit(db, actor, action, studentId, before, after, reason) {
    ensure(db); const stamp = now(), entry = { id: uid('STU-AUDIT292'), operationId: uid('STU-OP292'), table: 'students', recordId: studentId, studentId, kind: 'studentManagement292', action, userId: actor && actor.id || '', userName: actorName(actor), at: stamp, reason: text(reason), before: clone(before), after: clone(after) };
    db.v12.operationLedger.push(entry); return entry;
  }
  function validateIdentity(db, candidate, excludeId) {
    const identity = root.SchoolStudentIdentityCore;
    if (identity?.findExisting) {
      const match = identity.findExisting(db, candidate, { excludeId, allowNameOnly: false });
      if (match.ambiguous || match.student) throw Error('يوجد ملف طالب مطابق للهوية الدائمة. افتح الملف الموجود أو راجع التطابق قبل الحفظ.');
    } else {
      const no = normalize(studentNumber(candidate)), national = normalize(candidate.nationalId || candidate.studentNationalId || candidate.identityNo);
      if (rows(db, 'students').some(row => !same(row.id, excludeId) && (no && normalize(studentNumber(row)) === no || national && normalize(row.nationalId || row.studentNationalId || row.identityNo) === national))) throw Error('رقم الطالب أو رقم الهوية مستخدم في ملف آخر.');
    }
  }
  function enrollmentClass403(db,actor,input){
    const yearId=text(input.yearId||currentYearId(db)),student=rows(db,'students').find(s=>same(s.id,input.studentId)),gender=input.gender||input.sex||student?.gender||student?.sex||'ذكر';
    const G=typeof module==='object'&&module.exports?require('./release257-gender.js'):root.SchoolGenderClasses257;
    if(typeof G?.resolve!=='function')throw Error('خدمة توزيع الطلاب حسب الجنس غير متاحة.');
    const chosenId=G.resolve(db,input.classId,gender,{actor,yearId}),chosen=rows(db,'classes').find(c=>same(c.id,chosenId));
    if(!same(yearId,currentYearId(db)))return chosen.id;
    const registration=typeof module==='object'&&module.exports?require('./online-registration-core.js'):root.SchoolOnlineRegistration;
    const allocated=registration.allocateClass403(db,registration.period(db,yearId),chosen,{management:true,actor,gender});
    if(!same(G.resolve(db,allocated.id,gender,{actor,yearId}),allocated.id))throw Error('الشعبة المتاحة لا تطابق سياسة الطلاب.');
    return allocated.id;
  }
  function createStudent(db, actor, input) {
    ensure(db, actor); const source = {...input};if(text(source.guardianEmail) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(source.guardianEmail))) throw Error('البريد الإلكتروني لولي الأمر غير صالح.');if(source.yearId&&source.classId)source.classId=enrollmentClass403(db,actor,source);const fullName = text(source.fullName || source.name); if (!fullName) throw Error('اسم الطالب مطلوب.');
    const numericIds = rows(db, 'students').map(row => Number(row.id)).filter(Number.isFinite), id = source.id != null && source.id !== '' ? source.id : (numericIds.length ? Math.max(...numericIds) + 1 : 1), generated = root.SchoolErpCore?.nextStudentNumber?.(db) || ((text(db.settings.studentNumberPrefix) || 'ST') + String(id).padStart(Number(db.settings.studentNumberDigits) || 5, '0')), code = text(source.studentNo || source.studentNumber || source.code) || generated;
    if (rows(db, 'students').some(row => same(row.id, id))) throw Error('StudentId مستخدم مسبقًا.');
    const student = { id, studentNo: code, code, fullName, name: fullName, englishName: text(source.englishName), firstName: text(source.firstName), secondName: text(source.secondName), thirdName: text(source.thirdName), familyName: text(source.familyName), gender: text(source.gender || source.sex) || 'ذكر', birthDate: text(source.birthDate || source.dateOfBirth), birthPlace: text(source.birthPlace), nationality: text(source.nationality), nationalId: text(source.nationalId || source.studentNationalId || source.identityNo), identityType: text(source.identityType), identityIssueDate: text(source.identityIssueDate), identityIssuePlace: text(source.identityIssuePlace), birthCertificateNo: text(source.birthCertificateNo), phone: text(source.phone), additionalPhone: text(source.additionalPhone), email: text(source.email), address: text(source.address || source.addressDetails), street: text(source.street), previousSchool: text(source.previousSchool), previousGrade: text(source.previousGrade), guardianPhone: text(source.guardianPhone), joinDate: text(source.joinDate) || now().slice(0, 10), status: 'active', active: true, studentIdentityVersion292: 1, createdAt: now(), createdBy: actor && actor.id || '', updatedAt: now(), updatedBy: actor && actor.id || '' };
    if (Object.hasOwn(source, 'photo')) student.photo = checkedPortrait(source.photo);
    validateIdentity(db, student, ''); db.students.push(student); audit(db, actor, 'create', student.id, null, profileAudit(student), source.reason || 'إنشاء ملف طالب');
    const explicitGuardian = source.guardianId || source.guardianName || source.guardianPhone || source.guardianNationalId;
    const generatedGuardian = root.SchoolGuardianProvision292?.guardianData?.(Object.assign({}, student, {
      guardianName: source.guardianName,
      guardianPhone: source.guardianPhone,
      guardianRelation: source.guardianRelation
    })) || (() => {
      const parts = fullName.split(' ').filter(Boolean), derived = parts.length > 1 ? parts.slice(1).join(' ') : 'ولي أمر ' + fullName;
      return { name: derived, phone: text(source.guardianPhone), relation: text(source.guardianRelation) || 'أب', key: 'student:' + String(student.id) };
    })();
    linkGuardian(db, actor, student.id, {
      guardianId: source.guardianId,
      name: text(source.guardianName) || generatedGuardian.name,
      phone: text(source.guardianPhone) || generatedGuardian.phone,
      nationalId: source.guardianNationalId,
      email: text(source.guardianEmail),
      preserveExistingEmail621: true,
      relation: text(source.guardianRelation) || generatedGuardian.relation || 'أب',
      provisionKey: explicitGuardian ? '' : generatedGuardian.key,
      autoFromStudent: !explicitGuardian,
      sourceStudentId: student.id,
      allowNameMatch: !!explicitGuardian,
      isPrimary: true,
      reason: explicitGuardian ? 'ربط ولي الأمر عند التسجيل' : 'توليد ولي الأمر تلقائيًا عند تسجيل الطالب'
    });
    if (source.yearId && source.classId) createEnrollment(db, actor, { studentId: student.id, yearId: source.yearId, classId: source.classId, branchId: source.branchId, registrationType: source.registrationType || 'new', registrationNo: source.registrationNo, seatNo: source.seatNo, previousGrade: source.previousGrade, previousSchool: source.previousSchool, sourceRequestId: source.sourceRequestId, reason: source.reason || 'التسجيل الأول' });
    return student;
  }
  function validateProfileInput512(db, actor, student, candidate, patch) {
    const changed = key => Object.hasOwn(patch || {}, key) && text(candidate[key]) !== text(student[key]);
    if (Object.hasOwn(patch || {}, 'fullName') && !text(patch.fullName) || Object.hasOwn(patch || {}, 'name') && !text(patch.name) || !studentName(candidate) || studentName(candidate) === 'طالب') throw Error('اسم الطالب مطلوب.');
    if ((changed('fullName') || changed('name')) && studentName(candidate).length > 250) throw Error('اسم الطالب أطول من الحد المسموح: 250 حرفًا.');
    for (const [key, label] of [['birthDate', 'تاريخ الميلاد'], ['dateOfBirth', 'تاريخ الميلاد'], ['identityIssueDate', 'تاريخ إصدار الهوية'], ['joinDate', 'تاريخ الالتحاق']]) {
      if (!changed(key) || !text(candidate[key])) continue;
      const value = text(candidate[key]), stamp = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00:00Z') : null;
      if (!stamp || !Number.isFinite(stamp.getTime()) || stamp.toISOString().slice(0, 10) !== value) throw Error(label + ' غير صالح.');
      if (['birthDate', 'dateOfBirth'].includes(key) && value > now().slice(0, 10)) throw Error('تاريخ الميلاد لا يمكن أن يكون في المستقبل.');
    }
    if (changed('email') && text(candidate.email) && !/^[^\s@]+@[^\s@]+$/.test(text(candidate.email))) throw Error('البريد الإلكتروني غير صالح.');
    if (changed('gender') || changed('sex')) {
      const G = root.SchoolGenderClasses257, value = candidate.gender || candidate.sex;
      const sex = G?.sex?.(value) || (/female|girl|أنث|انث|بنت|بنات|^f$/i.test(text(value)) ? 'girls' : /male|boy|ذكر|ولد|بنين|بنون|^m$/i.test(text(value)) ? 'boys' : '');
      if (!sex) throw Error('اختر جنس الطالب الصحيح.');
      const profile = { ...(db.settings?.schoolProfile || {}), ...(db.v12?.schoolProfile || {}) };
      if (profile.genderPolicy404 || ['boys', 'girls'].includes(profile.educationGender) || ['classes', 'separate'].includes(profile.educationLayout306)) {
        const enrollment = currentEnrollment(db, student.id, currentYearId(db));
        if (enrollment && student.active !== false && !student.deletedAt) {
          if (!G?.resolve) throw Error('حارس سياسة الطلاب غير جاهز؛ أعد فتح التطبيق.');
          if (!same(G.resolve(root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(db):clone(db), enrollment.classId, value, { actor, yearId: enrollment.yearId || enrollment.academicYearId }), enrollment.classId)) throw Error('جنس الطالب لا يطابق الشعبة الحالية؛ انقل القيد بالإجراء المخصص أولًا.');
        }
      }
    }
    validateIdentity(db, candidate, student.id);
    return true;
  }
  const studentPhotoFields = ['photo', 'photoData', 'photoUrl', 'image', 'avatar'];
  function studentPhoto(student) {
    return studentPhotoFields.map(key => student?.[key]).find(value => typeof value === 'string' &&
      /^(?:data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}|https?:\/\/[^\s"'<>]+)$/i.test(value)) || '';
  }
  function checkedPortrait(photo) {
    if (photo === '') return photo;
    const mime = /^data:(image\/(?:png|jpeg|webp));base64,/.exec(text(photo))?.[1];
    if (!mime || typeof photo !== 'string' || photo.length > Math.ceil(512 * 1024 / 3) * 4 + 50) throw Error('اختر صورة PNG أو JPEG أو WebP ضمن الحجم المسموح.');
    const attachments = typeof module === 'object' && module.exports ? require('./student-attachments292-core.js') : root.SchoolStudentAttachments292;
    const extensions = { 'image/png':'png', 'image/jpeg':'jpg', 'image/webp':'webp' };
    if (!attachments?.validateFile) throw Error('خدمة التحقق من الصورة غير متاحة.');
    const policy = { settings: { attachmentSettings292: { maxFileBytes: 512 * 1024, allowedMimes: Object.keys(extensions) } } };
    return attachments.validateFile(policy, { name: 'student.' + extensions[mime], mime, data: photo }).data;
  }
  function profileAudit(record) {
    return Object.fromEntries(Object.entries(record).filter(([key]) =>
      !studentPhotoFields.includes(key) && !['documents','attachments','portalDocuments313','audit','auditLog','auditLogs','operationLedger','v6AuditLog'].includes(key)));
  }
  function updateStudent(db, actor, studentId, patch, expectedUpdatedAt) {
    const student = rows(db, 'students').find(row => same(row.id, studentId)); if (!student) throw Error('ملف الطالب غير موجود.');
    if (!actor || actor.active === false || actor.deletedAt || !permission(db, actor, 'edit', student)) throw Error('ليست لديك صلاحية تعديل ملف الطالب أو أنه خارج نطاق حسابك.');
    if (Object.prototype.hasOwnProperty.call(patch || {}, 'id') && !same(patch.id, student.id)) throw Error('لا يمكن تغيير StudentId الدائم.');
    if (expectedUpdatedAt && String(student.updatedAt || '') !== String(expectedUpdatedAt)) throw Error('تعديل متعارض: تغير الملف على جهاز آخر. أعد فتحه وراجع النسختين.');
    const allowed = ['fullName', 'name', 'englishName', 'firstName', 'secondName', 'thirdName', 'familyName', 'studentNo', 'studentNumber', 'code', 'nationalId', 'studentNationalId', 'identityNo', 'identityType', 'identityIssueDate', 'identityIssuePlace', 'birthCertificateNo', 'birthDate', 'dateOfBirth', 'birthPlace', 'gender', 'sex', 'nationality', 'phone', 'mobile', 'additionalPhone', 'email', 'address', 'addressDetails', 'street', 'countryId', 'governorateId', 'directorateId', 'districtId', 'uzlahId', 'villageId', 'previousSchool', 'previousGrade', 'joinDate', 'bloodType', 'allergies', 'chronicDiseases', 'medicalNotes', 'emergencyContact', 'photo'];
    const before = clone(profileAudit(student)), candidate = Object.assign({}, student); for (const key of allowed) if (Object.prototype.hasOwnProperty.call(patch || {}, key)) candidate[key] = typeof patch[key] === 'string' ? text(patch[key]) : patch[key];
    // Validate before ensure/audit or assigning any field. Unchanged legacy
    // values do not become a new gender/date/identity change on a profile edit.
    validateProfileInput512(db, actor, student, candidate, patch);
    if (Object.hasOwn(patch || {}, 'fullName')) candidate.name = candidate.fullName;
    else if (Object.hasOwn(patch || {}, 'name')) candidate.fullName = candidate.name;
    for (const [primary, alias] of [['gender', 'sex'], ['birthDate', 'dateOfBirth'], ['nationalId', 'studentNationalId'], ['nationalId', 'identityNo'], ['phone', 'mobile'], ['address', 'addressDetails']]) if (Object.hasOwn(patch || {}, primary) && Object.hasOwn(student, alias)) candidate[alias] = candidate[primary];
    const photoEdited = Object.hasOwn(patch || {}, 'photo');
    if (photoEdited) {
      candidate.photo = checkedPortrait(patch.photo);
      for (const alias of studentPhotoFields.slice(1)) {
        if (typeof student[alias] === 'string') candidate[alias] = candidate.photo;
      }
    }
    ensure(db, actor);
    Object.assign(student, candidate, { updatedAt: now(), updatedBy: actor && actor.id || '', studentIdentityVersion292: 1 });
    audit(db, actor, 'update', student.id, before, profileAudit(student), photoEdited ?
      (candidate.photo ? 'تحديث صورة الطالب' : 'إزالة صورة الطالب') : patch?.reason);
    return student;
  }
  function createEnrollment(db, actor, input) {
    ensure(db, actor); const student = rows(db, 'students').find(row => same(row.id, input && input.studentId)); if (!student) throw Error('الطالب غير موجود.');
    const yearId = text(input.yearId || currentYearId(db));let classId = text(input.classId); if (!yearId || !classId) throw Error('السنة والفصل مطلوبان للتسجيل.');
    if (rows(db, 'enrollments').some(row => enrollmentActive(row) && same(row.studentId, student.id) && same(row.yearId, yearId))) throw Error('الطالب مسجل فعليًا في هذه السنة؛ لا يمكن تكرار القيد.');
    classId=enrollmentClass403(db,actor,{...input,yearId});
    const enrollmentCount = rows(db, 'enrollments').filter(row => same(row.yearId, yearId)).length + 1, autoRegistration = db.settings.autoStudentRegistrationNumber === false ? '' : ((text(db.settings.studentRegistrationPrefix) || 'REG') + '-' + String(yearId).replace(/\s+/g, '') + '-' + String(enrollmentCount).padStart(Number(db.settings.studentRegistrationDigits) || 5, '0'));
    const row = { id: input.id || uid('ENR292'), studentId: student.id, yearId, classId, branchId: rows(db, 'classes').find(klass => same(klass.id, classId))?.branchId || '', status: 'active', registrationType: input.registrationType || 'continuing', registrationNo: input.registrationNo || autoRegistration, seatNo: text(input.seatNo), previousGrade: text(input.previousGrade), previousSchool: text(input.previousSchool), sourceRequestId: input.sourceRequestId || '', active: true, createdAt: now(), createdBy: actor && actor.id || '', updatedAt: now(), updatedBy: actor && actor.id || '' };
    db.enrollments.push(row); student.classId = classId; student.branchId = row.branchId; student.status = 'active'; student.active = true; student.updatedAt = row.updatedAt; audit(db, actor, 'enroll', student.id, null, row, input.reason || 'تسجيل سنوي'); return row;
  }
  function statusYear(db, requestedYearId) {
    const current = currentYearId(db), selected = text(requestedYearId || current), year = rows(db, 'years').find(row => same(row.id, selected));
    if (!current || !year || !same(selected, current)) throw Error('تغيير الحالة والنقل يتم في السنة الحالية فقط؛ القيود السابقة محفوظة للقراءة.');
    const closed = root.SchoolPortalCore?.yearClosed?.(db, selected) || year.closed || year.locked || year.archived || /^(closed|locked|archived|مقفلة|مغلق)$/.test(text(year.status)) || rows(db.settings, 'closedYearIds').some(id => same(id, selected)) || vrows(db, 'yearClosings').some(row => row.status === 'posted' && same(row.fromYearId, selected));
    if (closed) throw Error('السنة الدراسية الحالية مقفلة للقراءة فقط؛ لا يمكن حفظ تغيير الحالة.');
    return year.id;
  }
  function transition(db, actor, studentId, input) {
    const operationYearId = statusYear(db, input && input.yearId);
    ensure(db, actor); const student = rows(db, 'students').find(row => same(row.id, studentId)); if (!student) throw Error('الطالب غير موجود.');
    const to = statusCode(input && input.status), reason = text(input && input.reason); if (!statusRows(db).some(row => row.id === to)) throw Error('حالة الطالب غير صحيحة.'); if (!reason) throw Error('سبب تغيير الحالة مطلوب.');
    const before = clone(student), enrollment = currentEnrollment(db, student.id, operationYearId), priorClassId = enrollment?.classId || student.classId || '', requestedClassId = text(input && input.classId), nextClassId = to === 'transferred_out' || !requestedClassId || same(requestedClassId, priorClassId) ? priorClassId : requestedClassId, stamp = now();
    if (enrollment && nextClassId && !same(enrollment.classId, nextClassId)) { enrollment.classId = nextClassId; enrollment.updatedAt = stamp; enrollment.updatedBy = actor && actor.id || ''; }
    if (enrollment && ['transferred', 'transferred_out', 'withdrawn', 'suspended', 'graduated', 'deceased'].includes(to)) { enrollment.status = to; enrollment.active = to === 'suspended'; enrollment.endedAt = stamp; enrollment.endReason = reason; }
    Object.assign(student, { status: to, classId: nextClassId || student.classId, active: !['archived', 'withdrawn', 'graduated', 'deceased', 'transferred_out'].includes(to), updatedAt: stamp, updatedBy: actor && actor.id || '' });
    if (to === 'archived') { student.archivedAt = stamp; student.archivedBy = actor && actor.id || ''; student.archiveReason = reason; }
    const record = { id: uid('STU-LIFE292'), studentId: student.id, yearId: operationYearId, fromStatus: statusCode(before.status), toStatus: to, fromClassId: priorClassId, toClassId: nextClassId, reason, notes: text(input && input.notes), destination: text(input && input.destination), financeStatus: text(input && input.financeStatus), documentNo: text(input && input.documentNo), effectiveDate: text(input && input.effectiveDate) || stamp.slice(0, 10), endDate: text(input && input.endDate), at: stamp, actorId: actor && actor.id || '', actorName: actorName(actor), active: true };
    db.studentLifecycle292.push(record); audit(db, actor, 'transition:' + to, student.id, before, student, reason); return record;
  }
  function linkGuardian(db, actor, studentId, input) {
    ensure(db, actor); const student = rows(db, 'students').find(row => same(row.id, studentId)); if (!student) throw Error('الطالب غير موجود.');
    if (text(input && input.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(input.email))) throw Error('البريد الإلكتروني لولي الأمر غير صالح.');
    let guardian = input && input.guardianId != null ? rows(db, 'guardians').find(row => same(row.id, input.guardianId)) : null;
    const normalizedPhone = phone(input && input.phone), normalizedNational = normalize(input && input.nationalId), normalizedName = normalize(input && (input.fullName || input.name)), provisionKey = text(input && input.provisionKey);
    if (!guardian) guardian = rows(db, 'guardians').find(row => normalizedNational && normalize(row.nationalId || row.identityNo) === normalizedNational || normalizedPhone && phone(row.phone || row.mobile) === normalizedPhone || provisionKey && text(row.provisionKey) === provisionKey || input?.allowNameMatch !== false && normalizedName && normalize(row.fullName || row.name) === normalizedName) || null;
    if (!guardian) { if (!normalizedName) throw Error('اسم ولي الأمر مطلوب.'); guardian = { id: input.id || uid('GUA292'), name: text(input.fullName || input.name), fullName: text(input.fullName || input.name), phone: text(input.phone), additionalPhone: text(input.additionalPhone), email: text(input.email), address: text(input.address), occupation: text(input.occupation), employer: text(input.employer), nationalId: text(input.nationalId), provisionKey, autoFromStudent: input.autoFromStudent === true, sourceStudentId: input.sourceStudentId || '', active: true, createdAt: now(), createdBy: actor && actor.id || '' }; db.guardians.push(guardian); }
    else for (const key of ['phone', 'additionalPhone', 'email', 'address', 'occupation', 'employer', 'nationalId']) if (text(input && input[key]) && !(key === 'email' && input.preserveExistingEmail621 === true && text(guardian.email))) guardian[key] = text(input[key]);
    let link = db.studentGuardians292.find(row => active(row) && same(row.studentId, student.id) && same(row.guardianId, guardian.id));
    if (!link) { link = { id: uid('SG292'), studentId: student.id, guardianId: guardian.id, relation: text(input.relation) || 'ولي أمر', isPrimary: input.isPrimary === true || guardianLinks(db, student.id).length === 0, canReceive: input.canReceive !== false, canCollect: input.canCollect !== false, canApprove: input.canApprove !== false, canRegister: input.canRegister !== false, canPay: input.canPay !== false, canRequestChanges: input.canRequestChanges !== false, active: true, createdAt: now(), createdBy: actor && actor.id || '', updatedAt: now(), updatedBy: actor && actor.id || '' }; db.studentGuardians292.push(link); }
    if (input.isPrimary === true || !student.guardianId) { db.studentGuardians292.forEach(row => { if (same(row.studentId, student.id)) row.isPrimary = same(row.id, link.id); }); student.guardianId = guardian.id; student.guardianName = guardian.fullName || guardian.name; student.guardianPhone = guardian.phone || guardian.mobile || ''; link.isPrimary = true; }
    student.updatedAt = now(); audit(db, actor, 'linkGuardian', student.id, null, { guardian: clone(guardian), link: clone(link) }, input.reason); return { guardian, link };
  }
  function addNote(db, actor, studentId, input) {
    ensure(db, actor); if (!rows(db, 'students').some(row => same(row.id, studentId))) throw Error('الطالب غير موجود.'); const body = text(input && input.body); if (!body) throw Error('نص الملاحظة مطلوب.');
    const row = { id: uid('STU-NOTE292'), studentId, category: text(input.category) || 'general', body, confidential: input.confidential === true, yearId: input.yearId || currentYearId(db), createdAt: now(), createdBy: actor && actor.id || '', createdByName: actorName(actor), active: true }; db.studentNotes292.push(row); audit(db, actor, 'addNote', studentId, null, Object.assign({}, row, { body: row.confidential ? 'ملاحظة سرية' : row.body }), ''); return row;
  }
  function saveHealth(db, actor, studentId, input, expectedUpdatedAt) {
    const student=rows(db,'students').find(s=>same(s.id,studentId));if(!student)throw Error('الطالب غير موجود.');if(!permission(db,actor,'sensitive',student))throw Error('لا تملك صلاحية تحديث الملف الصحي.');if(['bloodType','allergies','chronicDiseases','medications','disabilities','emergencyContact','medicalNotes'].some(k=>text(input?.[k]).length>4000))throw Error('الحد الأقصى لكل حقل صحي 4000 حرف.');
    ensure(db, actor); let row = rows(db, 'studentHealth292').find(item => same(item.studentId, studentId) && active(item)); const before = clone(row); if (expectedUpdatedAt && row && String(row.updatedAt || '') !== String(expectedUpdatedAt)) throw Error('تعديل صحي متعارض؛ أعد فتح الملف.');
    if (!row) { row = { id: uid('STU-HEALTH292'), studentId, active: true, createdAt: now(), createdBy: actor && actor.id || '' }; db.studentHealth292.push(row); }
    for (const key of ['bloodType', 'allergies', 'chronicDiseases', 'medications', 'disabilities', 'emergencyContact', 'medicalNotes']) if (Object.prototype.hasOwnProperty.call(input || {}, key)) row[key] = text(input[key]); row.updatedAt = now(); row.updatedBy = actor && actor.id || ''; audit(db, actor, 'updateHealth', studentId, before ? { id: before.id, updatedAt: before.updatedAt } : null, { id: row.id, updatedAt: row.updatedAt }, 'بيانات صحية محمية'); return row;
  }
  function archive(db, actor, studentId, reason) { return transition(db, actor, studentId, { status: 'archived', reason }); }

  function mergeStudents(db, actor, keepId, sourceId, reason) {
    ensure(db, actor); if (same(keepId, sourceId)) throw Error('اختر ملفين مختلفين للدمج.'); const keep = rows(db, 'students').find(row => same(row.id, keepId)), source = rows(db, 'students').find(row => same(row.id, sourceId)); if (!keep || !source) throw Error('أحد ملفي الطالب غير موجود.'); if (!text(reason)) throw Error('سبب الدمج مطلوب.');
    const sourceStatus = statusCode(source.status);
    const keepYears = new Set(rows(db, 'enrollments').filter(enrollmentActive).filter(row => same(row.studentId, keep.id)).map(row => String(row.yearId))), duplicateYear = rows(db, 'enrollments').find(row => enrollmentActive(row) && same(row.studentId, source.id) && keepYears.has(String(row.yearId))); if (duplicateYear) throw Error('لا يمكن الدمج قبل معالجة القيد المكرر في السنة ' + duplicateYear.yearId + '.');
    let rewired = 0; const visit = list => { if (!Array.isArray(list)) return; for (const row of list) if (row && typeof row === 'object' && same(row.studentId, source.id)) { row.studentId = keep.id; row.updatedAt = now(); row.updatedBy = actor && actor.id || ''; rewired++; } };
    for (const [key, list] of Object.entries(db)) if (key !== 'students' && key !== 'audit' && key !== 'logs' && Array.isArray(list)) visit(list);
    for (const list of Object.values(db.v12 || {})) visit(list);
    for (const user of rows(db, 'users')) { if (same(user.studentId, source.id)) { user.studentId = keep.id; user.updatedAt = now(); rewired++; } if (Array.isArray(user.studentIds) && user.studentIds.some(id => same(id, source.id))) user.studentIds = [...new Set(user.studentIds.map(id => same(id, source.id) ? keep.id : id))]; }
    const uniqueGuardians = new Map(); for (const link of rows(db, 'studentGuardians292').filter(row => active(row) && same(row.studentId, keep.id))) { const key = String(link.guardianId); if (!uniqueGuardians.has(key)) uniqueGuardians.set(key, link); else { const target = uniqueGuardians.get(key); target.canReceive = target.canReceive === true || link.canReceive === true; target.canCollect = target.canCollect === true || link.canCollect === true; target.canApprove = target.canApprove === true || link.canApprove === true; target.isPrimary = target.isPrimary === true || link.isPrimary === true; link.active = false; link.endedAt = now(); link.endReason = 'دمج رابط مكرر: ' + text(reason); link.mergedIntoLinkId = target.id; link.updatedAt = now(); link.updatedBy = actor && actor.id || ''; } }
    const activeLinks = rows(db, 'studentGuardians292').filter(row => active(row) && same(row.studentId, keep.id)); let primaryLink = activeLinks.find(row => same(row.guardianId, keep.guardianId)) || activeLinks.find(row => row.isPrimary === true) || activeLinks[0]; for (const link of activeLinks) link.isPrimary = !!primaryLink && same(link.id, primaryLink.id); if (primaryLink) { const guardian = rows(db, 'guardians').find(row => same(row.id, primaryLink.guardianId)); keep.guardianId = primaryLink.guardianId; keep.guardianName = guardian && (guardian.fullName || guardian.name) || keep.guardianName || ''; keep.guardianPhone = guardian && (guardian.phone || guardian.mobile) || keep.guardianPhone || ''; }
    source.status = 'archived'; source.active = false; source.archivedAt = now(); source.archivedBy = actor && actor.id || ''; source.archiveReason = text(reason); source.mergedIntoStudentId = keep.id; source.updatedAt = now(); source.updatedBy = actor && actor.id || ''; keep.updatedAt = now(); keep.updatedBy = actor && actor.id || '';
    const lifecycle = { id: uid('STU-LIFE292'), studentId: source.id, fromStatus: sourceStatus, toStatus: 'archived', reason: text(reason), mergedIntoStudentId: keep.id, at: now(), actorId: actor && actor.id || '', actorName: actorName(actor), active: true }; db.studentLifecycle292.push(lifecycle); audit(db, actor, 'merge', keep.id, { sourceId: source.id }, { keepId: keep.id, rewired }, reason); return { keep, source, rewired };
  }

  function timeline(db, studentId) {
    const out = [], add = (at, type, title, detail, sourceId) => { if (at) out.push({ at, type, title, detail: text(detail), sourceId: text(sourceId) }); };
    const student = rows(db, 'students').find(row => same(row.id, studentId)); if (student?.createdAt) add(student.createdAt, 'identity', 'إنشاء ملف الطالب', studentName(student), student.id);
    for (const row of allEnrollments(db, studentId)) add(row.createdAt || row.enrolledAt || row.updatedAt, 'enrollment', 'قيد دراسي', String(row.yearId || '') + ' · ' + String(row.classId || ''), row.id);
    for (const row of rows(db, 'studentLifecycle292').filter(item => same(item.studentId, studentId))) add(row.at || row.effectiveDate, 'lifecycle', statusLabel(row.toStatus, db), row.reason, row.id);
    for (const row of rows(db, 'attendance').filter(item => same(item.studentId, studentId) && !/حاضر|present/i.test(String(item.status || '')))) add(row.updatedAt || row.date, 'attendance', 'حضور: ' + String(row.status || ''), row.note, row.id);
    for (const row of rows(db, 'certificates').filter(item => same(item.studentId, studentId))) add(row.issuedAt || row.publishedAt || row.updatedAt, 'certificate', 'شهادة ' + String(row.number || row.type || ''), row.result, row.id);
    for (const row of rows(db, 'studentAttachments292').filter(item => same(item.studentId, studentId))) add(row.uploadedAt || row.reviewedAt || row.updatedAt, 'document', 'مرفق: ' + String(row.typeLabel || row.typeId || ''), row.status, row.id);
    for (const row of requestRows(db).filter(item => same(item.studentId || item.targetId, studentId))) add(row.createdAt || row.updatedAt, 'request', 'طلب: ' + String(row.type || row.kind || row.id), row.status, row.id);
    for (const row of vrows(db, 'operationLedger').filter(item => same(item.studentId || item.recordId, studentId) && item.kind === 'studentManagement292')) add(row.at, 'audit', String(row.action || 'تعديل'), row.reason, row.id);
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }

  function classWorkbook(db, user, yearId, students, classes) {
    if (!permission(db, user, 'export')) throw Error('ليست لديك صلاحية تصدير الطلاب.');
    const selectedYear = text(yearId || currentYearId(db));
    if (!selectedYear) throw Error('اختر السنة الدراسية قبل التصدير.');
    const label = row => String(row?.fullName || row?.name || row?.title || row?.number || row?.id || '—');
    const heads = ['StudentId', 'رقم الطالب', 'الاسم', 'الجنس', 'الفرع', 'المرحلة', 'الصف', 'الفصل', 'السنة', 'الحالة', 'ولي الأمر', 'الهاتف', 'المتبقي', 'حالة الملف', 'آخر تحديث'];
    const yearLabel = label(rows(db, 'years').find(row => same(row.id, selectedYear)));
    const groups = new Map();
    for (const klass of classes) {
      const id = text(klass?.id), classYear = text(klass?.yearId || klass?.academicYearId);
      if (!id || groups.has(id) || classYear && classYear !== selectedYear) continue;
      groups.set(id, { klass, sheet: { name: label(klass), rows: [heads.slice()] } });
    }
    if (!groups.size) throw Error('لا توجد فصول متاحة للتصدير في السنة المختارة.');
    const seen = new Set(), docs = createSearchIndex(db, students, selectedYear).docs;
    docs.sort((a, b) => studentName(a.student).localeCompare(studentName(b.student), 'ar', { numeric: true }));
    for (const doc of docs) {
      const student = doc.student, enrollment = doc.enrollment, id = text(student?.id);
      if (!id || seen.has(id) || !enrollment || !same(enrollment.yearId || enrollment.academicYearId, selectedYear)) continue;
      const group = groups.get(text(enrollment.classId));
      if (!group || !permission(db, user, 'view', student) || !permission(db, user, 'export', student)) continue;
      const guardian = doc.guardians[0]?.guardian || primaryGuardian(db, student), file = attachmentState(db, student.id);
      group.sheet.rows.push([id, String(studentNumber(student) ?? ''), studentName(student), student.gender || student.sex || '', label(doc.branch), label(doc.stage), label(doc.grade), label(group.klass), yearLabel, statusLabel(student.status, db), label(guardian), permission(db, user, 'sensitive', student) ? String(guardian?.phone || guardian?.mobile || '') : '', permission(db, user, 'finance', student) ? balance(db, student.id, selectedYear) : '', file.label, student.updatedAt || student.createdAt || '']);
      seen.add(id);
    }
    return { sheets: [...groups.values()].map(group => group.sheet) };
  }

  function assertNoHardDelete(before, after) { if (before && after == null) throw Error('الحذف الفعلي لملف الطالب غير مسموح؛ استخدم الأرشفة المنطقية مع سبب.'); return true; }
  return { STATUS, PROFILE_TABS, DEFAULT_COLUMNS, normalize, phone, text, same, active, enrollmentActive, statusCode, statusLabel, statusRows, studentName, studentNumber, ensure, currentYearId, currentEnrollment, allEnrollments, classOf, branchOf, stageOf, gradeOf, guardianLinks, displayGuardianLinks730, primaryGuardian, guardianRelationIssues, resolveGuardianRelationIssue, repairGuardianRelations, balance, attachmentState, permission, visibleStudents, createSearchIndex, displayDocuments730, classWorkbook, annualResult, metrics, metrics336, metricsAsync403, audit, validateIdentity, validateProfileInput512, createStudent, updateStudent, studentPhoto, createEnrollment, statusYear, transition, linkGuardian, addNote, saveHealth, archive, mergeStudents, timeline, assertNoHardDelete, clone };
});
