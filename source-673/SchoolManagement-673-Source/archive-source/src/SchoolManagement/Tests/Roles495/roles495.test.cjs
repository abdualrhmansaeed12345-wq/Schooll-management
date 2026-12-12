'use strict';
// Pure, synthetic Node/VM regression. No browser, native bridge, network or process APIs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = process.env.SCHOOL_ROLES495_SOURCE_ROOT || path.resolve(__dirname, '../..');
const clone = value => JSON.parse(JSON.stringify(value));
const source = name => fs.readFileSync(path.join(root, 'Resources/Raw', name + '.js'), 'utf8');

function fixture(role = 'accountant') {
  const user = { id: 'ROLE495-U', username: 'fixture_user', name: 'Synthetic role', role, active: true, financialAccountId: 'CASH-1', branchId: 'B1', dataScope: 'branch' };
  const admin = { id: 'ROLE495-A', username: 'fixture_owner', name: 'Synthetic owner', role: 'admin', isFullAdmin: true, active: true };
  const db = { settings: { schoolCode: 'SCH-SYNTHETIC-495', academicYearId: 'Y1', baseCurrency: 'YER', schoolType: 'private' }, users: [admin, user],
    years: [{ id: 'Y1', name: 'Synthetic year', active: true, start: '2026-01-01', end: '2026-12-31' }],
    classes: [{ id: 'C1', name: 'Synthetic class', branchId: 'B1', yearId: 'Y1', gradeOrder: 1, active: true }],
    students: [{ id: 'S1', name: 'Synthetic student', classId: 'C1', branchId: 'B1', active: true }],
    enrollments: [{ id: 'E1', studentId: 'S1', classId: 'C1', yearId: 'Y1', branchId: 'B1', active: true }],
    suppliers: [{ id: 'SUP-ADMIN', name: 'Existing supplier from administrator', active: true }],
    feePlans: [{ id: 'FEE-ADMIN', name: 'Existing class fee from administrator', classId: 'C1', yearId: 'Y1', branchId: 'B1', schoolType: 'private', term: 'الفصل الأول', amount: 120, active: true }],
    feeRangePlans: [], financialAccounts: [{ id: 'CASH-1', name: 'Assigned cashbox', type: 'cash', active: true, currency: 'YER' }],
    financialVouchers: [], invoices: [], bookPurchases: [], staff: [], subjects: [],
    v12: { roleTemplates250: [], branches250: [{ id: 'B1', name: 'Synthetic branch', active: true }], operationLedger: [] } };
  return { db, user, admin };
}

function environment(role = 'accountant') {
  const f = fixture(role), events = new Map(), memory = new Map(), nodes = new Map();
  const node = () => ({ value: '', innerHTML: '', dataset: {}, querySelector: () => null, querySelectorAll: () => [], classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, remove() {}, addEventListener() {}, setAttribute() {}, removeAttribute() {} });
  const document = { readyState: 'loading', hidden: false, body: node(), querySelector: () => null, querySelectorAll: () => [],
    getElementById: id => nodes.get(id) || null, createElement: node,
    addEventListener: (name, fn) => { const list = events.get(name) || []; list.push(fn); events.set(name, list); } };
  const c = vm.createContext({ console, Buffer, document, structuredClone: clone, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    MutationObserver: class { observe() {} }, localStorage: { getItem: key => memory.get(key) || null, setItem: (key, value) => memory.set(key, String(value)) },
    db: f.db, currentUser: f.user, crypto: { getRandomValues: values => values.fill(17) } });
  c.window = c;
  c.addEventListener = document.addEventListener;
  for (const name of ['record-ids302', 'guardian-provision292', 'accounting-v56-core', 'financial-year326-core', 'role-permissions292-core', 'account-management292', 'erp-core', 'finance-core', 'fee-settings292-core', 'financial-management292-core', 'student-attachments292-core', 'student-management292-core']) vm.runInContext(source(name), c, { filename: name + '.js' });
  c.SchoolErpCore.init(f.db);
  c.SchoolWorkspaceCore = { admin: user => c.SchoolErpCore.admin(user) };
  c.SchoolPortalCore = { ...require('../../Resources/Raw/portal-core.js'), role: user => c.SchoolErpCore.role(user), today: () => '2026-11-05' };
  c.SchoolNavigation = { canonical: route => route, catalog: () => ['bookSuppliers', 'bookPurchases', 'classFees', 'invoices', 'financeV8', 'payments', 'inventory', 'textbooksV12', 'students', 'yearsArchiveV1393R', 'reportsV1393R', 'syncTenantV12'].map(route => ({ route, label: route })), catalogAll: () => [] };
  let markup = '', title = '', notices = [];
  c.setContent = (t, html) => { title = t; markup = html; nodes.set('erpSupplierSearch326', node()); nodes.set('erpSuppliers326', node()); };
  c.closeDrawer = () => {};
  c.toast = value => notices.push(String(value));
  c.SchoolQuery326 = { available: () => false, defaults: value => value, scopeKey: () => JSON.stringify(f.user) };
  for (const name of ['erp', 'office', 'finance-center-v54', 'role-templates250', 'role-templates253']) vm.runInContext(source(name), c, { filename: name + '.js' });
  c.SchoolRoleTemplates250.patchCore();
  return { ...f, c, events, memory, nodes, markup: () => markup, title: () => title, notices: () => notices };
}

