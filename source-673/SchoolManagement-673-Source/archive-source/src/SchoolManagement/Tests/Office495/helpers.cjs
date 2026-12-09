'use strict';
// Synthetic, in-process rule/client fixtures only. This module has no process,
// network, database, native-host or operating-system automation capabilities.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = process.env.SCHOOL_OFFICE495_SOURCE_ROOT || path.resolve(__dirname, '../..');
const clone = value => JSON.parse(JSON.stringify(value));

function environment(options = {}) {
  const events = new Map(), intervals = [];
  const document = {
    hidden: false, getElementById: () => null,
    addEventListener(name, fn) { events.set('document:' + name, fn); },
    dispatchEvent(event) { events.get('document:' + event.type)?.(event); }
  };
  const context = vm.createContext({
    console, structuredClone: clone, queueMicrotask() {}, navigator: { onLine: true },
    atob: value => Buffer.from(String(value), 'base64').toString('binary'),
    crypto: options.crypto || { getRandomValues(value) { return value.fill(495); } },
    TextEncoder, TextDecoder,
    setTimeout: () => 1, clearTimeout() {}, setInterval(fn) { intervals.push(fn); return intervals.length; },
    CustomEvent: class { constructor(type, options = {}) { this.type = type; this.detail = options.detail; } },
    localStorage: { getItem() { return 'INSTALL-OFFICE495'; }, setItem() {} }
  });
  context.window = context;
  context.addEventListener = (name, fn) => events.set('window:' + name, fn);
  context.dispatchEvent = event => events.get('window:' + event.type)?.(event);
  if (options.Date) context.Date = options.Date;
  const native = fs.readFileSync(path.join(root, 'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'), 'utf8');
  const list = native.slice(native.indexOf('private readonly Prepared'), native.indexOf('}.Select(name'));
  for (const [, name] of list.matchAll(/"([a-zA-Z0-9_-]+)"/g)) {
    const server = path.join(root, 'ServerV2/SchoolManagement.SyncApi/BusinessRules', name + '.js');
    const file = fs.existsSync(server) ? server : path.join(root, 'Resources/Raw', name + '.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  if (options.client) {
    const workspaceCore = path.join(root, 'Resources/Raw/workspace-core.js');
    vm.runInContext(fs.readFileSync(workspaceCore, 'utf8'), context, { filename: workspaceCore });
    context.document = document;
    context.db = options.database;
    context.currentUser = options.user || options.database.users[0];
    context.__workspaceEpoch = 'SYNTHETIC-OFFICE495';
    context.__v113SessionPassword = 'Synthetic-password-only';
    context.SchoolServer = { native: false, config: value => value, request: options.request || (async () => { throw Error('No synthetic response configured'); }) };
    context.v1392SyncRequest = context.SchoolServer.request;
    context.SchoolOfflineData = { installationId: () => 'INSTALL-OFFICE495', committed: async () => true };
    context.saveDb = () => true;
    context.SchoolConnectionCore = { endpoint: value => value };
    const file = path.join(root, 'Resources/Raw/office-sync.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  return { context, events, intervals };
}

function fixture(role = 'controller') {
  const user = { id: 'OFFICER495', username: 'synthetic-office', name: 'Synthetic office', role, active: true, branchId: 'B1' };
  const database = {
    settings: { schoolCode: 'SCH-OFFICE495', syncUrl: 'https://school495.fixture.invalid/api/sync', syncApiUrl: 'https://school495.fixture.invalid/api/sync', academicYearId: 'Y1', financialYearId: 'FY1', schoolType: 'private', educationType: 'general', baseCurrency: 'YER', officeScoped: true, workspaceOfficialAuthenticated: true },
    users: [user], years: [{ id: 'Y1', name: 'Current', active: true }, { id: 'Y2', name: 'Other year', active: true }],
    financialYears: [{ id: 'FY1', start: '2026-01-01', end: '2026-12-31', active: true }],
    classes: [{ id: 'C1', name: 'Visible class', gradeOrder: 4, branchId: 'B1', yearId: 'Y1' }, { id: 'C2', name: 'Other branch', gradeOrder: 5, branchId: 'B2', yearId: 'Y1' }, { id: 'C3', name: 'Other year', branchId: 'B1', yearId: 'Y2' }],
    students: [{ id: 'S1', name: 'Visible pupil', classId: 'C1', branchId: 'B1', yearId: 'Y1', active: true, phone: 'SYNTHETIC-PRIVATE' }, { id: 'S2', name: 'Other pupil', classId: 'C2', branchId: 'B2', yearId: 'Y1', active: true }],
    enrollments: [{ id: 'E1', studentId: 'S1', classId: 'C1', branchId: 'B1', yearId: 'Y1', active: true }],
    subjects: [{ id: 'SUB1', name: 'Math', active: true }], staff: [], staffYears: [],
    branches: [{ id: 'B1', name: 'Visible' }, { id: 'B2', name: 'Other' }],
    suppliers: [{ id: 'SUP1', name: 'Visible supplier', branchId: 'B1', active: true }, { id: 'SUP2', name: 'Other supplier', branchId: 'B2', active: true }],
    feePlans: [{ id: 'FEE1', classId: 'C1', branchId: 'B1', yearId: 'Y1', schoolType: 'private', tuition: 100, active: true }], feeRangePlans: [],
    grades: [], monthlyAssessments: [], studentAttachments292: [],
    v12: { scopedBootstrap: true, tenant: { schoolId: 'SCH-OFFICE495', registered: true, revision: 5 }, roleTemplates250: [], operationLedger: [], gradeSubmissions: [], journalEntries: [], journalLines: [] }
  };
  return { database, user, actor: clone(user) };
}

function gradePublication(c) {
  const { database: before, user: actor } = fixture('controller');
  before.users.push({ id: 'STUDENT495', username: 'student', role: 'student', studentId: 'S1', active: true, v12Permissions: { grades: { view: true }, notifications: { view: true } } });
  Object.assign(before.years[0], { term1Start: '2026-09-01', term1End: '2026-12-31' });
  const identity = { yearId: 'Y1', classId: 'C1', subjectId: 'SUB1', studentId: 'S1', term: 'الفصل الأول', month: '2026-11', mode: 'monthly' };
  before.monthlyAssessments = [{ ...identity, id: 'MARK495', homework: 8, monitoring: 4, attendanceScore: 4, monthlyTest: 8, workflowVersion326: 1 }];
  before.v12.gradeSubmissions = [{ ...identity, id: 'CYCLE495', by: 'TEACHER495', status: 'submitted', locked: true, published: false, workflowVersion326: 1, workflowRevision326: 1, submittedAt: '2026-11-05T08:00:00.000Z', updatedAt: '2026-11-05T08:00:00.000Z' }];
  const after = clone(before), row = after.v12.gradeSubmissions[0];
  for (const [i, action] of ['start_review', 'approve', 'publish'].entries())
    c.SchoolGradeWorkflowCore.transition(after, row, actor, action, '', { at: '2026-11-05T08:0' + (i + 1) + ':00.000Z' });
  const officeChanges = [{ table: 'v12.gradeSubmissions', id: row.id, before: clone(before.v12.gradeSubmissions[0]), after: clone(row) }, ...after.v12.operationLedger.map(audit => ({ table: 'v12.operationLedger', id: audit.id, before: null, after: clone(audit) }))];
  return { before, after, actor, officeChanges };
}


const transportCases495 = [
  { name: 'global admin', user: { role: 'admin' }, administrative: true, office: false },
  { name: 'global manager', user: { role: 'manager' }, administrative: true, office: false },
  { name: 'controller', user: { role: 'controller', branchId: 'B1' }, administrative: false, office: true },
  { name: 'vice principal', user: { role: 'viceprincipal', branchId: 'B1' }, administrative: false, office: true },
  { name: 'deputy is not administrator', user: { role: 'deputyprincipal' }, administrative: false, office: false },
  { name: 'live scoped branch manager', user: { role: 'manager', branchId: 'B1' }, template: true, administrative: false, office: true },
  { name: 'unassigned branch manager is not full admin', user: { role: 'manager', branchId: 'B1' }, administrative: false, office: false },
  { name: 'branch admin is not full admin', user: { role: 'admin', branchId: 'B1' }, administrative: false, office: false },
  { name: 'admin username only bypasses branch before role check', user: { role: 'controller', username: 'admin', branchId: 'B1' }, administrative: false, office: true },
  { name: 'branch manager admin username matches server exception', user: { role: 'manager', username: 'admin', branchId: 'B1' }, administrative: true, office: false },
  { name: 'explicit full administrator', user: { role: 'controller', branchId: 'B1', isFullAdmin: true }, administrative: true, office: false },
  { name: 'normalized Arabic manager', user: { role: 'مدير المدرسة' }, administrative: true, office: false }
];

module.exports = { root, clone, environment, fixture, gradePublication, transportCases495 };
