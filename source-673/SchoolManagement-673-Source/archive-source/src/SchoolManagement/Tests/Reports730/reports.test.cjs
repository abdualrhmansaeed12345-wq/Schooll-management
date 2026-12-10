'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {reportHost}=require('../Reports709/fixture.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw'),ERP=require(path.join(raw,'erp-core.js')),Structure=require(path.join(raw,'academic-structure292-core.js'));
function layoutHost(db){const d={getElementById(){return null;},createElement(){return {};},head:{appendChild(){}},addEventListener(){}};const w={db,currentUser:{id:'ADMIN730',role:'admin',active:true},SchoolErpCore:ERP,SchoolAcademicStructure292Core:Structure};vm.runInNewContext(fs.readFileSync(path.join(raw,'school-layouts.js'),'utf8'),{window:w,document:d});return w.SchoolLayouts;}
function expenseHost(){const h=reportHost();Object.assign(h.center.centerState,{yearId:1,from:'2026-09-01',to:'2026-12-31',branchId:'B1',classId:'',studentId:''});h.db.financialVouchers=[];h.db.expenses=[];return h;}
function voucher(id,amount=100,more={}){return {id,number:'PV-'+id,type:'payment',amount,currency:'YER',yearId:1,branchId:'B1',accountId:'CASH1',date:'2026-10-03',status:'posted',...more};}

test('print class choices show current-year IDs once and distinguish equal names across branches and sections without mutation',()=>{
 const db={settings:{academicYearId:'NOW'},years:[{id:'NOW'},{id:'OLD'}],classes:[{id:'legacy',name:'الأول',active:true},{id:'current',name:'الأول',copiedFromClassId:'legacy',yearId:'NOW',branchId:'B1',section:'أ'},{id:'otherBranch',name:'الأول',yearId:'NOW',branchId:'B2',section:'أ'},{id:'otherSection',name:'الأول',yearId:'NOW',branchId:'B1',section:'ب'},{id:'old',name:'الأول',yearId:'OLD',active:true},{id:'deleted',name:'ملغى',yearId:'NOW',deletedAt:'2026-01-01'},{id:'current',name:'الأول',yearId:'NOW'}],enrollments:[],classCurricula:[],v12:{branches250:[{id:'B1',name:'الفرع الأول'},{id:'B2',name:'الفرع الثاني'}]}};
 const before=JSON.stringify(db),actual=layoutHost(db).classChoices730();
 assert.deepEqual(new Set(actual.map(x=>x.id)),new Set(['current','otherBranch','otherSection']));assert.equal(new Set(actual.map(x=>x.label730)).size,3);assert.equal(actual.length,3);assert.equal(JSON.stringify(db),before);assert.ok(actual.find(x=>x.id==='otherBranch').label730.includes('الفرع الثاني'));assert.deepEqual(Array.from(layoutHost(db).classChoices730(db,'OLD'),x=>x.id),['old']);
});

test('expense report counts each voucher once, retains unlinked legacy expenses and totals distinct currencies',()=>{
 const h=expenseHost(),v=voucher('V1',100.1);h.db.financialVouchers=[v,voucher('V2',20.2),voucher('USD',7,{currency:'USD'}),voucher('CANCELLED',999,{status:'cancelled'}),voucher('VOIDED',999,{status:'voided'}),voucher('CANCELED-FLAG',999,{cancelled:true}),voucher('OLD',888,{yearId:'Y0'}),voucher('OTHER-BRANCH',777,{branchId:'B2'})];h.db.expenses=[{...v,id:'E-V1',voucherId:'V1'},{...voucher('CANCELLED',999,{status:'posted'}),id:'E-CANCELLED',voucherId:'CANCELLED'},voucher('LEGACY',3.3)];
 const before=JSON.stringify(h.db),data=h.center.reportData('expensesAll');assert.equal(data.rows.length,4);assert.deepEqual(Array.from(data.summaryRows,row=>[row[2],row[3]]),[['123.6','YER'],['7','USD']]);assert.match(data.rows[0].at(-1),/data-r292-expense-voucher="V1"/);assert.match(data.rows.at(-1).at(-1),/دون سند مرتبط/);assert.equal(JSON.stringify(h.db),before);
 h.db.financialVouchers[0].amount=200.1;assert.equal(h.center.reportData('expensesAll').summaryRows[0][2],'223.6');
});

test('expense totals cover all matching rows on every page and in print, while voucher navigation rechecks scope and permissions',()=>{
 const h=expenseHost();h.db.financialVouchers=Array.from({length:105},(_,i)=>voucher('V'+i,1));h.center.centerState.pageSize=20;const opened=[];h.w.SchoolFinance={viewVoucher:id=>opened.push(id)};h.center.open('expensesAll');assert.match(h.content.innerHTML,/<tfoot[^>]*>[\s\S]*105/);assert.equal((h.content.innerHTML.match(/data-r292-expense-voucher=/g)||[]).length,20);h.click('[data-r292-print]');assert.match(h.logs.printed.at(-1).html,/إجمالي المصروفات/);assert.match(h.logs.printed.at(-1).html,/>105</);assert.match(h.logs.printed.at(-1).html,/PV-V104/);assert.doesNotMatch(h.logs.printed.at(-1).html,/فتح السند/);
 h.center.openExpenseVoucher730('V42');assert.deepEqual(opened,['V42']);h.db.financialVouchers[42].branchId='B2';assert.throws(()=>h.center.openExpenseVoucher730('V42'),/خارج نطاق/);h.user.isFullAdmin=false;h.user.role='accountant';h.permissions({finance:{view:false}});assert.throws(()=>h.center.openExpenseVoucher730('V1'),/صلاحيات/);assert.deepEqual(opened,['V42']);
});

