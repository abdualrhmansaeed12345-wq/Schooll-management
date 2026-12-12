'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {reportHost}=require('../Reports709/fixture.cjs');
const host=()=>{
 const h=reportHost(),d=h.db;
 Object.assign(h.center.centerState,{yearId:1,branchId:'B1',accountId:'',classId:'',studentId:'',from:'2026-10-01',to:'2026-11-30'});
 d.payments=[];d.expenses=[];d.financialVouchers=[];d.openingBalances=[];d.invoices=[];
 d.v12.journalEntries=[];d.v12.journalLines=[];
 h.read=id=>JSON.parse(JSON.stringify(h.center.reportData(id)));
 return h;
};
const item=(id,amount,extra={})=>({id,amount,yearId:1,date:'2026-10-04',branchId:'B1',accountId:'BANK1',currency:'YER',number:'R'+id,status:'posted',...extra});
test('bank deposits respect the date window while closing uses the annual opening, earlier payments, currency and legacy mirrors once',()=>{
 const h=host(),d=h.db;d.financialAccounts[1].openingBalance=2500;
 d.openingBalances=[item('O',300,{side:'debit'}),item('C',15,{side:'credit'})];
 d.financialVouchers=[item('A',40,{type:'receipt',date:'2026-09-02'}),item('B',10,{type:'payment',currency:'USD',accountAmount:100}),item('F',700,{type:'receipt',date:'2026-12-01'})];
 d.payments=[item('L',23.5)];d.expenses=[item('M',10,{voucherId:'B',currency:'USD'}),item('P',3.25)];
 const before=JSON.stringify(d),r=h.read('bankMovements');
 assert.equal(r.rows.length,1);assert.deepEqual(r.rows[0].slice(2,6),['23.5','103.25','245.25',3]);
 assert.equal(d.financialVouchers.length,3);assert.equal(JSON.stringify(d),before);
 d.payments[0].amount+=1;assert.equal(h.read('bankMovements').rows[0][4],'246.25');
});
test('account branch is inherited only when absent and never overrides an explicit other branch',()=>{
 const h=host();h.db.financialVouchers=[item('1',12,{type:'receipt',branchId:undefined}),item('2',22,{type:'receipt',branchId:'B2'})];
 assert.equal(h.read('bankMovements').rows[0][2],'12');
});
test('invalidated documents are invisible in bank, receipts, expenses, invoices and net cash, including linked historical copies',()=>{
 const h=host(),d=h.db;
 const flags=[{cancelled:true},{canceledAt:'2026-10-05'},{cancelledAt:'2026-10-06'},{status:' ملغاة '},{status:' REVERSED '},{status:'void'},{status:'Canceled'},{status:'ملغي'},{deletedAt:'2026-10-01'}];
 d.financialVouchers=flags.flatMap((f,i)=>[item('R'+i,200,{type:'receipt',...f}),item('P'+i,100,{type:'payment',...f})]);
 d.payments=flags.map((_,i)=>item('L'+i,200,{voucherId:'R'+i}));
 d.expenses=flags.map((_,i)=>item('X'+i,100,{voucherId:'P'+i}));
 d.invoices=flags.map((f,i)=>item('I'+i,200,{total:200,...f}));
 for(const id of ['paymentsAll','expensesAll','invoicesAll','cashSummary736'])assert.equal(h.read(id).rows.length,0,id);
 assert.deepEqual(h.read('bankMovements').rows[0].slice(2,6),['0','0','0',0]);
});
test('branch summary follows branch and date, splits currencies and counts an expense voucher without duplicating mirrors',()=>{
 const h=host(),d=h.db;
 d.invoices=[item('i',9,{total:9,paid:3}),item('u',4,{total:4,paid:2,currency:'usd'}),item('old',700,{date:'2026-09-04',total:700}),item('cancel',1,{total:1,cancelled:true})];
 d.financialVouchers=[item('a',5,{type:'payment'}),item('b',1,{type:'payment',currency:'USD'})];d.expenses=[item('e',5,{voucherId:'a'}),item('c',2),item('old',600,{date:'2026-09-04'})];
 const r=h.read('branchSummary');assert.equal(r.rows.length,2);
 assert.deepEqual(r.rows.map(x=>x.slice(3)).sort(),[['4','2','2','1','USD'],['9','3','6','7','YER']]);
 assert(r.rows.every(x=>x[0]==='الفرع الأول'));
});
test('branch summary refuses direct financial reads after finance view is revoked',()=>{
 const h=require('../ReportPermissions497/harness.cjs').host({role:'accountant',finance:{view:false},reports:{view:true}});
 assert.throws(()=>h.center.reportData('branchSummary'));
});
test('absence warnings count one effective absence per day, after corrections, excused marks and cancellation',()=>{
 const h=host(),d=h.db;d.settings.absenceWarningLimit=1;
 const mark=(day,status,opts={})=>({yearId:1,studentId:d.students[0].id,classId:'C1',branchId:'B1',date:'2026-10-0'+day,status,...opts});
 d.attendance=[mark(1,'غائب'),mark(1,'غائب'),mark(2,'حاضر',{updatedAt:'2026-10-05'}),mark(2,'غائب',{updatedAt:'2026-10-02'}),mark(3,'غائب بعذر'),mark(4,'غائب',{excused:true}),mark(5,'غائب',{cancelled:true})];
 const before=JSON.stringify(d);assert.equal(h.read('attendanceRisk').rows[0][3],1);assert.equal(JSON.stringify(d),before);
});
test('period attendance uses the period table, keeps separate lessons and skips corrected marks',()=>{
 const h=host(),d=h.db;d.settings.absenceWarningLimit=1;d.settings.attendancePolicy={basis:'period'};
 const m={yearId:1,studentId:d.students[0].id,classId:'C1',branchId:'B1',date:'2026-10-05',status:'غائب'};
 d.attendance=[];d.attendancePeriods=[{...m,period:1},{...m,period:1},{...m,period:2},{...m,period:3},{...m,period:3,status:'حاضر',updatedAt:'2026-10-06'}];
 assert.equal(h.read('attendanceRisk').rows[0]?.[3],2);
});
test('trial balance includes the original debit and offsetting reversal once, with zero closing difference',()=>{
 const h=host(),d=h.db;
 d.v12.journalEntries=[item('J',100,{status:'reversed'}),item('K',100,{sourceType:'reversal',sourceId:'J'}),item('X',80,{status:'draft'})];
 d.v12.journalLines=[['J','cash',100,0],['J','fees',0,100],['K','cash',0,100],['K','fees',100,0],['X','cash',80,0]].map(([journalId,accountId,debit,credit])=>({journalId,accountId,debit,credit}));
 const r=h.read('trialBalance');assert.equal(r.rows.length,2);
 for(const row of r.rows)assert.deepEqual(row.slice(2),['100','100','0','0']);
});
test('an excluded or uncopied enrollment does not turn into a live registration in reports',()=>{
 const h=host(),d=h.db,studentId=d.students[0].id;
 d.enrollments=['notCopied','غير منسوخ','excluded','cancelled'].map((status,i)=>({...item('E'+i,0),classId:'C1',studentId,status}));
 assert.equal(h.read('registeredNext').rows.length,0);assert.equal(h.read('studentsAll').rows.find(x=>x[1]===d.students[0].name)[3],'غير مسجل');
 d.enrollments.push({...item('active',0),studentId,classId:'C1',status:'registered'});
 assert.equal(h.read('registeredNext').rows.length,1);
});
test('journal reads group lines by text or numeric id without stale results or repeat traversal',()=>{
 const h=host(),d=h.db;d.v12.journalEntries=Array.from({length:300},(_,i)=>item(i+1,0));
 const list=d.v12.journalEntries.flatMap(x=>[{journalId:String(x.id),debit:50},{journalId:x.id,credit:50}]);
 let reads=0;d.v12.journalLines=new Proxy(list,{get(a,k){if(typeof k==='string'&&/^\d+$/.test(k))reads++;return Reflect.get(a,k);}});
 const r=h.read('journalEntries');assert.equal(r.rows.length,300);assert.deepEqual(r.rows[0].slice(4,6),['50','50']);
 assert(reads<=list.length*2,'line reads '+reads);
 list[0].debit=35;assert.equal(h.read('journalEntries').rows[0][4],'35');
});
