/* Recurring liabilities use the existing voucher, journal and reporting engines. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolRecurringExpenses534=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const dep=(file,name)=>typeof module==='object'&&module.exports?require('./'+file+'.js'):globalThis[name];
const F=()=>dep('finance-core','SchoolFinanceCore'),A=()=>dep('accounting-v56-core','SchoolAccountingV56Core'),E=()=>dep('erp-core','SchoolErpCore'),R=()=>dep('role-permissions292-core','SchoolRolePermissions292Core');
const TABLES=['recurringObligations534','recurringDues534','recurringPayments534','recurringAllocations534'];
const moneyRoots=['financialVouchers','payments','expenses','salaryTransactions','bookPurchases','purchaseInvoices','financialApprovals292'];
// Only this private draft can suppress UI wrappers. A serialized flag cannot
// suppress server guards; both sides derive the effects from the same command.
const posting535=new WeakSet();
function effects535(d,u,c,kind,row){
 if(c.effectsVersion535!==1)return row;
 if(kind==='voucher'&&d.settings.financialNotifications!==false){const v=dep('v60-core','SchoolV60Core');v.auditOperation(d,u,'financialVoucher','financialVouchers',row,row.createdAt?'update':'add');v.notifyFinancial(d,u,row);}
 const m=dep('financial-management292-core','SchoolFinancialManagement292Core');if(m.policy(d).requireApproval&&!row.cancelledAt&&!row.deletedAt){
  const start=rows(d.v12,'operationLedger').length,approval=m.requestApproval(d,u,{id:'APR535-'+row.id,kind,recordId:row.id,reason:'مراجعة تلقائية حسب سياسة المدير'});
  // Assign identities only to the audit just created in this private draft.
  // Stored audits are never renamed. Exact compound cancellation replay must
  // derive the same approval event, not random aliases from a second engine.
  for(const event of rows(d.v12,'operationLedger').slice(start))if(event.kind==='financialManagement292'&&event.action==='requestApproval'&&same(event.recordId,approval.id)){
   const suffix=Date.now().toString(36)+'-'+dep('audit-log527-core','SchoolAuditLog527').sha256('recurring535|'+approval.id),id='FIN-AUD-'+suffix,operationId='FIN-OP-'+suffix;if(rows(d.v12,'operationLedger').slice(0,start).some(e=>same(e.id,id)||same(e.operationId,operationId)))throw Error('معرف تدقيق اعتماد الالتزام مستخدم سابقًا.');event.id=id;event.operationId=operationId;
  }
 }return row;
}
const copy=x=>x==null?x:JSON.parse(JSON.stringify(x)),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??''),active=r=>!!r&&r.active!==false&&!r.cancelledAt&&!r.deletedAt;
const cents=v=>{const n=Number(v);if(!Number.isFinite(n)||Math.abs(n)>1e12)throw Error('المبلغ غير صالح.');return Math.round((n+Number.EPSILON)*100);},amount=n=>n/100;
function day(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v+'T12:00:00Z'))||new Date(v+'T12:00:00Z').toISOString().slice(0,10)!==v)throw Error('حدد تاريخاً صحيحاً.');return v;}
const month=v=>day(v+'-01').slice(0,7);
function key(v){const s=String(v||'');if(!/^[A-Za-z0-9:_-]{1,150}$/.test(s))throw Error('معرف العملية أو الالتزام غير صالح.');return s;}
function text(v,max=250){const s=String(v||'').trim();if(s.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s))throw Error('النص أطول من الحد المعتمد أو يحتوي محارف غير صالحة.');return s;}
function permitted(d,u,action='view',record){
 if(!u||u.active===false||u.deletedAt)throw Error('حساب الالتزامات غير فعال.');
 const module='recurringExpenses';
 if(!E().can(d,u,module,action))throw Error('لا تملك صلاحية '+action+' في الالتزامات والمصروفات الدورية.');
 if(record&&(!R().recordAllowed(d,u,record,{module:'finance',dataType:'financial'})||u.branchId&&!R().isSystemAdmin(u)&&!same(u.branchId,record.branchId)))throw Error('الالتزام خارج نطاق الفرع أو الحساب.');
 return true;
}
function draft(d){const x={...d,settings:copy(d.settings||{}),v12:{...(d.v12||{})}};for(const k of TABLES)x[k]=copy(rows(d,k));for(const k of moneyRoots)if(Object.hasOwn(d,k))x[k]=copy(rows(d,k));for(const k of ['accounts','journalEntries','journalLines','operationLedger','accountConsolidationLog','notifications'])x.v12[k]=copy(rows(d.v12,k));x.v12.ledger250=copy(d.v12?.ledger250||{});return x;}
function init(d){for(const k of TABLES)if(!Array.isArray(d[k]))d[k]=[];dep('ledger250-core','SchoolLedger250').init(d);d.v12.operationLedger=rows(d.v12,'operationLedger');return d;}
function get(d,id){const row=rows(d,TABLES[0]).find(r=>same(r.id,id));if(!row)throw Error('الالتزام غير موجود.');if(row.deletedAt)throw Error('هذا الالتزام محذوف وأُبقي فقط في سجل التدقيق.');return row;}
function due(d,id){const row=rows(d,TABLES[1]).find(r=>same(r.id,id));if(!row||row.deletedAt||row.active===false)throw Error('الاستحقاق محذوف أو غير موجود.');return row;}
function yearAt(d,date){const years=rows(d,'years').filter(y=>y.start<=date&&y.end>=date&&!y.deletedAt);if(years.length!==1)throw Error('تاريخ العملية يحتاج سنة دراسية واحدة معرّفة.');F().assertFinancialDateOpen(d,date,years[0].id);return years[0].id;}
function rate(d,currency,value){const base=String(d.settings?.baseCurrency||'YER');if(currency===base)return 1;const n=Number(value);if(!Number.isFinite(n)||n<=0||n>1e9)throw Error('حدد سعر صرف موجباً للعملة مقابل عملة المدرسة.');return n;}
function chart(d,id,type){const a=rows(d.v12,'accounts').find(a=>same(a.id,id)&&a.active!==false);if(!a||a.type!==type||a.posting===false||a.level!=null&&Number(a.level)!==5)throw Error('اختر حساب '+type+' تفصيلياً وفعالاً من دليل الحسابات.');return a;}
function journal(d,u,c,suffix,date,description,lines){
 E().requireRight(d,u,'finance','post');
 const id=key(c.id)+'-J-'+suffix;if(rows(d.v12,'journalEntries').some(j=>same(j.id,id)))throw Error('قيد الالتزام موجود مسبقاً.');
 const j=A().postJournal(d,u,{number:'REC-'+c.id+'-'+suffix,date,description,reference:'REC534:'+c.id,yearId:yearAt(d,date),lines:lines.filter(l=>cents(l.debit||0)||cents(l.credit||0)).map(l=>({...l,costCenterId:l.costCenterId||c.costCenterId||'',branchId:l.branchId||c.branchId||''}))}),generated=j.id;
 j.id=id;j.sourceId=id;for(const l of d.v12.journalLines)if(same(l.journalId,generated)){l.journalId=id;l.id=id+'-'+l.line;}return effects535(d,u,c,'journal',j);
}
function allocationRows(d,dueId){return rows(d,TABLES[3]).filter(r=>active(r)&&same(r.dueId,dueId)&&active(rows(d,TABLES[2]).find(p=>same(p.id,r.paymentId))));}
function paidCents(d,dueId){return allocationRows(d,dueId).reduce((n,r)=>n+r.amountCents,0);}
function define(d,u,c,stamp){
 const input=c.input||{},old=rows(d,TABLES[0]).find(r=>same(r.id,input.id)),id=old?.id||key(input.id||c.id),branchId=text(input.branchId??old?.branchId??'');permitted(d,u,old?'edit':'add',{branchId});
 if(old?.deletedAt)throw Error('الالتزام محذوف؛ لا يجوز إعادته بالتعديل.');const used=rows(d,TABLES[1]).some(r=>same(r.obligationId,id)),base=String(d.settings.baseCurrency||'YER'),currency=text(input.currency||old?.currency||base).toUpperCase(),valueMode=input.valueMode||'fixed',frequency=input.frequency||'monthly',steps={monthly:1,quarterly:3,semiannual:6,annual:12,custom:Number(input.intervalMonths)};
 if(!/^[A-Z]{3}$/.test(currency)||currency!==base&&!rows(d,'currencies').some(r=>active(r)&&same(r.code||r.id,currency)))throw Error('عملة الالتزام غير معرّفة أو موقوفة.');
 const amountCents=cents(input.amount||0),intervalMonths=steps[frequency],dueDay=Number(input.dueDay||1),start=day(input.start),end=input.end?day(input.end):'';
 if(!['fixed','variable'].includes(valueMode)||valueMode==='fixed'&&amountCents<=0||amountCents<0||!Number.isInteger(intervalMonths)||intervalMonths<1||intervalMonths>120||!Number.isInteger(dueDay)||dueDay<1||dueDay>31||end&&end<start)throw Error('راجع قيمة الالتزام ودوريته وتواريخه ويوم الاستحقاق.');
 const name=text(input.name,150),beneficiary=text(input.beneficiary,180);if(!name||!beneficiary)throw Error('اكتب اسم الالتزام والمستفيد.');
 const expenseAccountId=text(input.expenseAccountId||'5102-GENERAL'),prepaidAccountId=text(input.prepaidAccountId||'1106-PREPAID534'),payableAccountId=text(input.payableAccountId||'2104-ACCRUED534');chart(d,expenseAccountId,'expense');chart(d,prepaidAccountId,'asset');chart(d,payableAccountId,'liability');
 if(branchId&&![...rows(d,'branches'),...rows(d.v12,'branches250')].some(b=>same(b.id,branchId)&&active(b)))throw Error('فرع الالتزام غير موجود أو موقوف.');
 const supplierId=text(input.supplierId);if(supplierId&&!rows(d,'suppliers').some(r=>same(r.id,supplierId)&&active(r)&&(!r.branchId||same(r.branchId,branchId))))throw Error('المورد غير موجود أو موقوف.');
 const costCenterId=text(input.costCenterId);if(costCenterId&&![...rows(d,'financialCostCenters292'),...rows(d.v12,'costCenters')].some(r=>same(r.id,costCenterId)&&active(r)&&(!r.branchId||same(r.branchId,branchId))))throw Error('مركز التكلفة غير متاح للفرع.');
 const attachments=input.attachments||[];if(!Array.isArray(attachments)||attachments.length>20||attachments.some(a=>!a||!text(a.storageId,250)||!text(a.fileName,250)||!Number.isInteger(a.size)||a.size<1||a.size>10485760||!['application/pdf','image/jpeg','image/png','image/webp'].includes(a.mime)||Object.keys(a).some(k=>!['storageId','fileName','size','mime','digest'].includes(k))))throw Error('العقد أو المرفق يحتاج ملفاً محفوظاً ومرجع تخزين صحيحاً.');
 const row={id,name,kind:text(input.kind||'other',80),beneficiary,supplierId,branchId,expenseAccountId,prepaidAccountId,payableAccountId,costCenterId,currency,valueMode,amountCents,start,end,frequency,intervalMonths,dueDay,notes:text(input.notes,2000),attachments:copy(attachments),active:input.active!==false,createdAt:old?.createdAt||stamp,createdBy:old?.createdBy||u.id,updatedAt:stamp,updatedBy:u.id};
 if(old&&used&&['currency','start','intervalMonths','expenseAccountId','prepaidAccountId','payableAccountId','branchId'].some(k=>!same(row[k],old[k])))throw Error('الالتزام مرتبط باستحقاقات؛ لا تغير عملته أو حساباته أو فرعه أو بداية دوريته. عرّف التزاماً جديداً للفترة التالية.');
 if(old)Object.assign(old,row);else d[TABLES[0]].push(row);return row;
}
function deleteObligation(d,u,c,stamp){
 const o=get(d,c.obligationId);permitted(d,u,'edit',o);
 const reason=text(c.reason,500);if(reason.length<5)throw Error('اكتب سبب حذف واضحاً لا يقل عن خمسة أحرف.');
 // No cascades, no deletion of postings or audit. Existing accruals and
 // payments must be reversed through their documented business commands.
 const dependencies=TABLES.slice(1).filter(k=>rows(d,k).some(r=>same(r.obligationId,o.id)));
 if(dependencies.length)throw Error('لا يمكن حذف التزام له استحقاقات أو سدادات أو توزيعات؛ استخدم الإيقاف، أو عكس العمليات المصرح بها أولًا.');
 Object.assign(o,{active:false,deletedAt:stamp,deletedBy:u.id,deletionReason:reason,updatedBy:u.id});
 return o;
}
function schedule(d,u,c,stamp){
 const o=get(d,c.obligationId);permitted(d,u,'add',o);if(!active(o))throw Error('الالتزام موقوف.');const until=day(c.until),limit=o.end&&o.end<until?o.end:until,first=new Date(o.start+'T12:00:00Z'),out=[],validAmounts=new Set();
 const periodAt=i=>new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+i,1,12)).toISOString().slice(0,7),endIndex=o.end?(Number(o.end.slice(0,4))-first.getUTCFullYear())*12+Number(o.end.slice(5,7))-1-first.getUTCMonth():Infinity;
 for(let i=0;i<1200;i+=o.intervalMonths){
  const billingPeriod=periodAt(i);if(billingPeriod>limit.slice(0,7))break;validAmounts.add(billingPeriod);
  const count=Math.min(o.intervalMonths,endIndex-i+1),existing=rows(d,TABLES[1]).filter(r=>same(r.obligationId,o.id)&&(r.billingPeriod534||r.period)===billingPeriod&&!r.deletedAt),cached=existing[0];
  if(o.intervalMonths>1&&cached&&!cached.billingMonths534)throw Error('استحقاق قديم متعدد الأشهر يحتاج مراجعة قبل تقسيم مصروفه؛ لم تتغير قيمته أو قيوده.');
  const supplied=Object.hasOwn(c.amounts||{},billingPeriod),value=cached?.billingAmountCents534??(o.intervalMonths===1&&cached?cached.amountCents:o.valueMode==='fixed'?o.amountCents:cents(c.amounts?.[billingPeriod]));
  if(o.valueMode==='variable'&&supplied&&cached?.billingAmountCents534!=null&&cents(c.amounts[billingPeriod])!==value)throw Error('قيمة دورة مسجلة ثابتة؛ صحح استحقاق الشهر غير المسدد بأمر التصحيح.');
  if(!Number.isInteger(count)||count<1||value<=0||value<count)throw Error('حدد قيمة موجبة قابلة للتوزيع على أشهر دورة '+billingPeriod+'.');
  const billingDate=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+i,1)),days=new Date(Date.UTC(billingDate.getUTCFullYear(),billingDate.getUTCMonth()+1,0)).getUTCDate(),due=billingPeriod+'-'+String(Math.min(o.dueDay,days)).padStart(2,'0'),base=Math.floor(value/count),remainder=value-base*count;
  for(let j=0;j<count;j++){
   const period=periodAt(i+j);if(period>limit.slice(0,7))break;const id=o.id+':'+period;if(rows(d,TABLES[1]).some(r=>same(r.id,id)))continue;
   const row={id,obligationId:o.id,period,from:i+j===0?o.start:period+'-01',dueDate:due<o.start?o.start:due,amountCents:base+(j===count-1?remainder:0),currency:o.currency,branchId:o.branchId,beneficiary:o.beneficiary,status:'scheduled',createdAt:stamp,createdBy:u.id};
   if(o.intervalMonths>1)Object.assign(row,{billingPeriod534:billingPeriod,billingAmountCents534:value,billingMonths534:count});
   d[TABLES[1]].push(row);out.push(row);
  }
 }
 if(limit.slice(0,7)>periodAt(1199))throw Error('أنشئ الاستحقاقات على دفعات لا تتجاوز مئة سنة.');
 if(o.valueMode==='variable'&&Object.keys(c.amounts||{}).some(k=>!validAmounts.has(k)))throw Error('اكتب قيمة كل دورة متغيرة في شهر بدايتها الموافق للدورية المحددة.');return out;
}
function dueUnposted555(d,r){
 if(r.status!=='scheduled'||r.journalId||rows(d,TABLES[3]).some(a=>same(a.dueId,r.id))||paidCents(d,r.id))throw Error('الاستحقاق المرتبط بقيد أو سداد سابق لا يُعدل ولا يُحذف؛ اعكس الأثر المالي رسميًا.');
 yearAt(d,r.dueDate);return true;
}
function adjustDue(d,u,c,stamp){
 const r=due(d,c.dueId),o=get(d,r.obligationId);permitted(d,u,'edit',o);dueUnposted555(d,r);
 const value=cents(c.amount);if(value<=0)throw Error('قيمة الاستحقاق يجب أن تكون موجبة.');
 const nextDate=c.dueDate?day(c.dueDate):r.dueDate;
 if(nextDate.slice(0,7)!==r.period)throw Error('لا تنقل تاريخ الاستحقاق خارج شهره؛ أنشئ استحقاقًا للشهر الصحيح.');
 yearAt(d,nextDate);
 Object.assign(r,{amountCents:value,dueDate:nextDate,updatedBy:u.id});return r;
}
function deleteDue555(d,u,c,stamp){
 const r=due(d,c.dueId),o=get(d,r.obligationId);permitted(d,u,'edit',o);dueUnposted555(d,r);
 const reason=text(c.reason,500);if(reason.length<5)throw Error('اكتب سبب الحذف بوضوح (خمسة أحرف على الأقل).');
 // Soft delete retains identity and original audit; schedule never recreates this ID.
 Object.assign(r,{active:false,deletedAt:stamp,deletedBy:u.id,deletionReason:reason,updatedBy:u.id});return r;
}
function recognize(d,u,c,stamp){
 const date=day(c.date),ids=c.dueIds;if(!Array.isArray(ids)||!ids.length||ids.length>120||new Set(ids.map(String)).size!==ids.length)throw Error('اختر استحقاقات فريدة للترحيل.');const out=[];
 for(const id of ids){const r=due(d,id),o=get(d,r.obligationId);permitted(d,u,'post',o);if(r.status==='recognized'){out.push(r);continue;}if(o.intervalMonths>1&&!r.billingMonths534)throw Error('راجع توزيع الاستحقاق القديم على أشهر الخدمة قبل ترحيل المصروف.');if(r.dueDate>date||r.period!==date.slice(0,7))throw Error('ارحل كل استحقاق في شهره المالي، دون تقديم مصروف سنة إلى شهر واحد.');
  const exchangeRate=rate(d,o.currency,c.exchangeRate),allocations=allocationRows(d,r.id),paid=allocations.reduce((n,a)=>n+a.amountCents,0),prepaid=allocations.reduce((n,a)=>n+a.baseCents,0),remaining=r.amountCents-paid,payable=Math.round(remaining*exchangeRate),expense=prepaid+payable;
  if(remaining<0)throw Error('تخصيصات السداد تتجاوز الاستحقاق.');
  const j=journal(d,u,{...c,costCenterId:o.costCenterId,branchId:o.branchId},'D'+out.length,date,'استحقاق '+o.name+' — '+r.period,[{accountId:o.expenseAccountId,debit:amount(expense),supplierId:o.supplierId},{accountId:o.prepaidAccountId,credit:amount(prepaid),supplierId:o.supplierId},{accountId:o.payableAccountId,credit:amount(payable),supplierId:o.supplierId}]);
  Object.assign(r,{status:'recognized',journalId:j.id,recognizedAt:stamp,recognizedBy:u.id,exchangeRate,expenseBaseCents:expense,payableBaseCents:payable,prepaidBaseCents:prepaid});out.push(r);
 }return out;
}
function pay(d,u,c,stamp){
 const o=get(d,c.obligationId);permitted(d,u,'post',o);E().requireRight(d,u,'finance','add');const date=day(c.date),exchangeRate=rate(d,o.currency,c.exchangeRate),account=rows(d,'financialAccounts').find(a=>same(a.id,c.accountId)&&active(a));if(!account)throw Error('اختر الصندوق أو البنك الفعال.');F().authorizeAccount(u,account.id,d);if(!R().recordAllowed(d,u,account,{module:'finance',dataType:'financial'})||u.branchId&&!R().isSystemAdmin(u)&&account.branchId&&!same(u.branchId,account.branchId))throw Error('الصندوق أو البنك خارج نطاق الفرع المصرح للمستخدم.');
 const selected=c.allocations||[];if(!Array.isArray(selected)||selected.length>120||new Set(selected.map(a=>String(a.dueId))).size!==selected.length)throw Error('حدد استحقاقات سداد فريدة.');
 const planned=selected.map((a,i)=>{const r=due(d,a.dueId),n=cents(a.amount);if(!same(r.obligationId,o.id)||n<=0||n>r.amountCents-paidCents(d,r.id))throw Error('مبلغ السداد يتجاوز المتبقي في '+r.period+'.');return {id:c.id+'-A'+i,paymentId:c.id,dueId:r.id,obligationId:o.id,amountCents:n,baseCents:Math.round(n*exchangeRate),recognized:r.status==='recognized',recognizedBaseCents:r.status==='recognized'?Math.round(n*r.exchangeRate):0,branchId:o.branchId,active:true,createdAt:stamp};});
 const advance=cents(c.advanceAmount||0),total=planned.reduce((n,a)=>n+a.amountCents,0)+advance;if(total<=0||advance<0)throw Error('حدد مبلغ سداد موجباً أو دفعة مقدمة.');
 const voucher=F().post(d,u,{id:'REC534-V-'+c.id,number:text(c.voucherNumber||'REC-'+c.id,100),type:'payment',date,accountId:account.id,method:account.type==='bank'?'bank':'cash',amount:amount(total),currency:o.currency,exchangeRate,description:'سداد '+o.name+' — '+o.beneficiary,reference:'REC534:'+c.id,supplierId:o.supplierId,partyName:o.beneficiary,category:'مصروف دوري',expenseKind:'recurring534',costCenterId:o.costCenterId});
 effects535(d,u,c,'voucher',voucher);
 const paidBase=cents(voucher.baseAmount),prepaid=planned.filter(a=>!a.recognized).reduce((n,a)=>n+a.baseCents,0)+Math.round(advance*exchangeRate),payable=planned.filter(a=>a.recognized).reduce((n,a)=>n+a.recognizedBaseCents,0),difference=paidBase-prepaid-payable;
 const j=journal(d,u,{...c,costCenterId:o.costCenterId,branchId:o.branchId},'P',date,'تسوية سداد الالتزام '+o.name,[{accountId:o.prepaidAccountId,debit:amount(prepaid),supplierId:o.supplierId},{accountId:o.payableAccountId,debit:amount(payable),supplierId:o.supplierId},{accountId:'5102-GENERAL',credit:amount(paidBase)},{accountId:'5104-FX-LOSS',debit:amount(Math.max(0,difference))},{accountId:'4104-FX-GAIN',credit:amount(Math.max(0,-difference))}]);
 const row={id:c.id,obligationId:o.id,branchId:o.branchId,beneficiary:o.beneficiary,date,currency:o.currency,amountCents:total,baseCents:paidBase,exchangeRate,advanceCents:advance,advanceBaseCents:Math.round(advance*exchangeRate),voucherId:voucher.id,journalId:j.id,status:'posted',active:true,createdAt:stamp,createdBy:u.id,notes:text(c.notes,2000)};d[TABLES[2]].push(row);d[TABLES[3]].push(...planned);return row;
}
function allocateAdvance(d,u,c,stamp){
 const p=rows(d,TABLES[2]).find(r=>same(r.id,c.paymentId)&&active(r));if(!p)throw Error('الدفعة المقدمة غير موجودة أو ملغاة.');const o=get(d,p.obligationId);permitted(d,u,'post',o);const date=day(c.date),selected=c.allocations;
 if(!Array.isArray(selected)||!selected.length||selected.length>120||new Set(selected.map(a=>String(a.dueId))).size!==selected.length)throw Error('اختر استحقاقات فريدة لتسوية المقدم.');
 const planned=selected.map((a,i)=>{const r=due(d,a.dueId),n=cents(a.amount);if(!same(r.obligationId,o.id)||n<=0||n>r.amountCents-paidCents(d,r.id))throw Error('تسوية المقدم تتجاوز المتبقي في '+r.period+'.');return {id:c.id+'-A'+i,paymentId:p.id,dueId:r.id,obligationId:o.id,amountCents:n,baseCents:0,recognized:r.status==='recognized',recognizedBaseCents:r.status==='recognized'?Math.round(n*r.exchangeRate):0,assignmentCommandId:c.id,branchId:o.branchId,active:true,createdAt:stamp};});
 const total=planned.reduce((n,a)=>n+a.amountCents,0);if(total>p.advanceCents)throw Error('التسوية تتجاوز رصيد الدفعة المقدمة غير الموزع.');
 let remainingOriginal=p.advanceCents,remainingBase=p.advanceBaseCents;for(const a of planned){a.baseCents=a.amountCents===remainingOriginal?remainingBase:Math.round(a.amountCents*remainingBase/remainingOriginal);remainingOriginal-=a.amountCents;remainingBase-=a.baseCents;}
 const prepaid=planned.filter(a=>a.recognized).reduce((n,a)=>n+a.baseCents,0),payable=planned.filter(a=>a.recognized).reduce((n,a)=>n+a.recognizedBaseCents,0),difference=prepaid-payable;
 if(prepaid){const j=journal(d,u,{...c,costCenterId:o.costCenterId,branchId:o.branchId},'A',date,'تسوية دفعة مقدمة — '+o.name,[{accountId:o.payableAccountId,debit:amount(payable),supplierId:o.supplierId},{accountId:o.prepaidAccountId,credit:amount(prepaid),supplierId:o.supplierId},{accountId:'5104-FX-LOSS',debit:amount(Math.max(0,difference))},{accountId:'4104-FX-GAIN',credit:amount(Math.max(0,-difference))}]);for(const a of planned)if(a.recognized)a.adjustmentJournalId=j.id;}
 p.advanceCents=remainingOriginal;p.advanceBaseCents=remainingBase;d[TABLES[3]].push(...planned);return planned;
}
function cancelPayment(d,u,c,stamp){
 const p=rows(d,TABLES[2]).find(p=>same(p.id,c.paymentId));if(!p)throw Error('السداد غير موجود.');const o=get(d,p.obligationId);permitted(d,u,'cancel',o);if(!active(p))return p;const reason=text(c.reason,500);if(reason.length<5)throw Error('اكتب سبب إلغاء واضحاً.');
 const allocations=rows(d,TABLES[3]).filter(a=>active(a)&&same(a.paymentId,p.id));if(allocations.some(a=>!a.recognized&&due(d,a.dueId).status==='recognized'))throw Error('السداد المقدم سُوي مع استحقاق مرحل؛ اعكس استحقاقه في فترة مفتوحة أولاً ثم ألغ السداد.');
 F().cancel(d,u,p.voucherId);const original=rows(d.v12,'journalEntries').find(j=>same(j.id,p.journalId)),lines=rows(d.v12,'journalLines').filter(l=>same(l.journalId,original.id));journal(d,u,c,'C',p.date,'عكس تسوية '+o.name+' — '+reason,lines.map(l=>({...l,debit:l.credit,credit:l.debit})));
 let index=0;for(const id of new Set(allocations.map(a=>a.adjustmentJournalId).filter(Boolean))){const j=rows(d.v12,'journalEntries').find(j=>same(j.id,id)),ls=rows(d.v12,'journalLines').filter(l=>same(l.journalId,id));journal(d,u,c,'CA'+index++,j.date,'عكس توزيع المقدم — '+reason,ls.map(l=>({...l,debit:l.credit,credit:l.debit})));}
 Object.assign(p,{status:'cancelled',active:false,cancelledAt:stamp,cancelledBy:u.id,cancellationReason:reason});for(const a of allocations)Object.assign(a,{active:false,cancelledAt:stamp});return p;
}
function unrecognize(d,u,c,stamp){const r=due(d,c.dueId),o=get(d,r.obligationId);permitted(d,u,'cancel',o);if(r.status!=='recognized')throw Error('الاستحقاق غير مرحل.');if(allocationRows(d,r.id).some(a=>a.recognized))throw Error('ألغ سداد الاستحقاق المرحل أولاً.');const reason=text(c.reason,500);if(reason.length<5)throw Error('اكتب سبب عكس واضحاً.');const original=rows(d.v12,'journalEntries').find(j=>same(j.id,r.journalId)),lines=rows(d.v12,'journalLines').filter(l=>same(l.journalId,r.journalId));journal(d,u,c,'R',original.date,'عكس استحقاق '+o.name+' — '+reason,lines.map(l=>({...l,debit:l.credit,credit:l.debit})));r.recognitionHistory=[...(r.recognitionHistory||[]),{journalId:r.journalId,reversedAt:stamp,reason}];for(const k of ['journalId','recognizedAt','recognizedBy','exchangeRate','expenseBaseCents','payableBaseCents','prepaidBaseCents'])delete r[k];r.status='scheduled';return r;}
function approveHire695(d,u,c,stamp){
 const T=dep('transport-management292-core','SchoolTransportManagement292Core'),date=day(c.date),period=date.slice(0,7),bus=rows(d,'buses').find(b=>same(b.id,c.busId));
 T.requirePermission(d,u,'viewFinance');const plan=T.contractMonth(d,bus,date);
 if(!bus.driverId||!rows(d,'staff').some(s=>active(s)&&same(s.id,bus.driverId))||!same(c.driverId,bus.driverId)||c.amountCents!==plan.amountCents||c.separateFromPayroll!==true)throw Error('تغيّر عقد النقل أو السائق؛ راجع الأجرة وتأكد أنها مستقلة عن الراتب.');
 permitted(d,u,'post',plan);
 if(rows(d,'financialVouchers').some(v=>active(v)&&v.type==='payment'&&same(v.staffId,bus.driverId)&&v.expensePeriod===period&&v.expenseKind==='driverMonthly'))throw Error('سبق صرف أجرة السائق لهذا الشهر من الرواتب.');
 const yearId=yearAt(d,date),prior=rows(d,TABLES[0]).find(r=>same(r.id,plan.id));
 if(prior&&(prior.kind!=='transportHire'||prior.amountCents!==plan.amountCents||prior.beneficiary!==plan.beneficiary||!same(prior.branchId,plan.branchId)||prior.currency!==d.settings.baseCurrency))throw Error('تعريف أجرة الشهر السابق مختلف؛ راجعه قبل الاعتماد.');
 if(!prior)define(d,u,{...c,input:{...plan,amount:plan.amountCents/100,currency:d.settings.baseCurrency}},stamp);
 const dueId=plan.id+':'+period;
 if(!rows(d,TABLES[1]).some(r=>same(r.id,dueId)))schedule(d,u,{...c,obligationId:plan.id,until:date},stamp);
 const r=due(d,dueId);
 if(r.status==='recognized'&&r.hireDriver695)throw Error('أجرة هذا الشهر معتمدة مسبقًا.');
 if(r.amountCents!==plan.amountCents)throw Error('مبلغ الاستحقاق لا يطابق عقد النقل.');
 if(r.status!=='recognized')recognize(d,u,{...c,dueIds:[dueId],date},stamp);
 r.hireDriver695=String(bus.driverId);r.hireBus695=String(bus.id);r.hireYear695=String(yearId);r.routeWeights695={};
 for(const a of T.monthlyRoster695(d,yearId,period))if(same(a.busId,bus.id)){
  const key=String(a.routeId||'');if(['__proto__','constructor','prototype'].includes(key))throw Error('معرف المسار غير صالح.');
  r.routeWeights695[key]=(r.routeWeights695[key]||0)+a.days;
 }
 return r;
}
function apply(d,u,command){
 const c=copy(command);if(!c||typeof c!=='object'||Array.isArray(c)||JSON.stringify(c).length>65536)throw Error('طلب الالتزامات غير صالح أو أكبر من الحد المعتمد.');key(c.id);if(c.effectsVersion535!==undefined&&c.effectsVersion535!==1)throw Error('نسخة آثار الالتزام غير مدعومة.');const stamp=c.at||rows(d.v12,'operationLedger').find(a=>same(a.id,c.id))?.command?.at||new Date().toISOString();if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(stamp)||!Number.isFinite(Date.parse(stamp)))throw Error('توقيت العملية غير صالح.');c.at=stamp;
 const saved=rows(d.v12,'operationLedger').find(a=>same(a.id,c.id));if(saved){if(saved.kind!=='recurringExpenses534'||!dep('operation-delta250','SchoolDelta250').equal(saved.command,c)||!same(saved.userId,u.id))throw Error('هوية العملية مستخدمة بطلب مختلف.');return copy(saved.after);}
 const work=draft(d);init(work);let result;const RealDate=globalThis.Date;if(c.effectsVersion535===1)posting535.add(work);try{globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};
 switch(c.action){case 'approveHire695':result=approveHire695(work,u,c,stamp);break;case 'define':result=define(work,u,c,stamp);break;case 'delete':result=deleteObligation(work,u,c,stamp);break;case 'schedule':result=schedule(work,u,c,stamp);break;case 'adjustDue':result=adjustDue(work,u,c,stamp);break;case 'deleteDue':result=deleteDue555(work,u,c,stamp);break;case 'recognize':result=recognize(work,u,c,stamp);break;case 'pay':result=pay(work,u,c,stamp);break;case 'allocateAdvance':result=allocateAdvance(work,u,c,stamp);break;case 'cancelPayment':result=cancelPayment(work,u,c,stamp);break;case 'unrecognize':result=unrecognize(work,u,c,stamp);break;default:throw Error('إجراء الالتزامات غير مدعوم.');}}finally{posting535.delete(work);globalThis.Date=RealDate;}
 const audit={id:c.id,operationId:c.id,kind:'recurringExpenses534',table:TABLES[0],recordId:String(c.obligationId||c.input?.id||c.dueId||c.paymentId||c.id),action:c.action,userId:u.id,userName:String(u.name||u.fullName||u.username||''),at:stamp,command:c,after:copy(result)};work.v12.operationLedger.push(audit);
 for(const k of TABLES)d[k]=work[k];for(const k of moneyRoots)if(Object.hasOwn(work,k))d[k]=work[k];d.settings=work.settings;d.v12=work.v12;return result;
}
function report(d,u,filter={}){permitted(d,u,'view');const today=filter.today||new Date().toISOString().slice(0,10),obligations=rows(d,TABLES[0]).filter(o=>!o.deletedAt).filter(o=>(!filter.branchId||same(o.branchId,filter.branchId))&&(!filter.obligationId||same(o.id,filter.obligationId))).filter(o=>{try{permitted(d,u,'view',o);return true;}catch{return false;}}),ids=new Set(obligations.map(o=>String(o.id))),dues=rows(d,TABLES[1]).filter(r=>!r.deletedAt&&r.active!==false&&ids.has(String(r.obligationId))&&(!filter.from||r.period>=filter.from.slice(0,7))&&(!filter.to||r.period<=filter.to.slice(0,7))).map(r=>{const paid=paidCents(d,r.id),remaining=r.amountCents-paid;return {...copy(r),paidCents:paid,remainingCents:remaining,paymentStatus:remaining===0?'paid':paid>0?'partial':r.dueDate<today?'overdue':'unpaid'};});return {obligations:copy(obligations),dues,payments:copy(rows(d,TABLES[2]).filter(p=>ids.has(String(p.obligationId)))),prepaid:copy(rows(d,TABLES[3]).filter(a=>active(a)&&ids.has(String(a.obligationId))&&due(d,a.dueId).status!=='recognized')),unallocated:copy(rows(d,TABLES[2]).filter(p=>active(p)&&ids.has(String(p.obligationId))&&p.advanceCents>0)),alerts:dues.filter(r=>r.remainingCents>0&&r.dueDate<=new Date(Date.parse(today+'T12:00:00Z')+7*86400000).toISOString().slice(0,10))};}
return {TABLES,apply,report,permitted,paidCents,allocationRows,cents,amount,day,isPosting535:d=>posting535.has(d)};
});