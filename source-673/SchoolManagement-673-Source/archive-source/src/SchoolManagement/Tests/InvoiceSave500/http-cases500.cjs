'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),Q=require('../Sync445/year-fixture.cjs');
module.exports=async h=>{
 await h.scenario('student-invoice-and-receipt500','finance',async row=>{
  const before=Q.fixture(),auth=await h.imported(before,h.school().replace(/0/g,'Q').replace(/1/g,'R'),'ADM'),after=structuredClone(before),u=after.users.find(x=>x.id==='ADM');
  const invoice=Q.E.invoice(after,u,{id:'INVOICE-SYNTHETIC500',number:'QA500',studentId:'S2',classId:'C1',date:'2026-11-07',term:'الفصل الأول',items:[{type:'fee',feePlanId:'FP1',quantity:1,unitPrice:1000}]});
  Q.F.postInvoiceJournal(after,u,invoice);const voucher=Q.F.post(after,u,{id:'RECEIPT-SYNTHETIC500',number:'R500',type:'receipt',invoiceId:invoice.id,studentId:'S2',date:'2026-11-07',method:'cash',accountId:'CASH1',amount:400,currency:'YER',exchangeRate:1});
  const changes=h.D.diff(before,after),ops=h.wires(changes,1),original=JSON.stringify(ops),timings=[];
  for(const op of ops){const start=performance.now(),out=await h.post({...auth.a,action:'sync_push',operations:[op]});h.check(out.ok&&!out.rejectedOperations?.length,'Canonical invoice and receipt accepted');timings.push(Math.round(performance.now()-start));}
  const status=await h.post({...auth.a,action:'sync_status',operationIds:ops.map(o=>o.operationId)});h.check(status.ok&&ops.every(o=>status.operations?.some(r=>r.operationId===o.operationId&&r.payloadHash===o.payloadHash&&r.phase==='Applied')),'Exact financial payloads receive final durable ACKs');
  let revision=1,replica=structuredClone(before);for(let i=0;i<20;i++){const out=await h.post({...auth.b,action:'sync_pull',after:revision});h.check(out.ok&&out.deltaFrom===revision,'Second device receives contiguous financial changes');replica=h.D.apply(replica,out.changes);revision=out.revision;if(!out.hasMore)break;assert(i<19);}
  const receivedDiff=h.D.diff(after,replica);fs.writeFileSync(path.join(h.area,'replica-diff500.json'),JSON.stringify(receivedDiff,null,2));
  h.check(receivedDiff.length===0,'Second device has the exact invoice, balances and journal');
  const metrics=d=>{const paymentIds=d.payments.filter(p=>p.voucherId===voucher.id).map(p=>p.id),entries=d.v12.journalEntries.filter(j=>j.sourceType==='invoice'&&j.sourceId===invoice.id||j.sourceType==='payment'&&paymentIds.includes(j.sourceId)),ids=new Set(entries.map(j=>j.id)),lines=d.v12.journalLines.filter(l=>ids.has(l.journalId));return{invoices:d.invoices.filter(i=>i.id===invoice.id).length,vouchers:d.financialVouchers.filter(v=>v.id===voucher.id).length,entries:entries.length,debit:lines.reduce((s,l)=>s+Number(l.debit||0),0),credit:lines.reduce((s,l)=>s+Number(l.credit||0),0),paid:d.invoices.find(i=>i.id===invoice.id).paid};};
  const measured=metrics(replica);h.check(measured.invoices===1&&measured.vouchers===1&&measured.entries===2&&measured.debit===measured.credit&&measured.paid===400,'One invoice and receipt produce two balanced journals');
  const replay=await h.post({...auth.a,action:'sync_push',operations:ops});h.check(replay.ok&&!replay.rejectedOperations?.length&&replay.serverRevision===revision,'Retry never increases revision or repeats a financial effect');
  const tail=await h.post({...auth.b,action:'sync_pull',after:revision});h.check(tail.ok&&tail.changes.length===0&&tail.revision===revision,'Retry leaves the second device unchanged');h.check(JSON.stringify(ops)===original,'Original operation identities and hashes remain unchanged');
  fs.writeFileSync(path.join(h.area,'financial-storage500.json'),JSON.stringify({syntheticOnly:true,schoolId:auth.schoolId,endpoint:h.api,before,after,operations:ops,receipts:status.operations}));row.metrics=measured;row.pushMs=timings;h.save();
 });
};