const defaults = {
  accountant: { allow: [['finance', 'add'], ['finance', 'edit'], ['books', 'view'], ['reports', 'export']], deny: [['finance', 'configure'], ['finance', 'manageSettings'], ['finance', 'approve'], ['finance', 'closeYear'], ['finance', 'reopenYear'], ['years', 'closeYear'], ['students', 'edit']] },
  cashier: { allow: [['finance', 'view'], ['finance', 'add'], ['finance', 'print']], deny: [['finance', 'edit'], ['finance', 'approve'], ['finance', 'configure'], ['finance', 'delete'], ['books', 'add'], ['years', 'closeYear']] },
  archivist: { allow: [['documents', 'view'], ['documents', 'add'], ['documents', 'edit'], ['students', 'view'], ['students', 'print'], ['years', 'view']], deny: [['reports', 'view'], ['reports', 'export'], ['documents', 'approve'], ['documents', 'delete'], ['students', 'add'], ['students', 'edit'], ['students', 'delete'], ['grades', 'edit'], ['finance', 'view'], ['years', 'closeYear'], ['years', 'reopenYear']] },
  storekeeper: { allow: [['books', 'view'], ['books', 'add'], ['inventory', 'add'], ['inventory', 'edit'], ['reports', 'print']], deny: [['inventory', 'approve'], ['inventory', 'configure'], ['inventory', 'viewCost'], ['books', 'configure'], ['finance', 'add'], ['years', 'closeYear']] }
};
for (const [role, matrix] of Object.entries(defaults)) test(role + ' operational defaults never imply administration', () => {
  const { c, db, user } = environment(role);
  for (const [module, action] of matrix.allow) assert.equal(c.SchoolErpCore.can(db, user, module, action), true, module + '.' + action);
  for (const [module, action] of matrix.deny) assert.equal(c.SchoolErpCore.can(db, user, module, action), false, module + '.' + action);
});

for (const role of Object.keys(defaults)) test('saving built-in ' + role + ' does not manufacture a revoked template', () => {
  const { c, db, user, admin } = environment(role);
  const result = c.SchoolAccountManagement292.save(db, admin, user, { ...user, email: '', phone: '' });
  assert.equal(result.user.id, 'ROLE495-U');
  assert.equal(result.user.branchId, 'B1');
  assert.equal(result.user.dataScope, 'branch');
  assert.equal(c.SchoolRolePermissions292Core.activeUser(result.user), true);
  assert.equal(c.SchoolErpCore.office(result.user), true);
});

test('inactive saved template remains denied; missing custom role cannot be saved', () => {
  const { c, db, user, admin } = environment();
  db.v12.roleTemplates250.push({ id: 'accountant', active: false, permissions: { finance: { view: true, add: true } } });
  c.SchoolAccountManagement292.save(db, admin, user, { ...user, email: '', phone: '' });
  assert.equal(c.SchoolErpCore.can(db, user, 'finance', 'add'), false);
  assert.throws(() => c.SchoolAccountManagement292.save(db, admin, user, { ...user, role: 'role250missing' }), /الدور المخصص/);
});

test('explicit deny and live template override every operational fallback', () => {
  const { c, db, user } = environment();
  user.officePermissions = { finance: { view: true, add: false, configure: true } };
  assert.equal(c.SchoolErpCore.can(db, user, 'finance', 'add'), false);
  assert.equal(c.SchoolErpCore.can(db, user, 'finance', 'configure'), true);
  db.v12.roleTemplates250.push({ id: 'accountant', active: true, permissions: { finance: { view: true, add: true, configure: false } } });
  assert.equal(c.SchoolErpCore.can(db, user, 'finance', 'add'), true);
  assert.equal(c.SchoolErpCore.can(db, user, 'finance', 'configure'), false);
  assert.equal(c.SchoolErpCore.can(db, user, 'books', 'view'), false);
});

