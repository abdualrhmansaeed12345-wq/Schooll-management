'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../../Resources/Raw/accounting-v56-core.js'),Y=require('../Sync445/year-fixture.cjs'),H=require('../../Resources/Raw/academic-history292-core.js'),D=require('../../Resources/Raw/operation-delta250.js');
const input={invoiceId:'I445',serviceStart:'2026-09-01',serviceEnd:'2026-10-31',withdrawalDate:'2026-09-30',date:'2026-11-01'};
function fixture(){const d=Y.fixture();d.students[0].status='withdrawn';d.students[0].active=false;d.enrollments[0].active=false;d.enrollments[0].status='withdrawn';return d;}
test('withdrawal credits unprovided tuition only and preserves paid vouchers, enrollment and academic history',()=>{
 const d=fixture(),before=structuredClone(d),preview=A.withdrawalPreview524(d,input);assert.equal(preview.attendedDays,30);assert.equal(preview.totalDays,61);assert.equal(preview.credit,508.20);
 A.postWithdrawal524(d,d.users[0],input);assert.deepEqual(d.invoices,before.invoices);assert.deepEqual(d.financialVouchers,before.financialVouchers);assert.deepEqual(d.enrollments,before.enrollments);assert.deepEqual(d.grades,before.grades);
 const s=A.statements(d,{to:'2026-12-31'});assert.equal(s.totals.revenue,491.8);assert.equal(s.cashTotals.revenue,400);assert.equal(s.position.receivables,91.8);assert.equal(s.difference,0);assert.equal(s.totals.revenue+s.totals.otherRevenue,491.8);
 const adjustment=require('../../Resources/Raw/financial-year326-core.js').studentAdjustments(d).find(x=>x.studentId==='S1');assert.equal(adjustment.amount,508.2);assert.equal(adjustment.side,'credit');
 assert.throws(()=>A.postWithdrawal524(d,d.users[0],input),/تسوية سابقة/);assert.equal(d.v12.journalEntries.length,before.v12.journalEntries.length+1);
 const view=H.build(d,'S1',{user:d.users[0]});assert(view.years.length);assert(H.documentHtml(d,view).includes('Synthetic pupil1'));
});
test('books and registration are not silently included; invoice discounts reduce refundable tuition',()=>{
 const d=fixture(),i=d.invoices[0];i.items=[{type:'fee',feeType:'tuition',quantity:1,unitPrice:1000},{type:'fee',feeType:'registration',quantity:1,unitPrice:200},{type:'book',quantity:1,unitPrice:300}];i.amount=1500;i.discount=150;i.total=1350;
 assert.equal(A.withdrawalPreview524(d,{...input,withdrawalDate:'2026-08-31'}).credit,900);
 assert.equal(A.withdrawalPreview524(d,{...input,withdrawalDate:'2026-11-01'}).credit,0);
});
test('old unclassified tuition needs an explicit reviewed amount and invalid dates/money never save',()=>{
 const d=fixture();delete d.invoices[0].items[0].feeType;assert.equal(A.withdrawalPreview524(d,input).tuitionKnown,false);assert.throws(()=>A.postWithdrawal524(d,d.users[0],input),/الفاتورة قديمة/);
 for(const patch of [{tuitionAmount:'Infinity'},{tuitionAmount:-1},{tuitionAmount:1001},{withdrawalDate:'2026-02-30'},{serviceEnd:'2026-08-01'},{date:'2026-08-01',tuitionAmount:1000}]){const before=JSON.stringify(d);assert.throws(()=>A.postWithdrawal524(d,d.users[0],{...input,...patch}));assert.equal(JSON.stringify(d),before);}
});
test('closed years, active pupils and unauthorized operators cannot post withdrawal credits',()=>{
 for(const mutate of [d=>d.years[0].closed=true,d=>d.students[0].status='active',d=>Object.assign(d.users[0],{role:'teacher',isFullAdmin:false})]){const d=fixture();mutate(d);const before=JSON.stringify(d);assert.throws(()=>A.postWithdrawal524(d,d.users[0],input));assert.equal(JSON.stringify(d),before);}
});
test('graduated and withdrawn student transcripts span earlier closed years without reactivating them',()=>{
 for(const status of ['graduated','withdrawn','archived']){const d=fixture();d.students[0].status=status;d.settings.academicYearId=2;d.years[0].closed=true;const before=JSON.stringify(d),model=H.build(d,'S1',{user:d.users[0]});assert(model.years.some(y=>String(y.id)==='1'));assert(model.years.flatMap(y=>y.classes).every(c=>c.readOnly));assert(H.documentHtml(d,model).includes('Synthetic pupil1'));assert.equal(JSON.stringify(d),before);}
 assert.throws(()=>H.documentHtml({}, {student:{id:'PRIVATE'},canView:false,years:[]}),/صلاحية/);
});
test('withdrawal uses the exact server rule bundle and rejects an unbalanced client credit',()=>{
 const before=fixture(),after=structuredClone(before);A.postWithdrawal524(after,after.users[0],input);const local=require('../../Resources/Raw/local-validation512-core.js').create({delta:D,rules:require('../../Resources/Raw/local-business-rules512.js')});
 assert.equal(local.assertTransition(before,after,before.users[0]).ok,true);
 const changed=structuredClone(after),line=changed.v12.journalLines.find(l=>l.journalId===after.v12.journalEntries[0].id&&l.accountId==='1103-AR');line.credit+=1;assert.throws(()=>local.assertTransition(before,changed,before.users[0]),e=>e.code==='LOCAL_BUSINESS_RULE_REJECTED');
});
module.exports={fixture,input};
