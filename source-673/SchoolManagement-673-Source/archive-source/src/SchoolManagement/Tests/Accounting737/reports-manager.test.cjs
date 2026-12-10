'use strict';
// Synthetic source-level UI checks. No browser, school database, native bridge or network.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {host}=require('../ReportPermissions497/harness.cjs');
const A=require('../../Resources/Raw/accounting-v56-core.js');
const F=require('../../Resources/Raw/finance-core.js');
const raw=path.resolve(__dirname,'../../Resources/Raw');
function addJournal(h,id,date,lines,extra={}){
 const entry={id,number:id,date,yearId:'Y497',branchId:'B1',status:'posted',sourceType:'manualJournal',sourceId:id,description:'Synthetic '+id,...extra};
 h.db.v12.journalEntries.push(entry);
 lines.forEach((l,i)=>h.db.v12.journalLines.push({id:id+'-'+i,journalId:id,branchId:entry.branchId,debit:0,credit:0,...l}));
 return entry;
}
function fixture(){
 const h=host({role:'admin'});h.w.SchoolAccountingV56Core=A;
 h.db.invoices=[];h.db.financialVouchers=[];h.db.financialAccounts[0].branchId='B1';
 h.db.settings.currentBranchId='B1';h.db.students[0].name='طالب تجريبي ٧٣٧';h.db.students[0].branchId='B1';h.db.classes[0].branchId='B1';
 h.db.suppliers=[{id:'SUP737',name:'مورد تجريبي ٧٣٧',branchId:'B1'}];
 A.init(h.db);h.db.v12.branches250=[{id:'B1',name:'الفرع الأول',active:true},{id:'B2',name:'الفرع الثاني',active:true}];
 addJournal(h,'OPEN737','2026-01-01',[{accountId:'1101-CASH',debit:2000},{accountId:'1104-BOOKS',debit:2000},{accountId:'3101-CAPITAL',credit:4000}]);
 const invoice={id:'INV737',number:'INV-M737',studentId:'S497',yearId:'Y497',branchId:'B1',date:'2026-11-01',total:1000,currency:'YER',accountingVersion737:737,items:[{type:'book',bookId:'BK737',quantity:2,unitPrice:500,bookCost737:{version:737,known:true,baseCurrency:'YER',unitCost:800}}]};
 h.db.invoices.push(invoice);F.postInvoiceJournal(h.db,h.user,invoice);
 addJournal(h,'RECEIPT737','2026-11-02',[{accountId:'1101-CASH',debit:1500},{accountId:'1103-AR',credit:1500,studentId:'S497'}],{sourceType:'payment',sourceId:'P-R737'});
 addJournal(h,'PURCHASE737','2026-11-03',[{accountId:'1104-BOOKS',debit:400},{accountId:'2101-AP',credit:400,supplierId:'SUP737'}]);
 addJournal(h,'PAYMENT737','2026-11-04',[{accountId:'2101-AP',debit:200,supplierId:'SUP737'},{accountId:'1101-CASH',credit:200}],{sourceType:'expense',sourceId:'E-P737'});
 Object.assign(h.center.centerState,{yearId:'Y497',branchId:'B1',from:'2026-11-01',to:'2026-11-30'});
 return h;
}
function loadUI(h,file){const context={window:h.w,document:h.d,setTimeout:()=>0,clearTimeout(){},console,Date,Intl};vm.runInNewContext(fs.readFileSync(path.join(raw,file),'utf8'),context,{filename:file});}
const rowsText=data=>JSON.stringify(data.rows);

test('737 manager report reads actual posted invoice and book cost; profit, cash movement and cumulative position stay separate',()=>{
 const h=fixture(),before=JSON.stringify(h.db),data=h.center.reportData('managerFinance737'),s=data.manager737;
 assert.equal(s.totals.revenue,1000);assert.equal(s.totals.expenses,1600);assert.equal(s.totals.profit,-600);
 assert.equal(s.totals.cashMovement,1300);assert.equal(s.totals.cash,3300);assert.equal(s.totals.payable,700);
 assert.equal(s.totals.assets,3600);assert.equal(s.totals.liabilities,200);assert.equal(s.totals.equity,3400);assert.equal(s.totals.balanceDifference,0);
 assert.match(rowsText(data),/-600/);assert.match(rowsText(data),/صافي الحركة النقدية/);assert.match(rowsText(data),/RECEIPT737/);assert.match(rowsText(data),/JF-bookCost-INV737/);
 assert.equal(JSON.stringify(h.db),before,'reporting must not initialize, repair or backfill accounting');
});