test('finance management default agrees with ERP for sensitive actions', () => {
  for (const role of ['accountant', 'cashier']) {
    const { c, db, user } = environment(role);
    for (const action of ['view', 'add', 'edit', 'approve', 'closeYear', 'reopenYear', 'configure', 'manageSettings', 'delete']) assert.equal(c.SchoolFinancialManagement292Core.permission(user, action), c.SchoolErpCore.can(db, user, 'finance', action), role + ':' + action);
  }
});

test('accountant supplier route and finance tab expose the existing shared supplier', () => {
  const h = environment();
  assert.equal(h.c.SchoolOffice.permittedRoute('bookSuppliers'), true);
  h.memory.set('school-finance-center293|SCH-SYNTHETIC-495|ROLE495-U', JSON.stringify({ tab: 'suppliers' }));
  assert.equal(h.c.SchoolFinanceCenterV54.show(), true);
  assert.match(h.markup(), /data-fc-tab="suppliers"/);
  assert.match(h.markup(), /data-fc-route="bookSuppliers"/);
  assert.deepEqual(h.db.suppliers.map(x => x.id), ['SUP-ADMIN']);
});

test('existing class fee is viewable without prompting configuration or creating a duplicate', () => {
  const h = environment(), original = JSON.stringify([h.db.feePlans, h.db.feeRangePlans]);
  h.c.SchoolErp.show('classFees');
  assert.deepEqual(h.notices(), []);
  assert.match(h.markup(), /Existing class fee from administrator/);
  assert.doesNotMatch(h.markup(), /data-erp="(?:fee|fee-range|fee-import|delete-fee-period|remove-fee|delete-fee307)"/);
  assert.equal(JSON.stringify([h.db.feePlans, h.db.feeRangePlans]), original);
});

test('administrator retains fee configuration in the same screen', () => {
  const h = environment(); h.c.currentUser = h.admin;
  h.c.SchoolErp.show('classFees');
  assert.match(h.markup(), /data-erp="fee"/);
  assert.match(h.markup(), /data-erp="fee-range"/);
  assert.match(h.markup(), /Existing class fee from administrator/);
});

test('revoking finance view prevents center admission despite the accountant role name', () => {
  const h = environment(); h.user.officePermissions = { finance: { view: false, add: true } };
  assert.equal(h.c.SchoolFinanceCenterV54.can(), false);
  assert.equal(h.c.SchoolFinanceCenterV54.show(), false);
  assert.equal(h.markup(), '');
});

test('cashier center contains collection/payment actions, not invoice/purchase creation', () => {
  const h = environment('cashier');
  h.c.SchoolFinanceCenterV54.show();
  assert.match(h.markup(), /data-fc-action="receipt"/);
  assert.match(h.markup(), /data-fc-action="payment"/);
  assert.doesNotMatch(h.markup(), /data-fc-action="(?:student-invoice|purchase-invoice|batch-invoice|cashbox|bank)"/);
  assert.doesNotMatch(h.markup(), /data-fc-tab="(?:suppliers|accounting|settings|review)"/);
});

for (const [role, operation] of [['cashier', 'invoice'], ['cashier', 'purchase'], ['storekeeper', 'purchase']]) test(role + ' default cannot invoke ' + operation + ' directly', () => {
  const { c, db, user } = environment(role), before = JSON.stringify(db);
  assert.throws(() => c.SchoolErpCore[operation](db, user, {}), error => error.code === 'ROLE_DOCUMENT_SCOPE495' || /صلاحية/.test(error.message));
  assert.equal(JSON.stringify(db), before);
});

test('document delegation uses the existing live template route and respects explicit tab denial', () => {
  const h = environment('cashier'), E = h.c.SchoolErpCore;
  h.db.v12.roleTemplates250.push({ id: 'cashier', active: true, permissions: { finance: { view: true, add: true, edit: true } }, routes: { invoices: true }, tabs: {} });
  assert.equal(E.canDocument495(h.db, h.user, 'invoice', 'add'), true);
  h.db.v12.roleTemplates250[0].tabs['invoice-tab:new'] = false;
  assert.equal(E.canDocument495(h.db, h.user, 'invoice', 'add'), false);
  h.db.v12.roleTemplates250[0].routes.invoices = false;
  h.db.v12.roleTemplates250[0].tabs['invoice-tab:new'] = true;
  assert.equal(E.canDocument495(h.db, h.user, 'invoice', 'add'), false);
});

