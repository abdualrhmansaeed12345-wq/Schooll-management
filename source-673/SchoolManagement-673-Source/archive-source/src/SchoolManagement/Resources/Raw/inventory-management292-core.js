(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SchoolInventoryManagement292Core=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
const TABLES=['inventoryPolicies292','inventoryCategories292','inventoryUnits292','warehousePermissions292','supplierItemPrices292','purchaseRequests292','purchaseOrders292','goodsReceipts292','inventoryMovements292','inventoryReservations292','inventoryCounts292','inventoryRequests292','studentItemDeliveries292'];
const MOVEMENT_TYPES=['opening','receipt','return-in','issue','delivery','return-supplier','adjust-in','adjust-out'];
const clone=value=>value==null?value:JSON.parse(JSON.stringify(value));
const same=(a,b)=>String(a??'')===String(b??'');
const rows=(d,key)=>key.includes('.')?(d.v12?.[key.split('.')[1]]||[]):(d[key]||[]);
const active=row=>!!row&&row.active!==false&&!row.deletedAt&&!row.cancelledAt&&!['cancelled','deleted','rejected','void'].includes(String(row.status||'').toLowerCase());
const round=value=>Math.round((Number(value)||0)*100)/100;
const now=()=>new Date().toISOString();
const day=value=>String(value||'').slice(0,10);
const id=prefix=>prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
const normalize=value=>String(value??'').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ').trim().toLowerCase();
function role(user){return String(user?.role||user?.type||'').replace(/[\s_-]+/g,'').toLowerCase();}
const authorizationClock495=Date;
function roleCore495(){return typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;}
function activeUser495(user){const R=roleCore495();return user?.disabled!==true&&(R?.activeUser?R.activeUser(user):!!user&&user.active!==false&&!user.deletedAt&&!['deleted','disabled'].includes(user.accountStatus)&&user.roleTemplateActive!==false&&!(authorizationClock495.parse(user.blockedUntil||'')>authorizationClock495.now()));}
function admin(user){return activeUser495(user)&&(user?.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role(user)));}
function init(d){
 d.settings=d.settings||{};d.v12=d.v12||{};d.v12.operationLedger=Array.isArray(d.v12.operationLedger)?d.v12.operationLedger:[];
 for(const table of TABLES.concat(['schoolBooks','schoolSupplies','schoolWarehouses','suppliers','bookPurchases','stockTransfers','stockAdjustments','bookDistributions','students','enrollments','invoices']))if(!Array.isArray(d[table]))d[table]=[];
 const cfg=d.settings.inventoryManagement292=d.settings.inventoryManagement292||{},defaults={version:292,mode:'simple',allowNegativeStock:false,requirePurchaseApproval:true,separationOfDuties:true,blockSensitiveOffline:true,lockWarehouseDuringCount:true,costingMethod:'average',hideCostFromStorekeeper:true,reorderLeadDays:14,defaultReorderLevel:5,requireReceiptInspection:true};
 for(const [key,value]of Object.entries(defaults))if(cfg[key]==null)cfg[key]=value;
 const saved=d.inventoryPolicies292.find(row=>row?.id==='INV-POLICY-292'&&row.active!==false);if(saved&&String(saved.updatedAt||'')>String(cfg.updatedAt||''))for(const key of Object.keys(defaults))if(saved[key]!=null)cfg[key]=saved[key];
 return cfg;
}
function policy(d){return init(d);}
function ruleValue495(rule,action){
 if(!rule||typeof rule!=='object'||Array.isArray(rule))return undefined;if(rule.view===false)return false;
 const aliases={approve:['finalize'],finalize:['approve'],configure:['manageSettings'],manageSettings:['configure'],viewCost:['cost'],cost:['viewCost']},values=[action,...aliases[action]||[]].map(key=>rule[key]);
 if(values.includes(false))return false;if(values.includes(true))return true;return undefined;
}
function basePermission(d,user,action='view'){
 if(!activeUser495(user))return false;
 const R=roleCore495(),template=R?.template?.(d,user?.role,true);
 if(template){if(template.active===false)return false;return ruleValue495(template.permissions?.inventory,action)===true;}
 if(user.roleTemplatePermissions&&typeof user.roleTemplatePermissions==='object')return ruleValue495(user.roleTemplatePermissions.inventory,action)===true;
 if(admin(user))return true;
 const rule=user?.officePermissions?.inventory||user?.permissions?.inventory||user?.officePermissions?.books||user?.permissions?.books,value=ruleValue495(rule,action);if(typeof value==='boolean')return value;
 const r=role(user);if(['accountant','محاسب'].includes(r))return ['view','viewCost','print','export'].includes(action);
 return erp()?.defaultAction495?.(user,'inventory',action)===true;
}
function permission(d,user,action='view',warehouseId=''){
 if(!basePermission(d,user,action))return false;init(d);if(!warehouseId)return true;
 const matches=d.warehousePermissions292.filter(row=>active(row)&&same(row.warehouseId,warehouseId)&&(same(row.userId,user?.id)||row.role&&same(normalize(row.role),normalize(user?.role))));if(!matches.length)return true;
 if(matches.some(row=>ruleValue495(row.rights,action)===false))return false;return matches.some(row=>ruleValue495(row.rights,action)===true);
}
function requirePermission(d,user,action='view',warehouseId=''){if(!permission(d,user,action,warehouseId))throw Error('العملية خارج صلاحية المستخدم أو المخزن المحدد.');}
function assertOpenYear(d,yearId){const closed=new Set((d.settings?.closedYearIds||[]).map(String));for(const row of d.v12?.yearClosings||[])if(active(row)&&row.status==='posted')closed.add(String(row.fromYearId||''));if(yearId&&closed.has(String(yearId)))throw Error('السنة الدراسية مقفلة والعمليات المخزنية فيها للقراءة فقط.');}
function assertSensitiveOnline(d,isOnline,label='العملية'){if(init(d).blockSensitiveOffline&&isOnline===false)throw Error(label+' تتطلب اتصالاً بالخادم حسب سياسة المدير.');return true;}
function audit(d,user,action,table,recordId,before,after,reason='',stamp=''){
 init(d);const prior=clone(before),next=clone(after);
 // New normal-book mirrors use the persisted ERP decision time. updatedAt on
 // an existing row is deliberately omitted by Delta250, so it cannot be an
 // audit precondition after an ACK. All business fields remain exact.
 if(stamp&&['inventoryReservations292','inventoryRequests292'].includes(table)){if(prior)delete prior.updatedAt;if(next)delete next.updatedAt;}
 const entry={id:id('INV-AUD'),operationId:id('INV-OP'),kind:'inventoryManagement292',action,table,recordId:String(recordId||''),reason:String(reason||''),userId:String(user?.id||''),userName:String(user?.name||user?.username||''),at:stamp||now(),before:prior,after:next};d.v12.operationLedger.push(entry);return entry;
}
function costingHistory(d){
 return rows(d,'inventoryMovements292').some(row=>row.status==='posted')||
  rows(d,'supplyMovements').some(row=>row.costSnapshot670!=null)||
  rows(d,'bookPurchases').some(row=>Array.isArray(row.lines)&&row.lines.some(line=>line.bookId!=null));
}
// Read the effective policy without installing defaults in a legacy workspace.
function readPolicyDraft(d){
 return init({settings:{inventoryManagement292:{...d.settings?.inventoryManagement292}},inventoryPolicies292:d.inventoryPolicies292});
}
function savePolicyDraft(d,user,input){
 if(!basePermission(d,user,'manageSettings'))throw Error('تعديل سياسة المخزون يحتاج صلاحية إدارة الإعدادات.');
 const current=readPolicyDraft(d),next={...current};
 const fields=['mode','costingMethod','reorderLeadDays','defaultReorderLevel','allowNegativeStock','requirePurchaseApproval','separationOfDuties','blockSensitiveOffline','lockWarehouseDuringCount','hideCostFromStorekeeper','requireReceiptInspection'];
 for(const key of fields){
  if(!input||!Object.hasOwn(input,key))continue;
  const raw=input[key];
  if(key==='reorderLeadDays'||key==='defaultReorderLevel'){
   if(!['string','number'].includes(typeof raw)||!String(raw).trim()||!Number.isInteger(Number(raw))||Number(raw)<0||Number(raw)>(key==='reorderLeadDays'?365:1000000))
    throw Error(key==='reorderLeadDays'?'أدخل مدة التوريد بالأيام من 0 إلى 365.':'أدخل حد إعادة الطلب كعدد صحيح من 0 إلى 1000000.');
   next[key]=Number(raw);
  }else if(key==='mode'||key==='costingMethod'){
   if(!(key==='mode'?['advanced','simple']:['average','fifo']).includes(raw))throw Error('اختر وضع المخزون وطريقة التكلفة من القائمة.');
   next[key]=raw;
  }else{
   if(typeof raw!=='boolean')throw Error('قيمة خيار سياسة المخزون غير صالحة.');
   next[key]=raw;
  }
 }
 if(fields.every(key=>current[key]===next[key]))throw Error('لم تتغير سياسة المخزون. عدّل أحد الخيارات قبل الحفظ.');
 return saveSettings(d,user,next);
}
function saveSettings(d,user,input){
 requirePermission(d,user,'manageSettings');const cfg=init(d),before=clone(cfg),method=input?.costingMethod??cfg.costingMethod,lead=Math.trunc(Number(input?.reorderLeadDays??cfg.reorderLeadDays)),level=Math.trunc(Number(input?.defaultReorderLevel??cfg.defaultReorderLevel));if(lead<0||lead>365||level<0||level>1000000)throw Error('مدة التوريد أو حد إعادة الطلب غير صالح.');
 if(!['average','fifo'].includes(method))throw Error('طريقة تقييم المخزون غير صالحة.');
 if(method!==cfg.costingMethod&&costingHistory(d))throw Error('تثبتت طريقة التكلفة بوجود حركات مخزنية سابقة.');
 Object.assign(cfg,{version:292,mode:input?.mode==='advanced'?'advanced':'simple',allowNegativeStock:input?.allowNegativeStock===true,requirePurchaseApproval:input?.requirePurchaseApproval!==false,separationOfDuties:input?.separationOfDuties!==false,blockSensitiveOffline:input?.blockSensitiveOffline!==false,lockWarehouseDuringCount:input?.lockWarehouseDuringCount!==false,costingMethod:method,hideCostFromStorekeeper:input?.hideCostFromStorekeeper!==false,reorderLeadDays:lead,defaultReorderLevel:level,requireReceiptInspection:input?.requireReceiptInspection!==false,updatedAt:now(),updatedBy:String(user?.id||'')});
 const old=d.inventoryPolicies292.find(row=>row.id==='INV-POLICY-292'),record={...clone(cfg),id:'INV-POLICY-292',active:true};if(old)Object.assign(old,record);else d.inventoryPolicies292.push(record);audit(d,user,'configure','inventoryPolicies292',record.id,before,record,'تحديث سياسة الكتب والمخزون');return cfg;
}
// Ready-purchase policies describe the fee entitlement, while linked size/color
// rows identify the physical kits. Manufacturing keeps its existing output ID.
function uniformPolicyOnly735(row){return row?.type==='uniform'&&!!row.uniformGradeId571&&row.uniformSupplyMode671==='readyPurchase'&&Array.isArray(row.uniformComponents734);}
function uniformPolicyStockHistory735(d,row){
 const id=row?.id;if(id==null||id==='')return false;
 return ['inventoryMovements292','supplyMovements','studentItemDeliveries292','stockTransfers'].some(table=>rows(d,table).some(r=>same(r.itemId||r.supplyId,id)))||
  rows(d,'inventoryReservations292').some(r=>same(r.itemType,'supply')&&same(r.itemId,id)&&active(r)&&['active','approved'].includes(r.status))||
  ['goodsReceipts292','inventoryCounts292'].some(table=>rows(d,table).some(r=>rows(r,'lines').some(l=>same(l.itemId||l.supplyId,id))));
}
function assertStockTarget735(row){if(uniformPolicyOnly735(row))throw Error('سياسة الزي تحدد رسوم الصف؛ اختر طقم مخزون فعليًا مرتبطًا بها.');}
function item(d,itemType,itemId){init(d);const type=itemType==='book'?'book':'supply',table=type==='book'?'schoolBooks':'schoolSupplies',row=rows(d,table).find(record=>same(record.id,itemId));if(!active(row))throw Error(type==='book'?'الكتاب غير موجود أو موقوف.':'الصنف غير موجود أو موقوف.');if(type==='supply'&&Array.isArray(row.uniformComponents584))throw Error('زي تفصيل مباشر؛ استخدم فاتورة الرسوم وليس حركة المخزون.');return {type,row,table,id:String(row.id),name:String(row.name||row.title||row.id)};}
function unitNames681(d,existing=''){
 const names=['قطعة','درزن','متر','لتر',...rows(d,'inventoryUnits292').filter(active).map(row=>row.name),existing];
 return [...new Set(names.filter(name=>typeof name==='string'&&name.trim()).map(name=>name.trim()))];
}
function catalog(d,filter={}){
 const cfg=init(d);const make=(type,row)=>({itemType:type,itemId:String(row.id),id:type+':'+row.id,name:row.name||row.title||row.id,sku:row.sku||row.code||'',barcode:row.barcode||'',categoryId:row.categoryId||'',unitId:row.unitId||'',classId:row.classId||'',subjectId:row.subjectId||'',parentItemId:row.parentItemId||'',size:row.size||'',color:row.color||'',salePrice:Number(row.salePrice??row.price??0),reorderLevel:Number(row.reorderLevel??row.minimumStock??cfg.defaultReorderLevel),active:active(row),source:row});
 let out=rows(d,'schoolBooks').filter(active).map(row=>make('book',row)).concat(rows(d,'schoolSupplies').filter(row=>active(row)&&!Array.isArray(row.uniformComponents584)&&(!uniformPolicyOnly735(row)||filter.includePolicyHistory===true&&uniformPolicyStockHistory735(d,row))).map(row=>make('supply',row)));if(filter.type)out=out.filter(row=>row.itemType===filter.type);if(filter.classId)out=out.filter(row=>same(row.classId,filter.classId));if(filter.categoryId)out=out.filter(row=>same(row.categoryId,filter.categoryId));if(filter.query){const q=normalize(filter.query);out=out.filter(row=>normalize([row.name,row.sku,row.barcode,row.size,row.color].join(' ')).includes(q));}return out;
}
function assertUniformSupplyMode671(d,user,prior,item){
 const mode=item.uniformSupplyMode671;
 if(mode!=null&&(item.type!=='uniform'||Array.isArray(item.uniformComponents584)||item.parentItemId||!['manufactured','readyPurchase'].includes(mode)))throw Error('طريقة التوفير تخص صنف زي مخزنيًا مستقلاً.');
 if((prior?.uniformSupplyMode671??null)!==(mode??null)&&(!admin(user)||user.branchId&&user.isFullAdmin!==true||d.settings?.branchScoped===true))throw Error('تغيير طريقة توفير الزي متاح للمدير العام فقط.');
}
// A complete ready kit may have several size/color SKUs. The fee entitlement
// remains the grade policy; a stock movement always keeps the selected SKU.
function uniformEntitlementId734(d,itemId){const row=rows(d,'schoolSupplies').find(r=>same(r.id,itemId));return String(row?.uniformPolicyId734||itemId||'');}
function uniformMappingUsed734(d,itemId){
 return (d._nativeUniformMappingHistory734||[]).some(id=>same(id,itemId))||rows(d,'invoices').some(r=>rows(r,'items').some(l=>same(l.itemId,itemId)||same(l.uniform571?.policyId,itemId)))||
  rows(d,'studentItemDeliveries292').some(r=>same(r.itemId,itemId));
}
function assertUniformDefinition734(d,user,prior,value){
 if(value.uniformGradeId571&&(value.type!=='uniform'||value.parentItemId||value.uniformSupplyMode671!=='readyPurchase'||Array.isArray(value.uniformComponents584))&&rows(d,'schoolSupplies').some(r=>same(r.uniformPolicyId734,value.id)))throw Error('توجد أطقم جاهزة مرتبطة بسياسة الصف؛ احتفظ بطريقة الشراء الجاهز وروابطها التاريخية.');
 if(value.uniformComponents734!=null){
  const parts=value.uniformComponents734;
  if(!Array.isArray(parts)||parts.length<1||parts.length>12||parts.some(n=>typeof n!=='string'||!n.trim()||n!==n.trim()||n.length>120||/[\x00-\x1f]/.test(n))||new Set(parts.map(n=>n.normalize('NFKC').toLowerCase())).size!==parts.length||value.type!=='uniform'||value.parentItemId||!value.uniformGradeId571||Array.isArray(value.uniformComponents584))throw Error('وصف مكونات طقم الزي غير صالح؛ عرّف القطع المخزنية من شاشة الأصناف.');
 }
 const linked=String(value.uniformPolicyId734||''),old=String(prior?.uniformPolicyId734||'');
 if(value.uniformPolicyId734!=null&&(typeof value.uniformPolicyId734!=='string'||value.uniformPolicyId734.length>200))throw Error('مرجع سياسة طقم الزي غير صالح.');
 if(linked){
  const policy=rows(d,'schoolSupplies').find(r=>same(r.id,linked));
  const unit=value.unit||rows(d,'inventoryUnits292').find(r=>same(r.id,value.unitId))?.name||'قطعة';
  if(value.type!=='uniform'||value.uniformSupplyMode671!=='readyPurchase'||!['قطعة','طقم'].includes(unit)||value.parentItemId||value.uniformGradeId571||Array.isArray(value.uniformComponents584)||same(value.id,linked)||!policy||policy.type!=='uniform'||!policy.uniformGradeId571||policy.parentItemId||policy.uniformPolicyId734||Array.isArray(policy.uniformComponents584)||policy.uniformSupplyMode671!=='readyPurchase'||linked!==old&&!active(policy))throw Error('اربط طقمًا جاهزًا كاملاً بسياسة صف للشراء الجاهز؛ القماش ومكونات الطقم ليست بديلاً عن الطقم الكامل.');
 }
 if(linked!==old){
  if(!admin(user)||user.branchId&&user.isFullAdmin!==true||d.settings?.branchScoped===true)throw Error('ربط طقم الزي بسياسة الصف متاح للمدير العام فقط.');
  if(prior&&uniformMappingUsed734(d,prior.id))throw Error('ارتبط الصنف بفاتورة طالب أو سند تسليم؛ يحتفظ بربطه التاريخي. أنشئ صنفًا مستقلًا للسياسة الجديدة.');
 }
}
function itemSave(d,user,input){
 const old=rows(d,'schoolSupplies').find(row=>same(row.id,input?.id));requirePermission(d,user,old?'edit':'add',input?.warehouseId||'');init(d);const list=d.schoolSupplies,name=String(input?.name||'').trim(),sku=String(input?.sku||input?.code||'').trim().toUpperCase(),barcode=String(input?.barcode||'').trim(),type=String(input?.type||'supply');if(!name)throw Error('اسم الصنف مطلوب.');if(!['supply','uniform','asset','consumable','service'].includes(type))throw Error('نوع الصنف غير صالح.');if((sku&&list.some(row=>active(row)&&!same(row.id,input?.id)&&normalize(row.sku||row.code)===normalize(sku)))||(barcode&&catalog(d).some(row=>!same(row.id,'supply:'+input?.id)&&row.barcode===barcode)))throw Error('رمز الصنف أو الباركود مستخدم مسبقاً.');
 assertUniformSupplyMode671(d,user,old,{...old,...input,type});
 assertUniformDefinition734(d,user,old,{...old,...input,type});
 if(input?.unit!=null&&(typeof input.unit!=='string'||input.unit.length>80))throw Error('وحدة الصنف غير صالحة.');
 if(name.length>200||sku.length>80||barcode.length>120||!Number.isFinite(Number(input?.salePrice??0))||Number(input?.salePrice??0)<0||Number(input?.salePrice??0)>1e12||!Number.isSafeInteger(Number(input?.reorderLevel??policy(d).defaultReorderLevel))||Number(input?.reorderLevel??policy(d).defaultReorderLevel)<0||Number(input?.reorderLevel??policy(d).defaultReorderLevel)>1000000)throw Error('اسم الصنف أو سعره أو رمزه أو حد إعادة الطلب غير صالح.');
 for(const [field,table]of [['categoryId','inventoryCategories292'],['unitId','inventoryUnits292'],['parentItemId','schoolSupplies'],['warehouseId','schoolWarehouses']])if(input?.[field]&&(!rows(d,table).some(row=>same(row.id,input[field])&&active(row))||field==='parentItemId'&&same(input[field],input.id)))throw Error('مرجع صنف المخزون غير موجود أو موقوف.');
 let parent=String(input?.parentItemId||''),parents=new Set([String(input?.id||'')]);while(parent){if(parents.has(parent))throw Error('روابط أصناف المخزون دائرية.');parents.add(parent);parent=String(list.find(row=>same(row.id,parent))?.parentItemId||'');}
 if(input?.uniformComponents584!=null||Array.isArray(old?.uniformComponents584)){
  const c=input.uniformComponents584;if(!Array.isArray(c)||c.length<1||c.length>12||c.some(n=>typeof n!=='string'||!n.trim()||n.length>120||n!==n.trim()||/[\x00-\x1f]/.test(n))||new Set(c.map(n=>n.normalize('NFKC').toLowerCase())).size!==c.length||type!=='uniform'||input.parentItemId||!input.uniformGradeId571||!input.tailorSupplierId||input.tailorCost571==null||old&&!Array.isArray(old.uniformComponents584))throw Error('تعريف مكونات التفصيل المباشر غير صالح أو يحتاج مراجعة السياسة المخزنية القديمة.');
 }
 if(input?.uniformGradeId571!=null||input?.tailorCost571!=null){
  if(type!=='uniform'||input?.parentItemId||!String(input?.id||'').startsWith('UNIFORM555-')||!String(input.uniformGradeId571||'').trim()||String(input.uniformGradeId571).length>200||!admin(user)||user.branchId&&user.isFullAdmin!==true||d.settings?.branchScoped===true)throw Error('تعريف الزي الرسمي والتكلفة للمدير العام فقط.');
  if(input.tailorCost571!=null&&(!input.tailorSupplierId||typeof input.tailorCost571!=='number'||!Number.isFinite(input.tailorCost571)||input.tailorCost571<0||input.tailorCost571>1e9))throw Error('تكلفة الخياط غير صالحة.');
 }
 if(input?.tailorSupplierId&&(type!=='uniform'||!rows(d,'suppliers').some(x=>same(x.id,input.tailorSupplierId)&&active(x))&&!(input.active===false&&old&&same(old.tailorSupplierId,input.tailorSupplierId))))throw Error('مرجع الخياط المخصص للزي يجب أن يطابق موردًا فعالاً.');
 if(['measurementAddress','measurementInstructions'].some(key=>input?.[key]!=null&&typeof input[key]!=='string')||String(input?.measurementAddress||'').length>300||String(input?.measurementInstructions||'').length>500)throw Error('عنوان وتعليمات قياس الزي خارج الحدود.');
 const before=clone(old),stamp=now(),record={...old,...input,id:old?.id||input?.id||id('ITEM'),name,sku,type,categoryId:String(input?.categoryId||''),unitId:String(input?.unitId||''),parentItemId:String(input?.parentItemId||''),size:String(input?.size||''),color:String(input?.color||''),barcode,salePrice:round(input?.salePrice),reorderLevel:type==='service'?0:Math.max(0,Math.trunc(Number(input?.reorderLevel??policy(d).defaultReorderLevel))),serialTracked:input?.serialTracked===true,expiryTracked:input?.expiryTracked===true,active:input?.active!==false,updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp,createdBy:old?.createdBy||String(user?.id||'')};if(old)Object.assign(old,record);else list.push(record);audit(d,user,old?'update':'create','schoolSupplies',record.id,before,record,'حفظ صنف المخزون');return record;
}
function referenceSave(d,user,kind,input){
 requirePermission(d,user,'configure');init(d);const table=kind==='unit'?'inventoryUnits292':'inventoryCategories292',list=d[table],old=list.find(row=>same(row.id,input?.id)),name=String(input?.name||'').trim(),code=String(input?.code||'').trim().toUpperCase();if(!name||!code)throw Error('الرمز والاسم مطلوبان.');if(list.some(row=>active(row)&&!same(row.id,input?.id)&&(normalize(row.name)===normalize(name)||normalize(row.code)===normalize(code))))throw Error('الرمز أو الاسم مستخدم مسبقاً.');const before=clone(old),stamp=now(),record={...old,...input,id:old?.id||input?.id||id(kind==='unit'?'UNIT':'CAT'),name,code,parentId:kind==='category'?String(input?.parentId||''):'',active:input?.active!==false,updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp,createdBy:old?.createdBy||String(user?.id||'')};if(old)Object.assign(old,record);else list.push(record);audit(d,user,old?'update':'create',table,record.id,before,record,'حفظ '+(kind==='unit'?'وحدة قياس':'تصنيف'));return record;
}
function warehousePermissionSave(d,user,input){
 requirePermission(d,user,'manageSettings');init(d);if(!active(d.schoolWarehouses.find(row=>same(row.id,input?.warehouseId))))throw Error('المخزن المحدد غير موجود.');if(!input?.userId&&!String(input?.role||'').trim())throw Error('حدد المستخدم أو الدور.');const key=String(input.warehouseId)+'|'+String(input.userId||'')+'|'+normalize(input.role||''),old=d.warehousePermissions292.find(row=>row.naturalKey===key),rights={view:input?.rights?.view!==false,add:input?.rights?.add===true,edit:input?.rights?.edit===true,approve:input?.rights?.approve===true,viewCost:input?.rights?.viewCost===true};const stamp=now(),record={...old,id:old?.id||input?.id||id('WPERM'),naturalKey:key,warehouseId:String(input.warehouseId),userId:String(input.userId||''),role:String(input.role||''),rights,active:input?.active!==false,updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp};const prior=old?clone(old):null;if(old)Object.assign(old,record);else d.warehousePermissions292.push(record);audit(d,user,old?'update':'create','warehousePermissions292',record.id,prior,record,'صلاحية مخزن');return record;
}
function supplierPriceSave(d,user,input){
 requirePermission(d,user,'edit');init(d);const resolved=item(d,input?.itemType,input?.itemId),supplier=d.suppliers.find(row=>same(row.id,input?.supplierId));if(!active(supplier))throw Error('المورد غير موجود أو موقوف.');assertStockTarget735(resolved.row);const rawPrice=Number(input?.price),rawMinimum=Number(input?.minimumQuantity??1),lead=Number(input?.leadDays??0);if(String(input?.price??'').trim()===''||!Number.isFinite(rawPrice)||rawPrice<0||rawPrice>1e12||!Number.isSafeInteger(rawMinimum)||rawMinimum<1||rawMinimum>1000000||!Number.isSafeInteger(lead)||lead<0||lead>3650)throw Error('سعر المورد أو الحد الأدنى أو مدة التوريد غير صالح.');const price=round(rawPrice),minimum=rawMinimum;const key=String(supplier.id)+'|'+resolved.type+'|'+resolved.id+'|'+String(input?.currency||d.settings.baseCurrency||'YER'),old=d.supplierItemPrices292.find(row=>row.naturalKey===key),stamp=now(),record={...old,id:old?.id||input?.id||id('SUP-PRICE'),naturalKey:key,supplierId:String(supplier.id),itemType:resolved.type,itemId:resolved.id,price,minimumQuantity:minimum,currency:String(input?.currency||d.settings.baseCurrency||'YER'),leadDays:Math.max(0,Math.trunc(Number(input?.leadDays||0))),validFrom:day(input?.validFrom||stamp),validTo:day(input?.validTo||''),active:input?.active!==false,updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp};const prior=old?clone(old):null;if(old)Object.assign(old,record);else d.supplierItemPrices292.push(record);audit(d,user,old?'update':'create','supplierItemPrices292',record.id,prior,record,'سعر مورد');return record;
}
function erp(){if(typeof module==='object'&&module.exports)try{return require('./erp-core.js');}catch(_){return null;}return globalThis.SchoolErpCore;}
function transferStatus(row){return String(row?.status||'').toLowerCase();}
function transferEffect(row,warehouseId){const status=transferStatus(row),quantity=Number(row.quantity||0);if(['draft','requested','pending','approved','rejected','cancelled','canceled'].includes(status))return 0;if(same(row.fromId,warehouseId))return -quantity;if(!['in_transit','sent','بالطريق'].includes(status)&&same(row.toId,warehouseId))return quantity;return 0;}
function supplyLegacyBalance(d,itemId,warehouseId){let total=0;for(const row of rows(d,'supplyMovements'))if(active(row)&&same(row.itemId||row.supplyId,itemId)&&same(row.warehouseId||row.storeId||rows(d,'schoolSupplies').find(i=>same(i.id,itemId))?.warehouseId,warehouseId))total+=Number(row.signedQuantity??row.quantity??0);for(const row of rows(d,'stockTransfers'))if(active(row)&&same(row.itemType,'supply')&&same(row.itemId||row.supplyId,itemId))total+=transferEffect(row,warehouseId);return round(total);}
// A quoted stock issue is valued before the movement is inserted. The same
// replay engine computes it again from the authoritative stock on the server.
function custodyCost670(d,user,{itemId,warehouseId,quantity}){
 const warehouse=rows(d,'schoolWarehouses').find(row=>active(row)&&same(row.id,warehouseId));
 if(!warehouse||user?.branchId&&user.isFullAdmin!==true&&!same(user.branchId,warehouse.branchId))throw Error('المخزن غير متاح لهذا الحساب.');
 const copy={...d,settings:{...d.settings,inventoryManagement292:{...d.settings?.inventoryManagement292}},v12:{...d.v12}};
 requirePermission(copy,user,'view',warehouse.id);
 requirePermission(copy,user,'viewCost',warehouse.id);
 const supply=rows(d,'schoolSupplies').find(row=>same(row.id,itemId));
 if(!active(supply)||!['supply','consumable'].includes(supply.type||'supply')||Array.isArray(supply.uniformComponents584)||supply.warehouseId&&!same(supply.warehouseId,warehouse.id))throw Error('اختر مادة خام مخزنية فعالة في المخزن المحدد.');
 if(!Number.isFinite(quantity)||quantity<=0||quantity>1000000)throw Error('كمية المادة غير صالحة.');
 copy.schoolBooks=[];
 copy.schoolSupplies=[supply];
 copy.inventoryMovements292=rows(d,'inventoryMovements292').filter(row=>row.status==='posted'&&row.itemType==='supply'&&same(row.itemId,itemId)&&same(row.warehouseId,warehouse.id));
 const onHand=available(copy,'supply',itemId,warehouse.id);
 if(quantity>onHand)throw Error('الرصيد المتاح للمادة غير كافٍ: '+supply.name+' — '+warehouse.name+'، المتاح '+onHand+' والمطلوب '+quantity+'. إذا اشتريت المادة، استلم سطر الفاتورة في هذا المخزن أولًا.');
 const valued=valuation(copy,{warehouseId:warehouse.id},user);
 const value=valued.items[0];
 const receipts=copy.inventoryMovements292.filter(row=>active(row)&&row.direction>0&&Number.isFinite(Number(row.unitCost))&&Number(row.unitCost)>=0);
 if(!value||!receipts.some(row=>Number(row.unitCost)>0))throw Error('سجّل استلامًا معتمدًا بتكلفة موجبة للمادة: '+supply.name);
 const received=receipts.reduce((sum,row)=>sum+Number(row.quantity),0);
 if(received<value.quantity)throw Error('جزء من رصيد المادة لا يملك تكلفة استلام موثقة: '+supply.name);
 if(!Number.isFinite(value.value)||value.quantity<=0||value.value<=0)throw Error('قيمة مخزون المادة غير متاحة: '+supply.name);
 let cost=value.value*(quantity/value.quantity);
 if(valued.costingMethod==='fifo'){
  let used=received-value.quantity,needed=quantity;
  cost=0;
  receipts.sort((a,b)=>String(a.createdAt||a.date||'').localeCompare(String(b.createdAt||b.date||'')));
  for(const receipt of receipts){
   const skipped=Math.min(used,Number(receipt.quantity));
   const taken=Math.min(needed,Number(receipt.quantity)-skipped);
   used-=skipped;
   needed-=taken;
   cost+=taken*Number(receipt.unitCost);
   if(needed<=0)break;
  }
 }
 if(!Number.isSafeInteger(Math.round(value.value*100))||!Number.isSafeInteger(Math.round(cost*100)))throw Error('تكلفة المادة تتجاوز الدقة النقدية المتاحة.');
 const totalCost=round(cost);
 return {itemId:String(itemId),name:supply.name,quantity,totalCost,remainingValue:round(value.value-totalCost),method:valued.costingMethod,currency:String(d.settings?.baseCurrency||'YER').toUpperCase()};
}
function finance708(){return typeof module==='object'&&module.exports?require('./finance-core.js'):globalThis.SchoolFinanceCore;}
function trackedStock708(d,itemId,warehouseId){return rows(d,'inventoryMovements292').some(r=>active(r)&&r.itemType==='supply'&&same(r.itemId,itemId)&&same(r.warehouseId,warehouseId)&&r.uniformAccounting708?.version===708);}
function uniformStockCost708(d,itemId,warehouseId,quantity,stage){
 const movements=rows(d,'inventoryMovements292').filter(r=>active(r)&&r.status==='posted'&&r.itemType==='supply'&&same(r.itemId,itemId)&&same(r.warehouseId,warehouseId));
 const receipts=movements.filter(r=>r.uniformAccounting708?.stage===stage&&r.direction>0);
 if(!receipts.length)return null;
 const issues=stage==='raw'?rows(d,'supplyMovements').filter(r=>active(r)&&r.status==='posted'&&same(r.supplyId,itemId)&&same(r.warehouseId,warehouseId)&&r.production672?.accounting708===true):[];
 const outgoing=movements.filter(r=>r.uniformAccounting708?.stage===stage&&r.direction<0);
 const trackedQuantity=round(receipts.reduce((n,r)=>n+Number(r.quantity),0)+issues.reduce((n,r)=>n+Number(r.quantity),0)-outgoing.reduce((n,r)=>n+Number(r.quantity),0));
 const onHand=balance(d,'supply',itemId,warehouseId);
 if(!same(String(d.settings.baseCurrency||'YER'),receipts[0].uniformAccounting708.currency)||receipts.some(r=>r.uniformAccounting708.currency!==receipts[0].uniformAccounting708.currency)||Math.abs(trackedQuantity-onHand)>.001||quantity>onHand||quantity<=0)throw Error('رصيد الزي المحاسبي لا يطابق الرصيد المخزني؛ افصل الأرصدة السابقة غير المرحلة في صنف مستقل قبل التصنيع أو التسليم.');
 const amountIn=receipts.reduce((n,r)=>n+r.uniformAccounting708.totalCost,0),amountOut=issues.reduce((n,r)=>n+r.costSnapshot670.totalCost,0)+outgoing.reduce((n,r)=>n+r.uniformAccounting708.totalCost,0),remaining=round(amountIn-amountOut);
 let total=quantity===onHand?remaining:round(remaining*quantity/onHand);
 if(policy(d).costingMethod==='fifo'){
  let used=round(receipts.reduce((n,r)=>n+Number(r.quantity),0)-onHand),needed=quantity;total=0;
  for(const r of receipts.slice().sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt)))){const skipped=Math.min(used,r.quantity),taken=Math.min(needed,r.quantity-skipped);used=round(used-skipped);needed=round(needed-taken);total+=taken*r.uniformAccounting708.totalCost/r.quantity;if(needed<=0)break;}
  total=quantity===onHand?remaining:Math.min(remaining,round(total));
 }
 if(!Number.isFinite(total)||total<=0||!Number.isSafeInteger(Math.round(total*100)))throw Error('تكلفة الزي المرحلة غير متاحة.');
 return {version:708,stage,totalCost:total,currency:String(d.settings.baseCurrency||'YER')};
}
function stockJournal708(d,user,kind,sourceId,record,snapshot,reference){
 return finance708().postUniformStockJournal708(d,user,{kind,sourceId,amount:snapshot.totalCost,at:record.createdAt||record.deliveredAt||record.returnedAt,yearId:record.yearId,currency:snapshot.currency,reference:String(reference||record.reference||record.receiptNumber||sourceId),itemId:record.itemId||record.supplyId,warehouseId:record.warehouseId});
}
function schoolProduct697(row){
 return active(row)&&row.type==='uniform'&&!Array.isArray(row.uniformComponents584)&&(row.uniformSupplyMode671==='manufactured'||!row.uniformSupplyMode671&&!!row.uniformGradeId571);
}
function requireProduction697(d,user){
 if(!admin(user)||(user.branchId&&!user.isFullAdmin)||d.settings?.branchScoped)throw Error('اعتماد تصنيع الزي متاح لمدير المدرسة العام.');
}
// A stock-bound purchase never falls back to its display name. Older free-text
// lines remain receivable only when the name gives one unambiguous stock target,
// or the operator selects a complete ready kit linked to the named grade policy.
function receiptPurchaseItem735(d,purchase,line,itemId,sourceType){
 if(line?.itemType!=='other'||!['fabricPurchase697','readyUniformPurchase708'].includes(sourceType))throw Error('اختر سطر مشتريات مادة خام أو طقم زي جاهز.');
 const material=rows(d,'schoolSupplies').find(row=>same(row.id,itemId));
 const eligible=row=>active(row)&&!Array.isArray(row.uniformComponents584)&&!Array.isArray(row.uniformComponents734)&&(!row.warehouseId||same(row.warehouseId,purchase.warehouseId))&&
  (sourceType==='readyUniformPurchase708'?row.type==='uniform'&&row.uniformSupplyMode671==='readyPurchase'&&!row.parentItemId:['supply','consumable'].includes(row.type||'supply'));
 if(!eligible(material))throw Error('اختر صنف مخزون فعليًا في مخزن الفاتورة وبطريقة التوفير المطابقة؛ سياسة الزي ليست طقمًا مخزنيًا.');
 const bound=erp().purchaseStockItem735(d,line,purchase.warehouseId);
 if(bound){if(!same(bound.id,material.id))throw Error('الصنف المختار لا يطابق معرّف الصنف المخزني المحفوظ في سطر الشراء.');return material;}
 // This also checks legacy unit compatibility without choosing a conversion factor.
 erp().purchaseStockItem735(d,{...line,itemId:String(material.id)},purchase.warehouseId);
 const matching=rows(d,'schoolSupplies').filter(row=>eligible(row)&&normalize(row.name)===normalize(line.name));
 if(matching.length){
  if(matching.length!==1||!same(matching[0].id,material.id))throw Error('اسم سطر الشراء لا يحدد صنفًا مخزنيًا واحدًا؛ اختر السطر والصنف المطابقين أو استخدم شراءً مرتبطًا بمعرّف الصنف.');
  return material;
 }
 const policies=rows(d,'schoolSupplies').filter(row=>active(row)&&row.type==='uniform'&&row.uniformGradeId571&&!row.parentItemId&&!Array.isArray(row.uniformComponents584)&&normalize(row.name)===normalize(line.name));
 if(sourceType==='readyUniformPurchase708'&&policies.length===1&&policies[0].uniformSupplyMode671==='readyPurchase'&&same(material.uniformPolicyId734,policies[0].id)&&(!policies[0].warehouseId||same(policies[0].warehouseId,purchase.warehouseId)))return material;
 throw Error('حدد مادة مخزنية باسم سطر الفاتورة وفي مخزنه، أو طقمًا جاهزًا مرتبطًا بسياسة الزي المذكورة في السطر القديم.');
}
function receipt697(d,user,input){
 requireProduction697(d,user);
 const {sourceType,sourceId,itemId,warehouseId}=input,yearId=d.settings.academicYearId;
 requirePermission(d,user,'viewCost',warehouseId);
 const currency=String(d.settings.baseCurrency||'YER');
 let quantity,total,reference,details,accounting;
 if(['fabricPurchase697','readyUniformPurchase708'].includes(sourceType)){
  const purchase=rows(d,'bookPurchases').find(p=>same(p.id,sourceId));
  if(!active(purchase)||purchase.cancelled||purchase.inventorySource==='goodsReceipt'||purchase.purchaseOrderId||!same(purchase.yearId,yearId)||!same(purchase.warehouseId,warehouseId)||purchase.currency!==currency)throw Error('اختر فاتورة شراء سارية من السنة والمخزن والعملة المحددة.');
  const index=Number(input.receipt697?.lineIndex),line=purchase.lines?.[index];
  if(!Number.isInteger(index)||index<0)throw Error('حدد سطرًا صالحًا من فاتورة الشراء.');
  const material=receiptPurchaseItem735(d,purchase,line,itemId,sourceType);
  const unit=custodyUnit(d,material)||'قطعة',purchaseUnit=line.unit||'قطعة';
  const factor=Number(input.receipt697?.factor??1),roll=purchaseUnit==='لفة'&&unit==='متر';
  if(!roll&&(unit!==purchaseUnit||factor!==1)||!Number.isFinite(factor)||factor<=0)throw Error('طابق وحدة المادة والفاتورة أو أدخل أمتار اللفة.');
  if(roll&&round(factor)!==factor)throw Error('طول اللفة يُسجل بمنزلتين عشريتين كحد أقصى.');
  quantity=erp().measuredQuantity(round(Number(line.quantity)*factor),unit);
  total=round(line.quantity*line.unitCost);reference=purchase.number;
  details={lineIndex:index,factor};
  if(!line.itemId&&normalize(line.name)!==normalize(material.name))details.uniformPolicyId735=String(material.uniformPolicyId734);
  if(input.receipt697?.accounting708===true){
   const entry=rows(d.v12,'journalEntries').find(j=>j.sourceType==='purchase'&&same(j.sourceId,purchase.id)&&j.status==='posted');
   if(!entry||Number(purchase.accountingRevision||0)!==0||purchase.uniformProduction708||!rows(d.v12,'journalLines').some(l=>same(l.journalId,entry.id)&&l.accountId==='5102-GENERAL'&&Number(l.debit)>=total)||rows(d.v12,'journalEntries').some(j=>same(j.reversesJournalId,entry.id)))throw Error('استلام القماش المحاسبي يحتاج فاتورة أصلية مرحلة في عملة المدرسة دون تعديل أو عكس.');
   details.accounting708=true;accounting={version:708,stage:sourceType==='readyUniformPurchase708'?'finished':'raw',totalCost:total,currency};
  }
 }else if(sourceType==='uniformBatch697'){
  const issues=rows(d,'supplyMovements').filter(r=>active(r)&&r.status==='posted'&&same(r.yearId,yearId)&&r.production672?.reference===sourceId);
  if(!issues.length||issues.some(r=>!same(r.warehouseId,warehouseId)||!same(r.production672.productId,itemId)||r.costSnapshot670?.currency!==currency)||!schoolProduct697(item(d,'supply',itemId).row))throw Error('صنف أو مخزن أو عملة دفعة التصنيع غير مطابقة.');
  quantity=erp().quantity(input.quantity);
  const labor=Number(input.receipt697?.labor);
  if(input.receipt697?.labor==null||!Number.isFinite(labor)||labor<0||labor>1e12||round(labor)!==labor)throw Error('أدخل إجمالي أجرة تفصيل الدفعة.');
  const agreement=issues.find(r=>r.production672.agreement)?.production672.agreement;
  if(agreement&&(agreement.pieces!==quantity||agreement.labor!==labor))throw Error('الاستلام النهائي يجب أن يطابق عدد الأطقم وأجرة الاتفاق.');
  total=round(issues.reduce((n,r)=>n+r.costSnapshot670.totalCost,0)+labor);
  details={labor};reference=sourceId;
  if(issues.some(r=>r.production672.accounting708===true)){
   if(issues.some(r=>r.production672.accounting708!==true))throw Error('دفعة التصنيع تحتوي مواد غير مرحلة.');
   if(issues[0].production672.staffId){
    if(labor!==0||!agreement)throw Error('أجرة موظف المدرسة تتبع مسير الرواتب. استلم الدفعة بأجرة إضافية صفر.');
   }else{
   const U=typeof module==='object'&&module.exports?require('./school-uniform555-core.js'):globalThis.SchoolUniform555;
   const contract=U.production708(d,sourceId,yearId),purchase=rows(d,'bookPurchases').find(p=>same(p.id,contract.purchaseId)&&active(p)&&!p.cancelled);
   if(!purchase||purchase.uniformProduction708?.accounting708!==true)throw Error('اعتمد فاتورة اتفاق الخياط للمدرسة قبل استلام الزي التام.');
   U.validateProductionPurchase708(d,purchase);
   }
   details.accounting708=true;accounting={version:708,stage:'finished',totalCost:total,currency};
  }
 }else throw Error('نوع استلام التصنيع غير صالح.');
 if(total<=0||!Number.isSafeInteger(Math.round(total*100)))throw Error('قيمة الاستلام غير صالحة.');
 const key=JSON.stringify([sourceType,String(sourceId),sourceType==='uniformBatch697'?String(yearId):details.lineIndex]);
 if(rows(d,'inventoryMovements292').some(r=>r.naturalKey===key||sourceType!=='uniformBatch697'&&['fabricPurchase697','readyUniformPurchase708'].includes(r.sourceType)&&same(r.sourceId,sourceId)&&r.receipt697?.lineIndex===details.lineIndex))throw Error('سبق استلام هذه الدفعة أو سطر الفاتورة.');
 if(accounting&&balance(d,'supply',itemId,warehouseId)!==0&&!trackedStock708(d,itemId,warehouseId))throw Error('يوجد رصيد سابق غير مرحل؛ استخدم صنفًا مستقلًا للاستلام المحاسبي الجديد أو صفِّ الرصيد السابق أولًا.');
 const checkpoint=deliveryRollback495(d,[]);
 try{const movement=postMovement(d,user,{naturalKey:key,sourceType,sourceId,itemType:'supply',itemId,warehouseId,yearId,reference,movementType:'receipt',quantity,unitCost:total/quantity},{receipt697:details,total697:total,accounting708:accounting});
  if(accounting)stockJournal708(d,user,sourceType==='fabricPurchase697'?'raw':sourceType==='readyUniformPurchase708'?'ready':'finish',key,movement,accounting);return movement;
 }catch(error){checkpoint();throw error;}
}
function custodyUnit(d,row){
 return row?.unitId?rows(d,'inventoryUnits292').find(u=>same(u.id,row.unitId))?.name:row?.unit;
}
function custodyMove585(d,user,input){
 const resolved=item(d,'supply',input.supplyId);assertStockTarget735(resolved.row);const warehouse=rows(d,'schoolWarehouses').find(w=>same(w.id,input.warehouseId)&&active(w)),yearId=String(input.yearId||d.settings.academicYearId),quantity=Number(input.quantity),staffId=String(input.staffId||'');
 if(!warehouse||resolved.row.warehouseId&&!same(resolved.row.warehouseId,warehouse.id)||resolved.row.type==='service'||Array.isArray(resolved.row.uniformComponents584))throw Error('حدد صنفًا مخزنيًا ومخزنًا مطابقًا.');
 erp().measuredQuantity(Math.abs(quantity),custodyUnit(d,resolved.row));
 requirePermission(d,user,quantity<0?'edit':'add',warehouse.id);assertOpenYear(d,yearId);
 if(!same(yearId,d.settings.academicYearId)||warehouseLocked(d,warehouse.id))throw Error('السنة أو المخزن غير متاح للحركة.');
 if(staffId&&!rows(d,'staff').some(s=>same(s.id,staffId)&&active(s)&&(!warehouse.branchId||!s.branchId||same(s.branchId,warehouse.branchId))))throw Error('مستلم العهدة غير فعال أو خارج الفرع.');
 if(!policy(d).allowNegativeStock&&available(d,'supply',resolved.id,warehouse.id)+quantity<0)throw Error('رصيد الصنف المتاح غير كافٍ.');
 const notes=String(input.notes||'').trim();if(notes.length>500)throw Error('بيان الحركة طويل.');
 const stamp=now(),record={id:input.id||id('CUST585'),supplyId:resolved.id,warehouseId:String(warehouse.id),branchId:String(warehouse.branchId||''),quantity,staffId,notes,date:day(stamp),yearId,status:'posted',active:true,createdAt:stamp,createdBy:String(user.id),updatedAt:stamp,updatedBy:String(user.id)};
 const production=input.production672;
 if(production!=null){
  if(!admin(user)||user.branchId&&user.isFullAdmin!==true||d.settings?.branchScoped===true)throw Error('ربط الصرف بدفعة تصنيع للمدير العام فقط.');
  if(quantity>=0||typeof production!=='object'||Array.isArray(production))throw Error('دفعة التصنيع تُربط بصرف المواد فقط.');
  const reference=String(production.reference??'').trim().normalize('NFKC').toUpperCase();
  if(!/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(reference))throw Error('أدخل رقم دفعة من 3 إلى 40 حرفًا لاتينيًا أو رقمًا أو شرطة.');
  const product=rows(d,'schoolSupplies').find(row=>active(row)&&same(row.id,production.productId));
  if(!schoolProduct697(product)||product.warehouseId&&!same(product.warehouseId,warehouse.id))throw Error('اختر صنف زي مخصصًا لتصنيع المدرسة في المخزن المحدد.');
  const supplierId=String(production.supplierId||''),tailorStaffId=String(production.staffId||'');
  if(supplierId&&tailorStaffId)throw Error('حدد جهة تفصيل واحدة للدفعة.');
  if(tailorStaffId){
   if(!same(tailorStaffId,staffId))throw Error('خياط المدرسة يجب أن يكون مستلم عهدة المواد لهذه الحركة.');
  }else{
   const supplier=rows(d,'suppliers').find(row=>active(row)&&same(row.id,supplierId));
   if(!supplier||supplier.branchId&&!same(supplier.branchId,warehouse.branchId))throw Error('اختر مورد التفصيل الفعّال في هذا النطاق.');
  }
  const existing=rows(d,'supplyMovements').find(row=>same(row.yearId,yearId)&&same(row.production672?.reference,reference));
  if(existing&&(!same(existing.warehouseId,warehouse.id)||!same(existing.production672.productId,product.id)||!same(existing.production672.supplierId||'',supplierId)||!same(existing.production672.staffId||'',tailorStaffId)||!same(existing.costSnapshot670?.currency,String(d.settings?.baseCurrency||'YER').toUpperCase())))throw Error('رقم الدفعة مستخدم لصنف أو مخزن أو خياط أو عملة مختلفة.');
  if(rows(d,'inventoryMovements292').some(r=>r.sourceType==='uniformBatch697'&&r.sourceId===reference&&same(r.yearId,yearId)))throw Error('اكتمل استلام الدفعة؛ اختر رقم دفعة جديدة.');
  record.production672={reference,productId:String(product.id),...(tailorStaffId?{staffId:tailorStaffId}:{supplierId})};
  const cost708=uniformStockCost708(d,resolved.id,warehouse.id,-quantity,'raw');
  if(production.accounting708===true||cost708){
   if(!cost708||existing&&existing.production672?.accounting708!==true)throw Error('اختر قماشًا مرحلًا ودفعة تصنيع مستقلة.');
   record.production672.accounting708=true;
  }else if(existing?.production672?.accounting708===true)throw Error('لا تُخلط مواد غير مرحلة مع دفعة تصنيع محاسبية.');
  if(record.production672.accounting708===true&&!existing&&(!production.agreement||(tailorStaffId?Number(production.agreement.labor)!==0:!(Number(production.agreement.labor)>0))))throw Error('أكمل عدد الأطقم وأجرة خياط موجبة للتفصيل الخارجي، أو أدخل صفرًا لخياط المدرسة المسدد عبر الرواتب.');
  if(production.agreement!=null){
   const pieces=erp().quantity(production.agreement.pieces),labor=Number(production.agreement.labor);
   if(existing||production.agreement.labor==null||!Number.isFinite(labor)||labor<0||labor>1e12||round(labor)!==labor)throw Error('حدد عدد الأطقم وأجرة الاتفاق عند أول صرف للدفعة.');
   record.production672.agreement={pieces,labor};
  }
 }
 if(production!=null||input.freezeCost670===true||input.costSnapshot670!=null){
  if(quantity>=0)throw Error('تثبيت تكلفة العهدة متاح عند صرف المواد فقط.');
  const cost=record.production672?.accounting708===true?{...uniformStockCost708(d,resolved.id,warehouse.id,-quantity,'raw'),quantity:-quantity,method:policy(d).costingMethod}:custodyCost670(d,user,{itemId:resolved.id,warehouseId:warehouse.id,quantity:-quantity});
  record.costSnapshot670={version:670,method:cost.method,currency:cost.currency,quantity:cost.quantity,totalCost:cost.totalCost};
 }
 if(trackedStock708(d,resolved.id,warehouse.id)&&record.production672?.accounting708!==true)throw Error('القماش مرحل محاسبيًا؛ يجب ربط صرفه بدفعة تصنيع محددة.');
 d.supplyMovements=Array.isArray(d.supplyMovements)?d.supplyMovements:[];
 if(d.supplyMovements.some(r=>same(r.id,record.id)))throw Error('معرف حركة العهدة مستخدم سابقًا.');
 const checkpoint=deliveryRollback495(d,[]),length=d.supplyMovements.length;
 try{d.supplyMovements.push(record);audit(d,user,'custodyMove585','supplyMovements',record.id,null,record,notes||'استلام أو صرف عهدة');
  if(record.production672?.accounting708===true)stockJournal708(d,user,'issue',record.id,record,record.costSnapshot670,record.production672.reference);return record;
 }catch(error){d.supplyMovements.length=length;checkpoint();throw error;}
}
function movementBalance(d,itemType,itemId,warehouseId){return round(rows(d,'inventoryMovements292').filter(active).filter(row=>same(row.itemType,itemType)&&same(row.itemId,itemId)&&same(row.warehouseId,warehouseId)&&row.status==='posted').reduce((sum,row)=>sum+Number(row.signedQuantity||0),0));}
function balance(d,itemType,itemId,warehouseId){
 init(d);if(itemType==='book'){const core=erp();if(core?.invalidateStock)core.invalidateStock();if(core?.physicalStock)return round(core.physicalStock(d,itemId,warehouseId));let total=0;for(const p of rows(d,'bookPurchases'))if(active(p)&&p.inventorySource!=='goodsReceipt'&&same(p.warehouseId,warehouseId))for(const line of p.lines||[])if(same(line.bookId,itemId))total+=Number(line.quantity||0);for(const row of rows(d,'stockTransfers'))if(active(row)&&same(row.bookId||row.itemId,itemId))total+=transferEffect(row,warehouseId);for(const row of rows(d,'stockAdjustments'))if(active(row)&&same(row.bookId,itemId)&&same(row.warehouseId,warehouseId))total+=Number(row.quantity||0);for(const row of rows(d,'bookDistributions'))if(!row.deletedAt&&row.received===true&&same(row.bookId,itemId)&&same(row.warehouseId,warehouseId))total-=1;return round(total+movementBalance(d,'book',itemId,warehouseId));}
 return round(supplyLegacyBalance(d,itemId,warehouseId)+movementBalance(d,'supply',itemId,warehouseId));
}
function reserved(d,itemType,itemId,warehouseId){return round(rows(d,'inventoryReservations292').filter(active).filter(row=>same(row.itemType,itemType)&&same(row.itemId,itemId)&&same(row.warehouseId,warehouseId)&&['active','approved'].includes(row.status)).reduce((sum,row)=>sum+Number(row.quantity||0)-Number(row.consumedQuantity||0),0));}
function available(d,itemType,itemId,warehouseId){return round(balance(d,itemType,itemId,warehouseId)-reserved(d,itemType,itemId,warehouseId));}
function warehouseLocked(d,warehouseId){return init(d).lockWarehouseDuringCount&&d.inventoryCounts292.some(row=>same(row.warehouseId,warehouseId)&&row.status==='counting'&&active(row));}
function postMovement(d,user,input,options={}){
 if(input?.itemType==='supply'&&trackedStock708(d,input.itemId,input.warehouseId)&&!options.accounting708)throw Error('الصنف مرحل محاسبيًا؛ استخدم استلام الزي أو التصنيع أو تسليم الطالب ومرتجعه للحفاظ على قيمة المخزون.');
 const movementType=String(input?.movementType||''),outward=['issue','delivery','return-supplier','adjust-out'].includes(movementType);requirePermission(d,user,outward?'edit':'add',input?.warehouseId);init(d);const resolved=item(d,input?.itemType,input?.itemId);if(resolved.row.type==='service')throw Error('الصنف الخدمي لا يدخل في حركات المخزون أو الحجز.');const warehouse=d.schoolWarehouses.find(row=>same(row.id,input?.warehouseId));if(!active(warehouse))throw Error('المخزن غير موجود أو موقوف.');if(warehouseLocked(d,warehouse.id)&&!options.allowLocked)throw Error('المخزن مقفل مؤقتاً بسبب جرد جارٍ.');const yearId=String(input?.yearId||d.settings.academicYearId||'');assertOpenYear(d,yearId);if(!MOVEMENT_TYPES.includes(movementType))throw Error('نوع حركة المخزون غير صالح.');const quantity=Number(input?.quantity);if(options.receipt697)erp().measuredQuantity(quantity,custodyUnit(d,resolved.row));else if(!Number.isSafeInteger(quantity)||quantity<=0||quantity>1000000)throw Error('الكمية عدد صحيح موجب حتى مليون.');const direction=['opening','receipt','return-in','adjust-in'].includes(movementType)?1:-1,naturalKey=String(input?.naturalKey||'');if(naturalKey){const prior=d.inventoryMovements292.find(row=>row.naturalKey===naturalKey);if(prior)return prior;}if(!options.policyHistory735||!uniformPolicyStockHistory735(d,resolved.row))assertStockTarget735(resolved.row);const serials=Array.isArray(input?.serials)?input.serials.map(String):[];if(resolved.row.serialTracked&&serials.length!==quantity)throw Error('عدد الأرقام التسلسلية يجب أن يساوي الكمية.');if(resolved.row.expiryTracked&&!/^\d{4}-\d{2}-\d{2}$/.test(String(input?.expiryDate||'')))throw Error('تاريخ الصلاحية مطلوب لهذا الصنف.');const stamp=now(),record={id:input?.id||id('MOV'),naturalKey,itemType:resolved.type,itemId:resolved.id,itemName:resolved.name,warehouseId:String(warehouse.id),branchId:String(input?.branchId||warehouse.branchId||''),yearId,movementType,quantity,direction,signedQuantity:direction*quantity,unitCost:options.receipt697?input.unitCost:round(input?.unitCost),totalCost:options.total697??round(quantity*Number(input?.unitCost||0)),...(options.receipt697?{receipt697:options.receipt697}:{}),...(options.accounting708?{uniformAccounting708:options.accounting708}:{}),sourceType:String(input?.sourceType||''),sourceId:String(input?.sourceId||''),reference:String(input?.reference||''),reason:String(input?.reason||''),lotNumber:String(input?.lotNumber||''),expiryDate:day(input?.expiryDate||''),serials,status:'posted',createdAt:stamp,createdBy:String(user?.id||''),createdByName:String(user?.name||user?.username||''),active:true};d.inventoryMovements292.push(record);erp()?.invalidateStock?.();if(!policy(d).allowNegativeStock&&balance(d,resolved.type,resolved.id,warehouse.id)<-.0001){d.inventoryMovements292.pop();erp()?.invalidateStock?.();throw Error('المخزون غير كافٍ ولا تسمح سياسة المدير برصيد سالب.');}audit(d,user,'postMovement','inventoryMovements292',record.id,null,record,record.reason||movementType);return record;
}
function reserveStock(d,user,input){
 requirePermission(d,user,'edit',input?.warehouseId);init(d);const resolved=item(d,input?.itemType,input?.itemId);if(resolved.row.type==='service')throw Error('الصنف الخدمي لا يدخل في حركات المخزون أو الحجز.');const quantity=Math.trunc(Number(input?.quantity));if(quantity<1||available(d,resolved.type,resolved.id,input?.warehouseId)<quantity)throw Error('الرصيد المتاح لا يكفي للحجز.');const key=String(input?.naturalKey||[input?.purpose||'reservation',input?.sourceId||'',resolved.type,resolved.id,input?.warehouseId].join('|')),old=d.inventoryReservations292.find(row=>row.naturalKey===key&&active(row));if(old)return old;assertStockTarget735(resolved.row);const stamp=now(),record={id:input?.id||id('RES'),naturalKey:key,itemType:resolved.type,itemId:resolved.id,warehouseId:String(input.warehouseId),quantity,consumedQuantity:0,purpose:String(input?.purpose||''),sourceId:String(input?.sourceId||''),studentId:String(input?.studentId||''),yearId:String(input?.yearId||d.settings.academicYearId||''),branchId:String(input?.branchId||''),status:'active',createdAt:stamp,createdBy:String(user?.id||''),active:true};d.inventoryReservations292.push(record);audit(d,user,'reserve','inventoryReservations292',record.id,null,record,'حجز مخزون');return record;
}
function releaseReservation(d,user,reservationId,reason){requirePermission(d,user,'edit');const row=d.inventoryReservations292.find(record=>same(record.id,reservationId));if(!row||!active(row))return false;const note=String(reason||'').trim();if(note.length<3)throw Error('اكتب سبب تحرير الحجز.');const before=clone(row);Object.assign(row,{status:'released',releasedAt:now(),releasedBy:String(user?.id||''),releaseReason:note});audit(d,user,'release','inventoryReservations292',row.id,before,row,note);return true;}
function normalizeLines(d,lines){if(!Array.isArray(lines)||!lines.length)throw Error('أضف صنفاً واحداً على الأقل.');const seen=new Set();return lines.map((line,index)=>{const resolved=item(d,line.itemType,line.itemId||line.bookId||line.supplyId),quantity=erp().quantity(line.quantity),unitCost=round(line.unitCost);assertStockTarget735(resolved.row);if(resolved.type==='supply'&&resolved.row.uniformSupplyMode671==='manufactured')throw Error('هذا الصنف مخصص لإنتاج المدرسة. اشترِ المواد الخام أو اختر صنف زي جاهز.');if(quantity<1)throw Error('كمية السطر '+(index+1)+' غير صالحة.');const key=resolved.type+'|'+resolved.id;if(seen.has(key))throw Error('لا يمكن تكرار الصنف في المستند نفسه.');seen.add(key);return {itemType:resolved.type,itemId:resolved.id,bookId:resolved.type==='book'?resolved.id:'',supplyId:resolved.type==='supply'?resolved.id:'',name:resolved.name,quantity,unitCost,warehouseId:String(line.warehouseId||''),notes:String(line.notes||'')};});}
function purchaseRequestSave(d,user,input){
 requirePermission(d,user,input?.id?'edit':'add',input?.warehouseId);init(d);const old=d.purchaseRequests292.find(row=>same(row.id,input?.id));if(old&&!['draft','rejected'].includes(old.status))throw Error('طلب الشراء المرحل لا يعدل.');const lines=normalizeLines(d,input?.lines),warehouse=d.schoolWarehouses.find(row=>same(row.id,input?.warehouseId));if(!active(warehouse))throw Error('اختر مخزناً فعالاً.');const stamp=now(),record={...old,id:old?.id||input?.id||id('PRQ'),number:old?.number||input?.number||'PRQ-'+String(d.purchaseRequests292.length+1).padStart(5,'0'),warehouseId:String(warehouse.id),branchId:String(input?.branchId||warehouse.branchId||''),yearId:String(input?.yearId||d.settings.academicYearId||''),neededBy:day(input?.neededBy||''),reason:String(input?.reason||''),lines,status:input?.submit===true?'pending':'draft',requestedBy:old?.requestedBy||String(user?.id||''),requestedByName:old?.requestedByName||String(user?.name||user?.username||''),requestedAt:old?.requestedAt||stamp,updatedAt:stamp,updatedBy:String(user?.id||''),active:true};assertOpenYear(d,record.yearId);const prior=old?clone(old):null;if(old)Object.assign(old,record);else d.purchaseRequests292.push(record);audit(d,user,old?'update':'create','purchaseRequests292',record.id,prior,record,record.reason);return record;
}
function approvePurchaseRequest(d,user,requestId,approved,reason=''){
 requirePermission(d,user,'approve');init(d);const row=d.purchaseRequests292.find(record=>same(record.id,requestId));if(!row||!['pending','draft'].includes(row.status))throw Error('طلب الشراء غير متاح للقرار.');requirePermission(d,user,'approve',row.warehouseId);assertOpenYear(d,row.yearId);if(policy(d).separationOfDuties&&approved&&same(row.requestedBy,user?.id))throw Error('لا يمكن لمنشئ طلب الشراء اعتماده عند تفعيل الفصل بين المهام.');const note=String(reason||'').trim();if(!approved&&note.length<5)throw Error('رفض طلب الشراء يحتاج سبباً واضحاً.');const before=clone(row);Object.assign(row,{status:approved?'approved':'rejected',decidedBy:String(user?.id||''),decidedByName:String(user?.name||user?.username||''),decidedAt:now(),decisionReason:note,updatedAt:now()});audit(d,user,approved?'approve':'reject','purchaseRequests292',row.id,before,row,note);return row;
}
function createPurchaseOrder(d,user,input){
 requirePermission(d,user,'add',input?.warehouseId);init(d);const request=input?.requestId?d.purchaseRequests292.find(row=>same(row.id,input.requestId)):null;if(input?.requestId&&!request)throw Error('طلب الشراء المحدد غير موجود.');if(request&&request.status!=='approved')throw Error('يجب اعتماد طلب الشراء قبل إنشاء الأمر.');const lines=normalizeLines(d,input?.lines||request?.lines),warehouseId=String(input?.warehouseId||request?.warehouseId||''),supplier=d.suppliers.find(row=>same(row.id,input?.supplierId));if(!active(supplier)||!active(d.schoolWarehouses.find(row=>same(row.id,warehouseId))))throw Error('اختر المورد والمخزن الفعالين.');const number=String(input?.number||'PO-'+String(d.purchaseOrders292.length+1).padStart(5,'0'));if(d.purchaseOrders292.some(row=>active(row)&&normalize(row.number)===normalize(number)))throw Error('رقم أمر الشراء مستخدم مسبقاً.');const stamp=now(),record={id:input?.id||id('PO'),number,requestId:String(request?.id||''),supplierId:String(supplier.id),supplierName:String(supplier.name||supplier.id),warehouseId,branchId:String(input?.branchId||request?.branchId||supplier.branchId||''),yearId:String(input?.yearId||request?.yearId||d.settings.academicYearId||''),expectedDate:day(input?.expectedDate||''),lines,total:round(lines.reduce((sum,line)=>sum+line.quantity*line.unitCost,0)),currency:String(input?.currency||d.settings.baseCurrency||'YER'),status:policy(d).requirePurchaseApproval?'pending':'approved',createdBy:String(user?.id||''),createdByName:String(user?.name||user?.username||''),createdAt:stamp,updatedAt:stamp,active:true};assertOpenYear(d,record.yearId);d.purchaseOrders292.push(record);audit(d,user,'create','purchaseOrders292',record.id,null,record,'إنشاء أمر شراء');return record;
}
function decidePurchaseOrder(d,user,orderId,approved,reason=''){
 requirePermission(d,user,'approve');const row=d.purchaseOrders292.find(record=>same(record.id,orderId));if(!row||row.status!=='pending')throw Error('أمر الشراء غير متاح للقرار.');requirePermission(d,user,'approve',row.warehouseId);assertOpenYear(d,row.yearId);if(policy(d).separationOfDuties&&approved&&same(row.createdBy,user?.id))throw Error('لا يمكن لمنشئ أمر الشراء اعتماده عند تفعيل الفصل بين المهام.');const note=String(reason||'').trim();if(!approved&&note.length<5)throw Error('رفض أمر الشراء يحتاج سبباً واضحاً.');const before=clone(row);Object.assign(row,{status:approved?'approved':'rejected',decidedBy:String(user?.id||''),decidedAt:now(),decisionReason:note,updatedAt:now()});audit(d,user,approved?'approve':'reject','purchaseOrders292',row.id,before,row,note);return row;
}
function receivedFor(d,orderId,itemType,itemId){return rows(d,'goodsReceipts292').filter(active).filter(row=>same(row.orderId,orderId)&&row.status==='posted').reduce((sum,receipt)=>sum+(receipt.lines||[]).filter(line=>same(line.itemType,itemType)&&same(line.itemId,itemId)).reduce((n,line)=>n+Number(line.acceptedQuantity||0),0),0);}
function linkPurchaseInvoice(d,user,orderId,purchaseId){const order=d.purchaseOrders292.find(row=>same(row.id,orderId)),purchase=d.bookPurchases.find(row=>same(row.id,purchaseId));if(!order||!active(purchase))throw Error('أمر الشراء أو فاتورة المورد غير موجودة.');if(order.supplierId&&purchase.supplierId&&!same(order.supplierId,purchase.supplierId))throw Error('مورد الفاتورة لا يطابق أمر الشراء.');const before=clone(purchase),orderBefore=clone(order);order.purchaseId=String(purchase.id);purchase.purchaseOrderId=String(order.id);purchase.inventorySource='goodsReceipt';purchase.updatedAt=now();purchase.updatedBy=String(user?.id||'');erp()?.invalidateStock?.();audit(d,user,'linkFinance','purchaseOrders292',order.id,orderBefore,order,'ربط أمر الشراء بفاتورة المورد');audit(d,user,'linkFinance','bookPurchases',purchase.id,before,purchase,'ربط فاتورة المورد بأمر واستلام المخزون');return purchase;}
function receiptQuantity(value){if(value==null||String(value).trim()==='')return 0;const n=Number(value);if(!Number.isSafeInteger(n)||n<0||n>1000000)throw Error('كمية الاستلام عدد صحيح غير سالب حتى مليون.');return n;}
function receiveGoods(d,user,input){
 const order=d.purchaseOrders292.find(row=>same(row.id,input?.orderId));if(!order||!['approved','partial'].includes(order.status))throw Error('أمر الشراء غير معتمد أو غير متاح للاستلام.');requirePermission(d,user,'add',order.warehouseId);if(warehouseLocked(d,order.warehouseId))throw Error('المخزن مقفل بسبب جرد جارٍ.');assertOpenYear(d,order.yearId);const receiptId=String(input?.id||id('GR')),existing=d.goodsReceipts292.find(row=>same(row.id,receiptId));if(existing)return existing;const incoming=Array.isArray(input?.lines)?input.lines:[],receiptLines=[],seenLines=new Set();for(const line of incoming){const key=String(line.itemType)+'|'+String(line.itemId);if(seenLines.has(key))throw Error('لا تكرر الصنف في سند الاستلام.');seenLines.add(key);const ordered=order.lines.find(item=>same(item.itemType,line.itemType)&&same(item.itemId,line.itemId));if(!ordered)throw Error('سطر الاستلام غير موجود في أمر الشراء.');const accepted=receiptQuantity(line.acceptedQuantity??line.quantity),rejected=receiptQuantity(line.rejectedQuantity),prior=receivedFor(d,order.id,ordered.itemType,ordered.itemId);if(accepted+rejected===0)throw Error('يرجى إدخال الكمية.');if(prior+accepted>ordered.quantity)throw Error('كمية الاستلام تتجاوز المتبقي من أمر الشراء.');if(policy(d).requireReceiptInspection&&accepted>0&&!String(line.inspectionStatus||'').match(/accepted|passed|مقبول|ناجح/i))throw Error('اعتمد فحص الكمية المقبولة قبل إدخالها للمخزون.');receiptLines.push({...ordered,acceptedQuantity:accepted,rejectedQuantity:rejected,inspectionStatus:String(line.inspectionStatus||''),lotNumber:String(line.lotNumber||''),expiryDate:day(line.expiryDate||''),serials:Array.isArray(line.serials)?line.serials:[]});}
 if(!receiptLines.length)throw Error('أضف كمية مستلمة واحدة على الأقل.');const movementSnapshot=clone(d.inventoryMovements292),auditLength=d.v12.operationLedger.length,orderBefore=clone(order),stamp=now(),receipt={id:receiptId,number:String(input?.number||'GR-'+String(d.goodsReceipts292.length+1).padStart(5,'0')),orderId:String(order.id),supplierId:String(order.supplierId),warehouseId:String(order.warehouseId),branchId:String(order.branchId||''),yearId:String(order.yearId||''),date:day(input?.date||stamp),lines:receiptLines,status:'posted',receivedBy:String(user?.id||''),receivedByName:String(user?.name||user?.username||''),receivedAt:stamp,notes:String(input?.notes||''),active:true};
 try{for(let index=0;index<receiptLines.length;index++){const line=receiptLines[index];if(line.acceptedQuantity>0)postMovement(d,user,{naturalKey:'GR|'+receipt.id+'|'+index,itemType:line.itemType,itemId:line.itemId,warehouseId:order.warehouseId,yearId:order.yearId,branchId:order.branchId,movementType:'receipt',quantity:line.acceptedQuantity,unitCost:line.unitCost,sourceType:'goodsReceipt292',sourceId:receipt.id,reference:receipt.number,reason:'استلام معتمد من المورد',lotNumber:line.lotNumber,expiryDate:line.expiryDate,serials:line.serials});}d.goodsReceipts292.push(receipt);const complete=order.lines.every(line=>receivedFor(d,order.id,line.itemType,line.itemId)>=line.quantity);Object.assign(order,{status:complete?'received':'partial',receivedAt:complete?stamp:'',updatedAt:stamp});audit(d,user,'receiveProgress','purchaseOrders292',order.id,orderBefore,order,'تحديث حالة أمر الشراء بعد الاستلام');if(order.purchaseId)linkPurchaseInvoice(d,user,order.id,order.purchaseId);audit(d,user,'receive','goodsReceipts292',receipt.id,null,receipt,'استلام '+receipt.number);return receipt;}catch(error){d.inventoryMovements292=movementSnapshot;d.v12.operationLedger.length=auditLength;Object.assign(order,orderBefore);erp()?.invalidateStock?.();throw error;}
}
function assertTransfer708(d,row){if((row.itemType==='supply'||row.supplyId)&&(trackedStock708(d,row.itemId||row.supplyId,row.fromId)||trackedStock708(d,row.itemId||row.supplyId,row.toId)))throw Error('نقل الزي المرحل بين مخازن مختلفة يحتاج قيد نقل تكلفة معتمد؛ احتفظ بدفعة الزي في مخزنها الأصلي.');}
function requestTransfer(d,user,input){
 assertTransfer708(d,input);
 requirePermission(d,user,'edit',input?.fromId);init(d);const resolved=item(d,input?.itemType,input?.itemId),from=d.schoolWarehouses.find(row=>same(row.id,input?.fromId)),to=d.schoolWarehouses.find(row=>same(row.id,input?.toId)),quantity=Math.trunc(Number(input?.quantity));if(!active(from)||!active(to)||same(from.id,to.id)||quantity<1)throw Error('اختر صنفاً ومخزنين مختلفين وكمية صحيحة.');assertStockTarget735(resolved.row);const stamp=now(),record={id:input?.id||id('TRN'),number:String(input?.number||'TRN-'+String(d.stockTransfers.length+1).padStart(5,'0')),itemType:resolved.type,itemId:resolved.id,bookId:resolved.type==='book'?resolved.id:'',supplyId:resolved.type==='supply'?resolved.id:'',itemName:resolved.name,fromId:String(from.id),toId:String(to.id),quantity,yearId:String(input?.yearId||d.settings.academicYearId||''),branchId:String(input?.branchId||from.branchId||''),status:'requested',requestedBy:String(user?.id||''),requestedAt:stamp,reason:String(input?.reason||''),updatedAt:stamp,active:true};assertOpenYear(d,record.yearId);d.stockTransfers.push(record);audit(d,user,'requestTransfer','stockTransfers',record.id,null,record,record.reason);return record;
}
function approveTransfer(d,user,transferId,approved,reason=''){requirePermission(d,user,'approve');const row=d.stockTransfers.find(record=>same(record.id,transferId));if(!row||row.status!=='requested')throw Error('طلب التحويل غير متاح للقرار.');if(policy(d).separationOfDuties&&approved&&same(row.requestedBy,user?.id))throw Error('لا يمكن لطالب التحويل اعتماده.');const note=String(reason||'').trim();if(!approved&&note.length<5)throw Error('رفض التحويل يحتاج سبباً واضحاً.');const before=clone(row);Object.assign(row,{status:approved?'approved':'rejected',approvedBy:approved?String(user?.id||''):'',decidedBy:String(user?.id||''),decidedAt:now(),decisionReason:note,updatedAt:now()});erp()?.invalidateStock?.();audit(d,user,approved?'approveTransfer':'rejectTransfer','stockTransfers',row.id,before,row,note);return row;}
function sendTransfer(d,user,transferId){const row=d.stockTransfers.find(record=>same(record.id,transferId));if(!row||row.status!=='approved')throw Error('التحويل غير معتمد للإرسال.');requirePermission(d,user,'edit',row.fromId);if(warehouseLocked(d,row.fromId)||warehouseLocked(d,row.toId))throw Error('أحد المخزنين مقفل بسبب جرد جارٍ.');if(available(d,row.itemType||'book',row.itemId||row.bookId,row.fromId)<Number(row.quantity))throw Error('الرصيد المتاح في المخزن المصدر غير كافٍ.');assertTransfer708(d,row);const before=clone(row);Object.assign(row,{status:'in_transit',sentBy:String(user?.id||''),sentAt:now(),updatedAt:now()});erp()?.invalidateStock?.();audit(d,user,'sendTransfer','stockTransfers',row.id,before,row,'إرسال التحويل ووضعه بالطريق');return row;}
function receiveTransfer(d,user,transferId){const row=d.stockTransfers.find(record=>same(record.id,transferId));if(!row||row.status!=='in_transit')throw Error('التحويل ليس في حالة بالطريق.');requirePermission(d,user,'add',row.toId);if(warehouseLocked(d,row.toId))throw Error('المخزن الوجهة مقفل بسبب جرد جارٍ.');assertTransfer708(d,row);const before=clone(row);Object.assign(row,{status:'received',receivedBy:String(user?.id||''),receivedAt:now(),updatedAt:now()});erp()?.invalidateStock?.();audit(d,user,'receiveTransfer','stockTransfers',row.id,before,row,'استلام التحويل');return row;}
function startCount(d,user,input){
 requirePermission(d,user,'add',input?.warehouseId);init(d);if(warehouseLocked(d,input?.warehouseId))throw Error('يوجد جرد مفتوح لهذا المخزن.');const warehouse=d.schoolWarehouses.find(row=>same(row.id,input?.warehouseId));if(!active(warehouse))throw Error('المخزن غير موجود.');const chosen=Array.isArray(input?.items)&&input.items.length?input.items:catalog(d,{includePolicyHistory:true}).map(row=>({itemType:row.itemType,itemId:row.itemId})),lines=chosen.map(ref=>{const resolved=item(d,ref.itemType,ref.itemId);if(!uniformPolicyStockHistory735(d,resolved.row))assertStockTarget735(resolved.row);return {itemType:resolved.type,itemId:resolved.id,itemName:resolved.name,systemQuantity:balance(d,resolved.type,resolved.id,warehouse.id),countedQuantity:null,difference:null};}),stamp=now(),record={id:input?.id||id('COUNT'),number:String(input?.number||'CNT-'+String(d.inventoryCounts292.length+1).padStart(5,'0')),warehouseId:String(warehouse.id),branchId:String(input?.branchId||warehouse.branchId||''),yearId:String(input?.yearId||d.settings.academicYearId||''),status:'counting',lines,startedBy:String(user?.id||''),startedAt:stamp,notes:String(input?.notes||''),active:true};assertOpenYear(d,record.yearId);d.inventoryCounts292.push(record);audit(d,user,'startCount','inventoryCounts292',record.id,null,record,'بدء الجرد وقفل المخزن');return record;
}
function recordCount(d,user,countId,counts){const row=d.inventoryCounts292.find(record=>same(record.id,countId));if(!row||row.status!=='counting')throw Error('جلسة الجرد غير مفتوحة.');requirePermission(d,user,'edit',row.warehouseId);const before=clone(row),map=new Map((counts||[]).map(entry=>[String(entry.itemType)+'|'+String(entry.itemId),entry]));for(const line of row.lines){const entry=map.get(line.itemType+'|'+line.itemId);if(!entry)continue;const counted=Number(entry.countedQuantity);if(!Number.isSafeInteger(counted)||counted<0)throw Error('الكمية المعدودة يجب أن تكون عدداً صحيحاً غير سالب.');line.countedQuantity=counted;line.difference=counted-Number(line.systemQuantity||0);line.note=String(entry.note||'');}row.updatedAt=now();row.updatedBy=String(user?.id||'');audit(d,user,'recordCount','inventoryCounts292',row.id,before,row,'تسجيل كميات الجرد');return row;}
function approveCount(d,user,countId){
 const row=d.inventoryCounts292.find(record=>same(record.id,countId));if(!row||row.status!=='counting')throw Error('جلسة الجرد غير مفتوحة.');requirePermission(d,user,'approve',row.warehouseId);if(policy(d).separationOfDuties&&same(row.startedBy,user?.id))throw Error('لا يمكن لمن بدأ الجرد اعتماده عند تفعيل الفصل بين المهام.');if(row.lines.some(line=>line.countedQuantity==null))throw Error('أكمل عد جميع أصناف جلسة الجرد قبل الاعتماد.');const movements=clone(d.inventoryMovements292),auditLength=d.v12.operationLedger.length,before=clone(row);try{for(let index=0;index<row.lines.length;index++){const line=row.lines[index],difference=Number(line.difference||0);if(Math.abs(difference)<.0001)continue;postMovement(d,user,{naturalKey:'COUNT|'+row.id+'|'+index,itemType:line.itemType,itemId:line.itemId,warehouseId:row.warehouseId,branchId:row.branchId,yearId:row.yearId,movementType:difference>0?'adjust-in':'adjust-out',quantity:Math.abs(difference),sourceType:'inventoryCount292',sourceId:row.id,reference:row.number,reason:'فرق جرد معتمد'}, {allowLocked:true,policyHistory735:true});}Object.assign(row,{status:'approved',approvedBy:String(user?.id||''),approvedByName:String(user?.name||user?.username||''),approvedAt:now(),updatedAt:now()});audit(d,user,'approveCount','inventoryCounts292',row.id,before,row,'اعتماد فروق الجرد وفتح المخزن');return row;}catch(error){d.inventoryMovements292=movements;d.v12.operationLedger.length=auditLength;Object.assign(row,before);erp()?.invalidateStock?.();throw error;}
}
function requestSave(d,user,input){
 init(d);const kind=String(input?.kind||'internal_issue');if(!['internal_issue','parent_size','student_order'].includes(kind))throw Error('نوع الطلب غير صالح.');if(kind==='internal_issue')requirePermission(d,user,'add',input?.warehouseId);const resolved=item(d,input?.itemType,input?.itemId),quantity=Math.trunc(Number(input?.quantity||1));if(quantity<1)throw Error('كمية الطلب غير صالحة.');const naturalKey=String(input?.naturalKey||[kind,input?.studentId||'',resolved.type,resolved.id,input?.yearId||d.settings.academicYearId,input?.size||''].join('|')),prior=d.inventoryRequests292.find(row=>row.naturalKey===naturalKey&&active(row)&&!['completed','cancelled','rejected'].includes(row.status));if(prior)return prior;assertStockTarget735(resolved.row);const stamp=now(),record={id:input?.id||id('IREQ'),naturalKey,kind,itemType:resolved.type,itemId:resolved.id,itemName:resolved.name,studentId:String(input?.studentId||''),warehouseId:String(input?.warehouseId||''),quantity,size:String(input?.size||''),color:String(input?.color||''),purpose:String(input?.purpose||''),status:'pending',yearId:String(input?.yearId||d.settings.academicYearId||''),branchId:String(input?.branchId||''),requestedBy:String(user?.id||''),requestedByName:String(user?.name||user?.username||''),requestedAt:stamp,active:true};d.inventoryRequests292.push(record);audit(d,user,'createRequest','inventoryRequests292',record.id,null,record,record.purpose);return record;
}
function decideRequest(d,user,requestId,status,reason=''){requirePermission(d,user,status==='ready'?'edit':'approve');const row=d.inventoryRequests292.find(record=>same(record.id,requestId));if(!row||!['pending','approved','ready'].includes(row.status))throw Error('الطلب غير متاح للتحديث.');if(!['approved','ready','completed','rejected','cancelled'].includes(status))throw Error('حالة الطلب غير صالحة.');const note=String(reason||'').trim();if(['rejected','cancelled'].includes(status)&&note.length<5)throw Error('الرفض أو الإلغاء يحتاج سبباً.');const before=clone(row);Object.assign(row,{status,decisionReason:note,updatedAt:now(),updatedBy:String(user?.id||''),decidedBy:['approved','rejected'].includes(status)?String(user?.id||''):row.decidedBy||'',decidedAt:['approved','rejected'].includes(status)?now():row.decidedAt||''});if(status==='ready')notify(d,user,row,'طلبكم جاهز للاستلام.');if(status==='completed')notify(d,user,row,'تم تسليم الطلب.');audit(d,user,'decideRequest','inventoryRequests292',row.id,before,row,note||status);return row;}
function notify(d,user,request,message,stamp=''){d.v12.notifications=Array.isArray(d.v12.notifications)?d.v12.notifications:[];const record={id:id('INV-NOT'),type:'inventory',title:'الكتب والمخزون',message,studentId:String(request.studentId||''),requestId:String(request.id||''),recipients:[],createdAt:stamp||now(),createdBy:String(user?.id||''),priority:'normal',status:'unread'};d.v12.notifications.push(record);return record;}
function hasBookInvoice(d,studentId,bookId){return rows(d,'invoices').filter(active).some(invoice=>same(invoice.studentId,studentId)&&(invoice.items||[]).some(line=>line.type==='book'&&same(line.bookId,bookId)&&Number(line.quantity||0)>0));}
function finance(){if(typeof module==='object'&&module.exports)try{return require('./finance-core.js');}catch(_){return null;}return globalThis.SchoolFinanceCore;}
function invoiceItemMatches708(line,itemType,itemId,d){return itemType==='book'?line.type==='book'&&same(line.bookId,itemId):line.type==='inventory'&&same(line.itemId,itemId)||line.type==='fee'&&line.uniform571?.stockManaged708===true&&same(line.uniform571.policyId,d?uniformEntitlementId734(d,itemId):itemId);}
function invoiceForItem(d,studentId,itemType,itemId,invoiceId='',yearId=d.settings?.academicYearId){return rows(d,'invoices').filter(active).find(invoice=>!invoice.cancelled&&!['pending','rejected'].includes(invoice.approvalStatus)&&(!invoiceId||same(invoice.id,invoiceId))&&same(invoice.studentId,studentId)&&same(invoice.yearId??yearId,yearId)&&(invoice.items||[]).some(line=>invoiceItemMatches708(line,itemType,itemId,d)&&Number(line.quantity)>0));}
function createItemInvoice(d,user,input,financeCore){
 if(input&&Object.hasOwn(input,'accountingVersion737')&&input.accountingVersion737!==737)throw Error('إصدار التكامل المحاسبي لفاتورة المخزون غير صالح.');
 if(rows(d,'schoolSupplies').some(r=>same(r.id,input?.itemId)&&r.type==='service'))throw Error('الصنف الخدمي لا يحتاج حجز مخزون؛ أصدر فاتورته من فاتورة الخدمات في المالية.');
 if(input?.itemType!=='book'&&rows(d,'schoolSupplies').some(r=>same(r.id,input?.itemId)&&r.uniformPolicyId734))throw Error('هذا الطقم مرتبط برسوم صف؛ أصدر بند رسوم السياسة ثم اختر مقاس الطقم عند التسليم.');
 requirePermission(d,user,'add',input?.warehouseId);init(d);const erpCore=erp();if(erpCore?.can&&!erpCore.can(d,user,'finance','add'))throw Error('إنشاء فاتورة بيع مخزون يحتاج صلاحية مالية.');const resolved=item(d,input?.itemType,input?.itemId),student=d.students.find(row=>same(row.id,input?.studentId)),warehouse=d.schoolWarehouses.find(row=>same(row.id,input?.warehouseId));if(!active(student)||!active(warehouse))throw Error('اختر الطالب والمخزن الفعالين.');const quantity=Number(input?.quantity??1),rawPrice=Number(input?.unitPrice??resolved.row.salePrice??resolved.row.price??0),rawDiscount=Number(input?.discount??0);
 const unitPrice=round(rawPrice),discount=round(rawDiscount),gross=round(quantity*unitPrice),total=round(gross-discount);
 if(!Number.isSafeInteger(quantity)||quantity<1||!Number.isFinite(rawPrice)||!Number.isFinite(rawDiscount)||rawPrice<0||rawDiscount<0||discount>gross||total<=0||!Number.isSafeInteger(Math.round(gross*100)))throw Error('كمية أو سعر أو خصم فاتورة الصنف غير صالح.');
 const invoiceId=String(input?.id||id('INV-ITEM')),prior=d.invoices.find(row=>same(row.id,invoiceId));
 if(prior){
  const line=prior.items?.[0];
  if(input.accountingVersion737!=null&&prior.accountingVersion737!==input.accountingVersion737||(prior.items?.[0]?.batchReceipt697||'')!==(input.batchReceipt697||'')||!active(prior)||prior.source!=='inventory292'||!same(prior.createdBy,user.id)||!same(prior.studentId,student.id)||prior.items?.length!==1||!same(line.itemId,resolved.id)||line.itemType!==resolved.type||!same(line.warehouseId,warehouse.id)||line.quantity!==quantity||line.unitPrice!==unitPrice||prior.discount!==discount||['number','date','classId','branchId','yearId','currency'].some(key=>input?.[key]!=null&&!same(prior[key],input[key])))throw Error('معرف فاتورة الصنف مستخدم ببيانات مختلفة. راجع الفاتورة الأصلية.');
  return prior;
 }
 assertStockTarget735(resolved.row);
 if(available(d,resolved.type,resolved.id,warehouse.id)<quantity)throw Error('الرصيد المتاح لا يكفي لحجز فاتورة البيع.');
 const number=String(input?.number||'INV-I-'+String(d.invoices.length+1).padStart(6,'0'));if(d.invoices.some(row=>active(row)&&normalize(row.number)===normalize(number)))throw Error('رقم فاتورة البيع مستخدم مسبقاً.');const stamp=now(),line=resolved.type==='book'?{type:'book',bookId:resolved.id,itemType:'book',itemId:resolved.id,name:resolved.name,warehouseId:String(warehouse.id),quantity,unitPrice,revenueAccountId:'4102-BOOKS'}:{type:'inventory',itemType:'supply',itemId:resolved.id,name:resolved.name,warehouseId:String(warehouse.id),quantity,unitPrice,revenueAccountId:'4102-BOOKS'},invoice={id:invoiceId,number,date:day(input?.date||stamp),studentId:String(student.id),studentName:String(student.name||student.fullName||''),classId:String(input?.classId||student.classId||''),branchId:String(input?.branchId||student.branchId||warehouse.branchId||''),yearId:String(input?.yearId||d.settings.academicYearId||''),items:[line],amount:gross,discount,total,paid:0,currency:String(input?.currency||d.settings.baseCurrency||'YER'),status:'posted',source:'inventory292',...(input.accountingVersion737===737?{accountingVersion737:737}:{}),description:'بيع '+resolved.name,createdAt:stamp,createdBy:String(user?.id||''),updatedAt:stamp,active:true};assertOpenYear(d,invoice.yearId);
 if(invoice.accountingVersion737===737&&resolved.type==='book'){Object.assign(line,erpCore.bookCostSnapshot(d,resolved.row,invoice.date),{bookCost737:erpCore.bookCostSnapshot737(d,resolved.id,warehouse.id,invoice.date)});}
 const produced=resolved.type==='supply'?rows(d,'inventoryMovements292').filter(r=>r.sourceType==='uniformBatch697'&&active(r)&&same(r.itemId,resolved.id)&&same(r.warehouseId,warehouse.id)):[];
 if(produced.length&&!input.batchReceipt697){
  const lotIds=new Set(produced.map(r=>r.id));
  const sold=rows(d,'invoices').filter(r=>active(r)&&!r.cancelled).reduce((n,r)=>n+(r.items||[]).filter(l=>lotIds.has(l.batchReceipt697)).reduce((sum,l)=>sum+l.quantity,0),0);
  const unsold=produced.reduce((n,r)=>n+r.quantity,0)-sold;
  if(quantity>available(d,resolved.type,resolved.id,warehouse.id)-unsold)throw Error('اختر دفعة التصنيع لاحتساب تكلفة مبيعات الزي.');
 }
 if(input.batchReceipt697){
  const lot=rows(d,'inventoryMovements292').find(r=>same(r.id,input.batchReceipt697)&&r.sourceType==='uniformBatch697'&&active(r));
  if(!lot||!same(lot.itemId,resolved.id)||!same(lot.warehouseId,warehouse.id)||resolved.type!=='supply')throw Error('دفعة التصنيع لا تطابق الصنف أو المخزن.');
  const billed=rows(d,'invoices').filter(r=>active(r)&&!r.cancelled).reduce((sum,r)=>sum+(r.items||[]).filter(l=>same(l.batchReceipt697,lot.id)).reduce((n,l)=>n+l.quantity,0),0);
  if(billed+quantity>lot.quantity)throw Error('الكمية تتجاوز المتبقي للبيع من الدفعة.');
  line.batchReceipt697=lot.id;
 }
 // These synchronous operations append a new invoice, reservation, journal and witnesses.
 // Retain lengths so failing a sale does not copy every historical invoice and journal.
 const checkpoints=[[d,'invoices'],[d,'inventoryReservations292'],[d.v12,'journalEntries'],[d.v12,'journalLines'],[d.v12,'operationLedger']].map(([owner,key])=>({owner,key,prior:owner[key],length:owner[key]?.length}));
 try{d.invoices.push(invoice);reserveStock(d,user,{naturalKey:'invoice|'+invoice.id+'|'+resolved.type+'|'+resolved.id,itemType:resolved.type,itemId:resolved.id,warehouseId:warehouse.id,quantity,studentId:student.id,sourceId:invoice.id,purpose:'فاتورة بيع مخزون',yearId:invoice.yearId,branchId:invoice.branchId});const service=financeCore||finance();if(!service?.postInvoiceJournal)throw Error('خدمة قيد فاتورة المخزون غير جاهزة.');service.postInvoiceJournal(d,user,invoice);audit(d,user,'createInvoice','invoices',invoice.id,null,invoice,'فاتورة بيع مخزون منفصلة عن التسليم');return invoice;}catch(error){for(const {owner,key,prior,length} of checkpoints){
  if(prior===undefined)delete owner[key];else{owner[key]=prior;if(Array.isArray(prior))prior.length=length;}
 }throw error;}
}
// Keep rollback bounded to appended collections and the existing rows this
// synchronous delivery can mutate. Historical row payloads are not cloned.
function deliveryRollback495(d,touched){
 const arrays=[...['inventoryMovements292','bookDistributions','inventoryReservations292','studentItemDeliveries292','inventoryRequests292','schoolAssets'].map(key=>[d,key]),...['operationLedger','notifications','journalEntries','journalLines','accounts','ledger250'].map(key=>[d.v12,key]),...(d.v12.ledger250?[[d.v12.ledger250,'analytics']]:[])].map(([owner,key])=>({owner,key,exists:Object.hasOwn(owner,key),value:owner[key],items:Array.isArray(owner[key])?owner[key].slice():null}));
 const records=new Map(touched.filter(Boolean).map(row=>[row,clone(row)]));
 return ()=>{for(const [row,prior]of records){for(const key of Object.keys(row))if(!Object.hasOwn(prior,key))delete row[key];Object.assign(row,prior);}for(const saved of arrays){if(!saved.exists)delete saved.owner[saved.key];else{if(saved.items){saved.value.length=0;for(const row of saved.items)Array.prototype.push.call(saved.value,row);}saved.owner[saved.key]=saved.value;}}erp()?.invalidateStock?.();};
}
function bookAccountingReady495(d){
 const A=typeof module==='object'&&module.exports?require('./accounting-v56-core.js'):globalThis.SchoolAccountingV56Core;if(typeof A?.init!=='function')throw Error('محرك القيود المحاسبية غير جاهز؛ أعد فتح الشاشة.');
 const funds=clone(rows(d,'financialAccounts')),probe={settings:{},financialAccounts:clone(funds),v12:{accounts:clone(rows(d.v12,'accounts')),journalLines:[],ledger250:{analytics:[]}}};A.init(probe);
 // Account definitions and fund links are authoritative financial data.
 // Complete their existing initializer/repair before combining them with a gift.
 if(probe.v12.accountConsolidationLog?.length||JSON.stringify(probe.v12.accounts)!==JSON.stringify(rows(d.v12,'accounts'))||JSON.stringify(probe.financialAccounts)!==JSON.stringify(funds)){const error=Error('الدليل المحاسبي أو ربط الصندوق يحتاج مراجعة؛ أكمل إصلاح الدليل من شاشة المالية ثم أعد تسليم الكتاب. لم يتغير السند أو المخزون.');error.code='BOOK_ACCOUNTING_REPAIR_REQUIRED495';throw error;}
}
function distributeBook495(d,user,yearId,input){
 const E=erp();if(typeof E?.distribute!=='function')throw Error('محرك تسليم الكتب غير جاهز؛ أعد فتح الشاشة.');
 if(input.freeDelivery===true)bookAccountingReady495(d);
 // The selected delivery year is a read context, not a change to school settings.
 const work={...d,settings:{...d.settings,academicYearId:yearId},v12:{...d.v12,accounts:rows(d.v12,'accounts').slice(),ledger250:{...d.v12.ledger250,analytics:rows(d.v12.ledger250||{},'analytics')}}},result=E.distribute(work,user,input);
 // Keep harmless A.init scaffolding local to this replay context. Only the
 // actual book decision and journal collections become delivery effects.
 d.bookDistributions=work.bookDistributions;for(const key of ['journalEntries','journalLines'])if(Object.hasOwn(work.v12,key))d.v12[key]=work.v12[key];return result;
}
function assertUniformReceiptScope708(d,user,input){
 const product=rows(d,'schoolSupplies').find(r=>same(r.id,input.itemId));
 if(input.itemType!=='supply'||product?.type!=='uniform')return;
 const R=roleCore495(),student=rows(d,'students').find(r=>same(r.id,input.studentId)),warehouse=rows(d,'schoolWarehouses').find(r=>same(r.id,input.warehouseId)),invoice=input.invoiceId&&rows(d,'invoices').find(r=>same(r.id,input.invoiceId));
 for(const source of [student,warehouse,product])if(!source||!R.recordAllowed(d,user,source,{module:'inventory',dataType:'financial'}))throw Error('الطالب أو صنف الزي أو المخزن خارج نطاق حسابك.');
 if(warehouse&&product.warehouseId&&!same(product.warehouseId,warehouse.id))throw Error('مخزن التسليم لا يطابق المخزن المحدد للصنف.');
 if(invoice&&!R.recordAllowed(d,user,invoice,{module:'finance',dataType:'financial'}))throw Error('فاتورة الزي خارج نطاق حسابك.');
}
function deliverStudentItem(d,user,input){
 const quantity=Number(input?.quantity??1),normalBook=input?.itemType==='book'&&String(input?.deliveryType||'normal')==='normal';
 if(normalBook&&quantity!==1)throw Error('تسليم الكتاب العادي نسخة واحدة لكل طالب وكتاب وسنة؛ اجعل الكمية 1.');
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>1000000)throw Error('كمية التسليم عدد صحيح موجب حتى مليون.');
 requirePermission(d,user,'edit',input?.warehouseId);init(d);assertUniformReceiptScope708(d,user,input);
 const resolved=item(d,input?.itemType,input?.itemId),student=d.students.find(row=>same(row.id,input?.studentId));if(!active(student))throw Error('الطالب غير موجود أو غير فعال.');
 const replacement=String(input?.deliveryType||'normal')!=='normal',reason=String(input?.reason||'').trim(),yearId=String(input?.yearId||d.settings.academicYearId||'');assertOpenYear(d,yearId);
 if(replacement&&reason.length<5)throw Error('بدل الفاقد أو التالف يحتاج سبباً موثقاً.');
 if((normalBook||resolved.type==='supply'&&!replacement)&&Number(input?.chargeAmount||0)!==0)throw Error('قيمة الكتاب العادي تثبت في فاتورته؛ مبلغ سند التسليم يجب أن يكون صفرًا.');
 const sameId=input?.id&&d.studentItemDeliveries292.find(row=>same(row.id,input.id));
 if(sameId){if((sameId.itemType==='supply'&&(!same(sameId.invoiceId||'',input.invoiceId||'')||sameId.freeDelivery!==(input.freeDelivery===true)||String(sameId.reason||'')!==reason))||!active(sameId)||sameId.status!=='delivered'||!['studentId','itemType','itemId','warehouseId'].every(k=>same(sameId[k],input[k]))||Number(sameId.quantity)!==quantity||!same(sameId.yearId,yearId)||input.invoiceId&&!same(sameId.invoiceId,input.invoiceId)||sameId.deliveryType!==String(input.deliveryType||'normal'))throw Error('معرف سند التسليم مستخدم بمحتوى مختلف أو تم إرجاعه.');return sameId;}
 const duplicate=resolved.type==='book'&&d.studentItemDeliveries292.find(row=>active(row)&&row.status==='delivered'&&!row.returnedAt&&same(row.yearId,yearId)&&same(row.studentId,student.id)&&same(row.itemType,resolved.type)&&same(row.itemId,resolved.id)&&!replacement);if(duplicate)return duplicate;
 const uniform=resolved.type==='supply'&&resolved.row.type==='uniform';
 if(uniform&&replacement)throw Error('أرجع سند الزي الأصلي قبل الاستبدال، ثم اختر الفاتورة نفسها للتسليم الجديد.');
 if(uniform&&input.freeDelivery===true){
  if(!permission(d,user,'approve',input.warehouseId)||input.invoiceId||input.requestId)throw Error('التوزيع المجاني يحتاج صلاحية اعتماد المخزن وسندًا مستقلًا عن فاتورة الطالب.');
  const policyItem=rows(d,'schoolSupplies').find(r=>same(r.id,uniformEntitlementId734(d,resolved.id))),cls=rows(d,'classes').find(r=>same(r.id,input.classId||student.classId)),U=typeof module==='object'&&module.exports?require('./school-uniform555-core.js'):globalThis.SchoolUniform555;
  if(!cls||!erp().enrolled(d,cls.id).some(r=>same(r.id,student.id))||!same(yearId,d.settings.academicYearId)||policyItem?.uniformGradeId571&&!U.classMatchesGrade583(d,cls,policyItem.uniformGradeId571))throw Error('اختر طالبًا مسجلًا في السنة وفي الصف المخصص لهذا الزي.');
  if(rows(d,'invoices').some(inv=>active(inv)&&!inv.cancelled&&same(inv.studentId,student.id)&&same(inv.yearId,yearId)&&rows(inv,'items').some(l=>invoiceItemMatches708(l,'supply',resolved.id,d))))throw Error('لهذا الطالب فاتورة لنفس الزي؛ اختر التسليم على الفاتورة.');
 }
 const linkedInvoice=normalBook?rows(d,'invoices').filter(active).find(invoice=>(!input?.invoiceId||same(invoice.id,input.invoiceId))&&same(invoice.studentId,student.id)&&same(invoice.yearId??yearId,yearId)&&(invoice.items||[]).some(line=>line.type==='book'&&same(line.bookId,resolved.id)&&Number(line.quantity)>0)):!replacement&&!input?.freeDelivery?invoiceForItem(d,student.id,resolved.type,resolved.id,input?.invoiceId,yearId):null;
 if(uniform&&linkedInvoice?.classId&&input.classId&&!same(linkedInvoice.classId,input.classId))throw Error('فصل الطالب يجب أن يطابق فاتورة الزي.');
 if(linkedInvoice)assertUniformReceiptScope708(d,user,{...input,invoiceId:linkedInvoice.id});
 if(input?.invoiceId&&!replacement&&!input?.freeDelivery&&!linkedInvoice)throw Error('الفاتورة المحددة لا تخص الطالب والصنف والسنة المختارة.');
 if(!replacement&&!input?.freeDelivery&&!linkedInvoice)throw Error('اربط الصنف بفاتورة الطالب أو فعّل التسليم المجاني بسبب.');if(input?.freeDelivery&&reason.length<5)throw Error('التسليم المجاني يحتاج سبباً موثقاً.');
 if(resolved.type==='supply'&&linkedInvoice){const billed=(linkedInvoice.items||[]).filter(line=>invoiceItemMatches708(line,'supply',resolved.id,d)&&(!line.warehouseId||same(line.warehouseId,input.warehouseId))).reduce((n,line)=>n+Number(line.quantity||0),0);const delivered=rows(d,'studentItemDeliveries292').filter(r=>active(r)&&r.status==='delivered'&&!r.returnedAt&&same(r.invoiceId,linkedInvoice.id)&&same(r.itemType,resolved.type)&&same(r.uniformPolicyId734||r.itemId,uniformEntitlementId734(d,resolved.id))).reduce((n,r)=>n+Number(r.quantity),0);if(quantity+delivered>billed)throw Error('كمية التسليم تتجاوز كمية الزي في فاتورة الطالب أو لا تطابق المخزن.');}
 assertStockTarget735(resolved.row);
 const linkedReservation=linkedInvoice&&d.inventoryReservations292.find(row=>active(row)&&same(row.sourceId,linkedInvoice.id)&&same(row.itemType,resolved.type)&&same(row.itemId,resolved.id)&&same(row.warehouseId,input?.warehouseId)),ownReserved=Math.max(0,Number(linkedReservation?.quantity||0)-Number(linkedReservation?.consumedQuantity||0));
 if(available(d,resolved.type,resolved.id,input?.warehouseId)+ownReserved<quantity)throw Error('الرصيد المتاح للصنف «'+resolved.name+'» في المخزن المحدد هو '+(available(d,resolved.type,resolved.id,input?.warehouseId)+ownReserved)+'؛ لا يكفي للتسليم. راجع استلام فاتورة الشراء واختر المقاس المرتبط بسياسة الزي.');
 const request=input?.requestId?d.inventoryRequests292.find(row=>same(row.id,input.requestId)):null;
 if(normalBook&&input?.requestId&&(!active(request)||!['approved','ready'].includes(request.status)||!same(request.studentId,student.id)||!same(request.itemType,'book')||!same(request.itemId,resolved.id)||request.yearId&&!same(request.yearId,yearId)||request.warehouseId&&!same(request.warehouseId,input.warehouseId)||Number(request.quantity)!==1))throw Error('طلب الكتاب لا يطابق الطالب والكتاب والكمية والسنة أو لم يعتمد بعد.');
 const deliveryId=String(input?.id||id('DELIVERY'));if(d.studentItemDeliveries292.some(row=>same(row.id,deliveryId)))throw Error('معرف سند التسليم مستخدم مسبقًا؛ لا يمكن استبدال تاريخه.');
 let stamp=now();const record={id:deliveryId,receiptNumber:String(input?.receiptNumber||'DLV-'+String(d.studentItemDeliveries292.length+1).padStart(6,'0')),studentId:String(student.id),studentName:String(student.name||student.fullName||''),classId:String(input?.classId||student.classId||''),itemType:resolved.type,itemId:resolved.id,itemName:resolved.name,warehouseId:String(input?.warehouseId),quantity,size:String(input?.size||resolved.row.size||''),color:String(input?.color||resolved.row.color||''),deliveryType:String(input?.deliveryType||'normal'),freeDelivery:input?.freeDelivery===true,reason,chargeAmount:round(input?.chargeAmount),invoiceId:String(linkedInvoice?.id||input?.invoiceId||''),requestId:String(input?.requestId||''),yearId,branchId:String(input?.branchId||student.branchId||''),status:'delivered',deliveredAt:stamp,deliveredBy:String(user?.id||''),deliveredByName:String(user?.name||user?.username||''),active:true};
 if(uniform&&resolved.row.uniformPolicyId734)record.uniformPolicyId734=String(resolved.row.uniformPolicyId734);
 const stockCost708=resolved.type==='supply'&&resolved.row.type==='uniform'?uniformStockCost708(d,resolved.id,record.warehouseId,quantity,'finished'):null;
 if(uniform&&input.freeDelivery===true){
  if(!stockCost708)throw Error('التوزيع المجاني يحتاج رصيد زي مستلمًا بتكلفة محاسبية معتمدة.');
  record.freeExpense710=true;
 }
 if(stockCost708)record.uniformAccounting708=stockCost708;
 const priorDistribution=normalBook?d.bookDistributions.find(row=>same(row.yearId,yearId)&&same(row.classId,record.classId)&&same(row.studentId,student.id)&&same(row.bookId,resolved.id)):null;
 if(normalBook&&priorDistribution?.received===true)throw Error('تم تسليم الكتاب للطالب مسبقًا؛ راجع سند التسليم الأصلي.');
 const rollback=deliveryRollback495(d,[priorDistribution,linkedReservation,request]);
 try{
  if(normalBook){
   const distribution=distributeBook495(d,user,yearId,{id:priorDistribution?.id||'BOOK-'+yearId+'-'+record.classId+'-'+student.id+'-'+resolved.id,classId:record.classId,studentId:student.id,bookId:resolved.id,warehouseId:record.warehouseId,received:true,freeDelivery:input?.freeDelivery===true,freeReason:reason});
   stamp=distribution.decisionAt392||distribution.updatedAt;record.deliveredAt=stamp;record.freeDelivery=distribution.freeDelivery===true;
  }else postMovement(d,user,{naturalKey:'DELIVERY|'+deliveryId,itemType:resolved.type,itemId:resolved.id,warehouseId:record.warehouseId,yearId,branchId:record.branchId,movementType:'delivery',quantity,sourceType:'studentItemDelivery292',sourceId:deliveryId,reference:record.receiptNumber,reason:reason||'تسليم طالب',unitCost:stockCost708?stockCost708.totalCost/quantity:0},{accounting708:stockCost708,total697:stockCost708?.totalCost});
  if(stockCost708)stockJournal708(d,user,record.freeExpense710?'gift':'delivery',deliveryId,record,stockCost708);
  if(linkedReservation){const beforeReservation=clone(linkedReservation);linkedReservation.consumedQuantity=Number(linkedReservation.consumedQuantity||0)+quantity;linkedReservation.status=linkedReservation.consumedQuantity>=Number(linkedReservation.quantity)?'consumed':'active';linkedReservation.updatedAt=stamp;audit(d,user,'consume','inventoryReservations292',linkedReservation.id,beforeReservation,linkedReservation,'تحويل الحجز إلى تسليم فعلي',normalBook?stamp:'');}
  d.studentItemDeliveries292.push(record);
  if(request){const requestBefore=clone(request);Object.assign(request,{status:'completed',completedAt:stamp,completedBy:String(user?.id||'')});audit(d,user,'completeRequest','inventoryRequests292',request.id,requestBefore,request,'اكتمل الطلب بسند تسليم',normalBook?stamp:'');}
  notify(d,user,record,'تم تسليم '+resolved.name+' للطالب '+record.studentName+'.',normalBook?stamp:'');audit(d,user,'deliver','studentItemDeliveries292',record.id,null,record,reason||'تسليم طالب',normalBook?stamp:'');return record;
 }catch(error){rollback();throw error;}
}
function returnStudentItem(d,user,deliveryId,input={}){
 const row=d.studentItemDeliveries292.find(record=>same(record.id,deliveryId));if(!row||row.status!=='delivered'||row.returnedAt)throw Error('سند التسليم غير متاح للمرتجع.');requirePermission(d,user,'edit',row.warehouseId);assertUniformReceiptScope708(d,user,row);
 const reason=String(input?.reason||'').trim();if(reason.length<5)throw Error('مرتجع الطالب يحتاج سبباً موثقاً.');assertOpenYear(d,row.yearId);
 const normalBook=row.itemType==='book'&&row.deliveryType==='normal',distribution=normalBook?d.bookDistributions.find(record=>same(record.yearId,row.yearId)&&same(record.classId,row.classId)&&same(record.studentId,row.studentId)&&same(record.bookId,row.itemId)&&same(record.warehouseId,row.warehouseId)&&record.received===true):null;
 if(normalBook&&(!distribution||Number(row.quantity)!==1))throw Error('سند الكتاب لا يطابق نسخة مسلمة في السنة والفصل والمخزن المحددين.');
 const reservation=row.invoiceId?d.inventoryReservations292.find(record=>same(record.sourceId,row.invoiceId)&&same(record.itemType,row.itemType)&&same(record.itemId,row.itemId)&&same(record.warehouseId,row.warehouseId)):null,before=clone(row),rollback=deliveryRollback495(d,[row,distribution,reservation]);
 try{
  let stamp=now();if(normalBook){const returned=distributeBook495(d,user,row.yearId,{id:distribution.id,classId:row.classId,studentId:row.studentId,bookId:row.itemId,warehouseId:row.warehouseId,received:false,freeDelivery:distribution.freeDelivery===true,freeReason:distribution.freeReason});stamp=returned.decisionAt392||returned.updatedAt;}
  else postMovement(d,user,{naturalKey:'RETURN|'+row.id,itemType:row.itemType,itemId:row.itemId,warehouseId:row.warehouseId,yearId:row.yearId,branchId:row.branchId,movementType:'return-in',quantity:row.quantity,sourceType:'studentItemDelivery292',sourceId:row.id,reference:row.receiptNumber,reason,unitCost:row.uniformAccounting708?row.uniformAccounting708.totalCost/row.quantity:0},{accounting708:row.uniformAccounting708,total697:row.uniformAccounting708?.totalCost,policyHistory735:true});
  if(row.uniformAccounting708)stockJournal708(d,user,row.freeExpense710?'giftReturn':'return',row.id,{...row,createdAt:stamp},row.uniformAccounting708);
  if(reservation){const reservationBefore=clone(reservation);reservation.consumedQuantity=Math.max(0,Number(reservation.consumedQuantity||0)-Number(row.quantity||0));reservation.status=reservation.consumedQuantity>=Number(reservation.quantity||0)?'consumed':'active';reservation.updatedAt=stamp;audit(d,user,'restoreReservation','inventoryReservations292',reservation.id,reservationBefore,reservation,reason,normalBook?stamp:'');}
  Object.assign(row,{status:'returned',returnedAt:stamp,returnedBy:String(user?.id||''),returnReason:reason});audit(d,user,'return','studentItemDeliveries292',row.id,before,row,reason,normalBook?stamp:'');return row;
 }catch(error){rollback();throw error;}
}
// One synchronous read only. Never share these values with a later render or a posting.
function stockReader758(d){
 init(d);
 const legacy=new Map(),moves=new Map(),held=new Map(),stores=new Map();
 const str=v=>String(v??''),key=(type,id,wh)=>JSON.stringify([str(type),str(id),str(wh)]);
 const add=(map,k,value)=>map.set(k,(map.get(k)??0)+value);
 for(const item of d.schoolSupplies)if(item&&!stores.has(str(item.id)))stores.set(str(item.id),item.warehouseId);
 for(const row of rows(d,'supplyMovements'))if(active(row)){
  const id=row.itemId||row.supplyId,wh=row.warehouseId||row.storeId||stores.get(str(id));
  add(legacy,key('supply',id,wh),Number(row.signedQuantity??row.quantity??0));
 }
 for(const row of d.stockTransfers)if(active(row)&&same(row.itemType,'supply')){
  const id=row.itemId||row.supplyId;
  add(legacy,key('supply',id,row.fromId),transferEffect(row,row.fromId));
  if(!same(row.fromId,row.toId))add(legacy,key('supply',id,row.toId),transferEffect(row,row.toId));
 }
 for(const row of d.inventoryMovements292)if(active(row)&&row.status==='posted'&&same(row.itemType,'supply')){
  add(moves,key('supply',row.itemId,row.warehouseId),Number(row.signedQuantity||0));
 }
 for(const row of d.inventoryReservations292)if(active(row)&&['active','approved'].includes(row.status)){
  const k=key(row.itemType,row.itemId,row.warehouseId);
  held.set(k,(held.get(k)??0)+Number(row.quantity||0)-Number(row.consumedQuantity||0));
 }
 // ERP maintains a physical book snapshot until the next microtask. Reset once per read.
 const core=erp();core?.invalidateStock?.();
 function quantity(type,id,wh){
  if(type==='book')return core?.physicalStock?round(core.physicalStock(d,id,wh)):balance(d,type,id,wh);
  const k=key('supply',id,wh);
  return round(round(legacy.get(k))+round(moves.get(k)));
 }
 const reservedQty=(type,id,wh)=>round(held.get(key(type,id,wh)));
 return {balance:quantity,reserved:reservedQty,available:(type,id,wh)=>round(quantity(type,id,wh)-reservedQty(type,id,wh))};
}
function forecast(d,filter={},read=stockReader758(d)){
 init(d);const warehouses=filter.warehouseId?[d.schoolWarehouses.find(row=>same(row.id,filter.warehouseId))].filter(Boolean):d.schoolWarehouses.filter(active),enrollments=d.enrollments.filter(active).filter(row=>!filter.yearId||same(row.yearId,filter.yearId)),students=d.students.filter(active),result=[];
 const counts=list=>{const byClass=new Map();for(const row of list){const key=String(row.classId??'');byClass.set(key,(byClass.get(key)||0)+1);}return byClass;};
 const enrolled=counts(enrollments),registered=counts(students);
 for(const entry of catalog(d)){let need=0;if(entry.itemType==='book')need=enrolled.get(String(entry.classId??''))||registered.get(String(entry.classId??''))||0;else need=Math.max(0,Math.trunc(Number(entry.source.plannedQuantity||0)));const onHand=round(warehouses.reduce((sum,warehouse)=>sum+read.available(entry.itemType,entry.itemId,warehouse.id),0)),reorder=Math.max(entry.reorderLevel,need-onHand);result.push({...entry,need,onHand,shortage:Math.max(0,need-onHand),suggestedPurchase:Math.max(0,reorder)});}return result.sort((a,b)=>b.shortage-a.shortage||a.name.localeCompare(b.name,'ar'));
}
function valuation(d,filter={},user={}){
 const hidden={hidden:true,items:[],total:0};
 if(!permission(d,user,'viewCost'))return hidden;
 const availableWarehouses=d.schoolWarehouses.filter(warehouse=>active(warehouse)&&
  (!filter.warehouseId||same(warehouse.id,filter.warehouseId))&&(!filter.branchId||same(warehouse.branchId,filter.branchId))&&
  (!user.branchId||user.isFullAdmin===true||same(user.branchId,warehouse.branchId))&&
  permission(d,user,'view',warehouse.id)&&permission(d,user,'viewCost',warehouse.id));
 if(!availableWarehouses.length)return hidden;
 const selected=availableWarehouses,warehouseIds=new Set(selected.map(row=>String(row.id))),method=policy(d).costingMethod;
 const unrestricted=!filter.warehouseId&&!filter.branchId&&admin(user)&&(!user.branchId||user.isFullAdmin===true)&&selected.length===d.schoolWarehouses.filter(active).length;
 const includesWarehouse=id=>warehouseIds.has(String(id))||unrestricted&&(id==null||id==='');
 const items=catalog(d,{includePolicyHistory:true}).filter(entry=>!entry.source.warehouseId||warehouseIds.has(String(entry.source.warehouseId))).map(entry=>{const quantity=round(selected.reduce((sum,warehouse)=>sum+balance(d,entry.itemType,entry.itemId,warehouse.id),0)),lots=[];if(entry.itemType==='book')for(const purchase of d.bookPurchases.filter(active))if(purchase.inventorySource!=='goodsReceipt'&&includesWarehouse(purchase.warehouseId))for(const line of purchase.lines||[])if(same(line.bookId,entry.itemId)&&Number(line.unitCost)>=0)lots.push({quantity:Number(line.quantity||0),cost:Number(line.unitCost||0),date:String(purchase.date||purchase.createdAt||'')});for(const movement of d.inventoryMovements292.filter(active))if(same(movement.itemType,entry.itemType)&&same(movement.itemId,entry.itemId)&&movement.direction>0&&Number(movement.unitCost)>=0&&includesWarehouse(movement.warehouseId))lots.push({quantity:Number(movement.quantity||0),cost:Number(movement.unitCost||0),date:String(movement.createdAt||movement.date||''),exactTotal:movement.receipt697?movement.totalCost:null});lots.sort((a,b)=>a.date.localeCompare(b.date));const units=lots.reduce((sum,row)=>sum+row.quantity,0),fallback=round(entry.source.lastPurchasePrice??entry.source.unitCost??entry.source.cost??0);let value=0,unitCost=fallback;if(quantity>0&&lots.length){if(method==='fifo'){let consumed=Math.max(0,units-quantity);for(const lot of lots){const skipped=Math.min(consumed,lot.quantity),remaining=lot.quantity-skipped;consumed-=skipped;value+=remaining*lot.cost;}if(units<quantity)value+=(quantity-units)*(lots.at(-1)?.cost??fallback);value=round(value);unitCost=round(value/quantity);}else{unitCost=units?round(lots.reduce((sum,row)=>sum+row.quantity*row.cost,0)/units):fallback;value=lots.some(l=>l.exactTotal!=null)?round(quantity*lots.reduce((n,l)=>n+(l.exactTotal??l.quantity*l.cost),0)/units):round(quantity*unitCost);}}
 if(entry.itemType==='supply'&&selected.some(w=>trackedStock708(d,entry.itemId,w.id))){
  if(selected.length===1){const q=balance(d,'supply',entry.itemId,selected[0].id);value=q>0?uniformStockCost708(d,entry.itemId,selected[0].id,q,entry.source.type==='uniform'?'finished':'raw').totalCost:0;}
  else value=round(selected.reduce((n,w)=>{const one=valuation({...d,schoolBooks:[],schoolSupplies:[entry.source]},{warehouseId:w.id},user);return n+(one.items[0]?.value||0);},0));
  unitCost=quantity>0?round(value/quantity):0;
 }
 return {...entry,quantity,unitCost,value:quantity>0?value:0,costingMethod:method};});return {hidden:false,costingMethod:method,items,total:round(items.reduce((sum,row)=>sum+row.value,0))};
}
function itemCard(d,itemType,itemId,warehouseId=''){const resolved=item(d,itemType,itemId),list=[];for(const row of d.inventoryMovements292)if(same(row.itemType,resolved.type)&&same(row.itemId,resolved.id)&&(!warehouseId||same(row.warehouseId,warehouseId)))list.push({...row,source:'inventoryMovements292'});if(resolved.type==='book'){for(const p of d.bookPurchases.filter(active))if(p.inventorySource!=='goodsReceipt')for(const line of p.lines||[])if(same(line.bookId,resolved.id)&&(!warehouseId||same(p.warehouseId,warehouseId)))list.push({id:'PUR|'+p.id,itemType:'book',itemId:resolved.id,warehouseId:p.warehouseId,movementType:'receipt',signedQuantity:Number(line.quantity||0),quantity:Number(line.quantity||0),unitCost:Number(line.unitCost||0),reference:p.number,createdAt:p.date||p.createdAt,source:'bookPurchases'});for(const delivery of d.bookDistributions)if(delivery.received===true&&same(delivery.bookId,resolved.id)&&(!warehouseId||same(delivery.warehouseId,warehouseId)))list.push({id:'BD|'+delivery.id,itemType:'book',itemId:resolved.id,warehouseId:delivery.warehouseId,movementType:'delivery',signedQuantity:-1,quantity:1,reference:delivery.id,createdAt:delivery.receivedAt||delivery.updatedAt,source:'bookDistributions'});}return list.sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));}
function inScope(row,filter={}){if(filter.yearId&&row.yearId&&!same(row.yearId,filter.yearId))return false;if(filter.branchId&&row.branchId&&!same(row.branchId,filter.branchId))return false;if(filter.warehouseId){
 const locations=[row.warehouseId,row.fromId,row.toId].filter(id=>id!=null&&id!=='');
 if(locations.length&&!locations.some(id=>same(id,filter.warehouseId)))return false;
 }return true;}