test('737 statement names each debtor/creditor and keeps credit balances signed',()=>{
 const h=fixture();h.center.open('managerFinance737');const html=h.content.innerHTML;
 assert.match(html,/طالب تجريبي ٧٣٧/);assert.match(html,/مورد تجريبي ٧٣٧/);assert.match(html,/>-500<\/bdi>/);
 assert.match(html,/الفرع الأول/);assert.match(html,/2026-11-01 — 2026-11-30/);assert.match(html,/تراكمي حتى 2026-11-30 — جميع القيود المسموح بها، من 2026-01-01/);assert.match(html,/YER/);
 assert.match(html,/fm737-j-JF-bookCost-INV737/);assert.match(html,/التحصيل يخفض الذمم/);
});

test('737 print, Excel and CSV carry signed values, named parties, journal sources and full scope',async()=>{
 const h=fixture();h.center.open('managerFinance737');h.click('[data-r292-print]');h.click('[data-r292-excel]');h.click('[data-r292-csv]');
 assert.equal(h.logs.printed.length,1);assert.equal(h.logs.downloads.length,2);
 const outputs=[h.logs.printed[0].html,...await Promise.all(h.logs.blobs.map(b=>b.text()))];
 for(const output of outputs){assert.match(output,/-600/);assert.match(output,/-500/);assert.match(output,/طالب تجريبي ٧٣٧/);assert.match(output,/الفرع الأول/);assert.match(output,/JF-bookCost-INV737/);assert.match(output,/2026-11-30/);assert.match(output,/YER/);}
});

test('737 unposted invoice and missing book cost remain visible review gaps, never a confirmed margin',()=>{
 const h=fixture(),invoice={id:'UNKNOWN737',number:'INV-UNKNOWN737',studentId:'S497',yearId:'Y497',branchId:'B1',date:'2026-11-06',total:900,status:'posted',items:[{type:'book',bookId:'UNKNOWN',quantity:1,unitPrice:900,costKnown:false}]};
 h.db.invoices.push(invoice);const data=h.center.reportData('managerFinance737');assert.equal(data.manager737.totals.revenue,1000);assert.equal(data.manager737.complete,false);
 const book=data.manager737.activities.find(a=>a.key==='books');assert.equal(book.complete,false);
 const margin=data.rows.find(r=>r[0]==='النشاط'&&r[1].includes('الكتب')&&r[1].includes('الهامش'));assert.equal(margin[5],'غير مكتمل');
 h.center.open('managerFinance737');assert.match(h.content.innerHTML,/INV-UNKNOWN737/);assert.match(h.content.innerHTML,/مراجعات لازمة/);
 assert.match(h.content.innerHTML,/<details><summary>تفاصيل فنية للمراجعة<\/summary>/);
});

test('737 new primary report keeps historical deep links available without duplicating the main catalog',()=>{
 const h=fixture(),all=h.center.catalog(),primary=h.center.conciseReports736(h.center.visibleReports());
 assert(primary.some(r=>r.id==='managerFinance737'));assert(!primary.some(r=>r.id==='profitLoss'));assert(!primary.some(r=>r.id==='balanceSheet'));
 assert(all.some(r=>r.id==='profitLoss'&&r.kind==='base'));assert(all.some(r=>r.id==='balanceSheet'&&r.kind==='base'));
 h.center.centerState.selectedReportId='profitLoss';assert(h.center.conciseReports736(h.center.visibleReports()).some(r=>r.id==='profitLoss'));
});

for(const role of ['accountant','cashier','teacher','storekeeper'])test('737 '+role+' does not gain the management financial statement',()=>{
 const h=host({role});h.w.SchoolAccountingV56Core={managerSummary737(){throw Error('should not be called');}};
 assert(!h.center.visibleReports().some(r=>r.id==='managerFinance737'));assert.throws(()=>h.center.reportData('managerFinance737'),/صلاحيات/);assert.throws(()=>h.center.openManager737(),/صلاحيات/);
});

for(const permission of ['finance','reports'])test('737 '+permission+' permission is rechecked before print and exports',()=>{
 const h=fixture();h.user.role='financialmanager';h.center.open('managerFinance737');assert.match(h.content.innerHTML,/INV737/);
 h.permissions({[permission]:{view:false,print:true,export:true}});
 for(const action of ['[data-r292-print]','[data-r292-excel]','[data-r292-csv]']){try{h.click(action);}catch(error){assert.match(error.message,/صلاحيات|صلاحية/);}}
 assert.equal(h.logs.printed.length,0);assert.equal(h.logs.downloads.length,0);assert.equal(h.logs.blobs.length,0);
});