test('role homes only advertise routes currently admitted by the actual office router', () => {
  for (const role of Object.keys(defaults)) {
    const h = environment(role); h.c.SchoolOffice.dashboard();
    const routes = Array.from(h.markup().matchAll(/data-of-route="([^"]+)"/g), match => match[1]);
    assert.ok(routes.length > 0, role);
    for (const route of routes) assert.equal(!!h.c.SchoolOffice.permittedRoute(route), true, role + ':' + route);
    assert.doesNotMatch(h.markup(), /data-of-route="(?:usersV8|rolesPermissionsV1393R|financialInventorySettings)"/);
  }
});

test('legacy template normalization preserves absent documents authority exactly', () => {
  const { c, db, user } = environment('archivist'), P = c.SchoolRolePermissions292Core, A = c.SchoolStudentAttachments292;
  const prior = { students: { view: true, add: true, edit: false, approve: false } };
  const normalized = P.normalizePermissions(Object.keys(c.SchoolErpCore.modules), prior, { legacy: true });
  assert.equal(Object.hasOwn(normalized, 'documents'), false);
  db.v12.roleTemplates250.push({ id: 'archivist', active: true, permissions: normalized, scope: P.legacyScope() });
  for (const action of ['view', 'add', 'edit', 'approve', 'delete']) assert.equal(A.can(db, user, action, { studentId: 'S1' }), P.can(db, user, 'students', action, { record: { studentId: 'S1' } }), action);
  db.v12.roleTemplates250[0].permissions.documents = { view: true, add: false };
  assert.equal(A.can(db, user, 'add', { studentId: 'S1' }), false);
  assert.equal(P.normalizePermissions(Object.keys(c.SchoolErpCore.modules), db.v12.roleTemplates250[0].permissions, { legacy: true }).documents.add, false);
});

test('legacy individual attachment grants keep their earlier authority without granting generic office students rights', () => {
  const { c, db, user } = environment('archivist'), A = c.SchoolStudentAttachments292;
  user.officePermissions = { students: { view: true, add: true } };
  assert.equal(A.can(db, user, 'add', { studentId: 'S1' }), false);
  user.permissionsV1393T = { students: { add: true } };
  assert.equal(A.can(db, user, 'add', { studentId: 'S1' }), true);
  user.officePermissions.documents = { view: true, add: false };
  assert.equal(A.can(db, user, 'add', { studentId: 'S1' }), false);
});

async function saveActualOfficeGrid(h) {
  const { c, db, user, admin, nodes } = h;
  db.staff = [{ id: 'ST-ARCH', name: 'Synthetic archive staff', active: true }];
  user.staffId = 'ST-ARCH'; c.currentUser = admin;
  let commit, controls = '';
  const values = { ofStaff: 'ST-ARCH', ofBranch:user.branchId||'', ofName: user.name, ofUsername: user.username, ofRole: 'archivist', ofFinancialAccount: '' };
  for (const [id, value] of Object.entries(values)) nodes.set(id, { value, dataset: {}, hidden: false, closest: () => ({hidden:false}) });
  nodes.set('ofActive', { checked: true }); nodes.set('ofAccountWrap', { hidden: false });
  const permissions = {};
  Object.defineProperty(permissions, 'innerHTML', { get: () => controls, set: html => { controls = html; } });
  nodes.set('ofPermissions', permissions);
  nodes.set('erpForm', {isConnected:true, querySelectorAll:()=>Array.from(nodes.values()).filter(x=>'value' in x)});
  c.document.querySelectorAll = selector => {
    if (selector === '[data-v30-module]') return Array.from(controls.matchAll(/<input\b[^>]*data-v30-module="([^"]+)"[^>]*data-v30-action="([^"]+)"[^>]*>/g), match => ({ dataset: { v30Module: match[1], v30Action: match[2] }, checked: /\bchecked\b/.test(match[0]) }));
    return [];
  };
  c.SchoolErp.modal = (title, html, save) => { commit = save; };
  c.SchoolErp.save = () => true;
  vm.runInContext(source('roles-finance-v30'), c, { filename: 'roles-finance-v30.js' });
  c.SchoolOffice.account(user.id);
  assert.match(controls, /data-v30-module="documents"/);
  await commit(); h.user=db.users.find(row=>row.id===user.id); c.currentUser=h.user;
  return controls;
}

