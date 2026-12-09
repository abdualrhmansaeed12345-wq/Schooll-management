'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('../Sync445/year-fixture.cjs');
const inventory = require('../Inventory495/harness.cjs');
const finance = require('../../Resources/Raw/finance-core.js');

test('one supplier payment settles the oldest invoice and partially settles the next', () => {
  const db = fixture(), actor = db.users[0], guard = inventory.fixture();
  const first = db.bookPurchases[0];
  const second = {...structuredClone(first), id: 'P587', number: 'QA587-2', date: '2026-10-02'};
  db.bookPurchases.push(second);
  db.financialAccounts[0].openingBalance = 20000;
  const payload = {id: 'PAY587', number: 'PV587', supplierId: first.supplierId,
    date: '2026-10-25', accountId: 'CASH1', method: 'cash', currency: 'YER', amount: 6500};
  const before = structuredClone(db);
  const result = finance.settleSupplier(db, actor, payload);
  assert.deepEqual(result.vouchers.map(v=>v.amount), [5000,1500]);
  assert.deepEqual(finance.supplierTargets(db,first.supplierId).map(p=>p.remaining), [3500]);
  guard.validate(guard.packet(before,db));
  assert.equal(finance.settleSupplier(db,actor,payload).replayed,true);
  const after = structuredClone(db);
  assert.throws(()=>finance.settleSupplier(db,actor,{...payload,id:'OVER587',amount:3501}));
  assert.deepEqual(db,after);
});
