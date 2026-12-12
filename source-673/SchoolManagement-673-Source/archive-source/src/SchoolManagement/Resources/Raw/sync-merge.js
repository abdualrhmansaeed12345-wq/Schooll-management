(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.SchoolSyncMerge=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const canonical=x=>{if(!x||typeof x!=='object')return x;if(Array.isArray(x))return x.map(canonical);const out={};for(const k of Object.keys(x).sort())out[k]=canonical(x[k]);return out;};
// Compare the canonical JSON data without building two complete temporary documents.
const omitted349=v=>v===undefined||typeof v==='function'||typeof v==='symbol';
const atom349=v=>typeof v==='number'&&!Number.isFinite(v)?null:v;
function equal(a,b){
 a=atom349(a);b=atom349(b);if(a===b)return true;if(omitted349(a)||omitted349(b))return omitted349(a)&&omitted349(b);
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a)){
  // Registered current-document page references prove unchanged rows exactly.
  // Dirty pages still use the original JSON comparison, including null array
  // slots for omitted values. An unregistered array takes the ordinary path.
  const compare=(x,y)=>equal(omitted349(x)?null:x,omitted349(y)?null:y);
  const paged=globalThis.SchoolLazyRecords725?.equal(a,b,compare);
  if(paged!==null&&paged!==undefined)return paged;
  if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!compare(a[i],b[i]))return false;return true;
 }
 const media=globalThis.SchoolLazyMedia723,keysA=Object.keys(a),keysB=Object.keys(b),sameMedia=new Set();
 // Find matching owned references before filtering omitted object fields: the
 // filter itself must not invoke unchanged media getters. field() validates
 // both document generations here without reading either matching body.
 if(media)for(const k of keysA)if(Object.hasOwn(b,k)&&media.sameField(a,b,k)){media.field(a,k);media.field(b,k);sameMedia.add(k);}
 const present=(value,k)=>sameMedia.has(k)||!omitted349(value[k]);
 const ak=keysA.filter(k=>present(a,k)),bk=keysB.filter(k=>present(b,k));if(ak.length!==bk.length)return false;
 for(const k of ak)if(!Object.hasOwn(b,k)||!present(b,k)||!sameMedia.has(k)&&!equal(a[k],b[k]))return false;return true;
}
const copy=x=>x===undefined?undefined:globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(x):JSON.parse(JSON.stringify(x));
const number=value=>{const n=Number(value);return Number.isFinite(n)&&n>=0?Math.floor(n):0;};
const timestamp=value=>{const t=Date.parse(String(value||''));return Number.isFinite(t)?t:0;};
const text=value=>String(value==null?'':value).trim();
function newest(values){return values.reduce((best,value)=>timestamp(value)>timestamp(best)?value:best,'');}
function licenseRank(value){if(!value||typeof value!=='object')return -1;let score=0;if(value.verified===true&&text(value.code)&&value.payload&&typeof value.payload==='object')score+=100;if(value.activated===true)score+=20;if(text(value.code))score+=5;return score;}
function chooseSchoolLicense(base,local,remote){
 const candidates=[remote,local,base].filter(value=>value&&typeof value==='object');
 if(!candidates.length)return undefined;
 const remoteSchool=text(remote&&remote.schoolId).toUpperCase(),localSchool=text(local&&local.schoolId).toUpperCase();
 if(remote&&local&&remoteSchool&&localSchool&&remoteSchool!==localSchool)return copy(remote);
 candidates.sort((a,b)=>{const rank=licenseRank(b)-licenseRank(a);if(rank)return rank;const time=timestamp(b.verifiedAt||b.activatedAt||b.updatedAt||b.issuedAt)-timestamp(a.verifiedAt||a.activatedAt||a.updatedAt||a.issuedAt);if(time)return time;return a===remote?-1:b===remote?1:0;});
 return copy(candidates[0]);
}
function mergeTrialCounter(base,local,remote){
 const b=number(base),l=number(local),r=number(remote);
 if(l===r)return l;if(l===b)return r;if(r===b)return l;
 if(b===0){const values=[l,r].filter(value=>value>0);return values.length?Math.min.apply(Math,values):0;}
 if(l>=b&&r>=b)return b+(l-b)+(r-b);
 const values=[l,r,b].filter(value=>value>0);return values.length?Math.min.apply(Math,values):0;
}
function mergeLicenseCounter(base,local,remote){
 const b=number(base),l=number(local),r=number(remote);
 if(l===r)return l;if(l===b)return r;if(r===b)return l;
 if(l>=b&&r>=b)return b+(l-b)+(r-b);return Math.max(b,l,r);
}
function mergeLegacyOperationCount(base,local,remote){
 const values=[number(base),number(local),number(remote)].filter(value=>value>0);
 return values.length?Math.min.apply(Math,values):0;
}
function historyKey(row){return text(row&&row.id)||text(row&&row.signature)||[text(row&&row.time),text(row&&row.action),text(row&&row.user)].join('|');}
function mergeUsage(base,local,remote){
 const b=base&&typeof base==='object'?base:{},l=local&&typeof local==='object'?local:{},r=remote&&typeof remote==='object'?remote:{};
 const rows=[],seen=new Set();[...(Array.isArray(r.history)?r.history:[]),...(Array.isArray(l.history)?l.history:[]),...(Array.isArray(b.history)?b.history:[])].forEach(row=>{const k=historyKey(row);if(!k||seen.has(k))return;seen.add(k);rows.push(copy(row));});
 rows.sort((a,b)=>String(b&&b.time||'').localeCompare(String(a&&a.time||'')));
 return {version:2,schoolId:text(r.schoolId||l.schoolId||b.schoolId).toUpperCase(),trialUsed:mergeTrialCounter(b.trialUsed,l.trialUsed,r.trialUsed),licenseUsed:mergeLicenseCounter(b.licenseUsed,l.licenseUsed,r.licenseUsed),licenseId:text(r.licenseId||l.licenseId||b.licenseId),history:rows.slice(0,80),updatedAt:newest([b.updatedAt,l.updatedAt,r.updatedAt])};
}
function key(row,path){if(!row||typeof row!=='object'||Array.isArray(row))return null;const table=path.split('.').pop();if((table==='onlinePaymentRequests'||table==='operationLedger')&&row.id!=null)return'id:'+String(row.id);if(row.operationId!=null&&String(row.operationId).trim())return'op:'+String(row.operationId);const natural={readReceipts:['userId','noticeKey'],attendance:['yearId','classId','studentId','date'],monthlyAssessments:['yearId','classId','studentId','subjectId','term','month'],grades:['yearId','classId','studentId','subjectId','term'],attendanceLocks:['yearId','classId','date'],enrollments:['yearId','studentId'],classCurricula:['yearId','classId','subjectId'],classSubjects:['yearId','classId','subjectId'],staffYears:['yearId','staffId']};const keys=natural[table];if(keys&&keys.every(k=>row[k]!=null))return JSON.stringify(keys.map(k=>String(row[k])));return row.id!=null?'id:'+row.id:null;}
function changedAt(value){
 if(!value||typeof value!=='object')return 0;
 return Math.max(...['updatedAt','modifiedAt','changedAt','savedAt','lastChangedAt','createdAt','date'].map(name=>timestamp(value[name])));
}
function identity(value){if(!value||typeof value!=='object')return'';return text(value.operationId)||text(value.id)||text(value.userId)||text(value.username);}
function unionLogs(base,local,remote){
 const seen=new Set(),out=[];
 [...(Array.isArray(remote)?remote:[]),...(Array.isArray(local)?local:[]),...(Array.isArray(base)?base:[])].forEach(row=>{if(!row||typeof row!=='object')return;const id=text(row.id)||[text(row.path),text(row.localUpdatedAt),text(row.remoteUpdatedAt),text(row.mergedAt)].join('|');if(!id||seen.has(id))return;seen.add(id);out.push(copy(row));});
 return out.slice(-500);
}
function acknowledgedUsage327(base,local,remote,path,resolve){
 const b=base?.v12?.schoolLicenseUsage,l=local?.v12?.schoolLicenseUsage,r=remote?.v12?.schoolLicenseUsage;
 if(equal(l,b))return copy(r);if(equal(r,b)||equal(l,r))return copy(l);
 const epoch=d=>JSON.stringify([text(d?.v12?.schoolLicenseUsage?.schoolId).toUpperCase(),text(d?.v12?.schoolLicenseUsage?.licenseId),text(d?.v12?.schoolLicense?.schoolId).toUpperCase(),text(d?.v12?.schoolLicense?.licenseId),text(d?.v12?.schoolLicense?.code),canonical(d?.v12?.schoolLicense?.payload)]);
 if(!b||!l||!r||epoch(base)!==epoch(local)||epoch(base)!==epoch(remote))return resolve(path,b,l,r);
 const rows=new Map(),conflicting=new Set();for(const value of [r,l,b])for(const row of value.history||[]){const id=historyKey(row);if(!id)continue;if(rows.has(id)&&!equal(rows.get(id),row))conflicting.add(id);else rows.set(id,copy(row));}
 const baseline=new Set((b.history||[]).map(historyKey));
 const added=(value,mode)=>new Set((value.history||[]).filter(row=>!baseline.has(historyKey(row))&&(!row.mode||row.mode===mode)).map(historyKey));
 const counters={};for(const [field,mode]of [['trialUsed','trial'],['licenseUsed','license']]){
  const bv=b[field],lv=l[field],rv=r[field];if(![bv,lv,rv].every(x=>Number.isSafeInteger(x)&&x>=0))return resolve(path,b,l,r);
  if(lv===bv){counters[field]=rv;continue;}if(rv===bv){counters[field]=lv;continue;}
  const li=lv-bv,ri=rv-bv,la=added(l,mode),ra=added(r,mode);
  // The capped legacy history is evidence only when it covers each increment.
  // Otherwise keep the original snapshots for review instead of guessing.
  if(li<0||ri<0||la.size!==li||ra.size!==ri||[...la,...ra].some(id=>conflicting.has(id)))return resolve(path,b,l,r);
  const shared=[...la].filter(id=>ra.has(id)).length,total=bv+li+ri-shared;
  if(!Number.isSafeInteger(total))return resolve(path,b,l,r);counters[field]=total;
 }
 return {...copy(r),...counters,history:[...rows.values()].sort((a,b)=>String(b.time||'').localeCompare(String(a.time||''))).slice(0,80),updatedAt:newest([b.updatedAt,l.updatedAt,r.updatedAt])};
}
function acknowledgedLicense327(base,local,remote,path,resolve){
 const content=value=>{const out=copy(value);if(out&&typeof out==='object'){delete out.verifiedAt;delete out.updatedAt;}return out;};
 const b=content(base),l=content(local),r=content(remote);
 if(equal(l,b)||equal(l,r))return copy(remote);if(equal(r,b))return copy(local);
 // A device's verification clock cannot choose between two signed licenses.
 return resolve(path,base,local,remote);
}
// This proof concerns only duplicate-code repair observations, never financial effects.
const coaReferenceKeys327=new Set(['accountId','parentId','debitAccountId','creditAccountId','glAccountId','ledgerAccountId','expenseAccountId','revenueAccountId','receivableAccountId','payableAccountId','inventoryAccountId','salaryAccountId','discountAccountId','capitalAccountId','retainedAccountId']);
const coaFinancialRoots327=['financialAccounts','financialVouchers','payments','expenses','invoices','salaryTransactions','bookPurchases','purchaseInvoices','purchaseReturns','studentInvoiceReturns','financialTransfers292','openingBalances','schoolAssets','cashSessions292','bankReconciliations292','financialApprovals292','financialAttachments292'];
const coaFinancialV12327=['accounts','journalEntries','journalLines','ledger250','operationLedger','installmentPlans','yearClosings','yearClosingReports','yearReopenings','studentCreditApplications326'];
function coaTime327(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&Number.isFinite(Date.parse(value));}
function coaHasReference327(value,removed){if(!value||typeof value!=='object')return false;for(const [key,item]of Object.entries(value)){if(coaReferenceKeys327.has(key)&&(!removed||removed.has(String(item))))return true;if(item&&typeof item==='object'&&coaHasReference327(item,removed))return true;}return false;}
function accountingReferenceProjection327(db){
 const out={},v=db?.v12||{};for(const key of coaFinancialRoots327)out[key]={exists:Object.prototype.hasOwnProperty.call(db||{},key),value:db?.[key]};
 for(const key of coaFinancialV12327)out['v12.'+key]={exists:Object.prototype.hasOwnProperty.call(v,key),value:v[key]};
 for(const [key,value]of Object.entries(db||{})){if(key==='v12'||key==='settings'||key.startsWith('_')||['audit','logs','v6AuditLog'].includes(key))continue;if(coaHasReference327(value))out[key]={exists:true,value};}
 for(const [key,value]of Object.entries(v)){if(['accountConsolidationLog','auditChain','tenant','syncMergeLog','schoolLicenseUsage'].includes(key))continue;if(coaHasReference327(value))out['v12.'+key]={exists:true,value};}
 out.settings={};for(const [key,value]of Object.entries(db?.settings||{}))if(coaReferenceKeys327.has(key)||['currency','baseCurrency','financialYearId','closedYearIds'].includes(key)||coaHasReference327(value))out.settings[key]=value;
 return out;
}
function coaLog327(db){
 const value=db?.v12?.accountConsolidationLog;if(value===undefined)return [];if(!Array.isArray(value)||value.length>=30)return null;
 for(const event of value){if(!event||typeof event!=='object'||Array.isArray(event)||!equal(Object.keys(event).sort(),['at','count','kind','rows'])||event.kind!=='duplicate-code-merge'||!coaTime327(event.at)||!Array.isArray(event.rows)||!event.rows.length||event.rows.length>10000||event.count!==event.rows.length)return null;
  for(const row of event.rows)if(!row||typeof row!=='object'||Array.isArray(row)||!equal(Object.keys(row).sort(),['code','fromId','keptName','name','toId'])||!['code','fromId','keptName','name','toId'].every(key=>typeof row[key]==='string')||!row.fromId||!row.toId||row.fromId===row.toId||!row.code||row.code!==row.code.trim().toUpperCase())return null;
 }
 return value;
}
function equivalentAccountingRepair327(base,local,remote){
 if(![base,local,remote].every(db=>db&&typeof db==='object'&&!Array.isArray(db)&&db.settings&&db.v12&&Array.isArray(db.v12.accounts)&&db.v12.accounts.length))return null;
 const accountIds327=db=>{const ids=db.v12.accounts.map(row=>row&&typeof row==='object'&&!Array.isArray(row)&&row.id!=null?String(row.id):'');return ids.every(Boolean)&&new Set(ids).size===ids.length;};if(![base,local,remote].every(accountIds327))return null;const codes327=local.v12.accounts.map(row=>String(row.code||'').trim().toUpperCase()).filter(Boolean);if(new Set(codes327).size!==codes327.length)return null;
 const b=coaLog327(base),l=coaLog327(local),r=coaLog327(remote);if(!b||!l||!r||l.length<=b.length||r.length<=b.length||!b.every((entry,i)=>equal(entry,l[i])&&equal(entry,r[i])))return null;
 if(!equal(accountingReferenceProjection327(local),accountingReferenceProjection327(remote)))return null;
 const effect=event=>JSON.stringify(canonical({kind:event.kind,count:event.count,rows:event.rows})),le=[...new Set(l.slice(b.length).map(effect))].sort(),re=[...new Set(r.slice(b.length).map(effect))].sort();if(!equal(le,re))return null;
 const removed=new Set();for(const event of l.slice(b.length))for(const row of event.rows){const old=base.v12.accounts.find(a=>String(a.id)===row.fromId),target=local.v12.accounts.find(a=>String(a.id)===row.toId);if(!old||String(old.code).trim().toUpperCase()!==row.code||String(old.name||'')!==row.name||!target||String(target.code).trim().toUpperCase()!==row.code||String(target.name||'')!==row.keptName||local.v12.accounts.some(a=>String(a.id)===row.fromId))return null;removed.add(row.fromId);}
 if(coaHasReference327(accountingReferenceProjection327(local),removed))return null;
 const ls=local.settings,rs=remote.settings;if(!coaTime327(ls.accountingChartUnified292At)||!coaTime327(rs.accountingChartUnified292At)||typeof ls.accountingChartUnified292Reason!=='string'||!ls.accountingChartUnified292Reason||ls.accountingChartUnified292Reason!==rs.accountingChartUnified292Reason)return null;
 const all=[...b],seen=new Set(b.map(event=>JSON.stringify(canonical(event)))),added=[];for(const event of [...r.slice(b.length),...l.slice(b.length)]){const key=JSON.stringify(canonical(event));if(!seen.has(key)){seen.add(key);added.push(copy(event));}}added.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||JSON.stringify(canonical(a)).localeCompare(JSON.stringify(canonical(b))));all.push(...added);if(all.length>30)return null;
 return {markerAt:Date.parse(ls.accountingChartUnified292At)>Date.parse(rs.accountingChartUnified292At)?ls.accountingChartUnified292At:rs.accountingChartUnified292At,markerReason:rs.accountingChartUnified292Reason,accountConsolidationLog:all,paths:[['settings','accountingChartUnified292At'],['settings','accountingChartUnified292Reason'],['v12','accountConsolidationLog']]};
}
function mergeReadReceipts604(...lists){
 const receipts=new Map();
 for(const list of lists)for(const row of Array.isArray(list)?list:[]){
  if(row?.id==null||row.userId==null)continue;
  const id=String(row.id),prior=receipts.get(id);
  if(!prior){receipts.set(id,copy(row));continue;}
  const notice=x=>x.noticeKey??(x.notificationId!=null?'n:'+x.notificationId:null);
  if(String(prior.userId)!==String(row.userId)||notice(prior)!==notice(row))continue;
  if(String(row.readAt||'')>String(prior.readAt||''))prior.readAt=row.readAt;
  if(String(row.dismissedAt||'')>String(prior.dismissedAt||''))prior.dismissedAt=row.dismissedAt;
 }
 return [...receipts.values()];
}
// Detached copies of an untouched native table have the same ordered, hashed
// pages. Check row identities once before retaining the projected table. A
// duplicate or malformed row must still use the normal audit conflict rules.
function identicalHistory753(base,local,remote){
 const pages=globalThis.SchoolLazyRecords725;
 if(!pages?.isArray(base)||!pages.same(base,local)||!pages.same(base,remote))return false;
 return pages.uniqueKeys(base,row=>{
  const id=row?.id;
  return (typeof id==='string'&&id.length>0||typeof id==='number'&&Number.isFinite(id))?String(id):null;
 })===true;
}
function attachmentHistory(base,local,remote){
 // A missing attachment is never a deletion command. A valid deletion
 // preserves the version, deletedAt and its audit. Only fill a missing
 // local row from two matching, complete images of this school.
 const images=[base,remote,local];
 const school=image=>String(image?.settings?.schoolCode||image?.v12?.tenant?.schoolId||image?.settings?.syncV6?.schoolId||'').trim().toUpperCase();
 const fullSchool=!!school(base)&&images.every(d=>school(d)===school(base)&&!d.settings?.branchScoped&&!d.settings?.officeScoped&&!d.settings?.portalScoped&&!d.v12?.branchScope250);
 const files=base?.studentAttachments292;
 const unchanged=list=>files===list||globalThis.SchoolLazyRecords725?.isArray(files)&&globalThis.SchoolLazyRecords725.same(files,list);
 if(Array.isArray(files)&&files.length&&(!unchanged(local?.studentAttachments292)||!unchanged(remote?.studentAttachments292))){
  const byId=list=>{
   const map=new Map();
   for(const row of Array.isArray(list)?list:[]){
    const id=String(row?.id??'');
    if(!id||map.has(id))return null;
    map.set(id,row);
   }
   return map;
  };
  const [prior,incoming,device]=images.map(d=>byId(d?.studentAttachments292));
  if(!prior||!incoming||!device)return {conflict:'invalid'};
  const missing=[];
  for(const [id,row]of prior){
   if(row.attachmentVersion!==292&&!id.startsWith('ATT-'))continue;
   if(device.has(id)&&incoming.has(id))continue;
   if(fullSchool&&Array.isArray(local.studentAttachments292)&&!device.has(id)&&equal(row,incoming.get(id)))missing.push(row);
   else return {conflict:id};
  }
  if(missing.length){
   // Plain equality of the rows is insufficient if the server omitted
   // their creation audits. Do not promote local history into evidence.
   const liveKeys=new Set();
   for(const row of device.values())if(row.current!==false&&!row.deletedAt)liveKeys.add(row.logicalKey);
   const needed=new Map();
   for(const row of missing){
    if(row.current!==false&&!row.deletedAt){
     if(!row.logicalKey||liveKeys.has(row.logicalKey))return {conflict:String(row.id)};
     liveKeys.add(row.logicalKey);
    }
    needed.set(String(row.id),String(row.studentId));
   }
   for(const a of Array.isArray(remote.v12?.operationLedger)?remote.v12.operationLedger:[]){
    if(a?.kind!=='studentAttachment292'||a.table!=='studentAttachments292'||!['add','replace','migrate','migrateReplace'].includes(a.action))continue;
    const id=String(a.recordId);
    if(String(a.after?.id)===id&&String(a.studentId)===needed.get(id)&&String(a.after.studentId)===needed.get(id))needed.delete(id);
    if(!needed.size)break;
   }
   if(needed.size)return {conflict:needed.keys().next().value};
   return {missing};
  }
 }
 return {};
}
function merge(base,local,remote,options={}){
 const deviceKeys=['_localSync302','_localSyncV2','_localSyncAck317','_localDeviceCommands326'],deviceLocal=local;
 const business=value=>{if(!value||typeof value!=='object')return value;const out={};for(const key of Object.keys(value))if(!deviceKeys.includes(key))out[key]=value[key];return out;};
 base=business(base);local=business(local);remote=business(remote);
 // Recover only an acknowledged echo: the pending copy is exactly the base
 // and the approved copy is exactly the server row, apart from save clocks.
 // Conflicting financial values remain visible for review.
 if(options.acknowledged327&&Array.isArray(local?.v12?.onlinePaymentRequests)){
  const groups=list=>{const m=new Map();for(const row of list||[]){const id=String(row?.id??'');if(!m.has(id))m.set(id,[]);m.get(id).push(row);}return m;},before=groups(base?.v12?.onlinePaymentRequests),after=groups(remote?.v12?.onlinePaymentRequests),current=groups(local.v12.onlinePaymentRequests),drop=new Set(),clean=row=>{const out={...row};delete out.updatedAt;delete out.savedAt;return out;};
  for(const [id,list]of current){const b=before.get(id),r=after.get(id);if(!id||list.length!==2||b?.length!==1||r?.length!==1||b[0].status!=='pending'||r[0].status!=='approved')continue;const old=list.find(x=>equal(clean(x),clean(b[0]))),accepted=list.find(x=>equal(clean(x),clean(r[0])));if(old&&accepted&&old!==accepted)drop.add(old);}
  if(drop.size)local={...local,v12:{...local.v12,onlinePaymentRequests:local.v12.onlinePaymentRequests.filter(row=>!drop.has(row))}};
 }
 const resolved=[],unresolved=[],unresolvedPaths327=[],coa327=options.acknowledged327?equivalentAccountingRepair327(base,local,remote):null;
 function record(path,l,r,winner){
  const localUpdatedAt=changedAt(l),remoteUpdatedAt=changedAt(r);
  const id=['sync-merge',path,identity(l),identity(r),localUpdatedAt,remoteUpdatedAt,winner].join('|');
  if(resolved.some(x=>x.id===id))return;
  resolved.push({id,path,chosen:winner,localUpdatedAt:localUpdatedAt?new Date(localUpdatedAt).toISOString():'',remoteUpdatedAt:remoteUpdatedAt?new Date(remoteUpdatedAt).toISOString():'',localRecord:identity(l),remoteRecord:identity(r),mergedAt:new Date().toISOString()});
 }
 function resolve(path,b,l,r,segments327=[]){
  // A device wall clock does not prove server acceptance order. Keep the local
  // preview and both original snapshots at the caller; never upload an unresolved merge.
  record(path,l,r,'local');if(!unresolved.includes(path)){unresolved.push(path);unresolvedPaths327.push(copy(segments327));}
  return copy(l);
 }
 function walk(b,l,r,path,segments=[],conflictFence327=null){
  // These are this device's transmission journals, never business merge input.
  // Keep the same original objects instead of serializing every payload again.
  if(path==='_localSync302'||path==='_localSyncV2'||path==='_localSyncAck317'||path==='_localDeviceCommands326')return l;
  const resolveHere327=(path,b,l,r)=>resolve(path,b,l,r,conflictFence327||segments);
  if(coa327){if(path==='settings.accountingChartUnified292At')return coa327.markerAt;if(path==='settings.accountingChartUnified292Reason')return coa327.markerReason;if(path==='v12.accountConsolidationLog')return copy(coa327.accountConsolidationLog);}
  if(/^settings\.(hostedPrimary489|hostedDraft489|managerCredential375|offlineAccount|syncPolicyConfigured|autoSync|syncEnabled|syncValidatedAt|syncValidatedEndpoint|syncOriginalUrl|syncRoutePending|localSetupPending|localSetupOwnerId|setupRegistrationReceipt|setupRegistration323)$/.test(path))return copy(l);
  if(options.acknowledged327&&path==='v12.schoolLicenseUsage')return acknowledgedUsage327(base,local,remote,path,resolveHere327);
  if(options.acknowledged327&&path==='v12.schoolLicense')return acknowledgedLicense327(b,l,r,path,resolveHere327);
  if(options.acknowledged327&&path==='v12.operationCount'&&local?.v12?.schoolLicenseUsage&&remote?.v12?.schoolLicenseUsage)return copy(r);
  if(equal(l,r))return copy(l);
  if(equal(l,b))return copy(r);
  if(equal(r,b))return copy(l);
  if(path==='v12.schoolLicense')return chooseSchoolLicense(b,l,r);
  if(path==='v12.schoolLicenseUsage')return mergeUsage(b,l,r);
  if(path==='v12.operationCount')return mergeLegacyOperationCount(b,l,r);
  if(path==='v12.syncMergeLog')return unionLogs(b,l,r);
  if(path==='v12.readReceipts')return mergeReadReceipts604(b,l,r);
  if(path==='_sync'||path==='v12.tenant'||path==='v12.portalApplied'||path==='v12.onlineActivation299')return copy(r);
  if(/^(audit|logs)$/.test(path)){const seen=new Set();return [...(r||[]),...(l||[])].filter(x=>{const k=JSON.stringify(x);if(seen.has(k))return false;seen.add(k);return true;}).slice(-3000);}
  if(path==='v12.accountingReconciledAt'||path.split('.').pop()==='lastMigrationAt')return copy(r);
  if(['lastLogin','lastLoginAt','lastSeenAt','lastSyncAt','updatedAt','savedAt'].includes(path.split('.').pop()))return copy(String(l)>String(r)?l:r);
  const recordObjects=l&&r&&!Array.isArray(l)&&!Array.isArray(r)&&typeof l==='object'&&typeof r==='object'&&(identity(l)||identity(r));
  if(recordObjects&&b===undefined)return resolveHere327(path,b,l,r);
  if(Array.isArray(l)&&Array.isArray(r)){
   const maps=[Array.isArray(b)?b:[],l,r].map(a=>{const m=new Map();for(const x of a){const k=key(x,path);if(k===null||m.has(k))return null;m.set(k,x);}return m;});
   if(maps.every(Boolean)){const out=[],keys=new Set([...maps[2].keys(),...maps[1].keys(),...maps[0].keys()]);for(const k of keys){const values=maps.map(m=>m.get(k)).filter(Boolean),ids=[...new Set(values.map(row=>row.id==null?'':String(row.id)))],next=ids.length===1&&ids[0]?segments.concat({id:ids[0]}):segments,fence=conflictFence327||(ids.length===1&&ids[0]?null:segments);const v=walk(maps[0].get(k),maps[1].get(k),maps[2].get(k),path+'['+k+']',next,fence);if(v!==undefined)out.push(v);}return out;}
  }
  if(l&&r&&!Array.isArray(l)&&!Array.isArray(r)&&typeof l==='object'&&typeof r==='object'){
   const out={},before=b&&typeof b==='object'&&!Array.isArray(b)?b:{};
   for(const k of new Set([...Object.keys(before),...Object.keys(l),...Object.keys(r)])){const v=walk(before[k],l[k],r[k],path?path+'.'+k:k,segments.concat(k),conflictFence327);if(v!==undefined)out[k]=v;}
   return out;
  }
  return resolveHere327(path,b,l,r);
 }
 const images=[base,remote,local];
 const {missing,conflict}=attachmentHistory(base,local,remote);
 if(conflict)resolve('studentAttachments292.'+conflict,undefined,undefined,undefined,['studentAttachments292',{id:conflict}]);
 else if(missing)local={...local,studentAttachments292:local.studentAttachments292.concat(missing)};
 const database=walk(base,local,remote,'');
 if(database?.v12&&[remote,local,base].some(d=>Array.isArray(d?.v12?.readReceipts))){
  database.v12.readReceipts=mergeReadReceipts604(remote?.v12?.readReceipts,local?.v12?.readReceipts,base?.v12?.readReceipts);
 }
 // A snapshot can omit older audit rows. Retain exact known rows and flag
 // conflicting bodies rather than choosing a device clock or rewriting history.
 if(database&&identicalHistory753(base?.v6AuditLog,local?.v6AuditLog,remote?.v6AuditLog)){
  database.v6AuditLog=copy(local.v6AuditLog);
 }else if(database&&[remote,local,base].some(d=>Array.isArray(d?.v6AuditLog))){
  const audit=new Map();
  for(const image of [remote,local,base])for(const row of Array.isArray(image?.v6AuditLog)?image.v6AuditLog:[]){
   if(row?.id==null)continue;
   const id=String(row.id),prior=audit.get(id);
   if(!prior)audit.set(id,copy(row));
   else if(!equal(prior,row))resolve('v6AuditLog.'+id,undefined,prior,row,['v6AuditLog',{id:row.id}]);
  }
  database.v6AuditLog=[...audit.values()];
 }
 // The operation ledger is append-only too. A partial inbound image is not
 // evidence of deletion. Preserve the exact previously known rows, while
 // divergent bodies or duplicate identities still require review.
 if(database&&[base,local,remote].some(d=>Array.isArray(d?.v12?.operationLedger))){
  const audit=new Map(),priorAttachments=new Set();
  const schools=new Set(images.map(image=>String(image?.settings?.schoolCode||image?.v12?.tenant?.schoolId||'').trim().toUpperCase()).filter(Boolean));
  if(schools.size>1)resolve('v12.operationLedger.school',undefined,local?.v12?.operationLedger,remote?.v12?.operationLedger,['v12','operationLedger']);
  else if(identicalHistory753(base?.v12?.operationLedger,local?.v12?.operationLedger,remote?.v12?.operationLedger)){
   database.v12=database.v12||{};database.v12.operationLedger=copy(local.v12.operationLedger);
  }else{
   for(const image of images){const seen=new Set();for(const row of Array.isArray(image?.v12?.operationLedger)?image.v12.operationLedger:[]){
    const id=String(row?.id??'');if(!id||seen.has(id)){resolve('v12.operationLedger.invalid',undefined,local?.v12?.operationLedger,remote?.v12?.operationLedger,['v12','operationLedger']);continue;}seen.add(id);
    // Never turn a missing server witness into an unsolicited new 'add'.
    if(image===base&&row.kind==='studentAttachment292'&&row.action!=='settings')priorAttachments.add(id);
    if(image===remote)priorAttachments.delete(id);
    const prior=audit.get(id);if(!prior)audit.set(id,copy(row));
    else if(!equal(prior,row))resolve('v12.operationLedger.'+id,undefined,prior,row,['v12','operationLedger',{id:row.id}]);
   }}
   if(priorAttachments.size){
    const id=priorAttachments.values().next().value;
    resolve('v12.operationLedger.'+id,undefined,undefined,undefined,['v12','operationLedger',{id}]);
   }
   database.v12=database.v12||{};database.v12.operationLedger=[...audit.values()];
  }
 }
 // A parent object can take an equal/base fast path before walk reaches its
 // children. Restore this device's grant there too; a server image cannot
 // install another device's approval or silently remove the local approval.
 if(database?.settings){
  delete database.settings.managerCredential375;
  const grant=deviceLocal?.settings?.managerCredential375;
  if(grant&&grant.schoolId===database.settings.schoolCode&&grant.endpoint===(database.settings.syncUrl||database.settings.syncApiUrl||database.settings.syncV6?.endpoint||database.v12?.tenant?.endpoint))database.settings.managerCredential375=copy(grant);
 }
 if(database&&typeof database==='object')for(const key of deviceKeys)if(Object.hasOwn(deviceLocal||{},key))database[key]=deviceLocal[key];
 if(options.acknowledged327&&database?.v12?.schoolLicenseUsage){const u=database.v12.schoolLicenseUsage;if([u.trialUsed,u.licenseUsed].every(x=>Number.isSafeInteger(x)&&x>=0)&&Number.isSafeInteger(u.trialUsed+u.licenseUsed))database.v12.operationCount=u.trialUsed+u.licenseUsed;}
 if(database&&typeof database==='object'&&!Array.isArray(database)&&resolved.length){
  database.v12=database.v12&&typeof database.v12==='object'?database.v12:{};
  database.v12.syncMergeLog=unionLogs(database.v12.syncMergeLog,resolved,[]).slice(-500);
 }
 return {ok:unresolved.length===0,database,conflicts:unresolved,unresolvedPaths327,autoResolved:0,resolved,requiresReview:unresolved.length>0};
}