test('real v30 saved archive grid permits document work and denies student lifecycle writes', async () => {
  const h = environment('archivist'), A = h.c.SchoolStudentAttachments292;
  await saveActualOfficeGrid(h);
  assert.equal(h.user.officePermissions.students.add, false);
  assert.equal(h.user.officePermissions.students.edit, false);
  assert.equal(h.user.officePermissions.students.delete, false);
  assert.equal(h.user.officePermissions.documents.add, true);
  assert.equal(h.user.officePermissions.documents.edit, true);
  const originalStudents = JSON.stringify(h.db.students), originalEnrollments = JSON.stringify(h.db.enrollments);
  const pdf = { name: 'synthetic.pdf', mime: 'application/pdf', data: 'data:application/pdf;base64,' + Buffer.from('%PDF-1.7\nSynthetic495\n%%EOF').toString('base64') };
  const row = A.create(h.db, h.user, { studentId: 'S1', typeId: 'birthCertificate', yearId: 'Y1' }, pdf, '2026-11-05T01:00:00.000Z');
  assert.equal(row.status, 'pending_review');
  assert.equal(A.can(h.db, h.user, 'approve', row), false);
  assert.throws(() => A.review(h.db, h.user, row.id, 'approved', 'Synthetic review', '2026-11-05T01:01:00.000Z'), /صلاحية/);
  assert.throws(() => A.remove(h.db, h.user, row.id, 'Synthetic removal'), /صلاحية/);
  const next = A.replace(h.db, h.user, row.id, { reason: 'Synthetic replacement' }, pdf, '2026-11-05T01:02:00.000Z');
  assert.equal(next.version, 2); assert.equal(row.current, false); assert.equal(next.current, true);
  assert.equal(JSON.stringify(h.db.students), originalStudents);
  assert.equal(JSON.stringify(h.db.enrollments), originalEnrollments);
  for (const action of ['add', 'edit', 'delete']) assert.equal(h.c.SchoolErpCore.can(h.db, h.user, 'students', action), false);
});

test('new archive account from lifecycle editor receives document authority without student editing', () => {
  const h = environment('archivist'), c = h.c;
  const saved = c.SchoolAccountManagement292.save(h.db, h.admin, null, { name: 'New synthetic archive user', username: 'new_archive495', role: 'archivist', active: true, branchId: 'B1', dataScope: 'branch' }).user;
  assert.equal(c.SchoolStudentAttachments292.can(h.db, saved, 'add', { studentId: 'S1', yearId: 'Y1' }), true);
  assert.equal(c.SchoolErpCore.can(h.db, saved, 'students', 'edit'), false);
});

test('documents authority cannot cross branch/year or revive an inactive account', () => {
  const h = environment('archivist'), A = h.c.SchoolStudentAttachments292;
  h.user.officePermissions = { documents: { view: true, add: true, edit: true } };
  h.db.classes.push({ id: 'C2', name: 'Other branch', branchId: 'B2', yearId: 'Y1' });
  h.db.students.push({ id: 'S2', name: 'Other student', classId: 'C2', branchId: 'B2' });
  assert.equal(A.can(h.db, h.user, 'add', { studentId: 'S2', yearId: 'Y1' }), false);
  h.user.roleTemplateScope = { ...h.c.SchoolRolePermissions292Core.legacyScope(), academicYearMode: 'selected', academicYearIds: ['Y1'] };
  assert.equal(A.can(h.db, h.user, 'add', { studentId: 'S1', yearId: 'Y0' }), false);
  assert.equal(A.can(h.db, h.user, 'add', { studentId: 'S1', yearId: 'Y1' }), true);
  for (const patch of [{ active: false }, { disabled: true }, { accountStatus: 'disabled' }, { deletedAt: '2026-11-01' }, { blockedUntil: '2099-01-01' }, { roleTemplateActive: false }]) assert.equal(A.can(h.db, { ...h.user, ...patch }, 'add', { studentId: 'S1', yearId: 'Y1' }), false, JSON.stringify(patch));
  h.user.officePermissions.documents.view = false;
  assert.equal(A.can(h.db, h.user, 'add', { studentId: 'S1', yearId: 'Y1' }), false);
});

