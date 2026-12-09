'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const A=require('../../Resources/Raw/accounting-v56-core.js'),Y=require('../Sync445/year-fixture.cjs'),F=require('../../Resources/Raw/finance-core.js'),P=require('../../Resources/Raw/portal-core.js');
const copy=structuredClone,period={from:'2026-09-01',to:'2026-12-31',yearId:1},sum=list=>Math.round(list.reduce((n,x)=>n+x.amount,0)*100)/100;
test('invoice gross, tuition, uniform, transport, books, discounts and net remain exact and never mix currency',()=>{
 const d={settings:{baseCurrency:'YER'}},invoices=[{id:'A',number:'INV592',currency:'YER',total:18000,discount:2000,items:[{feeType:'tuition',name:'رسوم الدراسة',quantity:1,unitPrice:10000},{uniform571:{version:571},name:'Uniform',unitPrice:4000},{isTransport:true,name:'Bus',unitPrice:3000},{type:'book',name:'Books',quantity:3,unitPrice:1000}]},{id:'B',currency:'USD',total:90,discount:10,items:[{feeType:'tuition',unitPrice:100}]},{id:'C',currency:'YER',total:5000,cancelledAt:'2026-11-01'}];
 const before=copy(invoices),r=A.invoiceBreakdown592(d,[...invoices,invoices[0]]),g=r.groups[0];
 assert.deepEqual(Object.fromEntries(g.categories.map(x=>[x.key,x.amount])),{tuition:10000,uniform:4000,transport:3000,books:3000});assert.equal(g.gross,20000);assert.equal(g.discount,2000);assert.equal(g.net,18000);assert.equal(r.groups[1].net,90);assert.deepEqual(invoices,before);
});
test('legacy totals with no lines, missing or excess detail are not invented as tuition',()=>{
 const r=A.invoiceBreakdown592({settings:{baseCurrency:'YER'}},[{id:'A',total:100,discount:10},{id:'B',total:200,items:[{feeType:'books',unitPrice:220}]}]);
 assert.equal(r.groups[0].net,300);assert.equal(sum(r.groups[0].categories),310);assert.equal(r.diagnostics.length,2);assert(!r.groups[0].categories.some(x=>x.key==='tuition'));
});
test('profit breakdown reconciles real accrual and cash, separates utilities and payroll, excludes financing and never writes',()=>{
 const d=Y.fixture(),u=d.users[0];
 const post=(description,account,amount,receipt=false)=>A.postJournal(d,u,{date:'2026-11-01',description,lines:[{accountId:'1101-CASH',financialAccountId:'CASH1',debit:receipt?amount:0,credit:receipt?0:amount},{accountId:account,debit:receipt?0:amount,credit:receipt?amount:0}]});
 post('كهرباء','5102-GENERAL',70);post('مياه','5102-GENERAL',30);post('إيجار','5102-GENERAL',100);post('رواتب','5101-SALARY',80);post('رأس مال','3101-CAPITAL',1000,true);post('سلفة','1105-ADVANCES',50);
 A.postJournal(d,u,{date:'2026-11-01',description:'خصم غياب موظف معتمد',lines:[{accountId:'2102-SALARY',debit:20,credit:0},{accountId:'4103-OTHER',debit:0,credit:20}]});
 const before=copy(d),r=A.profitDetail592(d,period),s=A.statements(d,period);
 assert.equal(sum(r.expenseRows),r.accrual.expenses);assert.equal(sum(r.revenueRows),r.accrual.revenue);assert.equal(sum(r.cashExpenses),r.cash.expenses);assert.equal(r.cash.profit,s.cashTotals.profit);assert.equal(r.accrual.profit,s.totals.profit);
 const expenses=Object.fromEntries(r.expenseRows.map(x=>[x.label,x.amount]));assert.equal(expenses['الكهرباء'],70);assert.equal(expenses['المياه'],30);assert.equal(expenses['الإيجار'],100);assert.equal(expenses['الرواتب والأجور'],80);
 assert.equal(r.cash.expenses,280);assert.equal(r.cash.revenue,400);assert.equal(r.cash.profit,120);assert.equal(r.accrual.revenue,1020);assert.equal(r.accrual.profit,740);
 assert.deepEqual(d,before);
});
test('student report renders all fee categories, authoritative account balance and escapes source strings',()=>{
 const d=Y.fixture();const invoice=d.invoices[0];invoice.items=[{feeType:'tuition',name:'<script>synthetic</script>',unitPrice:600},{feeType:'uniform',unitPrice:200},{feeType:'transport',unitPrice:100},{type:'book',unitPrice:100}];
 const m={...P.studentAccount(d,invoice.studentId,1,period),list:[invoice]};
 const file=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/reports-center-v56.js'),'utf8'),start=file.indexOf('function money592('),end=file.indexOf('function detailedStudentReport(',start);
 let allowed=true;const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),ctx=vm.createContext({w:{SchoolAccountingV56Core:A},D:()=>d,num:v=>Number(v)||0,esc,financialView497:()=>allowed,table:(headers,rows)=>headers.join('|')+' '+rows.map(r=>r.join('|')).join(' ')});
 vm.runInContext(file.slice(start,end),ctx);const html=ctx.studentFinanceDetail592(m);for(const name of ['رسوم الدراسة','رسوم الزي المدرسي','رسوم النقل','رسوم الكتب','صافي الفواتير','الرصيد النهائي','400 YER','600 YER'])assert(html.includes(name),name);assert(!html.includes('<script>synthetic</script>'));allowed=false;assert.equal(ctx.studentFinanceDetail592(m),'');
});
test('comprehensive report UI uses both ledger bases and nonadditive margins',()=>{
 const d=Y.fixture(),s=A.statements(d,period),file=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/reports-center-v56.js'),'utf8'),start=file.indexOf('function money592('),end=file.indexOf('function detailedStudentReport(',start),ctx=vm.createContext({w:{SchoolAccountingV56Core:A},D:()=>d,num:v=>Number(v)||0,esc:v=>String(v??''),financialView497:()=>true,financialReportDb:()=>d,state:period,table:(headers,rows)=>headers.join('|')+' '+rows.map(r=>r.join('|')).join(' ')});
 vm.runInContext(file.slice(start,end),ctx);const html=ctx.profitDetailMarkup592(s);for(const x of ['الكشف المالي الشامل','الاستحقاق المحاسبي','النقدي التشغيلي','ربح الكتب','هامش تفصيل الزي','خصم الغياب','1,000 YER','400 YER'])assert(html.includes(x),x);
});

test('shared 4102 uniform income is separated from verified physical book profit without changing ledgers',()=>{
 const d=Y.fixture(),u=d.users[0];d.invoices=[];d.financialVouchers=[];d.payments=[];d.expenses=[];d.v12.journalEntries=[];d.v12.journalLines=[];
 const invoice={id:'BOOK-UNIFORM592',number:'BOOK-UNIFORM592',studentId:'S1',classId:'C1',yearId:1,date:'2026-11-01',currency:'YER',status:'posted',total:900,discount:100,paid:0,items:[{type:'book',quantity:2,unitPrice:200,unitCost:100,costKnown:true,revenueAccountId:'4102-BOOKS'},{type:'fee',feeType:'uniform',quantity:1,unitPrice:600,revenueAccountId:'4102-BOOKS'}]};
 d.invoices.push(invoice);F.postInvoiceJournal(d,u,invoice);
 const before=copy(d),r=A.profitDetail592(d,period);assert.equal(r.bookMargin.verified,true,r.bookMargin.reasons.join(';'));assert.equal(r.bookMargin.bookSales,360);assert.equal(r.bookMargin.bookCostOfSales,200);assert.equal(r.bookMargin.bookProfit,160);assert.equal(r.accrual.revenue,900);assert.deepEqual(d,before);
 const line=d.v12.journalLines.find(l=>l.accountId==='4102-BOOKS');line.credit+=10;
 assert.equal(A.profitDetail592(d,period).bookMargin.verified,false);
});
