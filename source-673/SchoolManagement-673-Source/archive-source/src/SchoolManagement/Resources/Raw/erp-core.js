(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolErpCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const copyRecord725=value=>globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(value):structuredClone(value);
function restoreRecord725(target,before){for(const key of Object.keys(target))if(!Object.hasOwn(before,key))delete target[key];Object.assign(target,before);}
const Y326=()=>typeof module==='object'&&module.exports?require('./financial-year326-core.js'):globalThis.SchoolFinancialYear326;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),name=x=>x?.fullName||x?.name||'',find=(d,k,id)=>rows(d,k).find(x=>same(x.id,id)),active=x=>x&&!x.deletedAt&&!x.cancelled&&x.status!=='cancelled'&&x.active!==false,round=x=>Math.round((Number(x)+Number.EPSILON)*100)/100;
const normName=value=>String(value||'').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[إأآٱ]/g,'ا').replace(/[ىۍې]/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();

function gradeCode489(d,value){
 const c=typeof value==='object'?value:find(d,'classes',value);
 const A=typeof module==='object'&&module.exports?require('./academic-structure292-core.js'):globalThis.SchoolAcademicStructure292Core;
 const official=A?.classOfficialGrade489?.(d,c);if(official)return official.code;
 const order=classOrder(d,c);return Number.isInteger(order)&&order>=1&&order<=12?'YE-G'+String(order).padStart(2,'0'):'';
}
function validateSharedBook489(d,b){
 if(!b||!Object.prototype.hasOwnProperty.call(b,'sharedClassIds489'))return true;
 if(b.sharedStock489!==true||!Array.isArray(b.sharedClassIds489)||b.sharedClassIds489.length>5000||new Set(b.sharedClassIds489.map(String)).size!==b.sharedClassIds489.length)throw Error('روابط الكتاب المشترك غير صالحة أو مكررة.');
 const source=find(d,'classes',b.classId),code=gradeCode489(d,source);
 if(b.sharedPreferredClassIds489!=null&&(!Array.isArray(b.sharedPreferredClassIds489)||new Set(b.sharedPreferredClassIds489.map(String)).size!==b.sharedPreferredClassIds489.length||b.sharedPreferredClassIds489.some(id=>!b.sharedClassIds489.some(allowed=>same(allowed,id)))))throw Error('الصنف المفضل يحتاج روابط شعب صحيحة وفريدة.');
 if(!source||!code||b.sharedGradeCode489!==code||!find(d,'subjects',b.subjectId))throw Error('الكتاب المشترك يحتاج صفًا رسميًا ومادة صحيحة.');
 for(const id of b.sharedClassIds489){const c=find(d,'classes',id);if(!c||gradeCode489(d,c)!==code)throw Error('لا يمكن ربط مخزون كتاب بصف رسمي مختلف.');}
 return true;
}
// Follow the explicit copied classroom lineage without moving a physical SKU
// or adding its opening stock to the old purchases a second time.
function bookClassLineage529(d,classId){
 const ids=new Set(),target=find(d,'classes',classId);let current=target;
 while(current&&!ids.has(String(current.id))){
  ids.add(String(current.id));if(!current.copiedFromClassId)break;
  const prior=find(d,'classes',current.copiedFromClassId);if(!prior)break;
  const code=gradeCode489(d,target),oldCode=gradeCode489(d,prior);
  if(!code||!oldCode||code!==oldCode||String(target.branchId||'')!==String(prior.branchId||'')||String(target.gender||'')!==String(prior.gender||''))break;
  current=prior;
 }
 return ids;
}
function bookMatchesClass489(d,b,classId){
 if(!b)return false;
 const target529=find(d,'classes',classId),year529=find(d,'years',target529?.yearId||target529?.academicYearId||d.settings?.academicYearId);
 for(const id529 of [b.yearId,b.academicYearId].filter(id=>id!=null&&id!=='')){const edition529=find(d,'years',id529);if(!same(id529,year529?.id)&&(!edition529?.start||!year529?.start||String(edition529.start)>String(year529.start)))return false;}
 if(same(b.classId,classId))return true;
 const lineage529=bookClassLineage529(d,classId);if(lineage529.has(String(b.classId)))return true;
 if(b.sharedStock489!==true||!Array.isArray(b.sharedClassIds489)||!b.sharedClassIds489.some(id=>lineage529.has(String(id))))return false;
 validateSharedBook489(d,b);return gradeCode489(d,classId)===b.sharedGradeCode489;
}
function linkSharedBook489(d,u,input){
 requireRight(d,u,'books','edit');const book=find(d,'schoolBooks',input.bookId),yearId=String(input.yearId||d.settings?.academicYearId||'');
 if(!active(book))throw Error('اختر صنف كتاب فعالًا من المخزون.');assertYearOpen(d,u,yearId);
 const year=find(d,'years',yearId);if(!year||year.closed||year.locked||year.archived||['closed','archived','مغلق'].includes(year.status))throw Error('اختر سنة مفتوحة لربط كتبها.');
 const code=gradeCode489(d,book.classId);if(!code||input.officialGradeCode489&&input.officialGradeCode489!==code)throw Error('صنف الكتاب لا يطابق الصف الرسمي المحدد.');
 const ids=[...new Set((input.classIds||rows(d,'classes').filter(c=>active(c)&&same(c.yearId||c.academicYearId,yearId)&&gradeCode489(d,c)===code).map(c=>c.id)).map(String))];
 if(!ids.length)throw Error('حدد شعب الصف المرتبطة بهذا الكتاب.');
 const P=typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;
 for(const id of ids){const c=find(d,'classes',id);if(!active(c)||!same(c.yearId||c.academicYearId,yearId)||gradeCode489(d,c)!==code)throw Error('شعبة الكتاب لا تنتمي إلى الصف والسنة المختارين.');if(P?.recordAllowed&&!P.recordAllowed(d,u,{...c,classId:c.id,yearId},{module:'books',dataType:'academic'}))throw Error('إحدى شعب الكتاب خارج نطاق صلاحياتك.');}
 const selected=new Set(ids),stamp=new Date().toISOString(),books=rows(d,'schoolBooks').map(b=>({...b})),work={...d,schoolBooks:books};
 for(const other of books)if(!same(other.id,book.id)&&same(other.subjectId,book.subjectId)&&Array.isArray(other.sharedClassIds489)){
  const preferred=other.sharedPreferredClassIds489||other.sharedClassIds489,retained=preferred.filter(id=>!selected.has(String(id)));
  if(retained.length!==preferred.length)Object.assign(other,{sharedPreferredClassIds489:retained,sharedStockUpdatedAt489:stamp,sharedStockUpdatedBy489:u.id});
 }
 const target=books.find(b=>same(b.id,book.id)),merged=[...new Set([...(target.sharedClassIds489||[]).map(String),...ids])];
 const preferred=[...new Set([...(target.sharedPreferredClassIds489||target.sharedClassIds489||[]).map(String),...ids])];
 const unchanged=target.sharedStock489===true&&target.sharedGradeCode489===code&&JSON.stringify(target.sharedClassIds489)===JSON.stringify(merged)&&JSON.stringify(target.sharedPreferredClassIds489)===JSON.stringify(preferred);
 if(!unchanged)Object.assign(target,{sharedStock489:true,sharedGradeCode489:code,sharedClassIds489:merged,sharedPreferredClassIds489:preferred,sharedStockUpdatedAt489:stamp,sharedStockUpdatedBy489:u.id});
 for(const b of books)validateSharedBook489(work,b);
 assertSharedStock489(work,[{type:'book',bookId:target.id}]);
 const changed=JSON.stringify(d.schoolBooks)!==JSON.stringify(books);d.schoolBooks=books;return {bookId:target.id,officialGradeCode489:code,classIds:ids,changed};
}
function assertSharedStock489(d,items){
 const selected=new Set((items||rows(d,'schoolBooks').filter(b=>b.sharedStock489===true).map(b=>({bookId:b.id}))).filter(x=>x.type==null||x.type==='book').map(x=>String(x.bookId)));
 for(const b of rows(d,'schoolBooks'))if(b.sharedStock489===true&&selected.has(String(b.id)))for(const warehouse of rows(d,'schoolWarehouses').filter(active))if(stock(d,b.id,warehouse.id)<0)throw Error('رصيد الكتاب المشترك غير كافٍ: '+name(b)+' — '+name(warehouse)+'. راجع الكمية قبل الاعتماد.');
}

function curriculumBooks(d,classId,historicalBookIds=[]){
 const year=d.settings?.academicYearId,scoped=rows(d,'classCurricula').filter(x=>same(x.classId,classId)&&same(x.yearId,year)),explicit=(d.settings?.curriculumConfiguredScopes||[]).includes(String(year)+'|'+String(classId));
 const entries=(explicit||scoped.length?scoped:rows(d,'classCurricula').filter(x=>same(x.classId,classId)&&!x.yearId)).filter(active),configured=explicit||scoped.length>0||entries.length>0,ids=new Set(entries.map(x=>String(x.subjectId))),historic=new Set(historicalBookIds.map(String));
 const candidates=rows(d,'schoolBooks').filter(b=>active(b)&&bookMatchesClass489(d,b,classId)&&(!configured||ids.has(String(b.subjectId))||historic.has(String(b.id)))),preferred=new Map();
 for(const b of candidates)if(b.sharedStock489===true&&(b.sharedPreferredClassIds489||b.sharedClassIds489)?.some(id=>bookClassLineage529(d,classId).has(String(id)))){const key=String(b.subjectId);if(preferred.has(key)&&!same(preferred.get(key),b.id))throw Error('حدد طبعة واحدة معتمدة للمادة في ربط مخزون الصف.');preferred.set(key,b.id);}
 return candidates.filter(b=>historic.has(String(b.id))||!preferred.has(String(b.subjectId))||same(preferred.get(String(b.subjectId)),b.id));
}
function nextDocumentNumber(d,kind){
 const configured=typeof window!=='undefined'?window.SchoolV60Core:globalThis.SchoolV60Core;
 if(configured?.nextNumber)return configured.nextNumber(d,kind);
 const defaults=kind==='purchase'?{prefix:'PUR',start:1,digits:5}:{prefix:'INV',start:1,digits:5};
 const cfg={...defaults,...(d.settings?.numbering?.[kind]||{})};
 const used=new Set(rows(d,kind==='purchase'?'bookPurchases':'invoices').filter(x=>Y326().numberScope(d,x,d.settings?.academicYearId,kind)).map(x=>String(x.number||'').toLowerCase()));
 const prefix=String(cfg.prefix||defaults.prefix),digits=Math.min(12,Math.max(1,Math.floor(Number(cfg.digits)||5)));
 let sequence=Math.max(1,Math.floor(Number(cfg.start)||1));
 while(used.has((prefix+String(sequence).padStart(digits,'0')).toLowerCase()))sequence++;
 return prefix+String(sequence).padStart(digits,'0');
}
const departments={registrar:'موظف التسجيل',controller:'رئيس الكنترول',viceprincipal:'وكيل المدرسة',accountant:'المحاسب',cashier:'أمين الصندوق',archivist:'مسؤول الأرشيف',storekeeper:'أمين المخزن',supervisor:'المشرف',floorsupervisor:'مشرف الدور',broadcastsupervisor:'مشرف الإذاعة',employee:'الإداري'};
const defaults={registrar:['students','onlineRegistration'],controller:['students','years','grades','academic','attendance','reports'],viceprincipal:['students','grades','attendance','academic','activities','transport','reports'],accountant:['finance','books','reports'],cashier:['finance','reports'],archivist:['students','documents','years'],storekeeper:['books','library','inventory','reports'],supervisor:['activities','attendance','transport','reports'],floorsupervisor:['students','attendance','activities','reports'],broadcastsupervisor:['activities','reports'],employee:['students','attendance','activities','reports']};
const modules={documents:'الوثائق ومرفقات الطلاب',onlineRegistration:'التسجيل والدفعات الإلكترونية',students:'ملفات الطلاب والأرشيف',finance:'المالية والصناديق',recurringExpenses:'الالتزامات والمصروفات الدورية',books:'الكتب المدرسية',library:'المكتبة والإعارة',inventory:'المخزون المدرسي',years:'الأرشيف والسنوات الدراسية',grades:'الدرجات والمتابعة',academic:'الجداول والاختبارات',activities:'الطابور والإذاعة',attendance:'الحضور',transport:'المواصلات',reports:'التقارير'};
function role(u){const r=String(u?.role||'').toLowerCase().replace(/[\s_-]/g,'');return ({'إداري':'employee','اداري':'employee','موظف':'employee','محاسب':'accountant','امينالصندوق':'cashier','مشرف':'supervisor','مشرفالدور':'floorsupervisor','رئيسالكنترول':'controller','مسؤولالارشيف':'archivist','امينالمخزن':'storekeeper'})[r]||r;}
const authorizationClock453=Date;
const rolePermissions453=()=>typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;
function activeUser453(u){if(u?.disabled===true)return false;const scope=rolePermissions453();return scope?.activeUser?scope.activeUser(u):!!u&&u.active!==false&&!u.deletedAt&&!['deleted','disabled'].includes(u.accountStatus)&&u.roleTemplateActive!==false&&!(authorizationClock453.parse(u.blockedUntil||'')>authorizationClock453.now());}
function admin(u){return activeUser453(u)&&(u.isFullAdmin===true||['admin','manager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role(u))||String(u.username).toLowerCase()==='admin');}
function office(u){return activeUser453(u)&&!!departments[role(u)];}
const operationalDefaults495=Object.freeze({
 registrar:{students:['view','add','edit'],onlineRegistration:['view']},
 accountant:{recurringExpenses:['view','add','edit','print','export','post','cancel'],finance:['view','add','edit','print','export','post','send','viewFinance'],books:['view','add','edit','print','export'],reports:['view','print','export']},
 cashier:{finance:['view','add','print','export','viewFinance'],reports:['view','print','export']},
 archivist:{documents:['view','add','edit','print','export'],students:['view','print','export'],years:['view','print','export']},
 storekeeper:{books:['view','add','edit','print','export','post','send'],inventory:['view','add','edit','print','export','post','send'],library:['view','print','export'],reports:['view','print','export']}
});
// Defaults are only a fallback. A live template or explicit account rule remains authoritative.
function defaultAction495(user,module,action='view'){
 const selected=role(typeof user==='string'?{role:user}:user),profile=operationalDefaults495[selected];
 return profile?!!profile[module]?.includes(action):(defaults[selected]||[]).includes(module)&&action!=='delete';
}
function canDocument495(d,u,kind,action='add'){
 const spec=kind==='invoice'?{module:'finance',route:'invoices',tab:'invoice-tab:new',roles:['cashier']}:kind==='purchase'?{module:'books',route:'bookPurchases',tab:'purchase-tab:operations',roles:['cashier','storekeeper']}:null;
 if(!spec||!can(d,u,spec.module,action))return false;
 if(!spec.roles.includes(role(u)))return true;
 const template=rolePermissions453()?.template?.(d,u?.role,true);
 if(!template||template.active===false||template.deletedAt)return false;
 const routes=template.routes||{},tabs=template.tabs||{};
 if(routes[spec.route]===false||tabs[spec.tab]===false)return false;
 return routes[spec.route]===true||tabs[spec.tab]===true;
}
function requireDocument495(d,u,kind,action){
 if(!canDocument495(d,u,kind,action))throw Object.assign(Error('هذه العملية تحتاج صلاحية إصدار المستند وتفويض شاشته من إدارة المدرسة.'),{code:'ROLE_DOCUMENT_SCOPE495'});
}
function can(d,u,m,a='view'){if(!activeUser453(u))return false;if(role(u)==='archivist'&&['reports','finance','recurringExpenses'].includes(m))return false;const scoped=rolePermissions453();if(scoped?.template?.(d,u?.role,true))return scoped.can(d,u,m,a);if(admin(u))return true;if(!office(u)||!modules[m])return false;if(role(u)==='controller'&&!defaults.controller.includes(m)&&m!=='onlineRegistration')return false;const rule=u.officePermissions?.[m];if(rule?.view===false)return false;if(rule&&typeof rule[a]==='boolean')return rule[a];return defaultAction495(u,m,a);}
function requireRight(d,u,m,a='view'){if(!can(d,u,m,a))throw Error('ليست لديك صلاحية لهذه العملية.');}
function assertYearOpen(d,u,yearId){const closed=rows(d.settings||{},'closedYearIds').some(id=>same(id,yearId))||rows(d.v12||{},'yearClosings').some(row=>active(row)&&row.status==='posted'&&same(row.fromYearId,yearId));if(!closed)return;throw Error('السنة الدراسية مقفلة وللقراءة فقط؛ نفّذ إعادة فتح السنة بسبب موثق قبل أي تعديل.');}
const tables=['schoolBooks','schoolWarehouses','suppliers','bookPurchases','purchaseReturns','studentInvoiceReturns','stockTransfers','stockAdjustments','feePlans','feeRangePlans','bookPriceRules','currencies','schoolLibrary','libraryLoans','schoolSupplies','supplyMovements','examSeats','radioSegments','radioPrograms','lessonPlans','bookDistributions','termStates','guardianLinks','buses','routes','transportAssignments'];
const policyDefaults={allowNegativeBookStock:false,offlineSalesBackorder:true,allowZeroPriceBookSale:false,requireSupplierCommercialNo:false,stockLowThreshold:5,allowNegativeFinancialBalance:false,requireVoucherReference:false,requireVoucherDescription:false,allowBackdatedFinancialOperations:true,defaultFinancialMethod:'cash',defaultFinancialAccountId:'',notifyAffectedUsersOnFinancialDelete:true,permanentDeleteRequiresDoubleConfirmation:true};
function init(d){d.settings=d.settings||{};for(const [key,value]of Object.entries(policyDefaults))if(d.settings[key]==null)d.settings[key]=value;for(const k of tables)if(!Array.isArray(d[k]))d[k]=[];const configured=String(d.settings.currencyCode||'').trim().toUpperCase();if(!d.settings.baseCurrency)d.settings.baseCurrency=/س|SAR|سعود/i.test(d.settings.currency||'')?'SAR':configured||'YER';if(!d.settings.legacyCurrency)d.settings.legacyCurrency=/س|SAR|سعود/i.test(d.settings.currency||'')?'SAR':'YER';if(!d.currencies.length)d.currencies=[{id:'YER',code:'YER',symbol:'ر.ي',name:'ريال يمني',rate:1,active:true},{id:'SAR',code:'SAR',symbol:'ر.س',name:'ريال سعودي',rate:null,active:true}];if(!d.currencies.some(c=>same(c.id,d.settings.baseCurrency)))d.currencies.push({id:d.settings.baseCurrency,name:d.settings.currencyName||d.settings.baseCurrency,rate:d.settings.baseCurrency==='YER'?1:null,active:true});d.settings.studentNumbering=d.settings.studentNumbering||{prefix:'ST',start:1,digits:5};return d;}
function systemCurrency(d){init(d);return String(d.settings.baseCurrency||'YER').trim().toUpperCase();}
function currencyName(d,code=systemCurrency(d)){init(d);const c=find(d,'currencies',String(code||'').toUpperCase());return c?.name||((String(code).toUpperCase()===systemCurrency(d)&&d.settings.currencyName)||String(code||systemCurrency(d)));}
function currencyLabel(d,code=systemCurrency(d)){init(d);const c=find(d,'currencies',String(code||'').toUpperCase())||rows(d,'currencies').find(x=>String(x.code||'').toUpperCase()===String(code||'').toUpperCase());return c?.symbol||c?.code||c?.id||String(code||systemCurrency(d));}
function termOpen(d,term,y=d.settings.academicYearId){init(d);const states=rows(d,'termStates'),isOpen=name=>{const row=states.find(x=>same(x.yearId,y)&&String(x.term)===name);return !row||row.status!=='closed';};if(!term||term==='السنة كاملة')return isOpen('الفصل الأول')||isOpen('الفصل الثاني');return isOpen(String(term));}
function assertTermOpen(d,term,y=d.settings.academicYearId){if(!termOpen(d,term,y))throw Error('الفصل الدراسي مغلق من إدارة المدرسة ولا يمكن إنشاء عملية جديدة.');}
function setTermsOpen(d,u,policy){requireRight(d,u,'academic','edit');init(d);if(!policy||typeof policy.first!=='boolean'||typeof policy.second!=='boolean')throw Error('حدد حالة الفصلين الدراسيين.');const y=d.settings.academicYearId,now=new Date().toISOString();for(const [name,open]of [['الفصل الأول',policy.first],['الفصل الثاني',policy.second]]){let state=d.termStates.find(x=>same(x.yearId,y)&&x.term===name);if(!state){state={id:'TERM-'+y+'-'+name,yearId:y,term:name};d.termStates.push(state);}Object.assign(state,{status:open?'open':'closed',openedAt:open?(state.openedAt||now):state.openedAt||'',closedAt:open?'':now,updatedAt:now,updatedBy:u?.id||u?.username||'admin'});}return d.termStates.filter(x=>same(x.yearId,y));}
function setActiveTerm(d,u,term){if(term&&!['الفصل الأول','الفصل الثاني'].includes(term))throw Error('اختر الفصل الأول أو الفصل الثاني.');return setTermsOpen(d,u,{first:!term||term==='الفصل الأول',second:!term||term==='الفصل الثاني'});}
function classOrder(d,value){const c=typeof value==='object'?value:find(d,'classes',value),direct=Number(c?.gradeOrder??c?.order??c?.grade??c?.level);if(Number.isFinite(direct)&&direct>0)return direct;const key=normName([c?.name,c?.gradeName,c?.stage].filter(Boolean).join(' ')),map=[['الثالثالثانوي',12],['ثالثثانوي',12],['الثانيالثانوي',11],['ثانيثانوي',11],['الثانيعشر',12],['الحاديعشر',11],['الاولالثانوي',10],['اولثانوي',10],['التاسع',9],['الثامن',8],['السابع',7],['السادس',6],['الخامس',5],['الرابع',4],['الثالث',3],['الثاني',2],['الاول',1]];for(const [needle,n]of map)if(key.includes(needle))return n;return 0;}
function rangeContainsClass(d,plan,classId){const target=classOrder(d,classId),from=classOrder(d,plan?.fromClassId),to=classOrder(d,plan?.toClassId);return !!target&&!!from&&!!to&&target>=Math.min(from,to)&&target<=Math.max(from,to);}
function termMatches(plan,term){const value=String(plan?.term||'الفصل الأول'),selected=String(term||'الفصل الأول');return selected==='السنة كاملة'||value==='السنة كاملة'||value===selected;}
function feeSettings(){return typeof module==='object'&&module.exports?require('./fee-settings292-core.js'):window.SchoolFeeSettings292;}
function feeContext(d,classId){const cls=find(d,'classes',classId);return{classId,yearId:d.settings.academicYearId,branchId:cls?.branchId||'',schoolType:d.settings.schoolType||d.settings.educationType||'all'};}
function feeDefinition(d,id,classId){init(d);const settings=feeSettings(),context=feeContext(d,classId),direct=find(d,'feePlans',id);if(active(direct)&&same(direct.classId,classId)&&(settings?.matches?settings.matches(d,direct,context):(!direct.yearId||same(direct.yearId,d.settings.academicYearId))))return {...direct,rangePlan:false};const ranged=find(d,'feeRangePlans',id);if(active(ranged)&&rangeContainsClass(d,ranged,classId)&&(settings?.matches?settings.matches(d,ranged,context):(!ranged.yearId||same(ranged.yearId,d.settings.academicYearId))))return {...ranged,rangePlan:true};return null;}
function feeDefinitions(d,classId,term){init(d);const settings=feeSettings(),context=feeContext(d,classId),match=x=>settings?.matches?settings.matches(d,x,context):(!x.yearId||same(x.yearId,d.settings.academicYearId));const own=rows(d,'feePlans').filter(x=>active(x)&&same(x.classId,classId)&&match(x)&&termMatches(x,term)).map(x=>({...x,rangePlan:false}));const grouped=rows(d,'feeRangePlans').filter(x=>active(x)&&match(x)&&rangeContainsClass(d,x,classId)&&termMatches(x,term)).map(x=>({...x,rangePlan:true}));return own.concat(grouped);}
function priceRuleForBook(d,book){init(d);const matches=rows(d,'bookPriceRules').filter(r=>active(r)&&(!r.yearId||same(r.yearId,d.settings.academicYearId))&&rangeContainsClass(d,r,book?.classId)&&(same(r.bookId,book?.id)||(!r.bookId&&same(r.subjectId,book?.subjectId))));return matches.sort((a,b)=>{const aSpecific=same(a.bookId,book?.id)?1:0,bSpecific=same(b.bookId,book?.id)?1:0;if(aSpecific!==bSpecific)return bSpecific-aSpecific;const aWidth=Math.abs(classOrder(d,a.toClassId)-classOrder(d,a.fromClassId)),bWidth=Math.abs(classOrder(d,b.toClassId)-classOrder(d,b.fromClassId));return aWidth-bWidth||String(b.updatedAt||'').localeCompare(String(a.updatedAt||''));})[0]||null;}
function bookPrice(d,book){const rule=priceRuleForBook(d,book),stored=Number(book?.basePrice??book?.price??0);return rule?money(rule.price,true):(Number.isFinite(stored)?round(stored):0);}
function applyBookPriceRules(d){init(d);let changed=0;for(const book of rows(d,'schoolBooks')){if(book.basePrice==null)book.basePrice=Number.isFinite(Number(book.price))?round(book.price):0;const rule=priceRuleForBook(d,book),price=bookPrice(d,book);if(Number(book.price)!==price||String(book.priceRuleId||'')!==String(rule?.id||'')){book.price=price;book.priceRuleId=rule?.id||'';book.updatedAt=new Date().toISOString();changed++;}}return changed;}
function enrolled(d,cid,y=d.settings.academicYearId){
 const yearEntries=rows(d,'enrollments').filter(e=>same(e.yearId,y)),entries=yearEntries.filter(e=>active(e)&&!['canceled','voided','deleted','excluded','notCopied','ملغى','ملغي','محذوف','غير منسوخ'].includes(String(e.status||'').toLowerCase())),map=new Map(entries.map(e=>[String(e.studentId),e.classId]));
 // Even a cancelled enrollment keeps the year boundary. Compute this once
 // for the read, without retaining an index across registration mutations.
 const legacyFallback=!d.settings.academicBoundariesVersion&&!d.settings.strictAcademicBoundaries&&!yearEntries.length;
 return rows(d,'students').filter(s=>active(s)&&!['withdrawn','graduated','historical','منسحب','متخرج','تاريخي'].includes(s.status)&&(map.has(String(s.id))||legacyFallback)&&(!cid||same(map.get(String(s.id))||s.classId,cid)));
}
function studentClass(d,sid,y=d.settings.academicYearId){const history=rows(d,'enrollments').filter(e=>same(e.studentId,sid)&&same(e.yearId,y));return history.filter(e=>active(e)&&!['canceled','voided','deleted','excluded','notCopied','ملغى','ملغي','محذوف','غير منسوخ'].includes(String(e.status||'').toLowerCase())).at(-1)?.classId||(history.length?'':find(d,'students',sid)?.classId);}
function quantity(v){if(v==null||String(v).trim()==='')throw Error('يرجى إدخال الكمية.');const n=Number(v);if(!Number.isSafeInteger(n)||n<=0||n>1000000)throw Error('الكمية عدد صحيح موجب حتى مليون.');return n;}
function money(v,zero=false){const n=Number(v);if(!Number.isFinite(n)||n<(zero?0:.01)||n>1e10)throw Error('أدخل مبلغاً صالحاً.');return round(n);}
function idCheck(d,k,x){if(!x.id||typeof x.id!=='string'||x.id.length>180)throw Error('معرف السجل غير صالح.');const old=find(d,k,x.id);return old;}
let stockViewCache=null;function invalidateStock(){stockViewCache=null;}
function stockKey(bookId,warehouseId){return String(bookId)+'\u0000'+String(warehouseId);}
function stockSnapshot(d,physical){
 const cached=stockViewCache;if(cached?.d===d&&cached.physical===physical)return cached.values;
 const values=new Map(),balances=new Map(),add=(map,key,amount)=>map.set(key,(map.get(key)||0)+amount),record=(bookId,warehouseId,row,reserved,received)=>{const id=JSON.stringify([bookId,warehouseId,row.yearId??d.settings.academicYearId,row.studentId].map(String)),value=balances.get(id)||{stockKey:stockKey(bookId,warehouseId),reserved:0,received:0};value.reserved+=Number(reserved)||0;value.received+=Number(received)||0;balances.set(id,value);};
 for(const p of rows(d,'bookPurchases'))if(active(p)&&p.inventorySource!=='goodsReceipt')for(const line of p.lines||[])add(values,stockKey(line.bookId,p.warehouseId),Number(line.quantity)||0);
 for(const transfer of rows(d,'stockTransfers'))if(active(transfer)){const status=String(transfer.status||'').toLowerCase();if(['draft','requested','pending','approved','rejected'].includes(status))continue;const quantity=Number(transfer.quantity)||0,bookId=transfer.bookId||(transfer.itemType==='book'?transfer.itemId:'');if(!bookId)continue;add(values,stockKey(bookId,transfer.fromId),-quantity);if(!['in_transit','sent','بالطريق'].includes(status))add(values,stockKey(bookId,transfer.toId),quantity);}
 for(const adjustment of rows(d,'stockAdjustments'))if(active(adjustment))add(values,stockKey(adjustment.bookId,adjustment.warehouseId),Number(adjustment.quantity)||0);
 for(const movement of rows(d,'inventoryMovements292'))if(active(movement)&&movement.status==='posted'&&movement.itemType==='book')add(values,stockKey(movement.itemId,movement.warehouseId),Number(movement.signedQuantity)||0);
 if(!physical)for(const invoice of rows(d,'invoices'))if(active(invoice))for(const line of invoice.items||[])if(line.type==='book')record(line.bookId,line.warehouseId,invoice,line.quantity,0);
 for(const distribution of rows(d,'bookDistributions'))if(!distribution.deletedAt&&distribution.received===true)record(distribution.bookId,distribution.warehouseId,distribution,0,1);
 for(const balance of balances.values())add(values,balance.stockKey,-Math.max(balance.reserved,balance.received));
 const snapshot={d,physical,values};stockViewCache=snapshot;
 const release=()=>{if(stockViewCache===snapshot)stockViewCache=null;};if(typeof queueMicrotask==='function')queueMicrotask(release);else setTimeout(release,0);
 return values;
}
function stock(d,bookId,warehouseId,physical=false){return stockSnapshot(d,physical).get(stockKey(bookId,warehouseId))||0;}
function physicalStock(d,bookId,warehouseId){return stock(d,bookId,warehouseId,true);}
// Read both stock views once per visible group. Price is not stock, and receipt
// cost is never silently promoted to a selling price. No record is modified.
function bookStockRows435(d,bookIds,warehouseId){
 const physical=stockSnapshot(d,true),available=stockSnapshot(d,false);
 return bookIds.map(bookId=>{const key=stockKey(bookId,warehouseId),onHand=warehouseId?(physical.get(key)||0):0,sellable=warehouseId?(available.get(key)||0):0;
  return {bookId:String(bookId),warehouseId:String(warehouseId||''),physical:onHand,reserved:Math.max(0,onHand-sellable),available:sellable};});
}

function validateStock(d){if(d.settings?.allowNegativeBookStock===true)return;for(const b of rows(d,'schoolBooks'))for(const w of rows(d,'schoolWarehouses'))if(stock(d,b.id,w.id)<0)throw Error('المخزون غير كافٍ: '+b.name+' — '+w.name+'. راجع الكمية أو فعّل السماح بالمخزون السالب من الإعدادات.');}
function updateInvoiceStockState(d,invoice){const shortages=[];for(const line of invoice.items||[])if(line.type==='book'){const available=stock(d,line.bookId,line.warehouseId);if(available<0)shortages.push({bookId:line.bookId,warehouseId:line.warehouseId,name:line.name||'',requested:Number(line.quantity)||0,shortage:Math.abs(available)});}const pending=shortages.length>0,status=pending?'backorder':'ready',note=pending?'الفاتورة محفوظة مالياً؛ تسليم الكتب معلق حتى توفر المخزون.':'',changed=invoice.stockPending!==pending||invoice.fulfillmentStatus!==status||invoice.stockNote!==note||JSON.stringify(invoice.stockShortages)!==JSON.stringify(shortages);if(changed||!invoice.stockCheckedAt){invoice.stockShortages=shortages;invoice.stockPending=pending;invoice.fulfillmentStatus=status;invoice.stockCheckedAt=new Date().toISOString();invoice.stockNote=note;}return invoice;}
function reconcileBackorders(d){const changed=[];for(const invoice of rows(d,'invoices').filter(active)){const before=invoice.fulfillmentStatus;updateInvoiceStockState(d,invoice);if(before!==invoice.fulfillmentStatus)changed.push(invoice.id);}return changed;}
function assertDocumentDateOpen325(d,value){const finance=typeof module==='object'&&module.exports?require('./finance-core.js'):window.SchoolFinanceCore;if(!finance?.assertFinancialDateOpen)throw Error('خدمة التحقق من الفترة المالية غير جاهزة؛ أعد فتح الشاشة قبل الحفظ.');return finance.assertFinancialDateOpen(d,value);}function directUniformPurchase584(d,x){
 const invoice=rows(d,'invoices').find(i=>same(i.id,x.uniformInvoiceId571)&&active(i)),line=invoice?.items?.find(i=>same(i.feePlanId,x.uniformFeePlanId571)&&i.uniform571?.directTailor584===true),p=line?.uniform571;
 const hash=typeof module==='object'&&module.exports?require('./audit-log527-core.js'):globalThis.SchoolAuditLog527;
 return !!(p&&hash&&same(invoice.yearId,x.yearId||d.settings?.academicYearId)&&same(p.supplierId,x.supplierId)&&same(p.policyId,x.uniformPolicyId571)&&(!x.currency||same(x.currency,p.currency))&&String(x.id)==='UNF571-'+hash.sha256(String(invoice.id)+'|'+String(line.feePlanId)).slice(0,28).toUpperCase()&&x.lines?.length===1&&x.lines[0].itemType==='other'&&Number(x.lines[0].quantity)===1&&Number(x.lines[0].unitCost)===Number(p.unitCost)&&Number(p.unitCost)>0&&!x.warehouseId);
}
function measuredQuantity(value,unit){
 if(unit!=='متر'&&unit!=='لتر')return quantity(value);
 const n=Number(value);
 if(!Number.isFinite(n)||n<=0||n>1000000||Math.round(n*100)/100!==n)throw Error('أدخل كمية موجبة حتى مليون، بمنزلتين عشريتين كحد أقصى.');
 return n;
}
function purchaseUnit681(line){
 if(line.unit==null)return {};
 if(line.itemType!=='other'||typeof line.unit!=='string'||!line.unit.trim()||line.unit.trim()!==line.unit||line.unit.length>80||/[\x00-\x1f]/.test(line.unit))throw Error('وحدة الشراء غير صالحة.');
 return {unit:line.unit};
}
// Optional stock identity is independent of the invoice's historical name.
// Both client posting and native replay use this non-mutating resolver.
function purchaseStockItem735(d,line,warehouseId){
 const itemId=line?.itemId;
 if(itemId==null||itemId==='')return null;
 if(line.itemType!=='other'||typeof itemId!=='string'||itemId.trim()!==itemId||itemId.length>200)throw Error('مرجع الصنف المخزني في سطر الشراء غير صالح.');
 const row=find(d,'schoolSupplies',itemId),warehouse=find(d,'schoolWarehouses',warehouseId);
 if(!active(row)||!['supply','consumable','asset','uniform'].includes(row.type||'supply')||Array.isArray(row.uniformComponents584)||Array.isArray(row.uniformComponents734))throw Error('اختر صنف مخزون فعليًا؛ سياسة الزي وصف للرسوم وليست طقمًا للشراء.');
 if(row.type==='uniform'&&(row.uniformSupplyMode671!=='readyPurchase'||row.parentItemId))throw Error('اختر طقم زي جاهزًا للشراء؛ منتج تصنيع المدرسة ومكونات السياسة لا يشترى كطقم جاهز.');
 if(!active(warehouse)||row.warehouseId&&!same(row.warehouseId,warehouseId))throw Error('مخزن سطر الشراء لا يطابق مخزن الصنف المحدد.');
 const unit=(row.unitId?find(d,'inventoryUnits292',row.unitId)?.name:row.unit)||'قطعة',purchaseUnit=line.unit||'قطعة';
 if(unit!==purchaseUnit&&!(unit==='متر'&&purchaseUnit==='لفة'))throw Error('وحدة الشراء لا تطابق وحدة الصنف المخزني المحدد.');
 return row;
}
function assertPurchaseLineIdentities735(lines){
 const ids=new Set(),freeNames=new Set(),stockNames=new Set(),bookNames=new Set();
 for(const line of lines||[]){
  const label=normName(line.name),stock=line.itemType==='other'&&line.itemId!=null&&line.itemId!=='';
  let duplicate=false;
  if(stock){const key='supply|'+String(line.itemId);duplicate=ids.has(key)||freeNames.has(label);ids.add(key);stockNames.add(label);}
  else if(line.itemType==='other'){duplicate=freeNames.has(label)||stockNames.has(label);freeNames.add(label);}
  else{const key='book|'+String(line.bookId),bookName=label+'|'+String(line.classId||'')+'|'+String(line.subjectId||'');duplicate=ids.has(key)||bookNames.has(bookName);ids.add(key);bookNames.add(bookName);}
  if(duplicate)throw Error('لا يمكن إضافة الصنف نفسه أكثر من مرة في فاتورة الشراء. عدّل السطر الموجود بدلاً من تكراره.');
 }
}
function purchaseRecord(d,u,x,old){if(x.uniformProduction708||String(x.id||'').startsWith('UNFP708-')){const U=typeof module==='object'&&module.exports?require('./school-uniform555-core.js'):globalThis.SchoolUniform555;U.validateProductionPurchase708(d,x);}if(!directUniformPurchase584(d,x)&&!active(find(d,'schoolWarehouses',x.warehouseId)))throw Error('اختر مخزناً فعالاً.');const number=old?.number||nextDocumentNumber(d,'purchase');const supplier=find(d,'suppliers',x.supplierId);if(!x.supplierId){const total=round((x.lines||[]).reduce((n,l)=>n+Number(l.quantity||0)*Number(l.unitCost||0),0)),plan=x.paymentPlan;if(!plan||Number(plan.credit)!==0||Math.abs(Number(plan.cash||0)+Number(plan.bank||0)-total)>.01)throw Error('اختر مورداً لفاتورة الشراء حتى تبقى قيمة الآجل على حسابه.');}if(x.supplierId&&!active(supplier))throw Error('المورد المحدد غير متاح.');if(supplier&&d.settings.requireSupplierCommercialNo===true&&!String(supplier.commercialNo||'').trim())throw Error('سياسة النظام تتطلب السجل التجاري أو الرقم الضريبي للمورد. عدّل بيانات المورد أولاً.');if(!x.lines?.length)throw Error('أضف صنفاً إلى الفاتورة.');const lines=x.lines.map(l=>{const isOther=String(l.itemType||l.kind||'').toLowerCase()==='other'||(!l.bookId&&String(l.name||'').trim());if(isOther){const itemName=String(l.name||'').trim();if(!itemName)throw Error('اكتب اسم الصنف أو اختر كتاباً.');const stock=purchaseStockItem735(d,{...l,itemType:'other'},x.warehouseId);return {itemType:'other',...(stock?{itemId:String(stock.id)}:{}),name:itemName,...purchaseUnit681(l),classId:l.classId||'',subjectId:l.subjectId||'',quantity:measuredQuantity(l.quantity,l.unit),unitCost:money(l.unitCost,true)};}const b=find(d,'schoolBooks',l.bookId);if(!active(b))throw Error('الكتاب غير متاح.');return {itemType:'book',bookId:b.id,classId:b.classId,subjectId:b.subjectId,name:b.name,quantity:quantity(l.quantity),unitCost:money(l.unitCost,true),salePrice:l.salePrice==null?null:money(l.salePrice,true)};});assertPurchaseLineIdentities735(lines);const previousPaid=Number(old?.paid||0),previousCash=Number(old?.paidCash||0),previousBank=Number(old?.paidBank||0);return {...old,...x,id:old?.id||x.id,lines,supplierId:supplier?.id||'',supplier:name(supplier)||'بدون مورد',number,total:round(lines.reduce((a,l)=>a+l.quantity*l.unitCost,0)),currency:old?.currency||systemCurrency(d),yearId:old?.yearId||d.settings.academicYearId,status:'posted',paid:previousPaid,paidCash:previousCash,paidBank:previousBank,credit:Math.max(0,round(lines.reduce((a,l)=>a+l.quantity*l.unitCost,0)-previousPaid)),paymentStatus:previousPaid>0&&previousPaid+0.001>=round(lines.reduce((a,l)=>a+l.quantity*l.unitCost,0))?'paid':previousPaid>0?'partial':'credit',createdBy:old?.createdBy||u.id,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString(),updatedBy:u.id,cancelled:false,deletedAt:''};}
function applyPurchasedBookPrices(d,purchase){for(const line of purchase.lines||[]){if(line.itemType!=='book')continue;const book=find(d,'schoolBooks',line.bookId);if(!book)continue;book.lastPurchasePrice=line.unitCost;book.lastPurchaseAt=purchase.updatedAt;book.lastPurchaseId=purchase.id;const markup=purchase.markupPercent??d.settings.bookMarkupPercent;if(line.salePrice!=null){book.basePrice=line.salePrice;}else if(markup!=null){const n=Number(markup);if(!Number.isFinite(n)||n<0||n>1000)throw Error('نسبة الربح غير صالحة.');book.basePrice=round(Number(line.unitCost)*(1+n/100));}const rule=priceRuleForBook(d,book);book.priceRuleId=rule?.id||'';book.price=bookPrice(d,book);book.updatedAt=new Date().toISOString();}}
// Purchase and direct-tailor posting read these directories; neither operation edits their records.
// Preserve their identities across rollback and never serialize their photos or documents.
const readOnlyPartyTables683=new Set(['students','guardians','staff','teachers','studentAttachments292','studentDocuments']);
function postingBackup683(d){
 const mutable={};
 for(const key of Object.keys(d))if(!readOnlyPartyTables683.has(key))mutable[key]=d[key];
 return copyRecord725(mutable);
}
function restorePosting683(d,backup){
 for(const key of Object.keys(d))if(!readOnlyPartyTables683.has(key)&&!Object.hasOwn(backup,key))delete d[key];
 Object.assign(d,backup);
}
function purchase(d,u,x){requireDocument495(d,u,'purchase','add');init(d);if(idCheck(d,'bookPurchases',x))return find(d,'bookPurchases',x.id);assertYearOpen(d,u,d.settings.academicYearId);assertDocumentDateOpen325(d,x.date);const r=purchaseRecord(d,u,x,null),finance=typeof module==='object'&&module.exports?require('./finance-core.js'):window.SchoolFinanceCore;if(!finance?.postPurchaseJournal)throw Error('خدمة قيد المشتريات غير جاهزة.');const before=postingBackup683(d);try{r.accountingRevision=0;finance.postPurchaseJournal(d,u,r);d.bookPurchases.push(r);if(!r.supplierId){for(const [value,method,accountId]of [[Number(x.paymentPlan.cash||0),'cash',x.cashAccountId],[Number(x.paymentPlan.bank||0),'bank',x.bankAccountId]])if(value>0)finance.post(d,u,{id:'PURPAY-'+r.id+'-'+method,number:nextDocumentNumber(d,'payment'),type:'payment',date:r.date||new Date().toISOString().slice(0,10),method,accountId,purchaseId:r.id,amount:value,currency:r.currency,exchangeRate:1,partyName:'شراء مباشر مدفوع',expenseKind:'schoolPurchase',category:'سداد مشتريات',description:'سداد فاتورة شراء '+r.number});}applyPurchasedBookPrices(d,r);invalidateStock();reconcileBackorders(d);return r;}catch(error){restorePosting683(d,before);invalidateStock();throw error;}}
function assertUnreceived697(d,id){
 if(rows(d,'inventoryMovements292').some(m=>['fabricPurchase697','readyUniformPurchase708'].includes(m.sourceType)&&same(m.sourceId,id)))throw Error('الفاتورة مرتبطة باستلام مواد تصنيع معتمد.');
 const production=find(d,'bookPurchases',id)?.uniformProduction708;if(production)throw Error('فاتورة الخياط مرتبطة باتفاق دفعة تصنيع؛ احتفظ بالمستند الأصلي وسدد مستحقاته من سند الصرف.');
}
function updatePurchase(d,u,id,x){
 requireDocument495(d,u,'purchase','edit');init(d);const old=find(d,'bookPurchases',id);
 if(!old||!active(old))throw Error('فاتورة الشراء غير متاحة للتعديل.');assertUnreceived697(d,id);if(directUniformPurchase584(d,old))throw Error('تكلفة التفصيل مرتبطة بفاتورة الطالب؛ اعكس المستند بطريقة موثقة بدل تعديل تكلفته.');
 assertYearOpen(d,u,old.yearId||d.settings.academicYearId);assertDocumentDateOpen325(d,old.date||old.createdAt);assertDocumentDateOpen325(d,x.date||old.date);
 if(Number(old.paid||0)>0)throw Error('لا يمكن تعديل فاتورة شراء لها دفعات مالية. اعكس دفعات المورد أولاً.');
 const accounted=old.accountingRevision!=null,finance=typeof module==='object'&&module.exports?require('./finance-core.js'):window.SchoolFinanceCore;
 if(!accounted&&rows(d.v12||{},'journalEntries').some(j=>['purchase','bookPurchase','bookPurchases'].includes(j.sourceType)&&same(j.sourceId,id)&&j.status!=='draft'))throw Error('فاتورة الشراء مرتبطة بقيد محاسبي؛ أصدر مردوداً ثم فاتورة مصححة للحفاظ على سجل الأستاذ.');
 const snapshot=copyRecord725(old),books=copyRecord725(rows(d,'schoolBooks')),entries=rows(d.v12||{},'journalEntries').length,lines=rows(d.v12||{},'journalLines').length,next=purchaseRecord(d,u,{...x,id:old.id},old);
 Object.assign(old,next);invalidateStock();
 try{
  validateStock(d);
  if(accounted){if(!finance?.reversePurchaseJournal||!finance?.postPurchaseJournal)throw Error('خدمة تصحيح قيد الشراء غير جاهزة.');finance.reversePurchaseJournal(d,u,snapshot);old.accountingRevision=Number(snapshot.accountingRevision)+1;finance.postPurchaseJournal(d,u,old,1,old.accountingRevision);}
  applyPurchasedBookPrices(d,old);reconcileBackorders(d);
 }catch(error){restoreRecord725(old,snapshot);d.schoolBooks=books;if(d.v12){d.v12.journalEntries.length=entries;d.v12.journalLines.length=lines;}invalidateStock();throw error;}
 return old;
}
function reverseDocumentJournal(d,u,type,document){
 const entries=rows(d.v12||{},'journalEntries'),lines=rows(d.v12||{},'journalLines'),sourceTypes=type==='purchase'?['purchase','bookPurchase','bookPurchases']:[type],originals=entries.filter(j=>sourceTypes.includes(j.sourceType)&&same(j.sourceId,document.id)&&j.status!=='draft');
 if(originals.length>1)throw Error('توجد قيود إصدار مكررة للمستند؛ راجع الأستاذ العام قبل الإلغاء.');
 const original=originals[0];if(!original)return null;
 const prior=entries.find(j=>same(j.reversesJournalId,original.id));
 if(prior)return prior;
 const sourceLines=lines.filter(l=>same(l.journalId,original.id));
 if(sourceLines.length<2||Math.abs(sourceLines.reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0))>.001)throw Error('قيد إصدار المستند غير مكتمل أو غير متوازن؛ راجعه قبل الإلغاء.');
 const at=new Date().toISOString(),jid='REV-DOC-'+String(original.id);
 if(entries.some(j=>same(j.id,jid)))throw Error('معرف قيد عكس المستند مستخدم مسبقاً.');
 const reversal={id:jid,number:jid,date:at.slice(0,10),description:'عكس مستند ملغى '+(document.number||document.id),sourceType:type+'-reversal',sourceId:document.id,reversesJournalId:original.id,status:'posted',yearId:original.yearId||document.yearId||'',total:Number(original.total||sourceLines.reduce((n,l)=>n+Number(l.debit||0),0)),createdBy:u.id,createdByName:name(u)||u.username||'',createdAt:at};
 entries.push(reversal);
 sourceLines.forEach((l,index)=>lines.push({...l,id:jid+'-'+(index+1),journalId:jid,line:index+1,debit:Number(l.credit||0),credit:Number(l.debit||0),memo:'عكس: '+(l.memo||original.description||document.number||document.id)}));
 return reversal;
}
function cancelPurchase(d,u,id){requireRight(d,u,'books','delete');init(d);const p=find(d,'bookPurchases',id);if(!p||!active(p))return false;assertUnreceived697(d,id);assertYearOpen(d,u,p.yearId||d.settings.academicYearId);if(Number(p.paid||0)>0||rows(d,'financialVouchers').some(v=>active(v)&&same(v.purchaseId,id)))throw Error('اعكس دفعات المورد المرتبطة قبل إلغاء فاتورة الشراء.');p.cancelled=true;invalidateStock();try{validateStock(d);if(p.accountingRevision!=null){const finance=typeof module==='object'&&module.exports?require('./finance-core.js'):window.SchoolFinanceCore;if(!finance?.reversePurchaseJournal)throw Error('خدمة عكس قيد الشراء غير جاهزة.');finance.reversePurchaseJournal(d,u,p);}else reverseDocumentJournal(d,u,'purchase',p);}catch(e){delete p.cancelled;invalidateStock();throw e;}p.status='cancelled';p.cancelledAt=new Date().toISOString();p.cancelledBy=u.id;p.updatedAt=p.cancelledAt;return true;}
function nextReturnNumber(d,table,prefix){const used=new Set(rows(d,table).filter(x=>Y326().numberScope(d,x,d.settings?.academicYearId)).map(x=>String(x.number||'')));let n=1;while(used.has(prefix+String(n).padStart(5,'0')))n++;return prefix+String(n).padStart(5,'0');}
function returnPurchase(d,u,id,reason){requireRight(d,u,'books','delete');init(d);const p=find(d,'bookPurchases',id);if(!p||!active(p))throw Error('فاتورة الشراء غير متاحة للمردود.');const note=String(reason||'').trim();if(!note)throw Error('اكتب سبب مردود المشتريات.');cancelPurchase(d,u,id);const stamp=new Date().toISOString(),r={id:'PR-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),number:nextReturnNumber(d,'purchaseReturns','PR-'),purchaseId:p.id,purchaseNumber:p.number,supplierId:p.supplierId||'',warehouseId:p.warehouseId,branchId:p.branchId||'',yearId:p.yearId,lines:copyRecord725(p.lines||[]),total:p.total,currency:p.currency,reason:note,status:'posted',createdAt:stamp,createdBy:u.id,createdByName:name(u)||u.username||''};d.purchaseReturns.push(r);p.returnId=r.id;p.returnNumber=r.number;p.returnedAt=stamp;reconcileBackorders(d);return r;}
function returnStudentInvoice(d,u,id,reason){requireRight(d,u,'finance','delete');init(d);const i=find(d,'invoices',id);if(!i||!active(i))throw Error('فاتورة الطالب غير متاحة للمردود.');const note=String(reason||'').trim();if(!note)throw Error('اكتب سبب مردود فاتورة الطالب.');if(rows(d,'financialVouchers').some(v=>active(v)&&same(v.invoiceId,id)))throw Error('اعكس سندات القبض المرتبطة قبل إصدار مردود الفاتورة.');cancelInvoice(d,u,id);invalidateStock();const stamp=new Date().toISOString(),r={id:'SR-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),number:nextReturnNumber(d,'studentInvoiceReturns','SR-'),invoiceId:i.id,invoiceNumber:i.number,studentId:i.studentId,classId:i.classId,branchId:i.branchId||'',yearId:i.yearId,items:copyRecord725(i.items||[]),total:i.total,currency:i.currency,reason:note,status:'posted',createdAt:stamp,createdBy:u.id,createdByName:name(u)||u.username||''};d.studentInvoiceReturns.push(r);i.returnId=r.id;i.returnNumber=r.number;i.returnedAt=stamp;reconcileBackorders(d);return r;}
function permanentLog(d,u,kind,record){d.v12=d.v12||{};const log=d.v12.permanentDeletionLog=d.v12.permanentDeletionLog||[];log.unshift({id:'DEL-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),kind,recordId:record.id,number:record.number||'',description:record.description||record.supplier||'',deletedBy:u.id,deletedByName:name(u)||u.username||'',deletedAt:new Date().toISOString()});}

function notificationRecipients(d,studentId,staffId){const student=find(d,'students',studentId),guardianId=student?.guardianId||student?.parentId;return rows(d,'users').filter(account=>same(account.studentId,studentId)||guardianId&&same(account.guardianId,guardianId)||staffId&&same(account.staffId||account.teacherId,staffId)).map(account=>String(account.id));}
function notifyDeletion(d,u,{studentId='',staffId='',title,message}){if(d.settings.notifyAffectedUsersOnFinancialDelete===false)return;d.v12=d.v12||{};const list=d.v12.notifications=d.v12.notifications||[],recipients=notificationRecipients(d,studentId,staffId).filter(id=>!same(id,u?.id));if(!recipients.length)return;list.unshift({id:'NOT-DEL-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,6),type:'تحديث مالي',title,message,studentId,staffId,recipients,createdAt:new Date().toISOString(),createdBy:u.id,createdByName:name(u)||u.username||'النظام',priority:'high'});}
function deletePurchase(d,u,id){requireRight(d,u,'books','delete');init(d);const p=find(d,'bookPurchases',id);if(!p)throw Error('فاتورة الشراء غير موجودة.');if(!active(p))return false;assertYearOpen(d,u,p.yearId||d.settings.academicYearId);if(Number(p.paid||0)>0||rows(d,'financialVouchers').some(v=>active(v)&&same(v.purchaseId,id)))throw Error('اعكس دفعات المورد المرتبطة قبل إلغاء فاتورة الشراء.');return cancelPurchase(d,u,id);}
function transfer(d,u,x){requireRight(d,u,'books','edit');init(d);if(idCheck(d,'stockTransfers',x))return find(d,'stockTransfers',x.id);if(same(x.fromId,x.toId)||!active(find(d,'schoolWarehouses',x.fromId))||!active(find(d,'schoolWarehouses',x.toId))||!active(find(d,'schoolBooks',x.bookId)))throw Error('اختر الكتاب ومخزنين مختلفين.');const r={...x,quantity:quantity(x.quantity),yearId:d.settings.academicYearId,createdBy:u.id,updatedAt:new Date().toISOString()};d.stockTransfers.push(r);try{validateStock(d);}catch(e){d.stockTransfers.pop();throw e;}return r;}
function feeCategory(item){if(String(item?.serviceCode||'').startsWith('uniform571:'))return 'uniform571';const text=String(item?.name||'').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/\s+/g,' ').trim().toLowerCase();return text||'plan:'+String(item?.feePlanId||'');}
function invoiceValidation325(code,message,details={}){return Object.assign(Error(message),{code,details:{...details,retryable:false}});}
function invoiceQuantity325(value,label){try{return quantity(value);}catch(e){throw invoiceValidation325('INVALID_QUANTITY','كمية «'+label+'»: '+e.message,{itemName:label});}}
function assertInvoiceBookPrices325(d,items){if(d.settings.allowZeroPriceBookSale===true)return;for(const line of items||[]){if(line.type!=='book')continue;const book=find(d,'schoolBooks',line.bookId);if(!active(book))continue;if(Number(line.unitPrice??bookPrice(d,book))<=0)throw invoiceValidation325('INVALID_BOOK_PRICE','لا يمكن بيع كتاب «'+name(book)+'» بسعر صفر أو سالب. حدد سعر الكتاب أو فعّل السماح بالسعر الصفري من الإعدادات.',{bookId:book.id});}}
function assertInvoiceStock325(d,items,old){if(d.settings.allowNegativeBookStock===true||d.settings.offlineSalesBackorder!==false)return;for(const item of items.filter(x=>x.type==='book')){const reserved=(old?.items||[]).filter(x=>x.type==='book'&&same(x.bookId,item.bookId)&&same(x.warehouseId,item.warehouseId)).reduce((n,x)=>n+Number(x.quantity||0),0),available=stock(d,item.bookId,item.warehouseId)+reserved;if(item.quantity>available)throw invoiceValidation325('INSUFFICIENT_STOCK','المخزون غير كافٍ للكتاب «'+item.name+'» في «'+name(find(d,'schoolWarehouses',item.warehouseId))+'»: المطلوب '+item.quantity+'، المتوفر '+Math.max(0,available)+'. خفّض الكمية أو سجل توريداً للمخزن قبل الحفظ.',{bookId:item.bookId,warehouseId:item.warehouseId,requested:item.quantity,available:Math.max(0,available)});}}
// One read-only matcher powers both the picker and the client/server posting
// guard. Payment or a partial transport credit never makes a fee unbilled.
function studentFeeAvailability736(d,input={},excludeInvoiceId=''){
 const year=String(input.yearId??d.settings?.academicYearId??'');
 const identity=line=>{
  const definition=line?.feePlanId?(find(d,'feePlans',line.feePlanId)||find(d,'feeRangePlans',line.feePlanId)):null;
  const type=String(line?.feeType||definition?.feeType||''),code=String(line?.serviceCode||definition?.serviceCode||'');
  const adjustment=type==='transportAdjustment'||code==='transport-adjustment';
  const uniform=type==='uniform'||code.startsWith('uniform571:')||feeSettings()?.inferType?.(line?.name)==='uniform';
  const transport=!adjustment&&(type==='transport'||transportLike(line));
  const key=uniform?'uniform571':transport?'transport':code?'service:'+code:feeCategory(line);
  return {line,key,uniform,transport,planId:String(line?.feePlanId||''),nameKey:feeCategory(line)};
 };
 const range=value=>value&&/^\d{4}-\d{2}-\d{2}$/.test(value.from||'')&&/^\d{4}-\d{2}-\d{2}$/.test(value.to||'')&&value.from<=value.to?{from:value.from,to:value.to}:null;
 const period=(entry,invoice,historical=false)=>{
  if(entry.uniform)return {term:'السنة كاملة'};
  const term=String(entry.line?.term||invoice.term||'الفصل الأول').trim();
  if(!entry.transport)return {term};
  const saved=range(entry.line?.servicePeriod695);if(saved)return {...saved,term};
  if(!historical){
   const T=typeof module==='object'&&module.exports?require('./transport-management292-core.js'):globalThis.SchoolTransportManagement292Core;
   const next=range(T?.invoiceService695?.(d,{...invoice,yearId:year},entry.line,currentTransportAssignment(d,invoice.studentId,year)));
   if(next)return {...next,term};
  }
  // A legacy invoice has no frozen transport range. Its saved annual/term
  // coverage remains conservative; today's billing policy must never turn an
  // old annual charge into one monthly charge and allow billing it again.
  const schoolYear=find(d,'years',year),schoolTerm=rows(d,'terms').find(t=>same(t.yearId||t.academicYearId,year)&&(same(t.id,term)||t.name===term));
  const prior=range(term==='السنة كاملة'?{from:schoolYear?.start,to:schoolYear?.end}:{from:schoolTerm?.start,to:schoolTerm?.end});
  return {...(prior||{}),term};
 };
 const overlap=(a,b)=>a.from&&b.from?a.from<=b.to&&b.from<=a.to:a.term==='السنة كاملة'||b.term==='السنة كاملة'||a.term===b.term;
 const equivalent=(a,b)=>a.key===b.key||a.planId&&b.planId&&a.planId===b.planId||a.nameKey===b.nameKey;
 const history=[];
 if(input.studentId)for(const invoice of rows(d,'invoices')){
  if(!Y326().active(invoice)||invoice.voidedAt||invoice.returnId||String(invoice.status||'').toLowerCase()==='void'||same(invoice.id,excludeInvoiceId)||!same(invoice.studentId,input.studentId))continue;
  const invoiceYear=Y326().yearId(d,invoice)||String(d.settings?.academicYearId??'');if(invoiceYear!==year)continue;
  const lines=invoice.items?.length?invoice.items:String(invoice.description||'').split('،').filter(Boolean).map(name=>({type:'fee',name}));
  for(const line of lines)if(line.type==='fee'||!line.type&&!line.bookId&&!line.itemId&&(line.feePlanId||line.feeType||transportLike(line))){const entry=identity(line);history.push({invoice,entry,period:period(entry,invoice,true)});}
 }
 return {year,find(item){const entry=identity(item),selected=period(entry,input);return history.find(old=>equivalent(entry,old.entry)&&overlap(selected,old.period))?.invoice||null;}};
}
function assertUniqueFeeItems(d,x,items,excludeInvoiceId=''){
 const incoming=[],available=studentFeeAvailability736(d,x,excludeInvoiceId),year=available.year,term=String(x.term||'').trim()||'الفصل الأول';
 for(const item of items.filter(i=>i.type==='fee')){
  // Retain distinct fee definitions in old invoices; the existing category
  // guard still rejects an identical line within the submitted document.
  const key=feeCategory(item),itemTerm=String(item.term||term);
  if(incoming.some(old=>old.key===key&&(key==='uniform571'||old.term===itemTerm||old.term==='السنة كاملة'||itemTerm==='السنة كاملة')))throw invoiceValidation325('DUPLICATE_INVOICE_ITEM','لا يمكن تكرار نفس فئة الرسوم «'+item.name+'» داخل الفاتورة.',{itemName:item.name});
  incoming.push({key,term:itemTerm});
  const duplicate=available.find(item);
  if(duplicate)throw invoiceValidation325('DUPLICATE_STUDENT_FEE','لا يمكن إنشاء فاتورة مكررة: الطالب «'+(name(find(d,'students',x.studentId))||x.studentId)+'» لديه الفاتورة '+(duplicate.number||duplicate.id)+' للبند «'+item.name+'» في '+itemTerm+'، السنة '+(name(find(d,'years',year))||year)+'. افتح الفاتورة الموجودة بدلاً من إنشائها مرة أخرى.',{studentId:x.studentId,invoiceId:duplicate.id,invoiceNumber:duplicate.number||'',itemName:item.name,yearId:year,term:itemTerm});
 }
}
function transportLike(line){const key=normName(line?.name||line?.definitionName||'');return line?.isTransport===true||key.includes('نقل')||key.includes('مواصلات')||key.includes('باص')||key.includes('حافله')||(line?.busId&&line?.routeId);}
function transportVehicleActive(bus){return active(bus)&&!['inactive','maintenance','retired','disabled','موقوف','صيانة','خارج الخدمة'].includes(String(bus.status||'').trim().toLowerCase());}
function transportVehicles(d,route,legacySingle=false){if(!active(route))return [];const buses=rows(d,'buses').filter(b=>transportVehicleActive(b)&&(!route.branchId||!b.branchId||same(route.branchId,b.branchId))),declared=route.busId||route.vehicleId;let linked=declared?buses.filter(b=>same(b.id,declared)):buses.filter(b=>same(b.routeId,route.id)||same(b.transportRouteId,route.id));if(!declared&&!linked.length&&legacySingle&&buses.length===1)linked=buses.slice();return linked;}
function currentTransportAssignment(d,studentId,y=d.settings?.academicYearId){return rows(d,'transportAssignments').filter(a=>active(a)&&same(a.studentId,studentId)&&(!a.yearId||same(a.yearId,y))).sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')))[0]||null;}
function normalizeTransportItem(d,line,studentId,selectedTerm){const assignment=currentTransportAssignment(d,studentId);if(assignment?.externalTransport===true)throw Error('الطالب مرتبط بنقل خارجي مباشر. ألغِ الارتباط قبل إصدار رسوم نقل مدرسية.');const route=find(d,'routes',line.routeId||assignment?.routeId);if(!active(route))throw Error('المسار '+(line.routeId||'غير محدد')+' غير موجود أو موقوف؛ افتح المسارات وصحح ربطه.');const declared=route.busId||route.vehicleId,candidates=transportVehicles(d,route),inherited=assignment&&same(assignment.routeId,route.id)?assignment.busId:'',busId=line.busId||declared||inherited;if(!busId&&candidates.length>1)throw Error('المسار '+name(route)+' مرتبط بأكثر من حافلة؛ اختر الحافلة المحددة.');const bus=find(d,'buses',busId||candidates[0]?.id);if(!transportVehicleActive(bus))throw Error('الحافلة '+(name(bus)||String(busId||'غير محددة'))+' المرتبطة بالمسار '+name(route)+' غير موجودة أو موقوفة/في الصيانة؛ راجع الحافلات وربط المسار.');if(declared&&!same(bus.id,declared)||route.branchId&&bus.branchId&&!same(route.branchId,bus.branchId))throw Error('الحافلة '+name(bus)+' ليست الحافلة المرتبطة بالمسار '+name(route)+' أو تقع بفرع مختلف.');const capacity=Math.max(0,Number(bus.studentCapacity??bus.capacity??bus.seats)||0),assigned=new Set(rows(d,'transportAssignments').filter(a=>active(a)&&same(a.busId,bus.id)&&(!a.yearId||same(a.yearId,d.settings.academicYearId))&&!same(a.studentId,studentId)).map(a=>String(a.studentId)));if(capacity&&assigned.size>=capacity)throw Error('الحافلة '+name(bus)+' في المسار '+name(route)+' مكتملة السعة ('+assigned.size+'/'+capacity+'). اختر حافلة أخرى أو عدّل سعتها.');const routeLimit=Math.max(0,Number(route.capacity)||0),routeUsed=new Set(rows(d,'transportAssignments').filter(a=>active(a)&&same(a.routeId,route.id)&&(!a.yearId||same(a.yearId,d.settings.academicYearId))&&!same(a.studentId,studentId)).map(a=>String(a.studentId))).size;if(routeLimit&&routeUsed>=routeLimit)throw Error('المسار '+name(route)+' مكتمل السعة. اختر مسارًا آخر.');const driver=find(d,'staff',bus.driverId||assignment?.driverId),driverName=name(driver)||String(bus.driver||bus.driverName||assignment?.driverName||''),driverPhone=String(driver?.phone||driver?.mobile||bus.phone||assignment?.driverPhone||'');return {type:'fee',feePlanId:line.feePlanId||'',name:String(line.name||'رسوم النقل').trim(),definitionName:line.definitionName||'رسوم النقل',isTransport:true,busId:bus.id,busName:name(bus),busPlate:String(bus.plate||bus.number||''),routeId:route.id,routeName:name(route),driverId:driver?.id||bus.driverId||assignment?.driverId||'',driverName,driverPhone,term:line.term||selectedTerm,quantity:1,unitPrice:money(line.unitPrice??route.fee??route.amount??route.monthlyFee??route.price??assignment?.fee??0,true),revenueAccountId:line.revenueAccountId||'4103-OTHER',collectionAccountId:line.collectionAccountId||'',minimumPayment:Number(line.minimumPayment||0),dueDate:line.dueDate||'',feeType:line.feeType||'transport',serviceCode:line.serviceCode||'transport',feeDefinitionVersion:Number(line.feeDefinitionVersion||1),allowDiscount:line.allowDiscount!==false,feeYearId:line.feeYearId||d.settings.academicYearId,feeBranchId:line.feeBranchId||find(d,'classes',assignment?.classId)?.branchId||'',feeSchoolType:line.feeSchoolType||d.settings.schoolType||d.settings.educationType||'all'};}
function syncTransportAssignment(d,invoiceRow,u){
 const line=(invoiceRow.items||[]).find(transportLike);
 if(!line)return null;
 const year=invoiceRow.yearId||d.settings.academicYearId,assignments=rows(d,'transportAssignments');
 const old=currentTransportAssignment(d,invoiceRow.studentId,year),before=old?copyRecord725(old):null;
 if(old?.externalTransport===true)throw Error('الطالب مرتبط بنقل خارجي مباشر. ألغِ الارتباط قبل إصدار رسوم نقل مدرسية.');
 let assignmentId=old?.id;
 if(assignmentId==null){
  const registrationId=invoiceRow.request?.registrationRequestId;
  if(registrationId){
   // Registration approval is replayed locally and on the server. Its saved
   // request supplies the same identity in both contexts.
   const base='TRN-REG-'+registrationId,used=new Set(assignments.map(row=>String(row.id)));
   assignmentId=base;
   for(let attempt=2;used.has(assignmentId);attempt++)assignmentId=base+'-'+attempt;
  }else{
   const ids=typeof window!=='undefined'?window.SchoolRecordIds302:require('./record-ids302.js');
   if(!ids?.next)throw Error('خدمة إنشاء معرف اشتراك النقل غير جاهزة؛ أعد فتح التطبيق.');
   assignmentId=ids.next(assignments);
  }
 }
 const record={id:assignmentId,studentId:invoiceRow.studentId,busId:line.busId,routeId:line.routeId,
  fee:Number(line.unitPrice||0),paid:Number(old?.paid||0),active:true,status:'active',yearId:year,
  invoiceId:invoiceRow.id,driverId:line.driverId||'',driverName:line.driverName||'',driverPhone:line.driverPhone||'',
  updatedAt:new Date().toISOString()};
 if(old)Object.assign(old,record);else assignments.push(record);
 const actor=u||find(d,'users',invoiceRow.updatedBy||invoiceRow.createdBy);
 const transport=typeof window!=='undefined'?window.SchoolTransportManagement292Core:require('./transport-management292-core.js');
 if(actor&&transport?.audit)transport.audit(d,actor,'invoice_subscription','transportAssignments',record.id,before,old||record,'ربط اشتراك النقل بفاتورة المبيعات '+invoiceRow.id);
 return old||record;
}
function bookCostSnapshot(d,book,date){const purchases=rows(d,'bookPurchases').filter(active).filter(p=>String(p.date||p.createdAt||'').slice(0,10)<=date).sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')));for(const p of purchases){const line=(p.lines||[]).find(l=>same(l.bookId,book.id));if(line){const n=Number(line.unitCost);if(Number.isFinite(n)&&n>=0)return {unitCost:money(n,true),costKnown:true,purchaseId:p.id};}}const cost=Number(book.lastPurchasePrice??book.unitCost??book.cost);return Number.isFinite(cost)&&cost>=0?{unitCost:money(cost,true),costKnown:true,purchaseId:''}:{unitCost:0,costKnown:false,purchaseId:''};}
// New invoices freeze the source currency and its conversion independently of
// the selling currency. Legacy unitCost fields remain untouched for old replay.
function bookCostSnapshot737(d,bookId,warehouseId,date){
 const book=typeof bookId==='object'?bookId:find(d,'schoolBooks',bookId),baseCurrency=String(d.settings?.baseCurrency||'YER').toUpperCase();
 const unknown=(reason,extra={})=>({version:737,known:false,baseCurrency,unitCost:0,sourceCurrency:baseCurrency,exchangeRate:null,...extra,reason});
 const numericCost=value=>(typeof value==='number'||typeof value==='string'&&value.trim()!=='')&&Number.isFinite(Number(value));
 if(!book)return unknown('تعريف الكتاب غير موجود.');
 const purchases=rows(d,'bookPurchases').filter(p=>active(p)&&!p.cancelledAt&&!p.returnId&&!['draft','pending','void','voided','reversed'].includes(String(p.status||'').toLowerCase())&&same(p.warehouseId,warehouseId)&&String(p.date||p.createdAt||'').slice(0,10)<=date).sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')));
 for(const purchase of purchases){
  const line=rows(purchase,'lines').find(l=>l.itemType!=='other'&&same(l.bookId,book.id));if(!line)continue;
  const sourceCurrency=String(purchase.currency||baseCurrency).toUpperCase(),exchangeRate=sourceCurrency===baseCurrency?1:numericCost(purchase.exchangeRate)?Number(purchase.exchangeRate):NaN,unitCost=numericCost(line.unitCost)?Number(line.unitCost):NaN,source={purchaseId:purchase.id,sourceCurrency,exchangeRate:Number.isFinite(exchangeRate)&&exchangeRate>0?exchangeRate:null};
  if(!Number.isFinite(unitCost)||unitCost<0)return unknown('تكلفة شراء الكتاب غير صالحة.',source);
  if(source.exchangeRate==null)return unknown('فاتورة شراء الكتاب بلا سعر صرف محفوظ صالح.',source);
  const value=unitCost*source.exchangeRate;if(!Number.isFinite(value)||value<0||!Number.isSafeInteger(Math.round(value*100)))return unknown('تكلفة الكتاب بعد التحويل غير صالحة.',source);
  return {version:737,known:true,baseCurrency,unitCost:value,...source};
 }
 // A catalog cost is already in the school's base currency. lastPurchasePrice
 // can come from another warehouse or a later purchase, so it is not evidence.
 const raw=book.unitCost??book.cost,cost=numericCost(raw)?Number(raw):NaN;
 if(!Number.isFinite(cost)||cost<0||!Number.isSafeInteger(Math.round(cost*100)))return unknown('لا توجد تكلفة شراء محفوظة للكتاب في المخزن والتاريخ المحددين.');
 return {version:737,known:true,baseCurrency,unitCost:cost,sourceCurrency:baseCurrency,exchangeRate:1};
}
function catalogUniformLine710(d,u,classId,input){
 const item=find(d,'schoolSupplies',input.itemId),warehouse=find(d,'schoolWarehouses',input.warehouseId),cls=find(d,'classes',classId);
 if(!active(item)||item.type!=='uniform'||item.parentItemId||item.uniformGradeId571||item.uniformPolicyId734||Array.isArray(item.uniformComponents584))throw Error('اختر قطعة زي مستقلة؛ زي الصف يُختار من بند الرسوم المرتبط بسياسته.');
 const scope=rolePermissions453();
 if(!active(warehouse)||!active(cls)||item.warehouseId&&!same(item.warehouseId,warehouse.id)||
    [item,warehouse,cls].some(r=>!scope.recordAllowed(d,u,r,{module:'finance',dataType:'financial'}))||
    [item,warehouse].some(r=>r.branchId&&cls.branchId&&!same(r.branchId,cls.branchId)))throw Error('صنف الزي أو مخزنه خارج نطاق فصل الطالب.');
 const price=money(item.salePrice,true);
 if(price<=0||Number(input.unitPrice)!==price)throw Error('تغير سعر الزي أو لم يُحدد. راجع سعر الصنف ثم أعد فتح الفاتورة.');
 return {type:'inventory',itemType:'supply',catalogUniform710:true,itemId:String(item.id),name:name(item),warehouseId:String(warehouse.id),quantity:invoiceQuantity325(input.quantity,name(item)),unitPrice:price,revenueAccountId:'4102-BOOKS'};
}
function invoiceRecord(d,u,x,old){if(Object.hasOwn(x,'accountingVersion737')&&(x.accountingVersion737!==737||old&&old.accountingVersion737!==x.accountingVersion737))throw Error('إصدار التكامل المحاسبي للفاتورة غير صالح أو يغيّر فاتورة تاريخية.');const accounting737=old?.accountingVersion737===737||x.accountingVersion737===737;assertDocumentDateOpen325(d,x.date||old?.date);if(old)assertDocumentDateOpen325(d,old.date||old.createdAt);const selectedTerm=String(x.term||'').trim();if(selectedTerm&&!['الفصل الأول','الفصل الثاني','السنة كاملة'].includes(selectedTerm))throw Error('الفصل الدراسي غير صحيح.');assertTermOpen(d,selectedTerm);const s=enrolled(d,x.classId).find(s=>same(s.id,x.studentId));if(!s)throw Error('اختر طالباً مسجلاً في الفصل والسنة المحددين.');const number=old?.number||nextDocumentNumber(d,'invoice');if(!x.items?.length)throw Error('حدد بند رسوم واحداً على الأقل.');const settings=feeSettings(),bookIds=new Set(),items=x.items.map(l=>{if(l.type==='inventory'&&l.catalogUniform710===true){const line=catalogUniformLine710(d,u,x.classId,l),key='uniform:'+line.itemId;if(bookIds.has(key))throw Error('تكرر صنف الزي في الفاتورة.');bookIds.add(key);return line;}if(l.type==='book'){const b=find(d,'schoolBooks',l.bookId);if(!active(b))throw invoiceValidation325('BOOK_UNAVAILABLE','الكتاب «'+(name(b)||l.bookId||'غير محدد')+'» غير موجود أو موقوف؛ راجع تعريف الكتب قبل الحفظ.',{bookId:l.bookId});if(!bookMatchesClass489(d,b,x.classId))throw invoiceValidation325('BOOK_CLASS_MISMATCH','الكتاب «'+name(b)+'» لا يخص الفصل «'+(name(find(d,'classes',x.classId))||x.classId)+'»؛ اختر كتاباً لهذا الفصل.',{bookId:b.id,classId:x.classId});const warehouse=find(d,'schoolWarehouses',l.warehouseId);if(!active(warehouse))throw invoiceValidation325('WAREHOUSE_UNAVAILABLE','مخزن الكتاب «'+name(b)+'» ('+(name(warehouse)||l.warehouseId||'غير محدد')+') غير موجود أو موقوف؛ اختر مخزناً فعالاً.',{bookId:b.id,warehouseId:l.warehouseId});if(bookIds.has(String(b.id)))throw invoiceValidation325('DUPLICATE_INVOICE_ITEM','لا يمكن تكرار الكتاب «'+name(b)+'» نفسه داخل الفاتورة. عدل كمية السطر الموجود.',{bookId:b.id});bookIds.add(String(b.id));const cost=old?.items?.find(i=>i.type==='book'&&same(i.bookId,b.id))&&String(old.date||'')===String(x.date||'')?{unitCost:old.items.find(i=>i.type==='book'&&same(i.bookId,b.id)).unitCost,costKnown:old.items.find(i=>i.type==='book'&&same(i.bookId,b.id)).costKnown,purchaseId:old.items.find(i=>i.type==='book'&&same(i.bookId,b.id)).purchaseId}:bookCostSnapshot(d,b,String(x.date||new Date().toISOString()).slice(0,10));return {type:'book',bookId:b.id,name:b.name,classId:b.classId,subjectId:b.subjectId,warehouseId:l.warehouseId,quantity:invoiceQuantity325(l.quantity,name(b)),unitPrice:money(l.unitPrice??bookPrice(d,b),true),unitCost:cost.unitCost,costKnown:cost.costKnown,purchaseId:cost.purchaseId,revenueAccountId:'4102-BOOKS',...(accounting737?{bookCost737:(old?.items?.find(i=>i.type==='book'&&same(i.bookId,b.id)&&same(i.warehouseId,l.warehouseId))?.bookCost737&&String(old.date||'')===String(x.date||'')?copyRecord725(old.items.find(i=>i.type==='book'&&same(i.bookId,b.id)).bookCost737):bookCostSnapshot737(d,b,l.warehouseId,String(x.date||new Date().toISOString()).slice(0,10)))}:{})};}const fp=l.feePlanId?feeDefinition(d,l.feePlanId,x.classId):null;if(l.feePlanId&&!fp)throw invoiceValidation325('FEE_DEFINITION_UNAVAILABLE','بند الرسوم «'+(l.name||name(find(d,'feePlans',l.feePlanId))||name(find(d,'feeRangePlans',l.feePlanId))||l.feePlanId)+'» ('+l.feePlanId+') غير فعال أو لا يخص الفصل والسنة والفرع المحددين؛ افتح تعريفات الرسوم وصحح البند.',{feePlanId:l.feePlanId,classId:x.classId,yearId:d.settings.academicYearId});if(fp?.term&&selectedTerm&&!termMatches(fp,selectedTerm))throw Error('بند الرسوم لا يخص الفصل الدراسي المحدد.');const feeLine={...l,name:String(l.name||fp?.name||'').trim(),unitPrice:l.unitPrice??fp?.amount,term:l.term||fp?.term||selectedTerm};if(transportLike(feeLine))return normalizeTransportItem(d,{...feeLine,revenueAccountId:feeLine.revenueAccountId||fp?.revenueAccountId||'4103-OTHER',collectionAccountId:feeLine.collectionAccountId||fp?.collectionAccountId||''},x.studentId,selectedTerm);if(!feeLine.name)throw Error('اكتب اسم بند الرسوم.');return {type:'fee',feePlanId:l.feePlanId||'',name:feeLine.name,definitionName:l.definitionName||'',routeId:l.routeId||'',term:feeLine.term,quantity:invoiceQuantity325(l.quantity??1,feeLine.name),unitPrice:money(feeLine.unitPrice,true),...(fp&&settings?.snapshot?settings.snapshot(fp):{}),...((fp&&String(fp.serviceCode||'').startsWith('uniform571:'))?{uniform571:settings.uniformInvoiceSnapshot571(d,fp,x.classId,l.quantity??1,feeLine.unitPrice)}:{})};});if(old?.items){const frozen=['uniform571','feeDefinitionVersion','feeType','serviceCode','revenueAccountId','collectionAccountId','minimumPayment','dueDate','allowDiscount','feeYearId','feeBranchId','feeSchoolType'];for(const item of items){if(item.type!=='fee'||!item.feePlanId)continue;const prior=old.items.find(x=>x.type==='fee'&&same(x.feePlanId,item.feePlanId));if(prior)for(const field of frozen)if(Object.prototype.hasOwnProperty.call(prior,field))item[field]=prior[field];}}assertUniqueFeeItems(d,{...x,term:selectedTerm},items,old?.id||'');assertInvoiceStock325(d,items,old);const finance=typeof module==='object'&&module.exports?require('./finance-core.js'):window.SchoolFinanceCore;if(!finance?.assertInvoiceAccounts)throw Error('خدمة فحص حسابات الفاتورة غير جاهزة؛ أعد فتح الشاشة.');finance.assertInvoiceAccounts(d,{id:x.id,studentId:s.id,studentName:name(s),items});const amount=round(items.reduce((a,l)=>a+l.quantity*l.unitPrice,0)),discount=money(x.discount||0,true);if(discount>amount)throw Error('الخصم أكبر من قيمة الفاتورة.');if(amount-discount<0||amount-discount===0&&x.freeTuition!==true)throw Error('يجب أن تكون الفاتورة أكبر من صفر، إلا عند اعتماد إعفاء كامل للطالب.');const minimumPayment=round(Math.max(Number(x.minimumPayment||0),...items.map(l=>Number(l.minimumPayment||0))));return {...old,...x,id:old?.id||x.id,term:selectedTerm,request:copyRecord725(x),items,studentName:name(s),number,amount,discount,total:round(amount-discount),minimumPayment,paid:Number(old?.paid||0),currency:old?.currency||systemCurrency(d),yearId:old?.yearId||d.settings.academicYearId,branchId:old?.branchId||find(d,'classes',x.classId)?.branchId||'',status:'posted',source:'erp',description:items.map(l=>l.name).join('، '),feeSettingsSnapshotAt:old?.feeSettingsSnapshotAt||new Date().toISOString(),createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString(),createdBy:old?.createdBy||u.id,updatedBy:u.id,cancelled:false,deletedAt:''};}
function invoice(d,u,x){requireDocument495(d,u,'invoice','add');init(d);assertInvoiceBookPrices325(d,x.items);const old=idCheck(d,'invoices',x);if(old&&JSON.stringify(old.request)===JSON.stringify(x))return old;if(old)throw Error('الفاتورة موجودة بالفعل؛ استخدم زر التعديل لتصحيحها.');assertYearOpen(d,u,d.settings.academicYearId);const r=invoiceRecord(d,u,x,null),direct=r.items.filter(i=>i.uniform571?.directTailor584===true&&Number(i.uniform571.unitCost)>0),auto=direct.length>0&&admin(u)&&!u.branchId&&canDocument495(d,u,'purchase','add'),stockUniform=r.items.some(i=>i.catalogUniform710||i.uniform571?.stockManaged708),backup=auto||r.accountingVersion737===737?postingBackup683(d):null;
 const policy=d.settings.financeManagement292||{},savedPolicy=rows(d,'financialPolicies292').find(x=>x.id==='FIN-POLICY-292'&&x.active!==false);
 const needsApproval=savedPolicy&&String(savedPolicy.updatedAt||'')>String(policy.updatedAt||'')?savedPolicy.requireApproval===true:policy.requireApproval===true;
 const transport=typeof module==='object'&&module.exports?require('./transport-management292-core.js'):globalThis.SchoolTransportManagement292Core;for(const line of r.items.filter(i=>i.isTransport)){if(transport?.invoiceService695){const range=transport.invoiceService695(d,r,line,currentTransportAssignment(d,r.studentId,r.yearId));if(!range)throw Error('تعذر تحديد فترة خدمة النقل. راجع التواريخ والتقويم قبل إصدار الفاتورة.');line.servicePeriod695=range;}}d.invoices=d.invoices||[];d.invoices.push(r);invalidateStock();try{if(d.settings.offlineSalesBackorder===false)validateStock(d);assertSharedStock489(d,r.items);updateInvoiceStockState(d,r);
 const stockFinance=(stockUniform||r.accountingVersion737===737)&&!needsApproval&&!auto?(typeof module==='object'&&module.exports?require('./finance-core.js'):globalThis.SchoolFinanceCore):null;
 if(stockFinance){stockFinance.assertFinancialDateOpen(d,r.date,r.yearId);stockFinance.assertInvoiceAccounts(d,r);}
 syncTransportAssignment(d,r,u);if(stockFinance)stockFinance.postInvoiceJournal(d,u,r);
 if(auto&&(r.accountingVersion737!==737||!needsApproval)){const U=typeof module==='object'&&module.exports?require('./school-uniform555-core.js'):globalThis.SchoolUniform555,F=typeof module==='object'&&module.exports?require('./finance-core.js'):globalThis.SchoolFinanceCore;if(!U?.recognizeCost571||!F?.postInvoiceJournal)throw Error('خدمة ترحيل تكلفة التفصيل غير جاهزة.');F.postInvoiceJournal(d,u,r);for(const item of direct)U.recognizeCost571(d,u,{invoiceId:r.id,feePlanId:item.feePlanId,date:r.date});}}catch(e){if(backup){restorePosting683(d,backup);}else d.invoices.pop();invalidateStock();throw e;}return r;}
function updateInvoice(d,u,id,x){requireDocument495(d,u,'invoice','edit');init(d);assertInvoiceBookPrices325(d,x.items);const old=find(d,'invoices',id);if(!old||!active(old))throw Error('الفاتورة غير متاحة للتعديل.');assertYearOpen(d,u,old.yearId||d.settings.academicYearId);if(Number(old.paid||0)>0)throw Error('لا يمكن تعديل فاتورة لها سند قبض. اعكس سندات القبض أولاً لحماية الحسابات.');if(rows(d.v12||{},'journalEntries').some(j=>j.sourceType==='invoice'&&same(j.sourceId,id)&&j.status!=='draft'))throw Error('الفاتورة مرتبطة بقيد إصدار محاسبي؛ أصدر مردوداً ثم فاتورة مصححة للحفاظ على سجل الأستاذ.');const snapshot=copyRecord725(old),assignmentSnapshot=copyRecord725(rows(d,'transportAssignments')),next=invoiceRecord(d,u,{...x,id:old.id},old);Object.assign(old,next);invalidateStock();try{if(d.settings.offlineSalesBackorder===false)validateStock(d);assertSharedStock489(d,old.items);updateInvoiceStockState(d,old);syncTransportAssignment(d,old,u);}catch(e){restoreRecord725(old,snapshot);d.transportAssignments=assignmentSnapshot;invalidateStock();throw e;}return old;}
function cancelInvoiceTransport(d,u,invoice){const T=typeof window!=='undefined'?window.SchoolTransportManagement292Core:require('./transport-management292-core.js');for(const row of rows(d,'transportAssignments').filter(x=>same(x.invoiceId,invoice.id)&&active(x))){const before=copyRecord725(row),created=(d.v12?.operationLedger||[]).find(x=>x.kind==='transportManagement292'&&x.action==='invoice_subscription'&&same(x.recordId,row.id)&&same(x.after?.invoiceId,invoice.id));if(created?.before){for(const key of Object.keys(row))delete row[key];Object.assign(row,copyRecord725(created.before),{updatedAt:new Date().toISOString()});}else Object.assign(row,{active:false,status:'cancelled',cancelledAt:new Date().toISOString(),cancelledBy:u.id,updatedAt:new Date().toISOString()});if(T?.audit)T.audit(d,u,'invoice_subscription_cancel','transportAssignments',row.id,before,row,'إلغاء اشتراك فاتورة النقل '+invoice.id);}}

function cancelInvoice(d,u,id){requireRight(d,u,'finance','delete');const i=find(d,'invoices',id);if(!i||!active(i))return false;if(rows(d,'studentInvoiceReturns').some(r=>active(r)&&r.transportCreditVersion737===737&&same(r.invoiceId,id)))throw Error('الفاتورة مرتبطة بتسوية نقل ورصيد طالب؛ لا تلغ أصلها منفردًا.');if(rows(d,'studentItemDeliveries292').some(r=>active(r)&&r.status==='delivered'&&!r.returnedAt&&same(r.invoiceId,id)))throw Error('سجّل مرتجع الزي أو الصنف المرتبط قبل إلغاء فاتورته.');if(rows(d,'bookPurchases').some(p=>active(p)&&same(p.uniformInvoiceId571,id)&&directUniformPurchase584(d,p)))throw Error('اعكس مستحق الخياط المرتبط أولًا قبل إلغاء فاتورة الطالب.');assertYearOpen(d,u,i.yearId||d.settings.academicYearId);if(Number(i.paid)>0||rows(d,'financialVouchers').some(v=>active(v)&&same(v.invoiceId,id)))throw Error('اعكس سندات التحصيل المرتبطة أولاً قبل إلغاء الفاتورة.');const backup=i.accountingVersion737===737?postingBackup683(d):null;
 try{reverseDocumentJournal(d,u,'invoice',i);
  if(i.accountingVersion737===737){const finance=typeof module==='object'&&module.exports?require('./finance-core.js'):globalThis.SchoolFinanceCore;if(!finance?.reverseBookCost737)throw Error('خدمة عكس تكلفة الكتب غير جاهزة.');finance.reverseBookCost737(d,u,i,{reason:'إلغاء فاتورة الطالب'});}
  const at=new Date().toISOString();Object.assign(i,{cancelled:true,status:'cancelled',cancelledAt:at,updatedAt:at,cancelledBy:u.id});cancelInvoiceTransport(d,u,i);return true;
 }catch(error){if(backup)restorePosting683(d,backup);invalidateStock();throw error;}
}
function deleteInvoice(d,u,id){requireRight(d,u,'finance','delete');init(d);const i=find(d,'invoices',id);if(!i)throw Error('الفاتورة غير موجودة.');if(!active(i))return false;assertYearOpen(d,u,i.yearId||d.settings.academicYearId);const vouchers=rows(d,'financialVouchers').filter(v=>active(v)&&same(v.invoiceId,id)),payments=rows(d,'payments').filter(p=>active(p)&&same(p.invoiceId,id));if(Number(i.paid||0)>0||vouchers.length||payments.length)throw Error('اعكس سندات القبض المرتبطة قبل إلغاء الفاتورة.');const soldBooks=new Set((i.items||[]).filter(line=>line.type==='book').map(line=>String(line.bookId))),received=rows(d,'bookDistributions').filter(row=>same(row.studentId,i.studentId)&&row.received===true&&soldBooks.has(String(row.bookId))&&(!i.yearId||!row.yearId||same(row.yearId,i.yearId)));if(received.length)throw Error('لا يمكن إلغاء الفاتورة لأن الطالب استلم كتاباً مرتبطاً بها. ألغِ استلام الكتب أولاً من شاشة توزيع الكتب.');const result=cancelInvoice(d,u,id);invalidateStock();return result;}
function rate(d,code){const c=find(d,'currencies',code);if(code===(d.settings?.baseCurrency||'YER'))return 1;if(!active(c)||!Number.isFinite(Number(c.rate))||Number(c.rate)<=0)throw Error('حدد سعر صرف '+code+' مقابل الريال اليمني من العملات.');return Number(c.rate);}
function invoiceCurrency(d,i){return i?.currency||d.settings?.legacyCurrency||(/س|SAR|سعود/i.test(d.settings?.currency||'')?'SAR':'YER');}
function nextStudentNumber(d){init(d);const p=d.settings.studentNumbering,prefix=String(p.prefix||''),digits=Math.max(1,Math.min(12,Number(p.digits)||5));let n=Math.max(1,Number(p.start)||1);const taken=new Set(rows(d,'students').flatMap(s=>[String(s.studentNo||''),String(s.code||'')]));while(taken.has(prefix+String(n).padStart(digits,'0')))n++;return prefix+String(n).padStart(digits,'0');}
function seats(d,u,x){
 requireRight(d,u,'academic','edit');
 const academic=typeof module==='object'&&module.exports?require('./academic-core.js'):globalThis.SchoolAcademicCore;
 academic.requireOpenYear(d);init(d);
 const classId=x.classId,year=d.settings.academicYearId,exam=String(x.exam||'').trim(),prefix=String(x.prefix||''),start=quantity(x.start);
 if(!exam||exam.length>120||prefix.length>32||/[\r\n]/.test(prefix))throw Error('أدخل اسم فترة الاختبار حتى 120 حرفًا وبادئة رقم الجلوس حتى 32 حرفًا.');
 const pupils=[...new Map(enrolled(d,classId).map(s=>[String(s.id),s])).values()].sort((a,b)=>name(a).localeCompare(name(b),'ar')||String(a.id).localeCompare(String(b.id)));
 if(!pupils.length)throw Error('لا يوجد طلاب في الفصل المحدد.');
 const selected=new Set(pupils.map(s=>String(s.id))),existing=new Map(),otherNumbers=new Set();
 for(const seat of d.examSeats.filter(r=>same(r.yearId,year)&&r.exam===exam)){
  const id=String(seat.studentId);
  if(!selected.has(id)){otherNumbers.add(String(seat.number));continue;}
  if(existing.has(id))throw Error('للطالب أكثر من رقم جلوس محفوظ لهذه الفترة. راجع السجلات قبل إعادة التوليد.');
  existing.set(id,seat);
 }
 const plan=pupils.map((p,i)=>({p,old:existing.get(String(p.id)),number:prefix+String(start+i)}));
 if(plan.some(r=>otherNumbers.has(r.number)))throw Error('أرقام الجلوس تتعارض مع فصل آخر. غيّر البداية.');
 const canonical=p=>'SEAT-'+year+'-'+encodeURIComponent(exam)+'-'+p.id;
 const storedIds=new Set(d.examSeats.map(r=>String(r.id)));
 if(plan.some(({p,old})=>!old&&storedIds.has(canonical(p))))throw Error('هوية رقم الجلوس مرتبطة بسجل آخر. راجع السجل قبل التوليد.');
 const stamp=new Date().toISOString();
 return plan.map(({p,old,number})=>{
  if(old){if(String(old.number)!==number||!same(old.classId,classId))Object.assign(old,{number,classId,updatedAt:stamp});return old;}
  const row={id:canonical(p),yearId:year,exam,studentId:p.id,classId,number,updatedAt:stamp};
  d.examSeats.push(row);return row;
 });
}
function libraryAvailable(d,id){return Number(find(d,'schoolLibrary',id)?.quantity||0)-rows(d,'libraryLoans').filter(x=>same(x.bookId,id)&&active(x)&&!x.returnedAt).reduce((n,x)=>n+Number(x.quantity||1),0);}
function lend(d,u,x){requireRight(d,u,'library','add');init(d);if(idCheck(d,'libraryLoans',x))return find(d,'libraryLoans',x.id);const qty=quantity(x.quantity||1);if(!active(find(d,'schoolLibrary',x.bookId))||libraryAvailable(d,x.bookId)<qty)throw Error('لا توجد نسخ كافية للإعارة.');if(!find(d,'students',x.studentId)&&!find(d,'staff',x.staffId))throw Error('حدد المستعير.');const r={...x,quantity:qty,yearId:d.settings.academicYearId,updatedAt:new Date().toISOString()};d.libraryLoans.push(r);return r;}
function bookInvoiceStudents(d,bookId){const students=new Set();for(const invoice of rows(d,'invoices'))if(active(invoice))for(const line of invoice.items||[])if(line.type==='book'&&same(line.bookId,bookId)&&Number(line.quantity||0)>0)students.add(String(invoice.studentId));return students;}
function hasBookInvoice(d,studentId,bookId){return bookInvoiceStudents(d,bookId).has(String(studentId));}
function distributionSearchIndex(d,classId,y=d.settings.academicYearId){const students=enrolled(d,classId,y),index=students.map(student=>({student,text:normName([name(student),student.studentNo,student.code,student.id].join(' '))}));return {students,search(query=''){const value=normName(query);return value?index.filter(entry=>entry.text.includes(value)).map(entry=>entry.student):students;}};}
const distributionActive328=row=>active(row)&&!row.deleted&&!['inactive','deleted','archived','canceled','مؤرشف','موقوف','محذوف'].includes(String(row.status||'').trim().toLowerCase());
function distributionClassStatus(d,classId,bookIds,y=d.settings.academicYearId,students=enrolled(d,classId,y)){
 const selected=new Set((bookIds||[]).map(String)),counts=new Map(),pairs=new Set();
 for(const row of rows(d,'bookDistributions'))if(distributionActive328(row)&&row.received===true&&same(row.yearId,y)&&same(row.classId,classId)&&selected.has(String(row.bookId))){const key=JSON.stringify([String(row.studentId),String(row.bookId)]);if(!pairs.has(key)){pairs.add(key);counts.set(String(row.studentId),(counts.get(String(row.studentId))||0)+1);}}
 const received=new Set(students.filter(student=>selected.size&&(counts.get(String(student.id))||0)===selected.size).map(student=>String(student.id)));
 return {students,counts,received,receivedCount:received.size,notReceivedCount:students.length-received.size,bookCount:selected.size};
}
function previewDistributionBatch(d,u,x){
 requireRight(d,u,'books','edit');const year=d.settings?.academicYearId;assertYearOpen(d,u,year);
 const students=enrolled(d,x.classId,year),studentMap=new Map(students.map(student=>[String(student.id),student])),ids=[...new Set((x.studentIds||[x.studentId]).filter(id=>id!=null&&String(id)!=='').map(String))],bookIds=[...new Set((x.bookIds||[x.bookId]).filter(id=>id!=null&&String(id)!=='').map(String))];
 if(!ids.length||!bookIds.length)throw Error('اختر الفصل والكتب والطلاب أولاً.');
 const books=new Map((x.received===false?rows(d,'schoolBooks').filter(book=>active(book)&&(bookMatchesClass489(d,book,x.classId)||rows(d,'bookDistributions').some(r=>active(r)&&same(r.classId,x.classId)&&same(r.yearId,year)&&same(r.bookId,book.id)))):curriculumBooks(d,x.classId)).map(book=>[String(book.id),book]));
 if(ids.some(id=>!studentMap.has(id))||bookIds.some(id=>!books.has(id)))throw Error('اختر طالباً وكتاباً من نفس الفصل.');
 const warehouseId=String(x.warehouseId||rows(d,'schoolWarehouses').find(active)?.id||'').trim(),warehouse=find(d,'schoolWarehouses',warehouseId);
 if(!active(warehouse))throw Error('اختر مخزناً فعالاً.');
 const locks=rows(d,'inventoryCounts292').some(row=>active(row)&&same(row.warehouseId,warehouseId)&&row.status==='counting');if(d.settings?.inventoryManagement292?.lockWarehouseDuringCount!==false&&locks)throw Error('المخزن مقفل مؤقتاً بسبب جرد جارٍ.');
 const warehouseRules=rows(d,'warehousePermissions292').filter(row=>active(row)&&same(row.warehouseId,warehouseId)&&(same(row.userId,u?.id)||row.role&&normName(row.role)===normName(u?.role)));if(!admin(u)&&warehouseRules.length&&!warehouseRules.some(row=>row.rights?.edit===true))throw Error('العملية خارج صلاحية المستخدم أو المخزن المحدد.');
 const pairKey=(studentId,bookId)=>JSON.stringify([String(studentId),String(bookId)]),prior=new Map(),byId=new Map(rows(d,'bookDistributions').map(row=>[String(row.id),row]));
 for(const row of rows(d,'bookDistributions'))if(distributionActive328(row)&&same(row.yearId,year)&&same(row.classId,x.classId)){const key=pairKey(row.studentId,row.bookId);if(!prior.has(key)||row.received===true)prior.set(key,row);}
 const entitlement=new Set(),reserved=new Map(),invoiceMap=new Map();
 for(const invoice of rows(d,'invoices'))if(active(invoice)&&same(invoice.yearId??year,year)){invoiceMap.set(String(invoice.id),invoice);for(const line of invoice.items||[])if(line.type==='book'&&bookIds.includes(String(line.bookId))&&Number(line.quantity)>0){const key=pairKey(invoice.studentId,line.bookId);entitlement.add(key);if(same(line.warehouseId,warehouseId))reserved.set(key,(reserved.get(key)||0)+Number(line.quantity));}}
 const received=x.received!==false,pending=[],existing=[],missingInvoices=[],demand=new Map(bookIds.map(id=>[id,{bookId:id,bookName:name(books.get(id)),warehouseId,warehouseName:name(warehouse),requested:0,covered:0}]));
 for(const studentId of ids)for(const bookId of bookIds){const key=pairKey(studentId,bookId),old=prior.get(key),id=old?.id||(ids.length===1&&bookIds.length===1&&x.id)||'BOOK-'+year+'-'+x.classId+'-'+studentId+'-'+bookId,collision=byId.get(String(id));
  if(collision&&(!same(collision.studentId,studentId)||!same(collision.bookId,bookId)||!same(collision.classId,x.classId)||!same(collision.yearId,year)))throw Error('معرف حركة الكتاب مرتبط بسجل آخر؛ راجع سجل التوزيع.');
  if(collision&&collision!==old)throw Error('معرف حركة الكتاب محفوظ في سجل سابق موقوف أو مؤرشف؛ راجع سجل التوزيع قبل اعتماد تسليم جديد.');
  if(old?.received===received){existing.push(old);continue;}
  if(received&&!entitlement.has(key))missingInvoices.push({studentId,studentName:name(studentMap.get(studentId)),bookId,bookName:name(books.get(bookId))});
  if(received){const entry=demand.get(bookId);entry.requested++;entry.covered+=Math.min(1,reserved.get(key)||0);}
  pending.push({id,old,student:studentMap.get(studentId),book:books.get(bookId)});
 }
 // Reservations already covered by invoices must not be subtracted twice.
 const groups=new Map(),extra=new Map();for(const row of rows(d,'inventoryReservations292'))if(active(row)&&row.itemType==='book'&&same(row.warehouseId,warehouseId)&&['active','approved'].includes(row.status)){const key=JSON.stringify([String(row.itemId),String(row.sourceId||'')]),entry=groups.get(key)||{bookId:String(row.itemId),sourceId:String(row.sourceId||''),quantity:0};entry.quantity+=Math.max(0,Number(row.quantity||0)-Number(row.consumedQuantity||0));groups.set(key,entry);}
 for(const entry of groups.values()){const invoice=invoiceMap.get(entry.sourceId),covered=active(invoice)?(invoice.items||[]).filter(line=>line.type==='book'&&same(line.bookId,entry.bookId)&&same(line.warehouseId,warehouseId)).reduce((sum,line)=>sum+Number(line.quantity||0),0):0;extra.set(entry.bookId,(extra.get(entry.bookId)||0)+Math.max(0,entry.quantity-covered));}
 invalidateStock();const physicalValues=stockSnapshot(d,true),availableValues=stockSnapshot(d,false),stockRows=[...demand.values()].map(entry=>{const physical=physicalValues.get(stockKey(entry.bookId,warehouseId))||0,available=Math.min(physical,(availableValues.get(stockKey(entry.bookId,warehouseId))||0)-(extra.get(entry.bookId)||0)+entry.covered);return {...entry,physical,available,shortage:entry.requested?Math.max(0,entry.requested-available):0};});
 return {yearId:year,classId:x.classId,warehouseId,received,pending,existing,missingInvoices,stock:stockRows,shortages:stockRows.filter(entry=>entry.shortage>0)};
}
function bookGiftCosts392(d,bookId,warehouseId,count){
 const lots=[];let quantity=0,value=0;const add=(q,c,rate=1,date='')=>{if(!Number.isFinite(q)||q<=0||!Number.isFinite(c)||c<0||!Number.isFinite(rate)||rate<=0)throw Error('راجع تكلفة توريد الكتاب قبل توزيعه مجانًا.');quantity+=q;value+=q*c*rate;lots.push({quantity:q,cost:c*rate,date:String(date)});};
 for(const purchase of rows(d,'bookPurchases'))if(active(purchase)&&purchase.inventorySource!=='goodsReceipt'&&same(purchase.warehouseId,warehouseId))for(const line of purchase.lines||[])if(same(line.bookId,bookId))add(Number(line.quantity),Number(line.unitCost),!purchase.currency||purchase.currency===d.settings.baseCurrency?1:Number(purchase.exchangeRate),purchase.date||purchase.createdAt);
 for(const movement of rows(d,'inventoryMovements292'))if(active(movement)&&movement.status==='posted'&&movement.itemType==='book'&&same(movement.itemId,bookId)&&same(movement.warehouseId,warehouseId)&&Number(movement.signedQuantity??movement.direction*movement.quantity)>0)add(Number(movement.signedQuantity??movement.direction*movement.quantity),Number(movement.unitCost),1,movement.createdAt||movement.date);
 const physical=physicalStock(d,bookId,warehouseId);if(!quantity||physical>quantity||round(value/quantity)<=0)throw Error('لا توجد تكلفة توريد موجبة مكتملة لهذا الكتاب؛ راجع تقييم المخزون قبل التوزيع المجاني.');
 if(d.settings.inventoryManagement292?.costingMethod!=='fifo')return Array(count).fill(round(value/quantity));
 lots.sort((a,b)=>a.date.localeCompare(b.date));let consumed=Math.max(0,quantity-physical),at=0;const costs=[];for(let i=0;i<count;i++){while(at<lots.length&&consumed>=lots[at].quantity){consumed-=lots[at].quantity;at++;}const cost=round(lots[at]?.cost||0);if(cost<=0)throw Error('تكلفة الدفعة التالية غير صالحة للتوزيع المجاني.');costs.push(cost);consumed++;}return costs;
}
function postBookGift392(d,u,row,returning){
 const A=typeof module==='object'&&module.exports?require('./accounting-v56-core.js'):globalThis.SchoolAccountingV56Core,sourceType=returning?'bookGiftReturn392':'bookGift392',sourceId=row.id+'-'+row.giftCycle392;
 const prior=rows(d.v12||{},'journalEntries').find(j=>j.sourceType===sourceType&&same(j.sourceId,sourceId));if(prior)throw Error('قيد التسليم موجود مسبقًا؛ راجع سند التسليم الأصلي.');
 const cost=Number(row.giftCost392);if(!Number.isFinite(cost)||cost<=0)throw Error('تكلفة سند التسليم المجاني غير صالحة.');
 const entry=A.postJournal(d,u,{number:(returning?'GIFT-RETURN-':'GIFT-')+sourceId,date:row.date,yearId:row.yearId,description:(returning?'استرجاع كتب مجانية — ':'توزيع كتب مجانية — ')+row.studentName+' — '+row.bookName,reference:row.freeReason,lines:[{accountId:'5102-GENERAL',debit:returning?0:cost,credit:returning?cost:0,studentId:row.studentId},{accountId:'1104-BOOKS',debit:returning?cost:0,credit:returning?0:cost}]});Object.assign(entry,{sourceType,sourceId,createdAt:row.decisionAt392,updatedAt:row.decisionAt392});return entry;
}
function distributeBatch(d,u,x){
 const plan=previewDistributionBatch(d,u,x);if(x.freeDelivery===true&&(!admin(u)||u.deletedAt||String(x.freeReason||'').trim().length<5))throw Error('التوزيع المجاني يحتاج مديرًا وسببًا موثقًا من خمسة أحرف.');if(plan.missingInvoices.length&&x.freeDelivery!==true)throw Error('لا يمكن توزيع الكتاب قبل وجود فاتورة للطالب تحتوي على هذا الكتاب: '+plan.missingInvoices.slice(0,3).map(row=>row.studentName+' — '+row.bookName).join('، ')+'.');
 if(plan.shortages.length){const error=Error('المخزون غير كافٍ؛ لم يُعتمد أي تسليم. '+plan.shortages.map(row=>row.bookName+' — '+row.warehouseName+': المطلوب '+row.requested+'، المتاح '+row.available+'، الناقص '+row.shortage).join('؛ ')+'.');error.code='BOOK_DISTRIBUTION_STOCK_SHORTAGE';error.details=plan.shortages;throw error;}
 plan.pending.sort((a,b)=>String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);
 const gifts=new Set(plan.missingInvoices.map(r=>JSON.stringify([String(r.studentId),String(r.bookId)]))),costs=new Map(),bookPlans=new Map();if(plan.received){for(const entry of plan.pending){const id=String(entry.book.id),list=bookPlans.get(id)||[];list.push(entry);bookPlans.set(id,list);}for(const [bookId,entries]of bookPlans)if(entries.some(e=>gifts.has(JSON.stringify([String(e.student.id),bookId])))){const values=bookGiftCosts392(d,bookId,plan.warehouseId,entries.length);entries.forEach((entry,i)=>costs.set(String(entry.id),values[i]));}}
 // Snapshot only rows this synchronous batch can mutate; preserve every historical row and the complete financial rollback.
 const rollback={distributions:rows(d,'bookDistributions').slice(),changed:new Map(plan.pending.filter(entry=>entry.old).map(entry=>[entry.old,{...entry.old}])),entries:rows(d.v12||{},'journalEntries').slice(),lines:rows(d.v12||{},'journalLines').slice()},stamp=new Date().toISOString(),className=name(find(d,'classes',plan.classId)),records=plan.existing.slice();d.bookDistributions=rows(d,'bookDistributions');
 try{
 for(const entry of plan.pending){const old=entry.old,record={...old,id:entry.id,yearId:plan.yearId,classId:plan.classId,className,studentId:entry.student.id,studentName:name(entry.student),bookId:entry.book.id,bookName:name(entry.book),quantity:1,warehouseId:plan.received?plan.warehouseId:(old?.warehouseId||plan.warehouseId),received:plan.received,receivedAt:plan.received?(old?.receivedAt||x.receivedAt||stamp):'',receivedBy:plan.received?(old?.receivedBy||x.receivedBy||u.id):'',receivedByName:plan.received?(old?.receivedByName||name(u)||u.username||''):'',date:plan.received?String(old?.receivedAt||x.receivedAt||stamp).slice(0,10):String(stamp).slice(0,10),updatedAt:stamp,decisionAt392:stamp,updatedBy:u.id};
 if(plan.received&&gifts.has(JSON.stringify([String(entry.student.id),String(entry.book.id)]))){Object.assign(record,{freeDelivery:true,freeReason:String(x.freeReason).trim(),giftCost392:costs.get(String(entry.id)),giftCycle392:Number(old?.giftCycle392||0)+1});delete record.giftReturnJournalId392;record.giftJournalId392=postBookGift392(d,u,record,false).id;}else if(!plan.received&&old?.freeDelivery===true){record.giftReturnJournalId392=postBookGift392(d,u,record,true).id;}else if(plan.received&&old?.freeDelivery===true){record.freeDelivery=false;}
 if(old)Object.assign(old,record);else d.bookDistributions.push(record);records.push(old||record);}
 }catch(error){for(const [row,previous] of rollback.changed){for(const key of Object.keys(row))if(!Object.prototype.hasOwnProperty.call(previous,key))delete row[key];Object.assign(row,previous);}d.bookDistributions=rollback.distributions;d.v12.journalEntries=rollback.entries;d.v12.journalLines=rollback.lines;invalidateStock();throw error;}
 invalidateStock();return {...plan,records,changedCount:plan.pending.length};
}
function distribute(d,u,x){return distributeBatch(d,u,{...x,studentIds:[x.studentId],bookIds:[x.bookId],received:x.received===true}).records[0];}
function distributionStatus(d,classId,bookId,y=d.settings.academicYearId){return distributionClassStatus(d,classId,[bookId],y);}
// Activity records use the existing JSON collections and immutable transport.
// This validator is shared by the active forms and the native server guard.
function activityEqual475(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&activityEqual475(a[k],b[k]));}
function activityRows475(d,key){return key==='morningAssembly'?rows(d.v12||{},key):rows(d,key);}
function activityScope475(d,u,row){const R=rolePermissions453();if(R?.isSystemAdmin?.(u))return;if(R?.recordAllowed&&!R.recordAllowed(d,u,row,{module:'activities',dataType:'academic'})||u?.branchId&&(!R?.recordBranch?.(d,row)||!same(R.recordBranch(d,row),u.branchId)))throw Error('البرنامج خارج نطاق الفصل أو الفرع المسموح لحسابك.');}
function activityYearOpen475(d){const current=d.settings?.academicYearId,y=rows(d,'years').find(y=>same(y.id,current));if(!y||rows(d.settings||{},'closedYearIds').some(v=>same(v,current))||rows(d.v12||{},'yearClosings').some(c=>active(c)&&c.status==='posted'&&same(c.fromYearId,current))||y.closed||y.locked||y.archived||['closed','locked','archived','مغلق','مقفل'].includes(y.status))throw Error('برامج الإذاعة والطابور تحتاج السنة الحالية المفتوحة.');return y;}
function activityValidate475(d,u,key,row,prior=null){
 if(!['radioPrograms','morningAssembly','radioSegments'].includes(key))throw Error('نوع البرنامج غير صالح.');
 const deleting=!!row?.deletedAt;requireRight(d,u,'activities',deleting?'delete':prior?'edit':'add');
 if(!row||!['string','number'].includes(typeof row.id)||!String(row.id).trim()||String(row.id).length>200||prior&&!activityEqual475(prior.id,row.id))throw Error('هوية البرنامج أو الفقرة ثابتة وغير قابلة للتغيير.');
 const mutable=key==='radioSegments'?['name','content','active','updatedAt','updatedBy','deletedAt','deletedBy']:['date','time','end','classId','staffId','topics','segmentIds','participants','yearId','active','updatedAt','updatedBy','deletedAt','deletedBy','studentId','studentName','studentSegment'];
 const allowed=new Set(['id','createdAt','createdBy',...mutable]);
 for(const k of new Set([...Object.keys(prior||{}),...Object.keys(row)]))if((!allowed.has(k)||prior&&['id','createdAt'].includes(k))&&(!prior||!activityEqual475(prior[k],row[k])))throw Error('حقل البرنامج غير مسموح أو تاريخي ثابت: '+k);
 if(!prior&&!(key==='radioSegments'&&row.createdBy==null&&same(row.updatedBy,u.id))&&!same(row.createdBy,u.id)||prior&&!activityEqual475(prior.createdBy,row.createdBy)&&!same(row.createdBy,u.id)||!activityEqual475(prior?.updatedBy,row.updatedBy)&&row.updatedBy!=null&&!same(row.updatedBy,u.id))throw Error('منشئ البرنامج أو معدله لا يطابق المنفذ.');
 for(const k of ['createdAt','updatedAt','deletedAt'])if(row[k]!=null&&(typeof row[k]!=='string'||!Number.isFinite(Date.parse(row[k]))||new Date(row[k]).toISOString()!==row[k]))throw Error('تاريخ تدقيق البرنامج غير صالح.');
 if(row.active!=null&&typeof row.active!=='boolean')throw Error('حالة البرنامج غير صالحة.');
 if(prior?.deletedAt&&!activityEqual475(prior,row))throw Error('البرنامج المحذوف يحتفظ بأصله التاريخي.');
 const current=d.settings?.academicYearId,y=activityYearOpen475(d);
 if(key!=='radioSegments'&&(!same(row.yearId,current)||prior&&!same(prior.yearId,current)))throw Error('برامج الإذاعة والطابور تحتاج السنة الحالية المفتوحة.');
 const scope=key==='radioSegments'?{yearId:current}:row;activityScope475(d,u,scope);if(prior)activityScope475(d,u,key==='radioSegments'?{yearId:current}:prior);
 if(deleting){if(row.deletedBy!=null&&!same(row.deletedBy,u.id))throw Error('الحذف يحتاج أصل البرنامج ومنفذه.');if(prior){const allowedDelete=new Set(['deletedAt','deletedBy','updatedAt','updatedBy']);for(const k of new Set([...Object.keys(prior),...Object.keys(row)]))if(!allowedDelete.has(k)&&!activityEqual475(prior[k],row[k]))throw Error('الحذف المنطقي لا يغير محتوى البرنامج أو مشاركيه.');return row;}requireRight(d,u,'activities','add');}
 const text=(v,max,required=false)=>typeof v==='string'&&v.length<=max&&(!required||!!v.trim());
 if(key==='radioSegments'){if(!text(row.name,150,true)||!text(row.content??'',20000))throw Error('اسم الفقرة ومحتواها غير صالحين.');return row;}
 const day=row.date;if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T12:00:00Z'))||new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day||y.start&&day<y.start||y.end&&day>y.end)throw Error('تاريخ البرنامج غير صالح أو خارج السنة الدراسية.');
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.end)||row.end<=row.time)throw Error('وقت نهاية البرنامج يجب أن يكون بعد بدايته في اليوم نفسه.');
 if(!text(row.topics,20000,true))throw Error('اكتب فقرات البرنامج وتفاصيله حتى 20000 حرف.');
 const staff=find(d,'staff',row.staffId);if(!active(staff))throw Error('المشرف المسؤول غير موجود أو غير فعال.');
 const cls=row.classId?find(d,'classes',row.classId):null;if(key==='radioPrograms'&&!cls||row.classId&&(!active(cls)||(cls.yearId||cls.academicYearId)&&!same(cls.yearId||cls.academicYearId,current)))throw Error('اختر فصلًا فعالًا من السنة الحالية.');
 if(u.branchId&&u.isFullAdmin!==true&&String(u.username||'').toLowerCase()!=='admin'&&staff.branchId&&!same(u.branchId,staff.branchId))throw Error('المشرف المسؤول خارج نطاق فرع الحساب.');
 const segments=row.segmentIds??[],participants=row.participants??[];
 if(!Array.isArray(segments)||segments.length>200||segments.some(id=>!['string','number'].includes(typeof id)||!String(id))||new Set(segments.map(String)).size!==segments.length||!Array.isArray(participants)||participants.length>200)throw Error('قائمة الفقرات أو المشاركين غير صالحة أو مكررة.');
 if(key==='morningAssembly'&&(segments.length||participants.length||row.studentId))throw Error('ربط فقرات الطلاب يخص برنامج الإذاعة.');
 const previousIds=new Set((prior?.segmentIds||[]).map(String));for(const id of segments){const segment=find(d,'radioSegments',id);if(!segment||!active(segment)&&!previousIds.has(String(id)))throw Error('الفقرة المختارة غير موجودة أو موقوفة.');}
 const students=new Map(enrolled(d,row.classId,current).map(s=>[String(s.id),s])),seen=new Set();
 for(const part of participants){if(!part||typeof part!=='object'||Array.isArray(part)||Object.keys(part).some(k=>!['segmentId','studentId'].includes(k))||!segments.some(id=>same(id,part.segmentId))||seen.has(String(part.segmentId))||!students.has(String(part.studentId)))throw Error('كل فقرة تحتاج طالبًا مقيدًا في فصل البرنامج دون تكرار.');seen.add(String(part.segmentId));}
 if(row.studentId&&(!students.has(String(row.studentId))||!text(row.studentSegment,150,true)||!text(row.studentName??'',250)))throw Error('الطالب أو فقرته لا يطابقان الفصل المسؤول عن الإذاعة.');
 return row;
}
function activityFamily475(d,student,live=true){
 const P=typeof module==='object'&&module.exports?require('./portal-core.js'):globalThis.SchoolPortalCore,guardians=new Set([student?.guardianId,student?.parentId].filter(v=>v!=null&&v!=='').map(String));
 for(const link of rows(d,'studentGuardians292').concat(rows(d,'guardianLinks')))if(active(link)&&!link.cancelledAt&&!['pending','rejected','cancelled','deleted'].includes(String(link.status||''))&&same(link.studentId,student?.id)&&(link.guardianId||link.parentId))guardians.add(String(link.guardianId||link.parentId));
 return rows(d,'users').filter(u=>{const role=P?.profileRole?.(u)||String(u.role||'');return ((role==='student'&&same(u.studentId,student?.id))||(role==='parent'&&guardians.has(String(u.guardianId||u.parentId||''))))&&(!live||activeUser453(u)&&P?.can?.(d,u,'notifications','view')!==false);}).map(u=>u.id);
}
function activitySave475(d,u,key,input,options={}){
 const all=activityRows475(d,key),prior=all.find(r=>same(r.id,input.id)),at=new Date().toISOString(),row={...(prior||{}),...input,updatedAt:at,updatedBy:u.id,createdBy:prior?.createdBy??u.id};if(!prior)row.createdAt=at;
 activityValidate475(d,u,key,row,prior);
 const additions=[];if(key==='radioPrograms'){
  const oldPairs=new Set((prior?.participants||[]).map(p=>String(p.segmentId)+'|'+String(p.studentId))),pending=(row.participants||[]).filter(p=>!oldPairs.has(String(p.segmentId)+'|'+String(p.studentId))).map(p=>({...p,title:find(d,'radioSegments',p.segmentId)?.name||''}));
  if(row.studentId&&(!same(row.studentId,prior?.studentId)||row.studentSegment!==prior?.studentSegment))pending.push({segmentId:'',studentId:row.studentId,title:row.studentSegment});
  const used=new Set(rows(d.v12||{},'notifications').map(n=>String(n.id)));for(const part of pending){const student=find(d,'students',part.studentId),recipients=activityFamily475(d,student);let id;for(let i=0;i<5;i++){id=options.nextNoticeId?.()||'RADIO475-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);if(!used.has(String(id)))break;}if(used.has(String(id)))throw Error('تعذر تخصيص هوية إشعار مستقلة.');used.add(String(id));additions.push({id,type:'الإذاعة المدرسية',title:'تكليف '+name(student)+' بفقرة '+part.title,message:'موعد الإذاعة '+row.date+' '+row.time+'، المشرف '+name(find(d,'staff',row.staffId)),studentId:part.studentId,classId:row.classId,yearId:row.yearId,segmentId:part.segmentId,sourceType:'radioProgram475',sourceId:row.id,recipients,public:false,createdAt:at,createdBy:u.id,active:true});}
 }
 if(key==='morningAssembly'){d.v12=d.v12||{};if(!Array.isArray(d.v12.morningAssembly))d.v12.morningAssembly=[];if(prior)Object.assign(prior,row);else d.v12.morningAssembly.push(row);}else{if(!Array.isArray(d[key]))d[key]=[];if(prior)Object.assign(prior,row);else d[key].push(row);}
 if(additions.length){d.v12=d.v12||{};d.v12.notifications=d.v12.notifications||[];d.v12.notifications.unshift(...additions);}return prior||row;
}
function radioSegmentSave475(d,u,input){return activitySave475(d,u,'radioSegments',input);}
function activityRemove475(d,u,key,id){const old=activityRows475(d,key).find(r=>same(r.id,id));if(!old)throw Error('البرنامج غير موجود.');if(old.deletedAt)return old;const at=new Date().toISOString(),row={...old,deletedAt:at,deletedBy:u.id,updatedAt:at,updatedBy:u.id};activityValidate475(d,u,key,row,old);Object.assign(old,row);return old;}
function radioParticipant475(d,u,id,studentId,segment,options={}){const old=find(d,'radioPrograms',id);if(!active(old))throw Error('برنامج الإذاعة غير متاح.');const student=find(d,'students',studentId);return activitySave475(d,u,'radioPrograms',{...old,studentId,studentName:name(student),studentSegment:String(segment||'').trim()},options);}

return {bookCostSnapshot,bookCostSnapshot737,catalogUniformLine710,purchaseStockItem735,assertPurchaseLineIdentities735,measuredQuantity,purchaseUnit681,directUniformPurchase584,gradeCode489,validateSharedBook489,bookMatchesClass489,linkSharedBook489,assertSharedStock489,activityYearOpen475,activityValidate475,activitySave475,radioSegmentSave475,activityRemove475,radioParticipant475,activityFamily475,activityScope475,activityRows475,activityEqual475,curriculumBooks,rows,same,name,find,active,round,normName,nextDocumentNumber,departments,modules,defaults,defaultAction495,canDocument495,role,admin,office,can,requireRight,init,systemCurrency,currencyName,currencyLabel,termOpen,assertTermOpen,setTermsOpen,setActiveTerm,classOrder,rangeContainsClass,termMatches,feeDefinition,feeDefinitions,priceRuleForBook,bookPrice,applyBookPriceRules,enrolled,studentClass,quantity,money,invalidateStock,stock,physicalStock,bookStockRows435,validateStock,updateInvoiceStockState,reconcileBackorders,purchase,updatePurchase,cancelPurchase,returnPurchase,returnStudentInvoice,deletePurchase,transfer,transportLike,transportVehicleActive,transportVehicles,currentTransportAssignment,normalizeTransportItem,syncTransportAssignment,invoice,updateInvoice,cancelInvoice,deleteInvoice,rate,invoiceCurrency,nextStudentNumber,seats,libraryAvailable,lend,feeCategory,studentFeeAvailability736,assertUniqueFeeItems,bookInvoiceStudents,hasBookInvoice,distribute,distributionStatus,distributionSearchIndex,distributionClassStatus,previewDistributionBatch,distributeBatch};
});
