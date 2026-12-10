'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { fixture, F } = require('../ProfileEdits512/fixture.cjs');
const C = require('../../Resources/Raw/student-management292-core.js');
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2p0AAAAASUVORK5CYII=';
const photoAliases = ['photo', 'photoData', 'photoUrl', 'image', 'avatar'];
test('remove legacy portrait aliases together, then verify the real sync patch', () => {
 const data = fixture(), student = data.students[0];
 for (const k of photoAliases) student[k] = png;
 student.documents = [{ id: 'OLD-DOCUMENT-522', name: 'Previously issued proof' }];
 const before = structuredClone(data), actor = data.users[0];
 C.updateStudent(data, actor, student.id, { photo: '' });
 assert.equal(C.studentPhoto(student), '');
 assert(photoAliases.every(k => student[k] === ''));
 assert.deepEqual(student.documents, before.students[0].documents);
 const audit = data.v12.operationLedger.at(-1);
 assert.match(audit.reason, /إزالة/);
 assert.doesNotMatch(JSON.stringify(audit), /base64/);
 assert.doesNotThrow(() => F.nativeRules().validate(before, data));
});
test('an invalid portrait leaves the prior photo and state untouched', () => {
 const data = fixture(), student = data.students[0];
 student.photo = png;
 const before = structuredClone(data);
 assert.throws(() => C.updateStudent(data, data.users[0], student.id, { photo: 'data:image/jpeg;base64,YWJjZA==' }), /توقيع/);
 assert.deepEqual(data, before);
});
test('a permitted edit writes the new portrait only to the selected student and not to the audit body', () => {
 const data = fixture(), student = data.students[0], other = { ...student, id: 'STUDENT-522-SAME-NAME', code: 'PHOTO-QA-522' };
 data.students.push(other);
 const before = structuredClone(data);
 C.updateStudent(data, data.users[0], student.id, { photo: png });
 assert.equal(C.studentPhoto(student), png);
 assert.deepEqual(other, before.students.at(-1));
 assert.doesNotMatch(JSON.stringify(data.v12.operationLedger.at(-1)), /base64/);
});
