(function (root, factory) {
    'use strict';
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.SchoolRolePermissions292Core = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';

    const ACTIONS = Object.freeze([
        ['view', 'عرض'], ['add', 'إضافة'], ['edit', 'تعديل'], ['delete', 'حذف'],
        ['approve', 'اعتماد'], ['reject', 'رفض'], ['print', 'طباعة'], ['export', 'تصدير'],
        ['send', 'إرسال'], ['cancel', 'إلغاء'], ['post', 'ترحيل'], ['closeYear', 'إقفال السنة'],
        ['reopenYear', 'فتح السنة'], ['editAfterApproval', 'تعديل بعد الاعتماد'],
        ['viewFinance', 'عرض المالية'], ['viewBranches', 'عرض الفروع'],
        ['manageUsers', 'إدارة المستخدمين'], ['manageSettings', 'إدارة الإعدادات'],
        ['import', 'استيراد']
    ]);
    const EXTRA_ACTIONS = Object.freeze(['share', 'finalize', 'reopen', 'configure', 'approveRegistration', 'approvePayment']);
    const DATA_TYPES = Object.freeze([
        ['academic', 'بيانات أكاديمية'], ['financial', 'بيانات مالية'],
        ['personnel', 'بيانات الطلاب والموظفين'], ['communication', 'اتصالات وطلبات'],
        ['system', 'بيانات النظام والإعدادات']
    ]);
    const ALL_DATA_TYPES = DATA_TYPES.map(row => row[0]);
    const DATA_SCOPE_ORDER = Object.freeze({ school: 0, branch: 1, assigned: 2, self: 3 });
    const MODULE_DATA_TYPES = Object.freeze({
        documents: 'personnel', students: 'personnel', staff: 'personnel', users: 'personnel', attendance: 'academic',
        grades: 'academic', academic: 'academic', activities: 'academic', reports: 'academic',
        finance: 'financial', recurringExpenses: 'financial', books: 'financial', library: 'academic', inventory: 'financial',
        transport: 'academic', notifications: 'communication', communications: 'communication',
        requests: 'communication', onlineRegistration: 'communication', years: 'system', settings: 'system'
    });
    const ACTION_ALIASES = Object.freeze({
        send: ['share'], share: ['send'], post: ['finalize'], finalize: ['post'],
        reopenYear: ['reopen'], reopen: ['reopenYear'], manageSettings: ['configure'], configure: ['manageSettings']
    });

    function text(value) { return String(value == null ? '' : value).trim(); }
    function same(a, b) { return String(a == null ? '' : a) === String(b == null ? '' : b); }
    function clone(value) { return JSON.parse(JSON.stringify(value == null ? null : value)); }
    const authorizationClock453 = Date;
    function activeUser(user) { return active(user) && user.disabled !== true && user.accountStatus !== 'disabled' && !(authorizationClock453.parse(user.blockedUntil || '') > authorizationClock453.now()); }
    function active(row) { return !!row && row.active !== false && !row.deletedAt && row.accountStatus !== 'deleted' && row.roleTemplateActive !== false; }
    function rows(db, key) { return Array.isArray(db && db[key]) ? db[key] : []; }
    function isSystemAdmin(user) {
        const role = text(user && user.role).toLowerCase().replace(/[\s_-]/g, '');
        return !!user && activeUser(user) && (text(user.username).toLowerCase() === 'admin' || user.isFullAdmin === true || ['admin', 'مديرالنظام'].includes(role));
    }
    function moduleDataType(module) { return MODULE_DATA_TYPES[module] || 'system'; }
    function permissionValue(rule, action) {
        if (!rule || typeof rule !== 'object') return false;
        if (typeof rule[action] === 'boolean') return rule[action];
        for (const alias of ACTION_ALIASES[action] || []) if (typeof rule[alias] === 'boolean') return rule[alias];
        return false;
    }
    function actionAllowed(permissions, module, action) {
        const legacyDocuments = module === 'documents' && permissions && !Object.prototype.hasOwnProperty.call(permissions, 'documents');
        const rule = permissions && permissions[legacyDocuments ? 'students' : module];
        if (rule && rule.view === false) return false;
        if (!permissionValue(rule, action)) return false;
        if (module === 'finance' && action === 'view' && typeof rule.viewFinance === 'boolean' && !rule.viewFinance) return false;
        if (module === 'users' && ['add', 'edit', 'delete'].includes(action) && typeof rule.manageUsers === 'boolean' && !rule.manageUsers) return false;
        if (module === 'settings' && ['add', 'edit', 'delete', 'configure'].includes(action) && typeof rule.manageSettings === 'boolean' && !rule.manageSettings) return false;
        return true;
    }
    function normalizePermissions(modules, source, options) {
        const moduleKeys = Array.isArray(modules) ? modules : Object.keys(modules || {});
        const input = source && typeof source === 'object' ? source : {};
        const legacy = options && options.legacy === true;
        const out = {};
        for (const module of moduleKeys) {
            // Absence carries the old attachment authority; do not turn it into an explicit revocation.
            if (module === 'documents' && legacy && !Object.prototype.hasOwnProperty.call(input, module)) continue;
            const from = input[module] && typeof input[module] === 'object' ? input[module] : {};
            const rule = {};
            for (const [action] of ACTIONS) {
                if (typeof from[action] === 'boolean') rule[action] = from[action];
                else if ((ACTION_ALIASES[action] || []).some(alias => typeof from[alias] === 'boolean')) rule[action] = permissionValue(from, action);
                else if (legacy && action === 'viewFinance' && module === 'finance') rule[action] = from.view === true;
                else if (legacy && action === 'viewBranches' && ['academic', 'reports'].includes(module)) rule[action] = from.view === true;
                else if (legacy && action === 'manageUsers' && module === 'users') rule[action] = from.add === true || from.edit === true || from.delete === true;
                else if (legacy && action === 'manageSettings' && module === 'settings') rule[action] = from.configure === true || from.edit === true;
                else rule[action] = false;
            }
            for (const action of EXTRA_ACTIONS) rule[action] = typeof from[action] === 'boolean' ? from[action] : permissionValue(rule, action);
            out[module] = rule;
        }
        return out;
    }
    function legacyScope() {
        return { branchMode: 'all', branchIds: [], academicYearMode: 'all', academicYearIds: [], financialYearMode: 'all', financialYearIds: [], dataTypes: ALL_DATA_TYPES.slice(), dataScope: 'school', userScope: 'all' };
    }
    function secureScope(actor) {
        const branch = text(actor && actor.branchId);
        return { branchMode: branch ? 'selected' : 'assigned', branchIds: branch ? [branch] : [], academicYearMode: 'active', academicYearIds: [], financialYearMode: 'active', financialYearIds: [], dataTypes: ALL_DATA_TYPES.slice(), dataScope: branch ? 'branch' : 'assigned', userScope: branch ? 'branch' : 'branch' };
    }
    function normalizedIds(value) { return Array.from(new Set((Array.isArray(value) ? value : []).map(text).filter(Boolean))); }
    function normalizeScope(source, fallback) {
        const base = clone(fallback || legacyScope()), input = source && typeof source === 'object' ? source : {};
        const branchModes = new Set(['all', 'assigned', 'selected']), yearModes = new Set(['all', 'active', 'selected']);
        const dataScopes = new Set(['school', 'branch', 'assigned', 'self']), userScopes = new Set(['all', 'branch', 'self']);
        base.branchMode = branchModes.has(input.branchMode) ? input.branchMode : base.branchMode;
        base.academicYearMode = yearModes.has(input.academicYearMode) ? input.academicYearMode : base.academicYearMode;
        base.financialYearMode = yearModes.has(input.financialYearMode) ? input.financialYearMode : base.financialYearMode;
        base.branchIds = normalizedIds(input.branchIds == null ? base.branchIds : input.branchIds);
        base.academicYearIds = normalizedIds(input.academicYearIds == null ? base.academicYearIds : input.academicYearIds);
        base.financialYearIds = normalizedIds(input.financialYearIds == null ? base.financialYearIds : input.financialYearIds);
        const types = normalizedIds(input.dataTypes == null ? base.dataTypes : input.dataTypes).filter(value => ALL_DATA_TYPES.includes(value));
        base.dataTypes = types.length ? types : [];
        base.dataScope = dataScopes.has(input.dataScope) ? input.dataScope : base.dataScope;
        base.userScope = userScopes.has(input.userScope) ? input.userScope : base.userScope;
        return base;
    }
    function restrictGrant(actor, source) {
        const scope = normalizeScope(source, secureScope(actor)), branch = text(actor && actor.branchId);
        if (branch && !isSystemAdmin(actor)) {
            scope.branchMode = 'selected'; scope.branchIds = [branch];
            if (scope.dataScope === 'school') scope.dataScope = 'branch';
            if (scope.userScope === 'all') scope.userScope = 'branch';
        }
        return scope;
    }
    function template(db, role, includeInactive) {
        const list = db && db.v12 && Array.isArray(db.v12.roleTemplates250) ? db.v12.roleTemplates250 : [];
        return list.find(row => same(row && row.id, role) && (includeInactive || active(row))) || null;
    }
    function bindUser(user, role, delegatedOnline) {
        if (!user || !role) return user;
        user.roleTemplatePermissions = clone(role.permissions || {});
        if (delegatedOnline && typeof delegatedOnline === 'object') {
            user.roleTemplatePermissions.onlineRegistration = user.roleTemplatePermissions.onlineRegistration || {};
            for (const action of ['view', 'approveRegistration', 'approvePayment', 'reject']) if (delegatedOnline[action] === true) user.roleTemplatePermissions.onlineRegistration[action] = true;
        }
        user.roleTemplateScope = clone(role.scope || legacyScope());
        user.roleTemplateRoutes = clone(role.routes || {});
        user.roleTemplateTabs = clone(role.tabs || {});
        user.roleTemplateActive = role.active !== false;
        user.roleTemplateUpdatedAt = role.updatedAt || '';
        return user;
    }
    function bindUsers(db, role) {
        let count = 0; const reviewerIds = new Set((db && db.v12 && Array.isArray(db.v12.registrationPeriods) ? db.v12.registrationPeriods : []).flatMap(period => Array.isArray(period.reviewerUserIds) ? period.reviewerUserIds.map(String) : []));
        for (const user of rows(db, 'users')) if (same(user.role, role && role.id)) { const delegated = reviewerIds.has(String(user.id)) ? user.roleTemplatePermissions && user.roleTemplatePermissions.onlineRegistration : null; bindUser(user, role, delegated); count++; }
        return count;
    }
    function effectiveScope(db, user) {
        const role = template(db, user && user.role, true);
        const scope = normalizeScope(role && role.scope || user && user.roleTemplateScope, legacyScope());
        const accountScope = text(user && user.dataScope);
        if (Object.prototype.hasOwnProperty.call(DATA_SCOPE_ORDER, accountScope) && DATA_SCOPE_ORDER[accountScope] > DATA_SCOPE_ORDER[scope.dataScope]) scope.dataScope = accountScope;
        if (text(user && user.branchId) && scope.branchMode === 'assigned') scope.branchIds = [text(user.branchId)];
        return scope;
    }
    function classBranch(db, classId) { const row = rows(db, 'classes').find(item => same(item.id, classId)); return text(row && row.branchId); }
    function studentRecord(db, studentId) { if (studentId == null || studentId === '') return undefined; return rows(db, 'students').find(item => same(item.id, studentId)); }
    function recordBranch(db, record) {
        if (!record || typeof record !== 'object') return '';
        if (text(record.branchId)) return text(record.branchId);
        if (text(record.classId || record.classroomId)) return classBranch(db, record.classId || record.classroomId);
        const student = studentRecord(db, record.studentId || record.pupilId);
        if (student) return text(student.branchId) || classBranch(db, student.classId || student.classroomId);
        const staffId = text(record.staffId || record.teacherId || record.employeeId);
        if (staffId) { const staff = rows(db, 'staff').find(item => same(item.id, staffId)); if (staff) return text(staff.branchId); }
        return '';
    }
    function allowedBranches(scope, user) {
        if (scope.branchMode === 'all') return null;
        if (scope.branchMode === 'selected') return new Set(scope.branchIds.map(String));
        const id = text(user && user.branchId); return new Set(id ? [id] : []);
    }
    function activeAcademicYear(db) { return text(db && db.settings && db.settings.academicYearId) || text(rows(db, 'years').find(row => row.active !== false) && rows(db, 'years').find(row => row.active !== false).id); }
    function activeFinancialYear(db) { return text(db && db.settings && (db.settings.financialYearId || db.settings.fiscalYearId)) || activeAcademicYear(db); }
    function yearAllowed(mode, selected, value, current) {
        if (!value || mode === 'all') return true;
        if (mode === 'active') return same(value, current);
        return selected.some(id => same(id, value));
    }
    function ownerMatches(db, user, record) {
        const uid = text(user && user.id), staffId = text(user && (user.staffId || user.teacherId || user.employeeId)), studentId = text(user && user.studentId), guardianId = text(user && user.guardianId);
        const candidates = ['userId', 'ownerUserId', 'createdBy', 'assignedUserId', 'reviewerUserId', 'recipientUserId'];
        if (uid && candidates.some(key => same(record && record[key], uid))) return true;
        if (staffId && ['staffId', 'teacherId', 'employeeId', 'assignedStaffId'].some(key => same(record && record[key], staffId))) return true;
        if (studentId && same(record && (record.studentId || record.pupilId), studentId)) return true;
        if (guardianId && same(record && record.guardianId, guardianId)) return true;
        const student = studentRecord(db, record && (record.studentId || record.pupilId));
        return !!student && ((studentId && same(student.id, studentId)) || (guardianId && same(student.guardianId, guardianId)));
    }
    function recordAllowedWithScope(db, user, record, context, prepared) {
        if (!activeUser(user)) return false;
        if (isSystemAdmin(user)) return true;
        const role = template(db, user && user.role, true);
        if (role && !active(role)) return false;
        const scope = prepared ? prepared.scope : effectiveScope(db, user), module = context && context.module || '', type = context && context.dataType || moduleDataType(module);
        if (type && !scope.dataTypes.includes(type)) return false;
        const branches = prepared ? prepared.branches : allowedBranches(scope, user), branch = recordBranch(db, record);
        if (branches && branch && !branches.has(branch)) return false;
        const academicYear = text(record && (record.academicYearId || record.yearId));
        if (!yearAllowed(scope.academicYearMode, scope.academicYearIds, academicYear, activeAcademicYear(db))) return false;
        if (type === 'financial') {
            const financialYear = text(record && (record.financialYearId || record.fiscalYearId || record.yearId));
            if (!yearAllowed(scope.financialYearMode, scope.financialYearIds, financialYear, activeFinancialYear(db))) return false;
        }
        if (module === 'users') {
            if (scope.userScope === 'self' && !same(record && record.id, user && user.id)) return false;
            if (scope.userScope === 'branch') { const targetBranch = recordBranch(db, record); if (targetBranch && text(user && user.branchId) !== targetBranch) return false; }
        }
        if (scope.dataScope === 'self' && !ownerMatches(db, user, record) && !(module === 'users' && same(record && record.id, user && user.id))) return false;
        if (scope.dataScope === 'assigned' && branch === '' && !ownerMatches(db, user, record) && record && ['userId', 'ownerUserId', 'assignedUserId', 'studentId', 'staffId', 'teacherId'].some(key => text(record[key]))) return false;
        return true;
    }
    function recordAllowed(db, user, record, context) {
        return recordAllowedWithScope(db, user, record, context, null);
    }
    // A caller may reuse this checker only during one immutable read. The
    // scope stays private; account activity and every row condition stay live.
    // Writes and later requests must use fresh authoritative scope state.
    function createReadScopeChecker(db, user) {
        const scope = effectiveScope(db, user), prepared = { scope, branches: allowedBranches(scope, user) };
        return (record, context) => recordAllowedWithScope(db, user, record, context, prepared);
    }
    function can(db, user, module, action, context) {
        if (isSystemAdmin(user)) return true;
        const role = template(db, user && user.role);
        const reviewer = module === 'onlineRegistration' && (db && db.v12 && Array.isArray(db.v12.registrationPeriods) ? db.v12.registrationPeriods : []).some(period => Array.isArray(period.reviewerUserIds) && period.reviewerUserIds.some(id => same(id, user && user.id)));
        const delegated = reviewer && actionAllowed(user && user.roleTemplatePermissions, module, action);
        if (!role || !activeUser(user) || (!delegated && !actionAllowed(role.permissions, module, action))) return false;
        return !context || !context.record || recordAllowed(db, user, context.record, Object.assign({ module }, context));
    }
    function validateScope(db, scope) {
        const branchIds = new Set([...(db && db.v12 && Array.isArray(db.v12.branches250) ? db.v12.branches250 : []), ...rows(db, 'branches')].filter(active).map(row => text(row.id)));
        const academicIds = new Set(rows(db, 'years').filter(active).map(row => text(row.id)));
        const financialRows = db && db.v12 && Array.isArray(db.v12.financialYears) ? db.v12.financialYears : rows(db, 'financialYears');
        const financialIds = new Set(financialRows.filter(active).map(row => text(row.id)));
        if (scope.branchMode === 'selected' && (!scope.branchIds.length || scope.branchIds.some(id => !branchIds.has(id)))) throw Error('اختر فروعًا فعالة فقط لنطاق الدور.');
        if (scope.academicYearMode === 'selected' && (!scope.academicYearIds.length || scope.academicYearIds.some(id => !academicIds.has(id)))) throw Error('اختر سنوات دراسية صحيحة لنطاق الدور.');
        if (scope.financialYearMode === 'selected' && (!scope.financialYearIds.length || scope.financialYearIds.some(id => !financialIds.has(id)))) throw Error('اختر سنوات مالية صحيحة لنطاق الدور.');
        if (!scope.dataTypes.length) throw Error('اختر نوع بيانات واحدًا على الأقل.');
        return scope;
    }
    function audit(db, actor, action, before, after) {
        db.v12 = db.v12 || {}; db.v12.roleAudit292 = Array.isArray(db.v12.roleAudit292) ? db.v12.roleAudit292 : [];
        const row = { id: 'ROLE-AUDIT-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), at: new Date().toISOString(), action, actorId: actor && actor.id || null, actorUsername: text(actor && actor.username), roleId: text(after && after.id || before && before.id), before: clone(before), after: clone(after) };
        db.v12.roleAudit292.push(row); if (db.v12.roleAudit292.length > 1000) db.v12.roleAudit292.splice(0, db.v12.roleAudit292.length - 1000);
        return row;
    }

    return { activeUser, ACTIONS, EXTRA_ACTIONS, DATA_TYPES, ALL_DATA_TYPES, moduleDataType, actionAllowed, normalizePermissions, legacyScope, secureScope, normalizeScope, restrictGrant, validateScope, template, bindUser, bindUsers, effectiveScope, recordBranch, recordAllowed, createReadScopeChecker, can, isSystemAdmin, audit, clone };
});
