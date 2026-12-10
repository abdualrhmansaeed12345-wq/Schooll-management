/* An immutable command is replayed before any recurring or monetary effect is accepted. */
(function(root){'use strict';
const C=()=>root.SchoolRecurringExpenses534,D=()=>root.SchoolDelta250,copy=x=>JSON.parse(JSON.stringify(x)),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??'');
const cancellationProof534=new WeakMap();
function legacyVoucher535(expected,a,u,command,old){
 if(command.effectsVersion535!==undefined)return;
 const id='REC534-V-'+command.id,wanted=rows(expected,'financialVouchers').find(r=>same(r.id,id)),actual=rows(a,'financialVouchers').find(r=>same(r.id,id));
 if(command.action!=='pay'||!wanted||!actual||!Object.hasOwn(actual,'operationRevision'))return;
 const events=rows(a.v12,'operationLedger').filter(r=>!old.has(String(r.id))&&r.kind==='financialVoucher'&&r.table==='financialVouchers'&&same(r.recordId,id));
 if(events.length!==1)throw Error('سند الالتزام السابق يحتاج سجل تدقيقه الأصلي المطابق؛ لم تُنشأ سجلات بديلة.');
 const RealDate=root.Date;try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[command.at]));}static now(){return RealDate.parse(command.at);}};
  root.SchoolV60Core.auditOperation(expected,u,'financialVoucher','financialVouchers',wanted,wanted.createdAt?'update':'add');
 }finally{root.Date=RealDate;}
 const derived=rows(expected.v12,'operationLedger').find(r=>r.kind==='financialVoucher'&&same(r.recordId,id));
 if(!D().equal(derived,events[0]))throw Error('تدقيق سند الالتزام السابق لا يطابق المنفذ أو التوقيت أو القيم الأصلية.');
}
function mismatch535(wanted,actual,parts,id){
 const delta=D().diff({row:wanted},{row:actual})[0],field=delta?.path?.slice(1).map(p=>typeof p==='string'?p:String(p.id)).join('.')||'السجل';
 return Object.assign(Error('الأثر المحاسبي للالتزام مفقود أو مختلف: '+parts.join('.')+' / '+id+' / '+field),{table:parts.join('.'),recordId:id,field});
}
function validate(x){
 const {before:b,after:a,actor:u,changes=[]}=x,tables=C().TABLES;
 if(!changes.some(c=>tables.includes(c.path?.[0]))&&D().equal(rows(b.v12,'operationLedger'),rows(a.v12,'operationLedger')))return false;
 const old=new Map(rows(b.v12,'operationLedger').map(r=>[String(r.id),r])),events=rows(a.v12,'operationLedger').filter(r=>r.kind==='recurringExpenses534'&&!old.has(String(r.id)));
 const selected=changes.filter(c=>tables.includes(c.path?.[0]));if(!events.length&&!selected.some(c=>!(c.path.length===1&&!c.beforeExists&&c.afterExists&&Array.isArray(c.after)&&c.after.length===0)&&c.ensureCollection!==true))return false;
 if(!events.length)throw Error('تعديل الالتزام أو الاستحقاق يحتاج أمره وسجل تدقيقه الأصلي في المعاملة نفسها.');
 const expected={...b,settings:copy(b.settings||{}),v12:{...(b.v12||{})}};for(const k of tables)expected[k]=copy(rows(b,k));for(const k of ['financialVouchers','payments','expenses','salaryTransactions','bookPurchases','purchaseInvoices','financialApprovals292'])if(Object.hasOwn(b,k))expected[k]=copy(rows(b,k));for(const k of ['accounts','journalEntries','journalLines','operationLedger','notifications'])expected.v12[k]=copy(rows(b.v12,k));expected.v12.ledger250=copy(b.v12?.ledger250||{});
 const owned=new Map();
 for(const e of events){
  if(!e.command||!same(e.userId,u.id)||!same(e.id,e.operationId)||!same(e.id,e.command.id)||e.at!==e.command.at||e.action!==e.command.action||e.table!==tables[0])throw Error('هوية أمر الالتزام أو منفذه أو توقيته لا يطابق التدقيق.');
  const prior={};for(const k of ['financialVouchers','payments','expenses','salaryTransactions','v12.journalEntries','v12.journalLines']){const parts=k.split('.'),list=parts.length===1?expected[parts[0]]:expected.v12[parts[1]];prior[k]=new Map((list||[]).map(r=>[String(r.id),copy(r)]));}
  C().apply(expected,u,copy(e.command));legacyVoucher535(expected,a,u,e.command,old);const audit=rows(expected.v12,'operationLedger').find(r=>same(r.id,e.id));if(!D().equal(audit,e))throw Error('سجل تدقيق الالتزام لا يطابق النتيجة المشتقة من الأمر.');
  for(const [k,map]of Object.entries(prior)){const parts=k.split('.'),list=parts.length===1?expected[parts[0]]:expected.v12[parts[1]];for(const r of list||[])if(!D().operationEqual(map.get(String(r.id)),r,[...parts,{id:String(r.id)}])){const ids=owned.get(k)||new Set();ids.add(String(r.id));owned.set(k,ids);}}
 }
 for(const k of tables){if(!D().equal(rows(expected,k),rows(a,k))){const difference=D().diff({[k]:rows(expected,k)},{[k]:rows(a,k)})[0];throw Object.assign(Error('بيانات الالتزام أو الاستحقاق أو تخصيص السداد لا تطابق الأمر المعتمد: '+k),{table:k,field:difference?.path?.at(-1)});}}
 for(const [k,ids]of owned){const parts=k.split('.'),value=parts.length===1?a[parts[0]]:a.v12?.[parts[1]],wanted=parts.length===1?expected[parts[0]]:expected.v12[parts[1]],actual=new Map((value||[]).map(r=>[String(r.id),r]));for(const id of ids){const row=wanted.find(r=>same(r.id,id));if(!D().operationEqual(row,actual.get(id),[...parts,{id}]))throw mismatch535(row,actual.get(id),parts,id);}}
 if(events.some(e=>e.action==='cancelPayment')&&D().diff(expected,a).length===0)cancellationProof534.set(a,{before:b,actorId:String(u.id),changes});
 return true;
}
root.SchoolNativeRecurring534={validate,replayedCancellation(x){const p=cancellationProof534.get(x.after);return !!p&&p.before===x.before&&p.changes===x.changes&&p.actorId===String(x.actor?.id);}};
})(typeof window==='undefined'?globalThis:window);
