'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../../Resources/Raw/erp-core.js');
const fixture=()=>({settings:{academicYearId:'Y1'},years:[{id:'Y1',start:'2026-09-01',end:'2027-08-31'},{id:'Y0',start:'2025-09-01',end:'2026-08-31'}],students:[{id:'S1',name:'طالب تجريبي'}],feePlans:[],invoices:[]});
const fee=(extra={})=>({type:'fee',feePlanId:'F1',name:'رسوم الدراسة',feeType:'tuition',serviceCode:'tuition',term:'الفصل الأول',quantity:1,unitPrice:100,...extra});
const request=(extra={})=>({studentId:'S1',classId:'C1',yearId:'Y1',date:'2026-10-01',term:'الفصل الأول',...extra});
const invoice=(extra={})=>({id:'I1',number:'INV-SYN-1',studentId:'S1',classId:'C1',yearId:'Y1',date:'2026-10-01',term:'الفصل الأول',status:'posted',total:100,paid:0,items:[fee()],...extra});
function match(d,line=fee(),input=request(),exclude=''){return E.studentFeeAvailability736(d,input,exclude).find(line);}

test('issued tuition stays billed whether unpaid, partly paid or fully paid; reads do not mutate the ledger',()=>{
 for(const paid of [0,30,100]){const d=fixture();d.invoices.push(invoice({paid}));const before=JSON.stringify(d);assert.equal(match(d).id,'I1');assert.equal(JSON.stringify(d),before);}
});
test('the second term remains eligible after a first-term invoice; annual invoices overlap either term',()=>{
 const d=fixture();d.invoices.push(invoice());assert.equal(match(d,fee({term:'الفصل الثاني'}),request({term:'الفصل الثاني'})),null);
 assert.equal(match(d,fee({term:'السنة كاملة'}),request({term:'السنة كاملة'})).id,'I1');
 d.invoices[0].items[0].term='السنة كاملة';for(const term of ['الفصل الأول','الفصل الثاني','السنة كاملة'])assert.equal(match(d,fee({term}),request({term})).id,'I1');
});
test('mixed invoices use each fee line period instead of treating the header as a full-year charge',()=>{
 const d=fixture();d.invoices.push(invoice({term:'السنة كاملة'}));assert.equal(match(d,fee({term:'الفصل الثاني'}),request({term:'الفصل الثاني'})),null);
});
test('different students and academic years never hide each other; class transfer does not duplicate the same debt',()=>{
 const d=fixture();d.invoices.push(invoice());assert.equal(match(d,fee(),request({studentId:'S2'})),null);assert.equal(match(d,fee(),request({yearId:'Y0'})),null);assert.equal(match(d,fee(),request({classId:'C2'})).id,'I1');
});
test('legacy invoice year is derived from its date before considering the current school year',()=>{
 const d=fixture();d.invoices.push(invoice({yearId:undefined,date:'2025-10-01'}));assert.equal(match(d),null);assert.equal(match(d,fee(),request({yearId:'Y0'})).id,'I1');
});
test('cancelled, voided and fully returned invoices release their fees without deleting any history',()=>{
 for(const extra of [{cancelled:true,status:'cancelled'},{cancelledAt:'2026-10-02'},{status:'voided'},{status:'reversed'},{voidedAt:'2026-10-02'},{deletedAt:'2026-10-02'},{returnId:'SR-SYN-1',cancelled:true}]){
  const d=fixture();d.invoices.push(invoice(extra));const before=JSON.stringify(d);assert.equal(match(d),null);assert.equal(JSON.stringify(d),before);
 }
});
test('a partial transport credit or refund never allows reissuing the full original charge',()=>{
 const d=fixture(),line=fee({name:'رسوم النقل',feeType:'transport',serviceCode:'transport',isTransport:true});d.invoices.push(invoice({items:[line],paid:40}));d.studentInvoiceReturns=[{id:'TR-CREDIT-SYN',invoiceId:'I1',source:'transport292',total:20,status:'posted'}];d.financialVouchers=[{id:'REF-SYN',type:'payment',invoiceId:'I1',amount:20,status:'posted'}];assert.equal(match(d,line).id,'I1');
});
test('editing an invoice excludes only that invoice; another existing invoice is still checked',()=>{
 const d=fixture();d.invoices.push(invoice());assert.equal(match(d,fee(),request(),'I1'),null);d.invoices.push(invoice({id:'I2'}));assert.equal(match(d,fee(),request(),'I1').id,'I2');
});
test('uniform policy fee is once per academic year, even after policy rename or class transfer',()=>{
 const d=fixture();d.invoices.push(invoice({items:[fee({name:'زي المدرسة القديم',feeType:'uniform',serviceCode:'uniform571:OLD',term:'الفصل الأول'})]}));assert.equal(match(d,fee({feePlanId:'F-NEW',name:'طقم المدرسة',feeType:'uniform',serviceCode:'uniform571:NEW',term:'الفصل الثاني'}),request({term:'الفصل الثاني',classId:'C2'})).id,'I1');
});
test('name-only legacy uniform fees are recognized while independent stock sales keep their own purchase semantics',()=>{
 const d=fixture();d.invoices.push(invoice({items:[{type:'fee',name:'رسوم الزي المدرسي',term:'السنة كاملة'}]}));assert.equal(match(d,fee({feeType:'uniform',serviceCode:'uniform571:POLICY'})).id,'I1');d.invoices[0].items=[{type:'inventory',catalogUniform710:true,itemId:'U1',name:'قميص',quantity:1,unitPrice:100}];assert.equal(match(d,fee({feeType:'uniform',serviceCode:'uniform571:POLICY'})),null);
});
test('transport spelling and route changes cannot duplicate a subscription; adjustments remain separate',()=>{
 const d=fixture(),old=fee({feePlanId:'',name:'رسوم النقل المدرسي - المسار القديم',isTransport:true,feeType:'transport',serviceCode:'transport'});d.invoices.push(invoice({items:[old]}));const base=fee({feePlanId:'',name:'رسوم المواصلات',isTransport:true,feeType:'transport',serviceCode:'transport'});assert.equal(match(d,base).id,'I1');assert.equal(match(d,{...base,name:'فرق رسوم نقل - المسار الجديد',feeType:'transportAdjustment',serviceCode:'transport-adjustment'}),null);
});
test('monthly transport keeps distinct months eligible, with the same month blocked',()=>{
 const d=fixture();d.settings.transportManagement292={billingCycle:'monthly'};const line=fee({feePlanId:'',name:'رسوم النقل',feeType:'transport',serviceCode:'transport',isTransport:true});d.invoices.push(invoice({items:[{...line,servicePeriod695:{from:'2026-10-01',to:'2026-10-31'}}]}));assert.equal(match(d,line,request({date:'2026-10-28'})).id,'I1');assert.equal(match(d,line,request({date:'2026-11-01'})),null);
});
test('switching transport policy never reinterprets an existing annual or monthly service snapshot',()=>{
 const d=fixture(),line=fee({feePlanId:'',name:'رسوم النقل',feeType:'transport',serviceCode:'transport',isTransport:true,term:'السنة كاملة'});d.settings.transportManagement292={billingCycle:'monthly'};d.invoices.push(invoice({date:'2026-09-01',term:'السنة كاملة',items:[line]}));assert.equal(match(d,line,request({date:'2026-10-01'})).id,'I1','legacy annual charge covers October under new monthly settings');
 d.invoices[0].items[0]={...line,servicePeriod695:{from:'2026-09-01',to:'2027-08-31'}};assert.equal(match(d,line,request({date:'2026-10-01'})).id,'I1');
 d.invoices[0].items[0].servicePeriod695={from:'2026-09-01',to:'2026-09-30'};assert.equal(match(d,line,request({date:'2026-10-01'})),null);
 d.settings.transportManagement292.billingCycle='annual';assert.equal(match(d,line,request({date:'2026-10-01'})).id,'I1','new annual charge overlaps a previously billed month and needs a deliberate adjustment');
});
test('actual transport invoice creation freezes its service range and replay accepts the original monthly invoice',()=>{
 const {fixture:actual}=require('../Update708/uniform-fixture.cjs'),h=actual(),d=h.db;h.ctx.SchoolRecordIds302=require('../../Resources/Raw/record-ids302.js');d.settings.transportManagement292={billingCycle:'monthly'};d.buses=[{id:'BUS736',name:'حافلة تجريبية',active:true,capacity:30}];d.routes=[{id:'ROUTE736',name:'مسار تجريبي',busId:'BUS736',fee:100,active:true}];
 const before=h.copy(d),make=(id,date)=>h.E.invoice(d,h.actor,{id,classId:'C1',studentId:'S1',date,term:'السنة كاملة',items:[{type:'fee',name:'رسوم النقل',feeType:'transport',serviceCode:'transport',isTransport:true,busId:'BUS736',routeId:'ROUTE736',quantity:1,unitPrice:100}]});
 const first=make('INV-TRANSPORT736-OCT','2026-10-01');assert.deepEqual(h.copy(first.items[0].servicePeriod695),{from:'2026-10-01',to:'2026-10-31'});h.F.postInvoiceJournal(d,h.actor,first);h.h.validate(h.h.packet(before,d));
 assert.throws(()=>make('INV-TRANSPORT736-DUP','2026-10-20'),error=>error.code==='DUPLICATE_STUDENT_FEE');const next=make('INV-TRANSPORT736-NOV','2026-11-01');assert.deepEqual(h.copy(next.items[0].servicePeriod695),{from:'2026-11-01',to:'2026-11-30'});
});
test('a renamed fee matches its stable definition ID; different service definitions remain available',()=>{
 const d=fixture();d.invoices.push(invoice({items:[fee({feeType:'service',serviceCode:'service-lab',name:'الخدمة القديمة'})]}));assert.equal(match(d,fee({name:'الخدمة الجديدة',serviceCode:'service-lab',feeType:'service'})).id,'I1');assert.equal(match(d,fee({feePlanId:'F2',name:'خدمة إضافية',serviceCode:'service-trip',feeType:'service'})),null);
});
test('legacy description-only invoices participate without inventing new financial records',()=>{
 const d=fixture();d.invoices.push(invoice({items:[],description:'رسوم الدراسة، رسوم التسجيل'}));assert.equal(match(d).id,'I1');assert.equal(match(d,fee({feePlanId:'REG',name:'رسوم التسجيل',feeType:'registration',serviceCode:'registration'})).id,'I1');
});
test('posting guard rejects stale duplicate selection before any new invoice or journal is persisted',()=>{
 const {fixture:actual}=require('../Sync445/year-fixture.cjs'),d=actual(),before=JSON.stringify(d);
 assert.throws(()=>E.invoice(d,d.users[0],{id:'DUP-736',classId:'C1',studentId:'S1',term:'السنة كاملة',date:'2026-10-25',items:[{type:'fee',feePlanId:'FP1',quantity:1,unitPrice:1000}]}),error=>error.code==='DUPLICATE_STUDENT_FEE');
 assert.equal(JSON.stringify(d),before);
});
test('guard permits a distinct term and distinct remaining fee, while rejecting duplicates inside one invoice',()=>{
 const d=fixture();d.invoices.push(invoice());assert.doesNotThrow(()=>E.assertUniqueFeeItems(d,request({term:'الفصل الثاني'}),[fee({term:'الفصل الثاني'})]));assert.doesNotThrow(()=>E.assertUniqueFeeItems(d,request(),[fee({feePlanId:'REG',name:'رسوم التسجيل',feeType:'registration',serviceCode:'registration'})]));assert.throws(()=>E.assertUniqueFeeItems(d,request(),[fee({term:'الفصل الثاني'}),fee({term:'الفصل الثاني'})]),error=>error.code==='DUPLICATE_INVOICE_ITEM');
});
