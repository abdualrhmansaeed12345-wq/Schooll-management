(function (root, factory) {
    const api = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SchoolAcademicStructure292Core = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
    'use strict';

    const DEFAULT_STAGES = [
        { id: 'prep', name: 'تمهيدي', minGrade: 0, maxGrade: 0, order: 10, active: true },
        { id: 'kg', name: 'روضة', minGrade: 0, maxGrade: 0, order: 20, active: true },
        { id: 'primary', name: 'ابتدائي', minGrade: 1, maxGrade: 6, order: 30, active: true },
        { id: 'basic', name: 'أساسي', minGrade: 1, maxGrade: 9, order: 35, active: true },
        { id: 'preparatory', name: 'إعدادي', minGrade: 7, maxGrade: 9, order: 40, active: true },
        { id: 'secondary', name: 'ثانوي', minGrade: 10, maxGrade: 12, order: 50, active: true }
    ];
    const rows = (db, key) => Array.isArray(db && db[key]) ? db[key] : [];
    const same = (a, b) => a != null && b != null && String(a) === String(b);
    const active = row => !!row && row.active !== false && !row.deletedAt && !['archived', 'deleted', 'cancelled', 'مؤرشف', 'محذوف'].includes(String(row.status || '').toLowerCase());
    const copy = value => root.SchoolLazyMedia723?.enabled() ? root.SchoolLazyMedia723.cloneJson(value) : typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
    const now = () => new Date().toISOString();
    const genderPolicy404 = () => typeof module === 'object' && module.exports ? require('./release257-gender.js') : root.SchoolGenderClasses257;
    const norm = value => String(value == null ? '' : value).normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('ar');
    const clean = value => String(value == null ? '' : value).replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'ROW';
    const unique = values => [...new Set((values || []).map(String).filter(Boolean))];
    const id = (prefix, seed) => prefix + '-' + clean(seed || (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7)));

    function admin(user) {
        const role = norm(user && user.role).replace(/[\s_-]/g, '');
        return !!user && user.active !== false && !user.deletedAt && (user.isFullAdmin === true || norm(user.username) === 'admin' || ['admin', 'manager', 'schoolmanager', 'مدير', 'مديرالنظام', 'مديرالمدرسة', 'مديرالمدرسه'].includes(role));
    }
    function allowed(db, user, action = 'manageSettings') {
        if (admin(user)) return true;
        const permissions = typeof module === 'object' && module.exports ? require('./role-permissions292-core.js') : root.SchoolRolePermissions292Core;
        return permissions && (permissions.can(db, user, 'academic', action) || permissions.can(db, user, 'academic', action === 'manageSettings' ? 'configure' : action));
    }
    function requireAction(db, user, action) {
        if (!allowed(db, user, action)) throw Error('إدارة الهيكل الأكاديمي تحتاج صلاحية إعدادات أكاديمية.');
    }
    function closed(db, yearId) {
        return (db.settings && db.settings.closedYearIds || []).some(x => same(x, yearId)) ||
            (db.v12 && db.v12.yearClosings || []).some(x => active(x) && x.status === 'posted' && same(x.fromYearId, yearId));
    }
    function requireOpen(db, yearId) {
        if (closed(db, yearId)) throw Error('السنة الدراسية مقفلة؛ الهيكل الأكاديمي فيها للقراءة فقط.');
    }
    function activeYearId(db) {
        return String(db.settings && db.settings.academicYearId || rows(db, 'years').find(x => x.active)?.id || rows(db, 'years')[0]?.id || '');
    }
    function stageForOrder(db, order) {
        const exact = rows(db, 'academicStages292').filter(active).sort((a, b) => Number(a.order || 999) - Number(b.order || 999)).find(x => Number(order) >= Number(x.minGrade) && Number(order) <= Number(x.maxGrade));
        return exact || rows(db, 'academicStages292').filter(active)[0] || null;
    }
    function gradeNameFromClass(clazz) {
        const name = String(clazz.gradeName || clazz.name || '').trim();
        const section = String(clazz.section || '').trim();
        if (!section) return name || 'صف غير مسمى';
        const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return name.replace(new RegExp('(?:\\s*[-–—]\\s*|\\s+)(' + escaped + ')$', 'u'), '').trim() || name;
    }
    function gradeKey(row) {
        return [String(row.yearId || ''), String(row.branchId || ''), String(row.studyTypeId || ''), Number(row.order ?? row.gradeOrder ?? -1)].join('|');
    }
    // Display ordering only: never rewrite IDs, definitions, enrollment or allocation order.
    function academicOrder709(db, value) {
        const row = typeof value === 'object' ? value || {} : rows(db, 'classes').find(x => same(x.id, value)) || rows(db, 'gradeLevels292').find(x => same(x.id, value)) || {};
        const grade = rows(db, 'gradeLevels292').find(x => same(x.id, row.gradeLevelId || row.gradeId || row.levelId));
        const official = officialGrade489(grade?.officialGradeCode489 || row.officialGradeCode489 || '');
        if (official) return official.order;
        for (const value of [row.gradeOrder, grade?.gradeOrder, grade?.order, row.order]) {
            if (value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value))) return Number(value);
        }
        const label = norm(grade?.name || row.gradeName || row.name || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/[٠-٩]/g, x => String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace(/\s+/g, '');
        if (/تمهيد/.test(label)) return -2;
        if (/روض|kindergarten|^kg/.test(label)) return -1;
        const numeric = label.match(/^(?:الصف|صف)?(\d+)(?:$|[^\d])/);
        if (numeric) return Number(numeric[1]);
        const ordinal = ['الثانيعشر','الحاديعشر','الثالث','الثاني','الاول','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر'];
        const ranks = [12,11,3,2,1,4,5,6,7,8,9,10];
        const index = ordinal.findIndex(x => label.includes(x));
        if (index < 0) return 9999;
        const rank = ranks[index];
        return rank <= 3 && /ثانو/.test(label) ? rank + 9 : rank <= 3 && /اعداد/.test(label) ? rank + 6 : rank;
    }
    function compareAcademic709(db, a, b) {
        const text = row => String(row?.name || row?.gradeName || row?.id || '');
        return academicOrder709(db, a) - academicOrder709(db, b) ||
            String(a?.branchId || '').localeCompare(String(b?.branchId || ''), 'ar', { numeric: true }) ||
            String(a?.section || a?.sectionName || '').localeCompare(String(b?.section || b?.sectionName || ''), 'ar', { numeric: true }) ||
            text(a).localeCompare(text(b), 'ar', { numeric: true }) || String(a?.id || '').localeCompare(String(b?.id || ''), 'ar', { numeric: true });
    }
    function sortClasses709(db, list) { return (Array.isArray(list) ? list : []).slice().sort((a, b) => compareAcademic709(db, a, b)); }
    function sortGrades709(db, list) { return sortClasses709(db, list); }
    function classYear(db, clazz) {
        if (clazz && (clazz.yearId || clazz.academicYearId)) return String(clazz.yearId || clazz.academicYearId);
        const enrollmentYears = [...new Set(rows(db, 'enrollments').filter(x => active(x) && same(x.classId, clazz && clazz.id)).map(x => String(x.yearId || '')).filter(Boolean))];
        return enrollmentYears.length === 1 ? enrollmentYears[0] : activeYearId(db);
    }
    // Keep the historical IDs intact. A year selector must not mix a copied
    // definition with its legacy, unscoped source (nor merge names by branch).
    function classesForYear(db, yearId = activeYearId(db)) {
        const list = rows(db, 'classes').filter(active);
        const scoped = list.filter(c => same(c.yearId || c.academicYearId, yearId));
        if (rows(db, 'years').some(y => same(y.id, yearId) && y.structureMode449 === 'manual')) return scoped;
        const sources = new Set(scoped.map(c => String(c.copiedFromClassId || '')).filter(Boolean));
        return list.filter(c => {
            const explicit = c.yearId || c.academicYearId;
            if (explicit) return same(explicit, yearId);
            if (sources.has(String(c.id))) return false;
            const years = unique(rows(db, 'enrollments').concat(rows(db, 'classCurricula')).filter(e => active(e) && same(e.classId, c.id)).map(e => e.yearId || e.academicYearId));
            if (years.length) return years.some(y => same(y, yearId));
            return !scoped.some(x => same(x.branchId || '', c.branchId || '') && norm(x.name) === norm(c.name) && norm(x.section || 'أ') === norm(c.section || 'أ') && norm(x.gender || 'mixed') === norm(c.gender || 'mixed'));
        });
    }
    function readOnlySection763(db, clazz) {
        if (clazz.historicalOnly === true || (clazz.archived === true && clazz.active === false)) return true;
        const yearId = clazz.yearId || clazz.academicYearId;
        if (!yearId) return false;
        // A projected archive may carry its close receipt without the year row.
        const y = rows(db, 'years').find(row => same(row.id, yearId));
        return closed(db, yearId) || !!(y && (y.closed === true || y.locked === true || y.archived === true ||
            ['closed', 'archived', 'locked', 'مغلق', 'مقفل', 'مقفلة', 'مؤرشف'].includes(String(y.status || '').toLowerCase())));
    }
    function init(db) {
        if (!db || typeof db !== 'object') throw Error('قاعدة بيانات المدرسة غير متاحة.');
        db.settings = db.settings || {};
        db.v12 = db.v12 || {};
        for (const key of ['years', 'classes', 'subjects', 'classSubjects', 'terms', 'termStates', 'gradeLevels292', 'academicStages292']) if (!Array.isArray(db[key])) db[key] = [];
        for (const key of ['academicStructureAudit292', 'operationLedger']) if (!Array.isArray(db.v12[key])) db.v12[key] = [];
        const legacyStages = Array.isArray(db.settings.studyTypes250) && db.settings.studyTypes250.length ? db.settings.studyTypes250 : DEFAULT_STAGES;
        if (!db.academicStages292.length) db.academicStages292 = copy(legacyStages);
        for (const stage of db.academicStages292) {
            stage.id = String(stage.id || id('STAGE'));
            stage.name = String(stage.name || '').trim();
            stage.minGrade = Number(stage.minGrade ?? 0);
            stage.maxGrade = Number(stage.maxGrade ?? stage.minGrade);
            stage.order = Number(stage.order ?? 999);
            if (stage.active == null) stage.active = true;
        }
        db.settings.studyTypes250 = db.academicStages292;
        const defaultYear = activeYearId(db), manualDefault449 = rows(db, 'years').some(y => same(y.id, defaultYear) && y.structureMode449 === 'manual');
        for (const clazz of db.classes) {
            if (!clazz || clazz.deletedAt) continue;
            // Never re-normalize a historical/closed class while preparing
            // current-year definitions. In particular, 0 means no operational
            // capacity in imported archives and must NOT become 35: that
            // unrelated mutation is rejected by the hosted sync guard.
            if (readOnlySection763(db, clazz)) continue;
            if (manualDefault449 && !clazz.yearId && !clazz.academicYearId) {
                const historicalYears449 = unique(rows(db, 'enrollments').filter(x => active(x) && same(x.classId, clazz.id)).map(x => x.yearId || x.academicYearId));
                if (historicalYears449.length !== 1) continue;
            }
            clazz.yearId = String(clazz.yearId || clazz.academicYearId || classYear(db, clazz) || defaultYear);
            clazz.academicYearId = clazz.yearId;
            clazz.branchId = String(clazz.branchId || '');
            const order = Number(clazz.gradeOrder ?? clazz.order ?? clazz.grade);
            clazz.gradeOrder = Number.isFinite(order) ? order : 0;
            const stage = rows(db, 'academicStages292').find(x => same(x.id, clazz.studyTypeId)) || stageForOrder(db, clazz.gradeOrder);
            clazz.studyTypeId = stage && stage.id || clazz.studyTypeId || '';
            let grade = rows(db, 'gradeLevels292').find(x => same(x.id, clazz.gradeLevelId));
            const candidate = { yearId: clazz.yearId, branchId: clazz.branchId, studyTypeId: clazz.studyTypeId, order: clazz.gradeOrder };
            if (!grade) grade = rows(db, 'gradeLevels292').find(x => gradeKey(x) === gradeKey(candidate));
            if (!grade) {
                grade = {
                    id: id('GRADE', [clazz.yearId || 'YEAR', clazz.branchId || 'ALL', clazz.studyTypeId || 'STAGE', clazz.gradeOrder].join('-')),
                    name: gradeNameFromClass(clazz), yearId: clazz.yearId, branchId: clazz.branchId,
                    studyTypeId: clazz.studyTypeId, order: clazz.gradeOrder,
                    passMark: Number(db.settings.passMark ?? 50), maxFailedSubjects: 0,
                    active: true, status: 'active', migratedFromClass: true
                };
                db.gradeLevels292.push(grade);
            }
            clazz.gradeLevelId = grade.id;
            clazz.gradeName = grade.name;
            clazz.status = clazz.status || (clazz.active === false ? 'stopped' : 'active');
            if (clazz.active == null) clazz.active = clazz.status === 'active';
            clazz.section = String(clazz.section || 'أ').trim() || 'أ';
            const legacyGender = norm(clazz.gender);
            clazz.gender = ['boys', 'male', 'ذكر', 'بنين'].includes(legacyGender) ? 'boys' : ['girls', 'female', 'انثى', 'أنثى', 'بنات'].includes(legacyGender) ? 'girls' : 'mixed';
            clazz.capacity = Math.max(1, Number(clazz.capacity) || 35);
            if (!clazz.roomId && clazz.room) {
                const room = rows(db, 'schoolRooms').find(x => norm(x.name) === norm(clazz.room));
                if (room) clazz.roomId = room.id;
            }
        }
        for (const grade of db.gradeLevels292) {
            grade.yearId = String(grade.yearId || defaultYear);
            grade.branchId = String(grade.branchId || '');
            grade.order = Number(grade.order ?? grade.gradeOrder ?? 0);
            grade.passMark = Number.isFinite(Number(grade.passMark)) ? Number(grade.passMark) : Number(db.settings.passMark ?? 50);
            grade.maxFailedSubjects = Math.max(0, Number(grade.maxFailedSubjects) || 0);
            grade.status = grade.status || (grade.active === false ? 'stopped' : 'active');
            if (grade.active == null) grade.active = grade.status === 'active';
        }
        for (const grade of db.gradeLevels292.filter(active)) {
            if (grade.nextGradeLevelId) continue;
            const next = db.gradeLevels292.filter(active).filter(x => same(x.yearId, grade.yearId) && same(x.branchId || '', grade.branchId || '') && Number(x.order) === Number(grade.order) + 1);
            if (next.length === 1) grade.nextGradeLevelId = next[0].id;
        }
        for (const grade of db.gradeLevels292.filter(active)) {
            const next = db.gradeLevels292.find(x => same(x.id, grade.nextGradeLevelId));
            if (next && !next.previousGradeLevelId) next.previousGradeLevelId = grade.id;
        }
        for (const term of db.terms) {
            term.yearId = String(term.yearId || term.academicYearId || defaultYear);
            term.academicYearId = term.yearId;
            term.order = Number(term.order || (/الثاني/.test(String(term.name)) ? 2 : /الثالث/.test(String(term.name)) ? 3 : 1));
            const prefix = 'term' + term.order;
            term.start = term.start || db.settings[prefix + 'Start'] || '';
            term.end = term.end || db.settings[prefix + 'End'] || '';
            term.status = term.status || 'open';
            if (term.active == null) term.active = term.status !== 'archived';
        }
        for (const assignment of db.classSubjects) {
            const clazz = db.classes.find(x => same(x.id, assignment.classId));
            const assignmentYearId = assignment.yearId || assignment.academicYearId || clazz?.yearId || defaultYear;
            // Closed academic years are immutable. Do not normalize legacy rows
            // after closing because even type/derived-field changes break the
            // server's close-bundle integrity check.
            if (closed(db, assignmentYearId)) continue;
            assignment.yearId = String(assignmentYearId);
            assignment.academicYearId = assignment.yearId;
            assignment.branchId = String(assignment.branchId || clazz?.branchId || '');
            assignment.weeklyPeriods = Math.min(30, Math.max(1, Number(assignment.weeklyPeriods) || 1));
            assignment.status = assignment.status || (assignment.staffId || assignment.teacherId ? 'assigned' : 'vacant');
            if (assignment.active == null) assignment.active = true;
        }
        return db;
    }
    // Academic reads need normalized definitions without adding synchronization
    // work to the live snapshot. Preserve own-property context without traversing
    // pupils, grades, financial history or the persisted local baseline.
    function readProjection452(db) {
        if (!db || typeof db !== 'object') throw Error('قاعدة بيانات المدرسة غير متاحة.');
        const descriptors = Object.getOwnPropertyDescriptors(db);
        const own = (key, value) => { descriptors[key] = { value, enumerable: true, writable: true, configurable: true }; };
        own('settings', { ...db.settings });
        own('v12', { ...db.v12 });
        for (const key of ['years', 'classes', 'subjects', 'classSubjects', 'terms', 'termStates', 'gradeLevels292', 'academicStages292']) {
            own(key, rows(db, key).map(row => row && typeof row === 'object' ? { ...row } : row));
        }
        return init(Object.create(Object.getPrototypeOf(db), descriptors));
    }
    function audit(db, user, action, entity, before, after) {
        const at = now();
        const entry = {
            id: id('ASTR-AUDIT'), action, entity, recordId: String(after && after.id || before && before.id || ''),
            userId: String(user && user.id || ''), userName: String(user && (user.name || user.username) || ''), at,
            before: before ? copy(before) : null, after: after ? copy(after) : null
        };
        db.v12.academicStructureAudit292.push(entry);
        db.v12.operationLedger.push({ ...entry, operationId: entry.id, table: entity, kind: 'academicStructure292' });
        return entry;
    }
    function yearRow(db, yearId) {
        return rows(db, 'years').find(x => same(x.id, yearId));
    }
    function branchRequired(db, branchId) {
        const branches = (db.v12 && db.v12.branches250 || db.branches || []).filter(active);
        if (branches.length && !branches.some(x => same(x.id, branchId))) throw Error('اختر فرعًا فعالًا للصف.');
    }
    function stageRow(db, stageId) {
        return rows(db, 'academicStages292').find(x => active(x) && same(x.id, stageId));
    }
    function requireStageOpen(db, stageId) {
        const yearIds = unique(rows(db, 'gradeLevels292').filter(x => active(x) && same(x.studyTypeId, stageId)).map(x => x.yearId));
        for (const yearId of yearIds) requireOpen(db, yearId);
    }
    function saveStage(db, user, input) {
        requireAction(db, user, 'manageSettings'); init(db);
        const old = rows(db, 'academicStages292').find(x => same(x.id, input && input.id));
        if (old) requireStageOpen(db, old.id);
        const name = String(input && input.name || '').trim(), minGrade = Number(input && input.minGrade), maxGrade = Number(input && input.maxGrade);
        if (!name || !Number.isInteger(minGrade) || !Number.isInteger(maxGrade) || minGrade < 0 || maxGrade > 30 || minGrade > maxGrade) throw Error('أدخل اسم المرحلة ونطاق ترتيب صحيحًا.');
        if (rows(db, 'academicStages292').some(x => x !== old && active(x) && norm(x.name) === norm(name))) throw Error('المرحلة التعليمية موجودة مسبقًا.');
        const before = old ? copy(old) : null, row = old || { id: id('STAGE'), createdAt: now(), createdBy: user && user.id || '' };
        Object.assign(row, { name, minGrade, maxGrade, order: Number(input.order) || rows(db, 'academicStages292').length * 10 + 10, status: input.status || 'active', active: input.status !== 'stopped' && input.active !== false, updatedAt: now(), updatedBy: user && user.id || '' });
        if (!old) db.academicStages292.push(row);
        db.settings.studyTypes250 = db.academicStages292;
        audit(db, user, old ? 'updateStage' : 'addStage', 'academicStages292', before, row);
        return row;
    }
    function archiveStage(db, user, stageId) {
        requireAction(db, user, 'manageSettings'); init(db);
        const row = rows(db, 'academicStages292').find(x => same(x.id, stageId));
        if (!row) throw Error('المرحلة التعليمية غير موجودة.');
        requireStageOpen(db, row.id);
        if (rows(db, 'gradeLevels292').some(x => active(x) && same(x.studyTypeId, row.id))) throw Error('المرحلة مرتبطة بصفوف فعالة؛ أرشف صفوفها أولًا.');
        const before = copy(row);
        Object.assign(row, { active: false, status: 'archived', archivedAt: now(), archivedBy: user && user.id || '' });
        audit(db, user, 'archiveStage', 'academicStages292', before, row);
        return row;
    }
    function saveGrade(db, user, input) {
        requireAction(db, user, 'manageSettings'); init(db);
        const old = rows(db, 'gradeLevels292').find(x => same(x.id, input && input.id));
        const yearId = String(input && input.yearId || ''), branchId = String(input && input.branchId || ''), studyTypeId = String(input && input.studyTypeId || '');
        const year = yearRow(db, yearId), stage = stageRow(db, studyTypeId), name = String(input && input.name || '').trim(), order = Number(input && input.order);
        if (!year) throw Error('اختر سنة دراسية موجودة.'); requireOpen(db, yearId); branchRequired(db, branchId);
        if (!stage) throw Error('اختر مرحلة تعليمية فعالة.');
        if (!name || !Number.isInteger(order) || order < stage.minGrade || order > stage.maxGrade) throw Error('اسم الصف أو ترتيبه لا يطابق نطاق المرحلة المحددة.');
        const duplicate = rows(db, 'gradeLevels292').find(x => x !== old && active(x) && same(x.yearId, yearId) && same(x.branchId || '', branchId) && (norm(x.name) === norm(name) || same(x.studyTypeId, studyTypeId) && Number(x.order) === order));
        if (duplicate) throw Error('الصف موجود مسبقًا في السنة والفرع نفسيهما.');
        const officialCode489=String(input.officialGradeCode489??old?.officialGradeCode489??''),official489=officialCode489?officialGrade489(officialCode489):null;
        if(officialCode489&&(!official489||official489.order!==order))throw Error('رمز الصف الرسمي لا يطابق ترتيبه الدراسي.');
        if(old&&((old.officialGradeCode489&&officialCode489!==old.officialGradeCode489)||(officialCode489&&Number(old.order)!==order))&&rows(db,'classes').some(c=>same(c.gradeLevelId,old.id)&&enrollmentCount(db,c.id,old.yearId)))throw Error('لا تغيّر ارتباط الصف الرسمي بعد تسجيل طلاب فيه؛ راجع الربط قبل الترحيل.');
        const passMark = Number(input.passMark), maxFailedSubjects = Number(input.maxFailedSubjects || 0);
        if (!Number.isFinite(passMark) || passMark < 0 || passMark > 100 || !Number.isInteger(maxFailedSubjects) || maxFailedSubjects < 0 || maxFailedSubjects > 99) throw Error('قواعد النجاح والرسوب غير صالحة.');
        const nextId = String(input.nextGradeLevelId || ''), previousId = String(input.previousGradeLevelId || '');
        const next = nextId ? rows(db, 'gradeLevels292').find(x => active(x) && same(x.id, nextId)) : null;
        const previous = previousId ? rows(db, 'gradeLevels292').find(x => active(x) && same(x.id, previousId)) : null;
        if(official489&&((next&&Number(next.order)!==order+1)||(previous&&Number(previous.order)!==order-1)))throw Error('الصف الرسمي يرتبط بالصف السابق والتالي مباشرة وفق الترتيب الدراسي.');
        if (nextId && (!next || same(next.id, old && old.id) || !same(next.yearId, yearId) || !same(next.branchId || '', branchId) || Number(next.order) <= order)) throw Error('الصف التالي يجب أن يكون صفًا أعلى في السنة والفرع نفسيهما.');
        if (previousId && (!previous || same(previous.id, old && old.id) || !same(previous.yearId, yearId) || !same(previous.branchId || '', branchId) || Number(previous.order) >= order)) throw Error('الصف السابق يجب أن يكون صفًا أدنى في السنة والفرع نفسيهما.');
        const before = old ? copy(old) : null, row = old || { id: id('GRADE', [yearId, branchId || 'ALL', studyTypeId, order].join('-')), createdAt: now(), createdBy: user && user.id || '' };
        Object.assign(row, { name, yearId, branchId, studyTypeId, order, nextGradeLevelId: nextId, previousGradeLevelId: previousId, passMark, maxFailedSubjects, passRule: input.passRule === 'average' ? 'average' : 'allSubjects', status: input.status || 'active', active: (input.status || 'active') === 'active', updatedAt: now(), updatedBy: user && user.id || '' });
        if(officialCode489)row.officialGradeCode489=officialCode489;
        else if(Object.prototype.hasOwnProperty.call(input,'officialGradeCode489'))delete row.officialGradeCode489;
        if (!old) db.gradeLevels292.push(row);
        if (next) next.previousGradeLevelId = row.id;
        if (previous) previous.nextGradeLevelId = row.id;
        for (const clazz of rows(db, 'classes').filter(x => same(x.gradeLevelId, row.id))) Object.assign(clazz, { yearId, academicYearId: yearId, branchId, studyTypeId, gradeOrder: order, gradeName: name, updatedAt: row.updatedAt, updatedBy: row.updatedBy });
        audit(db, user, old ? 'updateGrade' : 'addGrade', 'gradeLevels292', before, row);
        return row;
    }

    // Stable internal codes identify a grade independently of gender, section,
    // year and legacy row IDs. Existing rows are linked explicitly, never renamed.
    const OFFICIAL_GRADES489 = Object.freeze([
        'الأول الابتدائي','الثاني الابتدائي','الثالث الابتدائي','الرابع الابتدائي',
        'الخامس الابتدائي','السادس الابتدائي','السابع الأساسي','الثامن الأساسي',
        'التاسع الأساسي','الأول الثانوي','الثاني الثانوي','الثالث الثانوي'
    ].map((name,index)=>Object.freeze({code:'YE-G'+String(index+1).padStart(2,'0'),name,order:index+1,
        stageId:index<6?'primary':index<9?'preparatory':'secondary',
        nextCode:index<11?'YE-G'+String(index+2).padStart(2,'0'):''})));
    function officialGrade489(value) {
        const code = typeof value==='string'?value:String(value?.officialGradeCode489||'');
        if(code) { const exact=OFFICIAL_GRADES489.find(g=>g.code===code); if(exact)return exact; }
        const order=Number(typeof value==='number'?value:value?.gradeOrder??value?.order??value?.grade);
        return Number.isInteger(order)?OFFICIAL_GRADES489.find(g=>g.order===order)||null:null;
    }
    function classOfficialGrade489(db,value) {
        const clazz=typeof value==='object'?value:rows(db,'classes').find(c=>same(c.id,value));
        if(!clazz)return null;
        const grade=rows(db,'gradeLevels292').find(g=>same(g.id,clazz.gradeLevelId));
        return officialGrade489(grade?.officialGradeCode489||clazz.officialGradeCode489||'')||
            officialGrade489(clazz)||officialGrade489(grade);
    }
    function requireYear489(db,yearId) {
        const year=yearRow(db,yearId);
        if(!year||year.closed||year.locked||year.archived||['closed','archived','مقفل','مغلق'].includes(String(year.status||'')))throw Error('اختر سنة دراسية مفتوحة لتهيئة الصفوف والشعب.');
        requireOpen(db,yearId);return year;
    }
    function structurePlan489(db,user,input={}) {
        requireAction(db,user,'manageSettings');
        const yearId=String(input.yearId||''),sourceYearId=String(input.sourceYearId||''),branchId=String(input.branchId||'');
        requireYear489(db,yearId);branchRequired(db,branchId);
        if(sourceYearId&&(!yearRow(db,sourceYearId)||same(sourceYearId,yearId)))throw Error('اختر سنة سابقة مختلفة لنسخ هيكلها.');
        const min=Number(input.minGrade||1),max=Number(input.maxGrade||12),capacity=Number(input.capacity||db.settings?.classCapacity||35);
        if(!Number.isInteger(min)||!Number.isInteger(max)||min<1||max>12||min>max||!Number.isInteger(capacity)||capacity<1||capacity>5000)throw Error('حدد نطاق الصفوف من1 إلى12 وسعة صالحة.');
        const sections=unique(String(input.sections||'أ').split(/[,،\n]+/).map(x=>x.trim()).filter(Boolean));
        if(!sections.length||sections.length>30||sections.some(x=>x.length>30))throw Error('أدخل أسماء شعب صالحة مفصولة بفواصل.');
        const tables=['classes','gradeLevels292','academicStages292','subjects','classSubjects','classCurricula','staffYears','terms','termStates'];
        const work={...db,settings:copy(db.settings||{}),v12:{...db.v12,academicStructureAudit292:copy(rows(db.v12,'academicStructureAudit292')),operationLedger:copy(rows(db.v12,'operationLedger'))}};
        for(const key of tables)work[key]=copy(rows(db,key));
        work.years=copy(rows(db,'years'));init(work);
        const sourceYear=yearRow(work,sourceYearId);
        const historical=sourceYear?.historical===true&&sourceYear.archived===true;
        const sourceClasses=historical
            ?rows(work,'classes').filter(c=>!c.deletedAt&&same(c.yearId||c.academicYearId,sourceYearId)&&same(c.branchId||'',branchId)&&(active(c)||c.historicalOnly===true))
            :sourceYearId?classesForYear(work,sourceYearId).filter(c=>active(c)&&same(c.branchId||'',branchId)):[];
        const stats={yearId,sourceYearId,addedGrades:0,linkedGrades:0,addedClasses:0,keptClasses:0,addedSubjects:0,copiedTeachers:0,copiedCurricula:0,copiedStaff:0,classes:[]};
        const academic=typeof module==='object'&&module.exports?require('./academic-core.js'):root.SchoolAcademicCore;
        for(const official of OFFICIAL_GRADES489.filter(g=>g.order>=min&&g.order<=max)) {
            const candidates=rows(work,'gradeLevels292').filter(g=>active(g)&&same(g.yearId,yearId)&&same(g.branchId||'',branchId)&&Number(g.order)===official.order);
            if(candidates.length>1)throw Error('يوجد أكثر من تعريف للصف '+official.name+'؛ اربط الشعب بتعريف واضح قبل التجهيز.');
            let grade=candidates[0];
            if(!grade) {
                const stage=stageRow(work,official.stageId)||stageForOrder(work,official.order);
                if(!stage||official.order<Number(stage.minGrade)||official.order>Number(stage.maxGrade))throw Error('لا توجد مرحلة مناسبة للصف '+official.name+'؛ راجع إعدادات المراحل.');
                grade=saveGrade(work,user,{yearId,branchId,studyTypeId:stage.id,order:official.order,name:official.name,officialGradeCode489:official.code,passMark:Number(db.settings?.passMark??50),maxFailedSubjects:0,status:'active'});
                stats.addedGrades++;
            } else if(grade.officialGradeCode489!==official.code) {
                grade=saveGrade(work,user,{...grade,officialGradeCode489:official.code});stats.linkedGrades++;
            }
            const sources=sourceClasses.filter(c=>classOfficialGrade489(work,c)?.code===official.code);
            let desired=sources.map(c=>({section:c.section||'أ',gender:c.gender||'mixed',capacity:Number(c.capacity)||capacity,source:c}));
            if(!desired.length) {
                const policy=genderPolicy404()?.effective?.(work,{gradeLevelId:grade.id,gradeOrder:grade.order,studyTypeId:grade.studyTypeId,yearId,branchId,gender:'mixed'},{yearId});
                if(policy?.conflict||policy?.layout==='buildings'&&policy.gender==='mixed')throw Error('اختر فرع البنين أو البنات وفق سياسة المدرسة.');
                const genders=policy?.gender&&policy.gender!=='mixed'?[policy.gender]:policy?.layout==='classes'?['boys','girls']:['mixed'];
                desired=sections.flatMap(section=>genders.map(gender=>({section,gender,capacity})));
            }
            for(const item of desired) {
                const matching=rows(work,'classes').filter(c=>active(c)&&same(c.yearId||c.academicYearId,yearId)&&same(c.gradeLevelId,grade.id)&&norm(c.section||'أ')===norm(item.section)&&String(c.gender||'mixed')===item.gender);
                if(matching.length>1)throw Error('توجد شعب مكررة للصف '+official.name+' والشعبة '+item.section+'؛ صححها قبل التجهيز.');
                let clazz=matching[0];const createdClass489=!clazz;
                if(!clazz) {
                    clazz=saveClass(work,user,{gradeLevelId:grade.id,name:grade.name+' - '+(item.gender==='boys'?'بنين - ':item.gender==='girls'?'بنات - ':'')+item.section,section:item.section,gender:item.gender,capacity:item.capacity,status:'active',
                        ...(item.source?{copiedFromClassId:item.source.id,name:item.source.name,advisorStaffId:input.copyTeachers&&staffValid(work,item.source.advisorStaffId)?item.source.advisorStaffId:'',supervisorStaffId:input.copyTeachers&&staffValid(work,item.source.supervisorStaffId)?item.source.supervisorStaffId:''}:{})});
                    if(item.source?.chartAccountId693)clazz.chartAccountId693=item.source.chartAccountId693;
                    stats.addedClasses++;
                } else stats.keptClasses++;
                stats.classes.push({classId:clazz.id,name:clazz.name,officialGradeCode489:official.code,gender:clazz.gender,section:clazz.section,sourceClassId:item.source?.id||''});
                if(item.source&&input.copySubjects!==false) {
                    const fallback=(academic?.subjectsForClass?.(work,item.source.id,sourceYearId)||[]).map(subject=>({subjectId:subject.id,entry:rows(work,'classCurricula').find(c=>active(c)&&same(c.classId,item.source.id)&&same(c.subjectId,subject.id)&&same(c.yearId,sourceYearId))||rows(work,'classSubjects').find(c=>active(c)&&same(c.classId,item.source.id)&&same(c.subjectId,subject.id)&&same(c.yearId||c.academicYearId,sourceYearId))||{}}));
                    const selected=new Set();
                    for(const entry of fallback) {
                        if(selected.has(String(entry.subjectId)))continue;selected.add(String(entry.subjectId));
                        if(rows(work,'classSubjects').some(a=>active(a)&&same(a.classId,clazz.id)&&same(a.subjectId,entry.subjectId)&&same(a.yearId||a.academicYearId,yearId)))continue;
                        const sourceAssignment=rows(work,'classSubjects').find(a=>active(a)&&same(a.classId,item.source.id)&&same(a.subjectId,entry.subjectId)&&same(a.yearId||a.academicYearId,sourceYearId));
                        const teacher=input.copyTeachers&&staffValid(work,sourceAssignment?.staffId||sourceAssignment?.teacherId)?String(sourceAssignment?.staffId||sourceAssignment?.teacherId||''):'';
                        const periods=Number(entry.entry?.weeklyPeriods||sourceAssignment?.weeklyPeriods)||1;
                        if(createdClass489&&!rows(work,'classCurricula').some(c=>same(c.classId,clazz.id)&&same(c.subjectId,entry.subjectId)&&same(c.yearId,yearId))) {
                            work.classCurricula.push({id:id('CUR'),classId:clazz.id,subjectId:entry.subjectId,yearId,academicYearId:yearId,branchId,weeklyPeriods:periods,active:true});
                            stats.copiedCurricula++;
                        }
                        if(teacher&&!rows(work,'staffYears').some(s=>active(s)&&same(s.yearId,yearId)&&same(s.staffId,teacher))) {
                            if(rows(work,'staffYears').some(s=>same(s.yearId,yearId)&&same(s.staffId,teacher)))throw Error('المعلم موقوف في كادر السنة الجديدة؛ راجع سجله قبل نسخ التكليف.');
                            work.staffYears.push({id:id('STAFFYEAR'),yearId,staffId:teacher,active:true});stats.copiedStaff++;
                        }
                        saveAssignment(work,user,{classId:clazz.id,subjectId:entry.subjectId,weeklyPeriods:periods,staffId:teacher});
                        stats.addedSubjects++;if(teacher)stats.copiedTeachers++;
                    }
                    if(createdClass489)work.settings.curriculumConfiguredScopes=unique([...(work.settings.curriculumConfiguredScopes||[]),yearId+'|'+clazz.id]);
                }
            }
        }
        const selectedGrades=rows(work,'gradeLevels292').filter(g=>active(g)&&same(g.yearId,yearId)&&same(g.branchId||'',branchId));
        for(const g of selectedGrades) {
            const official=officialGrade489(g),next=official?.nextCode?selectedGrades.filter(x=>officialGrade489(x)?.code===official.nextCode):[];
            if(next.length===1&&!same(g.nextGradeLevelId,next[0].id))saveGrade(work,user,{...g,nextGradeLevelId:next[0].id});
        }
        // Historical definitions are never normalized as a side effect of preparation.
        for(const key of ['classes','gradeLevels292','classSubjects']) {
            const inTarget=r=>same(r.yearId||r.academicYearId,yearId)&&same(r.branchId||'',branchId);
            const updates=new Map(rows(work,key).filter(inTarget).map(r=>[String(r.id),r]));
            work[key]=rows(db,key).map(r=>updates.get(String(r.id))||r).concat([...updates.values()].filter(r=>!rows(db,key).some(old=>same(old.id,r.id))));
        }
        return {work,stats,tables:['classes','gradeLevels292','academicStages292','subjects','classSubjects','classCurricula','staffYears']};
    }
    function previewStructure489(db,user,input) { return structurePlan489(db,user,input).stats; }
    function applyStructure489(db,user,input) {
        const plan=structurePlan489(db,user,input);
        for(const key of plan.tables)db[key]=plan.work[key];
        db.settings=db.settings||{};db.settings.studyTypes250=db.academicStages292;
        if(plan.work.settings.curriculumConfiguredScopes)db.settings.curriculumConfiguredScopes=plan.work.settings.curriculumConfiguredScopes;
        db.v12=db.v12||{};db.v12.academicStructureAudit292=plan.work.v12.academicStructureAudit292;db.v12.operationLedger=plan.work.v12.operationLedger;
        return plan.stats;
    }

    // Explicit profile-save action: use the existing official-grade planner,
    // never the historical splitter which moves pupils or rewrites enrollment.
    function prepareGenderSections520(db,user){
        const profile={...db.settings?.schoolProfile,...db.v12?.schoolProfile};
        if(profile.educationGender!=='mixed'||profile.educationLayout306!=='classes'||profile.genderPolicy404?.autoCreateSections!==true)return {addedClasses:0,addedGrades:0,keptClasses:0};
        requireAction(db,user,'manageSettings');
        const yearId=activeYearId(db);requireYear489(db,yearId);
        const normalized=readProjection452(db),keys=['classes','gradeLevels292','academicStages292','subjects','classSubjects','classCurricula','staffYears'];
        const work={...db,settings:copy(db.settings||{}),v12:{...db.v12,academicStructureAudit292:copy(rows(db.v12,'academicStructureAudit292')),operationLedger:copy(rows(db.v12,'operationLedger'))}};
        for(const key of keys)work[key]=copy(rows(db,key));
        const currentGrades=rows(normalized,'gradeLevels292').filter(g=>active(g)&&same(g.yearId,yearId)&&officialGrade489(g));
        const classes=classesForYear(normalized,yearId),branches=rows(db.v12,'branches250').length?rows(db.v12,'branches250'):rows(db,'branches');
        const selectedBranches=currentGrades.length?unique(currentGrades.map(g=>g.branchId||'__ROOT520')):branches.filter(active).map(b=>String(b.id));
        if(!selectedBranches.length)selectedBranches.push('__ROOT520');
        const total={yearId,addedClasses:0,addedGrades:0,keptClasses:0};
        for(const branchKey of selectedBranches){
            const branchId=branchKey==='__ROOT520'?'':branchKey;
            const offered=currentGrades.filter(g=>same(g.branchId||'',branchId));
            const orders=offered.length?[...new Set(offered.map(g=>Number(g.order)))].sort((a,b)=>a-b):OFFICIAL_GRADES489.map(g=>g.order);
            for(const order of orders){
                const candidates=classes.filter(c=>same(c.branchId||'',branchId)&&classOfficialGrade489(normalized,c)?.order===order);
                const sections=unique(candidates.map(c=>String(c.section||'أ').trim()||'أ'));if(!sections.length)sections.push('أ');
                const capacity=Number(db.settings?.classCapacity)>0?Number(db.settings.classCapacity):Math.max(35,...candidates.map(c=>Number(c.capacity)||35));
                const result=applyStructure489(work,user,{yearId,branchId,minGrade:order,maxGrade:order,sections:sections.join('،'),capacity,copyTeachers:false,copySubjects:false});
                total.addedClasses+=result.addedClasses;total.addedGrades+=result.addedGrades;total.keptClasses+=result.keptClasses;
            }
        }
        // Nothing is assigned to the live school until every planned grade and
        // section passes the original permissions, capacity and policy checks.
        if(total.addedClasses||total.addedGrades){
            for(const key of keys)db[key]=work[key];
            db.settings.studyTypes250=work.settings.studyTypes250;
            db.v12=db.v12||{};db.v12.academicStructureAudit292=work.v12.academicStructureAudit292;db.v12.operationLedger=work.v12.operationLedger;
        }
        return total;
    }

    function enrollmentCount(db, classId, yearId) {
        const enrollmentIds = new Set(rows(db, 'enrollments').filter(x => active(x) && same(x.classId, classId) && (!x.yearId || same(x.yearId, yearId))).map(x => String(x.studentId)));
        if (enrollmentIds.size) return enrollmentIds.size;
        return rows(db, 'students').filter(x => active(x) && same(x.classId || x.classroomId, classId)).length;
    }
    function staffValid(db, staffId) {
        return !staffId || rows(db, 'staff').some(x => active(x) && same(x.id, staffId));
    }
    function saveClass(db, user, input, replay474 = {}) {
        requireAction(db, user, 'manageSettings'); init(db);
        const old = rows(db, 'classes').find(x => same(x.id, input && input.id));
        const grade = rows(db, 'gradeLevels292').find(x => active(x) && same(x.id, input && input.gradeLevelId));
        if (!grade) throw Error('اختر صفًا معرفًا في السنة والفرع.'); requireOpen(db, grade.yearId);
        // Legacy grade definitions can predate studyTypeId. Preserve the
        // class's initialized stage instead of writing undefined into its audit.
        const studyTypeId = grade.studyTypeId || old && old.studyTypeId || stageForOrder(db, Number(grade.order))?.id || '';
        const section = String(input.section || '').trim(), gender = ['boys', 'girls', 'mixed'].includes(input.gender) ? input.gender : 'mixed';
        const capacity = Number(input.capacity), status = ['active', 'stopped', 'archived'].includes(input.status) ? input.status : 'active';
        if (!section || section.length > 30) throw Error('اكتب رمز أو اسم الشعبة.');
        if (!Number.isInteger(capacity) || capacity < 1 || capacity > 5000) throw Error('الحد الأعلى للطلاب يجب أن يكون عددًا صحيحًا من 1 إلى 5000.');
        if (rows(db, 'classes').some(x => x !== old && active(x) && same(x.yearId || x.academicYearId, grade.yearId) && same(x.branchId || '', grade.branchId || '') && same(x.gradeLevelId, grade.id) && norm(x.section) === norm(section) && String(x.gender || 'mixed') === gender)) throw Error('الشعبة موجودة مسبقًا لهذا الصف والسنة والفرع.');
        const currentCount = old ? enrollmentCount(db, old.id, grade.yearId) : 0;
        if (capacity < currentCount) throw Error('لا يمكن جعل سعة الشعبة أقل من عدد الطلاب المقيدين (' + currentCount + ').');
        if (status !== 'active' && currentCount) throw Error('لا يمكن إيقاف أو أرشفة شعبة فيها طلاب مقيدون. انقل الطلاب أولًا.');
        const roomId = String(input.roomId || ''), room = roomId ? rows(db, 'schoolRooms').find(x => active(x) && same(x.id, roomId)) : null;
        if (roomId && !room) throw Error('القاعة المحددة غير موجودة أو موقوفة.');
        if (room && Number(room.capacity || 0) > 0 && capacity > Number(room.capacity)) throw Error('سعة الشعبة تتجاوز سعة القاعة المحددة.');
        if (roomId && rows(db, 'classes').some(x => x !== old && active(x) && same(x.yearId || x.academicYearId, grade.yearId) && same(x.roomId, roomId))) throw Error('القاعة مرتبطة بشعبة أخرى في السنة نفسها.');
        const advisorStaffId = String(input.advisorStaffId || ''), supervisorStaffId = String(input.supervisorStaffId || '');
        if (!staffValid(db, advisorStaffId) || !staffValid(db, supervisorStaffId)) throw Error('المربي أو المشرف المحدد غير موجود في الموظفين النشطين.');
        const before = old ? copy(old) : null, row = old || { id: id('CLASS'), createdAt: now(), createdBy: user && user.id || '' };
        const name = String(input.name || '').trim() || grade.name + ' - ' + section;
        const candidate = { ...row,
            name, gradeName: grade.name, gradeLevelId: grade.id, yearId: grade.yearId, academicYearId: grade.yearId,
            branchId: grade.branchId || '', studyTypeId, gradeOrder: grade.order, gradeKey: 'G' + grade.order,
            stage: studyTypeId, section, capacity, gender, roomId, room: room && room.name || String(input.room || ''),
            advisorStaffId, supervisorStaffId, headStaffId: advisorStaffId || row.headStaffId || '', status,
            active: status === 'active', updatedAt: now(), updatedBy: user && user.id || ''
        };
        if (!replay474.legacyBuilding474 && room && room.floorId) {
            const floor = rows(db, 'schoolFloors').find(x => active(x) && same(x.id, room.floorId));
            if (!floor) throw Error('دور القاعة غير موجود أو موقوف.');
            if (input.floorId && !same(input.floorId, floor.id) && (!old || !same(input.floorId, old.floorId))) throw Error('الدور المحدد لا يطابق القاعة.');
            Object.assign(candidate, { floorId: floor.id, floor: floor.name || '' });
        }
        genderPolicy404()?.validateClass(db,candidate,{old});
        if (Object.prototype.hasOwnProperty.call(input,'nextClassId') && String(input.nextClassId || '') !== String(old?.nextClassId || '')) {
            const nextClassId = String(input.nextClassId || '');
            const view = {...db,classes:rows(db,'classes').filter(c=>c!==old).concat(candidate)};
            if (nextClassId && !nextClassCandidates406(view,candidate,candidate.yearId).some(c=>same(c.id,nextClassId))) throw Error('الشعبة التالية يجب أن تكون من الصف التالي في السنة والفرع والنطاق الدراسي المناسب.');
            candidate.nextClassId = nextClassId;
        }
        if(!old&&input.copiedFromClassId) {
            const source=rows(db,'classes').find(c=>same(c.id,input.copiedFromClassId));
            if(!source||same(source.yearId||source.academicYearId,grade.yearId)||classOfficialGrade489(db,source)?.code!==officialGrade489(grade)?.code)throw Error('مرجع نسخ الشعبة لا يطابق الصف الرسمي في سنة سابقة.');
            candidate.copiedFromClassId=source.id;
        }
        Object.assign(row,candidate);
        if (!old) db.classes.push(row);
        audit(db, user, old ? 'updateClass' : 'addClass', 'classes', before, row);
        return row;
    }
    // Prepare on structural copies first: an invalid room or occupied section
    // must not leave half the school's capacities changed.
    function schoolCapacityPlan403(db,user,capacity){
        requireAction(db,user,'manageSettings');const yearId=activeYearId(db);requireOpen(db,yearId);
        const year=rows(db,'years').find(y=>same(y.id,yearId));if(year&&(year.closed||year.locked||year.archived||['closed','archived','مغلق'].includes(year.status)))throw Error('السنة الدراسية مقفلة؛ لا يمكن تغيير سعة شعبها.');
        capacity=Number(capacity);if(!Number.isInteger(capacity)||capacity<1||capacity>1000)throw Error('حدد سعة من 1 إلى 1000 لتطبيقها على الشعب.');
        const keys=['classes','gradeLevels292','academicStages292','terms','termStates','classSubjects'];
        const shadow={...db,settings:copy(db.settings||{}),v12:{...db.v12,academicStructureAudit292:root.SchoolLazyMedia723?.enabled()?copy(rows(db.v12,'academicStructureAudit292')):rows(db.v12,'academicStructureAudit292').slice(),operationLedger:root.SchoolLazyMedia723?.enabled()?copy(rows(db.v12,'operationLedger')):rows(db.v12,'operationLedger').slice()}};
        for(const key of keys)shadow[key]=copy(rows(db,key));init(shadow);
        const selected=classesForYear(shadow,yearId).filter(c=>active(c)&&c.status!=='stopped');
        for(const c of selected){const branch=rows(db.v12,'branches250').find(b=>active(b)&&same(b.id,c.branchId));if(Number(branch?.classCapacity)>0&&capacity>Number(branch.classCapacity))throw Error('السعة المطلوبة تتجاوز حد الفرع؛ حدّث حد الفرع أولًا.');if(Number(c.capacity)!==capacity)saveClass(shadow,user,{...c,capacity});}
        return {shadow,selected,yearId,capacity};
    }
    function previewSchoolCapacity403(db,user,capacity){const p=schoolCapacityPlan403(db,user,capacity);return {count:p.selected.length,capacity:p.capacity,yearId:p.yearId};}
    function applySchoolCapacity403(db,user,capacity){
        const p=schoolCapacityPlan403(db,user,capacity),changed=new Set(rows(p.shadow.v12,'academicStructureAudit292').slice(rows(db.v12,'academicStructureAudit292').length).map(a=>String(a.recordId)));
        db.classes=rows(db,'classes').map(c=>changed.has(String(c.id))?p.shadow.classes.find(x=>same(x.id,c.id)):c);
        // The definitions used by saveClass must accompany legacy normalization.
        db.gradeLevels292=p.shadow.gradeLevels292;db.academicStages292=p.shadow.academicStages292;
        db.settings.studyTypes250=db.academicStages292;db.v12=db.v12||{};db.v12.academicStructureAudit292=p.shadow.v12.academicStructureAudit292;db.v12.operationLedger=p.shadow.v12.operationLedger;
        return {count:p.selected.length,changed:changed.size,capacity:p.capacity};
    }
    function date(value, label) {
        const text = String(value || '');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(text + 'T12:00:00Z'))) throw Error('حدد ' + label + ' صحيحًا.');
        return text;
    }
    function saveTerm(db, user, input) {
        const original = rows(db, 'terms').find(x => same(x.id, input && input.id));
        const originalBefore = original ? copy(original) : null;
        requireAction(db, user, 'manageSettings'); init(db);
        const old = rows(db, 'terms').find(x => same(x.id, input && input.id));
        const yearId = String(input.yearId || ''), year = yearRow(db, yearId), name = String(input.name || '').trim(), order = Number(input.order);
        if (!year) throw Error('اختر السنة الدراسية.'); requireOpen(db, yearId);
        const start = date(input.start, 'بداية الفصل الدراسي'), end = date(input.end, 'نهاية الفصل الدراسي');
        if (!name || !Number.isInteger(order) || order < 1 || order > 4 || start > end || year.start && start < year.start || year.end && end > year.end) throw Error('بيانات الفصل الدراسي خارج مدة السنة أو غير صالحة.');
        if (rows(db, 'terms').some(x => x !== old && active(x) && same(x.yearId || x.academicYearId, yearId) && (Number(x.order) === order || norm(x.name) === norm(name)))) throw Error('الفصل الدراسي موجود مسبقًا في هذه السنة.');
        if (rows(db, 'terms').some(x => x !== old && active(x) && same(x.yearId || x.academicYearId, yearId) && start <= String(x.end || '') && end >= String(x.start || ''))) throw Error('مدة الفصل الدراسي تتداخل مع فصل آخر.');
        const before = originalBefore, status = ['future', 'open', 'review', 'closed', 'archived'].includes(input.status) ? input.status : 'future';
        const row = old || { id: id('TERM', yearId + '-' + order), createdAt: now(), createdBy: user && user.id || '' };
        Object.assign(row, { name, yearId, academicYearId: yearId, order, start, end, status, active: status !== 'archived', updatedAt: now(), updatedBy: user && user.id || '' });
        if (!old) db.terms.push(row);
        let state = rows(db, 'termStates').find(x => same(x.yearId, yearId) && (same(x.termId, row.id) || norm(x.term) === norm(name)));
        if (!state) { state = { id: id('TERMSTATE', row.id), yearId, termId: row.id, term: name }; db.termStates.push(state); }
        Object.assign(state, { termId: row.id, term: name, status: status === 'closed' ? 'closed' : 'open', updatedAt: row.updatedAt, updatedBy: row.updatedBy });
        if (same(activeYearId(db), yearId) && order <= 3) {
            db.settings['term' + order + 'Start'] = start;
            db.settings['term' + order + 'End'] = end;
        }
        audit(db, user, old ? 'updateTerm' : 'addTerm', 'terms', before, row);
        return row;
    }
    function termOrder292(term) {
        return Number(term.order || (/الثاني/.test(String(term.name)) ? 2 : /الثالث/.test(String(term.name)) ? 3 : 1));
    }
    function termDate292(db, term, side) {
        return String(term[side] || db.settings?.['term' + termOrder292(term) + (side === 'start' ? 'Start' : 'End')] || '');
    }
    function termPair(db, yearId, options) {
        if (!db || typeof db !== 'object') throw Error('قاعدة بيانات المدرسة غير متاحة.');
        // Existing callers retain explicit academic initialization; calendar preview
        // can read the original rows without migrating unrelated definitions.
        if (options?.readOnly !== true) init(db);
        const scoped = rows(db, 'terms').filter(x => active(x) && same(x.yearId || x.academicYearId || activeYearId(db), yearId));
        return {
            first: scoped.find(x => termOrder292(x) === 1) || scoped.find(x => /الأول/.test(String(x.name || ''))) || null,
            second: scoped.find(x => termOrder292(x) === 2) || scoped.find(x => /الثاني/.test(String(x.name || ''))) || null
        };
    }
    function saveTermPair(db, user, input) {
        requireAction(db, user, 'manageSettings');
        if (!db || typeof db !== 'object') throw Error('قاعدة بيانات المدرسة غير متاحة.');
        const yearId = String(input && input.yearId || ''), year = yearRow(db, yearId);
        if (!year) throw Error('اختر السنة الدراسية.');
        requireOpen(db, yearId);
        const firstStart = date(input.firstStart, 'بداية الفصل الأول'), firstEnd = date(input.firstEnd, 'نهاية الفصل الأول');
        const secondStart = date(input.secondStart, 'بداية الفصل الثاني'), secondEnd = date(input.secondEnd, 'نهاية الفصل الثاني');
        if (firstStart > firstEnd || secondStart > secondEnd || firstEnd >= secondStart) throw Error('يجب أن تكون مدتا الفصلين مرتبتين وغير متداخلتين.');
        if (year.start && (firstStart < year.start || secondStart < year.start) || year.end && (firstEnd > year.end || secondEnd > year.end)) throw Error('تواريخ الفصلين يجب أن تقع داخل مدة السنة الدراسية.');
        const current = termPair(db, yearId, { readOnly: true }), selected = new Set([current.first, current.second].filter(Boolean));
        if (rows(db, 'terms').some(x => active(x) && same(x.yearId || x.academicYearId || activeYearId(db), yearId) && !selected.has(x) && (
            firstStart <= termDate292(db, x, 'end') && firstEnd >= termDate292(db, x, 'start') || secondStart <= termDate292(db, x, 'end') && secondEnd >= termDate292(db, x, 'start')
        ))) throw Error('مدة أحد الفصلين تتداخل مع فصل آخر معرف في السنة نفسها.');
        // Initialize only the collections written by this verified term operation.
        // Full academic migration remains the responsibility of init(db).
        db.settings = db.settings || {};
        db.v12 = db.v12 || {};
        for (const key of ['terms', 'termStates']) if (!Array.isArray(db[key])) db[key] = [];
        for (const key of ['academicStructureAudit292', 'operationLedger']) if (!Array.isArray(db.v12[key])) db.v12[key] = [];
        const stamp = now(), definitions = [
            { key: 'first', name: 'الفصل الأول', order: 1, start: firstStart, end: firstEnd, requestedStatus: input.firstStatus },
            { key: 'second', name: 'الفصل الثاني', order: 2, start: secondStart, end: secondEnd, requestedStatus: input.secondStatus }
        ], saved = [];
        for (const definition of definitions) {
            const old = current[definition.key], before = old ? copy(old) : null;
            const status = ['future', 'open', 'review', 'closed'].includes(definition.requestedStatus) ? definition.requestedStatus : (old && old.status) || 'open';
            const row = old || { id: id('TERM', yearId + '-' + definition.order), createdAt: stamp, createdBy: user && user.id || '' };
            Object.assign(row, { name: definition.name, yearId, academicYearId: yearId, order: definition.order, start: definition.start, end: definition.end, status, active: true, updatedAt: stamp, updatedBy: user && user.id || '' });
            if (!old) db.terms.push(row);
            let state = rows(db, 'termStates').find(x => same(x.yearId, yearId) && (same(x.termId, row.id) || norm(x.term) === norm(definition.name)));
            if (!state) { state = { id: id('TERMSTATE', row.id), yearId, termId: row.id, term: definition.name }; db.termStates.push(state); }
            Object.assign(state, { termId: row.id, term: definition.name, status: status === 'closed' ? 'closed' : 'open', updatedAt: stamp, updatedBy: user && user.id || '' });
            audit(db, user, old ? 'updateTerm' : 'addTerm', 'terms', before, row);
            saved.push(row);
        }
        year.termIds = unique([...(year.termIds || []), ...saved.map(x => x.id)]);
        if (same(activeYearId(db), yearId)) {
            Object.assign(db.settings, { term1Start: firstStart, term1End: firstEnd, term2Start: secondStart, term2End: secondEnd });
        }
        return { first: saved[0], second: saved[1] };
    }
    function saveSubject(db, user, input) {
        requireAction(db, user, 'manageSettings'); init(db);
        const old = rows(db, 'subjects').find(x => same(x.id, input && input.id));
        const name = String(input.name || '').trim(), code = String(input.code || '').trim().toUpperCase();
        if (!name || !code || name.length > 120 || code.length > 30) throw Error('اكتب اسم المادة ورمزًا مختصرًا صالحًا.');
        if (old) for (const yearId of unique(rows(db, 'classSubjects').filter(x => active(x) && same(x.subjectId, old.id)).map(x => x.yearId || x.academicYearId || rows(db, 'classes').find(c => same(c.id, x.classId))?.yearId))) requireOpen(db, yearId);
        if (rows(db, 'subjects').some(x => x !== old && active(x) && (norm(x.name) === norm(name) || norm(x.code) === norm(code)))) throw Error('المادة أو رمزها موجود مسبقًا.');
        const maxGrade = Number(input.maxGrade || 100);
        if (!Number.isFinite(maxGrade) || maxGrade <= 0 || maxGrade > 1000) throw Error('الدرجة القصوى للمادة غير صالحة.');
        const before = old ? copy(old) : null, row = old || { id: id('SUBJECT'), createdAt: now(), createdBy: user && user.id || '' };
        Object.assign(row, { name, code, maxGrade, active: input.active !== false, status: input.active === false ? 'stopped' : 'active', updatedAt: now(), updatedBy: user && user.id || '' });
        if (!old) db.subjects.push(row);
        audit(db, user, old ? 'updateSubject' : 'addSubject', 'subjects', before, row);
        return row;
    }
    function saveAssignment(db, user, input) {
        requireAction(db, user, 'manageSettings'); init(db);
        const old = rows(db, 'classSubjects').find(x => same(x.id, input && input.id));
        const clazz = rows(db, 'classes').find(x => active(x) && same(x.id, input.classId)), subject = rows(db, 'subjects').find(x => active(x) && same(x.id, input.subjectId));
        if (!clazz || !subject) throw Error('اختر شعبة ومادة فعالتين.'); requireOpen(db, clazz.yearId || clazz.academicYearId);
        const staffId = String(input.staffId || input.teacherId || ''), weeklyPeriods = Number(input.weeklyPeriods);
        if (staffId && !staffValid(db, staffId)) throw Error('المعلم المحدد غير موجود أو موقوف.');
        if (!Number.isInteger(weeklyPeriods) || weeklyPeriods < 1 || weeklyPeriods > 30) throw Error('عدد الحصص الأسبوعية يكون من 1 إلى 30.');
        if (rows(db, 'classSubjects').some(x => x !== old && active(x) && same(x.classId, clazz.id) && same(x.subjectId, subject.id) && same(x.yearId || x.academicYearId || clazz.yearId, clazz.yearId))) throw Error('المادة موزعة مسبقًا على هذه الشعبة في السنة نفسها.');
        const before = old ? copy(old) : null, row = old || { id: id('CLASS-SUBJECT'), createdAt: now(), createdBy: user && user.id || '' };
        Object.assign(row, { classId: clazz.id, subjectId: subject.id, staffId, teacherId: staffId, weeklyPeriods, yearId: clazz.yearId, academicYearId: clazz.yearId, branchId: clazz.branchId || '', status: staffId ? 'assigned' : 'vacant', active: true, updatedAt: now(), updatedBy: user && user.id || '' });
        if (!old) db.classSubjects.push(row);
        subject.yearIds = unique([...(subject.yearIds || []), clazz.yearId]);
        subject.branchIds = unique([...(subject.branchIds || []), clazz.branchId]);
        audit(db, user, old ? 'updateAssignment' : 'addAssignment', 'classSubjects', before, row);
        return row;
    }
    function inPolicyYear763(row, yearId) {
        return !yearId || (!(row.yearId || row.academicYearId) ||
            ((!row.yearId || same(row.yearId, yearId)) && (!row.academicYearId || same(row.academicYearId, yearId))));
    }
    function scopedDefinition763(db, clazz) {
        if (!clazz || !clazz.gradeLevelId) return null;
        const year = clazz.yearId || clazz.academicYearId;
        return rows(db, 'gradeLevels292').find(g => same(g.id, clazz.gradeLevelId) && inPolicyYear763(g, year) &&
            (!g.branchId || same(g.branchId, clazz.branchId)));
    }
    function historicalGrade763(db, clazz) {
        // Resolve in memory only. Never link a stale explicit ID by guessing from a name.
        if (clazz.gradeLevelId) return scopedDefinition763(db, clazz);
        const year = clazz.yearId || clazz.academicYearId, rawOrder = clazz.gradeOrder ?? clazz.order ?? clazz.grade;
        const order = Number(rawOrder);
        if (!year || rawOrder == null || !String(rawOrder).trim() || !Number.isInteger(order) || order < 0) return null;
        const matches = rows(db, 'gradeLevels292').filter(g => !g.deletedAt &&
            same(g.yearId || g.academicYearId, year) && inPolicyYear763(g, year) &&
            same(g.branchId || '', clazz.branchId || '') && Number(g.order ?? g.gradeOrder) === order &&
            (!clazz.studyTypeId || same(clazz.studyTypeId, g.studyTypeId)));
        if (matches.length) return matches.length === 1 ? matches[0] : null;
        // Apply the same deterministic fallback as the old importer, without running
        // init on the closed section, adding a row, or changing its zero capacity.
        const stages = rows(db, 'academicStages292').length ? db.academicStages292 :
            (rows(db.settings, 'studyTypes250').length ? db.settings.studyTypes250 : DEFAULT_STAGES);
        const stage = clazz.studyTypeId || stageForOrder({academicStages292: stages}, order)?.id;
        if (!stage) return null;
        const legacyId = id('GRADE', [year, clazz.branchId || 'ALL', stage, order].join('-'));
        return rows(db, 'gradeLevels292').some(g => same(g.id, legacyId)) ? null : {id: legacyId};
    }
    function gradePolicy(db, classId, yearId) {
        const match = x => x && !x.deletedAt && same(x.id, classId) && inPolicyYear763(x, yearId);
        const clazz = rows(db, 'classes').find(match);
        let grade = scopedDefinition763(db, clazz);
        if (clazz && !grade && readOnlySection763(db, clazz)) {
            grade = historicalGrade763(db, clazz);
        } else if (clazz && !grade) {
            db = readProjection452(db);
            grade = scopedDefinition763(db, rows(db, 'classes').find(match));
        }
        return {
            passMark: Number((grade && grade.passMark) ?? db.settings?.passMark ?? 50),
            maxFailedSubjects: Number(grade && grade.maxFailedSubjects || 0),
            passRule: grade && grade.passRule || 'allSubjects', gradeLevelId: grade && grade.id || ''
        };
    }
    function ambiguousNextClass406(candidates) {
        return Object.assign(Error('يوجد أكثر من شعبة للصف التالي؛ حدد ربط الصف التالي أو الشعبة المستهدفة بوضوح.'),{code:'NEXT_CLASS_AMBIGUOUS',candidateClassIds:candidates.map(c=>c.id)});
    }
    function nextClassCandidates406(db, source, targetYearId) {
        const sourceGrade = rows(db, 'gradeLevels292').find(x => same(x.id, source.gradeLevelId));
        const linked = rows(db, 'gradeLevels292').find(x => same(x.id, sourceGrade && sourceGrade.nextGradeLevelId));
        const officialNext489=classOfficialGrade489(db,source);
        const targetOrder = officialNext489?officialNext489.order+1:Number((linked && linked.order) ?? source.gradeOrder) + (linked ? 0 : 1);
        const targetStage = linked && linked.studyTypeId || '';
        let candidates = rows(db, 'classes').filter(x => active(x) && Number(x.gradeOrder ?? x.order ?? x.grade) === targetOrder && inPolicyYear763(x, targetYearId) && (!source.branchId || same(x.branchId, source.branchId)) && (!source.gender || source.gender === 'mixed' || !x.gender || x.gender === 'mixed' || same(x.gender, source.gender)) && (!targetStage || same(x.studyTypeId, targetStage)));
        if (!candidates.length && targetStage) candidates = rows(db, 'classes').filter(x => active(x) && Number(x.gradeOrder ?? x.order ?? x.grade) === targetOrder && inPolicyYear763(x, targetYearId) && (!source.branchId || same(x.branchId, source.branchId)) && (!source.gender || source.gender === 'mixed' || !x.gender || x.gender === 'mixed' || same(x.gender, source.gender)));
        return candidates;
    }
    function nextClass(db, classId, targetYearId, options404 = {}) {
        db = readProjection452(db);
        const source = rows(db, 'classes').find(x => same(x.id, classId) && (active(x) ||
            // A prior archived grade is a read-only SOURCE for verified historical
            // progression. It never becomes a writable/current section.
            (x.historicalOnly===true && x.active===false &&
             rows(db,'years').some(y=>same(y.id,x.yearId||x.academicYearId)&&y.historical===true&&y.archived===true))));
        if (!source) throw Error('الصف السابق غير معرف.');
        const explicitId489=options404.explicitClassId489||source.nextClassId;
        const explicit = explicitId489 && rows(db, 'classes').find(x => active(x) && same(x.id, explicitId489) && inPolicyYear763(x, targetYearId));
        if(options404.explicitClassId489&&!explicit)throw Error('الربط المحدد للترفيع لا يشير إلى شعبة فعالة في السنة المستهدفة.');
        const sourceGrade = rows(db, 'gradeLevels292').find(x => same(x.id, source.gradeLevelId));
        const linked = rows(db, 'gradeLevels292').find(x => same(x.id, sourceGrade && sourceGrade.nextGradeLevelId));
        const officialNext489=classOfficialGrade489(db,source);
        const targetOrder = officialNext489?officialNext489.order+1:Number((linked && linked.order) ?? source.gradeOrder) + (linked ? 0 : 1);
        const targetStage = linked && linked.studyTypeId || '';
        const requestedGender487 = Object.prototype.hasOwnProperty.call(options404,'gender') ? options404.gender : source.gender;
        if ((Object.prototype.hasOwnProperty.call(options404,'gender') || ['boys','girls'].includes(source.gender)) && genderPolicy404()?.classesForStudent) {
            const candidates404=genderPolicy404().classesForStudent(db,source,requestedGender487,{...options404,yearId:targetYearId||activeYearId(db),gradeOrder:targetOrder,studyTypeId:targetStage});
            if(!candidates404.length&&typeof options404.eligibleClass==='function'&&genderPolicy404().classesForStudent(db,source,requestedGender487,{...options404,eligibleClass:undefined,yearId:targetYearId||activeYearId(db),gradeOrder:targetOrder,studyTypeId:targetStage}).length)throw Error('التسجيل غير مفتوح لهذا الصف أو الفرع.');
            if(explicit){if(candidates404.some(c=>same(c.id,explicit.id)))return explicit;throw Error('الربط الحالي للصف التالي لا يطابق الصف أو الجنس أو الشعبة المتاحة؛ راجع ربط الصفوف.');}
            const sameSection404=candidates404.filter(x=>norm(x.section)===norm(source.section));if(sameSection404.length===1)return sameSection404[0];if(candidates404.length===1)return candidates404[0];if(candidates404.length>1)throw ambiguousNextClass406(candidates404);return null;
        }
        const candidates = nextClassCandidates406(db,source,targetYearId).filter(c=>typeof options404.eligibleClass!=='function'||options404.eligibleClass(c)===true);
        if(explicit){if(candidates.some(c=>same(c.id,explicit.id)))return explicit;throw Error('الربط الحالي للصف التالي لا يطابق الصف أو الجنس أو الشعبة المتاحة؛ راجع ربط الصفوف.');}
        const sameSection = candidates.filter(x => norm(x.section) === norm(source.section));
        if (sameSection.length === 1) return sameSection[0];
        if (candidates.length === 1) return candidates[0];
        if (candidates.length > 1) throw ambiguousNextClass406(candidates);
        return null;
    }
    function archiveClass(db, user, classId) {
        requireAction(db, user, 'manageSettings'); init(db);
        const row = rows(db, 'classes').find(x => same(x.id, classId));
        if (!row) throw Error('الشعبة غير موجودة.'); requireOpen(db, row.yearId || row.academicYearId);
        if (enrollmentCount(db, row.id, row.yearId)) throw Error('لا يمكن أرشفة شعبة فيها طلاب مقيدون.');
        const before = copy(row); Object.assign(row, { active: false, status: 'archived', archivedAt: now(), archivedBy: user && user.id || '' });
        audit(db, user, 'archiveClass', 'classes', before, row); return row;
    }
    function archiveGrade(db, user, gradeId) {
        requireAction(db, user, 'manageSettings'); init(db);
        const row = rows(db, 'gradeLevels292').find(x => same(x.id, gradeId));
        if (!row) throw Error('الصف غير موجود.'); requireOpen(db, row.yearId);
        if (rows(db, 'classes').some(x => active(x) && same(x.gradeLevelId, row.id))) throw Error('أرشف الشعب التابعة للصف أولًا.');
        const before = copy(row); Object.assign(row, { active: false, status: 'archived', archivedAt: now(), archivedBy: user && user.id || '' });
        audit(db, user, 'archiveGrade', 'gradeLevels292', before, row); return row;
    }
    function deleteDefinition306(db, user, table, recordId, reason) {
        requireAction(db, user, 'manageSettings'); init(db);
        if (!admin(user)) throw Error('حذف الصف أو الشعبة متاح للإدارة فقط.');
        if (!['classes', 'gradeLevels292'].includes(table) || String(reason || '').trim().length < 3) throw Error('اكتب سبب حذف واضحًا.');
        const row = rows(db, table).find(x => same(x.id, recordId)); if (!row) throw Error('السجل غير موجود.');
        requireOpen(db, row.yearId || row.academicYearId);
        const links = table === 'gradeLevels292' ? rows(db, 'gradeLevels292').filter(x => active(x) && ['nextGradeLevelId', 'previousGradeLevelId'].some(key => same(x[key], row.id))) : [];
        links.forEach(x => requireOpen(db, x.yearId));
        const before = copy(row);
        if (table === 'classes') archiveClass(db, user, row.id); else archiveGrade(db, user, row.id);
        for (const linked of links) { const prior = copy(linked); for (const key of ['nextGradeLevelId', 'previousGradeLevelId']) if (same(linked[key], row.id)) linked[key] = ''; audit(db, user, 'unlinkDeletedGrade', 'gradeLevels292', prior, linked); }
        Object.assign(row, { deletedAt: now(), deletedBy: user.id, deleteReason: String(reason).trim() });
        audit(db, user, 'deleteDefinition', table, before, row); return row;
    }
    function diagnostics(db, yearId, branchId) {
        init(db); const issues = [];
        const classes = rows(db, 'classes').filter(x => active(x) && (!yearId || same(x.yearId || x.academicYearId, yearId)) && (!branchId || same(x.branchId || '', branchId)));
        for (const clazz of classes) {
            const count = enrollmentCount(db, clazz.id, clazz.yearId);
            if (count > Number(clazz.capacity || 0)) issues.push({ type: 'capacity', classId: clazz.id, message: (clazz.name || clazz.id) + ': عدد الطلاب ' + count + ' يتجاوز السعة ' + clazz.capacity });
            if (!clazz.gradeLevelId || !rows(db, 'gradeLevels292').some(x => active(x) && same(x.id, clazz.gradeLevelId))) issues.push({ type: 'grade', classId: clazz.id, message: (clazz.name || clazz.id) + ': غير مرتبط بصف معرف' });
            if (!rows(db, 'classSubjects').some(x => active(x) && same(x.classId, clazz.id) && same(x.yearId || clazz.yearId, clazz.yearId))) issues.push({ type: 'subjects', classId: clazz.id, message: (clazz.name || clazz.id) + ': لا توجد مواد موزعة' });
        }
        const rooms = new Map();
        for (const clazz of classes.filter(x => x.roomId)) { const key = String(clazz.roomId); if (rooms.has(key)) issues.push({ type: 'room', classId: clazz.id, message: 'القاعة مرتبطة بأكثر من شعبة في السنة نفسها' }); else rooms.set(key, clazz.id); }
        return issues;
    }


    // Provision the offered grades through the existing audited definitions.
    // Preview operates on structural copies, leaving pupils and historical data
    // untouched; narrowing refuses to archive a class with enrolled pupils.
    function gradeRangePlan376(db,user,input){
        requireAction(db,user,'manageSettings');const yearId=String(input.yearId||''),branchId=String(input.branchId||''),min=Number(input.minGrade),max=Number(input.maxGrade),capacity=Number(input.capacity||35),section=String(input.section||'أ').trim();
        if(!yearRow(db,yearId))throw Error('اختر السنة الدراسية.');requireOpen(db,yearId);branchRequired(db,branchId);
        if(!Number.isInteger(min)||!Number.isInteger(max)||min<1||max>12||min>max)throw Error('اختر نطاق الصفوف من1 إلى12.');
        if(!Number.isInteger(capacity)||capacity<1||capacity>5000||!section||section.length>30)throw Error('حدد شعبة وسعة صالحتين.');
        const keys=['years','classes','gradeLevels292','academicStages292','terms','termStates','classSubjects'];const shadow={...db,settings:copy(db.settings||{}),v12:{...db.v12,academicStructureAudit292:copy(rows(db.v12,'academicStructureAudit292')),operationLedger:root.SchoolLazyMedia723?.enabled()?copy(rows(db.v12,'operationLedger')):rows(db.v12,'operationLedger').slice()}};for(const key of keys)shadow[key]=copy(rows(db,key));init(shadow);
        const scoped=r=>same(r.yearId||r.academicYearId,yearId)&&same(r.branchId||'',branchId),outside=r=>Number(r.gradeOrder??r.order)<min||Number(r.gradeOrder??r.order)>max;
        const outsideClasses=rows(shadow,'classes').filter(c=>active(c)&&scoped(c)&&outside(c));
        for(const c of outsideClasses)if(enrollmentCount(shadow,c.id,yearId))throw Error('الفصل '+c.name+' خارج النطاق وفيه طلاب مقيدون؛ لم تتغير صفوف المدرسة.');
        const stats={addedGrades:0,addedClasses:0,keptGrades:0,archivedGrades:0,archivedClasses:outsideClasses.length};for(const c of outsideClasses)archiveClass(shadow,user,c.id);
        for(const g of rows(shadow,'gradeLevels292').filter(g=>active(g)&&scoped(g)&&outside(g))){archiveGrade(shadow,user,g.id);stats.archivedGrades++;}
        const labels=['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','الأول الثانوي','الثاني الثانوي','الثالث الثانوي'];
        for(let order=min;order<=max;order++){
            const found=rows(shadow,'gradeLevels292').filter(g=>!g.deletedAt&&scoped(g)&&Number(g.order)===order);if(found.length>1)throw Error('ترتيب الصف '+order+' مكرر في السنة والفرع؛ راجع التعريفات أولاً.');let grade=found[0];
            if(!grade||!active(grade)){const stage=rows(shadow,'academicStages292').filter(active).sort((a,b)=>Number(a.order)-Number(b.order)).find(s=>order>=s.minGrade&&order<=s.maxGrade);if(!stage)throw Error('لا توجد مرحلة تعليمية للصف '+order+'؛ عرّف المرحلة أولاً.');grade=saveGrade(shadow,user,{...(grade||{}),yearId,branchId,studyTypeId:grade?.studyTypeId||stage.id,name:grade?.name||'الصف '+labels[order-1],order,passMark:grade?.passMark??db.settings?.passMark??50,maxFailedSubjects:grade?.maxFailedSubjects||0,status:'active'});stats.addedGrades++;}else stats.keptGrades++;
            const G=genderPolicy404(),e=G?.effective(shadow,{gradeLevelId:grade.id,gradeOrder:order,studyTypeId:grade.studyTypeId,yearId,branchId,gender:'mixed'},{yearId});
            if(e?.conflict)throw Error('سياسة الطلاب تتعارض مع فرع تجهيز الصفوف.');
            if(e?.layout==='buildings'&&e.gender==='mixed')throw Error('اختر فرع البنين أو البنات المحدد في سياسة المباني لتجهيز صفوفه.');
            const genders=e?.gender&&e.gender!=='mixed'?[e.gender]:e?.layout==='classes'?['boys','girls']:['mixed'];
            const sameGrade415=c=>scoped(c)&&Number(c.gradeOrder??c.order)===order&&same(c.studyTypeId||'',grade.studyTypeId||'');
            const unused415=c=>!rows(shadow,'students').some(r=>same(r.classId,c.id))&&!rows(shadow,'enrollments').some(r=>same(r.classId,c.id))&&!['grades','monthlyAssessments','attendance','invoices','financialVouchers','bookPurchases','registrationRequests'].some(k=>rows(shadow,k).some(r=>same(r.classId,c.id)))&&!rows(shadow.v12,'gradeSubmissions').some(r=>same(r.classId,c.id));
            for(const gender of genders){
                const matching=rows(shadow,'classes').filter(c=>active(c)&&sameGrade415(c)&&(String(c.gender||'mixed')===gender||gender==='mixed'));
                if(matching.length)continue;
                const candidates=rows(shadow,'classes').filter(c=>active(c)&&sameGrade415(c)&&String(c.gender||'mixed')==='mixed'&&norm(c.section||'أ')===norm(section)&&unused415(c));
                if(candidates.length>1)throw Error('توجد شعب فارغة متكررة للصف '+grade.name+'؛ راجعها قبل التجهيز.');
                const reusable=candidates[0];
                saveClass(shadow,user,{...(reusable||{}),gradeLevelId:grade.id,section:reusable?.section||section,capacity:reusable?.capacity||capacity,gender,status:'active'});
                if(reusable)stats.reusedClasses=(stats.reusedClasses||0)+1;else stats.addedClasses++;
            }
            // An unused neutral template is not a third class beside the prepared boys/girls sections.
            if(!genders.includes('mixed'))for(const old of rows(shadow,'classes').filter(c=>active(c)&&sameGrade415(c)&&String(c.gender||'mixed')==='mixed'&&unused415(c))){archiveClass(shadow,user,old.id);stats.archivedClasses++;}

        }
        const offered=rows(shadow,'gradeLevels292').filter(g=>active(g)&&scoped(g)).sort((a,b)=>Number(a.order)-Number(b.order));
        for(let i=0;i<offered.length;i++){const g=offered[i],value=copy(g);for(const key of ['nextGradeLevelId','previousGradeLevelId'])if(value[key]&&!offered.some(x=>same(x.id,value[key])))value[key]='';if(!value.nextGradeLevelId&&offered[i+1])value.nextGradeLevelId=offered[i+1].id;if(!value.previousGradeLevelId&&offered[i-1])value.previousGradeLevelId=offered[i-1].id;if(JSON.stringify(value)!==JSON.stringify(g))saveGrade(shadow,user,value);}
        // Initialization may normalize legacy definitions in its temporary view.
        // Commit only the chosen year/branch; all other historical rows stay exact.
        for(const table of ['classes','gradeLevels292']){const changed=new Map(rows(shadow,table).filter(scoped).map(r=>[String(r.id),r]));shadow[table]=rows(db,table).map(r=>changed.get(String(r.id))||r).concat([...changed.values()].filter(r=>!rows(db,table).some(old=>same(old.id,r.id))));}
        return {shadow,keys:['classes','gradeLevels292','academicStages292'],stats};
    }
    function previewGradeRange376(db,user,input){return gradeRangePlan376(db,user,input).stats;}
    function applyGradeRange376(db,user,input){const p=gradeRangePlan376(db,user,input);for(const key of p.keys)db[key]=p.shadow[key];db.settings.studyTypes250=db.academicStages292;db.v12=db.v12||{};db.v12.academicStructureAudit292=p.shadow.v12.academicStructureAudit292;db.v12.operationLedger=p.shadow.v12.operationLedger;return p.stats;}
    return { academicOrder709, compareAcademic709, sortClasses709, sortGrades709, OFFICIAL_GRADES489, officialGrade489, classOfficialGrade489, previewStructure489, applyStructure489, prepareGenderSections520, previewSchoolCapacity403, applySchoolCapacity403, previewGradeRange376, applyGradeRange376, DEFAULT_STAGES, init, readProjection452, allowed, closed, activeYearId, classesForYear, saveStage, archiveStage, saveGrade, saveClass, saveTerm, termPair, saveTermPair, saveSubject, saveAssignment, gradePolicy, nextClass, archiveClass, archiveGrade, deleteDefinition306, enrollmentCount, diagnostics, norm };
});
