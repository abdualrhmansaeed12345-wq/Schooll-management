(function(root){
'use strict';
const D=root.SchoolDelta250,A=root.SchoolAcademicStructure292Core;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??''),copy=x=>JSON.parse(JSON.stringify(x));
const equal=(a,b)=>D.operationEqual(a,b),keys=(a,b)=>new Set([...Object.keys(a||{}),...Object.keys(b||{})]);
function academicReplay350(before){
 // The academic core mutates only these definitions, settings and append-only
 // audit lists. Keep all historical students, grades and financial witnesses
 // available for its checks without serializing another full school image.
 const work={...before,settings:{...(before.settings||{})},v12:{...(before.v12||{})}};
 for(const key of ['years','classes','subjects','classSubjects','terms','termStates','gradeLevels292','academicStages292'])work[key]=copy(rows(before,key));
 work.settings.studyTypes250=copy(rows(before.settings,'studyTypes250'));
 for(const key of ['academicStructureAudit292','operationLedger'])work.v12[key]=rows(before.v12,key).slice();
 return work;
}
function manager(actor,before){
 const role=String(actor.role||'').normalize('NFKC').replace(/[\s_-]/g,'').toLowerCase(),full=actor.active!==false&&!actor.deletedAt&&(actor.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role));
 if(!full||before.settings?.branchScoped===true||actor.branchId&&actor.isFullAdmin!==true&&String(actor.username||'').toLowerCase()!=='admin')throw Error('بيانات المدرسة والتقويم متاحة لمدير النظام العام فقط.');
}
function profile(before,after,actor,changes){
 const touched=changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='schoolProfile'||c.path?.[0]==='settings'&&c.path[1]==='schoolProfile');if(!touched)return;
 manager(actor,before);
 if(['settings','v12'].some(scope=>!D.equal(before[scope]?.schoolProfile?.printHeaderLayout709,after[scope]?.schoolProfile?.printHeaderLayout709))&&
    !D.equal(after.settings?.schoolProfile?.printHeaderLayout709,after.v12?.schoolProfile?.printHeaderLayout709))throw Error('تنسيق الترويسة مختلف بين سجلي المدرسة؛ احفظ الترويسة الموحدة.');
 const policyFields404=['educationGender','educationLayout306','genderPolicy404'];
 if(['settings','v12'].some(scope=>policyFields404.some(k=>!D.equal(before[scope]?.schoolProfile?.[k],after[scope]?.schoolProfile?.[k])))){
  const a=after.settings?.schoolProfile,b=after.v12?.schoolProfile;
  for(const k of policyFields404)if(a&&b&&Object.hasOwn(a,k)&&Object.hasOwn(b,k)&&!D.equal(a[k],b[k]))throw Error('إعداد سياسة الطلاب مختلف بين سجلي المدرسة؛ احفظ السياسة الموحدة.');
 }
 const limits={name:150,schoolName:150,nameEn:150,phone:40,whatsapp:40,email:160,website:240,address:300,header:300,printHeaderRight:300,printHeaderLeft:300,portalPhone:40,portalEmail:160,portalAddress:300,portalContactNote:300,schoolCode:150,licenseNo:150,ownershipName:150,academicYearLabel:150,educationOffice:150,ministry:150,principalName:150,deputyName:150,socialWorkerName:150,village:150,street:300,postalCode:40,addressDetails:600,notes:2000,countryName:150,governorateName:150,directorateName:150,uzlaName:150};
 const additional=new Set(['configured','configuredAt','schoolType','educationGender','educationLayout306','genderPolicy404','countryId','governorateId','directorateId','uzlaId','principalPersonRef','deputyPersonRef','latitude','longitude','logo','printHeaderLayout709']);
 for(const scope of ['v12','settings']){
  if(!changes.some(c=>c.path?.[0]===scope&&c.path[1]==='schoolProfile'))continue;
  const old=before[scope]?.schoolProfile||{},next=after[scope]?.schoolProfile;
  if(!next||typeof next!=='object'||Array.isArray(next))throw Error('بيانات المدرسة تحتاج سجلًا صالحًا؛ لا تحذف ملف المدرسة.');
  for(const k of keys(old,next)){
   if(D.equal(old[k],next[k]))continue;
   if(!Object.hasOwn(next,k))throw Error('لا يمكن حذف حقل تاريخي من بيانات المدرسة.');
   const v=next[k];
   if(!Object.hasOwn(limits,k)&&!additional.has(k))throw Error('حقل بيانات المدرسة يحتاج حارسه المعتمد: '+k);
   if(k==='printHeaderLayout709')root.SchoolCertificateCore.validateHeaderLayout709(v);
   if(Object.hasOwn(limits,k)&&(typeof v!=='string'||v.length>limits[k]||['name','schoolName'].includes(k)&&!v.trim()))throw Error('قيمة بيانات المدرسة أو طولها غير صالح.');
   if(['email','portalEmail'].includes(k)&&v&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw Error('البريد الإلكتروني للمدرسة أو البوابة غير صالح.');
   if(k==='website'&&v&&!/^https?:\/\/[^\s]+$/i.test(v))throw Error('الموقع الإلكتروني للمدرسة غير صالح.');
   if(k==='configured'&&typeof v!=='boolean'||k==='schoolType'&&!['government','private','community'].includes(v)||k==='educationGender'&&!['mixed','boys','girls'].includes(v)||k==='educationLayout306'&&!['shared','classes','separate'].includes(v))throw Error('نوع المدرسة أو تنظيم الدراسة غير صالح.');
   if(k==='configuredAt'&&(typeof v!=='string'||!Number.isFinite(Date.parse(v))||old[k]!=null))throw Error('لا تغير تاريخ إعداد المدرسة السابق.');
   if(['countryId','governorateId','directorateId','uzlaId'].includes(k)&&!(typeof v==='string'&&v.length<=150||typeof v==='number'&&Number.isSafeInteger(v)&&v>=0))throw Error('مرجع الموقع الجغرافي للمدرسة غير صالح.');
   if(['latitude','longitude'].includes(k)&&(!['string','number'].includes(typeof v)||v!==''&&(!Number.isFinite(Number(v))||Math.abs(Number(v))>(k==='latitude'?90:180))))throw Error('إحداثيات المدرسة غير صالحة.');
   if(['principalPersonRef','deputyPersonRef'].includes(k)){
    if(typeof v!=='string'||v.length>200)throw Error('مرجع مسؤول المدرسة غير صالح.');
    if(v){const m=/^(staff|teachers|employees):(.+)$/.exec(v),person=m&&rows(after,m[1]).find(p=>same(p.id,m[2])&&p.active!==false&&!p.deletedAt);if(!person)throw Error('مسؤول المدرسة المختار غير موجود أو موقوف.');const nameKey=k==='principalPersonRef'?'principalName':'deputyName';if(!same(next[nameKey],person.fullName||person.name))throw Error('اسم مسؤول المدرسة لا يطابق مرجع الموظف.');}
   }
   if(k==='logo'&&(typeof v!=='string'||v.length>3*1024*1024||v&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\r\n]+$|^https?:\/\/[^\s]+$/i.test(v)))throw Error('شعار المدرسة غير صالح أو يتجاوز حد الحجم.');
  }
  if(['educationGender','educationLayout306','genderPolicy404'].some(k=>!D.equal(old[k],next[k]))&&Object.hasOwn(next,'genderPolicy404')){
   const policy=next.genderPolicy404;
   if(!policy||typeof policy!=='object'||Array.isArray(policy)||policy.version!==1||typeof policy.autoCreateSections!=='boolean'||!Array.isArray(policy.rules)||policy.rules.length>1000)throw Error('سياسة الطلاب غير صالحة أو تتجاوز الحد المسموح.');
   const validationDb={...after,settings:{...after.settings,schoolProfile:before.settings?.schoolProfile},v12:{...after.v12,schoolProfile:before.v12?.schoolProfile}};
   const normalized=root.SchoolGenderClasses257.validateProfile(validationDb,next);
   if(!D.equal(policy,normalized.genderPolicy404))throw Error('حقول سياسة الطلاب لا تطابق القواعد المعتمدة.');
  }
  for(const [refKey,nameKey]of [['principalPersonRef','principalName'],['deputyPersonRef','deputyName']])if(next[refKey]&&(!D.equal(old[refKey],next[refKey])||!D.equal(old[nameKey],next[nameKey]))){const m=/^(staff|teachers|employees):(.+)$/.exec(next[refKey]),p=m&&rows(after,m[1]).find(p=>same(p.id,m[2])&&p.active!==false&&!p.deletedAt);if(!p||!same(next[nameKey],p.fullName||p.name))throw Error('اسم مسؤول المدرسة لا يطابق مرجع الموظف.');}
 }
}
function calendar(before,after,actor,changes){
 if(!changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='schoolCalendar'))return;manager(actor,before);
 const old=before.v12?.schoolCalendar||{},c=after.v12?.schoolCalendar,allowed=new Set(['weekend','dayStart','weekDays','weekStart','breakAfter','breakMinutes','lessonMinutes','lessonsPerDay']);
 if(!c||typeof c!=='object'||Array.isArray(c))throw Error('تقويم المدرسة يحتاج سجلًا صالحًا.');
 for(const k of keys(old,c))if(!D.equal(old[k],c[k])&&(!allowed.has(k)||!Object.hasOwn(c,k)))throw Error('لا يمكن تغيير حقل تقويم غير معتمد أو حذف تاريخه.');
 const days=root.SchoolAcademicCore.days;
 if(!Array.isArray(c.weekDays)||!c.weekDays.length||c.weekDays.length>7||new Set(c.weekDays).size!==c.weekDays.length||c.weekDays.some(d=>!days.includes(d)))throw Error('أيام الدراسة غير صالحة.');
 if(c.weekend!=null&&(!Array.isArray(c.weekend)||c.weekend.length>7||c.weekend.some(d=>!days.includes(d)))||c.weekStart!=null&&!days.includes(c.weekStart)&&!['sunday','monday','tuesday','wednesday','thursday','friday','saturday'].includes(c.weekStart))throw Error('أيام تقويم المدرسة غير صالحة.');
 for(const [k,min,max]of [['lessonsPerDay',1,12],['lessonMinutes',5,180],['breakAfter',1,12],['breakMinutes',0,120]])if(!Number.isInteger(c[k])||c[k]<min||c[k]>max)throw Error('عدد الحصص أو أوقات التقويم غير صالحة.');
 if(c.breakAfter>c.lessonsPerDay||!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.dayStart)||root.SchoolAcademicCore.slots(after).some(s=>Number(s.end.split(':')[0])>=24))throw Error('جدول اليوم الدراسي يتجاوز الوقت المسموح.');
 for(const lesson of rows(after,'timetable').filter(t=>same(t.yearId,after.settings?.academicYearId)))root.SchoolAcademicCore.validateLesson(after,lesson,rows(after,'timetable'));
}
function terms(before,after,actor,changes,verifiedDefinitions=new Set()){
 const selected=changes.filter(c=>c.path?.[0]==='terms'||c.path?.[0]==='v12'&&c.path[1]==='academicStructureAudit292');
 const academicAuditIds369=new Set();if(changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'))for(const image of [before,after])for(const a of rows(image.v12,'operationLedger'))if(a.kind==='academicStructure292')academicAuditIds369.add(String(a.id??''));
 const ledgerTouched=changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&academicAuditIds369.has(String(c.path[2]?.id??'')));
 if(!selected.length&&!ledgerTouched&&!changes.some(c=>c.path?.[0]==='years'&&c.path.at(-1)==='termIds'))return;
 manager(actor,before);
 const oldAudit=new Map(rows(before.v12,'academicStructureAudit292').map(a=>[String(a.id),a])),allAudit=rows(after.v12,'academicStructureAudit292');
 for(const a of oldAudit.values())if(!allAudit.some(n=>same(n.id,a.id)&&D.equal(n,a)))throw Error('تدقيق الهيكل السابق لا يمكن تعديله أو حذفه.');
 const oldLedger=new Map(rows(before.v12,'operationLedger').map(a=>[String(a.id),a])),ledger=rows(after.v12,'operationLedger');
 for(const a of oldLedger.values())if(a.kind==='academicStructure292'&&!ledger.some(n=>same(n.id,a.id)&&D.equal(n,a)))throw Error('دفتر تدقيق الهيكل السابق لا يمكن تعديله أو حذفه.');
 const fresh=allAudit.filter(a=>!oldAudit.has(String(a.id))&&!verifiedDefinitions.has(String(a.id)));
 if(!fresh.length&&!changes.some(c=>['terms','termStates'].includes(c.path?.[0])||c.path?.[0]==='years'&&c.path.at(-1)==='termIds')){
  // Definition replay already checked these new audits and their ledger mirrors.
  // With no term/state/link edit, avoid cloning the entire school a second time.
  for(const entry of ledger.filter(a=>a.kind==='academicStructure292'&&!oldLedger.has(String(a.id))))if(!verifiedDefinitions.has(String(entry.id)))throw Error('دفتر الهيكل الجديد يحتاج تدقيقًا مطابقًا.');
  return;
 }
 const replay=academicReplay350(before),touched=new Set(),years=new Map(rows(before,'years').map(y=>[String(y.id),y]));
 replay.terms=rows(replay,'terms');replay.termStates=rows(replay,'termStates');
 for(const c of selected){const offset=c.path[0]==='v12'?2:1;
  if(c.path.length===offset&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&!c.after.length)continue;
  if(c.path.length<=offset||typeof c.path[offset]!=='object')throw Error('تعريف الفصول والتدقيق يحتاج مسار سجل محدد.');
  if(c.path[0]==='v12'&&(c.path.length!==3||c.beforeExists!==false||c.afterExists!==true))throw Error('تدقيق الهيكل يقبل إضافة أصل جديد فقط.');
 }
 const fields=new Set(['id','createdAt','createdBy','name','yearId','academicYearId','order','start','end','status','active','updatedAt','updatedBy']);
 for(const audit of fresh){
  // Replaying another term may normalize this untouched term. Its first
  // audit must match the original raw preimage; repeated audits follow replay.
  const value=audit.after,current=rows(touched.has(String(audit.recordId))?replay:before,'terms').find(t=>same(t.id,audit.recordId)),year=years.get(String(value?.yearId));
  if(audit.entity!=='terms'||!['addTerm','updateTerm'].includes(audit.action))throw Error('تدقيق الهيكل لهذا الإجراء يحتاج حارسه المعتمد.');
  if(!value||!['string','number'].includes(typeof value.id)||!String(value.id)||String(value.id).length>200||typeof audit.id!=='string'||!audit.id||audit.id.length>200||!same(audit.recordId,value.id)||!same(audit.userId,actor.id)||!same(audit.userName,actor.name||actor.username)||!Number.isFinite(Date.parse(audit.at))||!Number.isFinite(Date.parse(value.updatedAt))||!same(value.updatedBy,actor.id))throw Error('تدقيق الفصل لا يطابق المنفذ أو السجل.');
  if(!year||year.closed||year.locked||year.archived||['closed','archived','مغلق'].includes(year.status))throw Error('السنة الدراسية مقفلة أو غير موجودة.');
  if(!same(value.yearId,value.academicYearId)||current&&!same(current.yearId||current.academicYearId,value.yearId)||!equal(current||null,audit.before)||audit.action!==(current?'updateTerm':'addTerm'))throw Error('تدقيق الفصل لا يطابق القيمة السابقة أو هوية السنة.');
  const expectedLedger={...copy(audit),operationId:audit.id,table:'terms',kind:'academicStructure292'};
  if(!ledger.some(a=>same(a.id,audit.id)&&D.equal(a,expectedLedger))||oldLedger.has(String(audit.id)))throw Error('تدقيق الفصل يحتاج دفتر عمليات جديدًا مطابقًا.');
  for(const k of keys(current,value))if(!fields.has(k)&&!D.equal(current?.[k],value[k]))throw Error('حقل الفصل يحتاج حارسه المعتمد: '+k);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value.start)||!/^\d{4}-\d{2}-\d{2}$/.test(value.end)||new Date(value.start+'T12:00:00Z').toISOString().slice(0,10)!==value.start||new Date(value.end+'T12:00:00Z').toISOString().slice(0,10)!==value.end)throw Error('تواريخ الفصل غير صالحة.');
  if(!current){if(!Number.isFinite(Date.parse(value.createdAt))||!same(value.createdBy,actor.id))throw Error('هوية إنشاء الفصل غير صالحة.');replay.terms.push({id:value.id,createdAt:value.createdAt,createdBy:value.createdBy});}
  else if(!D.equal(current.createdAt,value.createdAt)||!D.equal(current.createdBy,value.createdBy))throw Error('لا يمكن تغيير أصل إنشاء الفصل.');
  const RealDate=root.Date,stamp=value.updatedAt;
  try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};
   const expected=A.saveTerm(replay,actor,value);if(!equal(expected,value))throw Error('قيمة الفصل لا تطابق حارس التعريف الأكاديمي.');
  }finally{root.Date=RealDate;}
  touched.add(String(value.id));
 }
 for(const entry of ledger.filter(a=>a.kind==='academicStructure292'&&!oldLedger.has(String(a.id))&&!verifiedDefinitions.has(String(a.id))))if(!fresh.some(a=>same(a.id,entry.id)))throw Error('دفتر الهيكل الجديد يحتاج تدقيقًا مطابقًا.');
 const next=new Map(rows(after,'terms').map(t=>[String(t.id),t]));
 for(const id of touched)if(!next.has(id))throw Error('تدقيق الفصل الجديد يحتاج سجل الفصل نفسه في الدفعة.');
 for(const id of touched){const term=next.get(id),states=rows(after,'termStates').filter(s=>same(s.termId,id)&&same(s.yearId,term.yearId)),expected=rows(replay,'termStates').find(s=>same(s.termId,id)&&same(s.yearId,term.yearId));if(states.length!==1||!expected||!equal({...expected,id:states[0].id},states[0]))throw Error('تعريف الفصل يحتاج حالته المطابقة في المعاملة نفسها.');}
 const stateKeys=new Set();for(const s of rows(after,'termStates').filter(s=>s.termId)){const key=String(s.yearId)+'|'+String(s.termId);if(stateKeys.has(key))throw Error('حالة الفصل الدراسي مكررة.');stateKeys.add(key);}
 for(const id of new Set([...rows(before,'terms').map(t=>String(t.id)),...next.keys()])){
  const b=rows(before,'terms').find(t=>same(t.id,id)),n=next.get(id),r=rows(replay,'terms').find(t=>same(t.id,id));
  if(!equal(b,n)&&(!touched.has(id)||!n||!equal(r,n)))throw Error('تعديل الفصل يحتاج تدقيقًا مطابقًا؛ لا تحذف الفصل التاريخي.');
 }
 for(const c of changes.filter(c=>c.path?.[0]==='termStates')){
  if(c.path.length===1&&c.beforeExists===false&&Array.isArray(c.after)&&!c.after.length)continue;
  const id=c.path[1]?.id,n=rows(after,'termStates').find(s=>same(s.id,id)),r=n&&rows(replay,'termStates').find(s=>same(s.termId,n.termId)&&same(s.yearId,n.yearId));
  if(!n||!r||!touched.has(String(n.termId))||!equal({...r,id:n.id},n))throw Error('حالة الفصل لا تطابق التعريف والتدقيق.');
 }
 for(const c of changes.filter(c=>c.path?.[0]==='years'&&c.path.at(-1)==='termIds')){
  const id=c.path[1]?.id,y=rows(after,'years').find(y=>same(y.id,id)),prior=years.get(String(id));
  const expected=[...new Set([...(prior?.termIds||[]).map(String),...fresh.filter(a=>same(a.after.yearId,id)).map(a=>String(a.recordId))])];
  if(!y||!Array.isArray(y.termIds)||new Set(y.termIds.map(String)).size!==y.termIds.length||!D.equal([...y.termIds.map(String)].sort(),expected.sort()))throw Error('روابط فصول السنة لا تطابق التدقيق المحفوظ.');
 }
}
function lessonPeriods349(before,after,actor,changes){
 if(!changes.some(c=>c.path?.[0]==='lessonPeriods'||c.path?.[0]==='settings'&&['schoolDayStart','lessonCount','breakAfterPeriod','breakMinutes','lessonDurationMinutes','periodDuration','classDuration'].includes(c.path[1])||c.path?.[0]==='v12'&&c.path[1]==='schoolCalendar'&&['dayStart','lessonsPerDay','lessonMinutes','breakAfter','breakMinutes'].includes(c.path[2])))return;
 manager(actor,before);const list=after.lessonPeriods;
 // A new school can receive its first calendar before a bell table exists.
 // Absence in both images is not deletion. An existing table stays protected.
 if(list===undefined&&!Object.hasOwn(before,'lessonPeriods'))return;
 if(!Array.isArray(list))throw Error('لا تحذف جدول أوقات الحصص.');
 if(!list.length&&!rows(before,'lessonPeriods').length)return;
 const s=after.settings||{},cal=after.v12?.schoolCalendar||{},count=Number(s.lessonCount??cal.lessonsPerDay??8),breakAfter=Number(s.breakAfterPeriod??cal.breakAfter??4),pause=Number(s.breakMinutes??cal.breakMinutes??20),duration=Number(s.lessonDurationMinutes??s.periodDuration??s.classDuration??cal.lessonMinutes??40),start=String(s.schoolDayStart??cal.dayStart??'07:30');
 if(!Number.isInteger(count)||count<1||count>12||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!Number.isInteger(breakAfter)||breakAfter<1||breakAfter>count||!Number.isInteger(pause)||pause<0||pause>120||!Number.isInteger(duration)||duration<5||duration>180||list.length!==count)throw Error('إعدادات أوقات الحصص غير صالحة.');
 for(const field of ['lessonDurationMinutes','periodDuration','classDuration'])if(s[field]!=null&&s[field]!==duration)throw Error('مدة الحصة يجب أن تتطابق في إعدادات المدرسة.');
 for(const [field,value]of [['lessonsPerDay',count],['lessonMinutes',duration],['breakAfter',breakAfter],['breakMinutes',pause],['dayStart',start]])if(cal[field]!=null&&cal[field]!==value)throw Error('أوقات الحصص يجب أن تتطابق مع تقويم المدرسة.');
 const [h,m]=start.split(':').map(Number),clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');let cursor=h*60+m;
 for(let i=0;i<count;i++){const end=cursor+duration;if(end>=1440||!D.equal(list[i],{id:i+1,number:i+1,start:clock(cursor),end:clock(end),duration}))throw Error('أوقات الحصص يجب أن تطابق مولد الحصص وإعدادات المدرسة.');cursor=end;if(i+1===breakAfter)cursor+=pause;}
}
function assets349(before,after,actor,changes){
 if(!changes.some(c=>c.path?.[0]==='schoolAssets'))return;manager(actor,before);
 const original=new Map(rows(before,'schoolAssets').map(r=>[String(r.id),r])),next=new Map(rows(after,'schoolAssets').map(r=>[String(r.id),r]));
 if(next.size!==rows(after,'schoolAssets').length)throw Error('معرف أصل المدرسة مكرر.');
 // Preserve the detached replay and every original witness without expanding
 // native-backed history or media into one whole-school JSON string.
 const work=D.copy(before);work.schoolAssets=copy(rows(before,'schoolAssets'));
 for(const [id,old]of original)if(!next.has(id))throw Error('حذف أصل المدرسة يحتاج مسار أرشفة معتمدًا؛ حافظ على سجله.');
 for(const [id,value]of next){const old=original.get(id);if(equal(old,value))continue;
  if(!/^[A-Za-z0-9_-]{4,160}$/.test(id)||!same(value.updatedBy,actor.id)||!old&&!same(value.createdBy,actor.id)||!Number.isFinite(Date.parse(value.updatedAt))||!Number.isFinite(Date.parse(value.createdAt)))throw Error('هوية منفذ أصل المدرسة أو تاريخه غير صالح.');
  if(old&&(!D.equal(old.createdAt,value.createdAt)||!same(old.createdBy,value.createdBy)))throw Error('هوية أصل المدرسة التاريخية ثابتة.');
  const input=copy(value);if(!old)delete input.id;const expected=root.SchoolAccountingV56Core.saveAsset(work,actor,input);
  const ignored=new Set(['id','createdAt','createdBy','updatedAt']);for(const field of keys(expected,value))if(!ignored.has(field)&&!D.equal(expected[field],value[field]))throw Error('تعريف أصل المدرسة لا يطابق احتساب التكلفة والعملة والإهلاك.');
  expected.id=value.id;
 }
}
function legacyPeriodTimes401(before,after,actor,changes){
 const selected=changes.filter(c=>c.path?.[0]==='periodTimes');if(!selected.length)return;manager(actor,before);
 // Older clients serialized the bell schedule as an array. Object merging can
 // preserve its numbered entries while adding empty stage lists. Other legacy
 // initializers restore the array. Accept only this exact conversion in either
 // direction: populated stage lists, periods, times and extra fields stay fixed.
 const old=before.periodTimes,next=after.periodTimes;
 const forward=Array.isArray(old)&&next&&!Array.isArray(next)&&typeof next==='object'&&D.equal({...old,primary:[],upper:[]},next);
 const reverse=Array.isArray(next)&&old&&!Array.isArray(old)&&typeof old==='object'&&D.equal({...next,primary:[],upper:[]},old);
 if(selected.length!==1||selected[0].path.length!==1||selected[0].beforeExists!==true||selected[0].afterExists!==true||!forward&&!reverse)throw Error('تحويل صيغة أوقات الحصص يجب أن يحافظ على جميع الحصص والأوقات وبيانات المراحل دون تعديل.');
}
function academicStageInitialization463(before,after,actor,changes){
 if(!changes.some(c=>c.path?.[0]==='academicStages292'&&!(c.path.length===1&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&!c.after.length)))return false;
 manager(actor,before);
 // A retried original creation may already have been materialized identically by another guarded operation.
 if(Array.isArray(before.academicStages292)&&D.equal(before.academicStages292,after.academicStages292))return true;
 // Only deterministic first materialization of legacy stages; existing edits require their audited guard.
 if(rows(before,'academicStages292').length)throw Error('تعديل مرحلة تعليمية قائمة يحتاج حارس تعريفها وتدقيقها؛ لم تتغير المرحلة.');
 const current=String(before.settings?.academicYearId||''),year=rows(before,'years').find(y=>same(y.id,current));
 if(!year||A.closed(before,current)||year.closed||year.locked||year.archived||['closed','archived','مغلق'].includes(year.status))throw Error('لا تهيئ المراحل التعليمية في سنة مقفلة أو غير موجودة.');
 const replay=academicReplay350(before);A.init(replay);
 const expected=rows(replay,'academicStages292'),actual=after.academicStages292;
 if(!Array.isArray(actual)||new Set(actual.map(r=>String(r?.id??''))).size!==actual.length||actual.some(r=>!r||!['string','number'].includes(typeof r.id)||!String(r.id))||!D.equal(expected,actual))throw Error('تهيئة المراحل التعليمية لا تطابق تعريف المدرسة القديم؛ لم تقبل مرحلة معدلة أو محذوفة.');
 if(!D.equal(after.settings?.studyTypes250,replay.settings.studyTypes250))throw Error('نسخة المراحل التعليمية في الإعدادات لا تطابق التهيئة المعتمدة.');
 return true;
}
// Numeric/string year aliases are the same saved identity. The old copied-year
// reader toggled only these types; every other definition field remains exact.
function equivalentYearAliases526(expected,actual){
 if(!expected||!actual)return false;const a={...expected},b={...actual};
 for(const key of ['yearId','academicYearId'])if(Object.hasOwn(a,key)&&Object.hasOwn(b,key)&&['string','number'].includes(typeof a[key])&&['string','number'].includes(typeof b[key])&&same(a[key],b[key])){a[key]=String(a[key]);b[key]=String(b[key]);}
 return equal(a,b);
}
function gradeMigration349(before,after,actor,changes){
 if(!changes.some(c=>c.path?.[0]==='gradeLevels292'))return false;
 manager(actor,before);
 // Legacy classes deterministically define these rows. This is not permission
 // to save arbitrary grade definitions or to modify an archived year.
 const replay=academicReplay350(before);A.init(replay);
 const prior=new Map(rows(before,'gradeLevels292').map(r=>[String(r.id),r])),expected=new Map(rows(replay,'gradeLevels292').map(r=>[String(r.id),r])),next=new Map(rows(after,'gradeLevels292').map(r=>[String(r.id),r]));
 if(next.size!==rows(after,'gradeLevels292').length)throw Error('معرف الصف الأكاديمي مكرر.');
 for(const id of new Set([...prior.keys(),...next.keys()])){
  const old=prior.get(id),row=next.get(id);if(equal(old,row))continue;
  if(!row||!expected.has(id)||!equivalentYearAliases526(expected.get(id),row))throw Error('تعريف الصف يحتاج تدقيقه؛ التهيئة تقبل الصف المشتق المطابق فقط.');
  const year=rows(before,'years').find(y=>same(y.id,row.yearId));
  if(!year||year.closed||year.locked||year.archived||['closed','archived','مغلق'].includes(year.status)||A.closed(before,row.yearId))throw Error('لا تهيئ صفوف سنة مقفلة أو غير موجودة.');
 }
 return true;
}
function preserveUntouchedAcademicHistory489(work,before,after,audits,tables){
 const years=new Set(audits.map(a=>String(a.after?.yearId||a.after?.academicYearId||''))),touched=new Set(audits.map(a=>a.entity+'|'+String(a.recordId)));
 for(const table of tables){
  const expected=rows(work,table),actual=new Map(rows(after,table).map(r=>[String(r.id),r]));
  for(const original of rows(before,table)){
   const sourceClass=table==='classSubjects'?rows(before,'classes').find(c=>same(c.id,original.classId)):null,year=String(original.yearId||original.academicYearId||sourceClass?.yearId||sourceClass?.academicYearId||before.settings?.academicYearId||'');
   if(years.has(year)||touched.has(table+'|'+String(original.id))||!equal(original,actual.get(String(original.id))))continue;
   const index=expected.findIndex(r=>same(r.id,original.id));if(index>=0)expected[index]=copy(original);
  }
 }
}
function definitions349(before,after,actor,changes){
 // A capacity update must not smuggle an edit to a closed historical section
 // alongside audited changes to the current year.
 if(changes.some(c=>c.path?.[0]==='classes'))for(const old of rows(before,'classes')){
  const next=rows(after,'classes').find(c=>same(c.id,old.id));if(!next||D.equal(old.capacity,next.capacity))continue;
  const yearId=old.yearId||old.academicYearId,year=rows(before,'years').find(y=>same(y.id,yearId));
  const legacyDefault=old.capacity==null&&Number(next.capacity)===35;
  if(!legacyDefault&&(A.closed(before,yearId)||year?.closed||year?.locked||year?.archived||['closed','archived','مغلق'].includes(year?.status)))throw Error('لا يمكن تغيير سعة شعبة في سنة مقفلة.');
 }
 const oldAudit=new Map(rows(before.v12,'academicStructureAudit292').map(a=>[String(a.id),a]));
 const fresh=rows(after.v12,'academicStructureAudit292').filter(a=>!oldAudit.has(String(a.id))&&['classes','gradeLevels292'].includes(a.entity));
 const unverifiedBuilding474=rows(before,'classes').filter(old=>{const row=rows(after,'classes').find(c=>same(c.id,old.id));return row&&['floorId','floor','roomId','room'].some(k=>!D.equal(old[k],row[k]))&&!fresh.some(a=>a.entity==='classes'&&same(a.recordId,old.id));});
 if(unverifiedBuilding474.length){const initialized=academicReplay350(before);initialized.schoolRooms=rows(after,'schoolRooms');initialized.schoolFloors=rows(after,'schoolFloors');A.init(initialized);for(const row of unverifiedBuilding474)if(!equal(rows(initialized,'classes').find(c=>same(c.id,row.id)),rows(after,'classes').find(c=>same(c.id,row.id))))throw Error('ربط الفصل بالمبنى يحتاج تدقيقه الأصلي المطابق.');}
 const flags=changes.some(c=>['classes','gradeLevels292'].includes(c.path?.[0])&&(['archivedAt','archivedBy','deletedAt','deletedBy','deleteReason'].includes(c.path.at(-1))||c.after&&typeof c.after==='object'&&['archivedAt','deletedAt'].some(k=>c.after[k]!=null&&!D.equal(c.before?.[k],c.after[k]))));
 if(!fresh.length){if(flags)throw Error('أرشفة التعريف أو حذفه المنطقي تحتاج التدقيق الأصلي.');return new Set();}
 manager(actor,before);const work=academicReplay350(before),verified=new Set(),touchedClasses=new Set();work.schoolRooms=rows(after,'schoolRooms');work.schoolFloors=rows(after,'schoolFloors');A.init(work);
 const RealDate=root.Date;
 const compareAudit=(generated,actual,stamp)=>{
  if(!actual||!same(actual.userId,actor.id)||!Number.isFinite(Date.parse(actual.at))||Math.abs(Date.parse(actual.at)-Date.parse(stamp))>60000)throw Error('تدقيق التعريف أو وقت المنفذ غير صالح.');
  const expected=copy(generated);expected.id=actual.id;expected.at=actual.at;
  if(expected.after){for(const k of ['createdAt','updatedAt','archivedAt','deletedAt'])if(expected.after[k]!=null&&!D.equal(expected.before?.[k],expected.after[k])){
   if(!Number.isFinite(Date.parse(actual.after?.[k]))||Math.abs(Date.parse(actual.after[k])-Date.parse(stamp))>60000)throw Error('تاريخ تغيير التعريف لا يطابق الحدث الأصلي.');expected.after[k]=actual.after[k];
  }}
  if(!equal(expected,actual))throw Error('تدقيق التعريف لا يطابق إعادة تطبيق الحارس الأصلي.');
  const mirror={...copy(actual),operationId:actual.id,table:actual.entity,kind:'academicStructure292'};
  if(!rows(after.v12,'operationLedger').some(r=>same(r.id,actual.id)&&equal(r,mirror))||rows(before.v12,'operationLedger').some(r=>same(r.id,actual.id)))throw Error('التعريف يحتاج دفتر تدقيق جديدًا مطابقًا.');
  verified.add(String(actual.id));
  if(actual.entity==='classes')touchedClasses.add(String(actual.recordId));
  return expected.after;
 };
 for(let at=0;at<fresh.length;){
  const audit=fresh[at],value=audit.after,table=audit.entity,stamp=audit.at;
  if(!value||!same(value.id,audit.recordId)||!Number.isFinite(Date.parse(stamp)))throw Error('هوية التعريف وتدقيقه غير متطابقة.');
  const year=rows(before,'years').find(y=>same(y.id,value.yearId||value.academicYearId));
  if(!year||year.closed||year.locked||year.archived||['closed','archived','مغلق'].includes(year.status)||A.closed(before,year.id))throw Error('لا تعدل تعريفًا في سنة مقفلة أو غير موجودة.');
  const old=rows(before,table).find(r=>same(r.id,audit.recordId)),oldYear=old&&rows(before,'years').find(y=>same(y.id,old.yearId||old.academicYearId));
  if(oldYear&&(oldYear.closed||oldYear.locked||oldYear.archived||['closed','archived','مغلق'].includes(oldYear.status)||A.closed(before,oldYear.id)))throw Error('لا تنقل تعريف سنة مقفلة بتغيير سنة عرضه.');
  const start=rows(work.v12,'academicStructureAudit292').length;
  let method={addGrade:'saveGrade',updateGrade:'saveGrade',addClass:'saveClass',updateClass:'saveClass',archiveGrade:'archiveGrade',archiveClass:'archiveClass'}[audit.action];
  // deleteDefinition emits archive, zero or more unlink audits, then its
  // deletion audit; replay that complete call once, preserving its originals.
  const deleted=['archiveGrade','archiveClass'].includes(audit.action)?fresh.slice(at+1).find(a=>a.action==='deleteDefinition'&&a.entity===table&&same(a.recordId,audit.recordId)):null;
  try{
   root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};
   if(deleted)A.deleteDefinition306(work,actor,table,audit.recordId,deleted.after?.deleteReason);
   else if(method==='saveGrade'||method==='saveClass'){
    const existed=rows(work,table).some(r=>same(r.id,value.id));
    if(existed!==(audit.action.startsWith('update')))throw Error('نوع إنشاء التعريف أو تعديله لا يطابق أصله.');
    const existing=rows(work,table).find(r=>same(r.id,value.id));
     if(table==='classes'&&existing&&!equal(existing,audit.before))legacyBuildingLink474(existing,audit.before,work);
     const room=table==='classes'&&rows(work,'schoolRooms').find(r=>same(r.id,value.roomId)),floor=room&&rows(work,'schoolFloors').find(r=>same(r.id,room.floorId));
     const legacyBuilding474=table==='classes'&&floor&&(value.floorId==null&&value.floor==null||D.equal(value.floorId,existing?.floorId)&&D.equal(value.floor,existing?.floor))&&(!same(value.floorId,floor.id)||value.floor!==floor.name);
     const row=A[method](work,actor,value,{legacyBuilding474}),generatedId=row.id;
    if(!existed&&!same(generatedId,value.id)){
     if(rows(work,table).some(r=>r!==row&&same(r.id,value.id)))throw Error('معرف التعريف الجديد مستخدم.');
     row.id=value.id;
     for(const k of ['gradeLevels292','classes'])for(const r of rows(work,k))for(const f of ['gradeLevelId','nextGradeLevelId','previousGradeLevelId'])if(same(r[f],generatedId))r[f]=value.id;
     for(const a of rows(work.v12,'academicStructureAudit292').slice(start)){if(same(a.recordId,generatedId))a.recordId=String(value.id);if(a.after&&same(a.after.id,generatedId))a.after.id=value.id;}
    }
   }else if(method)A[method](work,actor,audit.recordId);
   else throw Error('عملية تعريف أكاديمي غير منقولة؛ حافظ على أصلها.');
  }finally{root.Date=RealDate;}
  const generated=rows(work.v12,'academicStructureAudit292').slice(start);if(!generated.length)throw Error('الحارس لم ينتج تدقيق التعريف.');
  for(let offset=0;offset<generated.length;offset++){
   const actual=fresh[at+offset],normalized=compareAudit(generated[offset],actual,stamp),row=rows(work,actual.entity).find(r=>same(r.id,actual.recordId));
   if(row&&normalized)Object.assign(row,copy(normalized));
  }
  at+=generated.length;
 }
 preserveUntouchedAcademicHistory489(work,before,after,fresh,['gradeLevels292','classes']);
 const expectedGrades=new Map(rows(work,'gradeLevels292').map(r=>[String(r.id),r]));
 if(rows(after,'gradeLevels292').length!==expectedGrades.size||rows(after,'gradeLevels292').some(r=>!expectedGrades.has(String(r.id))||!equal(expectedGrades.get(String(r.id)),r)))throw Error('تعريف الصفوف أو روابطها لا يطابق الحارس والتدقيق الكامل.');
 for(const row of rows(work,'classes'))if(!equal(rows(before,'classes').find(r=>same(r.id,row.id)),row))touchedClasses.add(String(row.id));
 for(const id of touchedClasses){const expected=rows(work,'classes').find(r=>same(r.id,id)),actual=rows(after,'classes').find(r=>same(r.id,id));if(!equal(expected,actual)&&!legacyBuildingLink474(expected,actual,work))throw Error('تعريف الشعبة لا يطابق الحارس والتدقيق.');}
 verified.definitionReplay489=work;return verified;
}
function assignments431(before,after,actor,definitions489){
 const oldAudits=new Map(rows(before.v12,'academicStructureAudit292').map(a=>[String(a.id),a])),fresh=rows(after.v12,'academicStructureAudit292').filter(a=>a.entity==='classSubjects'&&!oldAudits.has(String(a.id)));
 if(!fresh.length)return new Set();manager(actor,before);if(new Set(fresh.map(a=>String(a.id))).size!==fresh.length)throw Error('تدقيق تكليف المعلم مكرر.');
 const work=academicReplay350(before),verified=new Set(),RealDate=root.Date;
 // Only definitions already replayed and fully compared by definitions349 may precede assignments in the same operation.
 if(definitions489?.definitionReplay489){const validated=definitions489.definitionReplay489;work.classes=copy(rows(validated,'classes'));work.gradeLevels292=copy(rows(validated,'gradeLevels292'));work.academicStages292=copy(rows(validated,'academicStages292'));}
 A.init(work);
 for(const audit of fresh){
  const value=audit.after,stamp=value?.updatedAt,old=rows(work,'classSubjects').find(r=>same(r.id,audit.recordId));
  if(old){const oldClass=rows(before,'classes').find(c=>same(c.id,old.classId)),oldYearId=old.yearId||old.academicYearId||oldClass?.yearId||oldClass?.academicYearId,oldYear=rows(before,'years').find(y=>same(y.id,oldYearId));if(!oldYear||A.closed(before,oldYearId)||oldYear.closed||oldYear.locked||oldYear.archived||['closed','archived','مغلق'].includes(oldYear.status))throw Error('لا تعدل تكليف معلم في سنة مقفلة.');}
  if(!value||!['string','number'].includes(typeof value.id)||!String(value.id)||String(value.id).length>200||typeof audit.id!=='string'||!audit.id||audit.id.length>200||!same(value.id,audit.recordId)||!same(audit.userId,actor.id)||!Number.isFinite(Date.parse(stamp))||!Number.isFinite(Date.parse(audit.at))||Math.abs(Date.parse(audit.at)-Date.parse(stamp))>60000||audit.action!==(old?'updateAssignment':'addAssignment')||!equal(audit.before,old||null))throw Error('تدقيق تكليف المعلم لا يطابق أصله أو المنفذ.');
  const start=rows(work.v12,'academicStructureAudit292').length;let row;
  try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};row=A.saveAssignment(work,actor,value);}finally{root.Date=RealDate;}
  const generated=rows(work.v12,'academicStructureAudit292').slice(start);if(generated.length!==1)throw Error('تكليف المعلم يحتاج تدقيقًا واحدًا مطابقًا.');
  if(!old&&!same(row.id,value.id)){
   if(rows(work,'classSubjects').some(r=>r!==row&&same(r.id,value.id)))throw Error('هوية تكليف المعلم مستخدمة.');
   row.id=value.id;generated[0].recordId=String(value.id);generated[0].after.id=value.id;
  }
  const expected=copy(generated[0]);expected.id=audit.id;expected.at=audit.at;
  for(const key of ['createdAt','updatedAt'])if(expected.after[key]!=null&&!D.equal(expected.before?.[key],expected.after[key])){
   if(!Number.isFinite(Date.parse(value[key]))||Math.abs(Date.parse(value[key])-Date.parse(stamp))>60000)throw Error('تاريخ تكليف المعلم لا يطابق الحدث.');expected.after[key]=value[key];
  }
  if(!equal(expected,audit))throw Error('تكليف المعلم لا يطابق حارس التوزيع الأصلي.');
  const mirror={...copy(audit),operationId:audit.id,table:'classSubjects',kind:'academicStructure292'};
  if(rows(before.v12,'operationLedger').some(a=>same(a.id,audit.id))||!rows(after.v12,'operationLedger').some(a=>same(a.id,audit.id)&&D.equal(a,mirror)))throw Error('تكليف المعلم يحتاج دفتره الأصلي المطابق.');
  Object.assign(row,copy(value));verified.add(String(audit.id));
 }
 preserveUntouchedAcademicHistory489(work,before,after,fresh,['classSubjects']);
 for(const table of ['classSubjects','subjects']){
  const expected=new Map(rows(work,table).map(r=>[String(r.id),r])),actual=rows(after,table);
  if(expected.size!==rows(work,table).length||actual.length!==expected.size||new Set(actual.map(r=>String(r.id))).size!==actual.length||actual.some(r=>!expected.has(String(r.id))||!equal(expected.get(String(r.id)),r)))throw Error('تكليف المعلم أو المادة لا يطابق إعادة التحقق الكاملة.');
 }
 return verified;
}
function buildingDeletion449({before,after,actor,changes}){
 const tables=['schoolRooms','schoolFloors'],selected=changes.filter(c=>tables.includes(c.path?.[0]));if(!selected.length)return;
 manager(actor,before);
 const active=r=>r&&r.active!==false&&!r.deletedAt&&!r.cancelledAt&&!r.deleted,identity=v=>['string','number'].includes(typeof v)&&String(v).trim().length>0&&String(v).length<=200;
 const norm=v=>String(v||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('ar');
 const empty=c=>c.path.length===1&&!c.beforeExists&&c.afterExists&&Array.isArray(c.after)&&!c.after.length;
 const ids=new Map(tables.map(k=>[k,new Set()]));
 for(const c of selected){if(empty(c))continue;const p=c.path;if(p.length<2||p.length>3||!p[1]||typeof p[1]!=='object'||Object.keys(p[1]).length!==1||!identity(p[1].id)||p.length===3&&typeof p[2]!=='string')throw Error('المبنى يحتاج مسار سجل محدد؛ لا تستبدل قائمة القاعات أو الأدوار.');ids.get(p[0]).add(String(p[1].id));}
 for(const table of tables){
  const prior=rows(before,table),next=rows(after,table),old=new Map(prior.map(r=>[String(r.id),r])),current=new Map(next.map(r=>[String(r.id),r]));
  if(old.size!==prior.length||current.size!==next.length||[...prior,...next].some(r=>!identity(r.id)))throw Error('هوية القاعة أو الدور مكررة أو غير صالحة.');
  for(const id of ids.get(table)){
   const previous=old.get(id),row=current.get(id);if(!row){if(!previous||!selected.some(c=>c.path[0]===table&&c.path.length===2&&same(c.path[1].id,id)&&c.beforeExists&&!c.afterExists&&D.equal(c.before,previous)))throw Error('حذف القاعة أو الدور يحتاج أصله الموجود.');continue;}
   const fields=table==='schoolFloors'?['name','order','active','updatedAt','updatedBy']:['floorId','name','type','capacity','active','updatedAt','updatedBy'],allowed=new Set(previous?fields:['id','createdAt','createdBy',...fields]);
   for(const key of keys(previous,row))if(!allowed.has(key)&&(!previous||!D.equal(previous[key],row[key])))throw Error('حقل المبنى غير مسموح: '+key);
   if(!same(row.id,id)||previous&&!D.equal(previous.id,row.id)||previous&&(previous.deletedAt||previous.deleted||previous.cancelledAt))throw Error('هوية المبنى أو أصله التاريخي ثابتة.');
   if(typeof row.name!=='string'||!norm(row.name)||row.name.length>150||typeof row.active!=='boolean')throw Error('اسم القاعة أو الدور وحالته غير صالحين.');
   if(!previous&&(!same(row.createdBy,actor.id)||!Number.isFinite(Date.parse(row.createdAt)))||row.updatedAt!=null&&!Number.isFinite(Date.parse(row.updatedAt))||!D.equal(previous?.updatedBy,row.updatedBy)&&row.updatedBy!=null&&!same(row.updatedBy,actor.id))throw Error('منشئ المبنى أو تاريخ تحديثه غير صالح.');
   if(table==='schoolFloors'){
    if(!Number.isFinite(row.order)||row.order<0||row.order>10000)throw Error('ترتيب الدور يجب أن يكون من صفر إلى 10000.');
    if(row.active===false&&rows(after,'schoolRooms').some(r=>active(r)&&same(r.floorId,id)))throw Error('أوقف القاعات المرتبطة بالدور قبل إيقافه.');
   }else{
    const floor=rows(after,'schoolFloors').find(f=>same(f.id,row.floorId));
    if(!identity(row.floorId)||!floor||row.active&&!active(floor))throw Error('القاعة تحتاج دورًا موجودًا وفعالًا.');
    if(!Number.isInteger(row.capacity)||row.capacity<1||row.capacity>5000||typeof row.type!=='string'||!row.type.trim()||row.type.length>80)throw Error('نوع القاعة أو سعتها غير صالحين؛ السعة من 1 إلى 5000.');
    const linked=rows(after,'classes').filter(c=>active(c)&&same(c.roomId,id));
    if(row.active===false&&linked.length)throw Error('انقل الشعب المرتبطة بالقاعة قبل إيقافها.');
    if(previous&&!same(previous.floorId,row.floorId)&&rows(before,'classes').some(c=>same(c.roomId,id)))throw Error('القاعة مرتبطة بشعبة؛ انقل ربط الشعبة قبل تغيير دورها.');
    if(linked.some(c=>Math.max(Number(c.capacity)||0,A.enrollmentCount(after,c.id,c.yearId||c.academicYearId))>row.capacity))throw Error('سعة القاعة أقل من سعة شعبتها أو عدد طلابها.');
   }
   if(row.active&&next.some(r=>r!==row&&active(r)&&norm(r.name)===norm(row.name)&&(table==='schoolFloors'||same(r.floorId,row.floorId))))throw Error('اسم القاعة أو الدور مستخدم مسبقًا في النطاق نفسه.');
  }
 }
 // Physical deletion alone still requires the authoritative historical SQL
 // witness under the school's write lock. No client list can waive it.
}
// Earlier building screens appended these two derived fields immediately
// AFTER saveClass created its immutable audit. Accept only that exact effect.
function legacyBuildingLink474(expected,actual,data){
 if(!expected||!actual||!same(expected.roomId,actual.roomId))return false;
 const room=rows(data,'schoolRooms').find(r=>same(r.id,expected.roomId)&&r.active!==false&&!r.deletedAt),floor=room&&rows(data,'schoolFloors').find(f=>same(f.id,room.floorId)&&f.active!==false&&!f.deletedAt);
 if(!floor||!same(actual.floorId,floor.id)||actual.floor!==floor.name)return false;
 const candidate={...expected,floorId:floor.id,floor:floor.name};if(!equal(candidate,actual))return false;
 Object.assign(expected,{floorId:floor.id,floor:floor.name});return true;
}

function yearDeletion674(x){
 const {before,after,actor,changes}=x;
 if(!changes.some(c=>c.path?.[0]==='deletedYears'||c.path?.[0]==='years'))return;
 const original=rows(before,'years'),remaining=rows(after,'years'),removed=original.filter(y=>!remaining.some(n=>same(n.id,y.id)));
 const old=rows(before,'deletedYears'),next=rows(after,'deletedYears');
 if(!removed.length&&D.equal(old,next))return;
 manager(actor,before);
 if(!removed.length||remaining.length===0||next.length!==old.length+removed.length)throw Error('حذف السنة يحتاج تعريفًا فارغًا وسجل حذف مطابقًا.');
 if(new Set(next.map(r=>String(r.id))).size!==next.length||old.some((r,i)=>!D.equal(r,next[i])))throw Error('سجل حذف السنوات السابق ثابت ولا يقبل التعديل.');
 const extra=next.slice(old.length);
 for(const y of removed){
  if(Object.keys(root.SchoolAcademicCore.deletionImpact674(before,y.id)).length||Object.keys(root.SchoolAcademicCore.deletionImpact674(after,y.id)).length)throw Error('لا يمكن حذف سنة نشطة أو مقفلة أو لها ارتباطات تاريخية.');
  const proof=extra.find(r=>same(r.id,y.id));
  if(!proof||!same(proof.deletedBy,actor.id)||!Number.isFinite(Date.parse(proof.deletedAt))||Object.keys(proof).some(k=>!['id','deletedAt','deletedBy'].includes(k)))throw Error('سجل حذف السنة أو هوية المنفذ غير مطابق.');
 }
}
function validate(x,lifecycle349=false){yearDeletion674(x);buildingDeletion449(x);legacyPeriodTimes401(x.before,x.after,x.actor,x.changes);const stageInitialization463=lifecycle349?false:academicStageInitialization463(x.before,x.after,x.actor,x.changes),definitions=definitions349(x.before,x.after,x.actor,x.changes),assignments=assignments431(x.before,x.after,x.actor,definitions),gradeMigration=lifecycle349?false:definitions.size>0||gradeMigration349(x.before,x.after,x.actor,x.changes)||stageInitialization463;lessonPeriods349(x.before,x.after,x.actor,x.changes);assets349(x.before,x.after,x.actor,x.changes);profile(x.before,x.after,x.actor,x.changes);calendar(x.before,x.after,x.actor,x.changes);terms(x.before,x.after,x.actor,x.changes,new Set([...definitions,...assignments]));
 const archivedClasses350=rows(x.after.v12,'academicStructureAudit292').filter(a=>definitions.has(String(a.id))&&a.entity==='classes'&&a.action==='archiveClass').map(a=>String(a.recordId));
 return {gradeMigration349:gradeMigration,archivedClasses350};}
function registrationPeriod391(x){
 const {before:b,after:a,actor:u,changes}=x,selected=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='registrationPeriods');
 if(!selected.some(c=>!(c.path.length===2&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0)))return false;
 manager(u,b);
 // A later local journal can echo only the derived counter already committed
 // with its original edit. Prove that exact no-op and its stored audit instead
 // of replaying savePeriod, which would invent another revision and audit.
 if(changes.length===1){
  const c=selected[0],p=c.path,prior=rows(b.v12,'registrationPeriods').find(r=>p.length===4&&p[2]&&same(r.id,p[2].id));
  if(prior&&p[3]==='operationRevision'&&c.beforeExists===true&&c.afterExists===true&&Number.isSafeInteger(c.before)&&c.before>=1&&Number.isSafeInteger(c.after)&&c.after===c.before+1&&prior.operationRevision===c.after&&typeof prior.deviceOperationId==='string'&&prior.deviceOperationId.length>0&&D.equal(b,a)){
   const witnesses=rows(b.v12,'operationLedger').filter(r=>r.table==='v12.registrationPeriods'&&same(r.recordId,prior.id)&&r.revision===c.after);
   if(witnesses.length===1&&witnesses[0].id===prior.deviceOperationId+':'+c.after&&witnesses[0].kind==='settings'&&witnesses[0].action==='update'&&String(witnesses[0].userId||'').length>0&&Number.isFinite(Date.parse(witnesses[0].at)))return true;
  }
 }
 const permitted=c=>c.path?.[0]==='users'||c.path?.[0]==='v6AuditLog'||c.path?.[0]==='v12'&&['registrationPeriods','operationLedger','notifications','auditChain'].includes(c.path[1]);
 if(changes.some(c=>!permitted(c)))throw Error('حفظ فترة التسجيل لا يغيّر بيانات أو قيودًا أخرى في المدرسة.');
 const old=new Map(rows(b.v12,'registrationPeriods').map(p=>[String(p.id),p])),next=rows(a.v12,'registrationPeriods'),modified=next.filter(p=>!D.equal(old.get(String(p.id)),p));
 if(modified.length!==1||[...old.keys()].some(id=>!next.some(p=>same(p.id,id)))||new Set(next.map(p=>String(p.id))).size!==next.length)throw Error('حفظ فترة التسجيل يعدل فترة موجودة أو ينشئ فترة واحدة دون حذف التاريخ.');
 const target=modified[0],prior=old.get(String(target.id)),auditBefore=new Set(rows(b.v12,'operationLedger').map(r=>String(r.id))),audits=rows(a.v12,'operationLedger').filter(r=>!auditBefore.has(String(r.id))&&r.table==='v12.registrationPeriods');
 if(audits.length!==1||!same(audits[0].userId,u.id)||audits[0].kind!=='settings'||audits[0].action!=='update'||!same(audits[0].recordId,target.id))throw Error('فترة التسجيل تحتاج تدقيقها المطابق والمنفذ المخول.');
 const stamp=Date.parse(audits[0].at),oldNotices=new Set(rows(b.v12,'notifications').map(n=>String(n.id))),fresh=rows(a.v12,'notifications').filter(n=>!oldNotices.has(String(n.id))),opening=fresh.filter(n=>n.sourceType==='registrationPeriod'&&same(n.sourceId,target.id)&&n.periodOpened===true);
 const anchor=opening.length?Date.parse(opening[0].periodUpdatedAt):stamp;
 if(!Number.isFinite(stamp)||!Number.isFinite(anchor)||Math.abs(stamp-anchor)>=60000||opening.length>1)throw Error('توقيت تدقيق فترة التسجيل غير صالح.');
 // savePeriod replaces reviewer permission branches and appends its own audit
 // and notification. Copy only the branches it mutates; keep every other field
 // available for the exact comparison without cloning all account permissions.
 const work={...b,settings:copy(b.settings||{}),users:rows(b,'users').map(u=>({...u})),currencies:copy(rows(b,'currencies')),v12:{...b.v12,registrationPeriods:copy(rows(b.v12,'registrationPeriods')),operationLedger:rows(b.v12,'operationLedger').slice(),notifications:rows(b.v12,'notifications').slice()}};
 const fields=['yearId','previousYearId','start','end','minimumPayment','open','termPolicies','allowedClassIds','classPolicies','allowedBranchIds','reviewerUserIds','fees','promotionClassMap'],input=Object.fromEntries(fields.filter(k=>Object.hasOwn(target,k)).map(k=>[k,copy(target[k])])),RealDate=root.Date;
 class ReplayDate extends RealDate{constructor(...args){super(...(args.length?args:[anchor]));}static now(){return anchor;}}
 let canonical;try{root.Date=ReplayDate;canonical=root.SchoolOnlineRegistration.savePeriod(work,u,input);}finally{root.Date=RealDate;}
 // A pre-existing device identity remains exact. A new device-operation clock
 // can differ by a few milliseconds between savePeriod() and auditOperation().
 const aliases=new Map();
 if(!prior?.deviceOperationId){const prefix='DEVICE-'+String(u.id||'system').replace(/[^\p{L}\p{N}_.-]+/gu,'').slice(0,32)+'-',suffix='-'+String(canonical.operationId).slice(-12),value=String(target.deviceOperationId||''),middle=value.slice(prefix.length,value.length-suffix.length);if(!value.startsWith(prefix)||!value.endsWith(suffix)||!/^[a-z0-9]+$/.test(middle)||Math.abs(parseInt(middle,36)-stamp)>=60000)throw Error('هوية تدقيق فترة التسجيل غير صالحة.');aliases.set(canonical.deviceOperationId,value);aliases.set(canonical.deviceOperationId+':'+canonical.operationRevision,value+':'+canonical.operationRevision);}
 const generated=rows(work.v12,'notifications').filter(n=>!oldNotices.has(String(n.id)));
 if(generated.length!==fresh.length||generated.length>1)throw Error('إشعارات فتح التسجيل لا تطابق الانتقال الفعلي للفترة.');
 if(generated.length){if(!/^NTF-[A-Za-z0-9:_.-]{8,240}$/.test(String(fresh[0].id||'')))throw Error('هوية إشعار التسجيل غير صالحة.');aliases.set(generated[0].id,fresh[0].id);}
 const clocks=new Set(['at','createdAt','updatedAt','periodUpdatedAt']);
 function normalize(expected,actual,previous,key=''){
  // Shared immutable branches remain exact below; a changed actual value is
  // still rejected by D.equal. Do not allocate a new tree for every permission.
  if(key==='recipients'&&Array.isArray(expected))return expected.map(String).sort();
  if(expected===previous&&!(expected&&typeof expected==='object'&&Array.isArray(expected.recipients)))return expected;
  if(typeof expected==='string'&&aliases.has(expected))return aliases.get(expected);
  if(Array.isArray(expected)){if(key==='recipients')return expected.map(String).sort();if(expected.every(r=>r&&typeof r==='object'&&r.id!=null)){const actualMap=new Map((actual||[]).map(r=>[String(r.id),r])),priorMap=new Map((previous||[]).map(r=>[String(r.id),r]));return expected.map(r=>normalize(r,actualMap.get(String(aliases.get(r.id)||r.id)),priorMap.get(String(r.id)),key)).sort((x,y)=>String(x.id).localeCompare(String(y.id)));}return expected.map((v,i)=>normalize(v,actual?.[i],previous?.[i],key));}
  if(!expected||typeof expected!=='object')return expected;
  // The delta protocol omits updatedAt for existing accounts AND periods.
  // Preserve only the exact previous clock/presence on an existing record.
  // New records and supplied changed clocks still require the audited time.
  const out={};for(const[k,v]of Object.entries(expected)){if(previous&&['users','registrationPeriods'].includes(key)&&k==='updatedAt'&&Object.hasOwn(actual||{},k)===Object.hasOwn(previous,k)&&D.equal(actual?.[k],previous[k])){if(Object.hasOwn(actual||{},k))out[k]=actual[k];continue;}if(clocks.has(k)&&!D.equal(v,previous?.[k])){if(typeof actual?.[k]!=='string'||!Number.isFinite(Date.parse(actual[k]))||Math.abs(Date.parse(actual[k])-stamp)>=60000)throw Error('توقيت أثر فترة التسجيل غير مطابق.');out[k]=actual[k];}else out[k]=normalize(v,actual?.[k],previous?.[k],k);}return out;
 }
 // Some saved offline edits retain the previous derived revision while their
 // new immutable audit carries the next one. Repair only an omitted counter,
 // never an explicitly supplied counter, and only after the whole replay agrees.
 const revisionRepair397=prior&&Number.isSafeInteger(prior.operationRevision)&&prior.operationRevision>=1&&target.operationRevision===prior.operationRevision&&canonical.operationRevision===prior.operationRevision+1&&audits[0].revision===canonical.operationRevision&&!selected.some(c=>c.path.length<4||c.path[3]==='operationRevision');
 const image=d=>({users:rows(d,'users'),registrationPeriods:rows(d.v12,'registrationPeriods'),operationLedger:rows(d.v12,'operationLedger'),notifications:rows(d.v12,'notifications')}),expected=normalize(image(work),image(a),image(b)),actual={};
 for(const [key,list]of Object.entries(image(a)))actual[key]=list.map(row=>{let value=Array.isArray(row.recipients)?{...row,recipients:row.recipients.map(String).sort()}:row;if(revisionRepair397&&key==='registrationPeriods'&&row===target)value={...value,operationRevision:canonical.operationRevision};return value;}).sort((x,y)=>String(x.id).localeCompare(String(y.id)));
 if(!D.equal(expected,actual))throw Error('فترة التسجيل أو صلاحيات المراجعين أو الرسوم أو إشعارها لا يطابق المحرك المعتمد.');
 if(revisionRepair397)target.operationRevision=canonical.operationRevision;
 return true;
}
// Prove a frozen year's inline removal of unused source sections with the
// ordinary definition guard before evidence reads its next-section candidates.
// Target classes, year state, marks and other effects never enter this view.
function yearDefinitionPrelude453(x){
 const b=x.before,changes=x.changes||[],source=rows(b,'years').find(y=>same(y.id,b.settings?.academicYearId))||rows(b,'years').find(y=>y.active);
 if(!source)return {changes:[],archivedClasses350:[]};
 const old=new Map(rows(b,'classes').map(r=>[String(r.id),r])),auditIds=new Set(rows(b.v12,'academicStructureAudit292').map(a=>String(a.id))),selectedAudits=new Set(),classes=new Set(),archived=new Set();
 for(const c of changes){const p=c.path,a=c.after;if(p?.length!==3||p[0]!=='v12'||p[1]!=='academicStructureAudit292'||!p[2]||typeof p[2]!=='object'||c.beforeExists!==false||c.afterExists!==true||!a||!same(p[2].id,a.id)||auditIds.has(String(a.id))||a.entity!=='classes'||!['archiveClass','deleteDefinition','updateClass'].includes(a.action))continue;const prior=old.get(String(a.recordId));if(a.action==='updateClass'&&same(a.before?.nextClassId,a.after?.nextClassId))continue;if(prior&&same(prior.yearId||prior.academicYearId,source.id)){classes.add(String(prior.id));selectedAudits.add(String(a.id));if(a.action==='archiveClass')archived.add(String(prior.id));}}
 if(!classes.size)return {changes:[],archivedClasses350:[]};
 const selected=changes.filter(c=>{const p=c.path;if(p?.[0]==='classes')return p.length>=2&&p[1]&&typeof p[1]==='object'&&classes.has(String(p[1].id));if(p?.[0]!=='v12'||!['academicStructureAudit292','operationLedger'].includes(p[1]))return false;return p.length===2&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&!c.after.length||p.length===3&&p[2]&&typeof p[2]==='object'&&selectedAudits.has(String(p[2].id));});
 const after=D.apply(b,selected),metadata=validate({before:b,after,actor:x.actor,changes:selected});
 root.SchoolNativeInfrastructure338.validate({before:b,after,actor:x.actor,changes:selected,archivedClasses350:metadata.archivedClasses350});
 if(metadata.archivedClasses350.length!==archived.size||metadata.archivedClasses350.some(id=>!archived.has(String(id))))throw Error('حذف الشعب السابق لإنشاء السنة يحتاج تدقيق الأرشفة الكامل.');
 return {changes:selected,archivedClasses350:metadata.archivedClasses350};
}
root.SchoolNativeMetadata347={validate,registrationPeriod391,yearDefinitionPrelude453};
})(globalThis);
