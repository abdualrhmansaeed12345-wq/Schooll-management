'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const requireCore = name => require(path.join(__dirname, '../../Resources/Raw', name + '.js'));
const Portal = requireCore('portal-core');
const Branch = requireCore('branches250-core');
const Students = requireCore('student-management292-core');
const Inventory = requireCore('inventory-management292-core');
const Transport = requireCore('transport-management292-core');
const Accounts = requireCore('accounting-v56-core');
const Uniform = requireCore('school-uniform555-core');
const Erp = requireCore('erp-core');
const Finance = requireCore('finance-core');
const Funds = requireCore('financial-management292-core');
const Ledger = requireCore('ledger250-core');
const Year = requireCore('year-closing292-core');
const Academic = requireCore('academic-core');
const {forms} = require('./operations.cjs');

// All mutations belong to this process. The delivered backup and reopened JSON are read-only.
const [startupFile, resultFile] = process.argv.slice(2);
const db = JSON.parse(fs.readFileSync(startupFile, 'utf8'));
const owner = db.users.find(u => u.username === 'schooladmin');
// Opening the workspace can normalize the school manager's role to its Arabic name.
// Select the second staff-linked approver by the rights used by the actual workflow.
const manager = db.users.find(u => u.staffId && String(u.id) !== String(owner.id) &&
    Inventory.admin(u) && Inventory.permission(db, u, 'approve') && Inventory.permission(db, u, 'add'));
