(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolStudentImportGeography528=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const fields=[['countries','countryId','country',''],['governorates','governorateId','governorate','countryId'],['directorates','directorateId','directorate','governorateId'],['uzlas','uzlaId','uzla','directorateId']],rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??''),copy=x=>JSON.parse(JSON.stringify(x));
const norm=x=>String(x??'').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim().toLowerCase();
function equal(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));}
function additions(before,after){return Object.fromEntries(fields.map(([table])=>{const ids=new Set(rows(before,table).map(r=>String(r.id)));return[table,rows(after,table).filter(r=>!ids.has(String(r.id))).map(copy)];}));}
function address(s){return Object.fromEntries(fields.map(([,key])=>[key,s?.[key]??'']));}
function make(before,after,actor){
 const added=additions(before,after);if(!fields.some(([table])=>added[table].length))return null;
 const ids=new Map(fields.map(([table,key])=>[key,new Set(added[table].map(r=>String(r.id)))]));
 const addresses=rows(after,'students').filter(s=>fields.some(([,key])=>ids.get(key).has(String(s[key])))).map(s=>({studentId:s.id,...address(s)}));
 const at=new Date().toISOString();let id='IMPORT-GEO528-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);while(rows(after.v12,'operationLedger').some(r=>same(r.id,id)))id+='x';
 return{id,operationId:id,kind:'studentImportGeography528',version:1,action:'import',table:'students',yearId:before.settings?.academicYearId,userId:actor.id,userName:actor.name||actor.username,at,addresses,added};
}
function validate({before,after,actor,changes=[]}){
 const old=rows(before.v12,'operationLedger'),next=rows(after.v12,'operationLedger');
 const delta730=typeof module==='object'&&module.exports?require('./operation-delta250.js'):globalThis.SchoolDelta250;
 if(delta730?.equal?delta730.equal(old,next):equal(old,next))return new Set();
 const prior=new Map(old.map(r=>[String(r.id),r]));
 for(const row of old.filter(r=>r.kind==='studentImportGeography528'))if(!next.some(n=>same(n.id,row.id)&&equal(n,row)))throw Error('تدقيق عنوان الاستيراد التاريخي ثابت.');
 const fresh=next.filter(r=>r.kind==='studentImportGeography528'&&!prior.has(String(r.id)));if(!fresh.length)return new Set();
 const fail=()=>{throw Error('مواقع الاستيراد تحتاج شاهدًا مطابقًا للطلاب والعناوين الجديدة دون تعديل المواقع السابقة.');};
 const role=String(actor?.role||'').replace(/[\s_-]/g,'').toLowerCase();if(actor?.active===false||actor?.deletedAt||!(actor?.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة'].includes(role))||before.settings?.branchScoped===true||actor?.branchId&&actor.isFullAdmin!==true)fail();
 const year=before.settings?.academicYearId,declared=new Set(),covered=new Set(),expected=additions(before,after),students=new Map(rows(after,'students').map(s=>[String(s.id),s])),oldStudents=new Map(rows(before,'students').map(s=>[String(s.id),s]));
 const y=rows(before,'years').find(y=>same(y.id,year));if(!y||y.closed||y.locked||['closed','archived','مغلق'].includes(y.status)||(before.settings?.closedYearIds||[]).some(id=>same(id,year)))fail();
 for(const a of fresh){
  if(!equal(Object.keys(a).sort(),['id','operationId','kind','version','action','table','yearId','userId','userName','at','addresses','added'].sort())||a.version!==1||a.action!=='import'||a.table!=='students'||!same(a.operationId,a.id)||typeof a.id!=='string'||!/^IMPORT-GEO528-[A-Za-z0-9-]{4,180}$/.test(a.id)||!same(a.yearId,year)||!same(a.userId,actor.id)||a.userName!==(actor.name||actor.username)||!Number.isFinite(Date.parse(a.at))||!Array.isArray(a.addresses)||!a.addresses.length||a.addresses.length>10000||!a.added||!equal(Object.keys(a.added).sort(),fields.map(f=>f[0]).sort()))fail();
  if(changes.filter(c=>c.path?.length===3&&c.path[0]==='v12'&&c.path[1]==='operationLedger'&&same(c.path[2]?.id,a.id)&&c.beforeExists===false&&c.afterExists===true&&equal(c.after,a)).length!==1)fail();
  for(const [table]of fields){if(!Array.isArray(a.added[table]))fail();for(const r of a.added[table]){const k=table+'|'+r.id;if(declared.has(k)||!expected[table].some(n=>equal(n,r)))fail();declared.add(k);}}
  for(const ref of a.addresses){const s=students.get(String(ref.studentId)),b=oldStudents.get(String(ref.studentId));if(!s||!equal(ref,{studentId:s.id,...address(s)})||b&&equal(address(b),address(s))||!rows(after,'enrollments').some(e=>same(e.studentId,s.id)&&same(e.yearId,year)&&same(e.classId,s.classId))||!fields.some(([t,k])=>a.added[t].some(r=>same(r.id,s[k]))))fail();
   for(const [table,key,name,parent]of fields){if(!s[key])continue;const matches=rows(after,table).filter(r=>same(r.id,s[key])),r=matches[0];if(matches.length!==1||r.active===false||parent&&!same(r[parent],s[parent])||norm(r.name)!==norm(s[name]||(table==='countries'?'اليمن':'')))fail();if(a.added[table].some(n=>same(n.id,r.id)))covered.add(table+'|'+r.id);}
  }
 }
 const proven=new Set();for(const [table,, ,parent]of fields){const previous=rows(before,table),list=rows(after,table);if(previous.some((r,i)=>!equal(r,list[i]))||list.length!==previous.length+expected[table].length||new Set(list.map(r=>String(r.id))).size!==list.length)fail();
  for(const r of expected[table]){const k=table+'|'+r.id;if(!declared.has(k)||!covered.has(k)||!Number.isSafeInteger(r.id)||r.id<=0||r.active!==true||typeof r.name!=='string'||!r.name.trim()||r.name!==r.name.trim()||r.name.length>250||!equal(Object.keys(r).sort(),['id','name','active',...(parent?[parent]:[])].sort())||list.filter(n=>norm(n.name)===norm(r.name)&&(!parent||same(n[parent],r[parent]))).length!==1)fail();}
  if(expected[table].length)proven.add(table);
 }
 if(declared.size===0||covered.size!==declared.size)fail();return proven;
}
return{make,validate};
});
