// Replay the loaded financial management core on NativeFinancial's owned image.
// No wire flag can authorize an effect: every row, audit and monetary mirror is
// compared with the core result before the original atomic delta can be saved.
(function(root){'use strict';
const M=()=>root.SchoolFinancialManagement292Core,D=()=>root.SchoolDelta250;
const copy=v=>v==null?v:JSON.parse(JSON.stringify(v)),same=(a,b)=>String(a??'')===String(b??'');
const rows=(d,p)=>{const value=p.split('.').reduce((v,k)=>v?.[k],d);return Array.isArray(value)?value:[];};
const map=(d,p)=>new Map(rows(d,p).map(r=>[String(r.id),r]));
const metadata=['approvalStatus','approvalRequestId','approvedBy','approvedAt','rejectedBy','rejectedAt','approvalReason','updatedAt'];
const targets=['invoices','financialVouchers','bookPurchases','studentInvoiceReturns','purchaseReturns','v12.journalEntries'];
function relevant(x){return M().TABLES.some(p=>!D().equal(rows(x.before,p),rows(x.after,p)))||!D().equal(x.before.settings?.financeManagement292,x.after.settings?.financeManagement292)||(x.changes||[]).some(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger')&&[x.before,x.after].some(d=>rows(d,'v12.operationLedger').some(r=>r.kind==='financialManagement292'&&(x.changes||[]).some(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&(c.path.length===2||same(c.path[2]?.id,r.id)))));}
function iso(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)throw Error('توقيت الرقابة المالية غير صالح.');return value;}
function prepare(x,d,checkJournal,checkOpen){
 if(!relevant(x))return null;
 const {before:b,after:a,actor:u}=x,old=map(b,'v12.operationLedger'),actual=map(a,'v12.operationLedger'),events=[],managed=new Map(),transfers=new Map();
 if(!u||u.active===false||u.deletedAt)throw Error('الحساب المالي معطل أو غير موجود.');
 for(const entry of rows(b,'v12.operationLedger'))if(entry.kind==='financialManagement292'&&!D().equal(entry,actual.get(String(entry.id))))throw Error('تدقيق الرقابة المالية السابق ثابت.');
 for(const p of M().TABLES){d[p]=copy(rows(b,p));if(map(a,p).size!==rows(a,p).length||rows(a,p).some(r=>!r?.id))throw Error('معرف الرقابة المالية مفقود أو مكرر.');}
 if(b.settings?.financeManagement292!=null)d.settings.financeManagement292=copy(b.settings.financeManagement292);else delete d.settings.financeManagement292;
 M().init(d);
 const clocks={configure:'updatedAt',create:'updatedAt',update:'updatedAt',archive:'archivedAt',requestApproval:'requestedAt',approve:'decidedAt',reject:'decidedAt',openCashSession:'openedAt',closeCashSession:'closedAt',createBankReconciliation:'createdAt',closeBankReconciliation:'closedAt',transfer:'createdAt',attach:'createdAt'};
 const tables={configure:'financialPolicies292',create:'financialCostCenters292',update:'financialCostCenters292',archive:'financialCostCenters292',requestApproval:'financialApprovals292',approve:'financialApprovals292',reject:'financialApprovals292',openCashSession:'cashSessions292',closeCashSession:'cashSessions292',createBankReconciliation:'bankReconciliations292',closeBankReconciliation:'bankReconciliations292',transfer:'financialTransfers292',attach:'financialAttachments292'};
 const identities=new Set(),operations=new Set();let previous='';
 for(const entry of rows(a,'v12.operationLedger').filter(r=>r.kind==='financialManagement292'&&!old.has(String(r.id)))){
  const value=entry.after,action=entry.action,stamp=iso(value?.[clocks[action]]),at=iso(entry.at);
  if(!tables[action]||entry.table!==tables[action]||!value||!same(entry.recordId,value.id)||!same(entry.userId,u.id)||!/^FIN-AUD-[a-z0-9]+-[a-z0-9]+$/.test(String(entry.id))||!/^FIN-OP-[a-z0-9]+-[a-z0-9]+$/.test(String(entry.operationId))||identities.has(String(entry.id))||operations.has(String(entry.operationId))||at<stamp||Date.parse(at)-Date.parse(stamp)>1000||stamp<previous)throw Error('تدقيق الرقابة المالية لا يطابق منفذه أو تسلسله.');
  identities.add(String(entry.id));operations.add(String(entry.operationId));previous=stamp;events.push({entry,value,stamp});
  if(entry.table==='financialApprovals292'){
   const table=String(value.table||''),id=String(value.recordId||'');if(!targets.includes(table)||!id)throw Error('أصل الاعتماد المالي يحتاج حارسه المدعوم.');
   if(!managed.has(table))managed.set(table,new Set());managed.get(table).add(id);
  }
  if(action==='transfer'){
   if(transfers.has(String(value.id)))throw Error('التحويل المالي مكرر.');transfers.set(String(value.id),value);
  }
 }
 const transferVouchers=new Set([...transfers.keys()].flatMap(id=>['TRF-OUT-'+id,'TRF-IN-'+id])),cleaned=new Set(),verifiedClocks=new Map();let cursor=0;
 const managedTarget=(p,id)=>managed.get(p)?.has(String(id))===true;
 const withoutMetadata=value=>{const clean=copy(value);for(const key of metadata)delete clean[key];return clean;};
 const recordPath=(p,id)=>[...p.split('.'),{id:String(id)}];
 const clockProof=(path,value,stamp)=>{if(value&&value.updatedAt===stamp)verifiedClocks.set(JSON.stringify(path),stamp);};
 function clockView(value,prior,expected,path){
  // Delta250 omits updatedAt. Only a replayed, exactly audited core decision
  // can supply that clock for comparison, and only when SQL still has its
  // original clock. Explicit/whole-record clock writes retain exact checking.
  const key=JSON.stringify(path);
  if(!value||!prior||D().equal(value.updatedAt,expected?.updatedAt)||!verifiedClocks.has(key)||verifiedClocks.get(key)!==expected?.updatedAt)return value;
  if(Object.hasOwn(value,'updatedAt')!==Object.hasOwn(prior,'updatedAt')||!D().equal(value.updatedAt,prior.updatedAt))return value;
  const target=[...path,'updatedAt'];
  if((x.changes||[]).some(c=>Array.isArray(c.path)&&c.path.length<=target.length&&c.path.every((part,i)=>typeof part==='object'?part&&typeof target[i]==='object'&&same(part.id,target[i].id):part===target[i])))return value;
  return {...value,updatedAt:expected.updatedAt};
 }
 function run(event){
  // New document bodies can include approval fields from the wire. Rebuild
  // those fields only from the recorded core decisions, even when another
  // money replay just created this target in the same atomic group.
  for(const [p,ids]of managed)for(const id of ids){const key=p+'|'+id,row=map(d,p).get(id);if(!map(b,p).has(id)&&row&&!cleaned.has(key)){for(const field of metadata)if(field!=='updatedAt')delete row[field];cleaned.add(key);}}
  const {entry,value,stamp}=event,action=entry.action,beforeCount=rows(d,'v12.operationLedger').length,RealDate=root.Date;let calls=0;
  if(['openCashSession','closeCashSession','createBankReconciliation','closeBankReconciliation'].includes(action))root.SchoolFinanceCore.authorizeAccount(u,value.accountId);
  if(action==='transfer'){root.SchoolFinanceCore.authorizeAccount(u,value.fromAccountId);root.SchoolFinanceCore.authorizeAccount(u,value.toAccountId);}
  // The record stamp and the subsequent audit stamp are separate clock reads
  // in the client core. Preserve both exact original values (up to 1s apart).
  try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[calls++===0?stamp:entry.at]));}static now(){return RealDate.parse(entry.at);}};
   switch(action){
    case 'configure':M().saveSettings(d,u,value);break;
    case 'create':case 'update':{
     const input=Object.fromEntries(['id','code','name','branchId','yearId','active'].filter(k=>Object.hasOwn(value,k)).map(k=>[k,value[k]])),generated=action==='create'&&/^CC-[a-z0-9]+-[a-z0-9]+$/.test(String(value.id));
     if(generated)delete input.id;const record=M().costCenterSave(d,u,input);if(generated){record.id=value.id;const log=rows(d,'v12.operationLedger').at(-1);log.recordId=String(value.id);log.after.id=value.id;}break;
    }
    case 'archive':M().costCenterArchive(d,u,value.id,value.archiveReason);break;
    case 'requestApproval':M().requestApproval(d,u,{id:value.id,kind:value.kind,recordId:value.recordId,action:value.action,reason:value.reason});break;
    case 'approve':case 'reject':M().decideApproval(d,u,value.id,action==='approve'?'approved':'rejected',value.decisionReason);break;
    case 'openCashSession':M().openCashSession(d,u,{id:value.id,accountId:value.accountId,branchId:value.branchId,yearId:value.yearId,date:value.date,openingCounted:value.openingCounted,note:entry.reason},root.SchoolFinanceCore);break;
    case 'closeCashSession':M().closeCashSession(d,u,value.id,{counted:value.countedClosing,reason:value.closeReason},root.SchoolFinanceCore);break;
    case 'createBankReconciliation':M().reconcileBank(d,u,value);break;
    case 'closeBankReconciliation':M().closeReconciliation(d,u,value.id,value.closeReason);break;
    case 'transfer':checkOpen(b,a,u,value);M().transfer(d,u,value,root.SchoolFinanceCore);break;
    case 'attach':M().attach(d,u,value);break;
    default:throw Error('إجراء رقابة مالية غير مدعوم.');
   }
  }finally{root.Date=RealDate;}
  const produced=rows(d,'v12.operationLedger').slice(beforeCount);
  if(produced.length!==1)throw Error('الأثر المالي لا يطابق تدقيقًا واحدًا جديدًا.');
  const expected=produced[0];expected.id=entry.id;expected.operationId=entry.operationId;
  let compared=expected;
  if(expected.before&&entry.before&&!D().equal(expected.before,entry.before)){
   // The SQL delta deliberately retains updatedAt. An earlier stored audit
   // can prove the client's exact previous snapshot without relaxing a
   // business field, changing the original payload or writing a new clock.
   const previous=rows(b,'v12.operationLedger').filter(r=>r.kind==='financialManagement292'&&r.table===entry.table&&same(r.recordId,entry.recordId)).at(-1);
   const withoutClock=value=>{const result={...value};delete result.updatedAt;return result;};
   if(previous?.after&&D().equal(previous.after,entry.before)&&D().equal(withoutClock(expected.before),withoutClock(entry.before))){
    compared={...expected,before:entry.before};
    // Archive records an archivedAt decision without changing updatedAt. Its
    // full audit snapshot can therefore retain the same previously proven
    // client clock in both images while SQL retains its own original clock.
    if(expected.after&&entry.after&&Object.hasOwn(expected.after,'updatedAt')===Object.hasOwn(expected.before,'updatedAt')&&D().equal(expected.after.updatedAt,expected.before.updatedAt)&&Object.hasOwn(entry.after,'updatedAt')===Object.hasOwn(entry.before,'updatedAt')&&D().equal(entry.after.updatedAt,entry.before.updatedAt)){
     const value={...expected.after};if(Object.hasOwn(entry.after,'updatedAt'))value.updatedAt=entry.after.updatedAt;else delete value.updatedAt;compared.after=value;
    }
   }
  }
  if(!D().equal(compared,entry))throw Error('تدقيق الرقابة المالية لا يطابق نتيجة القواعد: '+action);
  clockProof(recordPath(entry.table,value.id),map(d,entry.table).get(String(value.id)),stamp);
  if(action==='configure')clockProof(['settings','financeManagement292'],d.settings.financeManagement292,stamp);
  if(action==='approve'||action==='reject')clockProof(recordPath(value.table,value.recordId),map(d,value.table).get(String(value.recordId)),stamp);
 }
 function runUntil(stamp,exclusive=false){while(cursor<events.length&&(exclusive?events[cursor].stamp<stamp:events[cursor].stamp<=stamp))run(events[cursor++]);}
 function finish(){
  runUntil('\uffff');
  for(const p of M().TABLES){const expected=map(d,p),found=map(a,p),prior=map(b,p);if(expected.size!==found.size)throw Error('سجل الرقابة المالية ناقص أو زائد: '+p);for(const [id,value]of expected)if(!D().equal(value,clockView(found.get(id),prior.get(id),value,recordPath(p,id))))throw Error('سجل الرقابة المالية لا يطابق مصدره الكامل: '+p);}
  if(!D().equal(d.settings.financeManagement292,clockView(a.settings?.financeManagement292,b.settings?.financeManagement292,d.settings.financeManagement292,['settings','financeManagement292'])))throw Error('سياسة المركز المالي تحتاج تغييرًا قانونيًا وتدقيقه.');
  for(const [p,ids]of managed)for(const id of ids){const expected=map(d,p).get(id),actual=map(a,p).get(id),value=clockView(actual,map(b,p).get(id),expected,recordPath(p,id));if(!expected||!value)throw Error('أصل الاعتماد المالي غير موجود.');for(const key of metadata)if(!D().equal(expected[key],value[key]))throw Error('بيانات الاعتماد المالي لا تطابق قرارها: '+key);}
  for(const id of transfers.keys()){
   for(const p of ['financialVouchers','v12.journalEntries','v12.journalLines']){
    const keys=p==='financialVouchers'?['TRF-OUT-'+id,'TRF-IN-'+id]:p==='v12.journalEntries'?['J-TRF-'+id]:['J-TRF-'+id+'-1','J-TRF-'+id+'-2'];
    for(const key of keys){const expected=map(d,p).get(key),value=map(a,p).get(key);if(!expected||!value||map(b,p).has(key)||!D().equal(expected,value))throw Error('قيد التحويل أو سنداه لا يطابقان المصدر الكامل.');}
   }
   checkJournal(a,d,'financialTransfer292',id);
  }
 }
 function atVoucher(stamp,work){iso(stamp);const RealDate=root.Date;try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};return work();}finally{root.Date=RealDate;}}
 return {runUntil,finish,atVoucher,managedTarget,withoutMetadata,transferVoucher:id=>transferVouchers.has(String(id)),metadata};
}
root.SchoolNativeFinancialManagement445={relevant,prepare};
})(globalThis);
