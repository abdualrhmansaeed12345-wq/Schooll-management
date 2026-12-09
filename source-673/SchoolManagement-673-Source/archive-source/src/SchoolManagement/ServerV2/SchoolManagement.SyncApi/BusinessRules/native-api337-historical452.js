(function(root){'use strict';
const D=root.SchoolDelta250,H=root.SchoolHistoricalImport452Core;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??'');
const commandKind='historicalResults452',reserved=id=>/^HIST452-/.test(String(id??''));
const roots=new Set(H.roots),audits=new Set(['v6AuditLog','v6StudentClassSnapshot']);
const usage=new Set(['operationCount','schoolLicenseUsage']);
const key=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===1&&
 (typeof value.id==='string'&&value.id.length>0&&value.id.length<=200||typeof value.id==='number'&&Number.isSafeInteger(value.id));
const initializer=c=>c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0&&
 (c.path?.length===1&&roots.has(c.path[0])||c.path?.length===2&&c.path[0]==='v12'&&c.path[1]==='operationLedger');
function infrastructure(c){const p=c.path||[];return audits.has(p[0])||p[0]==='v12'&&(p[1]==='auditChain'||usage.has(p[1]));}
function* compare(expected,actual){
 let work635=0;
 // Collection order is not a business edit in the keyed delta protocol. Nested
 // arrays (marks, scope references and receipt content) retain exact ordering.
 function* collection(a,b){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;const map=new Map();
  for(const row of a){if(++work635%128===0)yield 'historical-compare635';if(!row||row.id==null||map.has(String(row.id)))return D.equal(a,b);map.set(String(row.id),row);}
  const seen=new Set();for(const row of b){if(++work635%128===0)yield 'historical-compare635';const id=String(row?.id);if(!row||row.id==null||seen.has(id)||!map.has(id)||!D.equal(map.get(id),row))return false;seen.add(id);}return true;}
 function* image(a,b,nested=false){const keys=new Set([...Object.keys(a||{}),...Object.keys(b||{})]);for(const name of keys){
   if(!nested&&audits.has(name)||nested&&(name==='auditChain'||usage.has(name)))continue;
   if(!Object.hasOwn(a||{},name)||!Object.hasOwn(b||{},name))return false;
   if(!nested&&name==='v12'){if(!(yield* image(a[name],b[name],true)))return false;continue;}
   if(Array.isArray(a[name])&&Array.isArray(b[name])){if(!(yield* collection(a[name],b[name])))return false;}
   else if(!D.equal(a[name],b[name]))return false;
  }return true;}
 if(!(yield* image(expected,actual)))throw Error('آثار الاستيراد لا تطابق إعادة الاعتماد المتحققة؛ لا يمكن تغيير درجات أو حسابات أو بيانات أخرى معها.');
}
function validate(x){const it=steps635(x);let s;do{s=it.next();}while(!s.done);return s.value;}
function* steps635(x){
 const {before,after,changes=[]}=x;
 const relevant=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'||['grades','academicHistory','historicalResultImports'].includes(c.path?.[0]));
 if(!relevant.length)return false;
 for(const c of relevant)if(c.path?.[0]==='v12'&&c.path.length===2&&[c.before,c.after].some(value=>Array.isArray(value)&&value.some(row=>row?.kind===commandKind||reserved(row?.id))))throw Error('أوامر الاستيراد التاريخية لا تستبدل أو تحذف كمجموعة.');
 const old=rows(before?.v12,'operationLedger'),next=rows(after?.v12,'operationLedger');
 const historical=new Map([...old,...next].filter(r=>r.kind===commandKind||reserved(r.id)).map(r=>[String(r.id),r]));
 const candidates=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&
  (historical.has(String(c.path[2]?.id))||c.after?.kind===commandKind||c.before?.kind===commandKind||reserved(c.path[2]?.id)));
 const writes=changes.some(c=>['academicHistory','historicalResultImports'].includes(c.path?.[0])&&!initializer(c));
 if(!candidates.length){
  const historicalYears=new Set(rows(before,'years').filter(y=>y.historical===true&&y.archived===true&&y.active===false).map(y=>String(y.id)));
  const gradeChanges=changes.filter(c=>c.path?.[0]==='grades');
  const oldGrades=new Map((gradeChanges.length?rows(before,'grades'):[]).map(row=>[String(row.id),row])),newGrades=new Map((gradeChanges.length?rows(after,'grades'):[]).map(row=>[String(row.id),row]));
  const historicalMarks=gradeChanges.some(c=>c.path?.[0]==='grades'&&[oldGrades.get(String(c.path[1]?.id)),newGrades.get(String(c.path[1]?.id))].some(row=>row&&(row.historicalImport452===1||historicalYears.has(String(row.yearId)))));
  const lifecycle=changes.some(c=>c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path[1])&&c.afterExists===true&&c.after&&typeof c.after==='object'&&!Array.isArray(c.after));
  if((writes||historicalMarks)&&!lifecycle&&!x.yearLifecycleAfter391)throw Error('استيراد النتائج التاريخية يحتاج أمر اعتماد موثقًا وكاملًا؛ لا يُعدّل السجل منفردًا.');return false;
 }
 if(candidates.length>32)throw Error('الدفعة التاريخية تتجاوز 32 اعتمادًا؛ زامن الكشوف على دفعات أصغر.');
 yield 'historical-request635';
 const added=new Map();for(const change of candidates){const p=change.path,receipt=change.after;
  if(p.length!==3||!key(p[2])||change.beforeExists!==false||change.afterExists!==true||!receipt||typeof receipt!=='object'||Array.isArray(receipt)||
   receipt.kind!==commandKind||receipt.action!=='importHistoricalResults'||!same(p[2].id,receipt.id)||old.some(r=>same(r.id,receipt.id))||added.has(String(receipt.id)))throw Error('هوية اعتماد النتائج لا تقبل التعديل أو الحذف أو إعادة الإنشاء.');
  added.set(String(receipt.id),receipt);
 }
 // SQL applies the original keyed additions in transport order. Replay exactly
 // that immutable ledger order; dependencies cannot borrow a later command.
 const receipts=next.filter(row=>added.has(String(row.id)));
 if(receipts.length!==added.size)throw Error('أوامر اعتماد النتائج مفقودة أو مكررة.');
 const actor=rows(before,'users').find(u=>same(u.id,x.actor?.id));
 if(!actor||actor.active===false||actor.deletedAt||!H.administrator(actor)||x.schoolAdmin452!==true||before.settings?.branchScoped===true)
  throw Error('اعتماد النتائج التاريخية يحتاج حساب مدير المدرسة الكامل الفعال.');
 const clock=Date.parse(x.serverTime451);if(!Number.isFinite(clock))throw Error('وقت الخادم الموثق غير متاح للتحقق.');
 let requestBytes=0,gradeCount=0;
 for(const receipt of receipts){
  if(typeof x.schoolId452!=='string'||!x.schoolId452||receipt.request?.schoolId!==x.schoolId452)throw Error('رمز مدرسة الاستيراد لا يطابق جلسة المدرسة الموثقة.');
  yield 'historical-request635';
  const request=H.canonicalRequest(receipt.request);
  if(Date.parse(request.at)>clock+300000)throw Error('توقيت اعتماد النتائج لاحق لوقت الخادم؛ صحح ساعة الجهاز وأعد الاعتماد.');
  if(!D.equal(request,receipt.request)||receipt.id!==request.commandId)throw Error('بيانات أمر الاستيراد غير مطابقة لنسخته المعتمدة.');
  requestBytes+=JSON.stringify(request).length;gradeCount+=request.sheets.reduce((sum,sheet)=>sum+sheet.students.reduce((n,student)=>n+student.grades.length,0),0);
 }
 if(requestBytes>8*1024*1024||gradeCount>20000)throw Error('الدفعة التاريخية تتجاوز حجم التحقق الآمن؛ زامن الكشوف على دفعات أصغر.');
 let work635=0;
 for(const c of changes){if(++work635%128===0)yield 'historical-request635';if(initializer(c)||infrastructure(c))continue;const path=c.path||[];
  if(candidates.includes(c))continue;
  if(path[0]==='users'&&(path.length!==3||!key(path[1])||!['studentIds','guardianId'].includes(path[2])||!rows(before,'users').some(user=>same(user.id,path[1].id))))throw Error('الاستيراد يحدّث روابط الأسرة للحساب الموجود فقط؛ لا يغير صلاحيات أو هوية الحساب.');
  if(!roots.has(path[0])||path.length<2||!key(path[1])||path.slice(2).some(part=>typeof part!=='string')||c.afterExists!==true)
   throw Error('الاستيراد التاريخي لا يحذف سجلًا ولا يدمج إعدادات أو مستندات مالية أو تعديل حساب.');
 }
 root.__nativeRulePhase350?.('historical-import-replay');
 let prepared=before;
 for(const receipt of receipts){const replay=yield* H.replaySteps635(prepared,actor,receipt.request);
  yield 'historical-receipt635';
  if(!D.equal(replay.receipt,receipt))throw Error('شهادة الاستيراد أو مراجعها أو عدد النتائج لا يطابق إعادة التنفيذ.');
  prepared=replay.after;
 }
 // The existing protocol intentionally omits local edit/save clocks on field
 // updates. Apply its canonical delta to the authoritative image before the
 // exact comparison; new-row clocks and immutable commands remain exact.
 const delta=yield* D.diffSteps635(before,prepared);
 yield 'historical-apply635';
 const expected=yield* D.applySteps635(before,delta);
 yield 'historical-compare635';
 yield* compare(expected,after);
 yield 'historical-compare635';
 root.SchoolNativeInfrastructure338.validate({...x,actor,changes:changes.filter(infrastructure)});
 return true;
}
root.SchoolNativeHistorical452={validate,steps635};
})(globalThis);
