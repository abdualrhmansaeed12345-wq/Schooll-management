(function(root){'use strict';
const D=root.SchoolDelta250,C=root.SchoolYearClosing292Core,copy=x=>JSON.parse(JSON.stringify(x)),rows=(d,p)=>p.split('.').reduce((v,k)=>v?.[k],d)||[],same=(a,b)=>String(a??'')===String(b??'');
const infrastructure=new Set(['v6AuditLog','v12.auditChain','v12.operationCount','v12.schoolLicenseUsage','v12.notifications']);
const clocks=new Set(['createdAt','updatedAt','at','recordedAt','closedAt','yearClosedAt','activatedAt','reopenedAt','yearReopenedAt','copiedAt','reversedAt','notificationStartedAt312','startedAt']);
const aliasKeys=new Set(['id','operationId','deviceOperationId','recordId','journalId','entryId','openingBalanceId326','openingJournalId','openingBalanceIds','promotedEnrollmentIds']);
function validClock(value,stamp){return typeof value==='string'&&Number.isFinite(Date.parse(value))&&Math.abs(Date.parse(value)-stamp)<60000;}
function preparedOpeningLinks391(b,a,event){
 const aliases=new Map(),report=rows(a,'v12.yearClosingReports').find(r=>same(r.id,event.reportId));if(!report)return aliases;
 const old=new Set(rows(b,'openingBalances').map(r=>String(r.id))),opening=rows(a,'openingBalances').filter(r=>!old.has(String(r.id))&&same(r.closingBatchId,event.closingBatchId)&&same(r.sourceYearId,event.fromYearId)&&same(r.yearId,event.toYearId)),known=new Map(rows(a,'openingBalances').map(r=>[String(r.id),r])),declared=report.openingBalances;
 if(!Array.isArray(declared)||!Array.isArray(event.openingBalanceIds)||declared.length!==opening.length||declared.length!==event.openingBalanceIds.length)return aliases;
 const fields=['partyType','partyId','accountId','amount','side','currency','baseAmount','baseCurrency','exchangeRate','valuationSource','description'],used=new Set();
 for(const [index,line]of declared.entries()){
  if(!same(line.id,event.openingBalanceIds[index]))throw Error('مراجع تقرير الإقفال لا تطابق أرصدته.');
  if(known.has(String(line.id))){used.add(String(line.id));continue;}
  const wanted=copy(Object.fromEntries(fields.map(k=>[k,line[k]]))),matches=opening.filter(r=>D.equal(wanted,copy(Object.fromEntries(fields.map(k=>[k,r[k]])))));
  if(matches.length!==1||used.has(String(matches[0].id)))throw Error('مرجع الرصيد المرحل يحتاج مصدرًا ماليًا واحدًا مطابقًا.');
  const row=matches[0],witnesses=rows(b,'v12.operationLedger').filter(r=>r.kind==='openingBalance'&&r.action==='add'&&same(r.recordId,row.id)&&same(r.id,String(row.deviceOperationId)+':'+row.operationRevision)&&r.after?.amount===row.amount&&validClock(r.at,Date.parse(row.createdAt)));
  if(witnesses.length!==1)throw Error('تصحيح مرجع الإقفال يحتاج نية الرصيد الأصلية المحفوظة.');used.add(String(row.id));aliases.set(String(line.id),String(row.id));
 }
 if(!aliases.size)return aliases;
 if(used.size!==opening.length)throw Error('مراجع الإقفال ليست مطابقة لجميع أرصدته.');
 const journal=rows(a,'v12.journalEntries').find(r=>same(r.id,event.openingJournalId));if(!journal||rows(b,'v12.journalEntries').some(r=>same(r.id,journal.id)))throw Error('لا يصحح مرجع قيد مالي تاريخي.');
 // Only derived references in this fresh, uncommitted graph are corrected.
 // Record IDs and original wire hashes stay immutable. The full canonical
 // financial replay below must still approve every amount, source and line.
 event.openingBalanceIds=event.openingBalanceIds.map(id=>aliases.get(String(id))||id);
 for(const line of declared)if(aliases.has(String(line.id)))line.id=aliases.get(String(line.id));
 const oldLines=new Set(rows(b,'v12.journalLines').map(r=>String(r.id)));
 for(const line of rows(a,'v12.journalLines'))if(same(line.journalId,journal.id)&&aliases.has(String(line.openingBalanceId326))){if(oldLines.has(String(line.id)))throw Error('لا يصحح مرجع سطر قيد تاريخي.');line.openingBalanceId326=aliases.get(String(line.openingBalanceId326));}
 return aliases;
}
function validate(x,capture431=false){
 const {before:b,after:a,actor:u}=x;
 // Initializing an absent empty list is not a year-close transition. Real
 // documents and changes to existing lists still require the complete replay.
 const emptyInit361=c=>c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0&&c.path?.every(p=>typeof p==='string');
 const touched=(x.changes||[]).some(c=>!emptyInit361(c)&&(['yearClosings','yearReopenings','yearClosingReports','inventoryCarryForwards'].includes(c.path?.[1])||c.path?.[0]==='settings'&&c.path.includes('closedYearIds')||c.path?.[0]==='openingBalances'));
 if(!touched)return false;
 const full=u.active!==false&&!u.deletedAt&&(u.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة'].includes(String(u.role||'').replace(/[\s_-]/g,'').toLowerCase()));
 if(!full||b.settings?.officeScoped||u.branchId&&u.isFullAdmin!==true&&String(u.username).toLowerCase()!=='admin')throw Error('إقفال السنة وترحيلها يحتاجان مدير المدرسة الكامل.');
 const oldClosings=new Map(rows(b,'v12.yearClosings').map(r=>[String(r.id),r])),newClosing=rows(a,'v12.yearClosings').filter(r=>!oldClosings.has(String(r.id))),reopened=rows(a,'v12.yearClosings').filter(r=>oldClosings.get(String(r.id))?.status==='posted'&&r.status==='reopened');
 if(newClosing.length+reopened.length!==1)throw Error('المعاملة تقفل أو تعيد فتح سنة واحدة كاملة فقط.');
 const event=newClosing[0]||reopened[0],stamp=Date.parse(newClosing.length?event.closedAt:event.reopenedAt);if(!Number.isFinite(stamp)||!same(newClosing.length?event.closedBy:event.reopenedBy,u.id))throw Error('منفذ أو توقيت إقفال السنة غير صحيح.');
  const repairedLinks=newClosing.length?preparedOpeningLinks391(b,a,event):new Map();
   root.__nativeRulePhase350?.('year-close-copy');
   // Only the host capture owns this freshly parsed image. Ordinary callers
   // retain a detached replay; later host comparison uses its full originals.
   const replay=capture431&&x.ownedYearReplay432===true?b:copy(b),RealDate=root.Date,readiness=root.SchoolCloseReadiness268,witness=x.yearCloseEvidence391;class ReplayDate extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return stamp;}}
   // The old preparation checkpoint kept beginYear's notification marker while
   // restoring the target year's active state. Rewind that event-only marker
   // solely when an unchanged, matching intent proves the exact prior year.
   if(newClosing.length)for(const intent of rows(b,'v12.operationLedger'))if(intent.kind==='yearLifecycle292'&&intent.action==='activateYear'&&same(intent.recordId,event.toYearId)&&validClock(intent.at,stamp)&&intent.before&& !Object.hasOwn(intent.before,'notificationStartedAt312')){const year=rows(replay,'years').find(r=>same(r.id,event.toYearId));if(year&&validClock(year.notificationStartedAt312,stamp)){const prior=copy(year);delete prior.notificationStartedAt312;prior.status=prior.active?'active':'open';if(D.operationEqual(prior,intent.before))delete year.notificationStartedAt312;}}
  if(witness&&(!witness.ready||!same(witness.sourceYearId,event.fromYearId)||!same(witness.targetYearId,event.toYearId)||witness.reopening!==(reopened.length===1)))throw Error('دليل جاهزية الإقفال لا يطابق المعاملة المتحققة.');
  const priorOwned432=root.__nativeOwnedYearReplay432;root.__nativeRulePhase350?.('year-close-replay');try{if(capture431&&x.ownedYearReplay432===true)root.__nativeOwnedYearReplay432=replay;root.Date=ReplayDate;if(witness)root.SchoolCloseReadiness268={...readiness,pending:(d,scope)=>readiness.pending({...d,enrollments:[]},scope),assertReady:(d,scope)=>readiness.assertReady({...d,enrollments:[]},scope)};if(newClosing.length){const report=rows(a,'v12.yearClosingReports').find(r=>same(r.id,event.reportId));if(!report)throw Error('تقرير الإقفال المتكامل مطلوب.');const defaults=C.defaultPolicy();if(!report.policy||Object.keys(report.policy).some(k=>!(k in defaults))||Object.keys(defaults).some(k=>typeof report.policy[k]!=='boolean'))throw Error('سياسة ترحيل الأرصدة غير صحيحة.');C.commit(replay,u,{fromYearId:event.fromYearId,toYearId:event.toYearId,policy:report.policy,previewSignature:event.previewSignature,archiveAcademic533:report.academicFinalVersion533===1,...(witness?.academicFinal533Version===1?{academicSnapshot533:witness.academicResults533}:{})});}else C.reopen(replay,u,event.fromYearId,event.reopenReason);}finally{root.Date=RealDate;root.SchoolCloseReadiness268=readiness;if(priorOwned432===undefined)delete root.__nativeOwnedYearReplay432;else root.__nativeOwnedYearReplay432=priorOwned432;}
 // Only freshly generated identities may be paired with the client's original
 // identities. Historical identifiers, amounts and source references stay exact.
  if(capture431)return {expected:replay,event,stamp,repairedLinks431:[...repairedLinks],closing431:newClosing.length===1};
  return compare431(x,replay,event,stamp,repairedLinks,newClosing.length===1);
}
function compare431(x,replay,event,stamp,repairedLinks,isClosing){
 const {before:b,after:a,actor:u}=x,newClosing=isClosing?[event]:[];
  root.__nativeRulePhase350?.('year-close-aliases');
  const aliases=new Map(x.aliases432||repairedLinks),generated=[],collections=[...Object.keys(replay).filter(k=>Array.isArray(replay[k])),...Object.keys(replay.v12||{}).filter(k=>Array.isArray(replay.v12[k])).map(k=>'v12.'+k)];
 const priority=['openingBalances','v12.journalEntries','v12.journalLines','v12.yearClosings','v12.operationLedger'];collections.sort((a,b)=>(priority.includes(a)?priority.indexOf(a):10)-(priority.includes(b)?priority.indexOf(b):10));
  if(!x.valuesOnly432)for(const table of collections){if(infrastructure.has(table))continue;const prior=new Set(rows(b,table).map(r=>String(r?.id)));for(const [index,row] of rows(replay,table).entries())if(row&&row.id!=null&&(table==='v12.operationLedger'?index+(x.aliasOffset432||0)>=rows(b,table).length:!prior.has(String(row.id))))generated.push({table,row});}
  const openingClocks=new Map(x.openingClocks432||[]);
  if(!x.valuesOnly432&&!x.clocksVerified432)for(const row of x.clockOpening432||rows(a,'openingBalances')){const anchor=Date.parse(row.createdAt),witnesses=rows(b,'v12.operationLedger').filter(r=>r.kind==='openingBalance'&&r.action==='add'&&r.table==='openingBalances'&&same(r.recordId,row.id)&&same(r.userId,u.id)&&same(r.operationId,row.operationId)&&same(r.id,String(row.deviceOperationId)+':'+row.operationRevision)&&r.revision===row.operationRevision&&r.before===null&&r.after?.amount===row.amount&&same(r.after?.yearId,row.yearId)&&validClock(r.at,anchor));if(Number.isFinite(anchor)&&witnesses.length===1)openingClocks.set(String(row.id),anchor);}
  const anchorFor=(table,row)=>table==='openingBalances'?openingClocks.get(String(row?.id)):table==='v12.operationLedger'&&row?.kind==='openingBalance'?openingClocks.get(String(row.recordId)):undefined;
  const substitute=(value,key,match=false,anchor)=>{if(typeof value==='string'){if(match&&['id','operationId','deviceOperationId'].includes(key))return '@generated-id';if(aliases.has(value)&&aliasKeys.has(key))return aliases.get(value);return value;}if(Array.isArray(value))return value.map(v=>substitute(v,key,match,anchor));if(value&&typeof value==='object'){const out={};for(const[k,v]of Object.entries(value)){if(match&&clocks.has(k)&&(validClock(v,stamp)||Number.isFinite(anchor)&&validClock(v,anchor)))out[k]='@event-clock';else out[k]=substitute(v,k,match,anchor);}return out;}return value;};
  const reusedIntent=new Set(),paired=new Set(x.paired432||[]);
  const stable431=(v,key='')=>{if(Array.isArray(v))return v.map(x=>stable431(x,key));if(v&&typeof v==='object'){const out={};for(const k of Object.keys(v).sort())if(!aliasKeys.has(k)&&!clocks.has(k)&&!D.ignore([k]))out[k]=stable431(v[k],k);return out;}return v;},fingerprint431=r=>JSON.stringify(stable431(r)),indexes431=new Map();
  function index431(table){if(indexes431.has(table))return indexes431.get(table);const prior=new Map(rows(b,table).map(r=>[String(r.id),r])),added=new Map(),unchanged=new Map(),put=(map,r)=>{const key=fingerprint431(r),list=map.get(key)||[];list.push(r);map.set(key,list);};for(const row of rows(a,table)){if(!prior.has(String(row.id)))put(added,row);else if(table==='v12.operationLedger'&&D.equal(row,prior.get(String(row.id))))put(unchanged,row);}const out={prior,added,unchanged};indexes431.set(table,out);return out;}
  // A fresh activation audit embeds the source year DTO. Its save-only clock
  // is not transmitted by the wire delta. Compare every other field exactly;
  // the immutable earlier audit bodies and event clocks remain untouched.
  function matchImage635(table,row,anchor){const value=copy(substitute(row,'',true,anchor));if(table==='v12.operationLedger'&&row.kind==='yearLifecycle292'&&row.action==='activateYear'&&row.table==='years'){for(const part of ['before','after'])if(value[part]&&typeof value[part]==='object')delete value[part].updatedAt;}return value;}
  for(const item of generated){const index=index431(item.table),prior=index.prior,key=fingerprint431(item.row),wanted=matchImage635(item.table,item.row),matchesCanonical=r=>D.equal(wanted,matchImage635(item.table,r,anchorFor(item.table,r)));let matches=(index.added.get(key)||[]).filter(matchesCanonical);
   // Older planners saved the intent audit during preparation. Reuse only an
   // unchanged witness that exactly matches the canonical financial replay.
   // It is never an ACK, and cannot replace the balance/journal/closing checks.
   if(!matches.length&&item.table==='v12.operationLedger'){
    matches=(index.unchanged.get(key)||[]).filter(matchesCanonical);
    // A second prepared close can leave the same activation intent in the
    // immutable ledger. Bind this replay to the unique nearest event clock;
    // monetary witnesses and equally timed duplicate intents stay ambiguous.
    if(matches.length>1&&item.row.kind==='yearLifecycle292'&&item.row.action==='activateYear'){
     const distance=r=>Math.abs(Date.parse(r.at)-stamp),nearest=Math.min(...matches.map(distance));matches=matches.filter(r=>distance(r)===nearest);
    }
    if(matches.length===1)reusedIntent.add(item.row);
   }
   if(matches.length!==1||paired.has(item.table+'\0'+matches[0].id))throw Error('أثر الإقفال لا يطابق المحرك المعتمد: '+item.table);const actual=matches[0];paired.add(item.table+'\0'+actual.id);for(const k of ['id','operationId','deviceOperationId'])if(item.row[k]!=null&&actual[k]!=null){const previous=aliases.get(String(item.row[k]));if(previous!=null&&!same(previous,actual[k]))throw Error('مرجع توليد الإقفال غير متسق.');aliases.set(String(item.row[k]),actual[k]);}}
  if(x.aliasesOnly432)return {aliases432:[...aliases],paired432:[...paired],openingClocks432:[...openingClocks],reusedIds432:[...(x.reusedIds432||[]),...Array.from(reusedIntent,r=>String(r.id))]};
  if(reusedIntent.size)replay.v12.operationLedger=replay.v12.operationLedger.filter(r=>!reusedIntent.has(r));
  if(x.valuesOnly432&&replay.v12?.operationLedger){
   const reused432=new Set(x.reusedIds432||[]),prior527=rows(b,'v12.operationLedger');
   // A frozen replay clock can generate the same intent ID as its already
   // prepared witness. Remove only the appended replay copy, never that
   // immutable stored prefix. The complete value/audit checks still follow.
   replay.v12.operationLedger=replay.v12.operationLedger.filter((r,index)=>{
    if(index<prior527.length){if(reused432.has(String(r.id))&&!D.equal(r,prior527[index]))throw Error('تدقيق الإقفال التاريخي لا يطابق أصله المحفوظ.');return true;}
    return !reused432.has(String(r.id));
   });
  }
  // A prepared copied class can predate the initializer's optional empty
  // branch marker. Preserve its absent field when both stored and wire images
  // omit it; a real branch value, deletion or changed assignment stays exact.
  const storedClasses=new Map(rows(b,'classes').map(r=>[String(r.id),r])),actualClasses=new Map(rows(a,'classes').map(r=>[String(r.id),r]));
  for(const row of rows(replay,'classes')){const prior=storedClasses.get(String(row.id)),actual=actualClasses.get(String(row.id));if(prior&&actual&&row.branchId===''&&!Object.hasOwn(prior,'branchId')&&!Object.hasOwn(actual,'branchId'))delete row.branchId;}
  // Compare every canonical write and every client change. Exact unchanged
  // fields have already been compared against both images; keep their bodies
  // out of further cloning, clock normalization and generic path allocation.
  root.SchoolStudentConsistency.materializeYearAliases529(replay,a);
  const expectedScope={...replay,v12:{...replay.v12}},actualScope={...a,v12:{...a.v12}},priorScope={...b,v12:{...b.v12}};
  for(const prefix of ['', 'v12.']){const expected=prefix?expectedScope.v12:expectedScope,actual=prefix?actualScope.v12:actualScope,prior=prefix?priorScope.v12:priorScope;for(const key of new Set([...Object.keys(expected),...Object.keys(actual),...Object.keys(prior)])){if(!prefix&&key==='v12')continue;if(infrastructure.has(prefix+key)||D.equal(expected[key],prior[key])&&D.equal(actual[key],prior[key])){delete expected[key];delete actual[key];delete prior[key];}}}
  root.__nativeRulePhase350?.('year-close-compare');const normalized=substitute(expectedScope,'',false);
  const closingIntentClocks=rows(b,'v12.operationLedger').filter(r=>r.kind==='yearLifecycle292'&&r.action==='closeYear'&&same(r.recordId,event.closingBatchId)&&same(r.userId,u.id)&&same(r.after?.fromYearId,event.fromYearId)&&same(r.after?.toYearId,event.toYearId)&&same(r.after?.reportId,event.reportId)).map(r=>Date.parse(r.at)).filter(at=>Number.isFinite(at)&&at<=stamp);
  const stagedClock=(table,key,row,value)=>{
   const allowed=table==='years'&&(key==='closedAt'&&same(row?.id,event.fromYearId)&&same(row?.closingBatchId,event.closingBatchId)||key==='activatedAt'&&same(row?.id,event.toYearId)&&same(row?.activatedBy,u.id))||table==='financialYears'&&(key==='closedAt'&&same(row?.id,event.financialYearId)&&same(row?.closingBatchId,event.closingBatchId)||key==='activatedAt'&&same(row?.id,event.toFinancialYearId)&&same(row?.activatedBy,u.id))||['invoices','bookPurchases','purchaseReturns','studentInvoiceReturns','purchaseInvoices','financialVouchers','payments','expenses','salaryTransactions'].includes(table)&&key==='yearClosedAt'&&same(row?.yearId,event.fromYearId)&&same(row?.yearCloseBatchId,event.closingBatchId);
   return newClosing.length===1&&allowed&&closingIntentClocks.some(at=>validClock(value,at));
  };
 // Core calls have millisecond clock differences. Validate only clocks that
 // the replay actually wrote, never clocks or values in historical records.
  const normalizeClocks=(expected,actual,prior,table='',anchor)=>{if(Array.isArray(expected)){const first432=list=>{const map=new Map();for(const row of list||[]){const id=String(row?.id??'');if(!map.has(id))map.set(id,row);}return map;},actual432=first432(actual),prior432=first432(prior);for(const row of expected){if(row&&typeof row==='object'&&row.id!=null){const value=actual432.get(String(row.id));normalizeClocks(row,value,prior432.get(String(row.id)),table,anchorFor(table,value));}}return;}if(!expected||typeof expected!=='object')return;for(const k of Object.keys(expected)){if(clocks.has(k)&&!D.equal(expected[k],prior?.[k])&&validClock(expected[k],stamp)){if(!validClock(actual?.[k],stamp)&&!(Number.isFinite(anchor)&&validClock(actual?.[k],anchor))&&!stagedClock(table,k,actual,actual?.[k]))throw Error('توقيت أثر إقفال السنة غير صحيح.');expected[k]=actual[k];}else normalizeClocks(expected[k],actual?.[k],prior?.[k],table==='v12'?'v12.'+k:table||k,anchor);}};
  normalizeClocks(normalized,actualScope,priorScope);
  const expectedBusiness=copy(normalized),actualBusiness=copy(actualScope);
 // Match the existing wire's exclusions (device state and migration/update
 // clocks). Those fields were never transmitted by the immutable delta.
 // All monetary amounts, source references and generated creation clocks remain checked.
 const orderCollections=value=>{for(const object of [value,value.v12])if(object)for(const[k,list]of Object.entries(object))if(Array.isArray(list)&&list.every(r=>r&&typeof r==='object'&&r.id!=null)){if(new Set(list.map(r=>String(r.id))).size!==list.length)throw Error('معرف أثر إقفال السنة مكرر.');object[k]=list.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));}};
 // Row-store commits identify collection records by permanent ID. Their physical
 // insertion order may differ; embedded invoice/report line order stays exact.
 orderCollections(expectedBusiness);orderCollections(actualBusiness);
 if(!D.operationEqual(expectedBusiness,actualBusiness))throw Error('معاملة إقفال السنة تتضمن أثرًا أو قيمة لا يطابقان المحرك المعتمد.');
 return true;
}
function evidence391(x){const ids=new Set(x.cohort.map(String)),d={...x.before,enrollments:rows(x.before,'enrollments').filter(e=>ids.has(String(e.studentId??'')))},financialAdministrative617=d.settings?.usagePolicy617==='financial-administrative',issues=financialAdministrative617?[]:root.SchoolGradePolicyCore.readiness(d,x.sourceYearId);if(issues.length)throw Error('الإقفال يحتاج استكمال واعتماد النتائج الأكاديمية: '+issues.length);return {ready:true,sourceYearId:x.sourceYearId,...(!financialAdministrative617&&x.archiveAcademic533===true?{academicResults533:C.academicSnapshot533(d,x.sourceYearId)}:{})};}
root.SchoolNativeYears349={validate,evidence391,capture431:x=>validate(x,true),compare431:x=>({ok:compare431(x,x.expected,x.event,x.stamp,new Map(x.repairedLinks431||[]),x.closing431)}),aliases432:x=>compare431({...x,aliasesOnly432:true},x.expected,x.event,x.stamp,new Map(x.repairedLinks431||[]),x.closing431),values432:x=>({ok:compare431({...x,valuesOnly432:true},x.expected,x.event,x.stamp,new Map(x.repairedLinks431||[]),x.closing431)})};
})(globalThis);
