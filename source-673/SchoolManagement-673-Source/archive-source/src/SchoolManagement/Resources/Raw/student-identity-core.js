(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolStudentIdentityCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const text=value=>String(value??'').trim().replace(/\s+/g,' ');
const norm=value=>text(value).normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/\u0640/g,'').replace(/[أإآٱ]/g,'ا').replace(/[ىۍې]/g,'ي').replace(/ة/g,'ه').toLowerCase();
const token=value=>norm(value).replace(/[^\p{L}\p{N}]/gu,'');
const phone=value=>String(value??'').replace(/\D/g,'');
const nameOf=row=>row?.fullName||row?.name||row?.studentName||'';
const birthOf=row=>text(row?.birthDate||row?.dateOfBirth);
const guardianPhoneOf=row=>phone(row?.guardianPhone||row?.parentPhone);
function identityKeys(row){
 const name=norm(nameOf(row)),birth=birthOf(row),guardianPhone=guardianPhoneOf(row);
 const strong=[];
 for(const value of [row?.studentNo,row?.studentNumber,row?.code]){const key=token(value);if(key)strong.push('number:'+key);}
 for(const value of [row?.birthCertificateNo,row?.birthCertificateNumber,row?.certificateNo]){const key=token(value);if(key)strong.push('certificate:'+key);}
 for(const value of [row?.studentNationalId,row?.nationalId,row?.nationalNumber,row?.identityNo]){const key=token(value);if(key)strong.push('national:'+key);}
 return {strong:[...new Set(strong)],nameBirth:name&&birth?'nameBirth:'+name+'|'+birth:'',nameGuardian:name&&guardianPhone?'nameGuardian:'+name+'|'+guardianPhone:'',name:name?'name:'+name:''};
}
function createIndex(students=[]){
 const rows=students,keys=new Map();
 function addKey(key,index){if(!key)return;let set=keys.get(key);if(!set){set=new Set();keys.set(key,set);}set.add(index);}
 function add(row,index=rows.length){if(index===rows.length&&rows[index]!==row)rows.push(row);else rows[index]=row;const k=identityKeys(row);k.strong.forEach(key=>addKey(key,index));addKey(k.nameBirth,index);addKey(k.nameGuardian,index);addKey(k.name,index);return index;}
 students.forEach((row,index)=>{const k=identityKeys(row);k.strong.forEach(key=>addKey(key,index));addKey(k.nameBirth,index);addKey(k.nameGuardian,index);addKey(k.name,index);});
 function entriesFor(wanted,excludeId){const found=new Set();for(const key of wanted){for(const index of keys.get(key)||[]){const row=rows[index];if(row&&String(row.id)!==String(excludeId??''))found.add(index);}}return [...found].map(index=>({index,student:rows[index]}));}
 function result(entries,reason){if(entries.length===1)return {...entries[0],reason,ambiguous:false,matches:entries.map(x=>x.student)};if(entries.length>1)return {student:null,index:-1,reason,ambiguous:true,matches:entries.map(x=>x.student)};return null;}
 function match(candidate,options={}){
  const k=identityKeys(candidate),strong=result(entriesFor(k.strong,options.excludeId),'permanent-id');if(strong)return strong;
  for(const [key,reason]of [[k.nameBirth,'name-birth'],[k.nameGuardian,'name-guardian']]){if(!key)continue;const matched=result(entriesFor([key],options.excludeId),reason);if(matched)return matched;}
  if(options.allowNameOnly!==false&&k.name){const matched=result(entriesFor([k.name],options.excludeId),'name-review');if(matched)return matched;}
  return {student:null,index:-1,reason:'none',ambiguous:false,matches:[]};
 }
 return {rows,keys,add,match};
}
function findExisting(database,candidate,options={}){const students=Array.isArray(database)?database:Array.isArray(database?.students)?database.students:[];return createIndex(students.slice()).match(candidate,options);}
function validEnrollment(row){return !!row&&row.active!==false&&!row.deletedAt&&!row.cancelledAt&&!['cancelled','deleted','excluded','notcopied','ملغى','محذوف','غير منسوخ'].includes(String(row.status||'').toLowerCase());}
// A recorded departure completes an enrollment. It remains historical evidence
// when the same pupil returns, even though it is no longer an active membership.
function historicalEnrollment(row){
 if(validEnrollment(row))return true;
 return !!row && row.active===false && !!row.endedAt && !row.deletedAt && !row.cancelledAt &&
  row.cancelled!==true && ['transferred','transferred_out','withdrawn','منقول','منقول من المدرسة','منسحب'].includes(String(row.status||'').trim().toLowerCase());
}
function yearOrder(database){const years=(database?.years||[]).slice().sort((a,b)=>String(a.start||a.name||a.id||'').localeCompare(String(b.start||b.name||b.id||'')));return new Map(years.map((year,index)=>[String(year.id),index]));}
function selectLatest644(rows,order,beforeYearId=''){
 const beforeRank=beforeYearId!==''?order.get(String(beforeYearId)):undefined;
 const list=rows.filter(row=>String(row.yearId)!==String(beforeYearId||''));
 const eligible=beforeRank==null?list:list.filter(row=>{const rank=order.get(String(row.yearId));return rank==null||rank<beforeRank;});
 return eligible.sort((a,b)=>{const ar=order.get(String(a.yearId)),br=order.get(String(b.yearId));if(ar!=null||br!=null)return (br??-1)-(ar??-1);return String(b.updatedAt||b.createdAt||b.yearId||'').localeCompare(String(a.updatedAt||a.createdAt||a.yearId||''));})[0]||null;
}
function latestEnrollment(database,studentId,beforeYearId=''){
 const order=yearOrder(database),list=(database?.enrollments||[]).filter(row=>historicalEnrollment(row)&&String(row.studentId)===String(studentId));
 return selectLatest644(list,order,beforeYearId);
}
function enrollmentLookup644(database){
 const order=yearOrder(database),byStudent=new Map();
 for(const row of database?.enrollments||[]){if(!historicalEnrollment(row))continue;const key=String(row.studentId);let list=byStudent.get(key);if(!list)byStudent.set(key,list=[]);list.push(row);}
 return {latest:(studentId,beforeYearId='')=>selectLatest644(byStudent.get(String(studentId))||[],order,beforeYearId)};
}
function gapYears(database,lastYearId,currentYearId){const order=yearOrder(database),a=order.get(String(lastYearId)),b=order.get(String(currentYearId));return a==null||b==null?null:Math.max(0,b-a-1);}
return{norm,token,phone,identityKeys,createIndex,findExisting,validEnrollment,latestEnrollment,enrollmentLookup644,gapYears};
});
