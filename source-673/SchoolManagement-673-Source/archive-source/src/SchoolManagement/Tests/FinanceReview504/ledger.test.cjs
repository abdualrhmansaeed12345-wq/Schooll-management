'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const H=require('../Sync445/financial-management-fixture.cjs'),C=require('../FinanceCorrection490/cases.cjs'),L=require('../../Resources/Raw/ledger250-core.js');
const baseline=require('../Release764/references.cjs').reference('artifacts/FinanceReview504/Before/Resources/Raw/ledger250-core.js','ledger442'),old=fs.existsSync(baseline)?fs.readFileSync(baseline,'utf8'):null;
for(const name of ['lower','increase','bank','fx','allocation','purchase','multiple','chain','cancel'])test('indexed '+name+' preserves every existing journal; only missing book costs are derived',{skip:old?false:'Original 504 before-source artifact is not present; historical comparison cannot run'},()=>{
 const d=C.build(name).after,env=H.environment();vm.runInContext(old,env.context);const before=env.context.SchoolLedger250.book(C.copy(d)),after=L.book(C.copy(d)),originalIds=new Set(before.entries.map(e=>e.id)),extra=after.entries.filter(e=>!originalIds.has(e.id));assert.deepEqual(C.copy(after.entries.filter(e=>originalIds.has(e.id))),C.copy(before.entries));
 for(const entry of extra){assert(entry.virtual&&['bookCost','bookCost-reversal'].includes(entry.sourceType));assert(d.invoices.some(i=>String(i.id)===String(entry.sourceId)&&(i.items||[]).some(l=>l.type==='book'&&l.costKnown===true)));assert.equal(entry.lines.reduce((n,l)=>n+Number(l.debit)-Number(l.credit),0),0);}
});
test('allocated receipts validate against each invoice, without a false missing-payment warning',()=>{const d=C.build('allocation').after;assert(!L.book(d).diagnostics.some(x=>x.startsWith('مدفوع الفاتورة')));});
test('applied credit contributes only to the matching target and cancelled credit does not hide a mismatch',()=>{
 const env=H.environment(),{data:d}=H.sample(env);d.invoices[0].paid=4;d.v12.studentCreditApplications326=[{id:'CREDIT',targetInvoiceId:'I1',amount:4,status:'posted'},{id:'OTHER',targetInvoiceId:'OTHER',amount:200,status:'posted'}];assert(!L.book(d).diagnostics.some(x=>x.startsWith('مدفوع الفاتورة')));d.v12.studentCreditApplications326[0].status='cancelled';assert(L.book(d).diagnostics.some(x=>x.startsWith('مدفوع الفاتورة')));
});
