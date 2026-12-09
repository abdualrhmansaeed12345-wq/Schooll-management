'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { harness, copy } = require('../RegistrationSync510/ui-fixture.cjs');
const { check } = require('../../Resources/Raw/local-business-rules512.js');

function fixture({ amendFees, subscriptions = () => [], save = () => true } = {}) {
 let before;
 const h = harness({ save(label, w) {
  const changes = h.D.diff(before, w.db);
  check({
   before, after: h.D.apply(before, changes), changes,
   actor: w.currentUser, compactValidation350: true,
   operationId: 'SYNTHETIC-REGISTRATION-521'
  });
  return save(label, w);
 } });
 const raw = path.resolve(__dirname, '../../Resources/Raw');
 for (const script of ['record-ids302', 'transport-management292-core']) {
  vm.runInContext(fs.readFileSync(path.join(raw, script + '.js'), 'utf8'), h.w, { filename: script + '.js' });
 }
 const d = h.database, request = d.v12.registrationRequests.find(row => row.status === 'pending');
 const bus = { id: 'BUS521', name: 'Synthetic bus 521', plate: 'TEST521', capacity: 20, active: true };
 const route = { id: 'ROUTE521', code: 'ROUTE521', name: 'Synthetic route 521', busId: bus.id, capacity: 20, fee: 500, active: true, yearId: request.yearId };
 d.buses = [bus];
 d.routes = [route];
 request.fees.push({ name: 'رسوم النقل', amount: 500, busId: bus.id, routeId: route.id });
 request.total += 500;
 amendFees?.(request, d);
 const assignment = { studentId: request.studentId, yearId: request.yearId, busId: bus.id, routeId: route.id, fee: 500, active: true, status: 'active' };
 d.transportAssignments = subscriptions({ request, assignment });
 h.w.SchoolTransportManagement292Core.init(d);
 before = h.D.uploadSnapshot346(d);
 h.setKnown({ database: before, revision: 0 });
 const operations = () => copy(d._localSyncAck317.operations.map(op => h.A.wireOperation(op)));
 return { h, before, requestId: request.id, assignment, operations };
}
module.exports = { fixture };
