/* Provider identity is derived from the selected URL; no credentials or data are rerouted. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSyncProvider412=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const labels={supabase:'Supabase — اتصال مباشر',api:'VPS — ASP.NET API',php:'PHP — استضافة ملف المزامنة'};
const defaults={api:'',php:'',supabase:''};
function error(code,message){return Object.assign(Error(message),{code,retryable:false});}
function parsed(value){const raw=String(value||'').trim().replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'');return new URL(/^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(raw)?raw:'https://'+raw);}
function kind(value){try{const u=parsed(value);if(/\.supabase\.co$/i.test(u.hostname)||/^\/functions\/v1\//.test(u.pathname))return 'supabase';return /\.php$/i.test(u.pathname)?'php':'api';}catch{return 'api';}}
function label(value){return labels[value]||labels[kind(value)];}
function draft(type,current){if(!Object.hasOwn(labels,type))throw error('SYNC_PROVIDER_INVALID','اختر Supabase أو VPS أو PHP.');const exact=String(current||'').trim();if(!exact||Object.values(defaults).includes(exact))return defaults[type];return exact;}
function normalize(value,type,normalizer){
 if(!Object.hasOwn(labels,type))throw error('SYNC_PROVIDER_INVALID','اختر Supabase أو VPS أو PHP.');
 const raw=String(value||'').trim()||defaults[type];
 if(!raw)throw error('SYNC_PROVIDER_URL_REQUIRED','أدخل عنوان خدمة المزامنة الخاصة بمدرستك؛ لا يوجد خادم استضافة افتراضي.');
 let u;try{u=parsed(raw);}catch{return normalizer(raw);}
 if(u.hostname==='supabase.com'||u.hostname==='www.supabase.com')throw error('SYNC_DASHBOARD_URL','هذا رابط لوحة Supabase وليس خدمة المزامنة. استخدم رابط الدالة المنشورة /functions/v1/school-sync.');
 if(type==='supabase'){
  if(u.pathname==='/')u.pathname='/functions/v1/school-sync';
  if(u.pathname.endsWith('/')&&/^\/functions\/v1\/[^/]+\/$/.test(u.pathname))u.pathname=u.pathname.slice(0,-1);
  if(!/^\/functions\/v1\/[A-Za-z0-9][A-Za-z0-9_-]*$/.test(u.pathname)||u.search)throw error('SYNC_PROVIDER_URL_INVALID','رابط Supabase يجب أن يشير إلى دالة المزامنة المنشورة، وليس قاعدة البيانات أو REST أو لوحة التحكم.');
 }else if(type==='api'&&u.pathname==='/')u.pathname='/api/sync';
 const out=normalizer(u.href);
 if(kind(out)!==type)throw error('SYNC_PROVIDER_MISMATCH','نوع الربط لا يطابق الرابط. اختر Supabase للدالة، أو VPS لخدمة API، أو PHP لملف PHP.');
 return out;
}
function assertHealth(endpoint,out){
 if(kind(endpoint)!=='supabase')return true;
 if(!out||out.ok!==true||String(out.status).toUpperCase()!=='READY'||out.storageWritable!==true||out.multiTenant!==true||out.vpsRequired!==false||!/^SUPABASE[-_]/i.test(String(out.apiVersion||'')))
  throw error('SYNC_PROVIDER_NOT_READY','لم تؤكد الدالة أن مزامنة Supabase المباشرة جاهزة. لم يُرسل سجل، ولن يتحول الاتصال إلى VPS أو PHP.');
 return true;
}
// Read-only bounded measurement: avoid stringify/clone of the school just to reject an oversized initial upload.
async function jsonBudget(value,maximum,{yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0)),signal}={}){
 if(!Number.isSafeInteger(maximum)||maximum<1)throw error('SYNC_PROVIDER_LIMIT_INVALID','حد بيانات الموصل غير صالح.');
 let bytes=0,visited=0;const active=new Set(),stack=[{value,depth:0}];
 const charge=n=>{bytes+=n;return bytes<=maximum;};
 function stringBytes(s){let n=2;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c===34||c===92||[8,9,10,12,13].includes(c))n+=2;else if(c<32)n+=6;else if(c<128)n++;else if(c<2048)n+=2;else if(c>=0xD800&&c<=0xDBFF&&i+1<s.length&&s.charCodeAt(i+1)>=0xDC00&&s.charCodeAt(i+1)<=0xDFFF){n+=4;i++;}else if(c>=0xD800&&c<=0xDFFF)n+=6;else n+=3;if(bytes+n>maximum)return n;}return n;}
 while(stack.length){
  if(signal?.aborted)throw error('BOOTSTRAP_CANCELLED','ألغي تجهيز المزامنة؛ البيانات المحلية محفوظة.');
  const item=stack.pop(),v=item.value;if(item.exit){active.delete(v);continue;}if(item.depth>64)throw error('SYNC_PAYLOAD_DEPTH','بنية بيانات المزامنة أعمق من الحد الآمن.');
  if(++visited%1024===0)await yieldTask();
  if(v===null||v===undefined||typeof v==='function'||typeof v==='symbol'){if(!charge(4))break;continue;}
  if(typeof v==='string'){if(!charge(stringBytes(v)))break;continue;}
  if(typeof v==='boolean'||typeof v==='number'){if(!charge(JSON.stringify(v).length))break;continue;}
  if(typeof v!=='object')throw error('SYNC_PAYLOAD_TYPE','نوع قيمة غير مدعوم في بيانات المزامنة.');
  if(active.has(v))throw error('SYNC_PAYLOAD_CYCLE','مرجع دائري في بيانات المزامنة؛ لم تُرسل نسخة غير سليمة.');active.add(v);stack.push({value:v,exit:true});
  if(Array.isArray(v)){if(!charge(2+Math.max(0,v.length-1)))break;for(let i=v.length-1;i>=0;i--)stack.push({value:v[i],depth:item.depth+1});}
  else {const keys=Object.keys(v).filter(k=>v[k]!==undefined&&!['function','symbol'].includes(typeof v[k]));if(!charge(2+Math.max(0,keys.length-1)))break;let over=false;for(const k of keys)if(!charge(stringBytes(k)+1)){over=true;break;}if(over)break;for(let i=keys.length-1;i>=0;i--)stack.push({value:v[keys[i]],depth:item.depth+1});}
 }
 return{bytes,exceeded:bytes>maximum,complete:stack.length===0&&bytes<=maximum,visited};
}
async function preflightRegistration(endpoint,health,database,options){
 if(kind(endpoint)!=='supabase')return true;assertHealth(endpoint,health);
 if(health.existingSchoolImportReady!==true&&['invoices','financialVouchers','payments','bookPurchases','openingBalances'].some(k=>Array.isArray(database?.[k])&&database[k].length))
  throw error('SYNC_MIGRATION_REQUIRED','هذه المدرسة تحتوي مستندات قائمة. خدمة Supabase الحالية تحتاج مسار نقل متحقق، وليس إنشاء مساحة فارغة أو إسقاط الفواتير. بياناتك لم تتغير.');
 const limit=Number(health.maxVerifiedSchoolBytes);if(!Number.isSafeInteger(limit)||limit<1)throw error('SYNC_PROVIDER_LIMIT_UNKNOWN','لم تحدد خدمة Supabase سعة نقل البداية المتحققة. لم يبدأ رفع المدرسة.');
 const measured=await jsonBudget(database,limit,options);if(measured.exceeded)throw error('SYNC_PROVIDER_SIZE_LIMIT','بيانات المدرسة أكبر من حد موصل Supabase المنشور ('+(limit/1048576).toFixed(1)+' ميجابايت). يلزم نقل بالسجلات والصفحات؛ شراء مساحة وحده لا يغيّر هذا الحد. لم تبدأ عملية رفع ناقصة.');return true;
}
return{kind,label,draft,normalize,assertHealth,jsonBudget,preflightRegistration,labels:Object.freeze(labels)};
});