function dashboard(d,filter={},projectedForecast){init(d);const items=catalog(d,{includePolicyHistory:true}),warehouses=d.schoolWarehouses.filter(active).filter(row=>!filter.branchId||!row.branchId||same(row.branchId,filter.branchId)),low=(projectedForecast||forecast(d,filter)).filter(row=>row.onHand<=row.reorderLevel||row.shortage>0),pendingPurchases=d.purchaseRequests292.filter(row=>row.status==='pending'&&inScope(row,filter)).length+d.purchaseOrders292.filter(row=>row.status==='pending'&&inScope(row,filter)).length,inTransit=d.stockTransfers.filter(row=>row.status==='in_transit'&&inScope(row,filter)).length,openCounts=d.inventoryCounts292.filter(row=>row.status==='counting'&&inScope(row,filter)).length,pendingRequests=d.inventoryRequests292.filter(row=>['pending','approved','ready'].includes(row.status)&&inScope(row,filter)).length,totalQuantity=round(items.reduce((sum,entry)=>sum+warehouses.reduce((n,warehouse)=>n+balance(d,entry.itemType,entry.itemId,warehouse.id),0),0));return {itemCount:items.length,bookCount:items.filter(row=>row.itemType==='book').length,supplyCount:items.filter(row=>row.itemType==='supply').length,warehouseCount:warehouses.length,totalQuantity,lowStock:low.length,pendingPurchases,inTransit,openCounts,pendingRequests};}
function controlIssues(d,filter={},projectedForecast){init(d);const issues=[];for(const row of projectedForecast||forecast(d,filter))if(row.shortage>0)issues.push({severity:'high',code:'shortage',id:row.id,message:'عجز '+row.name+': '+row.shortage});else if(row.onHand<=row.reorderLevel)issues.push({severity:'medium',code:'reorder',id:row.id,message:'بلغ '+row.name+' حد إعادة الطلب.'});for(const row of d.stockTransfers)if(row.status==='in_transit'&&inScope(row,filter))issues.push({severity:'medium',code:'in-transit',id:row.id,message:'تحويل بالطريق: '+(row.number||row.id)});for(const row of d.inventoryCounts292)if(row.status==='counting'&&inScope(row,filter))issues.push({severity:'medium',code:'open-count',id:row.id,message:'جرد مفتوح يقفل المخزن: '+(row.number||row.id)});for(const row of d.purchaseOrders292)if(['approved','partial'].includes(row.status)&&row.expectedDate&&row.expectedDate<day(now())&&inScope(row,filter))issues.push({severity:'medium',code:'late-order',id:row.id,message:'أمر شراء متأخر: '+row.number});for(const row of d.inventoryMovements292)if(row.status!=='posted'||!row.sourceType||!row.sourceId)issues.push({severity:'high',code:'movement-reference',id:row.id,message:'حركة مخزون بلا مصدر مكتمل.'});return issues;}
function search(d,query,filter={}){init(d);const q=normalize(query);if(!q)return[];const out=[];for(const entry of catalog(d,{includePolicyHistory:true}))if(normalize([entry.name,entry.sku,entry.barcode,entry.size,entry.color].join(' ')).includes(q))out.push({kind:'item',label:entry.itemType==='book'?'كتاب':'صنف',id:entry.id,name:entry.name,status:entry.active?'فعال':'موقوف',row:entry});for(const [table,label]of [['schoolWarehouses','مخزن'],['suppliers','مورد'],['purchaseRequests292','طلب شراء'],['purchaseOrders292','أمر شراء'],['goodsReceipts292','استلام مورد'],['stockTransfers','تحويل'],['inventoryCounts292','جرد'],['inventoryRequests292','طلب'],['studentItemDeliveries292','تسليم طالب']])for(const row of rows(d,table).filter(item=>inScope(item,filter)))if(normalize([row.id,row.number,row.name,row.supplierName,row.itemName,row.studentName,row.reference,row.status].join(' ')).includes(q))out.push({kind:table,label,id:row.id,name:row.name||row.number||row.itemName||row.studentName||row.id,status:row.status||'',row});return out.slice(0,300);}
return {stockReader758,uniformPolicyOnly735,uniformPolicyStockHistory735,receiptPurchaseItem735,uniformEntitlementId734,uniformMappingUsed734,assertUniformDefinition734,trackedStock708,uniformStockCost708,invoiceItemMatches708,schoolProduct697,receipt697,costingHistory,custodyUnit,unitNames681,custodyMove585,custodyCost670,assertUniformSupplyMode671,TABLES,MOVEMENT_TYPES,rows,same,active,round,normalize,role,admin,init,policy,permission,requirePermission,assertOpenYear,assertSensitiveOnline,audit,readPolicyDraft,savePolicyDraft,saveSettings,item,catalog,itemSave,referenceSave,warehousePermissionSave,supplierPriceSave,balance,reserved,available,warehouseLocked,postMovement,reserveStock,releaseReservation,purchaseRequestSave,approvePurchaseRequest,createPurchaseOrder,decidePurchaseOrder,receivedFor,linkPurchaseInvoice,receiveGoods,requestTransfer,approveTransfer,sendTransfer,receiveTransfer,startCount,recordCount,approveCount,requestSave,decideRequest,invoiceForItem,createItemInvoice,deliverStudentItem,returnStudentItem,forecast,valuation,itemCard,inScope,dashboard,controlIssues,search};
});
