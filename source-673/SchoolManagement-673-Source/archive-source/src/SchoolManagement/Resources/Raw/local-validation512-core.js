(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolLocalValidation512Core=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const clone=value=>globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value));
function create({delta,rules,retainCheckedSnapshot}){
 if(!delta?.diff||!delta?.apply||!rules?.check)throw Error('وحدة التحقق من العمليات المحلية غير جاهزة.');
 const proofs=new WeakMap();
 const identity=d=>String(d?.settings?.schoolCode||d?.v12?.tenant?.schoolId||'');
 function at(database,path){let value=database;for(const part of path){if(typeof part==='string'){if(!value||typeof value!=='object'||!Object.hasOwn(value,part))return{exists:false};value=value[part];}else{if(!Array.isArray(value))return{exists:false};value=value.find(row=>row&&String(row.id)===String(part.id));if(value===undefined)return{exists:false};}}return{exists:true,value};}
 function compatible(proof,before){const saved=proofs.get(proof);return saved&&identity(saved.raw)===identity(before)&&!delta.diff(saved.raw,before).length?saved:null;}
 function issue(raw,canonical,ownsCanonical=false){
  const token=Object.freeze({}),rawSnapshot=delta.uploadSnapshot346(raw);
  // A no-change proof has the same raw and canonical source. Both are private
  // read-only inputs to diff/apply; no second full media snapshot is needed.
  // apply() produced the entire canonical graph in private memory. Retaining
  // its filtered upload view cannot expose changes subsequently made by the UI.
  let canonicalSnapshot=rawSnapshot;
  if(raw!==canonical)canonicalSnapshot=ownsCanonical&&delta.uploadView719?delta.uploadView719(canonical):delta.uploadSnapshot346(canonical);
  proofs.set(token,{raw:rawSnapshot,canonical:canonicalSnapshot,changes:null});
  if(ownsCanonical)retainCheckedSnapshot?.(raw,token,rawSnapshot);
  return token;
 }
 function corrections(proof,target,authority){
  const saved=proofs.get(proof);if(!saved||identity(saved.raw)!==identity(target))return delta.uploadSnapshot346(target);
  const selected=[];
  // Both images are private detached snapshots. Cache the exact derived delta
  // once per proof instead of re-reading the entire history at every save.
  const changes=saved.changes??=(saved.raw===saved.canonical?[]:delta.diff(saved.raw,saved.canonical));
  for(const change of changes){
   const current=at(target,change.path);
   // A user changed this value after the accepted local transaction. Its new
   // value must face the guard; never replace it with a derived server value.
   if(current.exists!==change.beforeExists||current.exists&&!delta.operationEqual(current.value,change.before,change.path))continue;
   if(authority!==undefined){const remote=at(authority,change.path);if(!remote.exists)continue;selected.push({...change,afterExists:true,after:change.ensureCollection?[]:clone(remote.value)});}
   else selected.push(change);
  }
  return selected.length?delta.apply(target,selected):delta.uploadSnapshot346(target);
 }
 // A local preflight has no signed server claims. Historical replay needs
 // two host-supplied flags at production sync: the authenticated school admin
 // and its school ID. Derive only provisional checks from the ORIGINAL saved
 // account/school here; the server authenticates and recomputes them itself.
 function savedSchoolAdmin(before,actor){
  const users=Array.isArray(before?.users)?before.users:[],saved=users.find(u=>String(u?.id??'')===String(actor?.id??''));
  const schoolId=identity(before).trim().toUpperCase(),tenant=String(before?.v12?.tenant?.schoolId||'').trim().toUpperCase();
  const normalized=String(saved?.role||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
  const roleOk=['admin','manager','schoolmanager','systemadmin','مدير','مديرالنظام','مديرالمدرسه'].includes(normalized);
  const active=!!saved&&saved.active!==false&&saved.disabled!==true&&!saved.deletedAt&&!['disabled','deleted','blocked'].includes(String(saved.accountStatus||'').toLowerCase())&&!(Date.parse(String(saved.blockedUntil||''))>Date.now());
  const full=active&&(saved.isFullAdmin===true||String(saved.username||'').toLowerCase()==='admin'||roleOk&&!saved.branchId);
  return !!full&&!before.settings?.branchScoped&&!!schoolId&&(!tenant||tenant===schoolId);
 }
 function historicalPreview558(before,changes,actor){
  const historical=changes.some(c=>c.path?.[0]==='v12'&&c.path?.[1]==='operationLedger'&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='historicalResults452');
  if(!historical)return{};
  // This flag is for the throwaway client preview, NOT the wire or an ACK.
  return {schoolAdmin452:savedSchoolAdmin(before,actor),schoolId452:identity(before).trim().toUpperCase(),serverTime451:new Date().toISOString()};
 }

 // The sync planner sends stock definitions and shared operation usage in separate
 // groups. Prove the usage against the saved school, then run both original checks.
 const inventoryTables=new Set(['inventoryPolicies292','inventoryCategories292','inventoryUnits292','warehousePermissions292','schoolSupplies']);
 const usageChange=c=>c.path[0]==='v12'&&(c.path[1]==='operationCount'||c.path[1]==='schoolLicenseUsage');
 const definitionWitness=c=>c.path[0]==='v12'&&c.path[1]==='operationLedger'&&c.path.length===3&&!c.beforeExists&&c.afterExists&&c.after?.kind==='inventoryManagement292'&&inventoryTables.has(c.after.table);
 function inventoryUsage(before,after,actor){
  const old=before.v12||{},next=after.v12||{},prior=old.schoolLicenseUsage,usage=next.schoolLicenseUsage;
  const count=n=>Number.isSafeInteger(n)&&n>=0;
  const school=identity(before).trim().toUpperCase();
  function reject(){throw Object.assign(Error('عداد عمليات المخزون لا يطابق استهلاك المدرسة المسجّل.'),{table:'v12',field:'operationCount'});}
  if(!count(next.operationCount)||old.operationCount!==undefined&&(!count(old.operationCount)||next.operationCount<old.operationCount))reject();
  if(!usage){
   if(prior||next.operationCount!==0||old.operationCount!==undefined)reject();
   return;
  }
  if(!school||String(usage.schoolId||'').trim().toUpperCase()!==school||
     !count(usage.trialUsed)||!count(usage.licenseUsed)||usage.trialUsed+usage.licenseUsed!==next.operationCount)reject();
  // Catalog definitions are not billable primary records. Only their existing
  // usage total can be mirrored; a new charge belongs to its own business save.
  if(prior&&delta.equal(prior,usage))return;
  // Match the server's zero-usage bootstrap and legacy school binding. Neither
  // can transfer an existing license, rewrite history or consume a trial unit.
  if(!savedSchoolAdmin(before,actor)||old.schoolLicense||next.schoolLicense||next.operationCount!==0||
     usage.version!==undefined&&usage.version!==2||!Array.isArray(usage.history)||usage.history.length||
     Object.keys(usage).some(k=>!['schoolId','licenseId','trialUsed','licenseUsed','history','version','updatedAt'].includes(k)))reject();
  if(prior){
   if(prior.schoolId!=null&&prior.schoolId!==''||usage.schoolId!==school||usage.licenseId!=null&&usage.licenseId!==''||
      !delta.equal({...prior,schoolId:school},usage))reject();
  }else{
   if(usage.licenseId!==undefined&&(typeof usage.licenseId!=='string'||!/^[a-z0-9_-]{0,128}$/i.test(usage.licenseId)))reject();
   if(usage.updatedAt!==undefined&&(typeof usage.updatedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(usage.updatedAt)||
      !Number.isFinite(Date.parse(usage.updatedAt))||new Date(usage.updatedAt).toISOString()!==usage.updatedAt))reject();
  }
 }
 function withUsage(image,source){
  const v12={...image.v12};
  for(const key of ['operationCount','schoolLicenseUsage']){
   if(Object.hasOwn(source.v12||{},key))v12[key]=source.v12[key];else delete v12[key];
  }
  return {...image,v12};
 }
 function checkSave(input,rawBefore,rawAfter){
  const initialLedger=input.changes.find(c=>c.ensureCollection===true&&c.path.length===2&&c.path[0]==='v12'&&c.path[1]==='operationLedger'&&
    c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0);
  const usage=input.changes.filter(usageChange);
  if((!initialLedger&&!usage.length)||!input.changes.some(definitionWitness))return rules.check(input);
  if(usage.length)inventoryUsage(rawBefore,rawAfter,input.actor);
  let before=input.before;
  const corrections=[];
  function checkGroup(after,changes){
   const checked=rules.check({...input,before,after,changes});
   const canonical=checked.canonicalChanges||[];
   before=canonical.length?delta.apply(after,canonical):after;
   corrections.push(...canonical);
  }
  // Older schools can create an empty ledger before appending their first
  // audited definition. A replacement or deletion never qualifies as this step.
  if(initialLedger)checkGroup({...before,v12:{...before.v12,operationLedger:[]}},[initialLedger]);
  const stock=usage.length?withUsage(input.after,before):input.after;
  checkGroup(corrections.length?delta.apply(stock,corrections):stock,input.changes.filter(c=>c!==initialLedger&&!usageChange(c)));
  if(usage.length)checkGroup(withUsage(before,input.after),usage);
  return {canonicalChanges:corrections};
 }

 function assertTransition(before,after,actor,{reason='',previousProof=null,boundaries528=[]}={}){
  if(!before||!after||actor?.id==null||String(actor.id)==='')throw Object.assign(Error('تعذر التحقق من حساب العملية ومساحة المدرسة قبل الحفظ.'),{code:'LOCAL_VALIDATION_CONTEXT_REQUIRED'});
  const rawChanges=delta.diff(before,after),previous=compatible(previousProof,before);
  if(!rawChanges.length)return{ok:true,count:0,proof:previous?previousProof:issue(after,after)};
  try{
   // A wizard can seal earlier unsent changes and its own action in the same
   // disk write. Check those immutable before/after boundaries in order, just
   // as the server will, instead of treating several actions as one year event.
   if(boundaries528.length){
    let image=before,proof=previousProof;
    for(const group of boundaries528){let next;try{next=delta.apply(image,group);}catch(error){if(error.code==='OPERATION_CONFLICT')continue;throw error;}
     if(!delta.diff(image,next).length)continue;
     const checked=assertTransition(image,next,actor,{reason,previousProof:proof});image=next;proof=checked.proof;
    }
    const checked=assertTransition(image,after,actor,{reason,previousProof:proof});return{...checked,count:rawChanges.length};
   }
   // Sync batches administrative decisions separately from the save wrapper's audit.
   // Check both transitions before confirming the single local write.
   const decisionSave=rawChanges.some(c=>c.path[0]==='yearTransitions'&&String(c.path[1]?.id||'').startsWith('ADM688:'));
   if(decisionSave){
    const business=rawChanges.filter(c=>c.path[0]!=='v6AuditLog'&&!(c.path[0]==='v12'&&c.path[1]==='auditChain'));
    if(business.length!==rawChanges.length){
     const decisionImage=delta.apply(before,business);
     const decision=assertTransition(before,decisionImage,actor,{reason,previousProof});
     const audited=assertTransition(decisionImage,after,actor,{reason,previousProof:decision.proof});
     return {...audited,count:rawChanges.length};
    }
   }
   // The server compares the business delta, not device preferences, passwords
   // cached by the host, outbox status or local save clocks. Keep that exact view.
   // Before a network ACK, server-derived values (e.g. event.serverAt) exist
   // only in this private checked projection. Applying them to both images
   // prevents an unchanged absent value from becoming a fictitious deletion.
   const checkedBefore=previous?previous.canonical:before;
   const projected=previous?corrections(previousProof,after):after;
   const changes=delta.diff(checkedBefore,projected),checkedAfter=delta.apply(checkedBefore,changes);
   const result=checkSave({before:checkedBefore,after:checkedAfter,actor:clone(actor),changes,compactValidation350:true,operationId:'LOCAL-PREFLIGHT512',...historicalPreview558(checkedBefore,changes,actor)},before,after);
   const canonical=result.canonicalChanges?.length?delta.apply(checkedAfter,result.canonicalChanges):checkedAfter;
   return{ok:true,count:rawChanges.length,proof:issue(after,canonical,true)};
  }catch(error){
   const rejected=Error(String(error?.message||'بيانات العملية غير مكتملة.'));
   rejected.code=error?.code==='LOCAL_VALIDATION_TIMEOUT'?error.code:'LOCAL_BUSINESS_RULE_REJECTED';
   rejected.reason=String(reason||'');rejected.localValidation512=true;for(const key of ['table','recordId','field'])if(typeof error?.[key]==='string')rejected[key]=error[key];
   throw rejected;
  }
 }
 // These helpers retain only already-checked derivations. They never accept a
 // live UI snapshot or an unverified server response as proof of a user edit.
 return Object.freeze({assertTransition,withAuthoritativeFields:(proof,raw,remote)=>corrections(proof,raw,remote),rebaseProof:(proof,raw)=>issue(raw,corrections(proof,raw)),compatible:(proof,before)=>!!compatible(proof,before)});
}
return{create};
});
