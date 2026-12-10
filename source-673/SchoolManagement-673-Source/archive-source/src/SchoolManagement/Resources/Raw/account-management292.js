(function (root, factory) {
    'use strict';
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.SchoolAccountManagement292 = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
    'use strict';

    const DATA_SCOPES = new Set(['school', 'branch', 'assigned', 'self']);
    const SECRET_KEYS = new Set(['password', 'temporaryPassword', 'passwordHash', 'passwordSalt', 'hash', 'salt']);

    function text(value) { return String(value == null ? '' : value).trim(); }
    function lower(value) { return text(value).toLowerCase(); }
    function same(a, b) { return String(a == null ? '' : a) === String(b == null ? '' : b); }
    function iso(value) {
        const parsed = Date.parse(String(value || ''));
        return Number.isFinite(parsed) ? new Date(parsed).toISOString() : '';
    }
    function nowIso(value) { return iso(value) || new Date().toISOString(); }
    function phoneKey(value) { return text(value).replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) - (c >= '۰' ? 0x6f0 : 0x660))).replace(/[^0-9+]/g, '').replace(/^00/, '+'); }
    function nextUserId(users) {
        const ids = typeof module === 'object' && module.exports ? require('./record-ids302.js') : globalThis.SchoolRecordIds302;
        return ids.next(users || []);
    }
    function isProtected(user) {
        return !!user && (lower(user.username) === 'admin' || user.isFullAdmin === true || (!user.branchId && ['admin','مدير','مديرالنظام'].includes(lower(user.role).replace(/[\s_-]/g,''))));
    }
    function isActor(user, actor) {
        return !!user && !!actor && (same(user.id, actor.id) || (lower(user.username) && lower(user.username) === lower(actor.username)));
    }
    function status(user, at) {
        if (!user) return 'missing';
        if (user.deletedAt || lower(user.accountStatus) === 'deleted') return 'deleted';
        if (user.active === false || user.disabled === true || lower(user.accountStatus) === 'disabled') return 'disabled';
        const blockedUntil = Date.parse(String(user.blockedUntil || ''));
        if (Number.isFinite(blockedUntil) && blockedUntil > Date.parse(nowIso(at))) return 'blocked';
        return 'active';
    }
    function statusLabel(value) {
        return ({ active: 'فعال', disabled: 'موقوف', blocked: 'محظور مؤقتًا', deleted: 'محذوف منطقيًا', missing: 'غير موجود' })[value] || value;
    }
    // A cached roster only proves the last accepted local year state.
    // Never infer exclusion from an old scoped cache that did not carry roster rows.
    function annualStaffAllowed594(db, user) {
        if (!db || !user || isProtected(user) || !['teacher','employee','معلم','مدرس','موظف'].includes(lower(user.role))) return true;
        const academic = typeof module === 'object' && module.exports ? require('./academic-core.js') : globalThis.SchoolAcademicCore;
        const year = academic?.year(db)?.id;
        if (!year || !Array.isArray(db.staffYears) || (!db.settings?.academicBoundariesVersion && !db.staffYears.some(r=>same(r.yearId||r.academicYearId,year)))) return true;
        let linked = text(user.staffId || user.teacherId || user.employeeId);
        if (!linked && text(user.id)) {
            const matches = (Array.isArray(db.staff)?db.staff:[]).filter(s=>same(s.userId||s.accountUserId,user.id));
            if(matches.length===1)linked=text(matches[0].id);
        }
        return !!linked && academic.staffForYear532(db,year,false).some(s=>same(s.id,linked));
    }
    function loginAllowed(user, at, database) {
        if (status(user, at) !== 'active') return false;
        const current = typeof window !== 'undefined' ? window.db : null;
        // Use the current document only when this is its own actual account.
        const own = database || (Array.isArray(current?.users) && current.users.includes(user) ? current : null);
        const template = own?.v12?.roleTemplates250?.find(row => row && same(row.id, user.role));
        if (user.roleTemplateActive === false || template && (template.active === false || template.deletedAt)) return false;
        return annualStaffAllowed594(own,user);
    }
    function publicSnapshot(user) {
        const result = {};
        Object.keys(user || {}).forEach(key => {
            if (!SECRET_KEYS.has(key) && user[key] !== undefined) result[key] = JSON.parse(JSON.stringify(user[key]));
        });
        return result;
    }
    function ensureAudit(db) {
        db.v12 = db.v12 || {};
        db.v12.accountAudit292 = Array.isArray(db.v12.accountAudit292) ? db.v12.accountAudit292 : [];
        return db.v12.accountAudit292;
    }
    function audit(db, actor, action, target, before, after, at, details) {
        const rows = ensureAudit(db);
        const entry = {
            id: 'ACC-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
            at: nowIso(at),
            action,
            actorId: actor && actor.id != null ? actor.id : null,
            actorUsername: text(actor && actor.username) || 'system',
            targetUserId: target && target.id != null ? target.id : null,
            targetUsername: text(target && target.username),
            before: before ? publicSnapshot(before) : null,
            after: after ? publicSnapshot(after) : null,
            details: details || null
        };
        rows.unshift(entry);
        // Keep immutable account history across academic years.
        return entry;
    }
    function activeBranches(db) {
        const modern = db && db.v12 && Array.isArray(db.v12.branches250) ? db.v12.branches250 : null;
        const legacy = Array.isArray(db && db.branches) ? db.branches : [];
        return (modern || legacy).filter(branch => branch && branch.active !== false && !branch.deletedAt);
    }
    function customRoles(db) {
        return (((db || {}).v12 || {}).roleTemplates250 || []).filter(role => role && role.active !== false && !role.deletedAt).map(role => ({ value: String(role.id), label: text(role.name) || String(role.id), custom: true }));
    }
    function roleOptions(db) {
        const builtIn = [
            ['admin', 'مدير النظام'], ['schoolManager', 'مدير المدرسة'], ['manager', 'مدير فرع'], ['vicePrincipal', 'وكيل المدرسة'],
            ['accountant', 'محاسب'], ['cashier', 'أمين صندوق'], ['registrar', 'موظف تسجيل'],
            ['teacher', 'معلم'], ['driver', 'سائق'], ['tailor', 'الخياط'], ['classHead', 'رئيس فصل'], ['employee', 'موظف'],
            ['archivist', 'مسؤول أرشيف'], ['storekeeper', 'أمين مخزن'], ['supervisor', 'مشرف'],
            ['controller', 'مراقب'], ['floorSupervisor', 'مشرف دور'], ['parent', 'ولي أمر'], ['student', 'طالب']
        ].map(item => ({ value: item[0], label: item[1], custom: false }));
        const seen = new Set(builtIn.map(item => item.value));
        customRoles(db).forEach(role => { if (!seen.has(role.value)) { seen.add(role.value); builtIn.push(role); } });
        return builtIn;
    }
    function relatedBranchIds(db, user) {
        const result = new Set();
        if (!user) return result;
        if (text(user.branchId)) result.add(text(user.branchId));
        const staffId = text(user.staffId || user.teacherId || user.employeeId);
        ['staff', 'teachers', 'employees'].forEach(table => {
            (Array.isArray(db && db[table]) ? db[table] : []).forEach(row => {
                if (staffId && same(row.id, staffId) && text(row.branchId)) result.add(text(row.branchId));
            });
        });
        const studentIds = new Set();
        if (text(user.studentId)) studentIds.add(text(user.studentId));
        (Array.isArray(db && db.students) ? db.students : []).forEach(student => {
            if (text(user.guardianId) && same(student.guardianId, user.guardianId)) studentIds.add(text(student.id));
        });
        const classes = Array.isArray(db && db.classes) ? db.classes : [];
        (Array.isArray(db && db.students) ? db.students : []).forEach(student => {
            if (!studentIds.has(text(student.id))) return;
            if (text(student.branchId)) result.add(text(student.branchId));
            const classroom = classes.find(row => same(row.id, student.classId || student.classroomId));
            if (classroom && text(classroom.branchId)) result.add(text(classroom.branchId));
        });
        return result;
    }
    function canManage(db, actor, target) {
        const actorBranch = text(actor && actor.branchId);
        if (!actorBranch || isProtected(actor)) return true;
        if (isActor(target, actor)) return true;
        return relatedBranchIds(db, target).has(actorBranch);
    }
    function validate(db, current, input) {
        const users = Array.isArray(db && db.users) ? db.users : [];
        const name = text(input.name), username = text(input.username), email = input.email === undefined ? current?.email ?? '' : lower(input.email), phone = input.phone === undefined ? current?.phone ?? '' : phoneKey(input.phone);
        if (!name || !username) throw Error('الاسم واسم المستخدم مطلوبان.');
        if (/\s/.test(username)) throw Error('اسم المستخدم لا يحتوي مسافات.');
        if (input.email !== undefined && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('صيغة البريد الإلكتروني غير صحيحة.');
        if (input.phone !== undefined && phone && phone.replace(/\D/g, '').length < 7) throw Error('رقم الهاتف قصير أو غير صحيح.');
        if (lower(username) === 'admin' && lower(current?.username) !== 'admin')
            throw Error('اسم المستخدم admin محجوز لحساب الإدارة الأصلي.');
        const other = user => !current || !same(user.id, current.id);
        if (users.some(user => other(user) && lower(user.username) === lower(username))) throw Error('اسم المستخدم مستخدم من حساب آخر، بما في ذلك الحسابات المحذوفة منطقيًا.');
        if (input.email !== undefined && email && email !== lower(current?.email) && users.some(user => other(user) && lower(user.email) === email)) throw Error('البريد الإلكتروني مستخدم من حساب آخر.');
        if (input.phone !== undefined && phone && phone !== phoneKey(current?.phone) && users.some(user => other(user) && phoneKey(user.phone) === phone)) throw Error('رقم الهاتف مستخدم من حساب آخر.');
        const wholeSchool527 = input.role === 'schoolManager' || current && current.role === 'manager' && !current.branchId && input.role === 'manager';
        const role = wholeSchool527 ? 'manager' : ['driver','سائق'].includes(lower(input.role)) ? 'driver' : text(input.role) || 'employee', branchId = text(input.branchId === undefined ? current?.branchId : input.branchId);
        const previousScope = current?.role === role && text(current.branchId) === branchId ? current.dataScope : undefined;
        const requestedScope = input.dataScope === undefined ? previousScope : input.dataScope;
        const scope = role==='registrar' && !branchId && !activeBranches(db).length && ['assigned','school','',undefined].includes(requestedScope) ? 'school' : DATA_SCOPES.has(requestedScope) ? requestedScope : (branchId ? 'branch' : 'assigned');
        // A whole-school manager is the existing unbranched manager role;
        // never silently turn this account into a branch manager.
        if (wholeSchool527 && branchId) throw Error('مدير المدرسة لا يتبع فرعًا. امسح حقل الفرع قبل الحفظ.');
        if (branchId && !activeBranches(db).some(branch => same(branch.id, branchId))) throw Error('الفرع المحدد غير موجود أو غير فعال.');
        if (role === 'registrar' && scope === 'branch' && !branchId) throw Error('موظف التسجيل: اختر الفرع المكلّف به قبل الحفظ.');
        if (role === 'registrar' && (!current || current.role !== role) && !['school','branch'].includes(scope)) throw Error('موظف التسجيل: اختر نطاق البيانات «المدرسة» أو «الفرع».');
        if (role === 'manager' && !wholeSchool527 && !branchId) throw Error('يجب ربط مدير الفرع بفرع فعال.');
        let driverStaffId509 = '';
        if (role === 'driver') {
            driverStaffId509 = text(input.staffId || current && current.staffId);
            const staff = (Array.isArray(db.staff) ? db.staff : []).find(row => same(row.id, driverStaffId509) && row.active !== false && !row.deletedAt);
            if (!staff) throw Error('اختر سجل السائق الفعال من الكادر لربط حساب الدخول به.');
            if (branchId && text(staff.branchId) && !same(branchId, staff.branchId)) throw Error('السائق خارج الفرع المحدد للحساب.');
            if (users.some(user => other(user) && ['driver','سائق'].includes(lower(user.role)) && user.active !== false && !user.deletedAt && same(user.staffId, driverStaffId509))) throw Error('السائق مرتبط بحساب فعال آخر؛ افتح حسابه أو أوقفه أولًا.');
        }
        let tailorSupplierId = '';
        if (role === 'tailor') {
            tailorSupplierId = text(input.tailorSupplierId || current && current.tailorSupplierId);
            if (branchId || lower(username)==='admin') throw Error('حساب الخياط مرتبط بمورد وليس بإدارة أو فرع.');
            if (!(db.suppliers||[]).some(s=>same(s.id,tailorSupplierId)&&s.active!==false&&!s.deletedAt)) throw Error('اختر الخياط من الموردين الفعالين.');
            if (users.some(u=>other(u)&&u.role==='tailor'&&same(u.tailorSupplierId,tailorSupplierId)&&u.active!==false&&!u.deletedAt)) throw Error('هذا الخياط مرتبط بحساب فعال آخر.');
        }
        const blockReason = text(input.blockReason === undefined ? current?.blockReason : input.blockReason);
        let blockedUntil = iso(input.blockedUntil === undefined ? current?.blockedUntil : input.blockedUntil);
        if (blockedUntil && Date.parse(blockedUntil) <= Date.now()) blockedUntil = '';
        if (blockedUntil && !blockReason && (input.blockedUntil !== undefined || input.blockReason !== undefined)) throw Error('اكتب سبب الحظر المؤقت.');
        return { name, username, email, phone, role, branchId, dataScope: ['driver','tailor'].includes(role) ? 'assigned' : role === 'manager' ? (branchId ? 'branch' : 'school') : scope, blockedUntil, blockReason, ...(role === 'driver' ? { staffId: driverStaffId509 } : {}), ...(role === 'tailor' ? {tailorSupplierId} : {}) };
    }
    function sessionFingerprint(user) {
        return [user && user.active, user && user.deletedAt, user && user.blockedUntil, user && user.role, user && user.branchId, user && user.dataScope, user && user.staffId, user && user.tailorSupplierId].map(value => String(value == null ? '' : value)).join('|');
    }
    function save(db, actor, current, input, at) {
        if (!db || typeof db !== 'object') throw Error('قاعدة بيانات الحسابات غير متاحة.');
        db.users = Array.isArray(db.users) ? db.users : [];
        const creating = !current, before = current ? JSON.parse(JSON.stringify(current)) : null, stamp = nowIso(at), actorBranch = text(actor && actor.branchId), scopedInput = Object.assign({}, input);
        if (current && !canManage(db, actor, current)) throw Error('لا يمكن إدارة حساب خارج نطاق فرعك.');
        if (actorBranch && !isProtected(actor)) {
            if (text(scopedInput.branchId) && text(scopedInput.branchId) !== actorBranch) throw Error('لا يمكن ربط الحساب بفرع خارج نطاقك.');
            scopedInput.branchId = actorBranch;
            if ((scopedInput.dataScope ?? current?.dataScope) === 'school') scopedInput.dataScope = 'branch';
        }
        if (scopedInput.role === 'schoolManager') {
            const role = lower(actor && actor.role).replace(/[\\s_-]/g, '');
            const fullRole = ['admin', 'manager', 'schoolmanager', 'مدير', 'مديرالنظام', 'مديرالمدرسة'].includes(role);
            const authorized = !!actor && actor.active !== false && !actor.deletedAt && (isProtected(actor) || fullRole && !actorBranch && db.settings?.branchScoped !== true && db.v12?.branchScope250 !== true);
            if (!authorized) throw Error('إنشاء مدير مدرسة كامل يحتاج حساب مدير المدرسة الحالي أو مدير النظام، وليس مدير فرع.');
        }
        if (scopedInput.role==='tailor'||current?.role==='tailor') {
            if (!actor || !loginAllowed(actor) || actorBranch || db.settings?.branchScoped===true || !(isProtected(actor)||['manager','schoolManager','مدير','مدير المدرسة'].includes(actor.role))) throw Error('إنشاء حساب الخياط متاح للمدير العام فقط.');
            if (current && current.role!==scopedInput.role) throw Error('لا تحول حسابًا قائمًا إلى دور الخياط أو العكس؛ أنشئ حسابًا مستقلًا.');
        }
        const clean = validate(db, current, scopedInput);
        // The authoritative annual roster is read only; never delete historical staff or accounts.
        const annual594 = typeof module === 'object' && module.exports ? require('./academic-core.js') : globalThis.SchoolAcademicCore;
        const year594 = annual594?.year(db)?.id;
        const bounded594 = year594 && Array.isArray(db.staffYears) && (!!db.settings?.academicBoundariesVersion || db.staffYears.some(r=>same(r.yearId||r.academicYearId,year594)));
        const link594 = text(scopedInput.prepared527?.staffId ?? scopedInput.prepared527?.teacherId ?? scopedInput.prepared527?.employeeId ?? scopedInput.staffId ?? current?.staffId ?? current?.teacherId ?? current?.employeeId);
        const staffRole594 = ['teacher','employee','معلم','مدرس','موظف'].includes(lower(clean.role));
        const active = input.active === undefined ? creating || status(current, stamp) !== 'disabled' : input.active !== false;
        if (bounded594 && staffRole594 && active && (creating || current?.active === false || current?.deletedAt || !same(link594,current?.staffId||current?.teacherId||current?.employeeId) || current?.role !== clean.role)) {
            if (!annual594.staffForYear532(db,year594,false,{actor,branchId:clean.branchId}).some(s=>same(s.id,link594)))
                throw Error('اختر معلماً أو موظفاً فعالاً من كوادر السنة الدراسية الحالية قبل إنشاء الحساب أو إعادة تفعيله.');
        }
        const actorTemplate = (((db || {}).v12 || {}).roleTemplates250 || []).find(row => row && row.active !== false && !row.deletedAt && same(row.id, actor && actor.role));
        if (actorTemplate) {
            if (['admin', 'manager'].includes(clean.role) || input.isFullAdmin === true) throw Error('الدور المفوض لا يستطيع إنشاء أو ترقية حساب إدارة كامل.');
            const order = { school: 0, branch: 1, assigned: 2, self: 3 }, actorScope = actorTemplate.scope && actorTemplate.scope.dataScope || 'school';
            if (order[clean.dataScope] < order[actorScope]) throw Error('لا يمكن منح الحساب نطاق بيانات أوسع من نطاق دورك.');
        }
        if (clean.role.startsWith('role250') && !(((db || {}).v12 || {}).roleTemplates250 || []).some(row => row && row.active !== false && !row.deletedAt && same(row.id, clean.role))) throw Error('الدور المخصص غير موجود أو موقوف.');
        const user = current || { id: nextUserId(db.users), createdAt: stamp, sessionVersion: 0 };
        const contacts = typeof module === 'object' && module.exports ? require('./guardian-provision292.js') : globalThis.SchoolGuardianProvision292;
        const candidate = Object.assign({}, user, scopedInput.prepared527, clean, { id: user.id });
        if (candidate.guardianId != null && candidate.studentId == null) {
            const guardian = (db.guardians || []).find(g => same(g.id, candidate.guardianId));
            if (guardian) candidate.phone = guardian.phone || guardian.mobile || '';
        }
        const prospective = Object.assign({}, db, { users: db.users.filter(u => !same(u.id, candidate.id)).concat(candidate) });
        contacts.validateContacts682(db, prospective, [{path:['users',{id:candidate.id}]}]);
        if (isProtected(user)) {
            if (clean.role !== (text(user.role) || 'admin') || clean.branchId !== text(user.branchId) || input.active === false || clean.blockedUntil || input.restore === false)
                throw Error('لا يمكن تعطيل حساب مدير النظام المحمي أو تغيير نطاقه أو دوره.');
            if ((lower(clean.username) !== lower(user.username) || scopedInput.prepared527?.passwordHash) &&
                (!same(actor?.id, user.id) || !loginAllowed(actor)))
                throw Error('يغيّر مدير النظام اسم دخوله وكلمة مروره من حسابه الشخصي.');
            clean.dataScope = user.dataScope ?? (clean.branchId ? 'branch' : 'school');
            if(lower(user.username)==='admin' && lower(clean.username)!=='admin' && !user.isFullAdmin &&
                ['manager','schoolmanager','مديرالمدرسة','مديرالمدرسه'].includes(lower(user.role).replace(/[\s_-]/g,''))) user.isFullAdmin=true;
        }
        const branches = activeBranches(db), managerBranch = clean.role === 'manager' ? branches.find(branch => same(branch.id, clean.branchId)) : null;
        if (managerBranch && text(managerBranch.managerUserId) && !same(managerBranch.managerUserId, user.id)) {
            const assigned = db.users.find(row => same(row.id, managerBranch.managerUserId) && status(row, stamp) !== 'deleted');
            if (assigned) throw Error('الفرع مرتبط بمدير آخر؛ غيّر مدير الفرع من شاشة الفروع أو أوقف الارتباط أولًا.');
        }
        const oldFingerprint = sessionFingerprint(user);
        if (input.active !== undefined && Object.prototype.hasOwnProperty.call(user, 'disabled')) user.disabled = !active;
        const verified = (flag, value, previous) => Boolean(value) && (input[flag] === undefined ? user[flag] === true && value === previous : input[flag] === true);
        Object.assign(user, {
            name: clean.name,
            username: clean.username,
            email: clean.email,
            phone: clean.phone,
            role: clean.role,
            branchId: clean.branchId || null,
            dataScope: clean.dataScope,
            phoneVerified: verified('phoneVerified', phoneKey(clean.phone), phoneKey(user.phone)),
            emailVerified: verified('emailVerified', lower(clean.email), lower(user.email)),
            mustChangePassword: creating || (input.mustChangePassword === undefined ? user.mustChangePassword === true : input.mustChangePassword === true),
            forcePasswordChange: creating || (input.mustChangePassword === undefined ? user.forcePasswordChange === true : input.mustChangePassword === true),
            active,
            blockedUntil: clean.blockedUntil || null,
            blockReason: clean.blockedUntil ? clean.blockReason : '',
            accountStatus: !active || user.disabled === true ? 'disabled' : (clean.blockedUntil ? 'blocked' : 'active'),
            updatedAt: stamp,
            updatedBy: actor && actor.id != null ? actor.id : null
        });
        // Prepare credentials and account permissions before capturing their public audit.
        // Never copy arbitrary input keys (identity, audit and session counters stay owned here).
        const extra527=input.prepared527;
        if(extra527!=null){
            if(typeof extra527!=='object'||Array.isArray(extra527))throw Error('بيانات تجهيز الحساب غير صالحة.');
            const permitted527=new Set(['staffId','teacherId','employeeId','studentId','guardianId','classId','officePermissions','financialAccountId','cashboxId','assignedFinancialAccountId','allowedFinancialAccountIds','passwordHash','passwordSalt','passwordAlgorithm','passwordVersion','passwordResetAt','deviceKeyHash680','schoolKeyFirstDevice720']);
            if(Object.hasOwn(extra527,'schoolKeyFirstDevice720')&&(!creating||clean.role!=='admin'||extra527.schoolKeyFirstDevice720!==true))throw Error('إعداد اعتماد المدير خاص بإنشاء حساب مدير النظام.');
            for(const key of Object.keys(extra527))if(!permitted527.has(key))throw Error('حقل تجهيز الحساب غير معتمد: '+key);
            Object.assign(user,JSON.parse(JSON.stringify(extra527)));
            if (Object.prototype.hasOwnProperty.call(user, 'accountId') && Object.prototype.hasOwnProperty.call(extra527, 'financialAccountId'))
                user.accountId = extra527.financialAccountId;
        }
        if(clean.role==='manager')user.branchManager=!!clean.branchId;
        else if(Object.prototype.hasOwnProperty.call(user,'branchManager'))user.branchManager=false;
        if (clean.role === 'driver') {
            user.staffId = clean.staffId;
            for (const key of ['studentId','guardianId','teacherId','employeeId','classId']) delete user[key];
        }
        if (clean.role === 'tailor') {
            user.tailorSupplierId=clean.tailorSupplierId;
            user.isFullAdmin=false;user.officePermissions={};
            for(const k of ['staffId','teacherId','employeeId','studentId','guardianId','studentIds','classId','financialAccountId','cashboxId','assignedFinancialAccountId','allowedFinancialAccountIds','permissions','v12Permissions','permissionsV1393T','roleTemplateId','roleTemplatePermissions','roleTemplateActive'])delete user[k];
        }
        // Persistence reconciles guardian aliases. Capture that same canonical
        // account before its immutable audit, including all linked children.
        if (user.guardianId != null && user.studentId == null) {
            const guardian529 = (Array.isArray(db.guardians) ? db.guardians : []).find(row => row && same(row.id, user.guardianId));
            if (guardian529) {
                const name529 = text(guardian529.fullName || guardian529.name).replace(/\s+/g, ' ');
                user.name = name529; user.fullName = name529;
                if (Object.prototype.hasOwnProperty.call(user, 'displayName')) user.displayName = name529;
                user.phone = guardian529.phone || guardian529.mobile || '';
                user.studentIds = (Array.isArray(db.students) ? db.students : []).filter(row => same(row.guardianId, guardian529.id)).map(row => row.id);
            }
        }
        const roleTemplate = (((db || {}).v12 || {}).roleTemplates250 || []).find(row => row && row.active !== false && !row.deletedAt && same(row.id, clean.role));
        if (roleTemplate) {
            user.roleTemplatePermissions = JSON.parse(JSON.stringify(roleTemplate.permissions || {}));
            user.roleTemplateScope = JSON.parse(JSON.stringify(roleTemplate.scope || {}));
            user.roleTemplateRoutes = JSON.parse(JSON.stringify(roleTemplate.routes || {}));
            user.roleTemplateTabs = JSON.parse(JSON.stringify(roleTemplate.tabs || {}));
            user.roleTemplateActive = true;
            user.roleTemplateUpdatedAt = roleTemplate.updatedAt || stamp;
        } else {
            delete user.roleTemplatePermissions; delete user.roleTemplateScope; delete user.roleTemplateRoutes; delete user.roleTemplateTabs; delete user.roleTemplateUpdatedAt;
            const inactiveTemplate = (((db || {}).v12 || {}).roleTemplates250 || []).some(row => row && same(row.id, clean.role));
            if (inactiveTemplate) user.roleTemplateActive = false;
            else delete user.roleTemplateActive;
        }
        if (input.restore === true) {
            delete user.deletedAt; delete user.deletedBy;
            user.active = true; user.accountStatus = clean.blockedUntil ? 'blocked' : 'active';
            user.restoredAt = stamp; user.restoredBy = actor && actor.id != null ? actor.id : null;
        }
        if ((creating || before && before.role !== clean.role) && clean.role === 'archivist' && !roleTemplate && !Object.prototype.hasOwnProperty.call(user.officePermissions || {}, 'documents')) {
            user.officePermissions = Object.assign({}, user.officePermissions, { documents: { view: true, add: true, edit: true, print: true, export: true, approve: false, reject: false, delete: false, configure: false, manageSettings: false } });
        }
        if (creating) db.users.push(user);
        branches.forEach(branch => {
            if (same(branch.managerUserId, user.id) && (!managerBranch || !same(branch.id, managerBranch.id))) {
                branch.managerUserId = '';
                branch.updatedAt = stamp;
                branch.updatedBy = actor && actor.id != null ? actor.id : null;
            }
        });
        if (managerBranch) {
            managerBranch.managerUserId = String(user.id);
            managerBranch.updatedAt = stamp;
            managerBranch.updatedBy = actor && actor.id != null ? actor.id : null;
        }
        if(managerBranch?.isMain===true&&creating&&(!actorBranch||isProtected(actor))){
            user.mainBranchAdmin680=true;user.isFullAdmin=true;user.dataScope='school';
        }
        const securityChanged = oldFingerprint !== sessionFingerprint(user);
        if (!creating && securityChanged) {
            user.sessionVersion = Number(user.sessionVersion || 0) + 1;
            user.sessionsEndedAt = stamp;
            user.sessionsEndedBy = actor && actor.id != null ? actor.id : null;
        }
        const savedAudit527=audit(db, actor, creating ? 'create' : (input.restore === true ? 'restore' : 'update'), user, before, user, stamp, { securityChanged });
        return { user, creating, securityChanged, audit527:savedAudit527 };
    }
    // Complete an owned save after the class-head linkage, before persistence.
    function finishSave527(result) {
        const row=result?.audit527,user=result?.user;if(!row||!user||!same(row.targetUserId,user.id))throw Error('تعذر إكمال تدقيق الحساب الجاري.');
        const changed=!row.before||sessionFingerprint(row.before)!==sessionFingerprint(user);
        if(!result.creating&&changed&&Number(user.sessionVersion||0)===Number(row.before?.sessionVersion||0)){user.sessionVersion=Number(user.sessionVersion||0)+1;user.sessionsEndedAt=row.at;user.sessionsEndedBy=row.actorId;}
        result.securityChanged=changed;row.details={securityChanged:changed};row.after=publicSnapshot(user);return result;
    }
    function softDelete(db, actor, ids, at) {
        const wanted = new Set((ids || []).map(String)), stamp = nowIso(at), changed = [], skipped = [];
        (Array.isArray(db && db.users) ? db.users : []).forEach(user => {
            if (!wanted.has(String(user.id))) return;
            if (isProtected(user) || isActor(user, actor) || !canManage(db, actor, user)) { skipped.push(user); return; }
            if (status(user, stamp) === 'deleted') return;
            const before = JSON.parse(JSON.stringify(user));
            Object.assign(user, { active: false, accountStatus: 'deleted', deletedAt: stamp, deletedBy: actor && actor.id != null ? actor.id : null, sessionVersion: Number(user.sessionVersion || 0) + 1, sessionsEndedAt: stamp, sessionsEndedBy: actor && actor.id != null ? actor.id : null, updatedAt: stamp });
            for (const branch of activeBranches(db)) {
                let detached = false;
                for (const field of ['managerUserId','controllerUserId']) {
                    if (text(branch[field]) && same(branch[field], user.id)) { branch[field]=''; detached=true; }
                }
                if (detached) { branch.updatedAt=stamp; branch.updatedBy=actor.id; }
            }
            audit(db, actor, 'softDelete', user, before, user, stamp);
            changed.push(user);
        });
        return { changed, skipped };
    }
    function restore(db, actor, id, at) {
        const user = (Array.isArray(db && db.users) ? db.users : []).find(row => same(row.id, id));
        if (!user) throw Error('الحساب غير موجود.');
        if (!canManage(db, actor, user)) throw Error('لا يمكن إدارة حساب خارج نطاق فرعك.');
        if (status(user, at) !== 'deleted') throw Error('الحساب غير محذوف منطقيًا.');
        return save(db, actor, user, Object.assign(publicSnapshot(user), { active: true, restore: true, blockedUntil: '', blockReason: '' }), at).user;
    }
    function endSessions(db, actor, id, at) {
        const user = (Array.isArray(db && db.users) ? db.users : []).find(row => same(row.id, id));
        if (!user) throw Error('الحساب غير موجود.');
        if (!canManage(db, actor, user)) throw Error('لا يمكن إدارة حساب خارج نطاق فرعك.');
        if (isProtected(user) || isActor(user, actor)) throw Error('لا يمكن إنهاء جلسات حساب مدير النظام المحمي أو الحساب الجاري من هنا.');
        const before = JSON.parse(JSON.stringify(user)), stamp = nowIso(at);
        user.sessionVersion = Number(user.sessionVersion || 0) + 1;
        user.sessionsEndedAt = stamp; user.sessionsEndedBy = actor && actor.id != null ? actor.id : null; user.updatedAt = stamp;
        audit(db, actor, 'endSessions', user, before, user, stamp);
        return user;
    }

    function portalRole(user) {
        const core = typeof module === 'object' && module.exports ? require('./portal-core.js') : globalThis.SchoolPortalCore;
        return core.role(user || {});
    }
    function parentFinanceReadCandidates(db) {
        return (Array.isArray(db && db.users) ? db.users : []).filter(user =>
            portalRole(user) === 'parent' && status(user) === 'active' &&
            [user.v12Permissions, user.permissionsV1393T].some(map => map && map.finance && map.finance.view === false));
    }
    // Explicit administrator action, never a login migration: retain deliberate
    // denials until the administrator chooses to enable this one read permission.
    function enableParentFinanceRead(db, actor, at) {
        const actorRole = portalRole(actor);
        if (!actor || status(actor, at) !== 'active' || !(isProtected(actor) || ['admin', 'مدير', 'مديرالنظام'].includes(actorRole)))
            throw Error('تفعيل عرض مالية الأبناء متاح لمدير النظام فقط.');
        const users = parentFinanceReadCandidates(db), stamp = nowIso(at), before = [];
        users.forEach(user => {
            before.push({ userId: user.id, v12View: user.v12Permissions?.finance?.view, targetedView: user.permissionsV1393T?.finance?.view });
            ['v12Permissions', 'permissionsV1393T'].forEach(key => {
                user[key] = user[key] || {};
                user[key].finance = Object.assign({}, user[key].finance, { view: true });
            });
            user.updatedAt = stamp;
            user.updatedBy = actor.id;
        });
        const template = db?.v12?.roleTemplates?.parent;
        const templateChanged = !!template && template.finance?.view !== true;
        if (templateChanged) template.finance = Object.assign({}, template.finance, { view: true });
        if (users.length || templateChanged)
            audit(db, actor, 'enableParentFinanceRead', null, { users: before }, { financeView: true }, stamp,
                { count: users.length, templateChanged, readOnly: true });
        return { count: users.length, templateChanged };
    }

    return {finishSave527, status, statusLabel, loginAllowed, annualStaffAllowed594, isProtected, publicSnapshot, activeBranches, roleOptions, relatedBranchIds, canManage, validate, save, softDelete, restore, endSessions, parentFinanceReadCandidates, enableParentFinanceRead };
});