test('large expense report indexes account lookup once and avoids unrelated student and audit histories',()=>{
 const h=expenseHost();h.center.centerState.branchId='';h.db.financialVouchers=Array.from({length:4000},(_,i)=>voucher('L'+i,1,{accountId:'A'+i%80}));h.db.financialAccounts=Array.from({length:80},(_,i)=>({id:'A'+i,name:'Account '+i,currency:'YER'}));let reads=0;h.db.financialAccounts=new Proxy(h.db.financialAccounts,{get(t,k,r){if(/^\d+$/.test(String(k)))reads++;return Reflect.get(t,k,r);}});for(const key of ['students','enrollments','grades','attendance'])Object.defineProperty(h.db,key,{get(){throw Error('unrelated history '+key);},configurable:true});Object.defineProperty(h.db.v12,'operationLedger',{get(){throw Error('unrelated audit history');},configurable:true});
 const result=h.center.reportData('expensesAll');assert.equal(result.rows.length,4000);assert.equal(result.summaryRows[0][2],'4,000');assert.ok(reads<=160,'account reads: '+reads);
});

test('transport settings and vehicle tabs do not calculate global dashboard/alerts; dashboard computes each once',()=>{
 const db={settings:{academicYearId:'Y'},years:[{id:'Y'}],v12:{},routes:[],buses:[],staff:[],users:[],routeStops292:[],vehicleDocuments292:[]},calls={dashboard:0,issues:0},content={innerHTML:''};
 const Core={init(){},admin:()=>true,same:(a,b)=>String(a)===String(b),active:x=>!!x,rows:(d,k)=>k.includes('.')?d.v12[k.split('.')[1]]||[]:d[k]||[],policy:()=>({enabled:true}),permission:()=>true,inScope:()=>true,dashboard(){calls.dashboard++;return{};},controlIssues(){calls.issues++;return[];}};
 const w={db,currentUser:{id:'A',isFullAdmin:true},SchoolTransportManagement292Core:Core},d={readyState:'loading',getElementById:id=>id==='content'?content:null,addEventListener(){}};
 vm.runInNewContext(fs.readFileSync(path.join(raw,'transport-management292.js'),'utf8'),{window:w,document:d});const api=w.SchoolTransportManagement292;
 for(const tab of ['settings','vehicles','settings']){api.state.tab=tab;api.render();assert.match(content.innerHTML,/data-tm292-section/);}assert.deepEqual(calls,{dashboard:0,issues:0});api.state.tab='dashboard';api.render();assert.deepEqual(calls,{dashboard:1,issues:1});
});

test('expense report reuses historical voucher links without merging unrelated payments with the same number',()=>{
 const h=expenseHost(),original=voucher('V1',100),cancelled=voucher('CANCELLED',25,{status:'cancelled'}),zeroId=voucher(0,5);
 h.db.financialVouchers=[original,cancelled,zeroId];
 h.db.expenses=[{...original,id:'E-MIRROR'}, {...cancelled,id:'E-OLD-CANCELLED',status:'posted'}, {...zeroId,id:'E-ZERO',voucherId:0}, {...original,id:'E-OTHER-ACCOUNT',accountId:'BANK1'}, {...original,id:'E-OTHER-DATE',date:'2026-10-04'}, {...original,id:'E-ARABIC-CANCELLED',number:'OLD-CANCELLED',status:'ملغي'}];
 const before=JSON.stringify(h.db),data=h.center.reportData('expensesAll');
 assert.equal(data.rows.length,4);assert.equal(data.summaryRows[0][2],'305');assert.equal(data.rows.filter(row=>row.at(-1).includes('دون سند مرتبط')).length,2);assert.equal(JSON.stringify(h.db),before);
});

test('expense Excel and CSV export include every filtered row and per-currency totals with no voucher buttons',async()=>{
 const h=expenseHost();h.db.financialVouchers=Array.from({length:105},(_,i)=>voucher('EXPORT'+i,1));h.db.financialVouchers.push(voucher('USD-EXPORT',2.5,{currency:'USD'}));h.center.centerState.pageSize=20;h.center.open('expensesAll');
 h.click('[data-r292-excel]');const excel=await h.logs.blobs.at(-1).text();assert.match(excel,/PV-EXPORT104/);assert.match(excel,/إجمالي المصروفات/);assert.match(excel,/>105</);assert.match(excel,/>2.5</);assert.doesNotMatch(excel,/فتح السند|data-r292-expense-voucher/);
 h.click('[data-r292-csv]');const csv=await h.logs.blobs.at(-1).text();assert.match(csv,/PV-EXPORT104/);assert.match(csv,/"إجمالي المصروفات","105 سجل","105","YER"/);assert.match(csv,/"إجمالي المصروفات","1 سجل","2.5","USD"/);assert.doesNotMatch(csv,/فتح السند|data-r292-expense-voucher/);assert.equal(csv.trim().split('\r\n').length,109);
});
