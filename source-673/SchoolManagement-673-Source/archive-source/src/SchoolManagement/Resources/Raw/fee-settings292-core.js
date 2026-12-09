(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolFeeSettings292=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const TYPES={tuition:'رسوم دراسية',registration:'رسوم تسجيل',books:'رسوم كتب',uniform:'رسوم زي مدرسي',transport:'رسوم نقل',activity:'رسوم أنشطة',exam:'رسوم اختبارات',service:'خدمة إضافية',penalty:'غرامة'};
const same=(a,b)=>String(a??'')===String(b??''),active=x=>x&&x.active!==false&&!x.deletedAt&&!x.cancelled,round=x=>Math.round(Number(x||0)*100)/100,clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const norm=x=>String(x??'').trim().replace(/[أإآ]/g,'ا').replace(/\s+/g,' ').toLowerCase();
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[];
function id(prefix){return prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);}
function currentYear(d){return String(d?.settings?.academicYearId??'');}
function schoolType(d){return String(d?.settings?.schoolType||d?.settings?.educationType||'all').trim()||'all';}
function branches(d){return [...rows(d,'branches'),...(Array.isArray(d?.v12?.branches250)?d.v12.branches250:[])].filter(active).filter((x,i,a)=>a.findIndex(y=>same(y.id,x.id))===i);}
function classRow(d,classId){return rows(d,'classes').find(x=>same(x.id,classId)&&active(x));}
function classBranch(d,classId){return String(classRow(d,classId)?.branchId||'');}
function classOrder(d,classId){const c=classRow(d,classId);return Number(c?.gradeOrder??c?.order??c?.grade??0);}
function inferType(name){const s=norm(name);if(/تسجيل|قيد/.test(s))return'registration';if(/كتب|كتاب/.test(s))return'books';if(/زي|ملابس/.test(s))return'uniform';if(/نقل|مواصل|باص/.test(s))return'transport';if(/نشاط/.test(s))return'activity';if(/اختبار|امتحان/.test(s))return'exam';if(/غرام|تاخير|تأخير/.test(s))return'penalty';if(/خدم/.test(s))return'service';return'tuition';}
function defaultRevenue(type){return['books','uniform'].includes(type)?'4102-BOOKS':type==='tuition'||type==='registration'?'4101-FEES':'4103-OTHER';}
function closed(d,yearId){const key=String(yearId??currentYear(d));return (Array.isArray(d?.settings?.closedYearIds)?d.settings.closedYearIds:[]).some(x=>same(x,key))||(Array.isArray(d?.v12?.yearClosings)?d.v12.yearClosings:[]).some(x=>active(x)&&x.status==='posted'&&same(x.fromYearId,key));}
function assertOpen(d,yearId){if(closed(d,yearId))throw Error('السنة الدراسية مقفلة وللقراءة فقط؛ أعد فتح السنة بسبب موثق قبل تعديل إعدادات الرسوم.');}
function date(value,label,optional=false){const text=String(value||'');if(optional&&text==='')return'';if(!/^\d{4}-\d{2}-\d{2}$/.test(text)||Number.isNaN(Date.parse(text+'T12:00:00Z'))||new Date(text+'T12:00:00Z').toISOString().slice(0,10)!==text)throw Error('حدد '+label+' صحيحاً.');return text;}
function accounts(d){return [...(Array.isArray(d?.v12?.accounts)?d.v12.accounts:[]),...(Array.isArray(d?.v12?.chartAccounts)?d.v12.chartAccounts:[])].filter(active).filter((x,i,a)=>a.findIndex(y=>same(y.id,x.id))===i);}
function migrateDefinition(d,row,range=false){if(!row||typeof row!=='object')return row;const out={...row},type=TYPES[out.feeType]?out.feeType:inferType(out.name);if(!out.feeType)out.feeType=type;if(!out.serviceCode)out.serviceCode=type;if(!out.yearId)out.yearId=d.settings?.academicYearId||'';if(out.branchId==null)out.branchId=range?(classBranch(d,out.fromClassId)||classBranch(d,out.toClassId)):classBranch(d,out.classId);if(!out.schoolType)out.schoolType=schoolType(d);if(out.minimumPayment==null)out.minimumPayment=0;if(out.allowDiscount==null)out.allowDiscount=type!=='penalty';if(!out.revenueAccountId)out.revenueAccountId=defaultRevenue(type);if(out.collectionAccountId==null)out.collectionAccountId='';if(out.configurationVersion==null)out.configurationVersion=1;return out;}
function init(d){d.settings=d.settings||{};d.v12=d.v12||{};d.feePlans=Array.isArray(d.feePlans)?d.feePlans:[];d.feeRangePlans=Array.isArray(d.feeRangePlans)?d.feeRangePlans:[];d.v12.feeSettingsAudit292=Array.isArray(d.v12.feeSettingsAudit292)?d.v12.feeSettingsAudit292:[];d.v12.operationLedger=Array.isArray(d.v12.operationLedger)?d.v12.operationLedger:[];return d;}
function requireConfigure(d,u,context={}){if(!u||u.active===false||u.deletedAt)throw Error('جلسة المستخدم غير فعالة.');const role=String(u.role||'').replace(/[\s_-]/g,'').toLowerCase(),admin=u.isFullAdmin===true||String(u.username||'').toLowerCase()==='admin'||['admin','manager','financialmanager','مدير','مديرالنظام','مديرالمدرسة','مديرمالي'].includes(role);if(admin)return true;const rp=typeof window!=='undefined'?window.SchoolRolePermissions292Core:null;if(rp?.can?.(d,u,'finance','configure',{branchId:context.branchId||'',academicYearId:context.yearId||currentYear(d),dataType:'finance'}))return true;const p=u.v12Permissions?.finance||u.permissionsV1393T?.finance||u.roleTemplatePermissions?.finance;if(p===true||p?.configure===true||p?.manageSettings===true)return true;throw Error('تعديل إعدادات الرسوم يحتاج صلاحية إعدادات المالية.');}
function money(value,label){const n=Number(value);if(!Number.isFinite(n)||n<0||n>1e12)throw Error(label+' غير صالح.');return round(n);}
function revenueAccount(d,idValue){const key=String(idValue||'');const builtIn=['4101-FEES','4102-BOOKS','4103-OTHER'];const found=accounts(d).find(x=>same(x.id,key));if(!key||!found&&!builtIn.includes(key)||found&&found.type&&found.type!=='revenue')throw Error('اختر حساب إيراد محاسبي فعالاً للبند.');return key;}
function collectionAccount(d,idValue){const key=String(idValue||'');if(!key)return'';const found=rows(d,'financialAccounts').find(x=>same(x.id,key)&&active(x));if(!found||!['cash','bank'].includes(found.type))throw Error('اختر حساباً بنكياً فعالاً أو صندوقاً فعالاً للتحصيل.');return key;}
function validateScope(d,input,range){const yearId=String(input.yearId||currentYear(d)),branchId=String(input.branchId??''),type=String(input.feeType||inferType(input.name)),name=String(input.name||'').trim(),term=String(input.term||'السنة كاملة'),scope={yearId,branchId};if(!rows(d,'years').some(x=>same(x.id,yearId)&&active(x)))throw Error('اختر سنة دراسية فعالة.');assertOpen(d,yearId);if(branchId&&branches(d).length&&!branches(d).some(x=>same(x.id,branchId)))throw Error('الفرع المحدد غير موجود أو موقوف.');if(!TYPES[type])throw Error('نوع الرسم غير صحيح.');if(!name)throw Error('اسم بند الرسوم مطلوب.');if(!['الفصل الأول','الفصل الثاني','السنة كاملة'].includes(term))throw Error('الفصل الدراسي غير صحيح.');if(range){const from=classRow(d,input.fromClassId),to=classRow(d,input.toClassId),lo=classOrder(d,input.fromClassId),hi=classOrder(d,input.toClassId);if(!from||!to||!lo||!hi||lo>hi)throw Error('حدد نطاق صفوف صحيحاً من الأدنى إلى الأعلى.');if(branchId&&(from.branchId&&!same(from.branchId,branchId)||to.branchId&&!same(to.branchId,branchId)))throw Error('نطاق الصفوف لا يطابق الفرع المحدد.');Object.assign(scope,{fromClassId:from.id,toClassId:to.id});}else{const cls=classRow(d,input.classId);if(!cls)throw Error('اختر فصلاً فعالاً.');if(branchId&&cls.branchId&&!same(cls.branchId,branchId))throw Error('الفصل لا يتبع الفرع المحدد.');scope.classId=cls.id;}return{...scope,type,name,term};}
function naturalKey(row,range=false){return [String(row.yearId||''),String(row.branchId||''),norm(row.schoolType||'all'),String(row.term||'السنة كاملة'),String(row.feeType||inferType(row.name)),norm(row.serviceCode||row.name),range?String(row.fromClassId)+'>'+String(row.toClassId):String(row.classId)].join('|');}
function classIdsInRange(d,plan){
 const lo=classOrder(d,plan.fromClassId),hi=classOrder(d,plan.toClassId);
 return rows(d,'classes').filter(c=>active(c)&&(!c.yearId||same(c.yearId,plan.yearId))&&
  (!plan.branchId||!c.branchId||same(c.branchId,plan.branchId))&&lo>0&&classOrder(d,c.id)>=lo&&classOrder(d,c.id)<=hi).map(c=>String(c.id));
}
function assertAvailable(d,plan,table,previous){
 if(!active(plan))return;
 const range=table==='feeRangePlans';
 // Overlapping definitions from older releases retain their IDs and may be corrected in place.
 if(previous&&active(previous)&&naturalKey(migrateDefinition(d,previous,range),range)===naturalKey(plan,range))return;
 const ids=range?classIdsInRange(d,plan):[String(plan.classId)];
 const compatible=(a,b,any)=>a===any||b===any||same(a,b);
 for(const source of ['feePlans','feeRangePlans']){
  const otherRange=source==='feeRangePlans';
  for(const original of rows(d,source)){
   if(!active(original)||(source===table&&same(original.id,plan.id)))continue;
   const item=migrateDefinition(d,original,otherRange);
   if(!same(item.yearId,plan.yearId)||item.feeType!==plan.feeType||!compatible(item.branchId,plan.branchId,'')||
    !compatible(norm(item.schoolType),norm(plan.schoolType),'all')||!compatible(item.term||'السنة كاملة',plan.term,'السنة كاملة'))continue;
   const covered=otherRange?classIdsInRange(d,item):[String(item.classId)];
   const duplicate=ids.find(id=>covered.includes(id));
   if(duplicate)throw Error('يوجد تعريف رسوم من نوع '+TYPES[plan.feeType]+' للصف '+(classRow(d,duplicate)?.name||duplicate)+' في هذه الفترة. عدّل التعريف الموجود.');
  }
 }
}
function saveClassRange(d,u,input){
 const scope=validateScope(d,input,true);requireConfigure(d,u,scope);
 const classes=classIdsInRange(d,{...input,...scope});
 if(!classes.length)throw Error('لا توجد صفوف فعالة في النطاق المحدد.');
 // Stage only fee definitions and their audit lists. Publish together after every class validates.
 const staged={...d,feePlans:rows(d,'feePlans').slice(),v12:{...d.v12,feeSettingsAudit292:[],operationLedger:[]}};
 const {id:unusedId,fromClassId,toClassId,...fields}=input;
 const created=classes.map(classId=>saveDefinition(staged,u,{...fields,branchId:fields.branchId||classBranch(d,classId),classId}));
 init(d);d.feePlans.push(...created);
 d.v12.feeSettingsAudit292.push(...staged.v12.feeSettingsAudit292);
 d.v12.operationLedger.push(...staged.v12.operationLedger);
 return created;
}
function audit(d,u,action,table,before,after){init(d);
 // The database, backup and sync transport preserve JSON. A create has no
 // prior image; keep its in-memory audit identical to the committed record.
 const images={};
 if(before!==undefined)images.before=clone(before);
 if(after!==undefined)images.after=clone(after);
 const at=new Date().toISOString(),entry={id:id('FEE-AUDIT'),at,action,table,recordId:String(after?.id||before?.id||''),yearId:String(after?.yearId||before?.yearId||''),branchId:String(after?.branchId||before?.branchId||''),actorId:String(u?.id||''),actorName:String(u?.name||u?.username||''),...images};d.v12.feeSettingsAudit292.push(entry);d.v12.operationLedger.push({id:entry.id,operationId:entry.id,recordId:entry.recordId,table,kind:'feeSettings292',action,userId:entry.actorId,userName:entry.actorName,at,...clone(images)});return entry;}