test('737 financial scope excludes another branch from totals, party names and trace',()=>{
 const h=fixture();h.db.students.push({id:'S-SECRET',name:'SECRET-B2',branchId:'B2'});
 addJournal(h,'J-SECRET737','2026-11-10',[{accountId:'1103-AR',debit:99999,studentId:'S-SECRET'},{accountId:'4101-FEES',credit:99999}],{branchId:'B2'});
 h.center.open('managerFinance737');assert.doesNotMatch(h.content.innerHTML,/SECRET-B2|J-SECRET737|99,999/);
 const data=h.center.reportData('managerFinance737');assert.equal(data.manager737.totals.revenue,1000);assert.doesNotMatch(rowsText(data),/SECRET-B2|J-SECRET737/);
});

test('737 on-screen source trace is bounded and unpaginated export remains complete',()=>{
 const h=fixture(),summary=h.center.reportData('managerFinance737').manager737;
 summary.journals=[];summary.accounts[0].journalIds=[];
 for(let i=0;i<350;i++){const id='TRACE-'+String(i).padStart(4,'0');summary.journals.push({id,number:id,date:'2026-11-10',description:'TRACE-DETAIL-'+i,inPeriod:true,sourceType:'manualJournal',sourceId:'DOC-'+i,debit:1,credit:1,lines:[{accountId:summary.accounts[0].id,debit:1,credit:0},{accountId:summary.accounts[1].id,debit:0,credit:1}]});summary.accounts[0].journalIds.push(id);}
 let calls=0;h.w.SchoolAccountingV56Core={managerSummary737(){calls++;return summary;}};
 h.center.open('managerFinance737');assert.equal(calls,1);assert.equal((h.content.innerHTML.match(/class="fm737-journal"/g)||[]).length,100);assert.match(h.content.innerHTML,/يعرض 100 من 350/);assert.match(h.content.innerHTML,/و340 قيد في التصدير/);
 assert.doesNotMatch(h.content.innerHTML,/TRACE-DETAIL-0</);
 h.click('[data-r292-print]');assert.equal((h.logs.printed[0].html.match(/class="fm737-journal"/g)||[]).length,350);assert.match(h.logs.printed[0].html,/TRACE-DETAIL-0/);
});

test('737 accounting overview, P&L and balance use the same scoped read-only statement without init mutations',()=>{
 const h=fixture(),before=JSON.stringify(h.db);h.w.SchoolAccountingV56Core={...A,init(){throw Error('manager views must not initialize the ledger');}};loadUI(h,'accounting-v56.js');
 for(const section of ['overview','pnl','balance']){assert.equal(h.w.SchoolAccountingV56.show(section),true);assert.match(h.content.innerHTML,/الموقف المالي من القيود المرحلة/);assert.match(h.content.innerHTML,/الفرع الأول/);}
 h.w.SchoolAccountingV56.show('pnl');assert.match(h.content.innerHTML,/>-600<\/bdi>/);assert.equal(JSON.stringify(h.db),before);
});

test('737 main finance dashboard uses posted accounting instead of old document fallback and labels cash movement',()=>{
 const h=fixture();h.w.SchoolFinanceCore={...F,unifiedTotals(){throw Error('legacy document summary must not replace the posted statement');}};loadUI(h,'finance-center-v54.js');
 assert.equal(h.w.SchoolFinanceCenterV54.show(),true);assert.match(h.content.innerHTML,/الموقف المالي من القيود المرحلة/);assert.match(h.content.innerHTML,/صافي الحركة النقدية/);assert.match(h.content.innerHTML,/-600/);assert.match(h.content.innerHTML,/data-fc-report="managerFinance737"/);
 assert.doesNotMatch(h.content.innerHTML,/data-fc-basis524/);
});

test('737 names and descriptions are escaped in rendered financial trace and export rows',()=>{
 const h=fixture();h.db.students[0].name='<script>student737</script>';h.db.v12.journalEntries[0].description='<img src=x onerror=alert(1)>';
 h.center.open('managerFinance737');assert.doesNotMatch(h.content.innerHTML,/<script>student737/);assert.match(h.content.innerHTML,/&lt;script&gt;student737/);assert.doesNotMatch(h.content.innerHTML,/<img src=x/);
 assert.match(rowsText(h.center.reportData('managerFinance737')), /&lt;script&gt;student737/);
});


test('737 nonmanager accounting redirect keeps the existing journal initialization path',()=>{
 const h=fixture();h.user.role='accountant';let calls=0;
 h.w.SchoolFinancialYear326=require('../../Resources/Raw/financial-year326-core.js');
 h.w.SchoolAccountingV56Core={...A,init(db){calls++;return A.init(db);}};
 loadUI(h,'accounting-v56.js');assert.equal(h.w.SchoolAccountingV56.show('overview'),true);assert.equal(calls,1);assert.match(h.content.innerHTML,/سندات القيد ودفتر اليومية/);assert.doesNotMatch(h.content.innerHTML,/fm737-report/);
});
