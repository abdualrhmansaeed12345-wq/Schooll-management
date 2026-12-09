const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../../Resources/Raw/payroll-v57-core'),Q=require('../Update534/fixture.cjs'),A=require('../../Resources/Raw/account-management292');
test('unpaid September and October partial salary survive a narrowed statement',()=>{
 const d=Q.fixture(),staff={id:'T696',name:'Teacher',salary:50000,active:true};d.staff.push(staff);d.staffYears=[{id:'ST',staffId:staff.id,yearId:1,active:true}];
 d.financialVouchers=[{id:'PAY696',number:'PAY696',staffId:staff.id,type:'payment',expenseKind:'staffSalary',salaryMonth:'2026-10',baseAmount:45000,amount:45000,date:'2026-10-19',yearId:1,status:'posted'}];
 const r=P.statement696(d,staff,{yearId:1,from:'2026-10-01',to:'2026-10-31',asOf:'2026-10-31'});
 assert.equal(r.openingBalance,-50000);assert.equal(r.total.due,50000);assert.equal(r.total.paid,45000);assert.equal(r.total.balance,55000);
});
test('registrar without branches gets school scope, invalid branch remains rejected',()=>{
 const d={users:[],v12:{branches250:[]}},input={role:'registrar',username:'reg696',name:'Registrar',dataScope:'assigned'};
 assert.equal(A.validate(d,null,input).dataScope,'school');
 assert.throws(()=>A.validate(d,null,{...input,dataScope:'branch'}));
 d.v12.branches250.push({id:'B1',active:true});assert.throws(()=>A.validate(d,null,input));
});
test('supplier opening includes unpaid credit from September and October payment is a debit',()=>{
 const db=Q.fixture(),core=require('../../Resources/Raw/accounting-v56-core'),u=db.users[0];
 db.suppliers=[{id:'SUP696',name:'Supplier'}];
 const post=(date,lines)=>core.postJournal(db,u,{date,description:'Supplier 696',lines});
 post('2026-09-20',[{accountId:'5101-SALARY',debit:50000},{accountId:'2101-AP',supplierId:'SUP696',credit:50000}]);
 post('2026-10-05',[{accountId:'2101-AP',supplierId:'SUP696',debit:45000},{accountId:'1101-CASH',financialAccountId:'CASH1',credit:45000}]);
 const r=core.debitCredit593(db,{yearId:1,from:'2026-10-01',to:'2026-10-31',supplierMovements696:true}).rows.find(x=>x.id==='SUP696');
 assert.deepEqual([r.opening,r.debit,r.payable,r.movements[0].date],[-50000,45000,5000,'2026-10-05']);
});
test('accountant report includes student fees and cashier retains cash report',()=>{
 const {host}=require('../ReportPermissions497/harness.cjs');
 const a=host({mode:'legacy',role:'accountant',finance:{view:true}}),c=host({mode:'legacy',role:'cashier',finance:{view:true}});
 assert(a.base.allowedTypes().some(x=>x[0]==='finance'));assert(!c.base.allowedTypes().some(x=>x[0]==='finance'));
 a.center.show();assert.equal(a.center.centerState.from,'2026-01-01');assert.equal(a.center.centerState.to,'2026-12-31');
 a.center.centerState.from='2026-10-01';a.center.show();assert.equal(a.center.centerState.from,'2026-10-01');
});
