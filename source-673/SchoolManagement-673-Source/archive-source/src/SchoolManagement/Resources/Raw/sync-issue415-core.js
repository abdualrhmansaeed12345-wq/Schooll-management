/* Diagnostic projection only: never changes an operation, payload hash, receipt or local record. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSyncIssue415=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const tables={
 branches250:['الفروع','branches250'],students:['الطلاب','students'],guardians:['أولياء الأمور','guardians'],staff:['المعلمون والموظفون','staffRegistry'],teachers:['نسخة المعلم','staffRegistry'],financialAccounts:['الصناديق والبنوك','financeV8'],users:['حسابات المستخدمين','usersV8'],
 academicStages292:['المراحل الدراسية','academicStructure292'],classes:['الشعب والفصول','academicStructure292'],gradeLevels292:['الصفوف','academicStructure292'],classCurricula:['مواد الفصول','classCurricula'],classSubjects:['تكليف المعلمين','classSubjects'],floorAssignments:['مشرفو الطوابق','floorSupervisors'],
 invoices:['فواتير الطلاب','invoices'],financialVouchers:['السندات المالية','financeV8'],bookPurchases:['مشتريات الكتب','bookPurchases'],schoolBooks:['الكتب','schoolBooks'],schoolSupplies:['الأصناف والزي المدرسي','booksInventoryHubV16'],journalEntries:['القيود المحاسبية','financeV8'],journalLines:['بنود القيود المحاسبية','financeV8'],
 feePlans:['تعريفات الرسوم','classFees'],feeRangePlans:['نطاقات الرسوم','classFees'],financialPolicies292:['السياسات المالية','feesHubV15'],financialCostCenters292:['مراكز التكلفة','feesHubV15'],
 grades:['الدرجات','grades'],monthlyAssessments:['المتابعة الشهرية','grades'],attendance:['تحضير الطلاب','attendance'],staffAttendance:['تحضير الموظفين','staffAttendanceV1393T'],
 leaveRequests:['طلبات الإذن والأعذار','leaveRequestsV12'],dataChangeRequests:['طلبات تعديل البيانات','dataRequestsV12'],settings:['إعدادات المدرسة','schoolSettings'],schoolCalendar:['اليوم الدراسي','schoolSettings'],
 recurringObligations534:['الالتزامات الدورية','recurringExpenses534'],recurringDues534:['استحقاقات الالتزامات','recurringExpenses534'],recurringPayments534:['سداد الالتزامات','recurringExpenses534'],recurringAllocations534:['توزيع سداد الالتزامات','recurringExpenses534'],
 transportAssignments:['اشتراكات النقل','transport'],routes:['خطوط النقل','transport'],buses:['الحافلات','transport']
};
const text=v=>String(v??'').trim(),metadata=new Set(['operationLedger','auditChain','schoolLicenseUsage','operationCount','schoolLicense','readReceipts','notifications','v6AuditLog','audit','logs']);
function changesOf(op,groupChanges){return Array.isArray(groupChanges)?groupChanges:Array.isArray(op?.payload?.changes)?op.payload.changes:[];}
// Indexes live for one projection only: a later save must see the new rows.
// Keep the first matching ID, exactly as Array.find did for legacy duplicates.
function lookup484(rows,id,indexes){
 if(!Array.isArray(rows))return undefined;
 let index=indexes.get(rows);if(!index){index=new Map();for(const row of rows){const key=text(row?.id);if(!index.has(key))index.set(key,row);}indexes.set(rows,index);}
 return index.get(text(id));
}
function read(db,path,indexes){let value=db;for(const part of path){if(part&&typeof part==='object'){if(!Array.isArray(value))return {exists:false};value=indexes?lookup484(value,part.id,indexes):value.find(r=>text(r?.id)===text(part.id));}else{if(!value||!Object.hasOwn(value,part))return {exists:false};value=value[part];}if(value===undefined)return {exists:false};}return {exists:true,value};}
function* recordsSteps619(op,db,groupChanges,indexes=new WeakMap()){
 const out=[],seen=new Set(),changes=changesOf(op,groupChanges);let work619=0;
 for(const change of changes){
  if(++work619%128===0)yield;
  if(!Array.isArray(change?.path)||change.ensureCollection)continue;
  const path=change.path,table=text(path[0]==='v12'?path[1]:path[0]);if(metadata.has(table))continue;
  const at=path.findIndex(p=>p&&typeof p==='object'&&p.id!=null),recordId=at<0?'':text(path[at].id),recordPath=at<0?(path[0]==='v12'?path.slice(0,2):path.slice(0,1)):path.slice(0,at+1);
  const field=at<0?path.slice(recordPath.length).join('.'):path.slice(at+1).join('.'),key=JSON.stringify(recordPath)+(recordId?'':'|'+field);if(seen.has(key))continue;seen.add(key);
  const live=read(db,recordPath,indexes),fallback=path.length===recordPath.length?(change.afterExists?change.after:change.before):null,row=live.value||fallback||{};
  const owner=lookup484(db?.users,row.userId,indexes),student=lookup484(db?.students,row.studentId,indexes);
  const recordName=text(row.fullName||row.name||row.number||row.invoiceNo||row.voucherNo||row.title||row.username||owner?.fullName||owner?.name||student?.fullName||recordId||(table==='settings'?field:'')).slice(0,180),tableLabel=tables[table]?.[0]||table;
  out.push({table,tablePath:recordPath.filter(p=>typeof p==='string').join('.'),tableLabel,recordId,recordName,recordPath,path:path.slice(),field,exists:live.exists,route:tables[table]?.[1]||'',title:tableLabel+(recordName?' — '+recordName:'')});
 }
 const rank=table=>['leaveRequests','dataChangeRequests'].includes(table)?0:table==='users'?1:table==='settings'||table==='schoolCalendar'?2:3;
 return out.sort((a,b)=>rank(a.table)-rank(b.table));
}
function records(op,db,groupChanges,indexes=new WeakMap()){const iterator=recordsSteps619(op,db,groupChanges,indexes);let step;do{step=iterator.next();}while(!step.done);return step.value;}
async function recordsAsync619(op,db,groupChanges,indexes=new WeakMap(),isCurrent=()=>true){
 const steps=recordsSteps619(op,db,groupChanges,indexes),clock=()=>globalThis.performance?.now?.()??Date.now();let start=clock();
 while(isCurrent()){const item=steps.next();if(item.done)return isCurrent()?item.value:null;if(clock()-start>=8){await new Promise(resolve=>setTimeout(resolve,0));start=clock();}}
 return null;
}
// A guard may name any record in a compound transaction. Resolve only a
// validated path that belongs to this operation; never infer a target by rank.
function conflictTarget734(op,technical,targets){
 const valid=path=>Array.isArray(path)&&path.length>0&&path.length<=16&&path.every(part=>
  typeof part==='string'?part.length>0&&!['__proto__','prototype','constructor'].includes(part):
  !!part&&typeof part==='object'&&!Array.isArray(part)&&Object.keys(part).length===1&&Object.hasOwn(part,'id')&&
  (typeof part.id==='string'||typeof part.id==='number')&&String(part.id).length>0);
 const paths=Array.isArray(op?.lastError?.details?.conflictFields)?op.lastError.details.conflictFields.slice(0,32).filter(valid):[];
 const marker=technical.indexOf('المسار:');
 if(marker>=0){
  const json=technical.slice(marker+7).trim();
  if(json[0]==='[')for(let end=1;end<json.length;end++)if(json[end]===']'){
   try{const path=JSON.parse(json.slice(0,end+1));if(valid(path))paths.push(path);break;}catch{/* A quoted historical ID can itself contain brackets. */}
  }
 }
 for(const path of paths){
  const target=targets.find(row=>row.recordPath.length<=path.length&&row.recordPath.every((part,index)=>
   typeof part==='string'?part===path[index]:!!path[index]&&typeof path[index]==='object'&&String(part.id)===String(path[index].id)));
  if(target)return {...target,path:path.slice(),field:path.slice(target.recordPath.length).filter(p=>typeof p==='string').join('.')};
 }
 return null;
}
function describe(op,db,groupChanges,projectedRecords){
 const code=text(op?.lastError?.code),technical=text(op?.lastError?.message).slice(0,500),targets=projectedRecords||records(op,db,groupChanges);
 // A multipart group can contain settings plus structural defaults. Attribute
 // an unported guard only to the domain explicitly rejected by the server and
 // present in this operation; display order is not evidence of the failure.
 const rejected=code==='DOMAIN_GUARD_NOT_PORTED'?technical.match(/^حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: ([A-Za-z_][A-Za-z0-9_]*)(?:\.([A-Za-z_][A-Za-z0-9_]*))?(?=\.|$)/):null;
 const rejectedPath=rejected?(rejected[1]==='v12'&&rejected[2]?'v12.'+rejected[2]:rejected[1]):'',matched=rejectedPath?targets.find(r=>r.tablePath===rejectedPath):null;
 // Attribute the rejection to the field named by the guard, not the first
 // calendar/default edit in a compound transaction. This is display-only.
 const branch=/genderPolicy404\.(boysBranchId|girlsBranchId)/.exec(technical)||(/حدد فرع البنين الفعال بوضوح/.test(technical)?[null,'boysBranchId']:/حدد فرع البنات الفعال بوضوح/.test(technical)?[null,'girlsBranchId']:null);
 const recurring=/الأثر المحاسبي للالتزام مفقود أو مختلف: ([A-Za-z.]+) \/ ([A-Za-z0-9:_-]+)(?: \/ ([A-Za-z0-9_.]+))?/.exec(technical);
 let focused535=null;
 if(code==='OPERATION_CONFLICT')focused535=conflictTarget734(op,technical,targets);
 const bank=code==='BUSINESS_RULE_REJECTED'&&/bankSettings للحساب ([^\s؛]+)/.exec(technical);
 if(bank)focused535=targets.find(r=>r.table==='financialAccounts'&&r.recordId===bank[1])||focused535;
 if(branch){const field='genderPolicy404.'+branch[1];focused535={table:'settings',tableLabel:'سياسة الطلاب',tablePath:'settings.schoolProfile',recordId:'',recordName:branch[1]==='boysBranchId'?'فرع البنين':'فرع البنات',recordPath:['settings'],path:['settings','schoolProfile','genderPolicy404',branch[1]],field,exists:!!db?.settings,route:'schoolSettings'};}
 else if(recurring&&['financialVouchers','expenses','payments','salaryTransactions','v12.journalEntries','v12.journalLines'].includes(recurring[1])){const parts=recurring[1].split('.'),path=[...parts,{id:recurring[2]}],row=read(db,path).value;focused535={table:parts.at(-1),tablePath:recurring[1],tableLabel:'محاسبة الالتزامات',recordId:recurring[2],recordName:row?.number||recurring[2],recordPath:path,path:[...path,...(recurring[3]?recurring[3].split('.'):[])],field:recurring[3]||'',exists:!!row,route:'recurringExpenses534'};}
 // 546: reject reasons for a composite close belong to its lifecycle or
 // history guard, not the first changed row (users sorts before all others).
 // This is display-only: never modify the signed operation or guess a row ID.
 const yearHistory546=['YEAR_ACADEMIC_HISTORY_IMMUTABLE','YEAR_AUDIT_HISTORY_IMMUTABLE'].includes(code)&&
  !!(op?.yearCloseTransactionId||op?.payload?.yearCloseTransactionId||targets.some(r=>r.tablePath==='v12.yearClosings'));
 const historic546=yearHistory546?targets.find(r=>['grades','monthlyAssessments','gradeSubmissions','officialResultImports','auditLog'].includes(r.table)):null;
 const close546=yearHistory546&&!historic546?{
  table:'yearClosings',tableLabel:'معاملة إقفال السنة',tablePath:'v12.yearClosings',
  recordId:'',recordName:'يحتاج تحديد الجزء التاريخي المرفوض',recordPath:['v12','yearClosings'],
  path:['v12','yearClosings'],field:'',route:'yearsArchiveV1393R',exists:true
 }:null;
 const first=focused535||matched||historic546||close546||targets[0],name=first?.table||text(op?.entityType).replace(/^v12\./,''),label=first?.tableLabel||tables[name]?.[0]||name||'عملية محفوظة',record=first?.recordName||text(op?.recordName||op?.entityId).slice(0,180);
 let cause=technical||'لم يصل إقرار نهائي بعد.',solution='افتح السجل المحدد، واحفظ تصحيحه، ثم راجع التصحيح في مركز المزامنة. يُتحقق من عدم تنفيذ الأصل ومن القيم الحالية للخادم قبل إعادة الإرسال.';
 if(code==='DOMAIN_GUARD_NOT_PORTED'){cause=matched?'رفضت خدمة المزامنة مسار '+label+' ضمن هذه العملية؛ حارسه غير مكتمل في النسخة التي استقبلتها.':technical||'رفضت خدمة المزامنة مسارًا لم يكتمل حارسه؛ يلزم تحديد المسار من تفاصيل الرفض.';solution='تحقق من تحديث خدمة المزامنة على العنوان الذي تستخدمه المدرسة ثم أعد فحص العملية الأصلية. إذا تغير السجل محليًا فاستخدم مراجعة التصحيح لحفظ أصل الرفض وإرسال التصحيح.';}
 else if(bank&&focused535?.table==='financialAccounts'){solution='من مركز المزامنة اختر «مراجعة التصحيح» إذا كان سجل إنشاء الحساب الأصلي محفوظًا. لإلغاء التعريف، اختر «إلغاء العملية المرفوضة المحددة» وراجع قيمة الخادم ثم أكّد. عند وجود عمليات مرتبطة استخدم مراجعة الإلغاء المرتبط وافحص كل بند. بعد تأكيد الإلغاء يمكنك إنشاء الحساب من الصناديق والبنوك عند الحاجة.';}
 else if(yearHistory546){solution='رفض حارس التاريخ الأكاديمي أو التدقيق جزءًا من معاملة الإقفال. افحص كل أجزاء المعاملة وأصل العمليات غير المرتبطة بها في مركز المزامنة؛ لا تعتبر أول اسم مستخدم معروض سبب الرفض، ولا تحذف أصل التدقيق أو تعِد إنشاء الإقفال.';}
 else if(/^BRANCH_/.test(code)){solution='افتح الفرع المحدد وراجع رمزه ونطاق المدير. احفظ التصحيح ثم راجع المجموعة قبل إعادة إرسالها.';}
 else if(/CONFLICT/.test(code)){solution='قارن القيم المحلية بالقيم الحالية للخادم في مراجعة التصحيح، ثم اختر لكل حقل متعارض. العمليات المالية المعتمدة تستخدم مسار التصحيح المالي.';}
 else if(code==='STAFF_NOT_IN_ACTIVE_YEAR594'){cause='الحساب غير مرتبط بكادر فعال في السنة الحالية.';solution='راجع إدارة المدرسة لإضافة الموظف إلى كادر السنة المعتمد إن كان مستحقًا، ثم أعد الدخول بالحساب نفسه. لا تحذف عملياته القديمة.';}
 else if(code==='SYNC_PUSH_ACK_UNVERIFIED596'){cause='رد الخادم غير مكتمل أو متعارض؛ لا يثبت رفض العملية أو تنفيذها.';solution='افحص حالة العمليات من مركز المزامنة واستعد الإقرار الأصلي. لا تنشئ سندًا أو عملية بديلة.';}
 else if(/PASSWORD|LOGIN|AUTH|TOKEN/.test(code)){cause='رفض حساب المدرسة أو صلاحية الاتصال.';solution='راجع بيانات الدخول وصلاحية الحساب قبل مراجعة السجل المرفوض.';}
 else if(/RULE_INPUT_LIMIT|EDGE_SCOPE_LIMIT|SIZE|MEMORY|TOO_LARGE/.test(code)){cause='العملية أو نطاق التحقق يتجاوز الحد البرمجي للموصل.';solution='تحتاج الخدمة تحسين نطاق قراءة السجلات. بعد تحديثها أعد فحص الأصل؛ لا تغيّر بيانات صحيحة لمعالجة حد الذاكرة.';}
 else if(/LOCAL|SAVE_BASE/.test(code)){cause='لم يتأكد الحفظ المحلي على هذه النسخة.';solution='أكمل الحفظ المحلي قبل استئناف مراجعة التصحيح. لا يعدّ الإلغاء أو التصحيح محفوظًا قبل إقرار التخزين.';}
 else if(code==='OPERATION_RETIRED461'){cause='ألغي أصل النقل بقرار موثق على الخادم، ولم يُعتبر معتمدًا.';solution='افتح استكمال مراجعة القرار لاستعادة حالة البيانات والطابور محليًا؛ لا تعِد إرسال الأصل من النسخة القديمة.';}
 return {...first,focused535:!!focused535,table:name,tableLabel:label,recordId:first?.recordId||text(op?.entityId),recordName:record,title:label+(record?' — '+record:''),cause,solution,route:first?.route||tables[name]?.[1]||'',code};
}
function safeValue(value){
 if(Array.isArray(value))return value.map(safeValue);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,/password|passwd|token|secret|salt|hash|credential|otp|securitycode/i.test(key)?'بيان أمني محفوظ':safeValue(item)]));
 return value;
}
// This is a display-only preview, not a replacement for the stored value.
function previewValue620(value){
 const secret=/password|passwd|token|secret|salt|hash|credential|otp|securitycode/i,limit=2400;let budget=64,shortened=false;
 function visit(v,depth){
  if(typeof v==='string'){
   if(/^data:[^,]{1,100};base64,/i.test(v.slice(0,128))){shortened=true;return 'مرفق محفوظ — افتح السجل لعرض الملف الأصلي';}
   if(v.length>240){shortened=true;return v.slice(0,240)+' …';}return v;
  }
  if(!v||typeof v!=='object')return v;
  if(depth>=5||budget<=0){shortened=true;return '…';}
  if(Array.isArray(v)){const a=[];for(let i=0;i<v.length;i++){if(budget<=0||i>=24){shortened=true;a.push('…');break;}budget--;a.push(visit(v[i],depth+1));}return a;}
  const out=Object.create(null);for(const key in v){if(!Object.hasOwn(v,key))continue;if(budget<=0){shortened=true;break;}budget--;const label=key.length>120?key.slice(0,120)+' …':key;if(label!==key)shortened=true;out[label]=secret.test(key)?'بيان أمني محفوظ':visit(v[key],depth+1);}return out;
 }
 const projected=visit(value,0),text=typeof projected==='string'?projected:JSON.stringify(projected,null,2)??'';
 if(text.length>limit)shortened=true;return text.slice(0,limit)+(shortened?' … (معاينة مختصرة؛ الأصل محفوظ ويعرضه نموذج السجل)':'');
}
function canRepair472(user){
 const role=text(user?.role).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
 return !!user&&user.active!==false&&!user.deletedAt&&!['disabled','deleted'].includes(text(user.accountStatus).toLowerCase())&&!(Date.parse(user.blockedUntil)>Date.now())&&(!user.branchId||user.isFullAdmin===true||text(user.username).toLowerCase()==='admin')&&(user.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(role));
}
function guidance472(op,info,states=[]){
 const code=text(states.find(s=>s.errorCode)?.errorCode||op.lastError?.code),message=text(op.lastError?.message),life=!!(op.yearCloseTransactionId||op.payload?.yearCloseTransactionId||op.payload?.step&&op.payload.step!=='Data');
 let category='correct',label='تصحيح البيانات',steps=['افتح السجل من شاشته، وصحح السبب الموضح في تفاصيل الرفض ثم احفظه.','راجع التصحيح وقارن قيم الخادم قبل التأكيد. يبقى الأصل محفوظًا، ويعتمد التصحيح عند وصول إقراره.'];
 if(!code&&['Pending','Sending','RetryWaiting','AppliedButAckLost'].includes(op.status)){category='waiting';label='بانتظار نتيجة الإرسال';steps=['افحص الحالة واستعد الإقرار إن كان الأصل منفذًا، ثم استأنف الإرسال بالمعرف نفسه.','لا تحتاج العملية إلى تصحيح بيانات ما لم يظهر رفض نهائي أو تعارض.'];}
 if(life){category='lifecycle';label='معاملة إقفال أو فتح سنة';steps=['استأنف المعاملة الأصلية من إدارة السنوات ومركز المزامنة.','لا تلغِ جزءًا أو تنشئ إقفالًا آخر؛ يلزم اكتمال أجزاء المعاملة نفسها وإقرار اعتمادها.'];}
 else if(code==='OPERATION_RETIRED461'){category='recovery';label='استكمال قرار محفوظ';steps=['استكمل مراجعة التصحيح أو الإلغاء السابقة لاستعادة قرار الخادم والحفظ المحلي.','لا تعِد إرسال الأصل الذي أُلغي، ولا تبدأ مراجعة جديدة للقرار نفسه.'];}
 else if(/PAYLOAD|WIRE_MISMATCH|ID_REUSED|IDENTITY_MISMATCH|JOURNAL/.test(code)){category='integrity';label='أصل العملية يحتاج استردادًا';steps=['احتفظ بالأصل والنسخة الاحتياطية؛ لا تغيّر المعرف أو البصمة أو محتوى العملية يدويًا.','تحقق من الإقرار ثم استخدم استرداد النسخة المحفوظة أو تقرير التشخيص للدعم.'];}
 else if(/PASSWORD|LOGIN|AUTH|TOKEN|CREDENTIAL|ACCOUNT_DEVICE/.test(code)){category='access';label='دخول الحساب أو الجهاز';steps=['راجع دخول الحساب الحالي واعتماد الجهاز من إعدادات الحساب.','أعد تسجيل الدخول بالحساب المخول نفسه، ثم افحص الحالة؛ لا تعِد إنشاء العمليات.'];}
 else if(/NETWORK|TIMEOUT|DNS|CONNECTION/.test(code)&&!/FIELD/.test(code)){category='connection';label='الاتصال بالخادم';steps=['تأكد من تشغيل الكمبيوتر الرئيسي وخدمة المدرسة، ثم اختبر الاتصال المحلي أو العام الموجود.','استعد حالة الأصل قبل إعادة المحاولة؛ انقطاع الاتصال لا يثبت رفض العملية أو عدم تنفيذها.'];}
 else if(/PERMISSION|FORBIDDEN|ADMIN_REQUIRED|SCOPE|BRANCH/.test(code)&&!/INPUT|LIMIT|MEMORY|NOT_PORTED/.test(code)||/صلاحية|صلاحيات|خارج نطاق|فرع آخر/.test(message)){category='permission';label='صلاحية أو نطاق';steps=['راجع صلاحية منفذ العملية والفرع والسنة من إعدادات الحسابات.','ينفذ التصحيح مدير المدرسة الكامل لعملياته؛ لا تُنسخ العملية إلى حساب آخر لتجاوز الصلاحية.'];}
 else if(/DOMAIN_GUARD_NOT_PORTED|SERVER.*REQUIRED|RULE_INPUT_LIMIT|EDGE_SCOPE_LIMIT|SIZE|MEMORY|TOO_LARGE|ACTION_NOT_PORTED/.test(code)){category='service';label='تحديث خدمة الكمبيوتر';steps=['حدّث مكونات الخادم والمزامنة في الكمبيوتر الرئيسي باستخدام المثبّت المتوافق.','بعد تشغيل الخدمة افحص الإقرار وأعد فحص الأصل نفسه؛ لا تغيّر بيانات صحيحة بسبب حد برمجي.'];}
 else if(/LOCAL|SAVE_BASE/.test(code)){category='local';label='الحفظ المحلي';steps=['أكمل الحفظ المحلي وتحقق من مساحة الجهاز ثم افتح التطبيق مجددًا.','لا تعتبر القرار مكتملًا قبل إقرار التخزين؛ استكمل المراجعة المحفوظة بعد عودة الحفظ.'];}
 else if(/YEAR.*CLOSED|PERIOD.*CLOSED/.test(code)||/السنة.*مقفل|السنة.*مغلق|الفترة.*مقفل/.test(message)){category='year';label='سنة أو فترة مقفلة';steps=['راجع السنة أو الفترة في شاشة السجل وإدارة السنوات.','استخدم إجراء إعادة الفتح أو التصحيح المالي المسموح عند الحاجة؛ لا تغيّر تاريخ السجل للتحايل على القفل.'];}
 else if(/CONFLICT/.test(code)||op.status==='Conflict'){category='conflict';label='تعديل من جهاز آخر';steps=['افتح مراجعة التصحيح لعرض القيمة المحلية وقيمة الخادم الحالية.','اختر لكل حقل متعارض صراحة. المستند المالي المعتمد يصحح من إجراءه المالي الأصلي.'];}
 else if(/DUPLICATE|ALREADY_EXISTS/.test(code)||/موجود مسبق|مكرر|مكررة/.test(message)){category='duplicate';label='سجل مكرر';steps=['افتح السجل الموجود وقارن هويته بالسجل الذي أضفته.','عدّل السجل الصحيح، أو راجع إلغاء الإضافة المرفوضة واستعادة قيمة الخادم بعد التأكد من عدم تنفيذها.'];}
 const prepared=states.some(s=>s.phase==='Prepared'),applied=states.some(s=>s.status==='Applied'&&s.phase==='Applied'),retry=states.length>0&&states.every(s=>s.status==='Failed'&&s.phase==='Failed'&&s.revision===0&&s.retryable===true);
 if(!life&&prepared){category='prepared';label='أجزاء محفوظة تنتظر الاعتماد';steps=['استأنف إرسال المجموعة الأصلية كاملة بالمعرفات نفسها.','لا تُعتبر الأجزاء ACK نهائيًا، ولا يجوز إلغاؤها أو إعادة إنشاء أثرها.'];}
 else if(!life&&applied){category='ack';label='إقرار يحتاج الاستعادة';steps=['اضغط استعادة الإقرارات ليثبت الإقرار المطابق ثم يُحفظ محليًا.','لا تُنشئ العملية مرة أخرى؛ نجاح القراءة وحده لا يعد إقرارًا.'];}
 else if(!life&&retry){category='retry';label='قابلة لإعادة المحاولة';steps=['افحص واستعد الحالات من الخادم ثم استأنف المزامنة بالأصول نفسها.','الخادم يعيد التحقق؛ لا تتغير المعرفات أو الأثر المالي.'];}
 if(!life&&!states.length&&['Pending','Sending','RetryWaiting','AppliedButAckLost'].includes(op.status)&&!['access','connection','local','integrity','recovery'].includes(category)){category='waiting';label='بانتظار متابعة الإرسال أو الإقرار';steps=['افحص الحالة الحالية ثم استأنف المزامنة بالمعرف نفسه.','سبب المحاولة السابقة محفوظ للتاريخ؛ لا يعد رفضًا جديدًا قبل وصول نتيجة الخادم.'];}
 const repairable=!life&&states.length>0&&states.every(s=>s.status==='Failed'&&s.phase==='Failed'&&s.revision===0&&s.retryable!==true&&s.errorCode!=='OPERATION_RETIRED461');
 return {category,label,steps,repairable,canRetry:retry,code,title:info.title};
}
// The synchronous API remains available to callers and tests. The UI drains
// the same projection cooperatively, so large queues cannot monopolize input.
function* diagnoseSteps484(journal,db,inspection){
 const ops=Array.isArray(journal?.operations)?journal.operations:[],pending=[],seen=new Set(),result=[];
 const states=new Map(),byId=new Map(),groupById=new Map(),indexes=new WeakMap();
 const intent=journal?.repairIntent461?.request,intentIds=new Set((intent?.operations||[]).map(o=>o.operationId));
 let work=0;for(const state of inspection?.operations||[]){states.set(state.operationId,state);if(++work%256===0)yield;}
 for(const op of ops){byId.set(op.operationId,op);if(!['Acknowledged','Skipped'].includes(op.status))pending.push(op);if(++work%256===0)yield;}
 for(const g of journal?.groups||[])if(!g.completed&&Array.isArray(g.operationIds))for(const id of g.operationIds){if(!groupById.has(id))groupById.set(id,g);if(++work%256===0)yield;}
 const counts={};let checkedOperations=0;
 for(const op of pending){if(states.has(op.operationId))checkedOperations++;if(seen.has(op.operationId))continue;const group=groupById.get(op.operationId),ids=group?.operationIds||[op.operationId],members=ids.map(id=>byId.get(id)).filter(Boolean);ids.forEach(id=>seen.add(id));
  const rs=ids.map(id=>states.get(id)),checked=members.length===ids.length&&rs.every(Boolean),targets=yield* recordsSteps619(op,db,group?.changes,indexes),info=describe(op,db,group?.changes,targets),guidance=guidance472(op,info,checked?rs:[]),recoveryMode=intentIds.has(op.operationId)?intent.mode:null;
  // A durable intent precedes network retirement. Even a lost response or
  // failed local commit must expose the original decision for recovery.
  if(recoveryMode==='cancel'||recoveryMode==='correct'){
   guidance.category='recovery';guidance.label='استكمال القرار المحفوظ';guidance.steps=['استكمل قرار الإلغاء أو التصحيح المحفوظ؛ سيتحقق النظام من حالة الخادم قبل التنفيذ.','لا تنشئ عملية جديدة أو تستعد مساحة المدرسة؛ بقي الأصل وطلب القرار محفوظين.'];guidance.repairable=false;guidance.canRetry=false;
  }
  result.push({...guidance,cause:info.cause,recoveryMode:recoveryMode==='cancel'?'cancel':'correct',operationId:op.operationId,operationIds:ids.slice(),parts:ids.length,checked,records:targets,status:op.status});
  counts[guidance.category]=(counts[guidance.category]||0)+1;if(++work%128===0)yield;
 }
 return {items:result,totalGroups:result.length,totalOperations:pending.length,checkedOperations,counts};
}
function diagnose472(journal,db,inspection){const steps=diagnoseSteps484(journal,db,inspection);let item;do{item=steps.next();}while(!item.done);return item.value;}
async function diagnoseAsync484(journal,db,inspection,isCurrent=()=>true){
 const steps=diagnoseSteps484(journal,db,inspection),clock=()=>globalThis.performance?.now?.()??Date.now();let start=clock();
 while(isCurrent()){const item=steps.next();if(item.done)return isCurrent()?item.value:null;if(clock()-start>=8){await new Promise(resolve=>setTimeout(resolve,0));start=clock();}}
 return null;
}

return {describe,records,recordsAsync619,read,safeValue,previewValue620,canRepair472,guidance472,diagnose472,diagnoseAsync484};
});
