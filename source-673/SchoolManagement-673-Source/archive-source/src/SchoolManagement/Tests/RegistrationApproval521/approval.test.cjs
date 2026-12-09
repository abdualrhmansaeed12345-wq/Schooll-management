'use strict';
const assert = require('node:assert/strict'), test = require('node:test');
const { fixture } = require('./case.cjs');

test('electronic approval with bus fees saves one auditable transport subscription, enrollment, invoice and receipt', async () => {
 const { h, requestId, assignment, operations } = fixture();
 await h.approve();
 const db = h.database;
 const request = db.v12.registrationRequests.find(row => row.id === requestId);
 assert.equal(request.status, 'approved');
 assert.equal(db.enrollments.filter(row => row.sourceRequestId === requestId).length, 1);
 const invoices = db.invoices.filter(row => row.registrationRequestId === requestId);
 assert.equal(invoices.length, 1);
 assert.equal(invoices[0].items.find(row => row.isTransport).routeId, assignment.routeId);
 assert.equal(invoices[0].paid, 500);
 assert.equal(db.financialVouchers.filter(row => row.invoiceId === request.invoiceId).length, 1);
 assert.equal(db.transportAssignments.length, 1);
 const row = db.transportAssignments[0];
 assert.equal(row.id, 'TRN-REG-' + requestId);
 assert.equal(row.studentId, assignment.studentId);
 assert.equal(row.invoiceId, request.invoiceId);
 const audit = db.v12.operationLedger.filter(a => a.action === 'invoice_subscription');
 assert.equal(audit.length, 1);
 assert.equal(audit[0].recordId, row.id);
 assert.equal(audit[0].userId, h.w.currentUser.id);
 const original = operations();
 assert.ok(original.length);
 await assert.rejects(h.approve(), /حُسم بالفعل/);
 assert.deepEqual(operations(), original);
});

test('existing numeric transport subscription keeps its ID and prior paid value', async () => {
 const { h, assignment } = fixture({ subscriptions: ({ assignment }) => [{ ...assignment, id: 1099511627901, paid: 45 }] });
 await h.approve();
 assert.equal(h.database.transportAssignments.length, 1);
 const row = h.database.transportAssignments[0];
 assert.equal(row.id, 1099511627901);
 assert.equal(row.paid, 45);
 assert.equal(row.routeId, assignment.routeId);
});

test('archived transport ID remains untouched and does not block approval', async () => {
 const { h, requestId } = fixture({ subscriptions: ({ request, assignment }) => [
  { ...assignment, id: 'TRN-REG-' + request.id, active: false, status: 'inactive' }
 ] });
 const archived = h.database.transportAssignments[0];
 await h.approve();
 assert.equal(h.database.transportAssignments[0], archived);
 assert.equal(archived.active, false);
 assert.equal(h.database.transportAssignments[1].id, 'TRN-REG-' + requestId + '-2');
});

test('local write failure rolls back the approval and the transport subscription', async () => {
 const { h } = fixture({ save: () => false });
 const original = JSON.stringify(h.database);
 await assert.rejects(h.approve());
 assert.equal(JSON.stringify(h.database), original);
 assert.equal(h.notices.length, 0);
});

test('full route leaves the request and finance pending with no new work in the queue', async () => {
 const { h } = fixture({
  amendFees: (_request, d) => { d.routes[0].capacity = 1; },
  subscriptions: ({ assignment }) => [{ ...assignment, id: 6733, studentId: 'S2' }]
 });
 const original = JSON.stringify(h.database);
 await assert.rejects(h.approve(), /مكتمل السعة/);
 assert.equal(JSON.stringify(h.database), original);
 assert.equal(h.notices.length, 0);
});
