// Native API financial contracts. Client cores replay onto a private validation
// image; only the original, validated delta is persisted by the server.
(function(root){'use strict';
const D=()=>root.SchoolDelta250,F=()=>root.SchoolFinanceCore,E=()=>root.SchoolErpCore;
const rows=(d,p)=>{const v=p.split('.').reduce((a,k)=>a?.[k],d);return Array.isArray(v)?v:[];};
const copy=x=>x==null?x:JSON.parse(JSON.stringify(x)),same=(a,b)=>String(a??'')===String(b??''),map=(d,p)=>new Map(rows(d,p).map(r=>[String(r.id),r]));
const active=r=>r&&r.active!==false&&!r.deletedAt&&!r.cancelled&&!r.cancelledAt&&!['cancelled','canceled','rejected','deleted','void'].includes(r.status);
const docTables=['invoices','bookPurchases','financialVouchers','payments','expenses','salaryTransactions'];
const feeTables=['feePlans','feeRangePlans','v12.feePolicies250'];
const catalogs=['schoolBooks','schoolWarehouses','suppliers'];
const numeric=v=>{if(v==null||v===''||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1e12)throw Error('قيمة مالية غير صالحة.');return Number(v);};
const date=v=>{v=String(v||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||new Date(v+'T12:00:00Z').toISOString().slice(0,10)!==v)throw Error('تاريخ المستند المالي غير صالح.');return v;};
function year(d,r){return String(root.SchoolFinancialYear326.yearId(d,r)||'');}
function setRows(d,p,value){const keys=p.split('.');let target=d;for(const key of keys.slice(0,-1))target=target[key]??={};target[keys.at(-1)]=value;}
let changedReads432=null;
function changed(b,a,p){
 const owner=changedReads432?.before===b&&changedReads432.after===a?changedReads432:null,left=rows(b,p),right=rows(a,p),cached=owner?.tables.get(p);
 if(cached&&cached.left===left&&cached.right===right&&cached.leftCount===left.length&&cached.rightCount===right.length)return cached.result;
 const before=map(b,p),after=map(a,p),result=[...new Set([...before.keys(),...after.keys()])].filter(id=>!D().equal(before.get(id),after.get(id))).map(id=>({id,before:before.get(id),after:after.get(id)}));
 if(owner)owner.tables.set(p,{left,right,leftCount:left.length,rightCount:right.length,result});return result;
}
function fields(expected,actual,keys,label){for(const key of keys)if(!D().equal(expected?.[key]??null,actual?.[key]??null))throw Error(label+': '+key);}
function open(b,a,u,r){const y=year(a,r);if(!y||!rows(a,'years').some(v=>same(v.id,y)))throw Error('المستند المالي يحتاج سنة موجودة.');root.SchoolFinancialYear326.assertOpen(b,y);root.SchoolFinancialYear326.assertOpen(a,y);F().assertFinancialDateOpen(b,date(r.date||r.createdAt),y);F().assertFinancialDateOpen(a,date(r.date||r.createdAt),y);if(r.yearLocked)throw Error('المستند المالي مقفل.');if(u.branchId&&u.isFullAdmin!==true&&r.branchId&&!same(u.branchId,r.branchId))throw Error('المستند خارج فرع المستخدم.');}
function privateImage(b,a){
 const d={settings:copy(a.settings||{}),v12:{}};
 for(const p of [...docTables,...feeTables,'recurringDues534','stockTransfers','stockAdjustments','purchaseReturns','studentInvoiceReturns','openingBalances','staffAttendance','salaryPayments','salaryDeductions'])setRows(d,p,copy(rows(b,p)));
 for(const p of ['v12.accounts','v12.ledger250','v12.yearClosings','v12.studentCreditApplications326']){const keys=p.split('.'),v=b[keys[0]]?.[keys[1]];if(v!=null)d.v12[keys[1]]=copy(v);}
 for(const p of ['v12.journalEntries','v12.journalLines','v12.installmentPlans','v12.feeSettingsAudit292','v12.operationLedger'])setRows(d,p,copy(rows(b,p)));
 // Referential definitions are separately validated. New grades are not needed
 // to calculate a cash balance or replay a salary payment.
 for(const p of [...catalogs,'schoolSupplies','gradeLevels292','financialAccounts','currencies','years','financialYears','classes','classCurricula','subjects','students','enrollments','staff','teachers','termStates','transportAssignments','buses','routes','bookPriceRules','branches'])setRows(d,p,copy(rows(a,p)));
 // Replay needs recipient bindings, not every parent's permission document.
 // The authoritative actor and access checks still use the full input image.
 d.users=rows(a,'users').map(r=>Object.fromEntries(['id','studentId','guardianId','parentId','staffId','teacherId','role','active','deletedAt'].filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]])));
 for(const fund of d.financialAccounts){const original=map(b,'financialAccounts').get(String(fund.id));fund.openingBalance=original?.openingBalance??0;}
 d.v12.branches250=copy(rows(a,'v12.branches250'));return d;
}
function feeBusinessEqual470(left,right){
 if(!left||!right)return D().equal(left,right);
 const l={...left},r={...right};delete l.updatedAt;delete r.updatedAt;return D().equal(l,r);
}
function feeFinalEqual470(expected,actual,prior,table,id,changes){
 if(D().equal(expected,actual))return true;
 // The historic field delta omits updatedAt. Compare against the exact clock
 // proven by the replayed audit only if SQL retained its old/absent clock and
 // the original request did not explicitly write it or an ancestor record.
 if(!expected||!actual||!prior||!feeBusinessEqual470(expected,actual)||Object.hasOwn(actual,'updatedAt')!==Object.hasOwn(prior,'updatedAt')||!D().equal(actual.updatedAt,prior.updatedAt))return false;
 const target=[...table.split('.'),{id:String(id)},'updatedAt'];
 return !changes.some(c=>!c.ensureCollection&&Array.isArray(c.path)&&c.path.length<=target.length&&c.path.every((p,i)=>p&&typeof p==='object'?target[i]&&typeof target[i]==='object'&&same(p.id,target[i].id):p===target[i]));
}
function validateFees(b,a,u,d,changes){
 const auditBefore=map(b,'v12.feeSettingsAudit292'),ledger=map(a,'v12.operationLedger'),newAudit=rows(a,'v12.feeSettingsAudit292').filter(r=>!auditBefore.has(String(r.id))),required=new Set(feeTables.flatMap(p=>changed(b,a,p).map(r=>p+'|'+r.id)));
 const auditAfter=map(a,'v12.feeSettingsAudit292');
 for(const old of auditBefore.values()){
  const current=auditAfter.get(String(old.id));if(D().equal(old,current))continue;
  const field=current?[...new Set([...Object.keys(old),...Object.keys(current)])].find(key=>!D().equal(old[key],current[key]))||'record':'record';
  throw Object.assign(Error('سجل تدقيق الرسوم السابق ثابت. السجل: '+String(old.id)+'؛ الحقل: '+field+'. راجع الصورة الأصلية المحفوظة دون استبدال تاريخها.'),{table:'v12.feeSettingsAudit292',recordId:String(old.id),field});
 }
 const historical=new Map();for(const entry of auditBefore.values())if(feeTables.includes(entry.table))historical.set(entry.table+'|'+String(entry.recordId),entry);
 const touched=new Set();
 for(const entry of newAudit){
  const table=String(entry.table||''),id=String(entry.recordId||'');if(!feeTables.includes(table)||!same(entry.actorId,u.id)||!entry.after||!same(entry.after.id,id))throw Error('تدقيق إعدادات الرسوم لا يطابق المستخدم والسجل.');
  let prior=map(d,table).get(id);
  if(!D().equal(prior??null,entry.before??null)){
   // A preceding verified ACK can retain SQL's old clock while the client
   // still has the exact, already stored audit snapshot. No business field,
   // version or new in-batch preimage may use this compatibility path.
   const previous=historical.get(table+'|'+id);
   if(touched.has(table+'|'+id)||!previous?.after||!D().equal(previous.after,entry.before)||!feeBusinessEqual470(prior,previous.after))throw Error('سلسلة تعديلات الرسوم لا تطابق القيمة السابقة.');
   prior=copy(previous.after);setRows(d,table,rows(d,table).map(r=>same(r.id,id)?prior:r));
  }
  const log=ledger.get(String(entry.id));if(!log||log.kind!=='feeSettings292'||!same(log.userId,u.id)||log.table!==table||!same(log.recordId,id))throw Error('إعدادات الرسوم تحتاج تدقيق العملية المرتبط.');fields(entry,log,['action','before','after','at'],'تدقيق الرسوم غير مطابق');
  const value=entry.after;let expected;
  if(!Number.isFinite(Date.parse(value.updatedAt))||!Number.isFinite(Date.parse(entry.at))||Date.parse(entry.at)<Date.parse(value.updatedAt)||Date.parse(entry.at)-Date.parse(value.updatedAt)>60000)throw Error('توقيت تدقيق إعدادات الرسوم غير صالح.');
  const RealDate=root.Date;let ticks=0;
  try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[ticks++===0?value.updatedAt:entry.at]));}static now(){return RealDate.parse(entry.at);}};
   if(table==='v12.feePolicies250'){
    if(entry.action==='deletePolicy')expected=root.SchoolFeePolicy250.remove(d,u,id,value.deletionReason);
    else if(['activatePolicy','deactivatePolicy'].includes(entry.action))expected=root.SchoolFeePolicy250.setActive(d,u,value.classId,entry.action==='activatePolicy',{yearId:value.yearId,branchId:value.branchId,schoolType:value.schoolType});
    else{if(entry.action!==(prior?'updatePolicy':'createPolicy'))throw Error('نوع تعديل سياسة الرسوم غير صالح.');const input=copy(value);if(input.discountRules==null)delete input.discountRules;expected=root.SchoolFeePolicy250.save(d,u,input);}
   }else if(entry.action==='deleteDefinition'){
    expected=root.SchoolFeeSettings292.removeDefinition(d,u,table,id,value.deletionReason);
   }else if(['activate','deactivate'].includes(entry.action)){
    expected=root.SchoolFeeSettings292.setActive(d,u,table,id,entry.action==='activate');
   }else{
    if(entry.action!==(prior?'update':'create'))throw Error('نوع تعديل تعريف الرسوم غير صالح.');expected=root.SchoolFeeSettings292.saveDefinition(d,u,value,table==='feeRangePlans');
   }
  }finally{root.Date=RealDate;}
  if(entry.action==='deletePolicy'&&!D().equal(expected.deletedAt,value.deletedAt))throw Error('وقت حذف السياسة لا يطابق التدقيق.');
  const ignored=new Set(['createdAt','updatedAt','deletedAt']);fields(expected,value,[...new Set([...Object.keys(expected),...Object.keys(value)])].filter(k=>!ignored.has(k)),'إعداد الرسوم لا يطابق قواعده');
  if(prior&&(!same(prior.id,value.id)||!D().equal(prior.createdAt,value.createdAt)))throw Error('هوية تعريف الرسوم التاريخية ثابتة.');
  setRows(d,table,rows(d,table).map(r=>same(r.id,id)?copy(value):r));touched.add(table+'|'+id);
 }
 for(const key of required)if(!touched.has(key))throw Error('تغيير إعداد الرسوم يحتاج سلسلة تدقيق كاملة.');
 for(const key of touched){const at=key.indexOf('|'),p=key.slice(0,at),id=key.slice(at+1);if(!feeFinalEqual470(map(d,p).get(id),map(a,p).get(id),map(b,p).get(id),p,id,changes))throw Error('نهاية تدقيق الرسوم لا تطابق التعريف المحفوظ.');}
}
// Offline saves may combine fee-policy edits and approval into one immutable
// delta. Verify the entire fee audit first, then give registration only the
// policy state that existed when its invoice was created. The later financial
// pass still replays every document, voucher, mirror and journal.
function registrationPolicies511(x,image,invoice,decisionAt){
 const oldAudit=map(x.before,'v12.feeSettingsAudit292'),audit=rows(x.after,'v12.feeSettingsAudit292').filter(r=>!oldAudit.has(String(r.id)));
 if(!audit.length)return;
 validateFees(x.before,x.after,x.actor,privateImage(x.before,x.after),x.changes||[]);
 const snapshot=invoice?.feePolicy250,at=Date.parse(snapshot?.appliedAt);
 if(!snapshot||!Number.isFinite(at)||new Date(at).toISOString()!==snapshot.appliedAt||at>decisionAt||decisionAt-at>60000)throw Error('توقيت سياسة فاتورة التسجيل غير مطابق.');
 // Check the complete chain, including entries after the invoice. Stopping at
 // its first future entry would otherwise hide a later backdated policy edit.
 let last=-Infinity;
 for(const entry of audit){const clock=Date.parse(entry.at);if(!Number.isFinite(clock)||clock<last)throw Error('ترتيب توقيت تدقيق الرسوم غير صالح.');last=clock;}
 const state={...image,settings:copy(image.settings||{}),v12:{...image.v12}};
 for(const table of feeTables)setRows(state,table,copy(rows(x.before,table)));
 const apply=entry=>{const list=rows(state,entry.table),found=list.findIndex(r=>same(r.id,entry.recordId)),value=copy(entry.after);if(found<0)list.push(value);else list[found]=value;};
 let cursor=0;while(cursor<audit.length&&Date.parse(audit[cursor].at)<at)apply(audit[cursor++]);
 let selected=null;
 const consider=()=>{const policy=root.SchoolFeePolicy250.policy(state,invoice.classId);
  if(same(policy?.id||'',snapshot.policyId||'')&&Number(policy?.version||1)===Number(snapshot.policyVersion))selected=Object.fromEntries(feeTables.map(table=>[table,copy(rows(state,table))]));
 };
 consider();
 // Multiple verified edits can share one millisecond. The immutable invoice's
 // policy ID/version identifies the exact prefix, never an arbitrary payload.
 while(cursor<audit.length&&Date.parse(audit[cursor].at)===at){apply(audit[cursor++]);consider();}
 if(!selected)throw Error('سياسة فاتورة التسجيل لا تطابق سلسلة التدقيق المتحققة.');
 for(const table of feeTables)setRows(image,table,selected[table]);
}
function validateCatalogs(b,a,u){for(const p of catalogs){const list=changed(b,a,p);if(!list.length)continue;E().requireRight(b,u,'books',list.some(r=>r.before)?'edit':'add');for(const r of list){if(!r.after)throw Error('تعريف مخزني مرتبط لا يحذف من المزامنة.');if(!String(r.after.name||r.after.fullName||'').trim())throw Error('اسم المورد أو المخزن أو الكتاب مطلوب.');if(r.before)fields(r.before,r.after,['id','createdAt'],'هوية التعريف التاريخية ثابتة');for(const key of ['price','basePrice','lastPurchasePrice','openingQuantity','openingStock','quantity'])if(r.after[key]!=null)numeric(r.after[key]);if(p==='schoolBooks'){E().validateSharedBook489(a,r.after);if(r.after.classId&&!rows(a,'classes').some(c=>same(c.id,r.after.classId))||r.after.subjectId&&!rows(a,'subjects').some(s=>same(s.id,r.after.subjectId)))throw Error('مرجع صف أو مادة الكتاب غير موجود.');if(r.before)for(const key of ['openingQuantity','openingStock','quantity','stock','balance'])if(!D().equal(r.before[key],r.after[key]))throw Error('رصيد الكتاب يتغير بمستند مخزني متحقق فقط.');}}}}
// A validation-local read view: authoritative school/year boundaries still
// come from E.enrolled, and the original duplicate-fee guard still runs.
// No index survives this call or crosses the later stock mutation boundary.
function invoiceReads484(a){
 const scopes=new Map(),byStudent=new Map();
 for(const row of rows(a,'invoices')){const key=String(row.studentId??''),list=byStudent.get(key)||[];list.push(row);byStudent.set(key,list);}
 return {invoices:row=>byStudent.get(String(row.studentId??''))||[],enrolled:row=>{
  const y=year(a,row),key=JSON.stringify([row.classId,y]);let ids=scopes.get(key);
  if(!ids){ids=new Set(E().enrolled({...a,settings:{...a.settings,academicYearId:y}},row.classId).map(s=>String(s.id??'')));scopes.set(key,ids);}
  return ids.has(String(row.studentId??''));
 }};
}
function invoiceContract(b,a,u,row,registrationInvoices=new Set(),reads=invoiceReads484(a),stockSaleId=null,registrarInvoice=null){
 if(row.accountingVersion737!=null&&row.accountingVersion737!==737||row.request?.accountingVersion737!=null&&row.request.accountingVersion737!==row.accountingVersion737||row.source==='erp'&&row.accountingVersion737===737&&row.request?.accountingVersion737!==737)throw Error('إصدار التكامل المحاسبي لا يطابق طلب الفاتورة.');
 if(row.id!==registrarInvoice&&!E().canDocument495(b,u,'invoice','add'))throw Error('ROLE_DOCUMENT_SCOPE495');
 if(!active(row))return;open(b,a,u,row);const pupil=rows(a,'students').find(s=>same(s.id,row.studentId));if(!pupil||!reads.enrolled(row))throw Error('الفاتورة لا تخص طالبًا مسجلًا في الصف والسنة.');
 if(!Array.isArray(row.items)||!row.items.length)throw Error('الفاتورة بلا بنود.');E().assertSharedStock489(a,row.items);let gross=0;const seen=new Set();
 for(const item of row.items){const qty=E().quantity(item.quantity),price=numeric(item.unitPrice);gross=F().round(gross+qty*price);if(item.type==='book'){if(!rows(a,'schoolBooks').some(x=>same(x.id,item.bookId)&&E().bookMatchesClass489(a,x,row.classId))||!rows(a,'schoolWarehouses').some(x=>same(x.id,item.warehouseId)))throw Error('بند الكتاب لا يطابق الكتاب والصف والمخزن.');if(row.accountingVersion737===737){const expected=E().bookCostSnapshot737(b,item.bookId,item.warehouseId,String(row.date||row.createdAt||'').slice(0,10));if(!D().equal(expected,item.bookCost737))throw Error('لقطة تكلفة الكتاب وعملتها ومخزنها لا تطابق مصدر الشراء المحفوظ.');}}else if(item.type==='fee'){
   if(item.servicePeriod695!=null){
    const expected=root.SchoolTransportManagement292Core.invoiceService695(a,row,item,E().currentTransportAssignment(b,row.studentId,year(a,row)));
    if(!item.isTransport||!expected||!D().equal(expected,item.servicePeriod695))throw Error('فترة خدمة النقل لا تطابق الفاتورة وتقويم المدرسة.');
   }
   const key=E().feeCategory(item);if(seen.has(key))throw Error('بند رسوم مكرر.');seen.add(key);
   if(!item.feePlanId&&item.isTransport===true){const expected=E().normalizeTransportItem({...a,settings:{...a.settings,academicYearId:year(a,row)}},item,row.studentId,row.term);fields(expected,item,['busId','routeId','driverId','term','quantity'],'اشتراك النقل لا يطابق الحافلة والمسار');continue;}
   const linkedDefinition571=[...rows(a,'feePlans'),...rows(a,'feeRangePlans')].find(x=>same(x.id,item.feePlanId));
   if(String(linkedDefinition571?.serviceCode||'').startsWith('uniform571:')||item.uniform571!=null||String(item.serviceCode||'').startsWith('uniform571:')){
    if(!active(linkedDefinition571)||item.serviceCode!==linkedDefinition571.serviceCode||item.feeType!=='uniform')throw Error('رابط رسوم الزي في الفاتورة غير صحيح.');
    const expected571=root.SchoolFeeSettings292.uniformInvoiceSnapshot571(a,linkedDefinition571,row.classId,qty,price);
    if(!expected571||!D().equal(expected571,item.uniform571)||row.currency!==expected571.currency)throw Error('لقطة سعر الزي وتكلفة الخياط لا تطابق السياسة.');
   }
   if(registrationInvoices.has(String(row.id)))continue;
   const definition=[...rows(a,'feePlans'),...rows(a,'feeRangePlans')].find(x=>same(x.id,item.feePlanId));if(!definition||!active(definition))throw Error('تعريف رسم الفاتورة غير موجود.');
   fields({feeDefinitionVersion:definition.configurationVersion||1,revenueAccountId:definition.revenueAccountId,collectionAccountId:definition.collectionAccountId||'',minimumPayment:definition.minimumPayment||0},item,['feeDefinitionVersion','revenueAccountId','collectionAccountId','minimumPayment'],'لقطة تعريف الرسم لا تطابق المصدر');
   for(const field of ['feeType','serviceCode','dueDate','feeYearId','feeSchoolType'])if(!String(item[field]||'').trim())throw Error('لقطة إعداد الرسوم غير مكتملة.');
   if(item.feeYearId&&!same(item.feeYearId,year(a,row)))throw Error('بند الرسوم يخص سنة أخرى.');
  }else if(item.type==='inventory'&&item.catalogUniform710===true&&row.source==='erp'){
   const key='catalogUniform710:'+item.itemId;
   if(seen.has(key)||!D().equal(E().catalogUniformLine710(b,u,row.classId,item),item))throw Error('بند الزي لا يطابق الصنف والسعر والمخزن أو تكرر في الفاتورة.');
   seen.add(key);
  }else if(item.type!=='inventory'||stockSaleId!==row.id)throw Error('نوع بند الفاتورة غير صالح.');
 }
 const discount=numeric(row.discount??0);if(discount>gross||Math.abs(F().round(gross-discount)-numeric(row.total))>.001)throw Error('إجمالي الفاتورة لا يطابق بنودها وخصمها.');
 E().assertUniqueFeeItems({...a,invoices:reads.invoices(row)},row,row.items,row.id);F().assertInvoiceAccounts(a,row);if(row.items.some(i=>i.type==='fee')&&!row.feeSettingsSnapshotAt)throw Error('تاريخ تثبيت إعدادات الرسوم مفقود.');
}
function groupLines(lines,bookCost737=false){const result={};for(const l of lines){const debit=numeric(l.debit??0),credit=numeric(l.credit??0);if(debit===0&&credit===0)continue;if(debit&&credit)throw Error('سطر قيد يجمع مدينًا ودائنًا.');const key=['accountId','studentId','supplierId','staffId','financialAccountId','costCenterId','originalCurrency326',...(bookCost737?['invoiceId','bookId','warehouseId','activity737']:[])].map(k=>String(l[k]||'')).join('|');const sum=result[key]??=[0,0];sum[0]=F().round(sum[0]+debit);sum[1]=F().round(sum[1]+credit);}return result;}
// Used only while F.post appends journals to its private replay image, or
// after replay has finished. Management/legacy mutation routes keep full reads.
function journalRead484(d){
 let entryArray=null,lineArray=null,entryCount=0,lineCount=0,bySource=new Map(),byJournal=new Map();
 function update(){
  const entries=rows(d,'v12.journalEntries'),lines=rows(d,'v12.journalLines');
  if(entries!==entryArray||entries.length<entryCount){entryArray=entries;entryCount=0;bySource=new Map();}
  if(lines!==lineArray||lines.length<lineCount){lineArray=lines;lineCount=0;byJournal=new Map();}
  while(entryCount<entries.length){const row=entries[entryCount++];let ids=bySource.get(row.sourceType);if(!ids){ids=new Map();bySource.set(row.sourceType,ids);}const key=String(row.sourceId??''),list=ids.get(key)||[];list.push(row);ids.set(key,list);}
  while(lineCount<lines.length){const row=lines[lineCount++],key=String(row.journalId??''),list=byJournal.get(key)||[];list.push(row);byJournal.set(key,list);}
 }
 return {entries(type,id){update();return bySource.get(type)?.get(String(id??''))||[];},lines(id){update();return byJournal.get(String(id??''))||[];}};
}
function assertJournal(actual,expected,sourceType,sourceId,reads){
 const wanted=reads?reads.expected.entries(sourceType,sourceId):rows(expected,'v12.journalEntries').filter(j=>j.sourceType===sourceType&&same(j.sourceId,sourceId)),found=reads?reads.actual.entries(sourceType,sourceId):rows(actual,'v12.journalEntries').filter(j=>j.sourceType===sourceType&&same(j.sourceId,sourceId));
 if(wanted.length!==1||found.length!==1)throw Error('قيد المصدر مفقود أو مكرر.');const x=wanted[0],y=found[0],transferTotal445=sourceType==='financialTransfer292'&&!Object.hasOwn(x,'total')&&!Object.hasOwn(y,'total');if(y.status!=='posted'||year(actual,y)!==year(expected,x)||date(y.date)!==date(x.date)||!transferTotal445&&Math.abs(numeric(y.total)-numeric(x.total))>.001)throw Error('القيد لا يطابق مصدره وتاريخه وسنته.');
 const bookCost737=['bookCost','bookCost-reversal'].includes(sourceType)&&x.accountingVersion737===737;if(bookCost737)fields(x,y,['invoiceId','accountingVersion737','currency','bookCostIncomplete737','reversesJournalId'],'قيد تكلفة الكتاب لا يطابق مصدره المحاسبي');
 if(!D().equal(groupLines(reads?reads.actual.lines(y.id):rows(actual,'v12.journalLines').filter(l=>same(l.journalId,y.id)),bookCost737),groupLines(reads?reads.expected.lines(x.id):rows(expected,'v12.journalLines').filter(l=>same(l.journalId,x.id)),bookCost737)))throw Object.assign(Error('سطور القيد لا تطابق المستند والنقد والذمة وفرق الصرف.'),{contractSource:sourceType});
}
function legacyInvoiceContract(a,d,u,row,reads){
 const legacy=(reads?reads.entries('invoice',row.id):rows(a,'v12.journalEntries')).find(j=>j.sourceType==='invoice'&&same(j.sourceId,row.id)&&j.yearId==null&&/^JV-\d{7}$/.test(String(j.number||'')));
 if(!legacy)return;
 // index.html's existing postJournal/reconcileAccounting route predates the
 // per-item revenue core. Validate its exact two-line contract, never an
 // arbitrary balanced alternative or an unvalued foreign-currency journal.
 if((row.currency||d.settings.legacyCurrency||d.settings.baseCurrency)!==(d.settings.baseCurrency||'YER')||!same(legacy.createdBy,u.id)||legacy.description!=='إثبات فاتورة '+(row.number||row.id)||date(legacy.date)!==date(row.date)||numeric(legacy.total)!==numeric(row.total))throw Error('قيد الفاتورة التاريخي لا يطابق مسار إنشائه.');
 const previous=rows(d,'v12.journalEntries').find(j=>j.sourceType==='invoice'&&same(j.sourceId,row.id));
 setRows(d,'v12.journalEntries',rows(d,'v12.journalEntries').filter(j=>j!==previous));setRows(d,'v12.journalLines',rows(d,'v12.journalLines').filter(l=>!same(l.journalId,previous?.id)));
 d.v12.journalEntries.push(copy(legacy));const income=/كتاب|book/i.test(String(row.type||row.description||''))?'4102-BOOKS':'4101-FEES';
 d.v12.journalLines.push({journalId:legacy.id,accountId:'1103-AR',debit:Number(row.total),credit:0,studentId:row.studentId},{journalId:legacy.id,accountId:income,debit:0,credit:Number(row.total),studentId:row.studentId});assertJournal(a,d,'invoice',row.id);
}
const voucherFields=['id','number','type','amount','baseAmount','accountAmount','currency','receivedCurrency','receivedAmount','exchangeRate','invoiceExchangeRate','accountCurrency','accountExchangeRate','date','accountId','financialAccountId','costCenterId','paymentMethod','paymentMethodCode','method','partyType','partyId','studentId','staffId','supplierId','invoiceId','purchaseId','category','receiptKind','expenseKind','expensePeriod','description','reference','yearId','status','createdBy','settlementVersion326','settledBaseAmount326','realizedFx326','allocations','allocationPolicy','allocationKey','journalSourceType','journalSourceId'];
function partnerReplayYear431(d,a,row,journal){
 const scope=year(a,row),stored=journal?.yearId;
 // Historical school years may have numeric IDs. Preserve the original
 // journal's representation only after the unchanged source/year guard agrees;
 // coercing the replay setting to a string rejected otherwise identical money.
 if(stored!=null){if(!['string','number'].includes(typeof stored)||!same(stored,scope))throw Error('سنة قيد الشريك لا تطابق مصدر العملية.');d.settings.academicYearId=stored;}
 else d.settings.academicYearId=same(a.settings?.academicYearId,scope)?a.settings.academicYearId:rows(a,'years').find(r=>same(r.id,scope))?.id||scope;
}
function validatePartnerMoney392(b,a,u,d){
 const L=root.SchoolLedger250,l=L.init(d),times=['createdAt','updatedAt','reversedAt','deletedAt'];
 const compare=(expected,value)=>{
  const journalKey=value.status==='reversed'?'reversalJournalId':'journalId',expectedJournal=rows(d,'v12.journalEntries').find(j=>same(j.id,expected[journalKey])),actualJournal=rows(a,'v12.journalEntries').find(j=>same(j.id,value[journalKey]));
  if(!expectedJournal||!actualJournal)throw Error('سجل الشريك يحتاج قيده الأصلي المتحقق.');
  fields(expectedJournal,actualJournal,[...new Set([...Object.keys(expectedJournal),...Object.keys(actualJournal)])].filter(k=>!['id',...times].includes(k)),'قيد الشريك لا يطابق العملية');
  const clean=lines=>lines.map(line=>Object.fromEntries(Object.entries(line).filter(([key])=>!['id','journalId'].includes(key)))).sort((x,y)=>x.line-y.line);
  if(!D().equal(clean(rows(d,'v12.journalLines').filter(x=>same(x.journalId,expectedJournal.id))),clean(rows(a,'v12.journalLines').filter(x=>same(x.journalId,actualJournal.id)))))throw Error('سطور الشريك لا تطابق رأس المال أو أنصبة الأرباح.');
  for(const key of times)if(value[key]!=null&&!Number.isFinite(Date.parse(value[key])))throw Error('تاريخ تدقيق الشريك غير صالح.');
  fields(expected,value,[...new Set([...Object.keys(expected),...Object.keys(value)])].filter(k=>![journalKey,...times].includes(k)),'سجل الشريك لا يطابق مصدره');
 };
 for(const table of ['contributions','distributions']){
  const deltas=changed(b,a,'v12.ledger250.'+table),seen=new Set();
  for(const row of rows(a,'v12.ledger250.'+table)){if(!row?.id||seen.has(String(row.id)))throw Error('معرف عملية الشريك مفقود أو مكرر.');seen.add(String(row.id));}
  for(const r of deltas.filter(r=>r.before)){
   const value=r.after;if(!value)throw Error('عملية الشريك التاريخية لا تحذف.');
   let expected;
   if(r.before.status==='posted'&&value.status==='reversed'){
    const journal=rows(a,'v12.journalEntries').find(j=>same(j.id,value.reversalJournalId));if(!journal)throw Error('قيد عكس الشريك مفقود.');open(b,a,u,journal);partnerReplayYear431(d,a,journal,journal);
    expected=table==='contributions'?L.reverseContribution(d,u,value.id,journal.date,value.reversalReason):L.reverseDistribution(d,u,value.id,journal.date,value.reversalReason);
    // Preserve the exact original reversal number; it contains a clock suffix.
    rows(d,'v12.journalEntries').find(j=>same(j.id,expected.reversalJournalId)).number=journal.number;
    if(table==='contributions'&&value.correctedByContributionId){const correction=rows(a,'v12.ledger250.contributions').find(c=>same(c.id,value.correctedByContributionId)&&same(c.correctsContributionId,value.id));if(!correction||rows(b,'v12.ledger250.contributions').some(c=>same(c.id,correction.id)))throw Error('تصحيح المساهمة بلا أصل جديد مرتبط.');expected.correctedByContributionId=correction.id;}
    compare(expected,value);
   }else if(table==='contributions'&&r.before.status==='reversed'&&value.hidden===true){expected=L.archiveContribution(d,u,value.id);fields(expected,value,[...new Set([...Object.keys(expected),...Object.keys(value)])].filter(k=>!times.includes(k)),'إخفاء المساهمة لا يطابق أصلها');}
   else throw Error('عملية الشريك ثابتة؛ استخدم العكس أو التصحيح الموثق.');
  }
  for(const r of deltas.filter(r=>!r.before)){
   const value=r.after,originalJournal=value&&rows(a,'v12.journalEntries').find(j=>same(j.id,value.journalId)),legacyDistribution=table==='distributions'&&value&&value.createdBy==null&&value.createdAt==null&&value.yearId==null&&originalJournal?.sourceType==='manualJournal'&&same(originalJournal.sourceId,originalJournal.id)&&same(originalJournal.createdBy,u.id);if(!value||value.status!=='posted'||!same(value.createdBy,u.id)&&!legacyDistribution)throw Error('عملية الشريك أو منفذها غير صالح.');open(b,a,u,value);partnerReplayYear431(d,a,value,originalJournal);
   let expected;
   if(table==='contributions'){
    expected=L.contribute(d,u,{partnerId:value.partnerId,financialAccountId:value.financialAccountId,amount:value.originalAmountCents/100,currency:value.currency,exchangeRate:value.exchangeRate,date:value.date,reference:value.reference});
    const journal=rows(d,'v12.journalEntries').find(j=>same(j.id,expected.journalId));expected.id=value.id;journal.sourceId=value.id;journal.number='CAP-'+value.id;
    if(value.correctsContributionId){const prior=l.contributions.find(c=>same(c.id,value.correctsContributionId)&&c.status==='reversed'&&same(c.correctedByContributionId,value.id));if(!prior)throw Error('المساهمة المصححة بلا عكس مرتبط متحقق.');expected.correctsContributionId=prior.id;}
   }else{expected=L.distribute(d,u,{id:value.id,periodId:value.periodId,date:value.date,amount:value.totalCents/100});if(legacyDistribution){for(const key of ['yearId','createdAt','createdBy'])delete expected[key];const journal=rows(d,'v12.journalEntries').find(j=>same(j.id,expected.journalId));journal.sourceType='manualJournal';journal.sourceId=originalJournal.id;}}
   compare(expected,value);
  }
 }
}
function validatePeriods401(b,a,u,d){
 const old=rows(b,'v12.ledger250.periods'),next=a.v12?.ledger250?.periods;if(D().equal(old,next))return;
 if(!Array.isArray(next)||next.some((r,i)=>!r?.id||next.findIndex(x=>same(x?.id,r.id))!==i))throw Error('معرف الفترة المالية مفقود أو مكرر.');
 const deltas=changed(b,a,'v12.ledger250.periods');if(deltas.length!==1)throw Error('اعتمد إقفال أو إعادة فتح فترة واحدة في العملية.');
 for(const key of ['version','analytics','partners','contributions','distributions','adminSupplies'])if(!D().equal(b.v12?.ledger250?.[key],a.v12?.ledger250?.[key]))throw Error('الفترة المالية لا تعدل بيانات الشركاء أو مساهماتهم معها.');
 const change=deltas[0],value=change.after;if(!value)throw Error('الفترة المالية التاريخية لا تحذف.');
 const replay=copy(b);root.SchoolLedger250.init(replay);let expected,clock;
 if(!change.before){
  if(value.kind!=='monthly'||value.status!=='closed'||!root.SchoolCloseReadiness268?.assertReady)throw Error('إقفال السنة يتم عبر دورة السنوات المعتمدة.');
  expected=root.SchoolLedger250.closePeriod(replay,u,{kind:'monthly',from:value.from,to:value.to,reason:value.reason});expected.id=value.id;clock='closedAt';
 }else{
  if(change.before.status!=='closed'||value.status!=='open')throw Error('تغيير الفترة يحتاج إعادة فتح موثقة.');
  expected=root.SchoolLedger250.reopenPeriod(replay,u,value.id,value.reopenReason);clock='reopenedAt';
 }
 if(typeof value[clock]!=='string'||!Number.isFinite(Date.parse(value[clock])))throw Error('توقيت اعتماد الفترة غير صالح.');
 fields(expected,value,[...new Set([...Object.keys(expected),...Object.keys(value)])].filter(k=>![clock,'reopenJournalId'].includes(k)),'الفترة لا تطابق عملية الإقفال أو إعادة الفتح');
 if(expected.reopenJournalId){
  const j=rows(replay,'v12.journalEntries').find(x=>same(x.id,expected.reopenJournalId)),actual=rows(a,'v12.journalEntries').find(x=>same(x.id,value.reopenJournalId));
  if(!j||!actual||rows(b,'v12.journalEntries').some(x=>same(x.id,actual.id))||typeof actual.number!=='string'||!actual.number.startsWith('REOPEN-')||rows(b,'v12.journalEntries').some(x=>x.number===actual.number&&same(x.yearId,actual.yearId)))throw Error('قيد إعادة الفتح مفقود أو مكرر.');
  fields(j,actual,[...new Set([...Object.keys(j),...Object.keys(actual)])].filter(k=>!['id','number','createdAt','updatedAt'].includes(k)),'قيد إعادة الفتح لا يطابق قيد الإقفال');
  for(const k of ['createdAt','updatedAt'])if(!Number.isFinite(Date.parse(actual[k])))throw Error('توقيت قيد إعادة الفتح غير صالح.');
  const clean=list=>list.map(line=>Object.fromEntries(Object.entries(line).filter(([k])=>!['id','journalId'].includes(k)))).sort((x,y)=>x.line-y.line);
  const lines=rows(replay,'v12.journalLines').filter(x=>same(x.journalId,j.id)),actualLines=rows(a,'v12.journalLines').filter(x=>same(x.journalId,actual.id));
  if(!D().equal(clean(lines),clean(actualLines)))throw Error('قيد إعادة الفتح يجب أن يعكس قيد الإقفال كاملاً.');
  d.v12.journalEntries.unshift(copy(actual));d.v12.journalLines.push(...copy(actualLines));
 }else if(value.reopenJournalId!=null&&value.reopenJournalId!=='')throw Error('الفترة الشهرية لا تضيف قيد إعادة فتح مصطنعاً.');
 d.v12.ledger250.periods=copy(next);
}
function validateLedger347(b,a,u,replay){
 const old=b.v12?.ledger250,next=a.v12?.ledger250;if(D().equal(old,next))return replay;
 root.SchoolLedger250.admin(u);if(u.branchId&&u.isFullAdmin!==true)throw Error('إدارة الشركاء والتحليلات والتوريد متاحة لمدير النظام العام فقط.');
 const d=replay||privateImage(b,a),l=root.SchoolLedger250.init(d),allowed=new Set(['version','periods','analytics','partners','contributions','distributions','adminSupplies']);
 if(!next||typeof next!=='object'||Array.isArray(next))throw Error('دفتر الإدارة المالية لا يحذف أو يستبدل بسجل غير صالح.');
 for(const table of ['partners','analytics','adminSupplies']){const ids=new Set();if(!Array.isArray(next[table]))throw Error('قائمة دفتر الإدارة غير صالحة.');for(const r of next[table]){if(!r||!['string','number'].includes(typeof r.id)||!String(r.id)||String(r.id).length>200||ids.has(String(r.id)))throw Error('معرف سجل دفتر الإدارة مفقود أو مكرر.');ids.add(String(r.id));}}
 for(const k of new Set([...Object.keys(l),...Object.keys(next)]))if(!allowed.has(k)&&!D().equal(l[k],next[k]))throw Error('حقل دفتر الإدارة يحتاج حارسه المعتمد.');
 if(!D().equal(l.version,next.version))throw Error('إصدار دفتر الإدارة غير مطابق.');
 validatePeriods401(b,a,u,d);
 for(const table of ['partners','analytics']){
  if(!Array.isArray(next[table]))throw Error('تعريف الشركاء والتحليلات يحتاج قائمة سجلات صالحة.');
  for(const r of changed({v12:{ledger250:old}},a,'v12.ledger250.'+table)){
   if(!r.after)throw Error('التعريف المرتبط لا يحذف من دفتر الإدارة.');const value=r.after,prior=r.before;
   const schema=table==='partners'?['id','name','phone','active','updatedAt','updatedBy']:['id','accountId','code','name','active'];
   for(const k of new Set([...Object.keys(prior||{}),...Object.keys(value)]))if(!schema.includes(k)&&!D().equal(prior?.[k],value[k]))throw Error('حقل تعريف الشريك أو التحليلي غير معتمد.');
   if(typeof value.name!=='string'||!value.name.trim()||value.name.length>200||typeof value.active!=='boolean'||value.updatedBy!=null&&!same(value.updatedBy,u.id)||value.updatedAt!=null&&!Number.isFinite(Date.parse(value.updatedAt)))throw Error('بيانات تعريف الشريك أو التحليلي غير صالحة.');
   if(table==='partners'&&(typeof value.phone!=='string'||value.phone.length>40)||table==='analytics'&&(typeof value.code!=='string'||!value.code.trim()||value.code.length>100))throw Error('بيانات الاتصال أو الرمز التحليلي غير صالح.');
   const expected=table==='partners'?root.SchoolLedger250.partnerSave(d,u,value):root.SchoolLedger250.analyticSave(d,u,value);expected.id=value.id;
   fields(expected,value,[...new Set([...Object.keys(expected),...Object.keys(value)])].filter(k=>!['updatedAt','updatedBy'].includes(k)),'تعريف دفتر الإدارة لا يطابق مصدره');
  }
 }
 validatePartnerMoney392(b,a,u,d);
 if(!Array.isArray(next.adminSupplies))throw Error('سندات توريد الإدارة تحتاج قائمة صالحة.');
 for(const r of changed({v12:{ledger250:old}},a,'v12.ledger250.adminSupplies')){
  if(r.before){
   const value=r.after,journal=value&&rows(a,'v12.journalEntries').find(j=>same(j.id,value.reversalJournalId));
   if(r.before.status!=='posted'||value?.status!=='reversed'||!journal||!Number.isFinite(Date.parse(value.reversedAt)))throw Error('سند توريد الإدارة الأصلي ثابت؛ التصحيح يحتاج حارس العكس الكامل.');
   open(b,a,u,journal);partnerReplayYear431(d,a,journal,journal);
   const expected=root.SchoolLedger250.reverseAdminSupply(d,u,value.id,journal.date,value.reversalReason),entry=rows(d,'v12.journalEntries').find(j=>same(j.id,expected.reversalJournalId));entry.number=journal.number;
   fields(expected,value,[...new Set([...Object.keys(expected),...Object.keys(value)])].filter(k=>!['reversalJournalId','reversedAt'].includes(k)),'عكس توريد الإدارة لا يطابق أصله');
   for(const key of ['createdAt','updatedAt'])if(!Number.isFinite(Date.parse(journal[key]))||Math.abs(Date.parse(journal[key])-Date.parse(value.reversedAt))>1000)throw Error('توقيت قيد عكس التوريد لا يطابق قراره.');
   fields(entry,journal,[...new Set([...Object.keys(entry),...Object.keys(journal)])].filter(k=>!['id','createdAt','updatedAt'].includes(k)),'قيد عكس التوريد لا يطابق أصله');
   assertJournal(a,d,entry.sourceType,entry.sourceId);continue;
  }
  const value=r.after;if(!value||value.status!=='posted'||!same(value.createdBy,u.id)||!Number.isFinite(Date.parse(value.createdAt))||typeof value.number!=='string'||!value.number.trim()||value.number.length>100||!Number.isSafeInteger(value.originalAmountCents)||value.originalAmountCents<=0||!Number.isSafeInteger(value.amountCents)||value.amountCents<=0)throw Error('سند توريد الإدارة أو منفذه غير صالح.');
  const allowedFields=['id','number','date','financialAccountId','amountCents','originalAmountCents','currency','exchangeRate','baseCurrency','reference','description','journalId','status','createdAt','createdBy','createdByName'];if(Object.keys(value).some(k=>!allowedFields.includes(k)))throw Error('حقل سند توريد الإدارة غير معتمد.');
  if(l.adminSupplies.some(s=>s.number===value.number&&year(d,s)===year(a,value)))throw Error('رقم سند توريد الإدارة مكرر.');open(b,a,u,value);
  const number=root.SchoolV60Core.nextNumber;let expected;
  try{root.SchoolV60Core.nextNumber=(db,type)=>type==='supply'?value.number:number(db,type);expected=root.SchoolLedger250.supplyAdmin(d,u,{...copy(value),amount:value.originalAmountCents/100});}finally{root.SchoolV60Core.nextNumber=number;}
  const generatedId=expected.id,journal=rows(d,'v12.journalEntries').find(j=>same(j.id,expected.journalId));
  expected.id=value.id;journal.sourceId=value.id;journal.number='HQJ-'+value.id;
  fields(expected,value,allowedFields.filter(k=>!['journalId','createdAt'].includes(k)),'توريد الإدارة لا يطابق الصندوق والعملة والمصدر');
  const actual=rows(a,'v12.journalEntries').filter(j=>j.sourceType==='upperAdministrationSupply250'&&same(j.sourceId,value.id));
  if(actual.length!==1||!same(actual[0].id,value.journalId))throw Error('قيد التوريد لا يرتبط بسنده.');
  fields(journal,actual[0],['number','date','description','reference','sourceType','sourceId','status','total','yearId','createdBy','createdByName'],'قيد توريد الإدارة لا يطابق المصدر');
  assertJournal(a,d,'upperAdministrationSupply250',value.id);
  const expectedLines=rows(d,'v12.journalLines').filter(t=>same(t.journalId,journal.id)).sort((x,y)=>x.line-y.line),actualLines=rows(a,'v12.journalLines').filter(t=>same(t.journalId,value.journalId)).sort((x,y)=>x.line-y.line);
  if(expectedLines.length!==actualLines.length)throw Error('عدد سطور توريد الإدارة غير مطابق.');for(let i=0;i<expectedLines.length;i++)fields(expectedLines[i],actualLines[i],['accountId','debit','credit','memo','financialAccountId','analyticAccountId','accountCurrency','accountExchangeRate','accountAmount','yearId'],'سطر توريد الإدارة لا يطابق مصدره');
  if(generatedId===value.id&&l.adminSupplies.filter(s=>same(s.id,value.id)).length!==1)throw Error('معرف سند التوريد مكرر.');
 }
 return d;
}
function deferredPurchaseMirrors350(b,a,u,d,newVouchers){
 for(const change of changed(b,a,'bookPurchases').filter(r=>r.before&&r.after)){
  const value=change.after,prior=change.before,id=value.id;
  if(newVouchers.some(v=>same(v.purchaseId,id))||['paid','paidCash','paidBank','credit','paymentStatus'].every(k=>D().equal(prior[k],value[k])))continue;
  const origins=rows(b,'financialVouchers').filter(v=>active(v)&&v.status==='posted'&&v.type==='payment'&&same(v.purchaseId,id)).sort((l,r)=>String(l.createdAt).localeCompare(String(r.createdAt))||String(l.id).localeCompare(String(r.id)));
  if(!origins.length||Number(value.paid)<Number(prior.paid)||Number(value.paidCash)<Number(prior.paidCash||0)||Number(value.paidBank)<Number(prior.paidBank||0))throw Error('تصحيح رصيد الشراء يحتاج سندات صرف أصلية مكتملة؛ لا يخفض الرصيد يدويًا.');
  const replay=privateImage(b,a),ids=new Set(origins.map(v=>String(v.id))),sources=new Set(origins.map(v=>v.journalSourceType+'|'+v.journalSourceId));
  replay.financialVouchers=replay.financialVouchers.filter(v=>!ids.has(String(v.id)));
  replay.expenses=replay.expenses.filter(e=>!ids.has(String(e.voucherId)));
  const journals=new Set(replay.v12.journalEntries.filter(j=>sources.has(j.sourceType+'|'+j.sourceId)).map(j=>String(j.id)));
  replay.v12.journalEntries=replay.v12.journalEntries.filter(j=>!journals.has(String(j.id)));replay.v12.journalLines=replay.v12.journalLines.filter(l=>!journals.has(String(l.journalId)));
  const purchase=map(replay,'bookPurchases').get(String(id));Object.assign(purchase,{paid:0,paidCash:0,paidBank:0,credit:Number(purchase.total),paymentStatus:'credit'});
  for(const origin of origins){
   const creator=rows(b,'users').find(v=>same(v.id,origin.createdBy));
   if(!creator||!same(year(b,origin),year(b,prior))||prior.supplierId&&!same(origin.supplierId,prior.supplierId)||origin.allocations?.length||origin.journalSourceType!=='expense'||!same(origin.journalSourceId,'E-'+origin.id))throw Error('مصدر رصيد الشراء أو سنة السند غير مطابق.');
   replay.settings.academicYearId=year(b,prior);const expected=F().post(replay,creator,{...copy(origin),amount:origin.receivedAmount??origin.amount,currency:origin.receivedCurrency||origin.currency});
   fields(expected,origin,voucherFields,'سند تصحيح رصيد الشراء لا يطابق أصله');assertJournal(b,replay,expected.journalSourceType,expected.journalSourceId);
   const mirrors=rows(b,'expenses').filter(e=>same(e.voucherId,origin.id));if(mirrors.length!==1)throw Error('سند رصيد الشراء يحتاج مرآة صرف أصلية واحدة.');
   fields(map(replay,'expenses').get('E-'+origin.id),mirrors[0],voucherFields.filter(k=>!['journalSourceType','journalSourceId'].includes(k)).concat('id','voucherId'),'مرآة صرف رصيد الشراء غير مطابقة');
  }
  fields(purchase,value,['paid','paidCash','paidBank','credit','paymentStatus'],'رصيد الشراء لا يطابق جميع سنداته الأصلية');
  Object.assign(map(d,'bookPurchases').get(String(id)),{paid:purchase.paid,paidCash:purchase.paidCash,paidBank:purchase.paidBank,credit:purchase.credit,paymentStatus:purchase.paymentStatus});
 }
}
function deferredInvoiceMirrors426(b,a,u,d,newVouchers){
 for(const change of changed(b,a,'invoices').filter(r=>r.before&&r.after)){
  const value=change.after,prior=change.before,id=value.id;
  if(newVouchers.some(v=>same(v.invoiceId,id)||Array.isArray(v.allocations)&&v.allocations.some(allocation=>allocation?.targetType==='invoice'&&same(allocation.targetId,id)))||['paid','paidCash','paidBank','remaining','paymentStatus'].every(k=>D().equal(prior[k],value[k])))continue;
  const origins=rows(b,'financialVouchers').filter(v=>active(v)&&v.status==='posted'&&v.type==='receipt'&&same(v.invoiceId,id)).sort((l,r)=>String(l.createdAt).localeCompare(String(r.createdAt))||String(l.id).localeCompare(String(r.id)));
  if(!origins.length||Number(prior.creditApplied||0)!==0||Number(value.paid)<Number(prior.paid||0)||Number(value.paidCash)<Number(prior.paidCash||0)||Number(value.paidBank)<Number(prior.paidBank||0))throw Error('تصحيح رصيد الفاتورة يحتاج سندات قبض أصلية مكتملة؛ لا يخفض الرصيد يدويًا.');
  const ids=new Set(origins.map(v=>String(v.id))),sources=new Set(origins.map(v=>v.journalSourceType+'|'+v.journalSourceId));
  if(rows(b,'payments').some(p=>active(p)&&same(p.invoiceId,id)&&!origins.some(v=>F().linked(v,p))))throw Error('رصيد الفاتورة يتضمن حركة قديمة تحتاج تحقق مصدرها قبل التصحيح.');
  const replay=privateImage(b,a);replay.financialVouchers=replay.financialVouchers.filter(v=>!ids.has(String(v.id)));replay.payments=replay.payments.filter(p=>!ids.has(String(p.voucherId)));
  const journals=new Set(replay.v12.journalEntries.filter(j=>sources.has(j.sourceType+'|'+j.sourceId)).map(j=>String(j.id)));
  replay.v12.journalEntries=replay.v12.journalEntries.filter(j=>!journals.has(String(j.id)));replay.v12.journalLines=replay.v12.journalLines.filter(l=>!journals.has(String(l.journalId)));
  const invoice=map(replay,'invoices').get(String(id));Object.assign(invoice,{paid:0,paidCash:0,paidBank:0,remaining:Number(invoice.total),paymentStatus:'credit'});
  for(const origin of origins){
   const creator=rows(b,'users').find(v=>same(v.id,origin.createdBy));
   if(!creator||!same(year(b,origin),year(b,prior))||!same(origin.studentId,prior.studentId)||origin.allocations?.length||origin.journalSourceType!=='payment'||!same(origin.journalSourceId,'P-'+origin.id))throw Error('مصدر رصيد الفاتورة أو سنة سند القبض غير مطابق.');
   replay.settings.academicYearId=year(b,prior);const expected=F().post(replay,creator,{...copy(origin),amount:origin.receivedAmount??origin.amount,currency:origin.receivedCurrency||origin.currency});
   fields(expected,origin,voucherFields,'سند تصحيح رصيد الفاتورة لا يطابق أصله');assertJournal(b,replay,expected.journalSourceType,expected.journalSourceId);
   const mirrors=rows(b,'payments').filter(p=>same(p.voucherId,origin.id));if(mirrors.length!==1)throw Error('سند رصيد الفاتورة يحتاج مرآة قبض أصلية واحدة.');
   fields(map(replay,'payments').get('P-'+origin.id),mirrors[0],voucherFields.filter(k=>!['journalSourceType','journalSourceId'].includes(k)).concat('id','voucherId'),'مرآة قبض رصيد الفاتورة غير مطابقة');
  }
  fields(invoice,value,['paid','paidCash','paidBank','remaining','paymentStatus'],'رصيد الفاتورة لا يطابق جميع سنداتها الأصلية');
  Object.assign(map(d,'invoices').get(String(id)),{paid:invoice.paid,paidCash:invoice.paidCash,paidBank:invoice.paidBank,remaining:invoice.remaining,paymentStatus:invoice.paymentStatus});
 }
}
// One exact traversal proves all three historical rows equal. Unlike two
// separate equality walks, it does not allocate four key arrays per object.
function equalThree432(a,b,c){
 if(a===b&&a===c)return true;
 if(!a||!b||!c||typeof a!=='object'||typeof b!=='object'||typeof c!=='object')return D().equal(a,b)&&D().equal(a,c);
 const array=Array.isArray(a);if(array!==Array.isArray(b)||array!==Array.isArray(c))return false;
 if(array){if(a.length!==b.length||a.length!==c.length)return false;for(let i=0;i<a.length;i++)if(!equalThree432(a[i],b[i],c[i]))return false;return true;}
 let left=0,middle=0,right=0;for(const key in a)if(Object.hasOwn(a,key)){left++;if(!Object.hasOwn(b,key)||!Object.hasOwn(c,key)||!equalThree432(a[key],b[key],c[key]))return false;}
 for(const key in b)if(Object.hasOwn(b,key))middle++;for(const key in c)if(Object.hasOwn(c,key))right++;return left===middle&&left===right;
}
// Reconstruct complete correction chains, including a replacement corrected
// again before the same offline batch is uploaded. Every edge is new and
// unique; the unchanged final comparison still proves every monetary row.
function correctionRecord490(row){return row&&['correctsVoucherId','correctedByVoucherId','correctsVoucherNumber','correctionReason'].some(key=>Object.hasOwn(row,key));}
function correctionSteps490(b,a,u,cancelled){
 const prior=map(b,'financialVouchers'),current=map(a,'financialVouchers'),added=rows(a,'financialVouchers').filter(v=>!prior.has(String(v.id))),used=new Set(),newRoots=new Set(cancelled.filter(r=>!r.before).map(r=>String(r.id))),steps=[];
 for(const change of cancelled){let original=change.after;while(original.correctedByVoucherId){
  const id=String(original.correctedByVoucherId),replacement=current.get(id),continues=!!replacement?.correctedByVoucherId;
  if(!replacement||prior.has(id)||used.has(id)||!same(replacement.correctsVoucherId,original.id)||!same(replacement.correctsVoucherNumber,original.number)||!same(replacement.createdBy,u.id))throw Error('سلسلة التصحيح تحتاج بديلًا جديدًا واحدًا مرتبطًا بأصله ومنفذه.');
  if(original.status!=='cancelled'||original.cancelled!==true||!same(original.cancelledBy,u.id)||typeof original.correctionReason!=='string'||(continues?active(replacement)||replacement.status!=='cancelled':!active(replacement)||replacement.status!=='posted'||replacement.correctionReason!==original.correctionReason))throw Error('حالة طرفي التصحيح أو سبب آخر بديل غير متطابق.');
  used.add(id);steps.push({original,replacement,order:steps.length});original=replacement;
 }}
 for(const row of added)if(correctionRecord490(row)&&!used.has(String(row.id))&&!newRoots.has(String(row.id)))throw Error('طرف تصحيح غير مرتبط بسلسلة أصلية كاملة.');
 return steps;
}
// The UI appends audit/usage bookkeeping to a real voucher correction. These
// are not financial definitions. Audit rows still pass Infrastructure338;
// counters still pass the native epoch/rebase guards before SQL is committed.
// Only same-epoch, non-decreasing metadata is compatible with this boundary.
function reversalBookkeeping517(x){
 const selected=(x.changes||[]).filter(c=>c.path?.[0]==='v12'&&['operationCount','schoolLicenseUsage'].includes(c.path[1]));
 if(!selected.length)return false;
 const b=x.before.v12||{},a=x.after.v12||{},prior=b.schoolLicenseUsage,next=a.schoolLicenseUsage;
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 if(!prior||!next||Array.isArray(prior)||Array.isArray(next)||!D().equal(b.schoolLicense,a.schoolLicense)||!same(prior.schoolId,x.before.settings?.schoolCode)||!same(next.schoolId,prior.schoolId)||!prior.schoolId)throw Error('بيانات استهلاك العكس لا تطابق فترة ترخيص المدرسة.');
 for(const name of new Set([...Object.keys(prior),...Object.keys(next)]))if(!['trialUsed','licenseUsed','history','updatedAt'].includes(name)&&!D().equal(prior[name],next[name]))throw Error('لا تغيّر هوية الترخيص مع عكس سند مالي.');
 for(const key of ['trialUsed','licenseUsed'])if(!safe(prior[key])||!safe(next[key])||next[key]<prior[key])throw Error('لا يمكن تخفيض عداد الاستخدام مع عكس سند مالي.');
 if(!safe(b.operationCount)||!safe(a.operationCount)||a.operationCount<b.operationCount)throw Error('عداد العمليات المصاحب للعكس غير صالح.');
 const history=next.history,oldHistory=prior.history;
 if(!Array.isArray(history)||!Array.isArray(oldHistory)||history.length>80)throw Error('سجل استهلاك العكس غير صالح.');
 const seen=new Set(),old=new Map(oldHistory.map(r=>[String(r.id||''),r]));
 for(const row of history){
  if(!row||typeof row!=='object'||typeof row.id!=='string'||!row.id||seen.has(row.id))throw Error('معرف استهلاك العكس مفقود أو مكرر.');
  seen.add(row.id);const previous=old.get(row.id);
  if(previous){if(!D().equal(previous,row))throw Error('لا يمكن إعادة كتابة استهلاك سابق ضمن العكس.');}
  else if(!same(row.schoolId,next.schoolId)||String(row.licenseId||'')!==String(next.licenseId||'')||!['trial','license'].includes(row.mode)||typeof row.time!=='string'||!Number.isFinite(Date.parse(row.time))||String(row.user||'')!==String(x.actor.username||''))throw Error('استهلاك العكس لا يطابق المدرسة أو المنفذ.');
 }
 if(selected.some(c=>c.path[1]==='operationCount'?c.path.length!==2||c.afterExists!==true:c.path.length<3||!['trialUsed','licenseUsed','history','updatedAt'].includes(c.path[2])))throw Error('تغيير استهلاك غير معتمد ضمن العكس.');
 return true;
}
function reversal431(x){
 const {before:b,after:a,actor:u,changes}=x,returns=['purchaseReturns','studentInvoiceReturns'],cancelled=changed(b,a,'financialVouchers').filter(r=>r.before&&active(r.before)&&r.after&&!active(r.after)),newReturns=returns.flatMap(table=>changed(b,a,table).filter(r=>!r.before).map(r=>({table,value:r.after}))),transfers=changed(b,a,'stockTransfers');
 const newCorrections490=changed(b,a,'financialVouchers').filter(r=>!r.before&&correctionRecord490(r.after));
 if(!cancelled.length&&!newReturns.length&&!transfers.length&&!newCorrections490.length)return false;
 const transportCancellations432=changed(b,a,'transportAssignments').filter(r=>r.before&&active(r.before)&&r.after?.status==='cancelled'&&rows(a,'transportHistory292').some(h=>h.action==='cancelSubscription'&&same(h.assignmentId,r.id)&&!map(b,'transportHistory292').has(String(h.id))));
 const tables=[...docTables,...returns,'stockTransfers','transportAssignments',...(transportCancellations432.length?['transportHistory292']:[])],extensions=['journalEntries','journalLines','operationLedger','notifications'];
 const usage517=reversalBookkeeping517(x);
 if(!changes.every(c=>tables.includes(c.path?.[0])||c.path?.[0]==='v12'&&(extensions.includes(c.path[1])||c.path[1]==='auditChain'||usage517&&['operationCount','schoolLicenseUsage'].includes(c.path[1]))||c.path?.[0]==='v6AuditLog'))throw Error('اعتمد العكس أو المردود مستقلاً عن تعديل التعريفات أو الأرصدة.');
 const d=privateImage(b,a);for(const key of ['bookDistributions','transportAssignments','inventoryCounts292','warehousePermissions292','inventoryReservations292','inventoryMovements292','goodsReceipts292','inventoryOpeningBalances'])d[key]=copy(rows(b,key));
 if(transportCancellations432.length)for(const key of ['transportPolicies292','transportRequests292','transportWaitlist292','transportHistory292','routeStops292','studentGuardians292'])d[key]=copy(rows(b,key));
 d.v12.notifications=copy(rows(b,'v12.notifications'));
 const RealDate=root.Date,clocks=new Set(),clockKeys=new Set(['createdAt','updatedAt','cancelledAt','returnedAt','reversedAt','at']),generated=new Map();
 function at(stamp,work){if(typeof stamp!=='string'||!Number.isFinite(Date.parse(stamp)))throw Error('توقيت العكس أو المردود غير صالح.');clocks.add(Date.parse(stamp));try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};return work();}finally{root.Date=RealDate;}}
 const newRoots490=newCorrections490.filter(r=>r.after.correctedByVoucherId&&!r.after.correctsVoucherId),corrections490=correctionSteps490(b,a,u,[...cancelled,...newRoots490]),corrected490=new Set(corrections490.map(step=>String(step.original.id))),prior490=map(b,'financialVouchers'),created490=new Set();
 const work490=[...newRoots490.map((r,i)=>({original:r.after,post490:true,order:-newRoots490.length+i})),...corrections490,...cancelled.filter(r=>!corrected490.has(String(r.id))).map((r,i)=>({original:r.after,order:corrections490.length+i}))];
 const positions490=new Map(rows(a,'financialVouchers').map((v,i)=>[String(v.id),i])),stamp490=step=>step.original[step.post490?'createdAt':'cancelledAt'],postedId490=step=>step.post490?step.original.id:step.replacement?.id;
 work490.sort((l,r)=>Date.parse(stamp490(l))-Date.parse(stamp490(r))||(postedId490(l)&&postedId490(r)?positions490.get(String(postedId490(r)))-positions490.get(String(postedId490(l))):l.order-r.order));
 const input490=row=>({...copy(row),amount:row.receivedAmount??row.amount,currency:row.receivedCurrency||row.currency,allocations:row.allocations?row.allocations.map(v=>({targetType:v.targetType,targetId:v.targetId,amount:v.amount})):undefined});
 while(work490.length){
  // A same-clock child can sort before its parent. Only replay it once its
  // source has actually been created by a verified earlier posting.
  const index490=work490.findIndex(step=>step.post490||prior490.has(String(step.original.id))||created490.has(String(step.original.id)));if(index490<0)throw Error('سلسلة التصحيح دورية أو مصدرها غير متاح.');
  const {original,replacement,post490}=work490.splice(index490,1)[0];E().requireRight(b,u,'finance','delete');open(b,a,u,prior490.get(String(original.id))||original);
  if(post490){if(!same(original.createdBy,u.id))throw Error('منفذ أصل التصحيح الجديد غير مطابق.');d.settings.academicYearId=rows(a,'years').find(y=>same(y.id,year(a,original))).id;at(original.createdAt,()=>F().post(d,u,input490(original)));created490.add(String(original.id));}
  else if(replacement){open(b,a,u,replacement);d.settings.academicYearId=rows(a,'years').find(y=>same(y.id,year(a,replacement))).id;
   // Intermediate reasons are overwritten by the next canonical correction.
   // Replay each step's original reason; compare() proves the final lineage.
   const input={...input490(replacement),correctionReason:original.correctionReason===''?' ':original.correctionReason};
   at(original.cancelledAt,()=>F().correct(d,u,original.id,input));created490.add(String(replacement.id));
  }else{const audited=rows(a,'v12.operationLedger').some(row=>row.kind==='financialCancellation292'&&same(row.recordId,original.id)&&!map(b,'v12.operationLedger').has(String(row.id)));at(original.cancelledAt,()=>{if(audited)F().deleteVoucher(d,u,original.id);else F().cancel(d,u,original.id);});}
 }
 for(const {table,value}of newReturns){if(!value||!same(value.createdBy,u.id)||typeof value.id!=='string'||value.id.length>200||!value.id)throw Error('هوية المردود أو منفذه غير صالح.');const source=table==='purchaseReturns'?'bookPurchases':'invoices',sourceId=value[table==='purchaseReturns'?'purchaseId':'invoiceId'],original=map(b,source).get(String(sourceId));if(!original)throw Error('المردود يحتاج فاتورة أصلية قائمة.');open(b,a,u,original);d.settings.academicYearId=rows(a,'years').find(y=>same(y.id,year(a,original))).id;
  const linked432=table==='studentInvoiceReturns'?transportCancellations432.filter(r=>same(r.before.invoiceId,sourceId)):[];if(linked432.length>1)throw Error('إلغاء النقل يحتاج اشتراكًا أصليًا واحدًا.');
  const row=at(value.createdAt,()=>{if(!linked432.length)return table==='purchaseReturns'?E().returnPurchase(d,u,sourceId,value.reason):E().returnStudentInvoice(d,u,sourceId,value.reason);const record=linked432[0];if(!root.SchoolTransportManagement292Core||!same(record.after.refundRecordId,value.id)||Number(original.paid||0)>0)throw Error('إلغاء النقل لا يطابق مردود فاتورته غير المسددة.');const owned432=root.__nativeOwnedTransportReplay432;try{root.__nativeOwnedTransportReplay432=d;return root.SchoolTransportManagement292Core.cancelAssignment(d,u,record.id,{isOnline:true,reason:value.reason,refundAmount:record.after.refundAmount}).financial;}finally{if(owned432===undefined)delete root.__nativeOwnedTransportReplay432;else root.__nativeOwnedTransportReplay432=owned432;}}),oldId=row?.id;if(!oldId)throw Error('المردود المتحقق غير مكتمل.');generated.set(String(oldId),value.id);row.id=value.id;map(d,source).get(String(sourceId)).returnId=value.id;
 }
 for(const r of transfers){if(r.before||!r.after||!same(r.after.createdBy,u.id))throw Error('حركة نقل المخزون التاريخية ثابتة.');open(b,a,u,r.after);d.settings.academicYearId=rows(a,'years').find(y=>same(y.id,year(a,r.after))).id;at(r.after.updatedAt,()=>E().transfer(d,u,copy(r.after)));}
 // Random audit identifiers are transport details. Bind each new identifier to
 // one unique replayed business record before comparing every other field.
 for(const p of ['v12.operationLedger','v12.notifications','transportHistory292'].filter(p=>p!=='transportHistory292'||transportCancellations432.length)){const old=map(b,p),actual=rows(a,p).filter(r=>!old.has(String(r.id))),expected=rows(d,p).filter(r=>!old.has(String(r.id)));if(actual.length!==expected.length)throw Error('تدقيق العكس أو إشعاره غير مكتمل.'+' '+p+' '+actual.length+'/'+expected.length);const seen=new Set();for(const e of expected){const matches=actual.filter(v=>!seen.has(String(v.id))&&(p==='transportHistory292'?v.action===e.action&&same(v.assignmentId,e.assignmentId):p.endsWith('operationLedger')?v.kind===e.kind&&v.action===e.action&&same(v.recordId,e.recordId):v.title===e.title&&v.message===e.message&&D().equal(v.recipients,e.recipients)));if(matches.length!==1)throw Error('تدقيق العكس أو مستلمه غير مطابق.');const v=matches[0];seen.add(String(v.id));generated.set(String(e.id),v.id);if(e.kind==='transportManagement292'&&e.operationId!==v.operationId)generated.set(String(e.operationId),v.operationId);e.id=v.id;}}
 const aliasFields432=new Set(['id','operationId','recordId','returnId','refundRecordId','financialId']);
 function aliases432(value,key=''){if(Array.isArray(value))return value.map(v=>aliases432(v,key));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,aliases432(v,key)]));return aliasFields432.has(key)&&typeof value==='string'&&generated.has(value)?generated.get(value):value;}
 function auditClocks432(normal,actual,prior){if(!normal||!actual||typeof normal!=='object'||typeof actual!=='object')return;for(const key of Object.keys(normal)){if(key==='before')continue;if(clockKeys.has(key)&&!D().equal(normal[key],actual[key])&&!D().equal(prior?.[key],normal[key])){const t=Date.parse(actual[key]),expectedClock432=Date.parse(normal[key]);if(!Number.isFinite(t)||!Number.isFinite(expectedClock432)||![...clocks].some(c=>Math.abs(c-t)<=1000)||![...clocks].some(c=>Math.abs(c-expectedClock432)<=1000))throw Error('توقيت تدقيق العكس لا يطابق مصدره.');normal[key]=actual[key];}else if(normal[key]&&typeof normal[key]==='object')auditClocks432(normal[key],actual[key],prior?.[key]);}}
 function compare(p){const before=map(b,p),expected=rows(d,p),actual=map(a,p);if(actual.size!==rows(a,p).length||expected.length!==actual.size)throw Error('سجلات العكس أو المردود ناقصة أو مكررة: '+p);for(const e of expected){const v=actual.get(String(e.id));if(!v)throw Error('سجل العكس أو المردود غير مرتبط: '+p);const prior=before.get(String(e.id));if(prior&&equalThree432(prior,e,v))continue;const normal=transportCancellations432.length?aliases432(e):copy(e);for(const key of clockKeys)if(!D().equal(prior?.[key],e[key])&&!D().equal(e[key],v[key])){if(key==='updatedAt'&&prior&&D().equal(v[key],prior[key])){if(Object.hasOwn(v,key))normal[key]=v[key];else delete normal[key];continue;}const t=Date.parse(v[key]);if(!Number.isFinite(t)||![...clocks].some(c=>Math.abs(c-t)<=1000))throw Error('توقيت أثر العكس لا يطابق القرار: '+p+'.'+key);normal[key]=v[key];}if(transportCancellations432.length&&!prior&&(p==='v12.operationLedger'||p==='transportHistory292'))auditClocks432(normal,v,prior);if(!D().equal(normal,v))throw Error('العكس أو المردود لا يطابق مصدره الكامل: '+p);}}
 for(const p of [...tables,...extensions.map(k=>'v12.'+k)])compare(p);
 return true;
}
// Reconstruct authorized manual postings and their exact reversal. Never add a
// caller-supplied source to the allow-list without replaying its full contract.
function replayManual524(x,d,management){
 const {before:b,after:a,actor:u}=x,K=root.SchoolAccountingV56Core,L=root.SchoolLedger250,heads=changed(b,a,'v12.journalEntries'),old=map(b,'v12.journalEntries'),managed=new Set(),events=[];
 for(const change of heads){const j=change.after;
  if(!change.before&&j?.sourceType==='manualJournal')events.push({kind:'post',j,stamp:j.createdAt});
  if(j?.sourceType==='manualJournal'&&j.status==='reversed'&&(!change.before||change.before.status==='posted')){
   const reversals=rows(a,'v12.journalEntries').filter(r=>!old.has(String(r.id))&&r.sourceType==='reversal'&&same(r.sourceId,j.id)&&same(r.reversesJournalId,j.id));
   if(reversals.length!==1)throw Error('عكس القيد اليدوي يحتاج قيدًا عكسيًا جديدًا واحدًا مرتبطًا بأصله.');events.push({kind:'reverse',j,reversal:reversals[0],stamp:j.reversedAt});
  }
 }
 if(!events.length)return managed;
 E().requireRight(b,u,'finance','add');L.admin(u);
 const RealDate=root.Date;
 const at=(stamp,work)=>{if(typeof stamp!=='string'||!Number.isFinite(Date.parse(stamp)))throw Error('توقيت القيد اليدوي غير صالح.');try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};return work();}finally{root.Date=RealDate;}};
 const relink=(entry,actual)=>{const generated=entry.id;entry.id=actual.id;if(entry.sourceType==='manualJournal')entry.sourceId=actual.id;for(const line of d.v12.journalLines)if(same(line.journalId,generated)){line.journalId=actual.id;line.id=String(actual.id)+'-'+line.line;}};
 const verifyParties=lines=>{for(const line of lines){
  for(const [field,table]of [['studentId','students'],['staffId','staff'],['supplierId','suppliers']])if(line[field]!=null&&line[field]!==''){
   const party=rows(a,table).find(p=>same(p.id,line[field]));if(!party)throw Error('طرف القيد اليدوي غير موجود: '+field);
   if(u.branchId&&u.isFullAdmin!==true&&!same(root.SchoolRolePermissions292Core.recordBranch(a,party),u.branchId))throw Error('طرف القيد اليدوي خارج فرع المستخدم.');
  }
  const party=line.accountId==='1103-AR'?'studentId':line.accountId==='2101-AP'?'supplierId':line.accountId==='1105-ADVANCES'?'staffId':'';
  if(party&&!line[party])throw Error('حدد الطرف الفعلي في حساب الذمم أو السلف.');
  if(['1101-CASH','1102-BANK'].includes(line.accountId))F().authorizeAccount(u,line.financialAccountId);
 }};
 events.sort((l,r)=>Date.parse(l.stamp)-Date.parse(r.stamp)||(l.kind===r.kind?String(l.j.id).localeCompare(String(r.j.id)):l.kind==='post'?-1:1));
 for(const event of events){const j=event.j;
  if(event.kind==='post'){
   if(!same(j.createdBy,u.id)||!same(j.sourceId,j.id)||!['posted','reversed'].includes(j.status)||typeof j.description!=='string'||!j.description.trim()||j.description.length>500||String(j.reference||'').length>80||String(j.number||'').length>100)throw Error('هوية القيد اليدوي أو بياناته غير صالحة.');
   open(b,a,u,j);const lines=rows(a,'v12.journalLines').filter(l=>same(l.journalId,j.id)).sort((l,r)=>l.line-r.line);verifyParties(lines);
   const entry=at(j.createdAt,()=>{
    if(j.withdrawal524){if(j.withdrawal524.version!==1)throw Error('إصدار تسوية الانسحاب غير معتمد.');return K.postWithdrawal524(d,u,{...copy(j.withdrawal524),date:j.date});}
    if(String(j.reference||'').startsWith('WD524|'))throw Error('تسوية الانسحاب تحتاج تفاصيل سياستها المتحققة.');
    return L.post(d,u,{number:j.number,date:j.date,yearId:j.yearId,description:j.description,reference:j.reference,lines:copy(lines)});
   });relink(entry,j);
  }else{
   E().requireRight(b,u,'finance','delete');const source=rows(d,'v12.journalEntries').find(r=>same(r.id,j.id)),r=event.reversal,prefix='عكس '+source?.number+' — ';
   if(!source||source.sourceType!=='manualJournal'||typeof r.description!=='string'||!r.description.startsWith(prefix)||r.description.slice(prefix.length).trim().length<3)throw Error('سبب عكس القيد اليدوي أو أصله غير صالح.');
   verifyParties(rows(d,'v12.journalLines').filter(l=>same(l.journalId,j.id)));open(b,a,u,r);
   const entry=at(j.reversedAt,()=>K.reverseJournal(d,u,j.id,r.description.slice(prefix.length)));relink(entry,r);managed.add(String(j.id));
  }
 }
 // Full head and line comparison covers frozen FX, analytics, parties,
 // metadata, row numbering and the original source. Nothing is silently fixed.
 const ids=new Set(events.flatMap(e=>[String(e.j.id),...(e.reversal?[String(e.reversal.id)]:[])]));
 for(const id of ids){const expected=rows(d,'v12.journalEntries').find(j=>same(j.id,id)),actual=rows(a,'v12.journalEntries').find(j=>same(j.id,id));const managed=management?.managedTarget('v12.journalEntries',id);if(!D().equal(managed?management.withoutMetadata(expected):expected,managed?management.withoutMetadata(actual):actual))throw Error('القيد اليدوي لا يطابق الترحيل أو العكس المعتمد.');
  const lines=db=>rows(db,'v12.journalLines').filter(l=>same(l.journalId,id)).sort((l,r)=>l.line-r.line);if(!D().equal(lines(d),lines(a)))throw Error('سطور القيد اليدوي لا تطابق الحسابات والأطراف والمبالغ المعتمدة.');
 }
 return managed;
}
function* validateSteps484(x){
 // A recurring cancellation includes its original voucher reversal and the
 // exact prepaid/accrued reclassification. The preceding domain guard has
 // already replayed both with this actor on the same SQL-owned before image.
 // Its private proof exists only when the entire business delta equals that
 // replay; an additional financial change cannot use this compound path.
 if(root.SchoolNativeRecurring534?.replayedCancellation(x))return;
 const {before:b,after:a,actor:u}=x,paths=(x.changes||[]).map(c=>(c.path||[]).filter(p=>typeof p==='string').slice(0,c.path?.[0]==='v12'?2:1).join('.'));
 const management445=root.SchoolNativeFinancialManagement445?.relevant(x)===true;
 const financial=management445||paths.some(p=>[...docTables,...feeTables,...catalogs,'purchaseReturns','studentInvoiceReturns','stockTransfers','v12.feeSettingsAudit292','v12.installmentPlans','v12.journalEntries','v12.journalLines','v12.ledger250'].includes(p));if(!financial)return;
 if(root.SchoolNativeTransport337?.replayCredit737(x))return;
 if(reversal431(x))return;
 yield 'financial-read';
 const d=privateImage(b,a);validateFees(b,a,u,d,x.changes||[]);validateCatalogs(b,a,u);validateLedger347(b,a,u,d);
 const management=management445?root.SchoolNativeFinancialManagement445.prepare(x,d,assertJournal,open):null;
 const money=paths.some(p=>[...docTables,'v12.journalEntries','v12.journalLines'].includes(p));if(!money){management?.finish();validateInstallments(b,a,u,d);return;}
 // This ID is supplied only after the office service constructed every change itself.
 const registrarInvoice=typeof x.generatedAdmission718==='string'&&/^MREG718-[0-9a-f]{32}$/.test(x.generatedAdmission718)&&
  (x.verifiedRegistrationInvoices392||[]).includes('INV-'+x.generatedAdmission718)?'INV-'+x.generatedAdmission718:null;
 if(!registrarInvoice&&!changed(b,a,'v12.journalEntries').some(r=>String(r.after?.sourceType||'').startsWith('uniformStock708-')))E().requireRight(b,u,'finance','add');
 const manual524=replayManual524(x,d,management);
 // Posted monetary origins and journal lines are immutable. Settlement totals
 // are checked below against the replayed vouchers, never trusted separately.
 for(const table of docTables)for(const r of changed(b,a,table)){if(!r.after)throw Error('العملية المالية الأصلية لا تحذف.');if(r.before){
   if(!active(r.before)&&!D().equal(r.before,r.after))throw Error('المستند المالي الملغى يحتفظ بأصله التاريخي.');
   if(!active(r.after))throw Error('إلغاء المستند يحتاج حارس العكس الكامل قبل النقل.');
   const mutable=table==='invoices'?['paid','paidCash','paidBank','remaining','paymentStatus','updatedAt','updatedBy','operationId','deviceOperationId','operationRevision','stockCheckedAt','stockShortages','stockPending','fulfillmentStatus','stockNote']:table==='bookPurchases'?['paid','paidCash','paidBank','credit','paymentStatus','updatedAt','updatedBy']:['updatedAt','updatedBy','operationId','deviceOperationId','operationRevision'];
   const prior=management?.managedTarget(table,r.id)?management.withoutMetadata(r.before):r.before,current=management?.managedTarget(table,r.id)?management.withoutMetadata(r.after):r.after;
   fields(prior,current,[...new Set([...Object.keys(prior),...Object.keys(current)])].filter(k=>!mutable.includes(k)),'أصل العملية المالية ثابت');
  }open(b,a,u,r.after);}
 // A new line cannot extend an immutable existing journal merely by using a
 // new row ID. Both legacy links must describe the same newly replayed head;
 // otherwise the host's OR index would count one line in two journals.
 const existingJournalIds455=new Set(rows(b,'v12.journalEntries').map(j=>String(j.id)));
 for(const r of changed(b,a,'v12.journalLines'))if(!r.before){
  const journalId=String(r.after?.journalId??''),entryId=String(r.after?.entryId??'');
  if(entryId&&entryId!==journalId)throw Error('مرجع سطر القيد متعارض؛ يجب أن يشير journalId وentryId إلى القيد نفسه.');
  if(existingJournalIds455.has(journalId))throw Error('لا يمكن إلحاق سطر بقيد موجود؛ أنشئ قيد تصحيح أو عكس بمصدره المتحقق.');
 }
 for(const p of ['v12.journalEntries','v12.journalLines'])for(const r of changed(b,a,p))if(r.before){if(p==='v12.journalEntries'&&manual524.has(String(r.id)))continue;if(p!=='v12.journalEntries'||!management?.managedTarget(p,r.id)||!D().equal(management.withoutMetadata(r.before),management.withoutMetadata(r.after)))throw Error('القيد الأصلي وسطره ثابتان؛ يحتاج التصحيح حارس عكس كامل.');open(b,a,u,r.after);}
 const newInvoices=changed(b,a,'invoices').filter(r=>!r.before).map(r=>r.after),newPurchases=changed(b,a,'bookPurchases').filter(r=>!r.before).map(r=>r.after);
 const invoiceReads=invoiceReads484(a),registrationInvoices=new Set([...(x.verifiedRegistrationInvoices392||[]),...(x.verifiedPaymentInvoices393||[])]);
 const stockSaleId=root.SchoolNativeInventory463.validateSale694(x);
 const invoiceJournals484=journalRead484(a);
 yield 'financial-invoices';
 for(let offset484=0;offset484<newInvoices.length;offset484+=64){const replayDocuments484=()=>{
 for(const row of newInvoices.slice(offset484,offset484+64)){invoiceContract(b,a,u,row,registrationInvoices,invoiceReads,stockSaleId,registrarInvoice);if(row.accountingVersion737===737&&row.approvalStatus!=null&&(!['pending','approved','rejected'].includes(row.approvalStatus)||!management?.managedTarget('invoices',row.id)))throw Error('حالة اعتماد الفاتورة تحتاج طلبًا وقرارًا موثقين من الرقابة المالية.');const initial={...copy(row),paid:0,paidCash:0,paidBank:0,remaining:Number(row.total),paymentStatus:'credit'};d.invoices.push(initial);d.settings.academicYearId=rows(a,'years').find(y=>same(y.id,year(a,row))).id;F().postInvoiceJournal(d,u,initial,row.currency===(d.settings.baseCurrency||'YER')?1:Number(row.exchangeRate||1));legacyInvoiceContract(a,d,u,row,invoiceJournals484);}
 };if(F().replayJournals484)F().replayJournals484(d,replayDocuments484);else replayDocuments484();
 yield 'financial-invoices';}
 for(let offset484=0;offset484<newPurchases.length;offset484+=64){const replayDocuments484=()=>{
 for(const row of newPurchases.slice(offset484,offset484+64)){if(!E().canDocument495(b,u,'purchase','add'))throw Error('ROLE_DOCUMENT_SCOPE495');E().requireRight(b,u,'books','add');if(!active(row)||!E().directUniformPurchase584(a,row)&&!rows(a,'schoolWarehouses').some(w=>same(w.id,row.warehouseId))||row.supplierId&&!rows(a,'suppliers').some(s=>same(s.id,row.supplierId)&&active(s))||!Array.isArray(row.lines)||!row.lines.length)throw Error('فاتورة الشراء تحتاج موردًا ومخزنًا وبنودًا فعالة.');if(row.uniformInvoiceId571||row.uniformFeePlanId571||row.uniformPolicyId571||String(row.id).startsWith('UNF571-')){
 const original=rows(a,'invoices').find(i=>same(i.id,row.uniformInvoiceId571)&&active(i));
 const line=original?.items?.find(i=>same(i.feePlanId,row.uniformFeePlanId571)&&i.uniform571?.version===571),p=line?.uniform571;
 if(!p||!same(original.yearId,row.yearId)||!same(p.policyId,row.uniformPolicyId571)||!same(p.supplierId,row.supplierId)||p.currency!==row.currency||String(row.id)!=='UNF571-'+root.SchoolAuditLog527.sha256(String(original.id)+'|'+String(line.feePlanId)).slice(0,28).toUpperCase()||row.lines.length!==1||row.lines[0].itemType!=='other'||Number(row.lines[0].quantity)!==1||Number(row.lines[0].unitCost)!==Number(p.unitCost)||Number(p.unitCost)<=0)throw Error('فاتورة تكلفة الخياط لا تطابق فاتورة الزي الأصلية.');
 }
 if(row.uniformProduction708||String(row.id).startsWith('UNFP708-'))root.SchoolUniform555.validateProductionPurchase708(a,row);
 // Use the posting engine's identity rules for optional physical stock links.
 // The recorded name remains a historical invoice snapshot, not a live join key.
 E().assertPurchaseLineIdentities735(row.lines);
 let total=0;
 for(const l of row.lines){
  E().purchaseUnit681(l);E().purchaseStockItem735(a,l,row.warehouseId);
  const qty=E().measuredQuantity(l.quantity,l.unit),cost=numeric(l.unitCost),key=String(l.bookId||l.name||'');
  if(!key)throw Error('بند مشتريات مفقود أو مكرر.');
  if(l.itemType!=='other'&&!rows(a,'schoolBooks').some(book=>same(book.id,l.bookId)))throw Error('كتاب المشتريات غير موجود.');
  total+=qty*cost;
 }
 total=F().round(total);if(Math.abs(total-numeric(row.total))>.001)throw Error('إجمالي الشراء لا يطابق بنوده.');const initial={...copy(row),paid:0,paidCash:0,paidBank:0,credit:total,paymentStatus:'credit'};d.bookPurchases.push(initial);d.settings.academicYearId=rows(a,'years').find(y=>same(y.id,year(a,row))).id;F().postPurchaseJournal(d,u,initial,row.currency===(d.settings.baseCurrency||'YER')?1:Number(row.exchangeRate||1),Number(row.accountingRevision||0));}
 };if(F().replayJournals484)F().replayJournals484(d,replayDocuments484);else replayDocuments484();
 yield 'financial-purchases';}
 // At an equal creation timestamp, replay salary and funding before advances so an atomic offline batch observes its verified salary payment.
 const advanceRank404=row=>row.type==='payment'&&row.staffId&&/سلف|advance/i.test([row.category,row.expenseKind].join(' '))?1:0;
 const vouchers=changed(b,a,'financialVouchers').filter(r=>!r.before&&!management?.transferVoucher(r.id)).map(r=>r.after).sort((l,r)=>String(l.createdAt).localeCompare(String(r.createdAt))||advanceRank404(l)-advanceRank404(r)||String(l.id).localeCompare(String(r.id)));
 deferredPurchaseMirrors350(b,a,u,d,vouchers);deferredInvoiceMirrors426(b,a,u,d,vouchers);
 const voucherJournals484=management?null:{actual:journalRead484(a),expected:journalRead484(d)};
 yield 'financial-vouchers';
 for(let offset484=0;offset484<vouchers.length;offset484+=64){const replayVouchers=()=>{for(const row of vouchers.slice(offset484,offset484+64)){management?.runUntil(String(row.createdAt),true);if(!active(row)||!same(row.createdBy,u.id))throw Error('هوية منفذ السند أو حالته غير صالحة.');d.settings.academicYearId=rows(a,'years').find(y=>same(y.id,year(a,row))).id;const input={...copy(row),amount:row.receivedAmount??row.amount,currency:row.receivedCurrency||row.currency,allocations:row.allocations?row.allocations.map(v=>({targetType:v.targetType,targetId:v.targetId,amount:v.amount})):undefined};const expected=management?management.atVoucher(row.createdAt,()=>F().post(d,u,input)):F().post(d,u,input);fields(expected,row,voucherFields,'السند لا يطابق الحساب والتسوية المعتمدة');assertJournal(a,d,expected.journalSourceType,expected.journalSourceId,voucherJournals484);}};
 if(!management&&F().replayVouchers484)F().replayVouchers484(d,replayVouchers);else replayVouchers();
 yield 'financial-vouchers';}
 management?.finish();
 yield 'financial-compare';
 const finalRows484=new Map(['payments','expenses','salaryTransactions','invoices','bookPurchases'].map(p=>[p,map(d,p)]));
 // Check both supplied rows and effects produced by the trusted replay. A
 // filtered offline delta must not ACK a voucher while omitting its movement
 // mirror or leaving its invoice/purchase balance at the previous value.
 for(const p of ['payments','expenses','salaryTransactions']){
  const prior=map(b,p),actual=map(a,p),expectedRows=finalRows484.get(p),ids=new Set(changed(b,a,p).filter(r=>!r.before).map(r=>r.id));
  for(const id of expectedRows.keys())if(!prior.has(id))ids.add(id);
  for(const id of ids){const expected=expectedRows.get(id),value=actual.get(id);if(!expected)throw Error('حركة مالية بلا سند أصلي متحقق.');if(!value)throw Error('مرآة الحركة المالية المتحققة مفقودة: '+p);fields(expected,value,voucherFields.filter(k=>!['journalSourceType','journalSourceId','type'].includes(k)).concat('voucherId'),'مرآة الحركة لا تطابق سندها');if(p!=='salaryTransactions')fields(expected,value,['type'],'نوع مرآة الحركة غير مطابق');}
 }
 for(const p of ['invoices','bookPurchases']){
  const prior=map(b,p),actual=map(a,p),expectedRows=finalRows484.get(p),ids=new Set(changed(b,a,p).map(r=>r.id)),totals=['paid','paidCash','paidBank'],state=p==='invoices'?['remaining','paymentStatus']:['credit','paymentStatus'];
  // Ignore clocks and every unrelated legacy field. Only settlement business
  // values changed by replay extend the existing changed-document comparison.
  for(const [id,expected]of expectedRows){const old=prior.get(id);if(!old||totals.some(k=>!D().equal(expected[k]??0,old[k]??0))||state.some(k=>!D().equal(expected[k]??null,old[k]??null)))ids.add(id);}
  for(const id of ids){const expected=expectedRows.get(id),value=actual.get(id),old=prior.get(id);if(!expected||!value)throw Error('أثر تسوية المستند المالي المتحقق مفقود.');const settled=totals.some(k=>!D().equal(expected[k]??0,old?.[k]??0));for(const key of totals)if(numeric(expected[key]??0)!==numeric(value[key]??0))throw Error('رصيد المستند لا يطابق السندات: '+key);for(const key of state)if(value[key]!=null||old?.[key]!=null||settled&&expected[key]!=null)fields(expected,value,[key],'رصيد المستند لا يطابق السندات');}
 }
 if(changed(b,a,'v12.journalEntries').some(r=>['bookGift392','bookGiftReturn392'].includes(r.after?.sourceType))){if(!root.SchoolNativeBooks350?.replay392)throw Error('حارس التوزيع المجاني غير متاح.');const gifts=root.SchoolNativeBooks350.replay392(x);d.v12.journalEntries.push(...gifts.entries);d.v12.journalLines.push(...gifts.lines);}
 if(changed(b,a,'v12.journalEntries').some(r=>String(r.after?.sourceType||'').startsWith('uniformStock708-'))){const stock=root.SchoolNativeInventory463.replayUniform708(x);d.v12.journalEntries.push(...stock.entries);d.v12.journalLines.push(...stock.lines);}
 const finalJournals484={actual:journalRead484(a),expected:journalRead484(d)};
 const allowedSources=new Set();for(const j of rows(d,'v12.journalEntries'))allowedSources.add(j.sourceType+'|'+String(j.sourceId));for(const r of changed(b,a,'v12.journalEntries')){if(manual524.has(String(r.id))||r.before&&management?.managedTarget('v12.journalEntries',r.id))continue;if(!same(r.after.createdBy,u.id)||!allowedSources.has(r.after.sourceType+'|'+String(r.after.sourceId)))throw Error('القيد بلا مصدر مالي متحقق.');assertJournal(a,d,r.after.sourceType,r.after.sourceId,finalJournals484);}
 // A marked operation must include the trusted posting effects, not merely a
 // plausible invoice. Legacy operations retain their existing replay contract.
 const priorJournalIds737=new Set(rows(b,'v12.journalEntries').map(j=>String(j.id)));
 for(const j of rows(d,'v12.journalEntries'))if(j.accountingVersion737===737&&!priorJournalIds737.has(String(j.id)))assertJournal(a,d,j.sourceType,j.sourceId,finalJournals484);
 for(const invoice of newInvoices)if(invoice.accountingVersion737===737&&finalJournals484.expected.entries('invoice',invoice.id).length)assertJournal(a,d,'invoice',invoice.id,finalJournals484);
 const journalIds484=new Set(rows(a,'v12.journalEntries').map(j=>String(j.id??'')));
 for(const r of changed(b,a,'v12.journalLines'))if(!journalIds484.has(String(r.after.journalId??'')))throw Error('سطر قيد بلا قيد مصدر.');
 // Prior passes mutate only the private replay d. Stock initialization can
 // touch a, so discard every read result before crossing that boundary.
 yield 'financial-stock';
 changedReads432?.tables.clear();
 if(a.settings?.offlineSalesBackorder===false&&!x.invoiceFeeOnlyScope404)E().validateStock(a);
 else {
  // Replay is complete; these projections alter no stock quantities or links.
  // Build the same final stock image once, not once for each new invoice.
  E().invalidateStock();for(const row of newInvoices){if(same(row.id,stockSaleId))continue;const expected=finalRows484.get('invoices').get(String(row.id));E().updateInvoiceStockState(d,expected);fields(expected,row,['stockPending','fulfillmentStatus','stockShortages'],'حالة حجز الكتاب لا تطابق المخزون');}
 }
 // Stock projections may change after a verified purchase. Recompute them on
 // the final guarded graph; accepting a new check time never authorizes edits
 // to quantities, prices, valuation, settlement or the original journal.
 E().invalidateStock();
 const stockFields358=['stockCheckedAt','stockShortages','stockPending','fulfillmentStatus','stockNote'];
 for(const r of changed(b,a,'invoices'))if(r.before&&stockFields358.some(k=>!D().equal(r.before[k],r.after[k]))){
  const stamp=r.after.stockCheckedAt;if(typeof stamp!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(stamp)||!Number.isFinite(Date.parse(stamp)))throw Error('وقت فحص مخزون الفاتورة غير صالح.');
  const expected=copy(r.after);E().updateInvoiceStockState(a,expected);fields(expected,r.after,['stockShortages','stockPending','fulfillmentStatus','stockNote'],'حالة حجز الكتاب لا تطابق المخزون');
 }
 validateInstallments(b,a,u,d);
}
function validateInstallments(b,a,u,d){
 const priorPlans=rows(b,'v12.installmentPlans'),plans=rows(a,'v12.installmentPlans');
 for(const r of changed(b,a,'v12.installmentPlans')){
  if(!r.after)throw Error('خطة الأقساط الأصلية لا تحذف؛ استخدم الإلغاء الموثق.');
  const invoice=rows(a,'invoices').find(i=>same(i.id,r.after.invoiceId));
  if(!invoice||!active(invoice))throw Error('خطة الأقساط تحتاج فاتورة فعالة.');
  E().requireRight(b,u,'finance',r.before?'edit':'add');open(b,a,u,invoice);
  if(plans.filter(p=>same(p.invoiceId,invoice.id)&&!p.deletedAt).length!==1)throw Error('توجد خطة مكررة للفاتورة.');
  const version=Number(r.after.version),oldVersion=Number(r.before?.version||0);
  // This counter counts local business edits, not Upload calls. Several valid
  // offline edits can be one delta. Its exact preimage still has to pass the
  // original JsonDelta/operation receipt checks; server Revision is unchanged.
  const legacyCancel=r.before&&r.after.active===false&&version===oldVersion&&D().equal(r.after.updatedBy,r.before.updatedBy)&&D().equal(r.after.updatedAt,r.before.updatedAt);
  if(!Number.isSafeInteger(version)||version<1||r.before&&version<=oldVersion&&!legacyCancel)throw Error('إصدار خطة الأقساط يجب أن يتزايد مع التعديل المحلي.');
  if(r.after.active===false){
   if(!r.before||r.before.active===false||!same(r.before.invoiceId,invoice.id))throw Error('إلغاء الأقساط يحتاج خطتها الأصلية الفعالة.');
   const stamp=r.after.cancelledAt;if(typeof stamp!=='string'||!Number.isFinite(Date.parse(stamp))||new Date(stamp).toISOString()!==stamp||!same(r.after.cancelledBy,u.id))throw Error('إلغاء الأقساط يحتاج وقتًا ومنفذًا صحيحين.');
   const expected={...copy(r.before),active:false,cancelledAt:stamp,cancelledBy:u.id,version,...(!legacyCancel&&Object.hasOwn(r.after,'updatedBy')?{updatedBy:u.id}:{})};
   fields(expected,r.after,[...new Set([...Object.keys(expected),...Object.keys(r.after)])].filter(k=>k!=='updatedAt'),'إلغاء الأقساط لا يغير أصل الخطة أو الفاتورة');
   if(!D().equal(r.before.updatedAt,r.after.updatedAt)&&r.after.updatedAt!==stamp)throw Error('وقت إلغاء الأقساط غير مطابق.');
   continue;
  }
  const work={...d,invoices:copy(rows(a,'invoices')),v12:{...d.v12,installmentPlans:copy(priorPlans)}};
  const expected=root.SchoolInstallments250.save(work,u,r.after);expected.version=version;
  fields(expected,r.after,['id','invoiceId','studentId','currency','totalCents','schedule','policyId','policySourcePlanId','active','version','updatedBy','cancelledAt','cancelledBy'],'خطة الأقساط لا تطابق فاتورتها');
 }
}
function* steps432(x){
 const reads={before:x.before,after:x.after,tables:new Map()},iterator=validateSteps484(x);
 while(true){const previous=changedReads432;let next;changedReads432=reads;try{next=iterator.next();}finally{changedReads432=previous;}if(next.done)return next.value;yield next.value;}
}
function validate432(x){const iterator=steps432(x);let next;do{next=iterator.next();}while(!next.done);return next.value;}
root.SchoolNativeFinancial346={validate:validate432,steps484:steps432,validateLedger347,registrationPolicies511};
})(globalThis);
