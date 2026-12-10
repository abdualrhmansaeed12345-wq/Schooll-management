(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SchoolFinancialManagement292Core=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
const Y326=()=>typeof module==='object'&&module.exports?require('./financial-year326-core.js'):globalThis.SchoolFinancialYear326;
const Finance=()=>typeof module==='object'&&module.exports?require('./finance-core.js'):globalThis.SchoolFinanceCore;
const authorizeAccount=(db,user,accountId,financeCore)=>(financeCore||Finance()).authorizeAccount(user,accountId,db);
const TABLES=['financialPolicies292','financialCostCenters292','financialApprovals292','cashSessions292','bankReconciliations292','financialTransfers292','financialAttachments292'];
const APPROVAL_KINDS=['invoice','voucher','journal','discount','return','payment'];
const DEFAULT_METHODS=[
 {id:'cash',name:'نقدي',accountType:'cash',active:true},
 {id:'bank',name:'تحويل بنكي',accountType:'bank',active:true},
 {id:'card',name:'بطاقة',accountType:'bank',active:true},
 {id:'wallet',name:'محفظة إلكترونية',accountType:'bank',active:true},
 {id:'check',name:'شيك',accountType:'bank',active:true}
];
const clone=value=>JSON.parse(JSON.stringify(value));
const same=(a,b)=>String(a??'')===String(b??'');
const rows=(d,key)=>key.includes('.')?(d.v12?.[key.split('.')[1]]||[]):(d[key]||[]);
const active=row=>!!row&&row.active!==false&&!row.deletedAt&&!row.cancelledAt&&!['cancelled','deleted','rejected','void'].includes(String(row.status||'').toLowerCase());
const round=value=>Math.round((Number(value)||0)*100)/100;
const day=value=>String(value||'').slice(0,10);
const now=()=>new Date().toISOString();
const today=()=>day(now());
const random=()=>Math.random().toString(36).slice(2,9);
const id=(prefix)=>prefix+'-'+Date.now().toString(36)+'-'+random();
function role(user){return String(user?.role||user?.type||'').replace(/[\s_-]+/g,'').toLowerCase();}
function admin(user){return user?.active!==false&&(user?.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role(user)));}
const authorizationClock453=Date;
function activeActor453(user){const P=typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;return P?.activeUser?P.activeUser(user):!!user&&user.active!==false&&!user.deletedAt&&!['deleted','disabled'].includes(user.accountStatus)&&user.roleTemplateActive!==false&&!(authorizationClock453.parse(user.blockedUntil||'')>authorizationClock453.now());}
function permission(user,action='view'){
 if(!activeActor453(user))return false;
 if(admin(user))return true;
 // A saved template is the complete authority. Sparse legacy account rules
 // keep their fallback only for actions that were never explicitly set.
 const template=user.roleTemplatePermissions&&typeof user.roleTemplatePermissions==='object'&&!Array.isArray(user.roleTemplatePermissions)?user.roleTemplatePermissions:null;
 const rule=template?template.finance||{}:user.officePermissions?.finance||user.permissions?.finance||{};
 if(rule.view===false||action==='view'&&rule.viewFinance===false)return false;
 if(typeof rule[action]==='boolean')return rule[action];
 const aliases={approve:'finalize',finalize:'approve',configure:'manageSettings',manageSettings:'configure'};
 if(typeof rule[aliases[action]]==='boolean')return rule[aliases[action]];
 if(template)return false;
 const E=typeof module==='object'&&module.exports?require('./erp-core.js'):globalThis.SchoolErpCore;
 return !!E?.defaultAction495?.(user,'finance',action);
}
function requirePermission(user,action='view'){if(!permission(user,action))throw Error('العملية تحتاج صلاحية مالية: '+action+'.');}
function init(d){
 d.settings=d.settings||{};d.v12=d.v12||{};d.v12.operationLedger=Array.isArray(d.v12.operationLedger)?d.v12.operationLedger:[];
 const cfg=d.settings.financeManagement292=d.settings.financeManagement292||{};
 const defaults={version:292,mode:'simple',requireApproval:false,separationOfDuties:true,blockSensitiveOffline:true,requireDailyCashClose:false,numberDigits:6,invoicePrefix:'INV-',receiptPrefix:'RV-',paymentPrefix:'PV-',transferPrefix:'TR-',reconciliationTolerance:0.01};
 for(const [key,value]of Object.entries(defaults))if(cfg[key]==null)cfg[key]=value;
 if(!Array.isArray(cfg.paymentMethods)||!cfg.paymentMethods.length)cfg.paymentMethods=clone(DEFAULT_METHODS);
 for(const table of TABLES.concat(['financialAccounts','financialVouchers','invoices','bookPurchases','financialYears']))if(!Array.isArray(d[table]))d[table]=[];for(const table of ['journalEntries','journalLines'])if(!Array.isArray(d.v12[table]))d.v12[table]=[];
 const saved=d.financialPolicies292.find(row=>row?.id==='FIN-POLICY-292'&&row.active!==false);if(saved&&String(saved.updatedAt||'')>String(cfg.updatedAt||''))for(const key of Object.keys(defaults).concat(['paymentMethods']))if(saved[key]!=null)cfg[key]=clone(saved[key]);
 return cfg;
}
function policy(d){return init(d);}
function audit(d,user,action,table,recordId,before,after,reason=''){
 init(d);const stamp=now(),entry={id:id('FIN-AUD'),operationId:id('FIN-OP'),kind:'financialManagement292',action,table,recordId:String(recordId||''),reason:String(reason||''),userId:String(user?.id||''),userName:String(user?.name||user?.username||''),at:stamp,before:before==null?null:clone(before),after:after==null?null:clone(after)};
 if(table==='financialAttachments292'){if(entry.before)delete entry.before.data;if(entry.after)delete entry.after.data;}
 d.v12.operationLedger.push(entry);return entry;
}
function assertOpenYear(d,yearId){
 const closed=new Set((d.settings?.closedYearIds||[]).map(String));
 for(const row of d.v12?.yearClosings||[])if(row?.status==='posted'&&row.active!==false&&!row.deletedAt)closed.add(String(row.fromYearId||''));
 if(yearId&&closed.has(String(yearId)))throw Error('السنة مقفلة للقراءة فقط. أعد فتحها بسبب موثق أولاً.');
}
function normalize(value){return String(value??'').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ').trim().toLowerCase();}
function validateMethods(methods){
 if(!Array.isArray(methods)||!methods.length)throw Error('عرّف طريقة دفع واحدة على الأقل.');
 const ids=new Set();return methods.map(item=>{const method={id:String(item?.id||'').trim(),name:String(item?.name||'').trim(),accountType:item?.accountType==='cash'?'cash':'bank',active:item?.active!==false};if(!/^[A-Za-z0-9_-]{2,30}$/.test(method.id)||!method.name||ids.has(method.id))throw Error('طريقة الدفع مفقودة أو مكررة.');ids.add(method.id);return method;});
}
function saveSettings(d,user,input){
 requirePermission(user,'manageSettings');const cfg=init(d),before=clone(cfg),mode=input?.mode==='advanced'?'advanced':'simple',digits=Math.trunc(Number(input?.numberDigits??cfg.numberDigits));
 if(digits<3||digits>12)throw Error('عدد خانات الترقيم يجب أن يكون بين 3 و12.');
 const prefixes={invoicePrefix:input?.invoicePrefix??cfg.invoicePrefix,receiptPrefix:input?.receiptPrefix??cfg.receiptPrefix,paymentPrefix:input?.paymentPrefix??cfg.paymentPrefix,transferPrefix:input?.transferPrefix??cfg.transferPrefix};
 for(const [key,value]of Object.entries(prefixes))if(!/^[A-Za-z0-9/_-]{1,15}$/.test(String(value)))throw Error('بادئة الترقيم غير صالحة: '+key);
 Object.assign(cfg,{version:292,mode,numberDigits:digits,requireApproval:input?.requireApproval===true,separationOfDuties:input?.separationOfDuties!==false,blockSensitiveOffline:input?.blockSensitiveOffline!==false,requireDailyCashClose:input?.requireDailyCashClose===true,reconciliationTolerance:Math.max(0,round(input?.reconciliationTolerance??cfg.reconciliationTolerance)),paymentMethods:validateMethods(input?.paymentMethods||cfg.paymentMethods),updatedAt:now(),updatedBy:String(user?.id||'')},prefixes);
 const oldPolicy=d.financialPolicies292.find(row=>row.id==='FIN-POLICY-292'),policyBefore=oldPolicy?clone(oldPolicy):null,record={...clone(cfg),id:'FIN-POLICY-292',active:true};if(oldPolicy)Object.assign(oldPolicy,record);else d.financialPolicies292.push(record);
 audit(d,user,'configure','financialPolicies292',record.id,policyBefore,record,'تحديث سياسة المركز المالي');return cfg;
}
function assertSensitiveOnline(d,isOnline,operation='العملية'){
 if(init(d).blockSensitiveOffline&&isOnline===false)throw Error(operation+' عملية حساسة وتتطلب اتصالاً بالخادم حسب سياسة المدير.');
 return true;
}
function nextNumber(d,kind){
 const cfg=init(d),map={invoice:['invoicePrefix','invoices'],receipt:['receiptPrefix','financialVouchers'],payment:['paymentPrefix','financialVouchers'],transfer:['transferPrefix','financialTransfers292']},spec=map[kind]||map.invoice,prefix=String(cfg[spec[0]]||''),numbers=rows(d,spec[1]).filter(row=>Y326().numberScope(d,row,d.settings?.academicYearId,kind)).map(row=>String(row.number||'')).filter(value=>value.startsWith(prefix)).map(value=>Number(value.slice(prefix.length))).filter(Number.isFinite),next=(numbers.length?Math.max(...numbers):0)+1;
 return prefix+String(next).padStart(cfg.numberDigits,'0');
}
function costCenterSave(d,user,input){
 requirePermission(user,input?.id?'edit':'add');init(d);const list=d.financialCostCenters292,old=list.find(row=>same(row.id,input?.id)),code=String(input?.code||'').trim().toUpperCase(),name=String(input?.name||'').trim();
 if(!/^[A-Z0-9/_-]{1,30}$/.test(code)||!name)throw Error('رمز واسم مركز التكلفة مطلوبان.');
 if(list.some(row=>!same(row.id,input?.id)&&active(row)&&(normalize(row.code)===normalize(code)||normalize(row.name)===normalize(name))))throw Error('رمز أو اسم مركز التكلفة مستخدم مسبقاً.');
 const stamp=now(),record={...old,...input,id:old?.id||input?.id||id('CC'),code,name,branchId:String(input?.branchId||''),yearId:String(input?.yearId||d.settings.academicYearId||''),active:input?.active!==false,updatedAt:stamp,updatedBy:user.id,createdAt:old?.createdAt||stamp,createdBy:old?.createdBy||user.id};
 if(old)Object.assign(old,record);else list.push(record);audit(d,user,old?'update':'create','financialCostCenters292',record.id,old,record,'حفظ مركز تكلفة');return record;
}
function costCenterArchive(d,user,costCenterId,reason){
 requirePermission(user,'delete');init(d);const row=d.financialCostCenters292.find(item=>same(item.id,costCenterId));if(!row||!active(row))return false;const note=String(reason||'').trim();if(note.length<5)throw Error('اكتب سبب إيقاف مركز التكلفة.');
 const used=[...rows(d,'financialVouchers'),...rows(d,'invoices'),...rows(d,'expenses'),...rows(d,'v12.journalLines')].some(item=>same(item.costCenterId,costCenterId));if(used)throw Error('مركز التكلفة مرتبط بحركات؛ أوقفه فقط مع إبقاء تاريخه.');const before=clone(row);Object.assign(row,{active:false,archivedAt:now(),archivedBy:user.id,archiveReason:note});audit(d,user,'archive','financialCostCenters292',row.id,before,row,note);return true;
}
function targetSpec(kind){return {invoice:['invoices'],voucher:['financialVouchers'],journal:['v12.journalEntries'],discount:['studentDiscounts292','discounts'],return:['studentInvoiceReturns','purchaseReturns'],payment:['financialVouchers']}[kind]||null;}
function findTarget(d,kind,recordId){for(const table of targetSpec(kind)||[]) {const row=rows(d,table).find(item=>same(item.id,recordId));if(row)return {table,row};}return null;}
function requestApproval(d,user,input){
 requirePermission(user,'add');init(d);if(!APPROVAL_KINDS.includes(input?.kind))throw Error('نوع طلب الاعتماد غير صالح.');const target=findTarget(d,input.kind,input.recordId);if(!target)throw Error('المستند المطلوب اعتماده غير موجود.');assertOpenYear(d,target.row.yearId||d.settings.academicYearId);
 const key=input.kind+'|'+String(input.recordId)+'|'+String(input.action||'approve'),existing=d.financialApprovals292.find(row=>row.naturalKey===key&&row.status==='pending');if(existing)return existing;
 const stamp=now(),record={id:input.id||id('APR'),naturalKey:key,kind:input.kind,action:String(input.action||'approve'),table:target.table,recordId:String(input.recordId),number:String(target.row.number||''),amount:round(target.row.total??target.row.amount??0),yearId:String(target.row.yearId||d.settings.academicYearId||''),branchId:String(target.row.branchId||''),costCenterId:String(target.row.costCenterId||''),status:'pending',reason:String(input.reason||''),requestedBy:String(user.id||''),requestedByName:String(user.name||user.username||''),requestedAt:stamp,createdAt:stamp,updatedAt:stamp,active:true};
 d.financialApprovals292.push(record);target.row.approvalStatus='pending';target.row.approvalRequestId=record.id;audit(d,user,'requestApproval','financialApprovals292',record.id,null,record,record.reason);return record;
}
function decideApproval(d,user,approvalId,decision,reason=''){
 requirePermission(user,'approve');init(d);const record=d.financialApprovals292.find(row=>same(row.id,approvalId));if(!record)throw Error('طلب الاعتماد غير موجود.');if(record.status!=='pending')return record;const approved=decision==='approved'||decision===true,note=String(reason||'').trim();if(!approved&&note.length<5)throw Error('اكتب سبب رفض واضحاً.');if(init(d).separationOfDuties&&same(record.requestedBy,user.id))throw Error('لا يمكن لمنشئ العملية اعتمادها عند تفعيل الفصل بين المهام.');
 assertOpenYear(d,record.yearId);const before=clone(record),stamp=now(),target=findTarget(d,record.kind,record.recordId),marked=record.kind==='invoice'&&target?.row?.accountingVersion737===737;
 // The new invoice contract defers both revenue and book cost until approval.
 // Preflight in a shallow financial draft: a failed posting cannot approve the
 // document or leave only one half of its accounting effect behind.
 let posting=null;if(marked){
  if(approved&&(!active(target.row)||!Finance().active(target.row)||target.row.cancelled||target.row.canceledAt||target.row.returnId||/^(cancelled|canceled|void|deleted|rejected|returned|refunded|ملغ|مرتجع)/i.test(String(target.row.status||''))))throw Error('الفاتورة ملغاة أو مرتجعة؛ لا يمكن اعتمادها أو ترحيلها.');
  const P=typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;if(!P?.recordAllowed?.(d,user,target.row,{module:'finance',dataType:'financial'})||user.branchId&&!P?.isSystemAdmin?.(user)&&!same(P?.recordBranch?.(d,target.row)||target.row.branchId,user.branchId))throw Error('الفاتورة خارج نطاق الحساب المعتمد.');
  const old=rows(d,'v12.journalEntries').find(j=>j.sourceType==='invoice'&&same(j.sourceId,target.row.id)&&['posted','reversed'].includes(j.status));
  if(!approved&&old)throw Error('الفاتورة مرحلة محاسبياً؛ استخدم المرتجع أو عكس القيد قبل رفضها.');
  if(approved){const currency=String(target.row.currency||d.settings.baseCurrency||'YER'),base=String(d.settings.baseCurrency||'YER'),rate=currency===base?1:Number(target.row.baseExchangeRate??target.row.exchangeRate);if(!Number.isFinite(rate)||rate<=0)throw Error('فاتورة العملة الأجنبية تحتاج سعر صرف محفوظاً قبل الاعتماد.');posting={...d,settings:{...d.settings},v12:{...d.v12,journalEntries:rows(d,'v12.journalEntries').slice(),journalLines:rows(d,'v12.journalLines').slice()}};const approvedInvoice={...target.row,approvalStatus:'approved'};Finance().postInvoiceJournal(posting,user,approvedInvoice,rate);
   const E=typeof module==='object'&&module.exports?require('./erp-core.js'):globalThis.SchoolErpCore,direct=(approvedInvoice.items||[]).filter(item=>item.uniform571?.directTailor584===true&&Number(item.uniform571.unitCost)>0);
   if(direct.length&&E?.admin?.(user)&&!user.branchId&&E?.canDocument495?.(d,user,'purchase','add')){const U=typeof module==='object'&&module.exports?require('./school-uniform555-core.js'):globalThis.SchoolUniform555;if(!U?.recognizeCost571)throw Error('خدمة ترحيل تكلفة التفصيل غير جاهزة.');posting.invoices=rows(d,'invoices').map(row=>same(row.id,approvedInvoice.id)?approvedInvoice:{...row});posting.bookPurchases=rows(d,'bookPurchases').slice();posting.currencies=rows(d,'currencies').slice();for(const item of direct)U.recognizeCost571(posting,user,{invoiceId:approvedInvoice.id,feePlanId:item.feePlanId,date:approvedInvoice.date});posting.publishUniformPurchases737=true;}
  }
 }
 const priorEntries=d.v12.journalEntries,priorLines=d.v12.journalLines,priorPurchases=d.bookPurchases,targetBefore=target?clone(target.row):null,auditLength=d.v12.operationLedger.length;
 try{
  if(posting){d.v12.journalEntries=posting.v12.journalEntries;d.v12.journalLines=posting.v12.journalLines;if(posting.publishUniformPurchases737)d.bookPurchases=posting.bookPurchases;}
  Object.assign(record,{status:approved?'approved':'rejected',decisionReason:note,decidedBy:String(user.id||''),decidedByName:String(user.name||user.username||''),decidedAt:stamp,updatedAt:stamp});if(target){target.row.approvalStatus=record.status;target.row.approvedBy=approved?String(user.id||''):'';target.row.approvedAt=approved?stamp:'';target.row.rejectedBy=approved?'':String(user.id||'');target.row.rejectedAt=approved?'':stamp;target.row.approvalReason=note;target.row.updatedAt=stamp;}
  audit(d,user,approved?'approve':'reject','financialApprovals292',record.id,before,record,note);return record;
 }catch(error){for(const key of Object.keys(record))delete record[key];Object.assign(record,before);if(target){for(const key of Object.keys(target.row))delete target.row[key];Object.assign(target.row,targetBefore);}d.v12.journalEntries=priorEntries;d.v12.journalLines=priorLines;d.bookPurchases=priorPurchases;d.v12.operationLedger.length=auditLength;throw error;}
}
function account(d,accountId){const row=rows(d,'financialAccounts').find(item=>same(item.id,accountId));if(!active(row))throw Error('الحساب المالي غير موجود أو موقوف.');return row;}
function accountBalance(d,accountId,financeCore){if(financeCore?.balance)return round(financeCore.balance(d,accountId));const opening=Number(account(d,accountId).openingBalance||0);return round(rows(d,'financialVouchers').filter(active).filter(row=>same(row.accountId||row.financialAccountId,accountId)).reduce((total,row)=>total+(row.type==='receipt'?1:-1)*Number(row.amount||0),opening));}
function openCashSession(d,user,input,financeCore){
 requirePermission(user,'add');init(d);const fund=account(d,input?.accountId);authorizeAccount(d,user,fund.id,financeCore);if(fund.type!=='cash')throw Error('جلسة الصندوق اليومية ترتبط بصندوق نقدي فقط.');const date=day(input?.date||today()),branchId=String(input?.branchId||fund.branchId||'');if(d.cashSessions292.some(row=>row.status==='open'&&same(row.accountId,fund.id)&&same(row.branchId,branchId)))throw Error('يوجد إقفال يومي مفتوح لهذا الصندوق.');assertOpenYear(d,input?.yearId||d.settings.academicYearId);
 const stamp=now(),expected=accountBalance(d,fund.id,financeCore),opening=input?.openingCounted==null||input.openingCounted===''?expected:round(input.openingCounted),record={id:input?.id||id('CASH'),accountId:String(fund.id),accountName:String(fund.name||''),branchId,yearId:String(input?.yearId||d.settings.academicYearId||''),date,status:'open',openingExpected:expected,openingCounted:opening,openedBy:String(user.id||''),openedByName:String(user.name||user.username||''),openedAt:stamp,active:true};d.cashSessions292.push(record);audit(d,user,'openCashSession','cashSessions292',record.id,null,record,String(input?.note||''));return record;
}
function closeCashSession(d,user,sessionId,input,financeCore){
 requirePermission(user,'approve');init(d);const record=d.cashSessions292.find(row=>same(row.id,sessionId));if(!record||record.status!=='open')throw Error('جلسة الصندوق غير مفتوحة.');authorizeAccount(d,user,record.accountId,financeCore);assertOpenYear(d,record.yearId);const before=clone(record),expected=accountBalance(d,record.accountId,financeCore),counted=round(input?.counted),difference=round(counted-expected),note=String(input?.reason||'').trim();if(Math.abs(difference)>.009&&note.length<5)throw Error('فرق الصندوق يحتاج سبباً موثقاً.');const stamp=now();Object.assign(record,{status:'closed',expectedClosing:expected,countedClosing:counted,difference,closeReason:note,closedBy:String(user.id||''),closedByName:String(user.name||user.username||''),closedAt:stamp,updatedAt:stamp});audit(d,user,'closeCashSession','cashSessions292',record.id,before,record,note);return record;
}
function journalAccount(financialAccount){return financialAccount.type==='bank'?'1102-BANK':'1101-CASH';}
function transfer(d,user,input,financeCore){
 requirePermission(user,'add');init(d);const transferId=String(input?.id||id('TRF')),existing=d.financialTransfers292.find(row=>same(row.id,transferId));if(existing)return existing;const from=account(d,input?.fromAccountId),to=account(d,input?.toAccountId),value=round(input?.amount),date=day(input?.date||today()),yearId=String(input?.yearId||d.settings.academicYearId||''),note=String(input?.description||'تحويل بين الحسابات').trim();if(same(from.id,to.id))throw Error('اختر حسابين مختلفين للتحويل.');if(!(value>0))throw Error('مبلغ التحويل يجب أن يكون أكبر من صفر.');if(from.currency&&to.currency&&!same(from.currency,to.currency)&&!(Number(input?.exchangeRate)>0))throw Error('حدد سعر الصرف للتحويل بين عملتين.');assertOpenYear(d,yearId);if(d.settings?.allowNegativeFinancialBalance!==true&&accountBalance(d,from.id,financeCore)+.001<value)throw Error('رصيد الحساب المحول منه غير كافٍ.');
 // This transfer route posts both GL sides in the base currency. A foreign
 // exchange transfer needs a separate valued contract before it can be posted.
 const baseCurrency=String(d.settings.baseCurrency||'YER');if(String(from.currency||baseCurrency)!==baseCurrency||String(to.currency||from.currency||baseCurrency)!==baseCurrency||Number(input?.exchangeRate||1)!==1||input?.targetAmount!=null&&round(input.targetAmount)!==value)throw Error('تحويل العملات غير متاح بهذا المسار؛ اختر حسابين بعملة النظام وبالمبلغ نفسه.');
 authorizeAccount(d,user,from.id,financeCore);authorizeAccount(d,user,to.id,financeCore);
 const number=String(input?.number||nextNumber(d,'transfer'));if(d.financialTransfers292.some(row=>row.number===number&&Y326().numberScope(d,row,yearId)))throw Error('رقم التحويل مستخدم مسبقاً.');const stamp=now(),record={id:transferId,number,date,yearId,branchId:String(input?.branchId||from.branchId||to.branchId||''),fromAccountId:String(from.id),toAccountId:String(to.id),amount:value,currency:String(from.currency||d.settings.baseCurrency||'YER'),targetAmount:round(input?.targetAmount??value*Number(input?.exchangeRate||1)),targetCurrency:String(to.currency||from.currency||d.settings.baseCurrency||'YER'),exchangeRate:Number(input?.exchangeRate||1),description:note,costCenterId:String(input?.costCenterId||''),status:'posted',createdBy:String(user.id||''),createdAt:stamp,active:true};
 const outVoucher={id:'TRF-OUT-'+transferId,number:number+'-OUT',date,yearId,branchId:record.branchId,type:'payment',method:from.type,accountId:from.id,financialAccountId:from.id,amount:value,baseAmount:value,currency:record.currency,partyName:String(to.name||''),description:note,reference:number,costCenterId:record.costCenterId,transferId,status:'posted',createdBy:user.id,createdAt:stamp,updatedAt:stamp};
 const inVoucher={id:'TRF-IN-'+transferId,number:number+'-IN',date,yearId,branchId:record.branchId,type:'receipt',method:to.type,accountId:to.id,financialAccountId:to.id,amount:record.targetAmount,baseAmount:value,currency:record.targetCurrency,partyName:String(from.name||''),description:note,reference:number,costCenterId:record.costCenterId,transferId,status:'posted',createdBy:user.id,createdAt:stamp,updatedAt:stamp};
 const journalId='J-TRF-'+transferId,journal={id:journalId,number:'J-'+number,date,yearId,branchId:record.branchId,sourceType:'financialTransfer292',sourceId:transferId,description:note,status:'posted',createdBy:user.id,createdAt:stamp},lines=[{id:journalId+'-1',journalId,accountId:journalAccount(to),financialAccountId:to.id,debit:value,credit:0,costCenterId:record.costCenterId},{id:journalId+'-2',journalId,accountId:journalAccount(from),financialAccountId:from.id,debit:0,credit:value,costCenterId:record.costCenterId}];
 d.v12.journalEntries=d.v12.journalEntries||[];d.v12.journalLines=d.v12.journalLines||[];d.financialTransfers292.push(record);d.financialVouchers.push(outVoucher,inVoucher);d.v12.journalEntries.push(journal);d.v12.journalLines.push(...lines);audit(d,user,'transfer','financialTransfers292',record.id,null,record,note);return record;
}
function reconcileBank(d,user,input){
 requirePermission(user,'add');init(d);const bank=account(d,input?.accountId);authorizeAccount(d,user,bank.id);if(bank.type!=='bank')throw Error('المطابقة البنكية ترتبط بحساب بنكي فقط.');const from=day(input?.from),to=day(input?.to);if(!from||!to||from>to)throw Error('فترة المطابقة البنكية غير صالحة.');if(d.bankReconciliations292.some(row=>active(row)&&same(row.accountId,bank.id)&&row.from===from&&row.to===to))throw Error('توجد مطابقة بنكية لهذه الفترة.');const bookClosing=round(input?.bookClosing),statementClosing=round(input?.statementClosing),difference=round(statementClosing-bookClosing),stamp=now(),record={id:input?.id||id('BANK-REC'),accountId:String(bank.id),accountName:String(bank.name||''),branchId:String(input?.branchId||bank.branchId||''),yearId:String(input?.yearId||d.settings.academicYearId||''),from,to,bookClosing,statementClosing,difference,items:clone(input?.items||[]),status:'draft',createdBy:String(user.id||''),createdAt:stamp,active:true};assertOpenYear(d,record.yearId);d.bankReconciliations292.push(record);audit(d,user,'createBankReconciliation','bankReconciliations292',record.id,null,record,'إنشاء مطابقة بنكية');return record;
}
function closeReconciliation(d,user,reconciliationId,reason=''){
 requirePermission(user,'approve');init(d);const record=d.bankReconciliations292.find(row=>same(row.id,reconciliationId));if(!record||record.status!=='draft')throw Error('المطابقة غير متاحة للإقفال.');authorizeAccount(d,user,record.accountId);assertOpenYear(d,record.yearId);if(Math.abs(Number(record.difference||0))>Number(init(d).reconciliationTolerance||0.01))throw Error('لا يمكن إقفال المطابقة قبل معالجة الفرق.');const before=clone(record);Object.assign(record,{status:'closed',closedBy:String(user.id||''),closedAt:now(),closeReason:String(reason||'')});audit(d,user,'closeBankReconciliation','bankReconciliations292',record.id,before,record,reason);return record;
}
function attach(d,user,input){
 requirePermission(user,'edit');init(d);const table=String(input?.relatedTable||''),recordId=String(input?.recordId||''),fileName=String(input?.fileName||'').trim(),mime=String(input?.mime||'').toLowerCase(),size=Math.trunc(Number(input?.size||0));if(!['invoices','financialVouchers','bookPurchases','v12.journalEntries','financialTransfers292','bankReconciliations292'].includes(table)||!recordId||!rows(d,table).some(row=>same(row.id,recordId)))throw Error('المستند المالي المرتبط بالمرفق غير موجود.');if(!fileName||fileName.length>250||/[\\/:*?"<>|]/.test(fileName)||!['application/pdf','image/jpeg','image/png','image/webp'].includes(mime)||size<1||size>10485760)throw Error('بيانات المرفق المالي أو حجمه أو نوعه غير صالحة.');const stamp=now(),record={id:input?.id||id('FIN-ATT'),relatedTable:table,recordId,fileName,mime,size,digest:String(input?.digest||''),storageId:String(input?.storageId||''),description:String(input?.description||''),yearId:String(input?.yearId||d.settings.academicYearId||''),branchId:String(input?.branchId||''),createdBy:String(user.id||''),createdAt:stamp,active:true};if(d.financialAttachments292.some(row=>same(row.id,record.id)))return d.financialAttachments292.find(row=>same(row.id,record.id));d.financialAttachments292.push(record);audit(d,user,'attach','financialAttachments292',record.id,null,record,'إضافة مرفق مالي');return record;
}
function inScope(row,filter,d){
 if(!row)return false;const date=day(row.date||row.createdAt),year=String(filter?.yearId||''),financialYear=String(filter?.financialYearId||''),branch=String(filter?.branchId||'');if(year&&row.yearId&&String(row.yearId)!==year)return false;if(branch&&row.branchId&&String(row.branchId)!==branch)return false;if(financialYear){const fy=rows(d,'financialYears').find(item=>same(item.id,financialYear));if(row.financialYearId&&!same(row.financialYearId,financialYear))return false;if(!row.financialYearId&&fy&&date&&(date<fy.start||date>fy.end))return false;}if(filter?.from&&date&&date<filter.from)return false;if(filter?.to&&date&&date>filter.to)return false;return true;
}
function dashboard(d,filter={},financeCore){
 init(d);
 const finance=Finance();
 const eligible=row=>active(row)&&finance.active(row)&&Y326().active(row)&&!row.canceledAt&&row.status!=='ملغاة'&&inScope(row,filter,d);
 const documents=key=>rows(d,key).filter(eligible);
 const totals=finance.scopedDocumentTotals595(d,documents('invoices'),documents('financialVouchers'),documents('bookPurchases'));
 const accounting=typeof module==='object'&&module.exports?require('./accounting-v56-core.js'):globalThis.SchoolAccountingV56Core;
 const funds=rows(d,'financialAccounts').filter(active).filter(row=>!filter.branchId||!row.branchId||same(row.branchId,filter.branchId));
 const cashBalance=round(funds.reduce((sum,fund)=>sum+accounting.baseValue(d,fund,accountBalance(d,fund.id,financeCore||finance)),0));
 const pending=d.financialApprovals292.filter(row=>row.status==='pending'&&inScope(row,filter,d)).length;
 const openCash=d.cashSessions292.filter(row=>row.status==='open'&&inScope(row,filter,d)).length;
 return {invoiceCount:totals.invoiceCount,invoiceTotal:totals.invoiceTotal,collected:totals.receiptTotal,remaining:totals.invoiceRemaining,paid:totals.paymentTotal,purchaseTotal:totals.purchaseTotal,cashBalance,netCash:round(totals.receiptTotal-totals.paymentTotal),pendingApprovals:pending,openCashSessions:openCash};
}
function controlIssues(d,filter={}){
 init(d);const issues=[],numbers=new Map();for(const [table,list]of [['invoices',rows(d,'invoices')],['financialVouchers',rows(d,'financialVouchers')],['bookPurchases',rows(d,'bookPurchases')]])for(const row of list.filter(active).filter(item=>inScope(item,filter,d))){const number=normalize(row.number);if(!number)issues.push({severity:'high',code:'missing-number',table,id:row.id,message:'مستند مالي بلا رقم.'});else{const key=table+'|'+number;if(numbers.has(key))issues.push({severity:'high',code:'duplicate-number',table,id:row.id,message:'رقم مستند مكرر: '+row.number});else numbers.set(key,row.id);}}
 const entries=new Map(rows(d,'v12.journalEntries').filter(row=>inScope(row,filter,d)).map(row=>[String(row.id),row]));const totals=new Map();for(const line of rows(d,'v12.journalLines')){if(!entries.has(String(line.journalId)))continue;const value=totals.get(String(line.journalId))||0;totals.set(String(line.journalId),value+Number(line.debit||0)-Number(line.credit||0));if(!line.accountId)issues.push({severity:'high',code:'journal-account',table:'v12.journalLines',id:line.id,message:'سطر قيد بلا حساب.'});}
 for(const [journalId,entry]of entries)if(entry.status!=='draft'&&Math.abs(totals.get(journalId)||0)>.009)issues.push({severity:'high',code:'unbalanced-journal',table:'v12.journalEntries',id:journalId,message:'قيد غير متوازن: '+(entry.number||journalId)});
 for(const row of d.financialApprovals292)if(row.status==='pending'&&inScope(row,filter,d))issues.push({severity:'medium',code:'pending-approval',table:'financialApprovals292',id:row.id,message:'طلب اعتماد مالي معلق: '+(row.number||row.id)});
 for(const row of d.cashSessions292)if(row.status==='open'&&inScope(row,filter,d)&&row.date<today())issues.push({severity:'medium',code:'cash-not-closed',table:'cashSessions292',id:row.id,message:'صندوق يوم سابق لم يُقفل: '+row.accountName});
 for(const row of d.bankReconciliations292)if(row.status==='draft'&&Math.abs(Number(row.difference||0))>Number(init(d).reconciliationTolerance||.01))issues.push({severity:'medium',code:'bank-difference',table:'bankReconciliations292',id:row.id,message:'فرق مطابقة بنكية غير معالج: '+row.difference});
 return issues;
}
function search(d,query,filter={}){
 init(d);
 const needle=normalize(query);
 if(!needle)return [];
 // Search the current authorized snapshot; an index must not survive a school or user switch.
 function index(table){
  const result=new Map();
  for(const row of rows(d,table)){
   const key=String(row.id??'');
   if(!result.has(key))result.set(key,row);
  }
  return result;
 }
 const students=index('students'),staff=index('staff'),suppliers=index('suppliers');
 const specs=[['invoices','فاتورة طالب'],['financialVouchers','سند مالي'],['bookPurchases','فاتورة مورد'],['v12.journalEntries','قيد يومية'],['financialTransfers292','تحويل'],['bankReconciliations292','مطابقة بنكية']];
 const out=[];
 for(const [table,label] of specs)for(const row of rows(d,table)){
  if(!inScope(row,filter,d))continue;
  const student=students.get(String(row.studentId??''));
  const party=row.partyName||row.studentName||row.supplier||student?.name||student?.fullName||staff.get(String(row.staffId??''))?.name||suppliers.get(String(row.supplierId??''))?.name||'';
  const text=normalize([row.id,row.number,row.reference,row.description,row.category,party,row.amount,row.total].join(' '));
  if(text.includes(needle))out.push({table,label,id:row.id,number:row.number||row.id,date:day(row.date||row.createdAt),party,amount:round(row.total??row.amount??0),status:row.status||'',row});
 }
 return out.sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,200);
}
function statement(d,partyType,partyId,filter={}){
 init(d);let studentIds=new Set();if(partyType==='student')studentIds.add(String(partyId));if(partyType==='guardian'){const direct=rows(d,'students').filter(row=>same(row.guardianId||row.parentId,partyId));for(const student of direct)studentIds.add(String(student.id));for(const link of rows(d,'studentGuardians292').filter(active))if(same(link.guardianId,partyId))studentIds.add(String(link.studentId));}
 const items=[],finance=Finance();
 const accounting=typeof module==='object'&&module.exports?require('./accounting-v56-core.js'):globalThis.SchoolAccountingV56Core;
 const eligible=row=>active(row)&&finance.active(row)&&Y326().active(row)&&!row.canceledAt&&row.status!=='ملغاة'&&inScope(row,filter,d);
 const supplierPurchases=new Set();
 function add(row,type,side,value){
  items.push({date:day(row.date||row.createdAt),type,number:row.number||row.id,debit:0,credit:0,[side]:round(value),status:row.status||'',record:row});
 }
 // Prefer the amount booked on the original document over a later exchange rate.
 const booked=new Map();
 for(const journal of rows(d,'v12.journalEntries')){
  if(journal.status==='posted'&&journal.total!=null)booked.set(journal.sourceType+'|'+journal.sourceId,journal.total);
 }
 function documentValue(row,source){
  const revision=source==='purchase'&&Number(row.accountingRevision||0);
  const key=revision?'purchase-amendment|'+row.id+'-'+revision:source+'|'+row.id;
  return booked.get(key)??accounting.baseValue(d,row,finance.totalOf(row));
 }
 if(studentIds.size)for(const row of rows(d,'invoices')){
  if(studentIds.has(String(row.studentId))&&eligible(row))add(row,'invoice','debit',documentValue(row,'invoice'));
 }
 if(partyType==='supplier')for(const row of rows(d,'bookPurchases')){
  if(!same(row.supplierId,partyId))continue;
  supplierPurchases.add(String(row.id));
  if(eligible(row))add(row,'purchase','credit',documentValue(row,'purchase'));
 }
 for(const row of rows(d,'financialVouchers')){
  const supplierPayment=partyType==='supplier'&&row.type==='payment'&&row.purchaseId!=null&&supplierPurchases.has(String(row.purchaseId));
  if(!supplierPayment&&!studentIds.has(String(row.studentId)))continue;
  if(!eligible(row)||!['receipt','payment'].includes(row.type))continue;
  const value=row.settledBaseAmount326??row.baseAmount??accounting.baseValue(d,row,row.amount);
  add(row,row.type,row.type==='receipt'?'credit':'debit',value);
 }
 items.sort((a,b)=>String(a.date).localeCompare(String(b.date)));let balance=0;for(const item of items){balance=round(balance+item.debit-item.credit);item.balance=balance;}return {partyType,partyId,items,totalDebit:round(items.reduce((n,x)=>n+x.debit,0)),totalCredit:round(items.reduce((n,x)=>n+x.credit,0)),balance};
}
return {TABLES,APPROVAL_KINDS,DEFAULT_METHODS,rows,same,active,round,role,admin,permission,requirePermission,init,policy,audit,assertOpenYear,assertSensitiveOnline,normalize,saveSettings,nextNumber,costCenterSave,costCenterArchive,requestApproval,decideApproval,accountBalance,openCashSession,closeCashSession,transfer,reconcileBank,closeReconciliation,attach,inScope,dashboard,controlIssues,search,statement};
});
