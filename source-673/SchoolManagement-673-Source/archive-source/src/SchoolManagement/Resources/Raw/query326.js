/* Bounded local queries for the full school administrator; source records stay unchanged. */
(function(w){'use strict';
if(w.SchoolQuery326)return;
const requests=new Map(),pages=new Map();let sequence=0;
const text=v=>String(v??''),same=(a,b)=>a!=null&&b!=null&&text(a)===text(b);
const norm=v=>text(v).normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).trim();
const role=u=>text(u?.role).replace(/[\s_-]/g,'').toLowerCase();
const school=()=>text(w.db?.settings?.schoolCode||w.db?.v12?.tenant?.schoolId||w.db?.settings?.syncV6?.schoolId);
function authorized(){
 const u=w.currentUser,d=w.db||{},scope=u?.roleTemplateScope||{},r=role(u);
 if(!u||u.active===false||u.deletedAt||d.settings?.branchScoped||d.settings?.officeScoped||d.v12?.branchScope250||d.v12?.scopedBootstrap)return false;
 if(u.branchId&&u.isFullAdmin!==true||u.dataScope&&!['school','all'].includes(u.dataScope)||scope.dataScope&&!['school','all'].includes(scope.dataScope)||scope.branchMode&&scope.branchMode!=='all'||scope.academicYearMode&&scope.academicYearMode!=='all'||scope.financialYearMode&&scope.financialYearMode!=='all')return false;
 return u.isFullAdmin===true||['admin','administrator','systemadmin','systemadministrator','مديرالنظام'].includes(r);
}
function identity(){const u=w.currentUser||{},d=w.db||{};return JSON.stringify([u.id,u.username,u.role,u.active,u.deletedAt,u.isFullAdmin,u.branchId,u.dataScope,u.roleTemplateScope,u.roleTemplatePermissions,u.officePermissions,u.v12Permissions,u.permissionsV1393T,school(),d.settings?.syncUrl,d.settings?.syncApiUrl,d.settings?.syncV6?.endpoint,d.v12?.tenant?.endpoint,d.settings?.academicYearId,d.settings?.currentBranchId,d.settings?.activeBranchId,d.settings?.branchScoped,d.settings?.officeScoped,d.v12?.branchScope250,d.v12?.scopedBootstrap,w.__workspaceDemo===true,w.SchoolEntryIsolation?.demo===true,w.__schoolUiGeneration313]);}
const localLists349=new Set(['students','staff','guardians','users','classes','subjects','schoolWarehouses','suppliers','buses','routes','transportAssignments','v12.notifications','v12.operationLedger']);
const nativeAvailable=()=>w.__schoolQuery326===true&&w.__schoolNativeHost===true&&typeof w.schoolAppNavigate==='function';
const available=()=>authorized()&&nativeAvailable();
function defaults(options){const settings=w.db?.settings||{};return{schoolId:school(),yearId:settings.academicYearId||'',branchId:settings.currentBranchId||settings.activeBranchId||'',limit:50,offset:0,sort:'name-asc',...options};}
const statusAliases={'نشط':'active',active:'active',enrolled:'active','مسجل':'registered',registered:'registered','بانتظار التسجيل':'pending_registration',pending_registration:'pending_registration','ناجح':'passed',passed:'passed',pass:'passed',promoted:'passed','راسب':'failed',failed:'failed',fail:'failed',repeat:'failed','منقول':'transferred',transferred:'transferred',transfer:'transferred','منقول إلى المدرسة':'transferred_in',transferred_in:'transferred_in','منقول من المدرسة':'transferred_out',transferred_out:'transferred_out','منسحب':'withdrawn',withdrawn:'withdrawn',stopped:'withdrawn','متوقف':'withdrawn','موقوف':'suspended',suspended:'suspended',blocked:'suspended','متخرج':'graduated',graduated:'graduated',graduate:'graduated','متوفى':'deceased',deceased:'deceased','مؤرشف':'archived',archived:'archived',deleted:'archived'};
function studentStatus(value){const raw=text(value).trim().replace(/\s+/g,' ');return statusAliases[raw.toLowerCase()]||statusAliases[raw]||raw||'active';}
function rows(database,key){const result=key.split('.').reduce((value,part)=>value?.[part],database);return Array.isArray(result)?result:[];}
const active=row=>row.active!==false&&!row.deletedAt&&!row.deleted&&!['withdrawn','inactive','cancelled','notCopied','منسحب','غير منسوخ'].includes(row.status);
const searchFields=['fullName','name','title','description','username','studentNo','employeeNo','number','code','registrationNo','enrollmentNo','recordNo','admissionNo','phone','mobile','section','sectionName','note','partyName','studentName','staffName','category','date','reference','nationalId','guardianPhone','userId','userName','table','action','operationId','email','address','relation','jobTitle','specialization'];
const searchable=row=>norm(searchFields.map(k=>row?.[k]).join(' '));
function financialYear326(database,row){const explicit=row.yearId??row.academicYearId;if(explicit!=null&&text(explicit)!=='')return text(explicit);const day=text(row.date||row.createdAt).slice(0,10);if(!day)return '';const matches=rows(database,'years').filter(y=>y.start&&y.end&&day>=text(y.start)&&day<=text(y.end));return matches.length===1?text(matches[0].id):'';}
function invoiceState326(row,today){
 const num=v=>Number.isFinite(Number(v))?Number(v):0,alive=row.active!==false&&!row.deletedAt&&!row.cancelledAt&&!row.canceledAt&&!/^(deleted|cancelled|canceled|ملغى|ملغاة|محذوف)$/i.test(row.status||'');
 if(!alive)return{key:'cancelled',remaining:0};
 const remaining=Math.max(0,num(row.total??row.amount)-num(row.paid));
 return{key:remaining<=0?'paid':/^\d{4}-\d{2}-\d{2}$/.test(text(row.dueDate))&&row.dueDate<today?'overdue':num(row.paid)>0?'partial':'pending',remaining};
}
function countGender487(result,row){const value=norm(row?.gender||row?.sex);result.total++;if(/female|girl|انث|بنت|بنات|^f$/.test(value))result.girls++;else if(/male|boy|ذكر|ولد|بنين|بنون|^m$/.test(value))result.boys++;else result.unknown++;}
function studentGenderCounts487(list){const result={boys:0,girls:0,unknown:0,total:0};for(const row of list||[])countGender487(result,row);return result;}
// Keep the synchronous export/preview contract. Interactive large lists
// share exactly the same filters, counters and ordering, in short slices.
function fallback(options,complete=false){return listSteps(options,complete,false).next().value;}
function shouldSlice(request){
 if(request.purpose||!localLists349.has(request.collection)||!available())return false;
 const d=w.db;
 return rows(d,request.collection).length>=256||request.collection==='students'&&
  (rows(d,'guardians').length+rows(d,'classes').length+rows(d,'enrollments').length>=256);
}
function studentCopy(row,mediaRow=row){
 const media=w.SchoolLazyMedia723;
 if(!media?.copyField)return {...row};
 const result={};
 for(const k of Object.keys(mediaRow))if(!media.copyField(result,mediaRow,k))
  Object.defineProperty(result,k,{enumerable:true,configurable:true,writable:true,value:row[k]});
 return result;
}
// Sort bounded runs and merge stably. No media or lazy row proxies enter
// comparisons, and incoming UI tasks get turns during a long merge.
function* orderRows(items,compare){
 const n=items.length,block=512;
 if(n<=block)return items.sort(compare);
 let source=[],target=new Array(n);
 for(let at=0;at<n;at+=block){source.push(...items.slice(at,at+block).sort(compare));yield;}
 for(let width=block;width<n;width*=2){
  for(let at=0;at<n;at+=2*width){
   const end=Math.min(at+2*width,n),mid=Math.min(at+width,n);
   let a=at,b=mid;
   for(let i=at;i<end;i++){
    target[i]=a<mid&&(b>=end||compare(source[a],source[b])<=0)?source[a++]:source[b++];
    if((i&511)===511)yield;
   }
  }
  [source,target]=[target,source];
 }
 return source;
}
function* listSteps(options,complete,sliced){
 const database=w.db||{},list=rows(database,options.collection),master=['students','guardians','staff','users','suppliers','accounts','financialAccounts','books','inventoryItems','classes','branches','years','cashBoxes','banks'].includes(options.collection),student=options.collection==='students',invoice=options.collection==='invoices',journal=options.collection==='v12.journalEntries',q=norm(options.query),enrollments=student||invoice?rows(database,'enrollments'):[],inYear=new Map(),guardians=new Map(),classes=new Map();
 let scanned=0;
 for(const [name,index] of [['guardians',guardians],['classes',classes]]){
  if(!student&&!(invoice&&name==='classes'))continue;
  for(const row of rows(database,name)){
   if(!row.deletedAt&&!row.deleted)index.set(text(row.id),row);
   if(sliced&&++scanned%64===0)yield;
  }
 }
 if(student){
  // Do not pin thousands of mutable enrollment proxies between slices.
  const records=w.SchoolLazyRecords725,paged=records?.isArray?.(enrollments)&&records.rawAt;
  for(let at=0;at<enrollments.length;at++){
   if(sliced&&++scanned%64===0)yield;
   const e=paged?records.rawAt(enrollments,at):enrollments[at];
   if(!e||!same(e.yearId||e.academicYearId,options.yearId)||!active(e)||options.term&&e.term&&e.term!==options.term)continue;
   const key=text(e.studentId),prior=inYear.get(key);
   if(!prior||!options.term||prior.term!==options.term||e.term===options.term)inYear.set(key,{term:e.term,branchId:e.branchId,classId:e.classId});
  }
 }
 const financial=['invoices','financialVouchers','payments','expenses','salaryTransactions','bookPurchases','openingBalances','v12.journalEntries'].includes(options.collection);
 const studentMap=new Map(invoice?rows(database,'students').map(row=>[text(row.id),row]):[]);
 const invoiceEnrollment=row=>enrollments.filter(e=>same(e.studentId,row.studentId)&&same(e.yearId||e.academicYearId,financialYear326(database,row)||options.yearId)&&active(e)).at(-1);
 const invoiceClass=row=>row.classId||invoiceEnrollment(row)?.classId||studentMap.get(text(row.studentId))?.classId||'';
 const invoiceBranch=row=>row.branchId||classes.get(text(invoiceClass(row)))?.branchId||invoiceEnrollment(row)?.branchId||studentMap.get(text(row.studentId))?.branchId||'';
 const context=row=>{const entry=inYear.get(text(row.id)),classId=entry?.classId||row.classId,klass=classes.get(text(classId)),branch=row.branchId||entry?.branchId||klass?.branchId||'';return{entry,classId,klass,branch};};
 const staffYear532=options.staffYear532===true?new Set(w.SchoolAcademicCore.staffForYear532(database,options.yearId).map(s=>text(s.id))):null;
 const matches=row=>{
  if(staffYear532&&!staffYear532.has(text(row?.id)))return false;
  if(!row||row.deletedAt||row.deleted)return false;
  const {entry,classId,branch}=context(row),year=financial?financialYear326(database,row):row.yearId||row.academicYearId||row.toAcademicYearId||row.toYearId||row.after?.yearId||row.after?.academicYearId||row.before?.yearId||row.before?.academicYearId||'';
  if(options.branchId&&options.branchId!=='*'&&(student?!same(branch,options.branchId):invoice?!same(invoiceBranch(row),options.branchId):row.branchId&&!same(row.branchId,options.branchId)))return false;
  if(student){
   if(options.enrollment==='archived'){if(studentStatus(row.status)!=='archived'&&!row.archivedAt)return false;}
   else if(options.enrollment==='not_enrolled'){if(entry)return false;}
   else if(options.yearId&&options.yearId!=='*'&&(options.enrollment==='enrolled'||enrollments.length||database.settings?.academicBoundariesVersion)&&!entry)return false;
   if(options.studentStatus&&studentStatus(row.status)!==studentStatus(options.studentStatus))return false;
  }else if(options.yearId&&options.yearId!=='*'&&!master&&!same(year,options.yearId))return false;
  if(options.classId&&!same(student?classId:invoice?invoiceClass(row):row.classId,options.classId))return false;
  for(const field of ['entityId','studentId','guardianId','teacherId','invoiceId','supplierId','accountId','syncStatus','createdBy','type','journalId'])if(options[field]&&!same(field==='entityId'?row.id:field==='teacherId'?row.staffId||row.teacherId:field==='type'?row.type||row.kind:field==='journalId'?row.journalId||row.entryId:row[field],options[field]))return false;
  if(journal&&row.status==='deleted')return false;
  if(invoice){
   if(options.term&&row.term!==options.term&&row.term!=='السنة كاملة')return false;
   if(options.invoiceState&&invoiceState326(row,options.today||new Date().toISOString().slice(0,10)).key!==options.invoiceState)return false;
   if(options.invoiceCategory&&!(Array.isArray(row.items)?row.items:[{name:row.description}]).some(x=>options.invoiceCategory==='books'?x.type==='book':options.invoiceCategory==='transport'?/نقل|مواصلات/.test(x.name||''):options.invoiceCategory==='activities'?/نشاط|أنشطة|انشطة/.test(x.name||''):/دراسي|تعليم|رسوم الفصل/.test(x.name||'')))return false;
  }
  if(options.status&&(options.status==='active'?!active(row):options.status==='inactive'?active(row):row.status!==options.status))return false;
  const date=text(row.date||row.createdAt||row.at).slice(0,10);if(options.dateFrom&&date<options.dateFrom||options.dateTo&&date>options.dateTo)return false;
  if(q){const c=context(row),haystack=student?[searchable(row),searchable(guardians.get(text(row.guardianId))),searchable(c.klass)].join(' '):invoice?[searchable(row),searchable(studentMap.get(text(row.studentId)))].join(' '):searchable(row);if(!haystack.includes(q))return false;}
  return true;
 };
 const descending=text(options.sort).endsWith('-desc'),numeric=text(options.sort).startsWith('number-'),dateSort=text(options.sort).startsWith('date-'),key=row=>dateSort?row.date||row.createdAt||row.at:numeric?row.studentNo||row.employeeNo||row.number||row.code||row.username||row.id:row.fullName||row.name||row.title||row.username||row.description;
 // Reuse ICU comparators rather than constructing options at every comparison.
 const compareKey=new Intl.Collator('ar',{numeric:true,sensitivity:'base'}).compare,compareId=new Intl.Collator('en',{numeric:true}).compare;
 // Sort scalar keys, then read the visible rows. Comparing evictable native
 // row proxies inside sort causes repeated SQLite page reads on large schools.
 if(student||sliced){
  const records=w.SchoolLazyRecords725,genderCounts={boys:0,girls:0,unknown:0,total:0},classIds=new Set();
  let indices=[],activeTotal=0,teacherTotal=0;
  const visit=(row,at)=>{
   if(!matches(row))return;
   indices.push({at,key:text(key(row)),id:text(row.id)});
   if(student)countGender487(genderCounts,row);
   const classId=context(row).classId;if(classId)classIds.add(classId);
   if(active(row))activeTotal++;if(row.type==='معلم')teacherTotal++;
  };
  if(sliced){
   const paged=records?.isArray(list)&&typeof records.rawAt==='function';
   for(let at=0;at<list.length;at++){
    if(paged||at in list)visit(paged?records.rawAt(list,at):list[at],at);
    if((at&63)===63)yield;
   }
  }else if(records?.isArray(list))records.scan(list,visit);else list.forEach(visit);
  const compare=(a,b)=>(descending?-1:1)*compareKey(a.key,b.key)||compareId(a.id,b.id);
  if(sliced)indices=yield* orderRows(indices,compare);else indices.sort(compare);
  const {limit,offset}=windowForRows(indices.length);
  const selected=indices.slice(offset,offset+limit).map(({at})=>{
   if(!student)return list[at];
   const row=list[at],c=context(row),guardian=guardians.get(text(row.guardianId));
   const selected=studentCopy(row,records?.isArray?.(list)&&records.rawAt?records.rawAt(list,at):row);
   selected._query326={classId:c.classId||'',className:c.klass?.fullName||c.klass?.name||'',guardianName:guardian?.fullName||guardian?.name||'',inYear:!!c.entry||options.yearId==='*',branchId:c.branch};
   return selected;
  });
  return {ok:true,rows:selected,total:indices.length,genderCounts:student?genderCounts:null,activeTotal,classTotal:classIds.size,teacherTotal,offset,limit,schoolId:options.schoolId,yearId:options.yearId,source:'browser-memory',moneyGroups:null,sequence:text(w.__schoolNativeSaveSeq||0)};
 }
 const filtered=list.filter(matches);
 filtered.sort((a,b)=>(descending?-1:1)*compareKey(text(key(a)),text(key(b)))||compareId(text(a.id),text(b.id)));
 function windowForRows(total){
  const limit=complete?Math.max(1,total):Math.max(1,Math.min(200,Math.trunc(Number(options.limit))||50));
  let offset=complete?0:Math.max(0,Math.trunc(Number(options.offset))||0);
  if(offset>=total&&total)offset=Math.floor((total-1)/limit)*limit;
  return {limit,offset};
 }
 const total=filtered.length,{limit,offset}=windowForRows(total);
 const journalTotals=new Map();if(journal)for(const line of rows(database,'v12.journalLines')){if(line.deletedAt||line.deleted)continue;const id=text(line.journalId||line.entryId),sum=journalTotals.get(id)||{debit:0,credit:0};sum.debit+=Number(line.debit)||0;sum.credit+=Number(line.credit)||0;journalTotals.set(id,sum);}
 const groups=new Map();if(invoice)for(const row of filtered){const state=invoiceState326(row,options.today||new Date().toISOString().slice(0,10));if(state.key==='cancelled')continue;const currency=row.currency||row.currencyCode||database.settings?.legacyCurrency||database.settings?.baseCurrency||'YER',g=groups.get(currency)||{currency,total:0,paid:0,remaining:0,overdue:0,count:0};g.total+=Number(row.total??row.amount)||0;g.paid+=Number(row.paid)||0;g.remaining+=state.remaining;g.overdue+=state.key==='overdue'?state.remaining:0;g.count++;groups.set(currency,g);}
 const moneyGroups=invoice?[...groups.values()].map(g=>Object.fromEntries(Object.entries(g).map(([k,v])=>[k,typeof v==='number'?Math.round(v*100)/100:v]))):null;
 const result=filtered.slice(offset,offset+limit).map(row=>{if(invoice){const classId=invoiceClass(row),klass=classes.get(text(classId)),pupil=studentMap.get(text(row.studentId));return{...row,_query326:{classId,className:klass?.fullName||klass?.name||'',studentName:pupil?.fullName||pupil?.name||''}};}if(journal)return{...row,_query326:journalTotals.get(text(row.id))||{debit:0,credit:0}};return row;});
 return{ok:true,rows:result,total,genderCounts:null,activeTotal:filtered.filter(active).length,classTotal:new Set(filtered.map(row=>row.classId).filter(Boolean)).size,teacherTotal:filtered.filter(row=>row.type==='معلم').length,offset,limit,schoolId:options.schoolId,yearId:options.yearId,source:'browser-memory',moneyGroups,sequence:text(w.__schoolNativeSaveSeq||0)};
}
function validate(options){if(options.invoiceState&&!['paid','partial','pending','overdue','cancelled'].includes(options.invoiceState))throw Error('حالة الفاتورة غير صالحة.');if(options.invoiceCategory&&!['books','transport','activities','tuition'].includes(options.invoiceCategory))throw Error('تصنيف الفاتورة غير صالح.');if(options.today&&!/^\d{4}-\d{2}-\d{2}$/.test(options.today))throw Error('تاريخ تصفية الفاتورة غير صالح.');if(!authorized())throw Error('البحث المحلي الشامل متاح لمدير النظام الكامل فقط.');if(!/^[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)?$/.test(options.collection||'')||options.collection==='settings'||options.collection.startsWith('settings.'))throw Error('قائمة البحث غير صالحة.');if(!options.schoolId||options.schoolId!==school())throw Error('تغيّرت المدرسة أثناء البحث.');if(options.enrollment&&!['enrolled','not_enrolled','archived'].includes(options.enrollment))throw Error('حالة القيد غير صالحة.');}
const snapshot=()=>({identity:identity(),database:w.db,saveSequence:text(w.__schoolNativeSaveSeq||0),saveGeneration:Number(w.__schoolNativeSaveGeneration||0)});
const current=s=>authorized()&&s.identity===identity()&&s.database===w.db&&s.saveSequence===text(w.__schoolNativeSaveSeq||0)&&s.saveGeneration===Number(w.__schoolNativeSaveGeneration||0)&&!w.__schoolNativeSavePending&&!w.__schoolNativeSaveFailed;
// Reuse only pages received from SQLite for this exact durable workspace.
// A save generation, actor/scope change or sync event invalidates the view;
// an optimistic editor value must never become a successful financial read.
const copy=value=>JSON.parse(JSON.stringify(value));
const pageKey=request=>JSON.stringify(request);
function cached(request){const key=pageKey(request),item=pages.get(key);if(!item)return null;if(!nativeAvailable()||!current(item.context)){pages.delete(key);return null;}pages.delete(key);pages.set(key,item);return copy(item.result);}
function preview336(options,deferLarge=false){
 if(deferLarge&&shouldSlice(options))return null;
 if(!available())return null;const request=defaults(options||{});validate(request);
 const durable=w.__schoolNativeSaveAck?.ok===true&&w.__schoolNativeSaveAck?.current===true&&current(snapshot());
 // School lists can display the current local view while an Outbox checkpoint
 // is saving. This preview never proves persistence, ACK or a financial balance.
 const localLists=new Set(['students','staff','guardians','users','classes','subjects','schoolBooks','schoolWarehouses','suppliers','buses','routes','transportAssignments','v12.notifications','v12.operationLedger']);
 if(!durable&&!localLists.has(request.collection))return null;
 const result=fallback(request);return{...result,source:durable?result.source:'local-live-preview',durable};
}
function peek(options){if(!available())return null;const request=defaults(options||{});validate(request);return cached(request);}
function remember(request,context,result){if(result.source!=='sqlite326'||!current(context))return;pages.set(pageKey(request),{context,result:copy(result)});while(pages.size>24)pages.delete(pages.keys().next().value);}
function invalidate(options){if(options?.collection)pages.delete(pageKey(defaults(options)));else pages.clear();}
function catalogLocal349(request){
 const database=w.db,E=w.SchoolErpCore,I=w.SchoolInventoryManagement292Core;
 if(!E||!I)return null;const books=request.purpose==='bookCatalog326';
 if(request.collection!=='schoolBooks'||request.itemType&&!['book','supply'].includes(request.itemType)||books&&request.itemType==='supply')throw Error('نوع دليل الكتب والمخزون غير صالح.');
 const warehouses=rows(database,'schoolWarehouses').filter(r=>active(r)&&(!request.warehouseId||same(r.id,request.warehouseId))&&(!request.branchId||request.branchId==='*'||!r.branchId||same(r.branchId,request.branchId)));
 const classes=new Map(rows(database,'classes').map(r=>[text(r.id),r]));
  const list=I.catalog(database,{type:books?'book':request.itemType,classId:request.classId,categoryId:request.categoryId,query:request.query,includePolicyHistory:!books}).filter(r=>(!request.subjectId||same(r.subjectId,request.subjectId))&&(!request.branchId||request.branchId==='*'||!(r.source.branchId||classes.get(text(r.classId))?.branchId)||same(r.source.branchId||classes.get(text(r.classId))?.branchId,request.branchId)));
 E.invalidateStock();const threshold=Number(I.policy(database).defaultReorderLevel??5);let physicalTotal=0,availableTotal=0,lowStockCount=0;
 const prepared=list.map(entry=>{let physical=0,sellable=0,reserved=0;for(const warehouse of warehouses){physical+=entry.itemType==='book'?E.physicalStock(database,entry.itemId,warehouse.id):I.balance(database,entry.itemType,entry.itemId,warehouse.id);sellable+=entry.itemType==='book'?E.stock(database,entry.itemId,warehouse.id):0;reserved+=I.reserved(database,entry.itemType,entry.itemId,warehouse.id);}physical=E.round(physical);reserved=E.round(reserved);sellable=E.round(sellable);physicalTotal+=physical;availableTotal+=books?sellable:physical-reserved;if((books?sellable:physical-reserved)<=threshold)lowStockCount++;return{...entry.source,_query326:{itemType:entry.itemType,physical,bookAvailable:sellable,reserved,defaultReorderLevel:threshold}};}).sort((a,b)=>text(a.name||a.title).localeCompare(text(b.name||b.title),'ar',{numeric:true,sensitivity:'base'})||text(a.id).localeCompare(text(b.id)));
 const total=prepared.length,limit=Math.max(1,Math.min(200,Math.trunc(Number(request.limit))||40));let offset=Math.max(0,Math.trunc(Number(request.offset))||0);if(offset>=total&&total)offset=Math.floor((total-1)/limit)*limit;
 return{ok:true,rows:prepared.slice(offset,offset+limit),total,offset,limit,physicalTotal:E.round(physicalTotal),availableTotal:E.round(availableTotal),warehouseTotal:warehouses.length,lowStockCount,lowStockThreshold:threshold,schoolId:request.schoolId,yearId:request.yearId};
}
let appliedView=0;
w.document?.addEventListener?.('school-sync-applied',()=>{appliedView++;});
async function readLocalSlices(request,stillVisible){
 const session=identity(),account=w.currentUser,d=w.db,epoch=w.__workspaceEpoch,applied=appliedView,stamp=d.settings?.lastLocalChangeAt;
 const names=request.collection==='students'?['students','classes','enrollments','guardians']:[request.collection];
 const sources=names.map(name=>{const ref=name.split('.').reduce((v,k)=>v?.[k],d);return {name,ref,count:ref?.length};});
 const valid=()=>d===w.db&&account===w.currentUser&&epoch===w.__workspaceEpoch&&applied===appliedView&&stamp===d.settings?.lastLocalChangeAt&&session===identity()&&available()&&
  sources.every(({name,ref,count})=>name.split('.').reduce((v,k)=>v?.[k],d)===ref&&count===ref?.length)&&(!stillVisible||stillVisible());
 const iter=listSteps(request,false,true),clock=()=>globalThis.performance?.now?.()??Date.now();
 // Boosted scheduler.yield continuations can starve ordinary WebView
 // tasks. Allow a regular turn before starting and between bursts.
 let turns=0;
 for(;;){
  if(turns++%4&&w.scheduler?.yield)await w.scheduler.yield();else await new Promise(resolve=>setTimeout(resolve,0));
  if(!valid())throw Object.assign(Error('تغيّرت بيانات القائمة أثناء القراءة.'),{code:'QUERY_SNAPSHOT_CHANGED'});
  const start=clock();
  for(let chunk=0;chunk<12;chunk++){
   const step=iter.next();if(step.done)return step.value;
   if(clock()-start>=5)break;
  }
 }
}
async function view349(options,stillVisible){
 const request=defaults(options||{});validate(request);
 const catalog=['bookCatalog326','inventoryCatalog326'].includes(request.purpose)?catalogLocal349(request):null;
 if(!catalog&&(!localLists349.has(request.collection)||request.purpose))return page(options);
 const result=catalog||(shouldSlice(request)?await readLocalSlices(request,stillVisible):fallback(request));return{...result,source:'local-live-view',durable:w.__schoolNativeSaveAck?.ok===true&&w.__schoolNativeSaveAck?.current===true&&current(snapshot())};
}
async function page(options){
 const request=defaults(options||{});validate(request);if(!nativeAvailable())return fallback(request);
 const ready=cached(request);if(ready)return ready;
 const session=identity(),database=w.db;await w.SchoolOfflineData?.committed?.();if(!authorized()||session!==identity()||database!==w.db)throw Error('تغيّرت الجلسة أثناء البحث.');
 const context=snapshot();if(!current(context))throw Error('أكمل الحفظ المحلي قبل البحث.');const id='query326-'+(++sequence)+'-'+Date.now();
 return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{requests.delete(id);reject(Error('انتهت مهلة قراءة الصفحة المحلية. أعد المحاولة.'));},60000);requests.set(id,{resolve,reject,timer,context,request,schoolId:request.schoolId});try{if(!w.schoolAppNavigate('schoolapp://query-page?id='+encodeURIComponent(id)+'&query='+encodeURIComponent(JSON.stringify(request))))throw Error('خدمة البحث المحلية غير متاحة.');}catch(error){clearTimeout(timer);requests.delete(id);reject(error);}});
}
function receive(id,result){const pending=requests.get(id);if(!pending)return;requests.delete(id);clearTimeout(pending.timer);if(!current(pending.context))return pending.reject(Object.assign(Error('تغيّرت الجلسة أو البيانات أثناء البحث؛ أعد قراءة الصفحة.'),{code:'QUERY_SNAPSHOT_CHANGED'}));if(!result?.ok)return pending.reject(Object.assign(Error(result?.message||'تعذر قراءة الصفحة المحلية.'),{code:result?.code}));if(text(result.schoolId)!==pending.schoolId)return pending.reject(Error('نتيجة البحث تخص مدرسة أخرى.'));remember(pending.request,pending.context,result);pending.resolve(result);}
async function all(options){const request=defaults(options||{});validate(request);if(!nativeAvailable())return fallback(request,true).rows;const context=snapshot();let result=[],offset=0,sourceSequence=null,total=0;do{if(!authorized()||context.identity!==identity()||context.database!==w.db)throw Error('تغيّرت الجلسة أثناء تجهيز النتائج.');const pageResult=await page({...request,offset,limit:200});if(sourceSequence!==null&&sourceSequence!==pageResult.sequence)throw Error('تغيّرت البيانات أثناء تجهيز النتائج؛ أعد المحاولة.');sourceSequence=pageResult.sequence;total=pageResult.total;result.push(...pageResult.rows);offset+=pageResult.rows.length;if(!pageResult.rows.length&&offset<total)throw Error('لم تكتمل قراءة نتائج البحث.');}while(offset<total);return result;}
w.addEventListener?.('school:session',()=>{invalidate();for(const pending of requests.values()){clearTimeout(pending.timer);pending.reject(Error('تغيّرت الجلسة أثناء البحث.'));}requests.clear();});
w.document?.addEventListener?.('school-data-saved',invalidate);w.document?.addEventListener?.('school-sync-applied',invalidate);
w.SchoolQuery326={studentGenderCounts487,page,view349,all,receive,available,defaults,authorized,scopeKey:identity,peek,preview336,invalidate};
})(window);
