'use strict';
// Pure synthetic fixture generator. No service/process/network capability.
const fs = require('node:fs'), path = require('node:path');
const { clone, environment, fixture, gradePublication, transportCases495 } = require('./helpers.cjs');
const { context: c } = environment();
const source = fixture('controller');
source.user.officePermissions = { documents: { view: true, add: true, edit: true }, students: { view: true, edit: true } };
source.actor = clone(source.user);
source.database.studentAttachments292 = [{ id: 'ATT495', studentId: 'S1', classId: 'C1', branchId: 'B1', yearId: 'Y1', name: 'Authorized body', data: 'data:application/pdf;base64,JVBERi0xLjc=', active: true }];
const grade = gradePublication(c);
const publication = { before: clone(grade.before), after: null, actor: clone(grade.actor), officeChanges: [] };
publication.before.users = [clone(grade.actor)];
publication.before.students = []; publication.before.enrollments = []; publication.before.monthlyAssessments = []; publication.before.v12.gradeSubmissions = []; publication.before.v12.operationLedger = [];
for (let i = 0; i < 80; i++) {
  const id = 'S495-' + i;
  publication.before.students.push({ ...clone(grade.before.students[0]), id });
  publication.before.enrollments.push({ ...clone(grade.before.enrollments[0]), id: 'E495-' + i, studentId: id });
  publication.before.monthlyAssessments.push({ ...clone(grade.before.monthlyAssessments[0]), id: 'MARK495-' + i, studentId: id });
  const row = { ...clone(grade.before.v12.gradeSubmissions[0]), id: 'CYCLE495-' + i, studentId: id };
  publication.before.v12.gradeSubmissions.push(row);
  c.SchoolGradeWorkflowCore.transition(publication.before, row, publication.actor, 'start_review', '', { at: '2026-11-05T08:01:00.000Z' });
  c.SchoolGradeWorkflowCore.transition(publication.before, row, publication.actor, 'approve', '', { at: '2026-11-05T08:02:00.000Z' });
}
publication.after = clone(publication.before);
const oldIds = new Set(publication.before.v12.operationLedger.map(row => row.id));
for (const [i, row] of publication.after.v12.gradeSubmissions.entries()) {
  c.SchoolGradeWorkflowCore.transition(publication.after, row, publication.actor, 'publish', '', { at: '2026-11-05T08:03:00.000Z' });
  publication.officeChanges.push({ table: 'v12.gradeSubmissions', id: row.id, before: clone(publication.before.v12.gradeSubmissions[i]), after: clone(row) });
}
for (const row of publication.after.v12.operationLedger) if (!oldIds.has(row.id)) publication.officeChanges.push({ table: 'v12.operationLedger', id: row.id, before: null, after: clone(row) });
const result = { syntheticOnly: true, productionTouched: false, projection: { database: source.database, actor: source.actor }, grade, publication, transport: transportCases495 };
const target = path.join(__dirname, 'fixtures495.json');
fs.writeFileSync(target, JSON.stringify(result) + '\n');
process.stdout.write(JSON.stringify({ file: path.basename(target), bytes: fs.statSync(target).size, publicationCycles: 80, syntheticOnly: true }) + '\n');