assert(manager, 'The restored school needs a distinct authorized staff approver');
const year = db.years.find(y => String(y.id) === String(db.settings.academicYearId));
const checks = [];
function check(name, run) {
    try {
        checks.push({name, passed: true, actual: run()});
    } catch (error) {
        checks.push({name, passed: false, error: String(error.message).slice(0, 300)});
    }
}
function sameMembers(actual, expected) {
    assert.deepEqual(actual.map(String).sort(), expected.map(String).sort());
}
check('Each family sees its own permanent student files', () => {
    const parents = db.users.filter(u => u.role === 'parent');
    const linked = new Map();
    function register(guardian, student) {
        if (!guardian) return;
        if (!linked.has(String(guardian))) linked.set(String(guardian), new Set());
        linked.get(String(guardian)).add(String(student));
    }
    db.students.forEach(s => register(s.guardianId, s.id));
    for (const table of ['guardianLinks', 'studentGuardians292']) {
        for (const row of db[table] || []) {
            if (row.active !== false && !row.deletedAt) register(row.guardianId, row.studentId);
        }
    }
    for (const person of parents) {
        const expected = Array.from(linked.get(String(person.guardianId)) || []);
        assert(expected.length);
        sameMembers(Portal.students(db, person).map(s => s.id), expected);
    }
    return {families: parents.length};
});
check('Student portal accounts can open only their own record', () => {
    const students = db.users.filter(u => u.role === 'student');
    for (const person of students) sameMembers(Portal.students(db, person).map(s => s.id), [person.studentId]);
    return {accounts: students.length};
});
check('Branch managers see only students of their own branch', () => {
    const managers = db.users.filter(u => u.role === 'branchManager');
    const branches = new Set();
    const results = managers.map(person => {
        const branch = Branch.scope(db, person);
        assert(branch);
        branches.add(branch);
        let own = 0, excluded = 0;
        for (const s of db.students) {
            const expected = String(Branch.studentBranch(db, s)) === String(branch);
            assert.equal(Branch.visibleStudent(db, person, s), expected);
            if (expected) own++; else excluded++;
        }
        assert(own > 0 && excluded > 0);
        return {own, excluded};
    });
    assert.equal(branches.size, 2);
    return results;
});
check('Permanent student with academic and financial history cannot be hard deleted', () => {
    const enrolled = db.enrollments[0].studentId;
    const person = db.students.find(s => String(s.id) === String(enrolled));
    assert(person);
    assert.throws(() => Students.assertNoHardDelete(person, null), /الحذف الفعلي/);
    return {preserved: true};
});
check('Depreciation of three school assets across the six academic years', () => {
    let valuations = 0;
    for (const asset of db.schoolAssets) {
        let previous = asset.cost;
        for (const closed of db.years.filter(y => String(y.id) !== String(year.id))) {
            const value = Accounts.assetBookValue(asset, closed.end);
            assert(value.bookValue <= previous && value.bookValue >= value.salvage);
            assert.equal(value.cost, value.bookValue + value.depreciation);
            previous = value.bookValue;
            valuations++;
        }
    }
    assert.equal(valuations, 18);
    return {valuations};
});
check('Book transfer, separation of duties, verified quantities and duplicate receipt refusal', () => {
    const {form, fields} = forms(db);
    const from = db.schoolWarehouses[0].id;
    Object.assign(fields, {erpName:'مخزن التحقق بعد الاستعادة', erpLocation:'فرع التدريب'});
    form.storeForm();
    const to = db.schoolWarehouses.at(-1).id;
    assert.notEqual(to, from);
    const item = db.schoolBooks.find(book => Inventory.available(db, 'book', book.id, from) >= 3);
    assert(item);
    const base = {itemType:'book', itemId:item.id, fromId:from, toId:to, quantity:3, yearId:year.id};
    const stock = id => Inventory.balance(db, 'book', item.id, id);
    const before = [stock(from), stock(to)];
    const length = db.stockTransfers.length;
    assert.throws(() => Inventory.requestTransfer(db, owner, {...base, yearId:db.years[0].id}), /مقفلة/);
    assert.equal(db.stockTransfers.length, length);
    const transfer = Inventory.requestTransfer(db, owner, base);
    assert.throws(() => Inventory.approveTransfer(db, owner, transfer.id, true), /لا يمكن/);
    assert.equal(transfer.status, 'requested');
    Inventory.approveTransfer(db, manager, transfer.id, true);
    Inventory.sendTransfer(db, owner, transfer.id);
    assert.equal(transfer.status, 'in_transit');
    Inventory.receiveTransfer(db, manager, transfer.id);
    assert.equal(transfer.status, 'received');
    assert.deepEqual([stock(from),stock(to)], [before[0]-3, before[1]+3]);
    assert.throws(() => Inventory.receiveTransfer(db, manager, transfer.id), /بالطريق/);
    const count = Inventory.startCount(db, owner, {warehouseId:to, yearId:year.id, items:[{itemType:'book',itemId:item.id}]});
    assert.equal(Inventory.warehouseLocked(db, to), true);
    Inventory.recordCount(db, owner, count.id, [{itemType:'book',itemId:item.id,countedQuantity:2,note:'نقص نسخة تجريبية واحدة'}]);
    assert.throws(() => Inventory.approveCount(db, owner, count.id), /الفصل/);
    Inventory.approveCount(db, manager, count.id);
    assert.equal(count.status, 'approved');
    assert.equal(Inventory.warehouseLocked(db, to), false);
    assert.equal(stock(to), 2);
    return {transferred: 3, counted: 2, approvedAdjustment: -1};
});
check('Ready-made school uniforms received against an approved supplier order', () => {
    const warehouse = db.schoolWarehouses[0].id;
    const ready = Inventory.itemSave(db,owner,{name:'سترة شراء جاهز للاختبار',sku:'QA-READY-JACKET',type:'uniform',unit:'قطعة',uniformSupplyMode671:'readyPurchase'});
    const manufactured = db.schoolSupplies.find(row => row.type === 'uniform' && row.uniformSupplyMode671 === 'manufactured');
    const orderFor = item => ({supplierId:db.suppliers[0].id,warehouseId:warehouse,yearId:year.id,lines:[{itemType:'supply',itemId:item.id,quantity:5,unitCost:700}]});
    assert.throws(() => Inventory.createPurchaseOrder(db,owner,orderFor(manufactured)), /نتاج المدرسة/);
    const before = Inventory.balance(db,'supply',ready.id,warehouse);
    const order = Inventory.createPurchaseOrder(db,owner,orderFor(ready));
    if (order.status === 'pending') Inventory.decidePurchaseOrder(db,manager,order.id,true);
    const receipt = Inventory.receiveGoods(db,manager,{orderId:order.id,lines:[{itemType:'supply',itemId:ready.id,acceptedQuantity:5,inspectionStatus:'accepted'}]});
    assert.equal(receipt.lines[0].acceptedQuantity, 5);
    assert.equal(Inventory.balance(db,'supply',ready.id,warehouse),before+5);
    return {received:5,unitCost:700};
});
check('Direct tailor policy has a verified supplier and does not move school stock at definition', () => {
    const grade=Uniform.grades(db)[0];
    const inventoryCount=db.inventoryMovements292.length, vouchers=db.financialVouchers.length;
    const detail=Uniform.save(db,owner,{gradeId:grade.id,price:3000,components:['قميص','سترة'],directTailor584:true,tailorSupplierId:db.suppliers[0].id,tailorCost571:1200,measurementAddress:'مشغل المدرسة التجريبي'});
    assert.equal(String(detail.parent.tailorSupplierId),String(db.suppliers[0].id));
    assert.deepEqual(detail.parent.uniformComponents584,['قميص','سترة']);
    assert.equal(db.inventoryMovements292.length,inventoryCount);
    assert.equal(db.financialVouchers.length,vouchers);
    return {pieces:2,tailorCost:1200};
});
check('Daily bus dispatch, repeated event, completion, fuel and preventive maintenance', () => {
    const vehicle = db.buses[0];
    const route = Transport.saveRoute(db, owner, {name:'مسار فحص الاستعادة',code:'QA-RESTORED',busId:vehicle.id,driverId:vehicle.driverId,capacity:20,yearId:year.id,monthlyFee:15000});
    const date = year.start;
    const input = {routeId:route.id,yearId:year.id,date,direction:'morning'};
    const trip = Transport.createTrip(db, owner, input);
    assert.equal(Transport.createTrip(db, owner, input).id, trip.id);
    Transport.startTrip(db, owner, trip.id, {odometer:100});
    const event = Transport.recordTripEvent(db, owner, trip.id, {type:'arrived_school'});
    assert.equal(Transport.recordTripEvent(db, owner, trip.id, {type:'arrived_school'}).id, event.id);
    const maintenance = {busId:vehicle.id,yearId:year.id,description:'فحص المكابح التجريبي',date,status:'in_progress',cost:1000};
    const previous = db.vehicleMaintenance292.length;
    assert.throws(() => Transport.saveMaintenance(db, owner, maintenance), /الرحلة النشطة/);
    assert.equal(db.vehicleMaintenance292.length, previous);
    Transport.completeTrip(db, owner, trip.id, {odometer:120});
    assert.equal(trip.status, 'completed');
    const fuel = Transport.saveFuel(db, owner, {busId:vehicle.id,yearId:year.id,date,quantity:10,unitPrice:450,odometer:120});
    assert.equal(fuel.total, 4500);
    const pending = Transport.saveMaintenance(db, owner, maintenance);
    Transport.saveMaintenance(db, owner, {...maintenance,id:pending.id,status:'completed',completedDate:date});
    assert.equal(pending.status,'completed');
    const payment={sourceType:'fuel',sourceId:fuel.id,accountId:db.financialAccounts.find(row=>row.type==='cash').id,date,isOnline:true};
    const voucherCount=db.financialVouchers.length;
    assert.throws(()=>Transport.postExpense(db,owner,{...payment,amount:4501}),/يطابق/);
    assert.equal(db.financialVouchers.length,voucherCount);
    const voucher=Transport.postExpense(db,owner,payment);
    assert.equal(voucher.amount,4500);
    assert.equal(Transport.postExpense(db,owner,payment).id,voucher.id);
    assert.equal(db.financialVouchers.length,voucherCount+1);
    return {trip:trip.status, fuelRials:fuel.total, maintenance:pending.status, fuelVouchers:1};
});
check('Cash-to-bank transfer posts two vouchers and one balanced journal once', () => {
    const cash = db.financialAccounts.find(a => a.type === 'cash');
    const bank = db.financialAccounts.find(a => a.type === 'bank');
    const input = {id:'RESTORED-FUNDS',number:'QA-RESTORED-FUNDS',fromAccountId:cash.id,
        toAccountId:bank.id,yearId:year.id,date:year.start,amount:1500};
    Funds.transfer(db,owner,input,Finance);
    Funds.transfer(db,owner,input,Finance);
    const vouchers = db.financialVouchers.filter(v => v.transferId === input.id);
    assert.deepEqual(vouchers.map(v => [v.type, v.accountId, v.amount]).sort(),
        [['payment',cash.id,1500],['receipt',bank.id,1500]].sort());
    const journals = db.v12.journalEntries.filter(j => j.sourceType === 'financialTransfer292' && j.sourceId === input.id);
    assert.equal(journals.length,1);
    const lines = db.v12.journalLines.filter(l => l.journalId === journals[0].id);
    assert.equal(lines.length,2);
    assert.equal(lines.find(l => String(l.financialAccountId) === String(bank.id)).debit,1500);
    assert.equal(lines.find(l => String(l.financialAccountId) === String(cash.id)).credit,1500);
    return {amount:1500,vouchers:2,journals:1};
});
check('An additional partner contribution can be reversed once while keeping capital and cash history', () => {
    const p = Ledger.init(db).partners[0],fund = db.financialAccounts.find(a => a.type === 'cash');
    const input = {partnerId:p.id,financialAccountId:fund.id,currency:'YER',amount:25000,date:year.start,reference:'QA-RESTORE-CAPITAL'};
    const c = Ledger.contribute(db,owner,input);
    assert.throws(() => Ledger.partnerDelete(db,owner,p.id),/مساهمات/);
    assert.throws(() => Ledger.archiveContribution(db,owner,c.id),/اعكس/);
    Ledger.reverseContribution(db,owner,c.id,year.start,'عكس مساهمة تجريبية بعد الفحص');
    assert.throws(() => Ledger.reverseContribution(db,owner,c.id,year.start,'محاولة تكرار العكس'),/غير متاحة/);
    const a = db.v12.journalLines.filter(l => l.journalId === c.journalId);
    const b = db.v12.journalLines.filter(l => l.journalId === c.reversalJournalId);
    assert.equal(a.length,2);
    assert.equal(b.length,a.length);
    for (const original of a) {
        const inverse = b.find(line => line.accountId === original.accountId);
        assert.equal(inverse.debit,original.credit);
        assert.equal(inverse.credit,original.debit);
    }
    assert.equal(c.status,'reversed');
    assert.equal(Ledger.archiveContribution(db,owner,c.id).hidden,true);
    assert(Ledger.init(db).contributions.includes(c));
    return {amount:25000,capitalAndCashNet:0,retainedOriginal:true,repeatRejected:true};
});
check('Restored asset custody moves between staff and back to school at the original cost', () => {
    const asset = db.schoolAssets[0], initial = {...asset};
    const people = db.staff.filter(s => s.active !== false).slice(0,2);
    assert.equal(people.length,2);
    for (const person of people) {
        const a = Accounts.saveAsset(db,owner,{...asset,custodianId:person.id,custodian:person.name,location:'فرع التدريب'});
        assert.equal(String(a.custodianId),String(person.id));
        assert.equal(a.cost,initial.cost);
        assert.equal(a.acquisitionDate,initial.acquisitionDate);
    }
    const returned = Accounts.saveAsset(db,owner,{...asset,custodianId:'',custodian:'',location:'مخزن الإدارة'});
    assert.equal(returned.custodianId,'');
    assert.equal(db.schoolAssets.filter(a => a.id === initial.id).length,1);
    return {staffAssignments:2,returnedToSchool:true,originalCost:initial.cost};
});
check('Radio and morning assembly creation, correction, and archive in the open school year', () => {
    const staff = db.staff.find(s => s.active !== false && s.type === 'معلم');
    const klass = db.classes.find(c => String(c.yearId) === String(year.id) && c.active !== false);
    const segment = Erp.radioSegmentSave475(db,owner,{id:'QA-RADIO-SEGMENT',name:'الأخبار المدرسية',content:'برنامج تجريبي',active:true});
    const base = {date:year.start,time:'07:00',end:'07:15',classId:klass.id,staffId:staff.id,
        topics:'برنامج التدريب المدرسي',yearId:year.id,segmentIds:[],participants:[]};
    for (const key of ['radioPrograms','morningAssembly']) {
        const record = {...base,id:'QA-'+key,segmentIds:key === 'radioPrograms' ? [segment.id] : []};
        const saved = Erp.activitySave475(db,owner,key,record);
        assert.throws(() => Erp.activitySave475(db,owner,key,{...record,end:'06:50'}),/نهاية/);
        assert.equal(saved.end,'07:15');
        const changed = Erp.activitySave475(db,owner,key,{...record,end:'07:20'});
        assert.equal(changed.end,'07:20');
        const archived = Erp.activityRemove475(db,owner,key,record.id);
        assert(archived.deletedAt);
        const rows = key === 'radioPrograms' ? db.radioPrograms : db.v12.morningAssembly;
        assert.equal(rows.filter(r => r.id === record.id).length,1);
    }
    return {programmes:2,segments:1,rejectedInvalidTimes:2,archived:2};
});
check('All six closed years retain their links and cannot be activated or deleted', () => {
    const closed = db.years.filter(y => Year.closed(db,y.id));
    assert.equal(closed.length,6);
    const original = db.years.map(y => [y.id,y.status,y.active]);
    for (const y of closed) {
        assert.throws(() => Year.activateYear(db,owner,y.id),/مقفلة/);
        assert.throws(() => Academic.deleteYear(db,y.id,owner),/مرتبط/);
    }
    assert.throws(() => Academic.deleteYear(db,year.id,owner),/فعّل سنة أخرى/);
    assert.deepEqual(db.years.map(y => [y.id,y.status,y.active]),original);
    return {closedYears:6,refusedActivations:6,refusedDeletions:7};
});
fs.writeFileSync(resultFile, JSON.stringify({year:year.name, checks}, null, 2));
console.log(JSON.stringify(checks));
if (checks.some(row => !row.passed)) process.exitCode = 1;
