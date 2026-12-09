/* Count newly added primary business records, never reads, imports, edits or accounting mirrors. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolOperationUsage413=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const state=new WeakMap(),list=(d,p)=>{const rows=p.split('.').reduce((o,k)=>o?.[k],d);return Array.isArray(rows)?rows:[];},text=x=>String(x??'').trim();
const paths=['students','guardians','staff','users','enrollments','classes','subjects','financialAccounts','invoices','financialVouchers','bookPurchases','purchaseReturns','studentInvoiceReturns','payments','expenses','salaryTransactions','grades','monthlyAssessments','attendance','staffAttendance','leaves','evaluations','earlyLeave','schoolAssets','openingBalances','suppliers','schoolBooks','schoolWarehouses','stockTransfers','stockAdjustments','feePlans','classFees','buses','routes','library','libraryLoans','inventory','homeworks','homework','schoolActivities','radioPrograms','examSchedules','v12.journalEntries','v12.complaints','v12.suggestions','v12.morningAssembly'];
const excludedReason=/استيراد|\bimport(?:ed|ing)?\b|تسجيل دخول|تسجيل خروج|خروج من التطبيق|تغيير كلمة المرور|استعادة كلمة المرور|قراءة|مقروء|مزامن|اختبار الاتصال|تفعيل|ترخيص|نسخ[ةه] احتياط|استعاد[ةه]|استرداد|تنزيل|تهيئ[ةه]|ترقية قاعدة البيانات|حفظ حالة|تأكيد المساحة|اعتماد مساحة|إعدادات? المزامنة|حفظ رابط|تحديث بيانات المدرسة/i;
const key=(path,id)=>path+'\u0000'+String(id),identity=d=>text(d.settings?.schoolCode||d.v12?.tenant?.schoolId).toUpperCase();
function capture(d){const ids=new Map();for(const path of paths){const set=new Set();for(const row of list(d,path)||[])if(row&&row.id!=null)set.add(String(row.id));ids.set(path,set);}return ids;}
function seed(d){if(!d||typeof d!=='object')return;state.set(d,{school:identity(d),ids:capture(d),yearIds533:new Set(list(d,'years').map(y=>String(y.id))),closingIds533:new Set(list(d,'v12.yearClosings').map(c=>String(c.id))),denied:new Set()});}
function known(d){let s=state.get(d);if(!s||s.school!==identity(d)){seed(d);s=state.get(d);}return s;}
function isImport(reason,options={}){return options.origin==='import'||options.source==='import'||options.imported===true||/استيراد|\bimport(?:ed|ing)?\b/i.test(text(reason));}
function plan(d,reason,options={}){
 const saved=known(d),next=new Map(),all=[];
 // Capture the exact current IDs and additions in the same pass. Every save
 // still observes in-place ID changes, deletions and additions in every table.
 for(const path of paths){const ids=new Set();next.set(path,ids);for(const row of list(d,path)||[]){if(!row||row.id==null)continue;const id=String(row.id);ids.add(id);if(!saved.ids.get(path)?.has(id))all.push({path,id,row});}}
 const newYears533=new Set(list(d,'years').filter(y=>y.id!=null&&!saved.yearIds533.has(String(y.id))).map(y=>String(y.id)));
 const newClosings533=list(d,'v12.yearClosings').filter(c=>c.status==='posted'&&c.id!=null&&!saved.closingIds533.has(String(c.id))),carryYears533=new Set([...newYears533,...newClosings533.map(c=>String(c.toYearId))]);
 const yearCarry533=x=>{const r=x.row,y=String(r.yearId??r.academicYearId??'');return carryYears533.has(y)&&((x.path==='classes'&&r.copiedFromClassId&&list(d,'classes').some(old=>String(old.id)===String(r.copiedFromClassId)))||(x.path==='subjects'&&r.copiedFromSubjectId&&list(d,'subjects').some(old=>String(old.id)===String(r.copiedFromSubjectId)))||(x.path==='feePlans'&&r.copiedFromFeeId&&list(d,'feePlans').some(old=>String(old.id)===String(r.copiedFromFeeId)&&String(old.yearId)===String(r.copiedFromYearId)))||(x.path==='openingBalances'&&newClosings533.some(c=>c.closingBatchId===r.closingBatchId&&String(c.fromYearId)===String(r.sourceYearId)&&c.openingBalanceIds?.some(id=>String(id)===String(r.id)))));};
 const addedStudents=all.some(x=>x.path==='students'),addedPeople=addedStudents||all.some(x=>['staff','guardians'].includes(x.path));
 const primary=all.filter(x=>{
  const r=x.row;if(r.deletedAt||r.cancelled===true||yearCarry533(x))return false;
  if(x.path==='v12.journalEntries')return r.sourceType==='manualJournal';
  if(['payments','expenses','salaryTransactions'].includes(x.path)&&r.voucherId)return false;
  if(addedStudents&&['guardians','enrollments'].includes(x.path))return false;
  if(addedPeople&&x.path==='users')return false;
  return true;
 });
 const excluded=isImport(reason,options)||excludedReason.test(text(reason))||options.systemOperation===true;
 const selected=primary.filter(x=>!excluded||saved.denied.has(key(x.path,x.id)));
 const unique=new Map(selected.map(x=>[key(x.path,x.id),{path:x.path,id:x.id}]));
 return {database:d,school:saved.school,next,records:[...unique.values()],count:unique.size,excluded,action:text(reason||options.operationName),generation:saved};
}
function accept(d,proposal){if(proposal?.database!==d||proposal.generation!==state.get(d)||proposal.school!==identity(d))throw Error('تغيرت مساحة عداد العمليات أثناء الحفظ.');const s=proposal.generation;for(const [p,ids]of capture(d)){const prior=s.ids.get(p)||new Set();for(const id of ids)prior.add(id);s.ids.set(p,prior);}s.yearIds533=new Set(list(d,'years').map(y=>String(y.id)));s.closingIds533=new Set(list(d,'v12.yearClosings').map(c=>String(c.id)));for(const r of proposal.records)s.denied.delete(key(r.path,r.id));}
function carry(from,to){const prior=state.get(from);if(prior&&identity(from)===identity(to))state.set(to,{school:prior.school,ids:new Map([...prior.ids].map(([p,ids])=>[p,new Set(ids)])),yearIds533:new Set(prior.yearIds533),closingIds533:new Set(prior.closingIds533),denied:new Set(prior.denied)});}
function refuse(d,proposal){if(proposal?.database===d&&proposal.generation===state.get(d))for(const r of proposal.records)proposal.generation.denied.add(key(r.path,r.id));}
function canAdd(status,count){return Number.isSafeInteger(count)&&count>=0&&(count===0||status?.activated&&Number(status.remaining)<0||Number.isSafeInteger(Number(status?.remaining))&&count<=Number(status.remaining));}
return {seed,carry,plan,accept,refuse,canAdd,isImport,paths:Object.freeze(paths.slice()),trialLimit:200};
});
