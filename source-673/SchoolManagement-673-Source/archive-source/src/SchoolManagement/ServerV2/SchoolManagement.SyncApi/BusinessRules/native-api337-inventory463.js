(function(root){'use strict';
const I=root.SchoolInventoryManagement292Core,D=root.SchoolDelta250,rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],copy=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>String(a??'')===String(b??'');
const targets=new Set(['inventoryPolicies292','inventoryCategories292','inventoryUnits292','warehousePermissions292','schoolSupplies']);
const initRoots=new Set([...I.TABLES,'schoolBooks','schoolSupplies','schoolWarehouses','suppliers','bookPurchases','stockTransfers','stockAdjustments','bookDistributions','students','enrollments','invoices']);
const policyFields=new Set(['version','mode','allowNegativeStock','requirePurchaseApproval','separationOfDuties','blockSensitiveOffline','lockWarehouseDuringCount','costingMethod','hideCostFromStorekeeper','reorderLeadDays','defaultReorderLevel','requireReceiptInspection','updatedAt','updatedBy']);
const referenceFields=new Set(['id','name','code','parentId','active','updatedAt','updatedBy','createdAt','createdBy']);
const itemFields495=new Set(['id','name','sku','code','type','categoryId','unitId','unit','parentItemId','size','color','barcode','salePrice','uniformGradeId571','uniformComponents734','uniformPolicyId734','uniformComponents584','uniformSupplyMode671','tailorCost571','tailorSupplierId','measurementAddress','measurementInstructions','reorderLevel','serialTracked','expiryTracked','warehouseId','active','updatedAt','updatedBy','createdAt','createdBy']);
const empty=c=>c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0;
function selected(changes){return changes.some(c=>targets.has(c.path?.[0])&&!empty(c)||c.path?.[0]==='settings'&&c.path[1]==='inventoryManagement292'||c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.after?.kind==='inventoryManagement292'&&targets.has(c.after?.table));}
function partSame(a,b){return a&&b&&typeof a==='object'&&typeof b==='object'?same(a.id,b.id):a===b;}
function clockReplayEqual(expected,actual,prior,path,changes){
 if(D.equal(expected,actual))return true;
 if(!expected||!actual||typeof expected!=='object'||typeof actual!=='object'||Array.isArray(expected)||Array.isArray(actual))return false;
 const clockPath=[...path,'updatedAt'];
 const touched=changes.some(c=>!c.ensureCollection&&Array.isArray(c.path)&&c.path.slice(0,Math.min(c.path.length,clockPath.length)).every((p,i)=>partSame(p,clockPath[i])));
 const oldHas=!!prior&&Object.hasOwn(prior,'updatedAt'),actualHas=Object.hasOwn(actual,'updatedAt');
 // The established delta protocol omits updatedAt on existing objects. Ignore
 // that clock only if no wire change owns it and the stored value/absence is
 // exactly preserved. Explicit clocks and whole new records remain exact.
 if(touched||oldHas!==actualHas||oldHas&&!D.equal(prior.updatedAt,actual.updatedAt))return false;
 const a={...expected},b={...actual};delete a.updatedAt;delete b.updatedAt;return D.equal(a,b);
}
function tableReplayEqual(expected,actual,prior,root,changes){
 const byId=new Map(prior.map(row=>[String(row.id),row]));
 return expected.length===actual.length&&expected.every((row,i)=>same(row.id,actual[i]?.id)&&clockReplayEqual(row,actual[i],byId.get(String(row.id)),[root,{id:String(row.id)}],changes));
}
// Only independent append-only audit metadata can accompany a catalog edit.
function definitionAudit567(c){
 const p=c.path||[],nested=p[0]==='v12'&&p[1]==='auditChain',legacy=p[0]==='v6AuditLog';
 if(!nested&&!legacy)return false;
 const offset=nested?2:1;
 if(p.length===offset)return empty(c);
 return p.length===offset+1&&p[offset]&&typeof p[offset]==='object'&&!Array.isArray(p[offset])&&Object.keys(p[offset]).length===1&&p[offset].id!=null&&c.beforeExists===false&&c.afterExists===true&&c.after&&same(c.after.id,p[offset].id);
}
function validateDefinitions463(x,lifecycle349=false){
 // This flag is the result of the existing trusted year replay in the caller,
 // never an operation or request field. Its guards retain lifecycle ownership.
 if(lifecycle349===true)return;
 const {before,after,changes}=x;if(!selected(changes))return;
 const business=changes.some(c=>targets.has(c.path?.[0])&&!empty(c)||c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.after?.kind==='inventoryManagement292'&&targets.has(c.after?.table));
 if(!business){
  // Other existing operations call init while opening inventory. Preserve only
  // its exact deterministic defaults; they cannot act as a configuration edit.
  const initialized={settings:copy(before.settings||{}),v12:{operationLedger:[]}};
  for(const key of targets)if(Object.hasOwn(before,key))initialized[key]=copy(before[key]);
  I.init(initialized);
  if(!D.equal(initialized.settings.inventoryManagement292,after.settings?.inventoryManagement292)||[...targets].some(key=>!D.equal(rows(initialized,key),rows(after,key))))throw Error('تهيئة إعدادات المخزون لا تطابق الافتراضات الأصلية؛ التعديل يحتاج التدقيق.');
  return;
 }

 // Only this isolated definition group can use the inventory exception. No
 // movement, price, warehouse permission or financial document is authorized.
 if(!changes.length||changes.length>200)throw Error('مجموعة تعريفات المخزون تتجاوز حد الحارس.');
 for(const c of changes){const p=c.path||[],r=p[0];
  if(p.length===1&&initRoots.has(r)&&empty(c))continue;
  if(r==='warehousePermissions292'&&p.length===4&&p[1]?.id!=null&&Object.keys(p[1]).length===1&&p[2]==='rights'&&['view','add','edit','approve','viewCost'].includes(p[3]))continue;
  if(targets.has(r)&&p.length>=2&&p.length<=3&&p[1]&&typeof p[1]==='object'&&Object.keys(p[1]).length===1&&p[1].id!=null)continue;
  if(r==='settings'&&p[1]==='inventoryManagement292'&&p.length>=2&&p.length<=3)continue;
  // A newly appended chain witness accompanies ordinary inventory saves.
  // Never permit replacing, removing or rewriting any existing witness. The
  // infrastructure/audit-chain validators still verify authenticity and hash.
  if(definitionAudit567(c))continue;
  if(r==='v6AuditLog'||r==='v12'&&p[1]==='auditChain'){
   const id=p.find(part=>part&&typeof part==='object'&&part.id!=null)?.id;
   throw Object.assign(Error('المسار غير المتوقع: سجل تدقيق سابق أو مسار تدقيق غير صالح. راجع أصل السجل دون حذفه أو تعديله: '+String(id??r)+'؛ الحقل: '+p.filter(part=>typeof part==='string').join('.')),{table:r==='v12'?'v12.auditChain':r,recordId:String(id??''),field:p.at(-1)?.id!=null?'record':String(p.at(-1))});
  }
  if(r==='v12'&&p[1]==='operationLedger'&&p.length===3&&p[2]&&typeof p[2]==='object'&&Object.keys(p[2]).length===1&&same(p[2].id,c.after?.id)&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='inventoryManagement292'&&targets.has(c.after?.table))continue;
  throw Object.assign(Error('حفظ تعريفات المخزون لا يغير الحركات أو الصلاحيات أو مسارًا آخر. المسار غير المتوقع: '+p.slice(0,3).map(v=>typeof v==='object'?'[id]':String(v)).join('.')),{table:String(r),field:p.slice(1).map(v=>typeof v==='object'?'id':String(v)).join('.')});
 }
 const actor=rows(before,'users').find(u=>same(u.id,x.actor?.id)),catalogOnly=changes.every(c=>empty(c)||definitionAudit567(c)||c.path?.[0]==='schoolSupplies'||c.path?.[0]==='settings'&&c.path[1]==='inventoryManagement292'||c.path?.[0]==='v12'&&c.after?.table==='schoolSupplies');
 if(!actor||!root.SchoolRolePermissions292Core.activeUser(actor)||actor.disabled===true)throw Error('تعريفات المخزون تحتاج حسابًا نشطًا غير معطل.');
 if(!catalogOnly&&(!I.admin(actor)||before.settings?.branchScoped===true||actor.branchId&&actor.isFullAdmin!==true&&String(actor.username||'').toLowerCase()!=='admin'))throw Error('تعريفات المخزون متاحة لمدير المدرسة العام النشط فقط.');
 // Replay only appends to this list. Its old rows are read-only and are compared
 // against the submitted history below, including every nested business value.
 const oldLedger=rows(before.v12,'operationLedger'),nextLedger=rows(after.v12,'operationLedger');
 const work={settings:copy(before.settings||{}),users:[copy(actor)],v12:{operationLedger:oldLedger.slice(),roleTemplates250:copy(rows(before.v12,'roleTemplates250')),roleTemplates:copy(rows(before.v12,'roleTemplates'))}};
 for(const key of ['schoolBooks','schoolWarehouses','warehousePermissions292','suppliers','invoices','studentItemDeliveries292'])work[key]=copy(rows(before,key));
 for(const key of targets){if(Object.hasOwn(before,key))work[key]=copy(before[key]);const a=rows(before,key),b=rows(after,key);if(a.length>10000||b.length>10000||new Set(a.map(r=>String(r.id))).size!==a.length||new Set(b.map(r=>String(r.id))).size!==b.length)throw Error('معرف تعريف المخزون مكرر أو تجاوز الحد.');}
 I.init(work);
 const oldIds=new Set(oldLedger.map(r=>String(r.id))),oldOps=new Set(oldLedger.map(r=>String(r.operationId)));
 const fresh=nextLedger.filter(a=>!oldIds.has(String(a.id))&&a.kind==='inventoryManagement292'&&targets.has(a.table));
 // Existing-row deltas omit updatedAt. Keep the latest accepted audit image
 // per definition so a subsequent offline edit can prove its original clock.
 const previousImage=new Map();
 const recordKey=a=>JSON.stringify([a.table,String(a.recordId)]);
 for(const row of oldLedger)if(row.kind==='inventoryManagement292'&&targets.has(row.table))previousImage.set(recordKey(row),row.after);
 const afterById=new Map(),duplicateIds=new Map();
 for(const row of nextLedger){
  const key=String(row.id??'');
  if(!afterById.has(key)){afterById.set(key,row);continue;}
  if(!duplicateIds.has(key))duplicateIds.set(key,[]);
  duplicateIds.get(key).push(row);
 }
 for(const old of oldLedger){
  const key=String(old.id??''),first=afterById.get(key);
  if(!D.equal(first,old)&&!duplicateIds.get(key)?.some(row=>D.equal(row,old)))throw Error('تدقيق المخزون السابق لا يمكن تغييره أو حذفه.');
 }
 if(!fresh.length)throw Error('تعريف المخزون يحتاج سجل تدقيق جديدًا مطابقًا.');
 const newIds=new Set(),newOps=new Set();
 for(const audit of fresh){
  if(!/^INV-AUD-[A-Za-z0-9-]{3,160}$/.test(String(audit.id))||!/^INV-OP-[A-Za-z0-9-]{3,160}$/.test(String(audit.operationId))||newIds.has(String(audit.id))||oldOps.has(String(audit.operationId))||newOps.has(String(audit.operationId))||!same(audit.userId,actor.id)||!same(audit.userName,actor.name||actor.username)||!Number.isFinite(Date.parse(audit.at)))throw Error('هوية تدقيق المخزون أو منفذه غير صالح.');
  newIds.add(String(audit.id));newOps.add(String(audit.operationId));
  const value=audit.after,prior=rows(work,audit.table).find(r=>same(r.id,audit.recordId));
  if(!value||typeof value!=='object'||Array.isArray(value)||!same(value.id,audit.recordId)||!same(value.updatedBy,actor.id)||!Number.isFinite(Date.parse(value.updatedAt))||Date.parse(audit.at)<Date.parse(value.updatedAt)||Date.parse(audit.at)-Date.parse(value.updatedAt)>60000)throw Error('توقيت تعريف المخزون أو مرجعه غير مطابق.');
  if(audit.table==='inventoryPolicies292'){
   if(value.costingMethod!==I.policy(work).costingMethod&&I.costingHistory(before))throw Error('تثبتت طريقة التكلفة بوجود حركات مخزنية سابقة.');
   if(audit.action!=='configure'||value.id!=='INV-POLICY-292'||value.active!==true)throw Error('هوية سياسة المخزون أو إجراء حفظها غير صالح.');
   const booleans=['allowNegativeStock','requirePurchaseApproval','separationOfDuties','blockSensitiveOffline','lockWarehouseDuringCount','hideCostFromStorekeeper','requireReceiptInspection'];
   if(value.version!==292||!['simple','advanced'].includes(value.mode)||!['average','fifo'].includes(value.costingMethod)||booleans.some(k=>typeof value[k]!=='boolean')||!Number.isInteger(value.reorderLeadDays)||value.reorderLeadDays<0||value.reorderLeadDays>365||!Number.isInteger(value.defaultReorderLevel)||value.defaultReorderLevel<0||value.defaultReorderLevel>1000000)throw Error('قيم سياسة المخزون خارج الحدود المعتمدة.');
   for(const key of new Set([...Object.keys(prior||{}),...Object.keys(value)]))if(!policyFields.has(key)&&!['id','active'].includes(key)&&!D.equal(prior?.[key],value[key]))throw Error('سياسة المخزون لا تضيف حقول صلاحيات أو حركة.');
  }else if(audit.table==='warehousePermissions292'){
   if(audit.action!==(prior?'update':'create')||typeof value.id!=='string'||!value.id.trim()||value.id.length>200||typeof value.active!=='boolean')throw Error('تعريف صلاحية المخزن غير صالح.');
   if(value.userId&&!rows(before,'users').some(user=>same(user.id,value.userId)))throw Error('مستخدم صلاحية المخزن غير موجود في المدرسة.');
   if(prior&&['warehouseId','userId','role','naturalKey'].some(key=>!same(prior[key],value[key])))throw Error('لا يمكن تغيير هوية مستفيد صلاحية المخزن.');
  }else if(audit.table==='schoolSupplies'){
   if(audit.action!==(prior?'update':'create')||!['string','number'].includes(typeof value.id)||!String(value.id).trim()||String(value.id).length>200||typeof value.name!=='string'||!value.name.trim()||value.name.length>200||!['supply','uniform','asset','consumable','service'].includes(value.type)||typeof value.active!=='boolean')throw Error('هوية صنف المخزون أو بياناته غير صالحة.');
   for(const key of new Set([...Object.keys(prior||{}),...Object.keys(value)]))if(!itemFields495.has(key)&&!D.equal(prior?.[key],value[key]))throw Error('تعريف الصنف لا يضيف حقل صلاحيات أو بيانات خارج الكتالوج.');
   I.assertUniformSupplyMode671(before,actor,prior,value);
   I.assertUniformDefinition734({...before,schoolSupplies:work.schoolSupplies},actor,prior,value);
   if(value.unit!=null&&(typeof value.unit!=='string'||value.unit.length>80))throw Error('وحدة الصنف غير صالحة.');
   if(typeof value.sku!=='string'||value.sku.length>80||typeof value.barcode!=='string'||value.barcode.length>120||!Number.isFinite(value.salePrice)||value.salePrice<0||value.salePrice>1e12||!Number.isInteger(value.reorderLevel)||value.reorderLevel<0||value.reorderLevel>1000000||typeof value.serialTracked!=='boolean'||typeof value.expiryTracked!=='boolean')throw Error('سعر الصنف أو رمزه أو حد إعادة الطلب غير صالح.');
   if(value.uniformComponents584!=null||Array.isArray(prior?.uniformComponents584)){
    const parts=value.uniformComponents584;if(!Array.isArray(parts)||parts.length<1||parts.length>12||parts.some(n=>typeof n!=='string'||!n.trim()||n.length>120||n!==n.trim()||/[\x00-\x1f]/.test(n))||new Set(parts.map(n=>n.normalize('NFKC').toLowerCase())).size!==parts.length||value.type!=='uniform'||value.parentItemId||!value.uniformGradeId571||!value.tailorSupplierId||value.tailorCost571==null||prior&&!Array.isArray(prior.uniformComponents584))throw Error('تعريف مكونات التفصيل المباشر غير صالح.');
   }
   if(value.uniformGradeId571!=null||value.tailorCost571!=null){
    if(value.type!=='uniform'||value.parentItemId||!String(value.id).startsWith('UNIFORM555-')||!String(value.uniformGradeId571||'').trim()||String(value.uniformGradeId571).length>200||!I.admin(actor)||actor.branchId&&actor.isFullAdmin!==true||before.settings?.branchScoped===true)throw Error('تعريف الزي الرسمي والتكلفة للمدير العام فقط.');
    if(value.tailorCost571!=null&&(!value.tailorSupplierId||!Number.isFinite(value.tailorCost571)||value.tailorCost571<0||value.tailorCost571>1e9))throw Error('تكلفة الخياط غير صالحة.');
   }
   if(value.tailorSupplierId&&(value.type!=='uniform'||!rows(before,'suppliers').some(s=>same(s.id,value.tailorSupplierId)&&I.active(s))&&!(value.active===false&&prior&&same(prior.tailorSupplierId,value.tailorSupplierId))))throw Error('خياط الزي المدرسي يجب أن يكون مورداً فعالاً مثبتاً في المدرسة.');
   if(value.active===false&&prior&&prior.active!==false&&value.type==='uniform'&&!value.parentItemId&&String(value.id).startsWith('UNIFORM555-')){
    const code='uniform571:'+value.id,ids=new Set([String(value.id),...rows(before,'schoolSupplies').filter(r=>same(r.parentItemId,value.id)).map(r=>String(r.id))]);
    if([...rows(before,'feePlans'),...rows(before,'feeRangePlans')].some(r=>I.active(r)&&same(r.serviceCode,code)))throw Error('عطل تعريفات رسوم الزي المرتبطة أولًا.');
    if(rows(before,'inventoryRequests292').some(r=>I.active(r)&&ids.has(String(r.itemId))&&!['completed','cancelled','rejected','delivered'].includes(r.status)))throw Error('أنهِ طلبات الزي القائمة أولًا.');
   }
   if(['measurementAddress','measurementInstructions'].some(key=>value[key]!=null&&typeof value[key]!=='string')||String(value.measurementAddress||'').length>300||String(value.measurementInstructions||'').length>500)throw Error('تعليمات قياس الزي خارج الحدود المعتمدة.');
   for(const [field,table]of [['categoryId','inventoryCategories292'],['unitId','inventoryUnits292'],['parentItemId','schoolSupplies'],['warehouseId','schoolWarehouses']])if(value[field]&&(!rows(work,table).some(r=>same(r.id,value[field])&&I.active(r))||field==='parentItemId'&&same(value.id,value[field])))throw Error('مرجع صنف المخزون غير موجود أو موقوف.');
   let cursor=String(value.parentItemId||''),seen=new Set([String(value.id)]);while(cursor){if(seen.has(cursor))throw Error('روابط أصناف المخزون دائرية.');seen.add(cursor);cursor=String(rows(work,'schoolSupplies').find(r=>same(r.id,cursor))?.parentItemId||'');}
   const R=root.SchoolRolePermissions292Core;if(!R.recordAllowed(before,actor,value,{module:'inventory',dataType:'financial'}))throw Error('صنف المخزون خارج نطاق المستخدم.');
  }else{
   if(audit.action!==(prior?'update':'create')||!['string','number'].includes(typeof value.id)||String(value.id).length>200||!String(value.id).trim()||typeof value.name!=='string'||!value.name.trim()||value.name.length>200||typeof value.code!=='string'||!value.code.trim()||value.code.length>80||typeof value.active!=='boolean')throw Error('بيانات تصنيف المخزون أو وحدة القياس غير صالحة.');
   for(const key of new Set([...Object.keys(prior||{}),...Object.keys(value)]))if(!referenceFields.has(key)&&!D.equal(prior?.[key],value[key]))throw Error('تعريف المخزون لا يضيف حقل سنة أو صلاحيات أو بيانات أخرى.');
   if(value.parentId&&(audit.table!=='inventoryCategories292'||same(value.parentId,value.id)||!rows(work,'inventoryCategories292').some(r=>same(r.id,value.parentId)&&I.active(r))))throw Error('التصنيف الأب غير موجود أو غير صالح.');
   let cursor=String(value.parentId||''),seen=new Set([String(value.id)]);while(cursor){if(seen.has(cursor))throw Error('روابط تصنيفات المخزون دائرية.');seen.add(cursor);cursor=String(rows(work,'inventoryCategories292').find(r=>same(r.id,cursor))?.parentId||'');}
  }
  const DateBefore=root.Date,ledgerAt=work.v12.operationLedger.length;let ticks=0;
  try{root.Date=class extends DateBefore{constructor(...args){super(...(args.length?args:[ticks++===0?value.updatedAt:audit.at]));}static now(){return DateBefore.parse(audit.at);}};
   if(audit.table==='inventoryPolicies292')I.saveSettings(work,actor,value);else if(audit.table==='schoolSupplies')I.itemSave(work,actor,value);else if(audit.table==='warehousePermissions292')I.warehousePermissionSave(work,actor,value);else I.referenceSave(work,actor,audit.table==='inventoryUnits292'?'unit':'category',value);
  }finally{root.Date=DateBefore;}
  const generated=copy(work.v12.operationLedger[ledgerAt]);if(work.v12.operationLedger.length!==ledgerAt+1||!generated)throw Error('إعادة الحارس لم تنتج التدقيق المطابق.');
  generated.id=audit.id;generated.operationId=audit.operationId;
  // Earlier clients captured an edited catalog/permission object as the before-image.
  // The replay above still started from the authoritative warehouse record.
  if(prior&&['warehousePermissions292','schoolSupplies','inventoryUnits292','inventoryCategories292'].includes(audit.table)&&D.equal(audit.before,generated.after))generated.before=generated.after;
  if(generated.before&&audit.before&&!D.equal(generated.before,audit.before)&&D.equal(previousImage.get(recordKey(audit)),audit.before)){
   const verified={...generated.before,updatedAt:audit.before.updatedAt};
   if(D.equal(verified,audit.before))generated.before=verified;
  }
  if(!D.equal(generated,audit))throw Error('تدقيق المخزون لا يطابق إعادة تطبيق الحارس الأصلي.');
  previousImage.set(recordKey(audit),audit.after);
 }
 for(const key of targets)if(!tableReplayEqual(rows(work,key),rows(after,key),rows(before,key),key,changes))throw Error('تعريفات المخزون أو الصلاحيات لا تطابق السلسلة المدققة.');
 if(!clockReplayEqual(work.settings.inventoryManagement292,after.settings?.inventoryManagement292,before.settings?.inventoryManagement292,['settings','inventoryManagement292'],changes))throw Error('نسخة إعدادات المخزون لا تطابق السياسة المدققة.');
}
const receiptRoots495=new Set(['studentItemDeliveries292','inventoryReservations292','inventoryRequests292']);
function receiptSelected495(changes){return changes.some(c=>receiptRoots495.has(c.path?.[0])&&!empty(c)||c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.after?.kind==='inventoryManagement292'&&receiptRoots495.has(c.after.table));}
function validateReceipts495(x){
 const {before,after,changes}=x,R=root.SchoolRolePermissions292Core,actor=rows(before,'users').find(u=>same(u.id,x.actor?.id));
 if(!actor||!R.activeUser(actor)||actor.disabled===true)throw Error('تسليم المخزون يحتاج حسابًا نشطًا غير معطل.');
 if(!changes.length||changes.length>200)throw Error('مجموعة تسليم الكتب تتجاوز حد الحارس.');
 const oldAudits=rows(before.v12,'operationLedger'),oldIds=new Set(oldAudits.map(r=>String(r.id))),oldOps=new Set(oldAudits.map(r=>String(r.operationId))),allAudits=rows(after.v12,'operationLedger');
 for(const prior of oldAudits)if(!allAudits.some(r=>same(r.id,prior.id)&&D.equal(r,prior)))throw Error('تدقيق المخزون السابق لا يمكن تغييره أو حذفه.');
 const fresh=allAudits.filter(r=>!oldIds.has(String(r.id))),mains=fresh.filter(r=>r.kind==='inventoryManagement292'&&r.table==='studentItemDeliveries292');
 if(!mains.length||fresh.some(r=>r.kind!=='inventoryManagement292'||!receiptRoots495.has(r.table)))throw Error('سند تسليم الكتاب يحتاج تدقيقه المرتبط الكامل.');
 const ids=new Set(),ops=new Set(),deliveries=new Set(),bookIds=new Set(),journalIds=new Set();
 for(const a of fresh){if(!/^INV-AUD-[A-Za-z0-9-]{3,160}$/.test(String(a.id))||!/^INV-OP-[A-Za-z0-9-]{3,160}$/.test(String(a.operationId))||ids.has(String(a.id))||ops.has(String(a.operationId))||oldOps.has(String(a.operationId))||!same(a.userId,actor.id)||!same(a.userName,actor.name||actor.username)||!Number.isFinite(Date.parse(a.at)))throw Error('هوية تدقيق تسليم المخزون أو منفذه غير صالح.');ids.add(String(a.id));ops.add(String(a.operationId));}
 for(const a of mains){
  const v=a.after,stamp=a.action==='return'?v?.returnedAt:v?.deliveredAt;
  if(!v||!same(v.id,a.recordId)||!['deliver','return'].includes(a.action)||v.itemType!=='book'||v.deliveryType!=='normal'||v.quantity!==1||!Number.isFinite(Date.parse(stamp))||a.at!==stamp||deliveries.has(String(v.id)))throw Error('سند الكتاب يقتصر على نسخة واحدة وقرار تسليم أو مرتجع أصلي واضح.');
  if(!R.recordAllowed(before,actor,v,{module:'inventory',dataType:'financial'}))throw Error('سند تسليم الكتاب خارج نطاق المستخدم.');
  deliveries.add(String(v.id));
  const matches=rows(after,'bookDistributions').filter(r=>same(r.yearId,v.yearId)&&same(r.classId,v.classId)&&same(r.studentId,v.studentId)&&same(r.bookId,v.itemId));
  if(matches.length!==1||!same(matches[0].warehouseId,v.warehouseId)||matches[0].received!==(a.action==='deliver'))throw Error('سند المخزون لا يطابق توزيع الكتاب في السنة والفصل والمخزن.');
  const distribution=matches[0];bookIds.add(String(distribution.id));
  const key=a.action==='deliver'?'giftJournalId392':'giftReturnJournalId392';if(distribution[key])journalIds.add(String(distribution[key]));
 }
 const selector=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===1&&p.id!=null&&String(p.id).length>0&&String(p.id).length<=200;
 for(const c of changes){const p=c.path||[],r=p[0];
  if(p.length===1&&initRoots.has(r)&&empty(c))continue;
  if(p.length===2&&r==='v12'&&['operationLedger','notifications','journalEntries','journalLines'].includes(p[1])&&empty(c))continue;
  if(receiptRoots495.has(r)&&p.length>=2&&p.length<=3&&selector(p[1])&&(p.length===2||typeof p[2]==='string'))continue;
  if(r==='bookDistributions'&&p.length>=2&&p.length<=3&&selector(p[1])&&bookIds.has(String(p[1].id))&&(p.length===2||typeof p[2]==='string'))continue;
  if(r==='settings'&&p[1]==='inventoryManagement292'&&p.length>=2&&p.length<=3)continue;
  if(r==='v12'&&p.length===3&&selector(p[2])&&c.beforeExists===false&&c.afterExists===true&&same(p[2].id,c.after?.id)){
   if(p[1]==='operationLedger'&&ids.has(String(p[2].id)))continue;
   if(p[1]==='notifications'&&c.after?.type==='inventory'&&deliveries.has(String(c.after.requestId)))continue;
   if(p[1]==='journalEntries'&&journalIds.has(String(p[2].id)))continue;
   if(p[1]==='journalLines'&&journalIds.has(String(c.after?.journalId)))continue;
  }
  throw Error('سند تسليم الكتاب لا يغير حركة أو قيدًا أو مسارًا غير مرتبط.');
 }
 // The existing ERP392 replay remains the authority for stock, entitlement,
 // gift cost, exact balanced journals, year locks, actor and warehouse rights.
 root.SchoolNativeBooks350.replay392(x);
 const work=copy(before);I.init(work);work.v12.notifications=rows(work.v12,'notifications');let auditAt=0;
 const newNotices=rows(after.v12,'notifications').filter(n=>!rows(before.v12,'notifications').some(old=>same(old.id,n.id))),usedNotices=new Set();
 for(const main of mains){
  const value=main.after,stamp=main.action==='return'?value.returnedAt:value.deliveredAt,DateBefore=root.Date,at=work.v12.operationLedger.length,noticeAt=work.v12.notifications.length;
  try{root.Date=class extends DateBefore{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return DateBefore.parse(stamp);}};
   if(main.action==='deliver')I.deliverStudentItem(work,actor,value);else I.returnStudentItem(work,actor,value.id,{reason:value.returnReason});
  }finally{root.Date=DateBefore;}
  const generated=work.v12.operationLedger.slice(at),actual=fresh.slice(auditAt,auditAt+generated.length);
  if(!generated.length||generated.length!==actual.length||!same(actual.at(-1)?.id,main.id))throw Error('تدقيق سند التسليم لا يطابق ترتيب آثاره الأصلية.');
  for(let i=0;i<generated.length;i++){const expected=copy(generated[i]),got=actual[i];expected.id=got.id;expected.operationId=got.operationId;if(!D.equal(expected,got))throw Error('تدقيق سند التسليم لا يطابق إعادة تطبيق المحرك الأصلي.');work.v12.operationLedger[at+i]=copy(got);}auditAt+=generated.length;
  for(let i=noticeAt;i<work.v12.notifications.length;i++){const expected=copy(work.v12.notifications[i]),matches=newNotices.filter(n=>!usedNotices.has(String(n.id))&&same(n.requestId,expected.requestId)&&n.createdAt===expected.createdAt);if(matches.length!==1||!/^INV-NOT-[A-Za-z0-9-]{3,160}$/.test(String(matches[0].id)))throw Error('إشعار سند الكتاب لا يطابق مصدره.');expected.id=matches[0].id;if(!D.equal(expected,matches[0]))throw Error('إشعار سند الكتاب لا يطابق الطالب والمنفذ والأثر.');usedNotices.add(String(matches[0].id));work.v12.notifications[i]=copy(matches[0]);}
  // Journal IDs are opaque. The unchanged financial replay above has already
  // proved their unique source, lines, amounts, time and actor byte for byte.
  for(const distribution of rows(work,'bookDistributions'))if(bookIds.has(String(distribution.id))){const actualRow=rows(after,'bookDistributions').find(r=>same(r.id,distribution.id));for(const key of ['giftJournalId392','giftReturnJournalId392'])if(distribution[key]&&journalIds.has(String(actualRow?.[key])))distribution[key]=actualRow[key];}
 }
 if(auditAt!==fresh.length||usedNotices.size!==newNotices.length)throw Error('مجموعة تسليم الكتاب تتضمن أثرًا إضافيًا غير متحقق.');
 for(const key of [...receiptRoots495,'bookDistributions'])if(!tableReplayEqual(rows(work,key),rows(after,key),rows(before,key),key,changes))throw Error('سند الكتاب أو حجزه أو طلبه لا يطابق السلسلة المدققة.');
 if(!D.equal(rows(work.v12,'notifications'),rows(after.v12,'notifications')))throw Error('لا يمكن تعديل إشعار سابق مع سند تسليم الكتاب.');
 if(!clockReplayEqual(work.settings.inventoryManagement292,after.settings?.inventoryManagement292,before.settings?.inventoryManagement292,['settings','inventoryManagement292'],changes))throw Error('سند الكتاب لا يغير سياسة المخزون.');
}

