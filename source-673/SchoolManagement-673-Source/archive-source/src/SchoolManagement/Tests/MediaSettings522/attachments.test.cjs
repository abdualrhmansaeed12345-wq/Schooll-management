'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const F = require('../SyncMedia454/attachments454-fixtures.cjs');
const { check } = require('../../Resources/Raw/local-business-rules512.js');

function seed() {
 const before = F.fixture();
 before.students[0].documents = [{ ...F.file, id: 'legacy-522', createdAt: F.time, verified: true }];
 const after = F.clone(before);
 assert.equal(F.A.migrate(after, F.user, F.time, 'S1'), 1);
 return { before, after };
}
function checkBoth(before, after) {
 const input = F.accept(before, after);
 assert.equal(check({ ...input, compactValidation350: true }).ok, true);
 return input;
}
test('explicit legacy import passes shared preflight and retains the exact old file and student', () => {
 const { before, after } = seed();
 checkBoth(before, after);
 const record = after.studentAttachments292[0];
 assert.equal(record.legacySourceKey, 'student:S1:legacy-522');
 assert.equal(record.data, F.file.data);
 assert.equal(record.status, 'approved');
 assert.deepEqual(after.students, before.students);
 assert.equal(F.A.migrate(after, F.user, F.time, 'S1'), 0);
});
test('altered content or a false length cannot claim a legacy source', () => {
 const { before, after } = seed();
 const a = after.v12.operationLedger[0];
 const original = F.clone(after);
 after.studentAttachments292[0].data = 'data:application/pdf;base64,' + Buffer.from('%PDF-other').toString('base64');
 F.reject(before, after, /مصدر/);
 original.studentAttachments292[0].size += 1;
 original.v12.operationLedger[0].after.size = original.studentAttachments292[0].size;
 F.reject(before, original, /مصدر/);
 assert.equal(a.recordId, original.studentAttachments292[0].id);
});
test('changed source makes a second version without editing the retained contents', () => {
 const state = seed().after, before = F.clone(state);
 before.students[0].documents[0].data = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.7 newer copy').toString('base64');
 before.students[0].documents[0].createdAt = F.later;
 const after = F.clone(before);
 assert.equal(F.A.migrate(after, F.user, F.later, 'S1'), 1);
 checkBoth(before, after);
 assert.equal(after.studentAttachments292[0].data, state.studentAttachments292[0].data);
 assert.equal(after.studentAttachments292[0].current, false);
 assert.equal(after.studentAttachments292[1].version, 2);
 assert.equal(after.studentAttachments292[1].replacesId, state.studentAttachments292[0].id);
});
test('audited deletion hides the file and import will not revive a deleted source', () => {
 const before = seed().after, after = F.clone(before), managed = after.studentAttachments292[0];
 F.A.remove(after, F.user, managed.id, 'سبب اختبار حذف مستند قديم', F.later);
 checkBoth(before, after);
 after.students[0].documents[0].data = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.7 changed source').toString('base64');
 assert.equal(F.A.migrate(after, F.user, F.later, 'S1'), 0);
 assert.equal(F.A.visible(after, F.user, 'S1', { includeHistory: true }).length, 0);
 assert.equal(after.studentAttachments292[0].data, F.file.data);
});
test('migration cannot escape the year or the existing document permissions', () => {
 const { before, after } = seed();
 before.settings.closedYearIds.push('Y454');
 F.reject(before, after, /مقفلة/);
 before.settings.closedYearIds = [];
 F.setPermission(before, 'edit', false);
 F.reject(before, after, /صلاحية/);
});
