/* Native, document-scoped media views. Stored bytes remain authoritative. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolLazyMedia723=api;})(typeof window==='undefined'?globalThis:window,function(root){
'use strict';
const fields=new WeakMap(),pendingHashes=new Map();let workerConfig=null,serial=0;
const nativeHashes730=new Map(),nativeHashLimit730=8,nativeHashBytes730=32*1024*1024;
let textProofs724=null;
const proofEntries724=131072,proofBytes724=32*1024*1024,proofBatch724=512;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const error=message=>Object.assign(Error(message||'تعذرت قراءة مرفق المدرسة المحفوظ؛ لم تُحذف بياناته.'),{code:'LOCAL_MEDIA_UNAVAILABLE723'});
function marker(value){return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===2&&typeof value.$schoolLazyBlob723==='string'&&/^[a-f0-9]{64}$/.test(value.$schoolLazyBlob723)&&Number.isSafeInteger(value.bytes)&&value.bytes>=0;}
function config(){return workerConfig||{enabled:root.__schoolLazyBlobs723===true,generation:String(root.__schoolUiGeneration313||''),url:String(root.__schoolLazyBlobUrl723||''),signatureUrl:root.__schoolLazySignatureUrl723===undefined?'':root.__schoolLazySignatureUrl723,records725:root.__schoolLazyRecords725===true,canonical:root.__schoolLazyCanonical725===true,pageUrl:String(root.__schoolLazyPageUrl725||'')};}
function enabled(){const c=config();return c.enabled===true&&!!c.generation;}
function assertCurrent(generation){const c=config();if(!enabled()||generation!==c.generation)throw error('تغيرت مساحة المدرسة أثناء قراءة المرفقات. افتح المدرسة المطلوبة وأعد المحاولة.');return c;}
function configure(c){if(root.document)throw error('لا يمكن تغيير وصف مساحة المدرسة من عارض الواجهة.');if(!c||c.enabled!==true||typeof c.generation!=='string'||!c.generation||typeof c.url!=='string')throw error();workerConfig=Object.freeze({...c});if(c.records725===true)root.SchoolLazyRecords725?.configure({enabled:true,generation:c.generation,pageUrl:c.pageUrl,canonical:c.canonical===true});}
function utf8Length(text){let bytes=0;for(let i=0;i<text.length;i++){const code=text.charCodeAt(i);if(code<128)bytes++;else if(code<2048)bytes+=2;else if(code>=0xd800&&code<=0xdbff&&i+1<text.length&&text.charCodeAt(i+1)>=0xdc00&&text.charCodeAt(i+1)<=0xdfff){bytes+=4;i++;}else bytes+=3;}return bytes;}
function read(ref,generation){
 const c=assertCurrent(generation);let text;
 if(root.document){if(typeof root.SchoolAppHost?.readBlob723!=='function')throw error();root.SchoolLazyRecords725?.observeReadSite730?.('blob');text=root.SchoolAppHost.readBlob723(generation,ref.$schoolLazyBlob723);}
 else{if(!c.url||typeof root.XMLHttpRequest!=='function')throw error();const request=new root.XMLHttpRequest();request.open('GET',c.url+(c.url.includes('?')?'&':'?')+'generation='+encodeURIComponent(generation)+'&sha='+ref.$schoolLazyBlob723,false);request.send();if(request.status!==200)throw error();text=request.responseText;}
 if(typeof text!=='string'||utf8Length(text)!==ref.bytes)throw error();return text;
}
// These summaries come only from the native reader that verified each body SHA.
// They never enter a school snapshot, a media marker, or an exported document.
function textProofState724(){
 const c=config();if(!enabled()||c.signatureUrl===undefined||c.signatureUrl==='')return null;assertCurrent(c.generation);if(typeof c.signatureUrl!=='string')throw error('عنوان بصمات المرفقات المحلية غير صالح.');
 if(textProofs724?.generation===c.generation&&textProofs724.sourceUrl===c.signatureUrl)return textProofs724;
 let address;try{address=new URL(c.signatureUrl);}catch{throw error('تعذر التحقق من عنوان بصمات المرفقات المحلية.');}
 const staged=address.pathname==='/__school_bootstrap_signatures724',keys=[...address.searchParams.keys()];
 if(address.origin!=='https://school.local'||address.username||address.password||address.hash||
    !(address.pathname==='/__school_blob_signatures723'&&keys.length===0||staged&&keys.length===1&&keys[0]==='token'&&/^[a-f0-9]{64}$/.test(address.searchParams.get('token')||'')))throw error('تعذر التحقق من عنوان بصمات المرفقات المحلية.');
 if(!textProofs724||textProofs724.generation!==c.generation||textProofs724.url!==address.href)
  textProofs724={generation:c.generation,sourceUrl:c.signatureUrl,url:address.href,after:0,total:null,complete:false,bytes:0,values:new Map(),loading:null};
 return textProofs724;
}
function assertProofState724(state){assertCurrent(state.generation);if(textProofState724()!==state)throw error('تغيرت جلسة التحقق من المرفقات.');}
function acceptTextProofBatch724(state,batch){
 if(!batch||typeof batch!=='object'||Array.isArray(batch)||batch.version!==1||batch.generation!==state.generation||batch.after!==state.after||
    !Number.isSafeInteger(batch.total)||batch.total<0||batch.total>proofEntries724||state.total!==null&&batch.total!==state.total||
    !Array.isArray(batch.items)||batch.items.length>proofBatch724||!Number.isSafeInteger(batch.next)||batch.next!==state.after+batch.items.length||batch.next>batch.total||
    typeof batch.complete!=='boolean'||batch.complete!==(batch.next===batch.total)||!batch.complete&&batch.items.length===0)throw error('لم تطابق دفعة بصمات المرفقات مساحتها الموثقة.');
 const entries=[],seen=new Set();let retained=state.bytes;
 for(const item of batch.items){
  if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.sha!=='string'||!/^[a-f0-9]{64}$/.test(item.sha)||seen.has(item.sha)||state.values.has(item.sha)||
     !Number.isSafeInteger(item.bytes)||item.bytes<0||item.bytes>2147483647||typeof item.signature!=='string'||!/^@binary:\d{1,10}:\d{1,10}:\d{1,10}$/.test(item.signature)||
     !Array.isArray(item.fingerprint)||item.fingerprint.length!==3)throw error('بصمة المرفق المحلي غير صالحة.');
  const parts=item.signature.slice(8).split(':'),values=parts.map(Number),[units,fnv,djb]=values,fp=item.fingerprint;
  if(values.some((value,index)=>!Number.isSafeInteger(value)||value<0||String(value)!==parts[index])||units>item.bytes||item.bytes>units*3||fnv>4294967295||djb>4294967295||
     fp.some(value=>!Number.isSafeInteger(value)||value<0||value>4294967295)||fp[0]!==units||fp[1]!==fnv||
     units===0&&(item.bytes!==0||fnv!==2166136261||djb!==5381||fp[2]!==2654435769))throw error('لم تطابق بصمة المرفق طول النص الأصلي.');
  retained+=2*(item.sha.length+item.signature.length)+32;if(retained>proofBytes724)throw error('تجاوزت بصمات المرفقات سعة التحقق المحلي.');
  seen.add(item.sha);entries.push(Object.freeze({sha:item.sha,bytes:item.bytes,signature:item.signature,fingerprint:Object.freeze(fp.slice())}));
 }
 assertProofState724(state);for(const item of entries)state.values.set(item.sha,item);
 state.after=batch.next;state.total=batch.total;state.complete=batch.complete;state.bytes=retained;
}
function readTextProofBatch724(state){
 assertProofState724(state);let text;
 if(root.document&&typeof root.SchoolAppHost?.textProofBatch724==='function')text=root.SchoolAppHost.textProofBatch724(state.generation,state.after,proofBatch724);
 else{
  if(typeof root.XMLHttpRequest!=='function')throw error('قارئ بصمات المرفقات المحلية غير متاح.');
  const address=new URL(state.url);address.searchParams.set('generation',state.generation);address.searchParams.set('after',String(state.after));address.searchParams.set('count',String(proofBatch724));
  const request=new root.XMLHttpRequest();request.open('GET',address.href,false);request.send();if(request.status!==200)throw error('تعذر قراءة بصمات المرفقات المحلية.');text=request.responseText;
 }
 assertProofState724(state);if(typeof text!=='string'||text.length===0||text.length>256*1024||utf8Length(text)>256*1024)throw error('دفعة بصمات المرفقات المحلية غير صالحة.');
 let batch;try{batch=JSON.parse(text);}catch{throw error('تعذر فك بصمات المرفقات المحلية.');}acceptTextProofBatch724(state,batch);
 return {generation:state.generation,count:state.after,total:state.total};
}
async function preloadTextProofs724(onProgress){
 const state=textProofState724();if(!state)return false;if(state.loading)return state.loading;
 const run=(async()=>{while(!state.complete){const before=state.after,progress=readTextProofBatch724(state);if(progress.count>before)onProgress?.(progress);if(!state.complete)await new Promise(resolve=>setTimeout(resolve,0));}assertProofState724(state);return true;})();
 state.loading=run;try{return await run;}finally{if(state.loading===run)state.loading=null;}
}
function textProof724(object,key){
 const ref=reference(object,key);if(!ref)return null;assertCurrent(ref.generation);
 const state=textProofState724();if(!state)return null;
 while(!state.complete&&!state.values.has(ref.marker.$schoolLazyBlob723))readTextProofBatch724(state);
 assertProofState724(state);const value=state.values.get(ref.marker.$schoolLazyBlob723);
 if(value&&value.bytes!==ref.marker.bytes)throw error('لم تطابق بصمة المرفق حجمه المحفوظ.');return value||null;
}
function reference(object,key){if(root.SchoolLazyRecords725?.isObject(object))return root.SchoolLazyRecords725.mediaReference(object,key);const state=fields.get(object)?.get(String(key)),descriptor=state&&Object.getOwnPropertyDescriptor(object,key);return state&&descriptor?.get===state.get&&state.scope.every(identity=>own(identity.object,identity.key)&&identity.object[identity.key]===identity.value)?state:null;}
function install(object,key,ref,generation,scope=[]){
 const value=Object.freeze({$schoolLazyBlob723:ref.$schoolLazyBlob723,bytes:ref.bytes});
 const state={marker:value,generation,scope,get:()=>read(value,generation)};
 let values=fields.get(object);if(!values){values=new Map();fields.set(object,values);}values.set(String(key),state);
 Object.defineProperty(object,key,{enumerable:true,configurable:true,get:state.get,set(next){values.delete(String(key));Object.defineProperty(this,key,{value:next,writable:true,enumerable:true,configurable:true});}});
}
function hydrate(value){
 const generation=config().generation,seen=new WeakSet();
 function walk(object,depth,parents=[]){if(!object||typeof object!=='object')return;if(root.SchoolLazyRecords725?.isArray(object)||root.SchoolLazyRecords725?.isObject(object))return;if(depth>256)throw error('تجاوز تداخل بيانات المرفقات الحد المسموح.');if(seen.has(object))return;seen.add(object);const scope=parents.concat(['id','Id','operationId','OperationId'].filter(key=>own(object,key)).map(key=>({object,key,value:object[key]})));
  for(const key of Object.keys(object)){if(reference(object,key))continue;const next=object[key];if(next&&typeof next==='object'&&own(next,'$schoolLazyArray725')){if(!root.SchoolLazyRecords725?.isMarker(next))throw error('تعذر التحقق من وصف سجلات المدرسة.');object[key]=root.SchoolLazyRecords725.fromMarker(next,generation);}else if(marker(next)){assertCurrent(generation);install(object,key,next,generation,scope);}else walk(next,depth+1,scope);}
 }
 walk(value,0);return value;
}
// Worker replies are assembled in bounded packets. Restoring their media views
// must also yield; a final synchronous walk can otherwise block the UI again.
async function hydrateAsync(value,yieldFn,stillCurrent){
 const generation=config().generation,seen=new WeakSet(),stack=[{object:value,depth:0,parents:[]}];
 const current=()=>{assertCurrent(generation);if(typeof stillCurrent==='function'&&stillCurrent()===false)throw error('تغيرت مساحة المدرسة أثناء تجهيز النتيجة المحلية.');};
 while(stack.length){current();const started=Date.now();let steps=0;
  while(stack.length&&++steps<=4096&&Date.now()-started<4){
   const item=stack[stack.length-1],object=item.object;
   if(!item.keys){
    if(!object||typeof object!=='object'||root.SchoolLazyRecords725?.isArray(object)||root.SchoolLazyRecords725?.isObject(object)){stack.pop();continue;}
    if(item.depth>256)throw error('تجاوز تداخل بيانات المرفقات الحد المسموح.');
    if(seen.has(object)){stack.pop();continue;}seen.add(object);
    item.scope=item.parents.concat(['id','Id','operationId','OperationId'].filter(key=>own(object,key)).map(key=>({object,key,value:object[key]})));
    item.keys=Object.keys(object);item.next=0;
   }
   if(item.next>=item.keys.length){stack.pop();continue;}
   const key=item.keys[item.next++];if(reference(object,key))continue;const next=object[key];
   if(next&&typeof next==='object'&&own(next,'$schoolLazyArray725')){
    if(!root.SchoolLazyRecords725?.isMarker(next))throw error('تعذر التحقق من وصف سجلات المدرسة.');
    object[key]=root.SchoolLazyRecords725.fromMarker(next,generation);
   }else if(marker(next)){assertCurrent(generation);install(object,key,next,generation,item.scope);}
   else if(next&&typeof next==='object')stack.push({object:next,depth:item.depth+1,parents:item.scope});
  }
  if(stack.length)await (yieldFn?yieldFn():new Promise(resolve=>setTimeout(resolve,0)));
 }
 current();return value;
}
function project(value){
 const active=new WeakSet();
 function walk(v,depth){if(!v||typeof v!=='object')return v;if(depth>256||active.has(v))throw error('تحتاج بيانات المرفقات إلى بنية JSON صحيحة.');if(v instanceof Date)return v.toJSON();active.add(v);
  if(root.SchoolLazyRecords725?.isArray(v)){const result=root.SchoolLazyRecords725.projectArray(v,next=>walk(next,depth+1));active.delete(v);return result;}
  const result=Array.isArray(v)?new Array(v.length):{};
  for(const key of Object.keys(v)){const state=reference(v,key);if(state){assertCurrent(state.generation);Object.defineProperty(result,key,{value:state.marker,enumerable:true,writable:true,configurable:true});}
   else Object.defineProperty(result,key,{value:walk(v[key],depth+1),enumerable:true,writable:true,configurable:true});}
  active.delete(v);return result;
 }
 return walk(value,0);
}
function clone725(value,json){
 const active=new WeakSet(),records=root.SchoolLazyRecords725;
 function walk(v,depth=0,arraySlot=false){
  if(v===undefined||typeof v==='function'||typeof v==='symbol')return json&&arraySlot?null:v;
  if(typeof v==='number'&&!Number.isFinite(v))return json?null:v;
  if(!v||typeof v!=='object')return v;if(depth>256||active.has(v))throw error('تحتاج بيانات المدرسة إلى بنية JSON صحيحة.');
  if(v instanceof Date)return v.toJSON();active.add(v);
  if(records?.isArray(v)||records?.isObject(v)){const out=records.clone(v,next=>walk(next,depth+1));active.delete(v);return out;}
  const out=Array.isArray(v)?new Array(v.length):{};
  for(const key of Object.keys(v)){if(copyField(out,v,key))continue;const next=walk(v[key],depth+1,Array.isArray(v));if(json&&!Array.isArray(v)&&(next===undefined||typeof next==='function'||typeof next==='symbol'))continue;Object.defineProperty(out,key,{value:next,enumerable:true,writable:true,configurable:true});}
  if(json&&Array.isArray(v))for(let i=0;i<v.length;i++)if(!own(out,i))out[i]=null;
  active.delete(v);return out;
 }
 return walk(value);
}
function clone(value){return root.SchoolLazyRecords725?.enabled()?clone725(value,false):hydrate(project(value));}
function cloneJson(value){if(root.SchoolLazyRecords725?.enabled())return clone725(value,true);const text=stringify(value);return text===undefined?undefined:hydrate(JSON.parse(text));}
function field(object,key){const state=reference(object,key);if(state){assertCurrent(state.generation);return state.marker;}return object[key];}
function copyField(target,source,key){const state=reference(source,key);if(!state)return false;assertCurrent(state.generation);install(target,key,state.marker,state.generation,state.scope.map(identity=>identity.object===source?{...identity,object:target}:identity));return true;}
function sameField(a,b,key){const x=reference(a,key),y=reference(b,key);return !!x&&!!y&&x.generation===y.generation&&x.marker.$schoolLazyBlob723===y.marker.$schoolLazyBlob723&&x.marker.bytes===y.marker.bytes;}
function stringify(value){return JSON.stringify(project(value));}
function hasMarkers(json){return typeof json==='string'&&(json.includes('"$schoolLazyBlob723"')||json.includes('"$schoolLazyArray725"'));}
function settleNativeHash730(id,failure,sha){
 const pending=nativeHashes730.get(id);if(!pending)return false;
 nativeHashes730.delete(id);clearTimeout(pending.timer);
 if(failure)pending.reject(failure);else pending.resolve(sha);return true;
}
function cancelNativeHashes730(){for(const id of [...nativeHashes730.keys()])settleNativeHash730(id,error('تغيرت جلسة التحقق من المرفقات.'));}
function acceptNativeHash730(message){
 if(!message||typeof message!=='object'||typeof message.id!=='string')return false;
 const pending=nativeHashes730.get(message.id);if(!pending)return false;
 // A late native result belongs only to its captured document and bridge.
 // It is a content digest, never a storage receipt or an operation ACK.
 try{assertCurrent(pending.generation);if(root.SchoolAppHost!==pending.host)throw error();}
 catch(failure){settleNativeHash730(message.id,failure);return false;}
 if(message.generation!==pending.generation)return false;
 const valid=Object.keys(message).length===4&&message.ok===true&&typeof message.sha==='string'&&/^[a-f0-9]{64}$/.test(message.sha);
 settleNativeHash730(message.id,valid?null:error(),valid?message.sha:undefined);return valid;
}
function nativeHash730(generation,json,host){
 if(nativeHashes730.size>=nativeHashLimit730||json.length>nativeHashBytes730||utf8Length(json)>nativeHashBytes730)throw error('تجاوز طلب التحقق من المرفقات الحد المحلي.');
 const bytes=new Uint8Array(16);root.crypto.getRandomValues(bytes);
 const id='HASH730-'+Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
 if(nativeHashes730.has(id))throw error();
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>settleNativeHash730(id,error('تأخر التحقق من المرفقات المحفوظة.')),120000);
  nativeHashes730.set(id,{generation,host,resolve,reject,timer});
  try{if(host.hashJsonAsync730(generation,id,json)!==true)throw error('تعذر بدء التحقق من المرفقات المحفوظة.');}
  catch(failure){settleNativeHash730(id,failure);}
 });
}
function hashJson(json){
 if(!hasMarkers(json))return null;const c=config();assertCurrent(c.generation);
 if(root.document){
  const host=root.SchoolAppHost;root.SchoolLazyRecords725?.observeReadSite730?.('hash');
  if(typeof host?.hashJsonAsync730==='function')return nativeHash730(c.generation,json,host);
  if(typeof host?.hashJson723!=='function')throw error();const sha=host.hashJson723(c.generation,json);if(typeof sha!=='string'||!/^[a-f0-9]{64}$/.test(sha))throw error();return Promise.resolve(sha);
 }
 const requestId='MEDIA723-'+(++serial);return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pendingHashes.delete(requestId);reject(error('تأخر التحقق من المرفقات المحفوظة.'));},120000);pendingHashes.set(requestId,{resolve,reject,timer});root.postMessage({lazyHash723:requestId,generation:c.generation,json});});
}
function acceptHash(message){if(!message?.lazyHashReply723)return false;const pending=pendingHashes.get(message.lazyHashReply723);if(!pending)return true;pendingHashes.delete(message.lazyHashReply723);clearTimeout(pending.timer);if(message.ok===true&&/^[a-f0-9]{64}$/.test(message.sha||''))pending.resolve(message.sha);else pending.reject(error());return true;}
root.addEventListener?.('pagehide',cancelNativeHashes730);
return {enabled,configure,config,hydrate,hydrateAsync,project,clone,cloneJson,field,reference,copyField,sameField,stringify,hasMarkers,hashJson,acceptHash,acceptNativeHash730,cancelNativeHashes730,preloadTextProofs724,textProof724,isMarker:marker};
});