function repairNewIds(base,local,remote,allocator){
 if(!allocator?.next)return {database:local,repaired:0};
 let database=local,repaired=0;
 const references={staff:['staffId','teacherId','employeeId','headStaffId','headTeacherId','headTeacher','supervisorStaffId','driverId'],users:['userId','targetUserId','createdBy','updatedBy','approvedBy','deletedBy','restoredBy','reviewedBy','by']};
 for(const table of ['staff','users']){
  const before=new Set((base?.[table]||[]).map(x=>String(x.id))),accepted=new Map((remote?.[table]||[]).map(x=>[String(x.id),x]));
  for(const original of local?.[table]||[]){
   const id=String(original.id),other=accepted.get(id);if(before.has(id)||!other||equal(original,other))continue;
   if(table==='users'&&text(original.username).toLowerCase()===text(other.username).toLowerCase())continue;
   if(table==='staff'&&text(original.name||original.fullName)===text(other.name||other.fullName))continue;
   if(database===local)database=copy(local);
   const row=database[table].find(x=>String(x.id)===id),next=allocator.next([...(database[table]||[]),...(remote[table]||[])]);
   row.id=next;repaired++;
   const visit=value=>{if(!value||typeof value!=='object')return;if(Array.isArray(value)){value.forEach(visit);return;}for(const k of Object.keys(value)){if(references[table].includes(k)&&String(value[k])===id)value[k]=next;else if(table==='users'&&['recipients','userIds'].includes(k)&&Array.isArray(value[k]))value[k]=value[k].map(x=>String(x)===id?next:x);else if(k!=='_localSync302')visit(value[k]);}};
   visit(database);database.v12=database.v12||{};database.v12.syncIdRepairs302=database.v12.syncIdRepairs302||[];
   database.v12.syncIdRepairs302.push({id:'ID302-'+table+'-'+next,table,oldId:original.id,newId:next,at:new Date().toISOString()});
  }
 }
 return {database,repaired};
}

const mergeAcknowledged327=(base,local,remote)=>merge(base,local,remote,{acknowledged327:true});
return {merge,mergeAcknowledged327,attachmentHistory,key,repairNewIds,equivalentAccountingRepair327,accountingReferenceProjection327};
});
