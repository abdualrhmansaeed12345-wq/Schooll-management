'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../../Resources/Raw/transport-management292-core.js');
const {host}=require('../ReportPermissions497/harness.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
function transport(){
 const db={settings:{academicYearId:'Y734',baseCurrency:'YER',transportManagement292:{billingCycle:'annual'}},years:[{id:'Y734',start:'2026-09-01',end:'2027-06-30',active:true}],users:[],students:[{id:'S',classId:'C',branchId:'B'}],classes:[{id:'C',yearId:'Y734',branchId:'B'}],buses:[{id:'BUS',driverId:'D',branchId:'B'}],routes:[{id:'R',busId:'BUS',driverId:'D',branchId:'B'}],transportAssignments:[],invoices:[],v12:{}};
 const user={id:'A734',role:'admin',active:true,isFullAdmin:true};db.users=[user];
 const invoice={id:'I734',number:'I734',studentId:'S',classId:'C',yearId:'Y734',branchId:'B',date:'2026-09-01',currency:'YER',total:20000,paid:0,status:'posted',items:[{name:'رسوم النقل',isTransport:true,busId:'BUS',routeId:'R',driverId:'D',unitPrice:20000,quantity:1,servicePeriod695:{from:'2026-09-01',to:'2027-06-30'}}]};db.invoices.push(invoice);return {db,user,invoice};
}
function reports(){
 const h=host({role:'admin'});h.user.isFullAdmin=true;h.w.SchoolTransportManagement292Core=T;
 h.w.SchoolPayrollV57=require('../../Resources/Raw/payroll-v57-core.js');
 h.w.SchoolUniform555=require('../../Resources/Raw/school-uniform555-core.js');
 h.w.SchoolInventoryManagement292Core=require('../../Resources/Raw/inventory-management292-core.js');
 return h;
}
test('20000 annual transport invoice retains full debt while December accrual is only 2046.21',()=>{
 const {db,user}=transport();T.init(db);const before=JSON.stringify(db);
 const balance=T.invoiceBalances734(db,user,{yearId:'Y734'});assert.equal(balance.groups[0].receivable,20000);assert.equal(balance.details[0].balance,20000);assert.equal(JSON.stringify(db),before);
 const month=T.monthlyFinance695(db,user,{yearId:'Y734',month:'2026-12'});assert.equal(month.receivable,2046.21);assert.equal(month.revenue,2046.21);
});
test('mixed invoice allocation includes discount, cash, applied credit and a posted transport refund once',()=>{
 const {db,invoice}=transport();invoice.items.unshift({name:'الدراسة',unitPrice:10000,quantity:1});invoice.total=27000;invoice.paid=12000;invoice.creditApplied=3000;
 db.studentInvoiceReturns=[{id:'CREDIT',invoiceId:invoice.id,source:'transport292',total:2000,status:'posted'},{id:'REFUND',invoiceId:invoice.id,source:'transport292',total:500,status:'posted',refundVoucherId:'REF-V'}];
 db.financialVouchers=[{id:'REF-V',type:'payment',status:'posted',amount:500}];
 const result=T.invoiceTransport734(db,invoice);assert.deepEqual([result.billed,result.collected,result.creditApplied,result.balance],[15500,5500,2000,8000]);
 assert.equal(invoice.total,27000);assert.equal(invoice.paid,12000);
});
test('tuition-only policy discount preserves transport revenue and paid-credit allocation agrees with posted finance',()=>{
 const {db,user,invoice}=transport();T.init(db);
 invoice.items[0]={...invoice.items[0],type:'fee',allowDiscount:false,revenueAccountId:'TRANSPORT'};
 invoice.items.unshift({type:'fee',name:'الدراسة',quantity:1,unitPrice:10000,allowDiscount:true,revenueAccountId:'TUITION'});
 Object.assign(invoice,{total:25000,paid:10000,creditApplied:2500,discount:5000,feePolicy250:{tuitionAllocation703:true,discountAmount:5000}});
 const F=require('../../Resources/Raw/finance-core.js'),posted=F.invoiceRevenueLines(invoice,25000),original=T.invoiceTransport734(db,invoice);
 assert.equal(posted.find(row=>row.accountId==='TRANSPORT').credit,20000);
 assert.deepEqual([original.billed,original.collected,original.creditApplied,original.balance],[20000,6000,2000,12000]);
 db.studentInvoiceReturns=[{id:'CREDIT',invoiceId:invoice.id,source:'transport292',total:2000,status:'posted'},{id:'REFUND',invoiceId:invoice.id,source:'transport292',total:500,status:'posted',refundVoucherId:'REF-V'}];
 db.financialVouchers=[{id:'REF-V',type:'payment',status:'posted',amount:500}];
 const before=JSON.stringify(db),adjusted=T.invoiceTransport734(db,invoice);assert.deepEqual([adjusted.billed,adjusted.collected,adjusted.creditApplied,adjusted.balance],[17500,5500,2000,10000]);assert.equal(JSON.stringify(db),before);
 const months=['2026-09','2026-10','2026-11','2026-12','2027-01','2027-02','2027-03','2027-04','2027-05','2027-06'].map(month=>T.monthlyFinance695(db,user,{yearId:'Y734',month}));
 for(const [key,expected]of [['revenue',17500],['collected',5500],['receivable',10000]])assert.equal(Math.round(months.reduce((sum,row)=>sum+row[key],0)*100)/100,expected,key);
 assert.equal(months.flatMap(row=>row.details).reduce((sum,row)=>sum+(row.creditApplied||0),0),200000);
});
test('invoice debts keep currency and branch separate and expose overpayment as student credit',()=>{
 const {db,user,invoice}=transport();db.invoices.push({...clone(invoice),id:'USD',currency:'USD',total:20000,paid:20100});db.invoices.push({...clone(invoice),id:'OTHER',branchId:'OTHER'});
 const before=JSON.stringify(db),r=T.invoiceBalances734(db,user,{branchId:'B'});assert.equal(r.details.length,2);
 assert.deepEqual(r.groups.map(x=>[x.currency,x.receivable,x.studentCredit]),[['YER',20000,0],['USD',0,100]]);assert.equal(JSON.stringify(db),before);
 assert.throws(()=>T.invoiceBalances734(db,{id:'D',role:'driver'},{}),/مخولين/);
});
test('cancelled, returned and direct external transport invoices do not create a displayed debt',()=>{
 const {db,user,invoice}=transport();db.invoices=[{...clone(invoice),id:'C',status:'cancelled'},{...clone(invoice),id:'R',returnId:'RETURN'},{...clone(invoice),id:'E',items:[{...invoice.items[0],externalTransport:true}]}];
 assert.equal(T.invoiceBalances734(db,user,{}).details.length,0);
});
test('uniform stock excludes physics books and nonuniform supplies despite matching names',()=>{
 const h=reports();h.db.schoolWarehouses=[{id:'W',name:'المخزن',active:true}];h.db.schoolBooks=[{id:'PHYS',name:'كتاب الفيزياء',active:true}];
 h.db.schoolSupplies=[{id:'KIT',name:'طقم المدرسة',type:'uniform',size:'M',gender:'ذكر',salePrice:3000,active:true},{id:'PART',name:'قميص',type:'uniform',parentItemId:'KIT',active:true},{id:'SERVICE',name:'زي الخياط',type:'uniform',uniformComponents584:[],active:true},{id:'OTHER',name:'جهاز زيارات',type:'supply',active:true}];
 h.db.supplyMovements=[{id:'M1',itemId:'KIT',warehouseId:'W',signedQuantity:12}];
 const before=JSON.stringify(h.db),result=h.center.reportData('uniformStock');assert.equal(result.rows.length,1);assert.deepEqual(Array.from(result.rows[0]),['طقم المدرسة','M','ذكر','المخزن',12,'3,000']);assert.equal(JSON.stringify(h.db),before);
});
test('transport financial report uses only transport share of a mixed invoice and real remaining instead of total invoice',()=>{
 const h=reports(),invoice=h.db.invoices[0];Object.assign(invoice,{total:30000,paid:12000,items:[{name:'الدراسة',amount:10000},{name:'النقل',isTransport:true,amount:20000}],currency:'YER'});
 const r=h.center.reportData('transportFinance'),row=r.rows[0];assert.equal(r.rows.length,1);assert.equal(row[4],'20,000');assert.equal(row[5],'8,000');assert.equal(row[7],'12,000 على الطالب');assert.equal(row[10],'YER');assert.equal(r.summaryRows[0][7],'12,000 على الطلاب');
 h.user.role='transportsupervisor';h.user.isFullAdmin=false;h.permissions({finance:{view:false}});assert.throws(()=>h.center.reportData('transportFinance'),/صلاحيات/);
});
test('transport refund remains visible when its invoice is outside the selected period and is never counted twice',()=>{
 const h=reports(),invoice=h.db.invoices[0];Object.assign(invoice,{total:20000,paid:20000,items:[{name:'النقل',isTransport:true,quantity:1,unitPrice:20000}],currency:'YER',date:'2026-11-01'});
 h.db.financialVouchers=[{id:'REF-V734',yearId:'Y497',type:'payment',expenseKind:'transportRefund',studentId:'S497',date:'2026-12-03',amount:500,currency:'YER',status:'posted'}];
 h.db.studentInvoiceReturns=[{id:'REF734',invoiceId:invoice.id,source:'transport292',total:500,status:'posted',refundVoucherId:'REF-V734'}];
 Object.assign(h.center.centerState,{from:'2026-12-01',to:'2026-12-31'});const period=h.center.reportData('transportFinance');
 assert.equal(period.rows.length,1);assert.equal(period.rows[0][0],'استرداد رسوم نقل');assert.equal(period.rows[0][5],'-500');assert.equal(period.rows[0][8],'0');assert.equal(period.summaryRows[0][9],'-500');
 h.center.centerState.from='2026-11-01';const complete=h.center.reportData('transportFinance');
 assert.equal(complete.rows.length,1);assert.equal(complete.rows[0][0],'رسوم نقل');assert.equal(complete.summaryRows[0][5],'19,500');assert.equal(complete.summaryRows[0][9],'19,500');
});
test('ledger and cost-center reports read actual posted source values and honor year and canonical center names',()=>{
 const h=reports();h.db.financialCostCenters292=[{id:'CC734',name:'النقل الحقيقي'}];
 h.db.v12.journalEntries=[{id:'J',yearId:'Y497',date:'2026-11-01',status:'posted',description:'شراء مخزون'},{id:'OLD',yearId:'OTHER',date:'2026-11-01',status:'posted'}];
 h.db.v12.journalLines=[{id:'L1',journalId:'J',accountId:'STOCK',debit:7000,credit:0,costCenterId:'CC734'},{id:'L2',journalId:'J',accountId:'CASH',debit:0,credit:7000},{id:'OLD-L',journalId:'OLD',accountId:'CASH',debit:0,credit:99999}];
 h.db.v12.accounts=[{id:'STOCK',name:'المخزون'},{id:'CASH',name:'الصندوق'}];
 assert.deepEqual(Array.from(h.center.reportData('journalEntries').rows[0]).slice(4,6),['7,000','7,000']);
 assert.equal(h.center.reportData('journalEntries').rows.length,1);
 const balance=h.center.reportData('trialBalance');assert.equal(balance.rows.length,2);assert.equal(balance.rows[0][4],'7,000');assert.equal(balance.rows[1][5],'7,000');
 const centers=h.center.reportData('costCenters');assert.equal(centers.rows[0][0],'النقل الحقيقي');assert.equal(centers.rows[0][2],'7,000');
});
test('certificate status subsets and existing catalog report schemas agree with their source rows',()=>{
 const h=reports();h.db.certificates=[{id:'CERT1',studentId:'S497',yearId:'Y497',published:true,date:'2026-11-01'},{id:'CERT2',studentId:'S497',yearId:'Y497',published:true,withdrawn:true,date:'2026-11-02'},{id:'CERT3',studentId:'S497',yearId:'Y497',published:true,reissuedFromId:'CERT2',date:'2026-11-03'}];
 assert.equal(h.center.reportData('certificatesIssued').rows.length,2);assert.equal(h.center.reportData('certificatesCancelled').rows.length,1);assert.equal(h.center.reportData('certificatesReissued').rows[0][0],'CERT3');
 for(const id of ['certificatesAll','certificatesIssued','certificatesCancelled','certificatesReissued','certificatesMissing','attachmentsAll','attachmentsReview','attachmentsExpired','attachmentsMissing','gradeEntryProgress','gradeApprovals','promotionReadiness','installmentsDue','journalEntries','trialBalance','costCenters']){
  const result=h.center.reportData(id);assert.ok(result.heads.length>0,id);for(const row of result.rows)assert.equal(row.length,result.heads.length,id);
 }
});
test('driver account combines distinct payroll and approved hire once, preserves currency and prints signed balances',()=>{
 const h=reports(),y='Y497';h.db.years[0].start='2026-11-01';h.db.years[0].end='2027-06-30';
 const driver={id:'D734',name:'سائق تجريبي',type:'سائق',salary:10000,active:true};h.db.staff=[driver];h.db.staffYears=[{id:'DY',staffId:driver.id,yearId:y,active:true}];
 h.db.buses=[{id:'B734',name:'حافلة',driverId:driver.id,active:true}];h.db.routes=[];h.db.transportAssignments=[];
 h.db.financialVouchers=[{id:'SAL',type:'payment',staffId:driver.id,yearId:y,date:'2026-11-15',salaryMonth:'2026-11',expenseKind:'staffSalary',baseAmount:3000,amount:3000,status:'posted'},{id:'ADV',type:'payment',staffId:driver.id,yearId:y,date:'2026-11-15',salaryMonth:'2026-11',expenseKind:'staffAdvance',baseAmount:500,amount:500,status:'posted'},{id:'HIRE-P',type:'payment',yearId:y,date:'2026-11-20',expenseKind:'recurring534',amount:20000,status:'posted'},{id:'USD-P',type:'payment',yearId:y,date:'2026-11-20',expenseKind:'recurring534',amount:30,currency:'USD',status:'posted'}];
 h.db.salaryDeductions=[{id:'DED',staffId:driver.id,yearId:y,date:'2026-11-16',month:'2026-11',amount:1000,expenseKind:'staffDeduction',status:'posted'}];
 h.db.recurringObligations534=[{id:'HIRE',kind:'transportHire',currency:'YER',active:true},{id:'USD-HIRE',kind:'transportHire',currency:'USD',active:true}];
 h.db.v12.journalEntries=[{id:'JH',yearId:y,status:'posted'},{id:'JU',yearId:y,status:'posted'}];
 h.db.recurringDues534=[{id:'DUE',obligationId:'HIRE',hireDriver695:driver.id,hireBus695:'B734',hireYear695:y,period:'2026-11',dueDate:'2026-11-01',amountCents:5000000,currency:'YER',journalId:'JH',status:'recognized'},{id:'USD-DUE',obligationId:'USD-HIRE',hireDriver695:driver.id,hireBus695:'B734',hireYear695:y,period:'2026-11',dueDate:'2026-11-01',amountCents:10000,currency:'USD',journalId:'JU',status:'recognized'}];
 h.db.recurringPayments534=[{id:'HP',obligationId:'HIRE',date:'2026-11-20',amountCents:2000000,currency:'YER',voucherId:'HIRE-P',status:'posted'},{id:'UP',obligationId:'USD-HIRE',date:'2026-11-20',amountCents:3000,currency:'USD',voucherId:'USD-P',status:'posted'}];
 Object.assign(h.base.state,{type:'transport',driverId:driver.id,yearId:y,from:'2026-11-01',to:'2026-11-30',applied:true});
 const before=JSON.stringify(h.db),result=h.base.driverBalances734();assert.deepEqual(Array.from(result.groups,row=>[row.currency,row.due,row.paid,row.deductions,row.balance]),[['YER',60000,23500,1000,35500],['USD',100,30,0,70]]);assert.equal(JSON.stringify(h.db),before);
 h.base.render();assert.match(h.content.innerHTML,/35,500 YER له/);assert.match(h.content.innerHTML,/70 USD له/);assert.match(h.content.innerHTML,/الرصيد النهائي له أو عليه/);
 h.db.recurringObligations534[0].active=false;const stopped=h.base.driverBalances734();assert.deepEqual(Array.from(stopped.groups,row=>[row.currency,row.due,row.paid,row.deductions,row.balance]),[['YER',60000,23500,1000,35500],['USD',100,30,0,70]]);
 h.db.recurringPayments534[0].amountCents=7000000;h.db.financialVouchers.find(row=>row.id==='HIRE-P').amount=70000;
 h.base.render();assert.match(h.content.innerHTML,/14,500 YER عليه/);
 h.user.isFullAdmin=false;h.user.role='transportsupervisor';h.permissions({finance:{view:false}});assert.equal(h.base.driverBalances734(),null);
 assert.equal(h.base.printReport(),false);assert.equal(h.base.exportExcel(),false);assert.equal(h.logs.printed.length,0);assert.equal(h.logs.downloads.length,0);
});