test('actual late student route admits archive read while hiding lifecycle and enrollment actions', async () => {
  const h = environment('archivist'); await saveActualOfficeGrid(h);
  h.c.go = () => { throw Error('Late route should handle students'); };
  vm.runInContext(source('student-management292'), h.c, { filename: 'student-management292.js' });
  h.c.go('students');
  assert.equal(h.title(), 'إدارة الطلاب');
  assert.deepEqual(h.notices().filter(message => /صلاحية/.test(message)), []);
  assert.match(h.markup(), /data-sm292="export"/);
  assert.doesNotMatch(h.markup(), /data-sm292="(?:add|archive|statuses)"|data-route="(?:yearRegistration292|promotionV12)"/);
  const S = h.c.SchoolStudentManagement292Core;
  for (const action of ['add', 'edit', 'archive', 'merge', 'guardian', 'status']) assert.equal(S.permission(h.db, h.user, action, h.db.students[0]), false, action);
  h.db.classes.push({ id: 'C2', branchId: 'B2', yearId: 'Y1' });
  h.db.students.push({ id: 'S2', classId: 'C2', branchId: 'B2', name: 'Other branch' });
  assert.equal(S.permission(h.db, h.user, 'view', h.db.students[1]), false);
  h.user.officePermissions.students.view = false;
  assert.equal(S.permission(h.db, h.user, 'view', h.db.students[0]), false);
});

test('actual goRevision and final router reach the late archive registry without replacing the router', async () => {
  const h = environment('archivist'); await saveActualOfficeGrid(h);
  const index = fs.readFileSync(path.join(root, 'Resources/Raw/index.html'), 'utf8');
  const start = index.indexOf('function goRevision(route,arg){'), end = index.indexOf('\nAPI.go=goRevision;', start);
  assert.ok(start >= 0 && end > start, 'Read the actual current inline dispatcher');
  h.c.clearInterval = () => {};
  h.nodes.set('ofClass', { value: '' }); h.nodes.set('ofStudents', { innerHTML: '' });
  vm.runInContext('(function(){const U=()=>window.currentUser,state={};' + index.slice(start, end) + ';window.SchoolV1393Revision={go:goRevision};window.go=goRevision;})()', h.c, { filename: 'index.html:goRevision' });
  vm.runInContext(source('route-final250'), h.c, { filename: 'route-final250.js' });
  h.c.SchoolRouteFinal250.bind();
  vm.runInContext(source('student-management292'), h.c, { filename: 'student-management292.js' });
  assert.equal(h.c.SchoolRouteFinal250.owner(), true, 'Late registration must not replace the protected router');
  h.c.go('students');
  assert.equal(h.title(), 'إدارة الطلاب');
  assert.match(h.markup(), /data-sm292="export"/);
  assert.doesNotMatch(h.markup(), /data-sm292="(?:add|archive|statuses)"/);
  h.user.officePermissions.students.view = false;
  h.c.go('students');
  assert.equal(h.title(), 'غير مصرح', 'Office route admission still runs before delegating');
});

test('actual dispatcher opens the registered inventory center only within effective inventory rights', () => {
  const h = environment('storekeeper'); let opened = 0;
  h.c.SchoolInventoryManagement292 = { render: () => { opened++; return true; } };
  h.c.SchoolErp.show = () => false; // Detect falling through to the legacy screen.
  const index = fs.readFileSync(path.join(root, 'Resources/Raw/index.html'), 'utf8');
  const start = index.indexOf('function goRevision(route,arg){'), end = index.indexOf('\nAPI.go=goRevision;', start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext('(function(){const U=()=>window.currentUser,state={};' + index.slice(start, end) + ';window.go=goRevision;})()', h.c, { filename: 'index.html:goRevision' });
  h.c.go('inventory'); assert.equal(opened, 1, 'Existing home route must reach the registered inventory center');
  h.c.go('booksInventoryHubV16'); assert.equal(opened, 2);
  h.user.officePermissions = { inventory: { view: false }, books: { view: true } };
  h.c.go('inventory'); h.c.go('booksInventoryHubV16'); assert.equal(opened, 2, 'A books grant cannot override inventory view denial');
  delete h.user.officePermissions;
  h.db.v12.roleTemplates250.push({ id: 'storekeeper', active: true, permissions: { inventory: { view: true }, books: { view: true } }, routes: { inventory: true, booksInventoryHubV16: false } });
  h.c.go('inventory'); assert.equal(opened, 3);
  h.c.go('booksInventoryHubV16'); assert.equal(opened, 3, 'Explicit template route denial remains authoritative');
});
