'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {fixture} = require('../Sync445/year-fixture.cjs');
const finance = require('../../Resources/Raw/finance-core.js');
const portal = require('../../Resources/Raw/portal-core.js');

function report(db, from, to) {
  return portal.studentAccount(db, 'S1', 1, {from, to});
}

test('a later receipt never changes an earlier report, including mirrored legacy payments', () => {
  const db = fixture();
  finance.post(db, db.users[0], {id:'NOV704', number:'NOV704', type:'receipt', invoiceId:'I445',
    studentId:'S1', date:'2026-11-01', method:'cash', accountId:'CASH1', amount:200, currency:'YER'});
  const saved = structuredClone(db);
  const october = report(db, '2026-10-01', '2026-10-31');
  assert.equal(october.paid, 400);
  assert.equal(october.remaining, 600);
  assert.deepEqual(october.invoiceBalances.I445, {total:1000, paid:400, remaining:600});
  assert.deepEqual(october.diagnostics, []);
  const november = report(db, '2026-11-01', '2026-11-01');
  assert.equal(november.paid, 200);
  assert.equal(november.invoiceBalances.I445.paid, 600);
  assert.equal(report(db).invoiceBalances.I445.paid, 600);
  assert.deepEqual(db, saved);
});

test('credit applied and standalone legacy receipts follow their own dates, with a real mismatch still flagged', () => {
  const db = fixture();
  db.v12.studentCreditApplications326 = [
    {id:'CR1', targetInvoiceId:'I445', amount:100, date:'2026-10-31'},
    {id:'CR2', targetInvoiceId:'I445', amount:50, date:'2026-11-01'},
    {id:'CR3', targetInvoiceId:'I445', amount:80, date:'2026-10-01', status:'cancelled'}
  ];
  db.payments.push({id:'OLD704', number:'OLD704', yearId:1, studentId:'S1', invoiceId:'I445',
    createdAt:'2026-11-01T06:00:00Z', amount:30});
  const invoice = db.invoices.find(x=>x.id==='I445');
  invoice.paid = 580;
  const october = report(db, '', '2026-10-31');
  assert.equal(october.invoiceBalances.I445.paid, 500);
  assert.deepEqual(october.diagnostics, []);
  assert.equal(report(db, '', '2026-11-01').invoiceBalances.I445.paid, 580);
  invoice.paid = 700;
  assert.equal(report(db, '', '2026-10-31').diagnostics.length, 1);
});
