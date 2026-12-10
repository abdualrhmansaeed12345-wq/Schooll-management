(function(w){
'use strict';
const NAME='school.portal.proofs.v1',STORE='proofs';let opened;
function database(){
 if(!w.indexedDB)return Promise.reject(Error('هذا الجهاز لا يدعم حفظ إثبات الحوالة دون اتصال. حدّث التطبيق ثم أعد المحاولة.'));
 if(!opened)opened=new Promise((resolve,reject)=>{
  const request=w.indexedDB.open(NAME,1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE)};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(Error('تعذر فتح مخزن مرفقات الحوالات على الجهاز.'));
 });
 return opened;
}
async function put(key,value){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,key);tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(Error('تعذر حفظ إثبات الحوالة على الجهاز.'));tx.onabort=()=>reject(Error('أُلغي حفظ إثبات الحوالة على الجهاز.'));});}
async function get(key){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).get(key);request.onsuccess=()=>resolve(request.result||'');request.onerror=()=>reject(Error('تعذر قراءة إثبات الحوالة من الجهاز.'));});}
async function remove(key){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(key);tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(Error('تعذر تنظيف إثبات الحوالة المؤكد.'));});}
async function enqueue(type,payload){
 const stored=[],compact={...payload},databaseBefore=w.db,actorBefore=w.currentUser,epoch=w.__workspaceEpoch,schoolBefore=w.db?.settings?.schoolCode;
 const current=()=>w.db===databaseBefore&&w.currentUser===actorBefore&&w.__workspaceEpoch===epoch&&w.db?.settings?.schoolCode===schoolBefore;
 try{
  if(payload?.proofData){
   const key='PENDING-'+String(payload.requestId||'');
   if(!/^PENDING-[A-Za-z0-9_-]{12,120}$/.test(key))throw Error('معرف الطلب غير صالح لحفظ المرفق.');
   await put(key,payload.proofData);stored.push(key);compact.proofStorageKey=key;delete compact.proofData;
  }
  if(Array.isArray(payload?.attachments)){
   compact.attachments=[];compact.attachmentStorageKeys=[];
   for(let i=0;i<payload.attachments.length;i++){
    const item=payload.attachments[i];if(!item.proofData){compact.attachments.push(item);continue}
    const key='DATA-'+String(payload.id||payload.requestId||'')+'-'+i;
    if(!/^DATA-[A-Za-z0-9_-]{5,120}-[0-4]$/.test(key))throw Error('معرف الطلب غير صالح لحفظ الوثيقة.');
    await put(key,item.proofData);stored.push(key);
    const metadata={...item};delete metadata.proofData;compact.attachments.push(metadata);compact.attachmentStorageKeys.push({index:i,key});
   }
  }
  if(!current())throw Error('تغير المستخدم أو المدرسة أثناء حفظ المرفقات؛ أعد تقديم الطلب من الحساب الصحيح.');
  return w.SchoolPortal.enqueue(type,compact);
 }catch(error){for(const key of stored)try{await remove(key)}catch(_){}throw error}
}
async function hydrate(operations){return Promise.all(operations.map(async op=>{
 const payload={...op.payload},key=payload.proofStorageKey;
 if(key){const proofData=await get(key);if(!proofData)throw Error('إثبات حوالة معلقة غير موجود على هذا الجهاز.');payload.proofData=proofData;delete payload.proofStorageKey;}
 if(Array.isArray(payload.attachmentStorageKeys)){
  payload.attachments=(payload.attachments||[]).map(x=>({...x}));
  for(const ref of payload.attachmentStorageKeys){const data=await get(ref.key);if(!data)throw Error('وثيقة طلب تعديل البيانات غير موجودة على هذا الجهاز.');payload.attachments[ref.index].proofData=data}
  delete payload.attachmentStorageKeys;
 }
 return {...op,payload};
}));}
async function cleanup(operations){for(const op of operations){
 const keys=[op.payload?.proofStorageKey,...(op.payload?.attachmentStorageKeys||[]).map(x=>x.key)].filter(Boolean);
 for(const key of keys)try{await remove(key)}catch(_){}
}}
async function hydrateSettled(operations){
 const results=await Promise.all(operations.map(async op=>{try{return {operation:(await hydrate([op]))[0]};}catch(error){return {id:op.id,message:String(error.message||error)};}}));
 return {operations:results.filter(x=>x.operation).map(x=>x.operation),blocked:results.filter(x=>!x.operation)};
}
// A native backup reads one referenced proof at a time. No database copy or
// account-wide IndexedDB scan is performed on the UI thread.
const backupReads406=new Map();
function backupCurrent406(item){return item&&item.database===w.db&&item.actor===w.currentUser&&item.epoch===w.__workspaceEpoch&&item.school===w.db?.settings?.schoolCode&&w.SchoolWorkspaceCore?.admin(w.currentUser)===true;}
function endBackupRead406(id){const item=backupReads406.get(id);if(item)clearTimeout(item.timer);backupReads406.delete(id);}
function beginBackupRead406(id,key){
 if(!w.SchoolWorkspaceCore?.admin(w.currentUser)||!/^BACKUP-[a-f0-9]{32}$/.test(id)||!(/^(PENDING-[A-Za-z0-9_-]{12,120}|DATA-[A-Za-z0-9_-]{5,120}-[0-4])$/).test(key))throw Error('طلب قراءة مرفق النسخة غير مسموح.');
 if(backupReads406.size>=2||backupReads406.has(id))throw Error('توجد قراءة مرفق قيد التنفيذ.');
 const item={database:w.db,actor:w.currentUser,epoch:w.__workspaceEpoch,school:w.db?.settings?.schoolCode,status:'pending',data:'',error:''};
 item.timer=setTimeout(()=>endBackupRead406(id),60000);backupReads406.set(id,item);
 get(key).then(data=>{if(backupReads406.get(id)!==item)return;if(!backupCurrent406(item))throw Error('تغيرت جلسة النسخ الاحتياطي.');if(!data||typeof data!=='string'||data.length>14*1024*1024)throw Error('مرفق محلي مفقود أو يتجاوز حد القراءة.');item.data=data;item.status='ready';}).catch(error=>{if(backupReads406.get(id)===item){item.data='';item.error=String(error.message||error);item.status='error';}});
 return true;
}
function backupState406(id){const item=backupReads406.get(id);return JSON.stringify(!backupCurrent406(item)?{status:'error',error:'تغيرت جلسة النسخ الاحتياطي.'}:{status:item.status,error:item.error});}
function backupData406(id){const item=backupReads406.get(id);if(!backupCurrent406(item)||item.status!=='ready')throw Error('لم يكتمل مرفق النسخة.');return item.data;}
w.SchoolPortalProofStore276={enqueue,hydrate,hydrateSettled,cleanup,get,put,remove,beginBackupRead406,backupState406,backupData406,endBackupRead406};
})(window);