function uniformJournalChange708(c){
 const p=c.path||[],r=c.after;
 return p[0]==='v12'&&['journalEntries','journalLines'].includes(p[1])&&(p.length===2&&empty(c)||p.length===3&&p[2]&&typeof p[2]==='object'&&Object.keys(p[2]).length===1&&same(p[2].id,r?.id)&&c.beforeExists===false&&c.afterExists===true&&String(r?.id||'').startsWith('JF-uniformStock708-'));
}
function compareUniformJournals708(before,after,work,changes){
 for(const key of ['journalEntries','journalLines'])if(!tableReplayEqual(rows(work.v12,key),rows(after.v12,key),rows(before.v12,key),'v12.'+key,changes))throw Error('قيد مخزون الزي لا يطابق الاستلام والصرف والتكلفة الأصلية: '+key);
 return {entries:rows(work.v12,'journalEntries').filter(r=>!rows(before.v12,'journalEntries').some(o=>same(o.id,r.id))),lines:rows(work.v12,'journalLines').filter(r=>!rows(before.v12,'journalLines').some(o=>same(o.id,r.id)))};
}
function stockReceiptSelected708(x){return x.changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.after?.kind==='inventoryManagement292'&&c.after.table==='studentItemDeliveries292'&&c.after.after?.itemType==='supply');}
function validateStockReceipts708(x){
 const {before,after,changes}=x,R=root.SchoolRolePermissions292Core,actor=rows(before,'users').find(u=>same(u.id,x.actor?.id));
 if(!actor||!R.activeUser(actor)||actor.disabled===true||changes.length>200)throw Error('سند تسليم الزي يحتاج حسابًا فعالًا ومجموعة واحدة متحققة.');
 const allowed=new Set([...receiptRoots495,'inventoryMovements292']),oldAudits=rows(before.v12,'operationLedger'),oldIds=new Set(oldAudits.map(a=>String(a.id))),oldOps=new Set(oldAudits.map(a=>String(a.operationId))),fresh=rows(after.v12,'operationLedger').filter(a=>!oldIds.has(String(a.id)));
 if(!oldAudits.every(a=>rows(after.v12,'operationLedger').some(b=>same(a.id,b.id)&&D.equal(a,b))))throw Error('لا يمكن تغيير تدقيق مخزون سابق.');
 const mains=fresh.filter(a=>a.table==='studentItemDeliveries292');
 if(mains.length!==1||fresh.some(a=>a.kind!=='inventoryManagement292'||!allowed.has(a.table)))throw Error('سند الزي يحتاج حركة واحدة وتدقيقها الكامل.');
 const main=mains[0],value=main.after,returning=main.action==='return',stamp=returning?value?.returnedAt:value?.deliveredAt;
 if(!value||!same(main.recordId,value.id)||!['deliver','return'].includes(main.action)||value.itemType!=='supply'||value.deliveryType!=='normal'||!Number.isSafeInteger(value.quantity)||value.quantity<1||value.quantity>1000000||!Number.isFinite(Date.parse(stamp)))throw Error('بيانات سند تسليم الزي أو المرتجع غير صالحة.');
 if(!R.recordAllowed(before,actor,value,{module:'inventory',dataType:'financial'}))throw Error('سند تسليم الزي خارج نطاق المستخدم.');
 const supply=rows(before,'schoolSupplies').find(r=>same(r.id,value.itemId));
 if(!I.active(supply)||supply.type!=='uniform'||Array.isArray(supply.uniformComponents584))throw Error('هذا الحارس مخصص لتسليم الزي المخزني.');
 const ids=new Set(),ops=new Set();
 for(const a of fresh){
  if(!/^INV-AUD-[A-Za-z0-9-]{3,160}$/.test(String(a.id))||!/^INV-OP-[A-Za-z0-9-]{3,160}$/.test(String(a.operationId))||ids.has(String(a.id))||ops.has(String(a.operationId))||oldOps.has(String(a.operationId))||!same(a.userId,actor.id)||!same(a.userName,actor.name||actor.username)||!a.after||!same(a.recordId,a.after.id))throw Error('هوية تدقيق تسليم الزي غير صالحة.');
  ids.add(String(a.id));ops.add(String(a.operationId));
 }
 const moves=fresh.filter(a=>a.table==='inventoryMovements292'),notices=rows(after.v12,'notifications').filter(n=>!rows(before.v12,'notifications').some(o=>same(o.id,n.id)));
 if(moves.length!==1||moves[0].action!=='postMovement'||moves[0].after.sourceType!=='studentItemDelivery292'||!same(moves[0].after.sourceId,value.id)||notices.length!==(returning?0:1))throw Error('حركة المخزن أو إشعار التسليم غير مكتمل.');
 const move=moves[0],moveValue=move.after;
 if(!/^MOV-[A-Za-z0-9-]{3,160}$/.test(String(moveValue.id))||rows(before,'inventoryMovements292').some(r=>same(r.id,moveValue.id)))throw Error('معرف حركة تسليم الزي مكرر.');
 const selector=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===1&&p.id!=null&&String(p.id).length>0&&String(p.id).length<=200;
 for(const c of changes){const p=c.path||[],r=p[0];
  if(uniformJournalChange708(c))continue;
  if(p.length===1&&initRoots.has(r)&&empty(c)||p.length===2&&r==='v12'&&['operationLedger','notifications'].includes(p[1])&&empty(c)||definitionAudit567(c))continue;
  if(allowed.has(r)&&p.length>=2&&p.length<=3&&selector(p[1])&&(p.length===2||typeof p[2]==='string'))continue;
  if(r==='settings'&&p[1]==='inventoryManagement292'&&p.length>=2&&p.length<=3)continue;
  if(r==='v12'&&p.length===3&&selector(p[2])&&c.beforeExists===false&&c.afterExists===true&&same(p[2].id,c.after?.id)){
   if(p[1]==='operationLedger'&&ids.has(String(p[2].id)))continue;
   if(p[1]==='notifications'&&c.after?.type==='inventory'&&same(c.after.requestId,value.id))continue;
  }
  throw Error('سند تسليم الزي لا يغير مستندًا ماليًا أو سجلًا غير مرتبط.');
 }
 const dates=[stamp,moveValue.createdAt,move.at,...fresh.filter(a=>!['inventoryMovements292','studentItemDeliveries292'].includes(a.table)).map(a=>a.at),...notices.map(n=>n.createdAt),main.at];
 if(dates.some((at,i)=>typeof at!=='string'||!Number.isFinite(Date.parse(at))||new Date(at).toISOString()!==at||Math.abs(Date.parse(at)-Date.parse(stamp))>60000||i>0&&Date.parse(at)<Date.parse(dates[i-1])))throw Error('توقيت تسليم الزي أو ترتيب آثاره غير مطابق.');
 const work=copy(before);I.init(work);work.v12.notifications=rows(work.v12,'notifications');const auditAt=work.v12.operationLedger.length,noticeAt=work.v12.notifications.length,DateBefore=root.Date;let tick=0;
 try{root.Date=class extends DateBefore{constructor(...args){super(...(args.length?args:[dates[tick++]||main.at]));}static now(){return DateBefore.parse(main.at);}};
  if(returning)I.returnStudentItem(work,actor,value.id,{reason:value.returnReason});else I.deliverStudentItem(work,actor,value);
 }finally{root.Date=DateBefore;}
 const generated=work.v12.operationLedger.slice(auditAt);
 if(tick!==dates.length||generated.length!==fresh.length)throw Error('إعادة تسليم الزي لم تنتج جميع الآثار.');
 const generatedMove=rows(work,'inventoryMovements292').at(-1),generatedMoveId=generatedMove.id;generatedMove.id=moveValue.id;
 for(let i=0;i<generated.length;i++){
  const e=copy(generated[i]),got=fresh[i];e.id=got.id;e.operationId=got.operationId;
  if(e.table==='inventoryMovements292'&&same(e.recordId,generatedMoveId)){e.recordId=moveValue.id;e.after.id=moveValue.id;}
  if(!D.equal(e,got))throw Error('تدقيق تسليم الزي لا يطابق إعادة الحساب: '+got.table);
 }
 const generatedNotices=work.v12.notifications.slice(noticeAt);
 if(generatedNotices.length!==notices.length)throw Error('إشعار تسليم الزي غير مطابق.');
 for(let i=0;i<notices.length;i++){
  if(!/^INV-NOT-[A-Za-z0-9-]{3,160}$/.test(String(notices[i].id)))throw Error('هوية إشعار تسليم الزي غير صالحة.');
  generatedNotices[i].id=notices[i].id;if(!D.equal(generatedNotices[i],notices[i]))throw Error('إشعار الزي لا يطابق الطالب والمنفذ.');
 }
 for(const key of allowed)if(!tableReplayEqual(rows(work,key),rows(after,key),rows(before,key),key,changes))throw Error('رصيد الزي أو حجزه أو تسليمه لا يطابق المحرك: '+key);
 if(!D.equal(rows(work.v12,'notifications'),rows(after.v12,'notifications'))||!clockReplayEqual(work.settings.inventoryManagement292,after.settings?.inventoryManagement292,before.settings?.inventoryManagement292,['settings','inventoryManagement292'],changes))throw Error('سند الزي لا يعدل إشعارًا سابقًا أو سياسة المخزون.');
 return compareUniformJournals708(before,after,work,changes);
}

