'use strict';
// Data-only fixture builder. It never imports application code or opens a real store.
const fs = require('node:fs');
const path = require('node:path');

function fixture495(root, role) {
  const db = JSON.parse(fs.readFileSync(path.join(root, 'Tests/SyncAudit463/inventory-fixtures463.json'), 'utf8')).policy_create.before;
  Object.assign(db.settings, { schoolCode: 'SCH-UI495-SYNTHETIC', schoolName: 'مدرسة اختبار الواجهات', schoolType: 'private', baseCurrency: 'YER', academicYearId: 'Y1', syncEnabled: false });
  for (const key of ['syncApiUrl', 'syncUrl', 'syncEndpoint', 'syncV6', 'officePending']) delete db.settings[key];
  db.v12.tenant = { schoolId: 'SCH-UI495-SYNTHETIC' };
  db.v12.roleTemplates250 = [];
  db.v12.branches250 = [{ id: 'BR1', name: 'الفرع التجريبي الأول', active: true }, { id: 'BR2', name: 'الفرع التجريبي الثاني', active: true }];
  db.v12.notifications = []; db.v12.operationLedger = [];
  db.years[0].name = '2026 / 2027';
  db.classes.forEach((c, i) => Object.assign(c, { branchId: 'BR1', name: 'الصف التجريبي ' + (i + 1) }));
  db.students.forEach((s, i) => Object.assign(s, { name: 'طالب الواجهة ' + (i + 1), fullName: 'طالب الواجهة ' + (i + 1), studentNo: 'UI495-' + (i + 1), branchId: 'BR1', gender: 'ذكر' }));
  db.enrollments.forEach(e => e.branchId = 'BR1');
  db.schoolBooks.forEach((b, i) => Object.assign(b, { name: 'كتاب تجريبي ' + (i + 1), salePrice: 400, lastPurchasePrice: 250 }));
  db.schoolWarehouses.forEach(w => Object.assign(w, { name: 'المخزن التجريبي', branchId: 'BR1' }));
  db.suppliers = [{ id: 'SUP-ADMIN495', name: 'مورد معتمد أنشأته الإدارة', active: true, branchId: 'BR1', phone: '000000000' }];
  db.feePlans = [{ id: 'FEE-ADMIN495', name: 'رسوم المدرسة المعتمدة', classId: 'C1', yearId: 'Y1', branchId: 'BR1', schoolType: 'private', term: 'الفصل الأول', amount: 120000, active: true }];
  db.feeRangePlans = [];
  db.financialAccounts = [{ id: 'CASH-495', name: 'الصندوق المسند', type: 'cash', currency: 'YER', active: true, branchId: 'BR1', openingBalance: 1000000 }, { id: 'CASH-OTHER495', name: 'صندوق غير مسند', type: 'cash', currency: 'YER', active: true, branchId: 'BR2' }];
  const names = { accountant: 'المحاسب التجريبي', cashier: 'أمين الصندوق التجريبي', archivist: 'مسؤول الأرشيف التجريبي', storekeeper: 'أمين المخزن التجريبي', controller: 'رئيس الكنترول التجريبي' };
  const admin = { id: 'ADM', name: 'مدير الاختبار', username: 'fixture_owner495', role: 'admin', isFullAdmin: true, active: true };
  db.users = [admin, ...Object.entries(names).map(([key, name]) => ({ id: 'ROLE495-' + key, username: 'fixture_' + key, name, role: key, active: true, branchId: 'BR1', dataScope: 'branch', financialAccountId: 'CASH-495', allowedFinancialAccountIds: ['CASH-495'] }))];
  const archive = db.users.find(u => u.role === 'archivist');
  // Same explicit module map produced by the actual v30/new-account regression.
  // Existing legacy archivists without this map are deliberately not auto-granted.
  archive.officePermissions = { students: { view: true, add: false, edit: false, delete: false, print: true, export: true }, documents: { view: true, add: true, edit: true, print: true, export: true, approve: false, reject: false, delete: false, configure: false } };
  db.users.find(u => u.role === 'controller').v12Permissions = { reports: { view: true, print: true, export: true }, students: { view: true }, grades: { view: true } };
  db.staff = Object.entries(names).map(([key, name]) => ({ id: 'STAFF495-' + key, name, role: key, active: true, branchId: 'BR1' }));
  db.users.filter(u => u.role !== 'admin').forEach(u => u.staffId = 'STAFF495-' + u.role);
  db.invoices.forEach((x, i) => Object.assign(x, { number: 'INV-UI495-' + (i + 1), classId: 'C1', financialYearId: 'FY1', branchId: 'BR1', total: 800, paid: 800, currency: 'YER', date: '2026-11-05' }));
  db.financialVouchers = [];
  db.studentAttachments292 = [{ id: 'ATT-UI495', studentId: 'S1', classId: 'C1', yearId: 'Y1', branchId: 'BR1', typeId: 'birthCertificate', typeLabel: 'شهادة الميلاد', originalName: 'synthetic495.pdf', fileName: 'synthetic495.pdf', mime: 'application/pdf', data: 'data:application/pdf;base64,JVBERi0xLjcKJUVPRg==', size: 13, version: 1, current: true, status: 'pending_review', uploadedBy: archive.id, uploadedByName: archive.name, uploadedAt: '2026-11-05T02:00:00.000Z', active: true }];
  return { db, actorId: (role === 'admin' ? admin : db.users.find(u => u.role === role)).id };
}

function reportFixture495(root, count = 1200) {
  const fixture = fixture495(root, 'controller'), db = fixture.db;
  db.classes = []; db.students = []; db.enrollments = []; db.invoices = [];
  for (let i = 0; i < 12; i++) db.classes.push({ id: 'RC' + i, name: 'فصل التقرير ' + i, yearId: 'Y1', branchId: i < 6 ? 'BR1' : 'BR2', gradeOrder: i + 1, active: true });
  for (let i = 0; i < count; i++) {
    const classId = 'RC' + (i % 12), branchId = i % 12 < 6 ? 'BR1' : 'BR2';
    db.students.push({ id: 'RS' + i, name: 'طالب تقرير ' + i, studentNo: 'RN' + i, classId, branchId, active: true });
    db.enrollments.push({ id: 'RE' + i, studentId: 'RS' + i, classId, branchId, yearId: 'Y1', active: true });
  }
  db.studentAttachments292 = [];
  return fixture;
}

module.exports = { fixture495, reportFixture495 };
