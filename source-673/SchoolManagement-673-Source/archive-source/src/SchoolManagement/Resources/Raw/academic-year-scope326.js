/* Scope definitions, never historical transactions, to the selected school year. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolAcademicYearScope326=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const text=x=>String(x??''),same=(a,b)=>text(a)!==''&&text(a)===text(b);
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[];
const live=x=>x&&x.active!==false&&!x.deletedAt&&!x.cancelledAt&&!['merged','deleted','cancelled','excluded'].includes(x.status);
const yearOf=x=>x?.yearId||x?.academicYearId||'';
const normalize=x=>text(x).normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/\s+/g,' ').trim();
function current(d){return d?.settings?.academicYearId||rows(d,'years').find(y=>y.active)?.id||'';}
function classes(d,yearId=current(d),includeInactive=false){
 const all=rows(d,'classes'),explicit=all.filter(c=>same(yearOf(c),yearId));
 // Untagged legacy definitions are used only before that year has scoped classes.
 const manual=rows(d,'years').some(y=>same(y.id,yearId)&&y.structureMode449==='manual'),selected=manual||explicit.length?explicit:all.filter(c=>!yearOf(c));
 return selected.filter(c=>includeInactive?!c.deletedAt:live(c));
}
function classKey(c,yearId=yearOf(c)){return JSON.stringify([text(yearId),text(c.branchId),text(c.studyTypeId),text(c.gradeLevelId),normalize(c.name||c.title),normalize(c.section),text(c.gender||'mixed')]);}
function supervisors(d,yearId=current(d)){
 const valid=new Set(classes(d,yearId).map(c=>text(c.id))),byUser=new Map();
 for(const item of rows(d?.settings?.attendancePolicy,'supervisors')){
  if(!live(item)||yearOf(item)&&!same(yearOf(item),yearId))continue;
  const ids=[...new Set((item.classIds||[]).map(text))].filter(id=>valid.has(id));
  if(!ids.length||!item.userId)continue;
  const key=text(item.userId),old=byUser.get(key);
  if(old)old.classIds=[...new Set([...old.classIds,...ids])];
  else byUser.set(key,{...item,yearId,classIds:ids});
 }
 return [...byUser.values()];
}
function saveSupervisors(d,selected,yearId=current(d)){
 const valid=new Set(classes(d,yearId).map(c=>text(c.id))),byUser=new Map();
 for(const item of selected){
  if(!item.userId||!(item.classIds||[]).length)throw Error('حدد حساب المشرف وفصوله.');
  const ids=[...new Set(item.classIds.map(text))];
  if(ids.some(id=>!valid.has(id)))throw Error('تكليف المشرف يحتوي فصلاً من سنة أخرى أو فصلاً غير فعال.');
  const key=text(item.userId);if(byUser.has(key))throw Error('يوجد تكليف مكرر للحساب في السنة الحالية.');
  byUser.set(key,{...item,yearId,classIds:ids});
 }
 // Preserve old years. Split legacy cross-year records rather than reassigning them.
 const kept=[];
 for(const old of rows(d?.settings?.attendancePolicy,'supervisors')){
  if(yearOf(old)){if(!same(yearOf(old),yearId))kept.push(old);continue;}
  const remaining=(old.classIds||[]).filter(id=>!valid.has(text(id)));
  if(remaining.length)kept.push({...old,classIds:remaining});
 }
 return [...kept,...byUser.values()];
}
function floorAssignments(d,yearId=current(d)){
 const valid=new Set(classes(d,yearId,true).map(c=>text(c.id)));
 return rows(d,'floorAssignments').filter(x=>!x.deletedAt&&(yearOf(x)?same(yearOf(x),yearId):(x.classIds||[]).some(id=>valid.has(text(id)))));
}
function copyAssignments(d,fromYear,toYear,classMap){
 let attendanceAdded=0,floorsAdded=0;
 const mapped=ids=>[...new Set((ids||[]).map(id=>classMap.get(text(id))?.id).filter(x=>x!=null).map(text))];
 const all=rows(d.settings?.attendancePolicy,'supervisors');
 const targetUsers=new Set(supervisors(d,toYear.id).map(x=>text(x.userId)));
 for(const source of supervisors(d,fromYear.id)){
  const ids=mapped(source.classIds);if(!ids.length||targetUsers.has(text(source.userId)))continue;
  d.settings=d.settings||{};d.settings.attendancePolicy=d.settings.attendancePolicy||{};d.settings.attendancePolicy.supervisors=all;
  all.push({...JSON.parse(JSON.stringify(source)),yearId:toYear.id,classIds:ids,copiedFromYearId:fromYear.id});
  targetUsers.add(text(source.userId));attendanceAdded++;
 }
 const floors=rows(d,'floorAssignments');
 const key=x=>JSON.stringify([text(x.branchId),normalize(x.floor)]);
 const target=new Set(floorAssignments(d,toYear.id).filter(live).map(key));
 for(const source of floorAssignments(d,fromYear.id).filter(live)){
  const ids=mapped(source.classIds);if(!ids.length||target.has(key(source)))continue;
  const identity='FLOOR-Y'+encodeURIComponent(text(toYear.id))+'-'+encodeURIComponent(text(source.id));
  if(floors.some(x=>same(x.id,identity)))continue; // A disabled copy must not be resurrected.
  d.floorAssignments=floors;
  floors.push({...JSON.parse(JSON.stringify(source)),id:identity,yearId:toYear.id,academicYearId:toYear.id,classIds:ids,copiedFromYearId:fromYear.id,copiedFromAssignmentId:source.id,createdAt:new Date().toISOString()});
  target.add(key(source));floorsAdded++;
 }
 let responsibilitiesAdded=0;
 for(const table of ['classResponsibilities','classResponsibilityReviewers']){
  const existing=d.settings?.[table];if(!existing||typeof existing!=='object')continue;
  for(const [sourceId,target]of classMap){if(!existing[sourceId]||existing[text(target.id)])continue;
   existing[text(target.id)]=JSON.parse(JSON.stringify(existing[sourceId]));responsibilitiesAdded++;
  }
 }
 return {attendanceSupervisorsAdded:attendanceAdded,floorSupervisorsAdded:floorsAdded,classResponsibilitiesAdded:responsibilitiesAdded};
}
return {current,yearOf,normalize,live,classes,classKey,supervisors,saveSupervisors,floorAssignments,copyAssignments};
});