const procurementRoots583=new Set(['supplierItemPrices292','purchaseRequests292','purchaseOrders292','goodsReceipts292','inventoryMovements292','supplyMovements']);
function procurementSelected583(changes){return changes.some(c=>procurementRoots583.has(c.path?.[0])&&!empty(c)||c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.after?.kind==='inventoryManagement292'&&procurementRoots583.has(c.after.table));}
function validateProcurement583(x){
 const {before,after,changes}=x,R=root.SchoolRolePermissions292Core,actor=rows(before,'users').find(u=>same(u.id,x.actor?.id));
 if(!actor||!R.activeUser(actor)||actor.disabled===true||!I.admin(actor)||actor.branchId&&actor.isFullAdmin!==true||before.settings?.branchScoped===true)throw Error('عمليات المشتريات المزامنة تحتاج مديرًا عامًا فعالًا حتى تكتمل صلاحيات الفروع.');
 if(!changes.length||changes.length>200)throw Error('مجموعة مشتريات تتجاوز حد الحارس.');
 const selector=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===1&&p.id!=null&&String(p.id).length>0&&String(p.id).length<=200;
 for(const c of changes){const p=c.path||[],r=p[0];
  if(uniformJournalChange708(c))continue;
  if(p.length===1&&(initRoots.has(r)||r==='supplyMovements')&&empty(c)||p.length===2&&r==='v12'&&p[1]==='operationLedger'&&empty(c)||definitionAudit567(c))continue;
  if(procurementRoots583.has(r)&&p.length>=2&&p.length<=3&&selector(p[1])&&(p.length===2||typeof p[2]==='string'))continue;
  if(r==='settings'&&p[1]==='inventoryManagement292'&&p.length>=2&&p.length<=3)continue;
  if(r==='v12'&&p[1]==='operationLedger'&&p.length===3&&selector(p[2])&&c.beforeExists===false&&c.afterExists===true&&same(p[2].id,c.after?.id)&&c.after?.kind==='inventoryManagement292'&&procurementRoots583.has(c.after.table))continue;
  throw Error('المشتريات لا تغير سجلًا خارج مجموعتها الموثقة: '+String(r));
 }
 const old=rows(before.v12,'operationLedger'),all=rows(after.v12,'operationLedger'),oldIds=new Set(old.map(a=>String(a.id))),ops=new Set(old.map(a=>String(a.operationId))),ids=new Set(oldIds),fresh=all.filter(a=>!oldIds.has(String(a.id)));
 if(!old.every(a=>all.some(b=>same(a.id,b.id)&&D.equal(a,b)))||!fresh.length)throw Error('تدقيق المشتريات السابق غير قابل للتعديل أو الحذف.');
 for(const a of fresh){if(a.kind!=='inventoryManagement292'||!procurementRoots583.has(a.table)||!/^INV-AUD-[A-Za-z0-9-]{3,160}$/.test(String(a.id))||!/^INV-OP-[A-Za-z0-9-]{3,160}$/.test(String(a.operationId))||ids.has(String(a.id))||ops.has(String(a.operationId))||!same(a.userId,actor.id)||!same(a.userName,actor.name||actor.username)||!Number.isFinite(Date.parse(a.at))||!a.after||!same(a.recordId,a.after.id))throw Error('هوية تدقيق المشتريات أو منفذه غير صالح.');ids.add(String(a.id));ops.add(String(a.operationId));}
 const main=fresh.at(-1),v=main.after,work=copy(before);I.init(work);
 const prior=rows(work,main.table).find(r=>same(r.id,main.recordId)),dates=[];
 const addDate=at=>{if(typeof at!=='string'||!Number.isFinite(Date.parse(at))||new Date(at).toISOString()!==at||Math.abs(Date.parse(main.at)-Date.parse(at))>60000)throw Error('توقيت المشتريات غير مطابق.');dates.push(at);};
 const yr=v.yearId||prior?.yearId;
 if(main.table!=='supplierItemPrices292'){
  if(!yr||!same(yr,work.settings.academicYearId)||!rows(work,'years').some(y=>same(y.id,yr)&&y.active!==false&&!y.deletedAt&&!y.closed&&!y.archived&&!y.locked&&!['closed','archived','مغلقة','مقفلة'].includes(String(y.status||''))))throw Error('اختر السنة الدراسية الحالية المفتوحة.');
  I.assertOpenYear(work,yr);
 }
 if(v.branchId&&!rows(work.v12,'branches250').concat(rows(work,'branches')).some(b=>same(b.id,v.branchId)&&I.active(b)))throw Error('فرع مستند المشتريات غير متاح.');
 if(v.warehouseId){const warehouse=rows(work,'schoolWarehouses').find(w=>same(w.id,v.warehouseId)&&I.active(w));if(!warehouse||warehouse.branchId&&!same(warehouse.branchId,v.branchId))throw Error('المخزن لا يطابق فرع مستند المشتريات.');}
 if(!R.recordAllowed(before,actor,v,{module:'inventory',dataType:'financial'}))throw Error('مستند المشتريات خارج نطاق المستخدم.');
 const action=main.action,table=main.table;
 let execute;
 if(table==='inventoryMovements292'&&action==='postMovement'&&['fabricPurchase697','uniformBatch697','readyUniformPurchase708'].includes(v.sourceType)){
  if(prior||fresh.length!==1)throw Error('حركة الاستلام مكررة.');
  addDate(v.createdAt);addDate(main.at);execute=()=>I.receipt697(work,actor,v);
 }else if(table==='supplyMovements'&&action==='custodyMove585'){
  if(fresh.length!==1||prior||!/^CUST585-[A-Za-z0-9-]{3,160}$/.test(String(v.id)))throw Error('حركة العهدة مكررة أو غير موثقة.');
  addDate(v.createdAt);addDate(main.at);execute=()=>I.custodyMove585(work,actor,v);
 }else if(table==='supplierItemPrices292'&&['create','update'].includes(action)){
  if(fresh.length!==1||!!prior!==(action==='update'))throw Error('تدقيق سعر المورد غير مطابق.');
  addDate(v.updatedAt);addDate(main.at);execute=()=>I.supplierPriceSave(work,actor,v);
 }else if(table==='purchaseRequests292'&&['create','update'].includes(action)){
  if(fresh.length!==1||!!prior!==(action==='update')||!['draft','pending'].includes(v.status)||rows(work,table).some(r=>!same(r.id,v.id)&&I.active(r)&&I.normalize(r.number)===I.normalize(v.number)))throw Error('طلب الشراء أو رقمه غير صالح.');
  addDate(v.updatedAt);addDate(main.at);execute=()=>I.purchaseRequestSave(work,actor,{...v,submit:v.status==='pending'});
 }else if(table==='purchaseRequests292'&&['approve','reject'].includes(action)){
  if(fresh.length!==1||!prior)throw Error('قرار طلب الشراء غير مطابق.');
  addDate(v.decidedAt);addDate(v.updatedAt);addDate(main.at);execute=()=>I.approvePurchaseRequest(work,actor,v.id,action==='approve',v.decisionReason);
 }else if(table==='purchaseOrders292'&&action==='create'){
  if(fresh.length!==1||prior)throw Error('أمر الشراء مكرر.');
  const req=v.requestId&&rows(work,'purchaseRequests292').find(r=>same(r.id,v.requestId));
  if(v.requestId&&(!req||req.status!=='approved'||!same(req.yearId,v.yearId)||!same(req.warehouseId,v.warehouseId)||!same(req.branchId,v.branchId)||!D.equal(req.lines,v.lines)||rows(work,table).some(r=>I.active(r)&&same(r.requestId,v.requestId))))throw Error('أمر الشراء لا يطابق الطلب المعتمد أو له أمر سابق.');
  addDate(v.createdAt);addDate(main.at);execute=()=>I.createPurchaseOrder(work,actor,v);
 }else if(table==='purchaseOrders292'&&['approve','reject'].includes(action)){
  if(fresh.length!==1||!prior)throw Error('قرار أمر الشراء غير مطابق.');
  addDate(v.decidedAt);addDate(v.updatedAt);addDate(main.at);execute=()=>I.decidePurchaseOrder(work,actor,v.id,action==='approve',v.decisionReason);
 }else if(table==='goodsReceipts292'&&action==='receive'){
  if(prior||!Array.isArray(v.lines)||!v.lines.length||v.lines.length>50)throw Error('سند الاستلام مكرر أو ناقص.');
  const order=rows(work,'purchaseOrders292').find(r=>same(r.id,v.orderId));if(!order||order.purchaseId)throw Error('الاستلام المرتبط بفاتورة سابقة يحتاج حارسه المالي المستقل.');
  const moves=fresh.slice(0,-2),progress=fresh.at(-2);
  if(!progress||progress.table!=='purchaseOrders292'||progress.action!=='receiveProgress'||!same(progress.recordId,v.orderId)||moves.some(a=>a.table!=='inventoryMovements292'||a.action!=='postMovement')||moves.length!==v.lines.filter(l=>l.acceptedQuantity>0).length)throw Error('آثار الاستلام غير مكتملة.');
  addDate(v.receivedAt);for(const move of moves){addDate(move.after.createdAt);addDate(move.at);}addDate(progress.at);addDate(main.at);
  execute=()=>I.receiveGoods(work,actor,v);
 }else throw Error('إجراء المشتريات غير مدعوم بهذا الحارس.');
 const oldDate=root.Date,base=work.v12.operationLedger.length;let index=0;
 try{root.Date=class extends oldDate{constructor(...a){super(...(a.length?a:[dates[index++]||main.at]));}static now(){return oldDate.parse(main.at);}};execute();}finally{root.Date=oldDate;}
 const generated=work.v12.operationLedger.slice(base);
 if(generated.length!==fresh.length||index!==dates.length)throw Error('إعادة تطبيق المشتريات لم تنتج جميع الآثار.');
 for(let i=0;i<generated.length;i++){const wanted=copy(generated[i]),got=fresh[i];wanted.id=got.id;wanted.operationId=got.operationId;
  if(wanted.table==='inventoryMovements292'&&wanted.action==='postMovement'){
   if(!/^MOV-[A-Za-z0-9-]{3,160}$/.test(String(got.recordId))||rows(before,'inventoryMovements292').some(r=>same(r.id,got.recordId))||!same(wanted.after.naturalKey,got.after?.naturalKey))throw Error('هوية حركة استلام غير مطابقة.');
   const row=rows(work,'inventoryMovements292').find(r=>same(r.id,wanted.recordId));if(!row||rows(work,'inventoryMovements292').some(r=>r!==row&&same(r.id,got.recordId)))throw Error('معرف حركة المخزون مكرر.');row.id=got.recordId;wanted.recordId=got.recordId;wanted.after.id=got.after.id;
  }
  if(!D.equal(wanted,got))throw Error('أثر المشتريات لا يطابق المحرك الأصلي: '+got.table);
 }
 for(const key of procurementRoots583)if(!tableReplayEqual(rows(work,key),rows(after,key),rows(before,key),key,changes))throw Error('سجلات المشتريات لا تطابق السلسلة المدققة: '+key);
 if(!clockReplayEqual(work.settings.inventoryManagement292,after.settings?.inventoryManagement292,before.settings?.inventoryManagement292,['settings','inventoryManagement292'],changes))throw Error('المشتريات لا تغير سياسة المخزون.');
 return compareUniformJournals708(before,after,work,changes);
}
function saleSelected694(x){
 return x.changes.some(c=>c.path?.[0]==='invoices'&&c.path.length===2&&c.beforeExists===false&&c.after?.source==='inventory292'&&(c.after.items?.[0]?.type==='inventory'||c.after.accountingVersion737===737&&c.after.items?.[0]?.type==='book'));
}
function validateSale694(x){
 if(!saleSelected694(x))return null;
 const {before,changes}=x,actor=rows(before,'users').find(u=>same(u.id,x.actor?.id));
 const added=new Map();
 for(const c of changes){
  const p=c.path||[],nested=p[0]==='v12',k=nested?p[1]:p[0],id=p[nested?2:1];
  if(empty(c)&&p.length===1&&['financialAccounts','financialVouchers','salaryTransactions','payments','expenses',...initRoots].includes(k))continue;
  if(definitionAudit567(c))continue;
  if(p.length!==(nested?3:2)||!id||Object.keys(id).length!==1||typeof id.id!=='string'||id.id.length>200||!id.id||c.beforeExists!==false||c.afterExists!==true||c.after?.id!==id.id||!(nested?['operationLedger','journalEntries','journalLines']:['inventoryReservations292','invoices']).includes(k))throw Error('عملية بيع الصنف تحتوي تغييرات خارج الفاتورة والحجز والقيد.');
  const list=added.get(k)||[];list.push(c.after);added.set(k,list);
 }
 const one=k=>{const list=added.get(k)||[];if(list.length!==1)throw Error('عدد سجلات بيع الصنف غير مطابق.');return list[0];};
 const invoice=one('invoices'),reservation=one('inventoryReservations292'),journals=added.get('journalEntries')||[],journal=journals.find(j=>j.sourceType==='invoice'&&same(j.sourceId,invoice.id)),witnesses=added.get('operationLedger')||[],lines=added.get('journalLines')||[];
 const line=invoice.items?.[0],sale=witnesses.find(r=>r.action==='createInvoice'),hold=witnesses.find(r=>r.action==='reserve');
 const book737=invoice.accountingVersion737===737&&line?.type==='book'&&line.itemType==='book'&&same(line.bookId,line.itemId);
 if(!actor||actor.disabled===true||!root.SchoolRolePermissions292Core.activeUser(actor)||!line||invoice.items.length!==1||!book737&&(line.type!=='inventory'||line.itemType!=='supply')||witnesses.length!==2||!sale||!hold||!journal||!book737&&(journals.length!==1||lines.length!==2))throw Error('بيع المخزون يحتاج الفاتورة والحجز وشاهدي التدقيق.');
 const pupil=rows(before,'students').find(r=>same(r.id,invoice.studentId)),wh=rows(before,'schoolWarehouses').find(r=>same(r.id,line.warehouseId)),item=rows(before,book737?'schoolBooks':'schoolSupplies').find(r=>same(r.id,line.itemId));
 if(!pupil||!wh||!item||invoice.currency!==(before.settings?.baseCurrency||'YER')||!same(invoice.yearId,before.settings?.academicYearId)||!same(invoice.branchId,pupil.branchId||wh.branchId||'')||wh.branchId&&pupil.branchId&&!same(wh.branchId,pupil.branchId)||actor.branchId&&!actor.isFullAdmin&&!same(actor.branchId,invoice.branchId))throw Error('الصنف أو الطالب أو المخزن خارج نطاق فاتورة البيع.');
 if(!I.admin(actor)&&(line.unitPrice!==Number(item.salePrice??item.price??0)||invoice.discount!==0))throw Error('تعديل سعر بيع الصنف أو خصمه يحتاج اعتماد الإدارة.');
 if(!invoice.number||invoice.number.length>160||!/^\d{4}-\d{2}-\d{2}$/.test(invoice.date)||!/^RES-[\w-]+$/.test(reservation.id))throw Error('معرف حجز البيع أو رقم الفاتورة أو تاريخها غير صالح.');
 const ids=new Set(),ops=new Set(rows(before.v12,'operationLedger').map(r=>String(r.operationId)));
 for(const w of witnesses){
  if(!/^INV-AUD-[\w-]+$/.test(w.id)||!/^INV-OP-[\w-]+$/.test(w.operationId)||ids.has(w.id)||ops.has(w.operationId))throw Error('هوية تدقيق البيع مكررة أو غير صالحة.');
  ids.add(w.id);ops.add(w.operationId);
 }
 const costJournals=book737?journals.filter(j=>j!==journal):[];
 if(costJournals.length>1||costJournals.some(j=>j.sourceType!=='bookCost'||!same(j.sourceId,invoice.id)||j.accountingVersion737!==737))throw Error('قيد تكلفة الكتاب لا يطابق فاتورة المخزون.');
 const dates=[invoice.createdAt,reservation.createdAt,hold.at,journal.createdAt,...costJournals.map(j=>j.createdAt),sale.at],ms=dates.map(Date.parse);
 if(ms.some((t,i)=>!Number.isFinite(t)||i&&t<ms[i-1])||ms.at(-1)-ms[0]>60000)throw Error('توقيتات عملية بيع المخزون غير صالحة.');
 const work={...before,settings:copy(before.settings),v12:{...before.v12},invoices:[...rows(before,'invoices')],inventoryReservations292:[...rows(before,'inventoryReservations292')]};
 for(const k of ['operationLedger','journalEntries','journalLines'])work.v12[k]=[...rows(before.v12,k)];
 const Real=root.Date;let tick=0,result;
 try{
  root.Date=class extends Real{constructor(...args){super(...(args.length?args:[dates[tick++]]));}static now(){return ms[0];}};
  result=I.createItemInvoice(work,actor,{id:invoice.id,number:invoice.number,date:invoice.date,studentId:pupil.id,yearId:invoice.yearId,itemType:book737?'book':'supply',itemId:item.id,warehouseId:wh.id,quantity:line.quantity,unitPrice:line.unitPrice,discount:invoice.discount,batchReceipt697:line.batchReceipt697,...(invoice.accountingVersion737===737?{accountingVersion737:737}:{})},root.SchoolFinanceCore);
 }finally{root.Date=Real;}
 const expectedReservation=work.inventoryReservations292.at(-1),expectedAudits=work.v12.operationLedger.slice(-2);
 const expectedJournals=work.v12.journalEntries.slice(rows(before.v12,'journalEntries').length),expectedLines=work.v12.journalLines.slice(rows(before.v12,'journalLines').length);
 if(tick!==dates.length||!D.equal(result,invoice)||!D.equal({...expectedReservation,id:reservation.id},reservation)||expectedJournals.length!==journals.length||!expectedJournals.every(j=>journals.some(r=>D.equal(j,r)))||expectedLines.length!==lines.length||!expectedLines.every(l=>lines.some(r=>D.equal(l,r))))throw Error('فاتورة بيع المخزون أو الحجز أو القيد لا يطابق إعادة الحساب.');
 for(const [i,actual] of [hold,sale].entries()){
  const e=copy(expectedAudits[i]);e.id=actual.id;e.operationId=actual.operationId;
  if(i===0){e.recordId=reservation.id;e.after.id=reservation.id;}
  if(!D.equal(e,actual))throw Error('سجل تدقيق البيع لا يطابق الحركة الأصلية.');
 }
 return invoice.id;
}
function validate(x,lifecycle349=false){if(lifecycle349===true)return;if(stockReceiptSelected708(x))validateStockReceipts708(x);else if(saleSelected694(x))validateSale694(x);else if(procurementSelected583(x.changes))validateProcurement583(x);else if(receiptSelected495(x.changes))validateReceipts495(x);else validateDefinitions463(x);}

function replayUniform708(x){if(stockReceiptSelected708(x))return validateStockReceipts708(x);if(procurementSelected583(x.changes))return validateProcurement583(x);throw Error('قيد مخزون الزي بلا عملية أصلية متحققة.');}
root.SchoolNativeInventory463={validate,validateSale694,replayUniform708};
})(globalThis);