const uniformPrefix571='uniform571:';
function stockUniform708(p){return !!p&&!Array.isArray(p.uniformComponents584)&&(!!p.uniformSupplyMode671||!p.tailorSupplierId||p.tailorCost571==null);}
function uniformPolicy571(d,definition,classId){
 const code=String(definition?.serviceCode||'');
 if(!code.startsWith(uniformPrefix571))return null;
 if(definition.feeType!=='uniform'||definition.fromClassId||definition.term!=='السنة كاملة')throw Error('ربط الزي الرسمي يحتاج تعريف رسم زي لصف واحد.');
 const p=rows(d,'schoolSupplies').find(r=>same(r.id,code.slice(uniformPrefix571.length))&&active(r)&&r.type==='uniform'&&!r.parentItemId&&r.uniformGradeId571);
 const c=classRow(d,classId||definition.classId);
 const grade=c&&(rows(d,'gradeLevels292').some(active)?c.gradeLevelId||c.gradeId:c.gradeId||c.gradeOrder||c.gradeLevelId||c.id);
 const A=typeof module==='object'&&module.exports?require('./academic-structure292-core.js'):globalThis.SchoolAcademicStructure292Core;
 const defined=p&&rows(d,'gradeLevels292').find(g=>same(g.id,p.uniformGradeId571)&&!g.deletedAt);
 const actual=c&&A?.classOfficialGrade489?.(d,c),official=defined&&A?.officialGrade489?.(defined);
 if(!p||!c||!(same(grade,p.uniformGradeId571)||official?.code&&actual?.code===official.code))throw Error('سياسة الزي غير فعالة أو لا تطابق صف تعريف الرسوم.');
 if(!stockUniform708(p)&&(!p.tailorSupplierId||!rows(d,'suppliers').some(s=>same(s.id,p.tailorSupplierId)&&active(s))||typeof p.tailorCost571!=='number'||!Number.isFinite(p.tailorCost571)||p.tailorCost571<0))throw Error('حدد الخياط وتكلفة التفصيل في سياسة الزي أولًا.');
 if(Number(definition.amount)!==Number(p.salePrice))throw Error('مبلغ تعريف رسوم الزي لا يطابق سعر السياسة؛ حدّث تعريف الرسوم.');
 return p;
}
function uniformInvoiceSnapshot571(d,definition,classId,qty,price){
 const p=uniformPolicy571(d,definition,classId);if(!p)return null;
 if(Number(qty)!==1||Number(price)!==Number(p.salePrice))throw Error('فاتورة الزي الرسمي تحتاج طقمًا واحدًا بسعر السياسة المعتمدة.');
 if(stockUniform708(p))return {version:571,stockManaged708:true,supplyMode671:p.uniformSupplyMode671||'manufactured',policyId:String(p.id),gradeId:String(p.uniformGradeId571),unitPrice:Number(p.salePrice),currency:String(d.settings?.baseCurrency||'YER').toUpperCase(),components:Array.isArray(p.uniformComponents734)?p.uniformComponents734.slice():rows(d,'schoolSupplies').filter(r=>active(r)&&same(r.parentItemId,p.id)).map(r=>String(r.name))};
 return {version:571,...(Array.isArray(p.uniformComponents584)?{directTailor584:true}:{}),policyId:String(p.id),supplierId:String(p.tailorSupplierId),gradeId:String(p.uniformGradeId571),unitCost:Number(p.tailorCost571),unitPrice:Number(p.salePrice),currency:String(d.settings?.baseCurrency||'YER').toUpperCase(),measurementAddress:String(p.measurementAddress||''),measurementInstructions:String(p.measurementInstructions||''),components:Array.isArray(p.uniformComponents584)?p.uniformComponents584.slice():rows(d,'schoolSupplies').filter(r=>active(r)&&same(r.parentItemId,p.id)).map(r=>String(r.name))};
}
function saveDefinition(d,u,input,range=false){init(d);const table=range?'feeRangePlans':'feePlans',old=rows(d,table).find(x=>same(x.id,input.id)),scope=validateScope(d,input,range);requireConfigure(d,u,scope);const type=scope.type,amount=money(input.amount,'مبلغ الرسم'),minimumPayment=money(input.minimumPayment||0,'الحد الأدنى للدفعة');if(minimumPayment>amount)throw Error('الحد الأدنى للدفعة لا يتجاوز مبلغ الرسم.');const dueDate=date(input.dueDate,'تاريخ الاستحقاق');const year=rows(d,'years').find(x=>same(x.id,scope.yearId));if(year?.start&&dueDate<year.start||year?.end&&dueDate>year.end)throw Error('تاريخ الاستحقاق يجب أن يقع داخل السنة الدراسية.');const row={...(old||{}),id:old?.id||input.id||id(range?'FEE-RANGE':'FEE'),...scope,name:scope.name,term:scope.term,feeType:type,serviceCode:String(input.serviceCode||type).trim(),schoolType:String(input.schoolType||schoolType(d)),amount,dueDate,minimumPayment,revenueAccountId:revenueAccount(d,input.revenueAccountId||defaultRevenue(type)),collectionAccountId:collectionAccount(d,input.collectionAccountId),allowDiscount:input.allowDiscount!==false,active:input.active!==false,configurationVersion:Number(old?.configurationVersion||0)+1,createdAt:old?.createdAt||new Date().toISOString(),createdBy:old?.createdBy||u.id,updatedAt:new Date().toISOString(),updatedBy:u.id};if(row.active&&String(row.serviceCode).startsWith(uniformPrefix571)){if(range)throw Error('ربط سياسة الزي متاح لتعريف الصف الواحد فقط.');uniformPolicy571(d,row,row.classId);}assertAvailable(d,row,table,old);const before=clone(old);if(old)Object.assign(old,row);else rows(d,table).push(row);audit(d,u,old?'update':'create',table,before,row);return old||row;}
function setActive(d,u,tableName,recordId,value){if(!['feePlans','feeRangePlans'].includes(tableName))throw Error('نوع تعريف الرسوم غير صالح.');init(d);const row=rows(d,tableName).find(x=>same(x.id,recordId));if(!row)throw Error('تعريف الرسوم غير موجود.');requireConfigure(d,u,row);assertOpen(d,row.yearId||currentYear(d));if(value!==false){uniformPolicy571(d,row,row.classId);assertAvailable(d,{...migrateDefinition(d,row,tableName==='feeRangePlans'),active:true},tableName,row);}const before=clone(row);Object.assign(row,{active:value!==false,configurationVersion:Number(row.configurationVersion||0)+1,updatedAt:new Date().toISOString(),updatedBy:u.id});audit(d,u,row.active?'activate':'deactivate',tableName,before,row);return row;}
function removeDefinition(d,u,table,recordId,reason){if(!['feePlans','feeRangePlans'].includes(table))throw Error('نوع تعريف الرسوم غير صالح.');init(d);const row=rows(d,table).find(x=>same(x.id,recordId));if(!row)throw Error('تعريف الرسوم غير موجود.');requireConfigure(d,u,row);assertOpen(d,row.yearId||currentYear(d));const why=String(reason||'').trim();if(why.length<3||why.length>500)throw Error('اكتب سبب حذف الفترة أو البند من 3 إلى 500 حرف.');if(row.deletedAt)return row;const before=clone(row),at=new Date().toISOString();Object.assign(row,{active:false,deletedAt:at,deletedBy:u.id,deletionReason:why,configurationVersion:Number(row.configurationVersion||0)+1,updatedAt:at,updatedBy:u.id});audit(d,u,'deleteDefinition',table,before,row);return row;}
function deletePeriod(d,u,input={}){init(d);const yearId=String(input.yearId||currentYear(d)),term=String(input.term||''),branchId=String(input.branchId||''),reason=String(input.reason||'').trim();if(!['الفصل الأول','الفصل الثاني','السنة كاملة'].includes(term))throw Error('حدد فترة الرسوم المطلوب حذفها.');assertOpen(d,yearId);if(reason.length<3||reason.length>500)throw Error('اكتب سبب حذف الفترة من 3 إلى 500 حرف.');const selected=['feePlans','feeRangePlans'].flatMap(table=>rows(d,table).filter(row=>active(row)&&same(row.yearId||currentYear(d),yearId)&&same(row.term||'السنة كاملة',term)&&(!branchId||same(row.branchId,branchId))).map(row=>({table,row})));if(!selected.length)throw Error('لا توجد تعريفات رسوم نشطة بهذه الفترة والفرع.');for(const x of selected)requireConfigure(d,u,x.row);for(const x of selected)removeDefinition(d,u,x.table,x.row.id,reason);return {yearId,term,branchId,count:selected.length,ids:selected.map(x=>String(x.row.id))};}
function matches(d,row,context={}){if(!active(row))return false;const normalized=migrateDefinition(d,row,!!row.fromClassId),year=String(context.yearId??currentYear(d)),branch=String(context.branchId??classBranch(d,context.classId)),type=String(context.schoolType??schoolType(d));return (!normalized.yearId||same(normalized.yearId,year))&&(!normalized.branchId||same(normalized.branchId,branch))&&(!normalized.schoolType||normalized.schoolType==='all'||same(norm(normalized.schoolType),norm(type)));}
function snapshot(row){if(!row)return{};return{feeDefinitionVersion:Number(row.configurationVersion||1),feeType:row.feeType||inferType(row.name),serviceCode:row.serviceCode||'',revenueAccountId:row.revenueAccountId||defaultRevenue(row.feeType||inferType(row.name)),collectionAccountId:row.collectionAccountId||'',minimumPayment:Number(row.minimumPayment||0),dueDate:row.dueDate||'',allowDiscount:row.allowDiscount!==false,feeYearId:row.yearId||'',feeBranchId:row.branchId||'',feeSchoolType:row.schoolType||'all'};}
return{stockUniform708,TYPES,rows,same,active,norm,round,clone,currentYear,schoolType,branches,classBranch,classOrder,inferType,defaultRevenue,migrateDefinition,closed,assertOpen,accounts,init,requireConfigure,naturalKey,saveClassRange,saveDefinition,setActive,removeDefinition,deletePeriod,matches,snapshot,audit,uniformPolicy571,uniformInvoiceSnapshot571};
});
