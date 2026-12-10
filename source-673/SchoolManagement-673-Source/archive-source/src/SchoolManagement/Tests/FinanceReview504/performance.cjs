'use strict';
const fs=require('fs'),assert=require('assert/strict'),A=require('../../Resources/Raw/accounting-v56-core.js'),H=require('../Sync445/financial-management-fixture.cjs');
const e=H.environment(),{data:d}=H.sample(e),count=3000;d.invoices=[];d.financialVouchers=[];d.payments=[];
for(let i=0;i<count;i++){d.invoices.push({id:'I'+i,number:'QA-'+i,yearId:'Y1',date:'2026-10-25',total:100,paid:50,status:'posted'});d.financialVouchers.push({id:'V'+i,type:'receipt',invoiceId:'I'+i,studentId:'S1',date:'2026-10-25',yearId:'Y1',accountId:'CASH',amount:50,currency:'YER',journalSourceId:'P'+i,journalSourceType:'payment'});d.payments.push({id:'P'+i,voucherId:'V'+i,invoiceId:'I'+i,date:'2026-10-25',amount:50,accountId:'CASH'});}
const history=JSON.stringify(d),start=performance.now(),s=A.statements(d,{to:'2026-12-31'}),milliseconds=performance.now()-start;
assert.equal(s.totalAssets,302000);assert.equal(s.totals.revenue,300000);assert.equal(s.difference,0);assert.equal(JSON.stringify(d),history);
const report={syntheticOnly:true,count,milliseconds,assets:s.totalAssets,revenue:s.totals.revenue,diagnostics:s.diagnostics.length};fs.writeFileSync('artifacts/FinanceReview504/PERFORMANCE504_FINAL.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
