/* Verified native record pages. This runtime is opt-in; markers never become wire operations. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolLazyRecords725=api;})(typeof window==='undefined'?globalThis:window,function(root){
'use strict';
const arrays=new WeakMap(),objects=new WeakMap(),proxyState725=Symbol('lazy record state'),hole=Symbol('deleted record slot'),pageSize=128,own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const sha=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const index=key=>typeof key==='string'&&/^(0|[1-9][0-9]*)$/.test(key)&&Number(key)<4294967295?Number(key):null;
const failure=message=>Object.assign(Error(message||'تعذرت قراءة سجلات المدرسة المحفوظة؛ بقيت النسخة الأصلية محفوظة.'),{code:'LOCAL_RECORD_PAGE_UNAVAILABLE725'});
let configured=null,cacheGeneration='',cacheBytes=0,latestPage768=null;
// Keep the existing strict byte ceiling; four tiny pages caused repeated
// synchronous native SQLite reads across independent validation rules.
// Allow a useful window of small pages, never increase the 8 MiB data budget.
const cache=new Map(),maxCacheBytes=8*1024*1024,maxCachePages=256,maxPageBytes=32*1024*1024;
const maxCanonicalBytes=16*1024*1024,maxCanonicalRows=16384;
const maxCanonicalRequest=64*1024,maxCanonicalUpload=32*1024*1024,canonicalChunk=8192;
const canonicalMetrics={windows:0,maximumBytes:0,maximumRows:0,oversizedSingleRows:0,nativeViews:0,nativeBatches:0,nativeRows:0};
// Observe only after a current native ACK. Keep the next preparation visible
// even when its save generation advances; diagnostics grant no save authority.
const readKinds730=new Set(['page','canonical','hash','blob']);
let readAck730=0,readOrdinal730=0,readTotal730=0,readDocument730='',readAt730=0,readDisabled730=false;
const readSites730=new Set(),readCalls730=new Map();
function readClock730(){return root.performance?.now?.()??Date.now();}
function armReadSites730(event){
 try{
  const detail=event?.detail,ack=root.__schoolNativeSaveAck,generation=ack?.generation;
  if(root.__schoolNativeHost!==true||detail?.phase!=='complete'||ack?.ok!==true||ack.current!==true||
     !Number.isSafeInteger(generation)||generation<1||generation<=readAck730||generation!==detail.generation||generation!==root.__schoolNativeSaveGeneration||
     ack.seq!=='flush'&&String(ack.seq)!==String(detail.seq)||root.__schoolNativeSavePending===true||root.__schoolNativeSaveFailed===true||
     typeof root.__schoolUiGeneration313!=='string'||!root.__schoolUiGeneration313)return;
  readAck730=generation;readOrdinal730++;readDocument730=root.__schoolUiGeneration313;readAt730=readClock730();readSites730.clear();readCalls730.clear();
 }catch{readDisabled730=true;}
}
try{root.document?.addEventListener?.('school-native-save-progress',armReadSites730);}catch{readDisabled730=true;}
function observeReadSite730(kind){
 try{
  if(!root.document||root.__schoolNativeHost!==true||readDisabled730||!readAck730||readDocument730!==root.__schoolUiGeneration313||
     !readKinds730.has(kind)||readTotal730>=32||readSites730.size>=8)return;
  const count=Math.min((readCalls730.get(kind)||0)+1,2147483647);readCalls730.set(kind,count);
  // Sample each boundary independently: repeated page reads must not consume
  // the first hash/blob call, or construct a stack on every historical row.
  if(count>16&&(count&(count-1))!==0)return;
  const trace={};if(typeof Error.captureStackTrace==='function')Error.captureStackTrace(trace,observeReadSite730);else trace.stack=new Error().stack;
  const stack=[];
  for(const line of String(trace.stack||'').slice(0,16384).split('\n').slice(1,33)){
   const match=line.match(/^\s*at\s+(?:(.*?)\s+\()?((?:file:\/\/\/android_asset\/|https:\/\/school\.local\/)[^\s)]*?):(\d{1,7}):(\d{1,6})\)?$/);if(!match)continue;
   const location=match[2].split(/[?#]/,1)[0],asset=location.slice(location.lastIndexOf('/')+1)||'index.html';
   if(!/^[a-zA-Z][a-zA-Z0-9_.-]{0,59}\.(?:js|html)$/.test(asset)||/[a-f0-9]{32}/i.test(asset))continue;
   const name=match[1]||'',fn=/^[a-zA-Z_$][a-zA-Z0-9_$.[\] ]{0,39}$/.test(name)&&!/[a-f0-9]{32}/i.test(name)?name:'<anonymous>';
   stack.push(fn+'@'+asset+':'+match[3]+':'+match[4]);if(stack.length===8)break;
  }
  if(!stack.length)return;const key=kind+'|'+stack.join('|');if(readSites730.has(key))return;
  const elapsed=readClock730()-readAt730,at=Number.isFinite(elapsed)?Math.min(2147483647,Math.max(0,Math.round(elapsed))):0;
  const line='LOCAL_READSITE730 '+JSON.stringify({ack:readOrdinal730,kind,at,call:count,stack});if(line.length>1536)return;
  readSites730.add(key);readTotal730++;root.console?.info?.(line);
 }catch{/* Optional diagnostics must never alter native results or errors. */}
}
let canonicalObserver726=null;
function observeCanonicalReads726(notify){
 let pages=0,bytes=0,last=0;
 const listener=(generation,weight)=>{
  pages++;bytes+=weight;
  const now=Date.now();
  if(now-last>=2000){last=now;notify({generation,pages,bytes});}
 };
 canonicalObserver726=listener;
 return ()=>{if(canonicalObserver726===listener)canonicalObserver726=null;};
}
function config(){return configured||{enabled:root.__schoolLazyRecords725===true,generation:String(root.__schoolUiGeneration313||''),pageUrl:String(root.__schoolLazyPageUrl725||''),canonical:root.__schoolLazyCanonical725===true};}
function active725(value){return value.enabled===true&&typeof value.generation==='string'&&value.generation.length>0;}
function enabled(){return active725(config());}
function assertCurrent(generation){const value=config();if(!active725(value)||value.generation!==generation)throw failure('تغيرت مساحة المدرسة أثناء قراءة السجلات. أعد فتح المدرسة المطلوبة.');return value;}
function configure(value){if(root.document)throw failure('لا يمكن تغيير مساحة السجلات من الواجهة.');if(!value||value.enabled!==true||typeof value.generation!=='string'||!value.generation||typeof value.pageUrl!=='string')throw failure();configured=Object.freeze({...value});}
function isMarker(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.$schoolLazyArray725!==1)return false;
 const keys=Object.keys(value),dirty=own(value,'beforeCount')||own(value,'pages');
 if(keys.some(key=>!['$schoolLazyArray725','count','parts','beforeCount','pages'].includes(key))||keys.length!==(dirty?5:3)||!Number.isSafeInteger(value.count)||value.count<0||value.count>10000000||!Array.isArray(value.parts)||value.parts.some(part=>!sha(part)))return false;
 const before=dirty?value.beforeCount:value.count;
 if(!Number.isSafeInteger(before)||before<0||before>10000000||value.parts.length!==Math.ceil(before/pageSize))return false;
 if(dirty){if(!Array.isArray(value.pages)||value.pages.length>Math.ceil(value.count/pageSize))return false;const seen=new Set();for(const page of value.pages){if(!page||typeof page!=='object'||Object.keys(page).length!==2||!Number.isSafeInteger(page.index)||page.index<0||page.index>=Math.ceil(value.count/pageSize)||seen.has(page.index)||!Array.isArray(page.rows)||page.rows.length!==Math.min(pageSize,value.count-page.index*pageSize))return false;seen.add(page.index);}for(let at=Math.ceil(before/pageSize);at<Math.ceil(value.count/pageSize);at++)if(!seen.has(at))return false;}
 return true;
}
function utf8Length(value){return new TextEncoder().encode(value).length;}
function readPageRow(generation,hash,expected,offset){
 const settings=assertCurrent(generation);
 // The latest verified window is already at the front of the LRU. Repeated
 // field reads need neither a new hash key nor another validation of that key.
 if(cacheGeneration===generation&&latestPage768&&latestPage768.hash===hash&&latestPage768.expected===expected&&offset>=latestPage768.start&&offset<latestPage768.start+latestPage768.rows.length)
  return latestPage768.rows[offset-latestPage768.start];
 if(!sha(hash)||!Number.isInteger(expected)||expected<1||expected>pageSize)throw failure();
 if(cacheGeneration!==generation){cache.clear();cacheBytes=0;latestPage768=null;cacheGeneration=generation;}
 const key=hash+':'+expected,prior=cache.get(key);
 if(prior && offset>=prior.start && offset<prior.start+prior.rows.length){
  // Sequential scans touch the same page for every field. Its LRU position is already correct.
  cache.delete(key);cache.set(key,prior);latestPage768=prior;
  return prior.rows[offset-prior.start];
 }
 let text;
 if(typeof settings.readPage==='function')text=settings.readPage(generation,hash);
 else if(root.document&&typeof root.SchoolAppHost?.readPage725==='function'){observeReadSite730('page');text=root.SchoolAppHost.readPage725(generation,hash);}
 else{
  let address;try{address=new URL(settings.pageUrl);}catch{throw failure();}
  if(address.origin!=='https://school.local'||!['/__school_page725','/__school_bootstrap_page725'].includes(address.pathname)||address.username||address.password||address.hash)throw failure();
  address.searchParams.set('generation',generation);address.searchParams.set('sha',hash);
  if(typeof root.XMLHttpRequest!=='function')throw failure();const request=new root.XMLHttpRequest();request.open('GET',address.href,false);request.send();if(request.status!==200)throw failure();text=request.responseText;
 }
 assertCurrent(generation);if(typeof text!=='string'||!text.length||text.length>maxPageBytes)throw failure();let bytes=utf8Length(text);if(bytes>maxPageBytes)throw failure();
 let rows;try{rows=JSON.parse(text);}catch{throw failure();}if(!Array.isArray(rows)||rows.length!==expected)throw failure();
 let start=0;
 if(bytes>maxCacheBytes){
  // Partition raw rows before hydration. Stable windows work in either scroll
  // direction and measuring a row never invokes a lazy document getter.
  bytes=2;let end=0;
  for(;end<rows.length;end++){
   const rowBytes=utf8Length(JSON.stringify(rows[end]));
   if(bytes+rowBytes+(end>start?1:0)>maxCacheBytes){
    if(offset<end)break;
    start=end;bytes=2;
    if(rowBytes+bytes>maxCacheBytes){
     if(end===offset){
      const single=[rows[end]];root.SchoolLazyMedia723?.hydrate?.(single);return single[0];
     }
     start=end+1;continue;
    }
   }
   bytes+=rowBytes+(end>start?1:0);
  }
  rows=rows.slice(start,end);
 }
 root.SchoolLazyMedia723?.hydrate?.(rows);
 if(prior){cache.delete(key);cacheBytes-=prior.bytes;}
 while(cache.size>=maxCachePages||cacheBytes+bytes>maxCacheBytes){
  const first=cache.keys().next().value;cacheBytes-=cache.get(first).bytes;cache.delete(first);
 }
 latestPage768={rows,start,bytes,hash,expected};cache.set(key,latestPage768);cacheBytes+=bytes;
 return rows[offset-start];
}
function jsonCopy(value){if(value===undefined)return undefined;return root.SchoolLazyMedia723?.enabled?.()?root.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value));}
function sourceAt(state,at){
 assertCurrent(state.generation);if(at>=state.beforeCount)return undefined;
 const page=Math.floor(at/pageSize);
 return readPageRow(state.generation,state.parts[page],Math.min(pageSize,state.beforeCount-page*pageSize),at%pageSize);
}
function slot(state,at){if(state.values.has(at))return state.values.get(at);return sourceAt(state,at);}
function sourceObject(state){let value=sourceAt(state.originArray,state.originIndex);for(const key of state.originPath)value=value[key];return value;}
function markChanged(state){const array=state.ownerArray,at=state.ownerIndex;if(!array)return;if(array.sealed)throw TypeError('Cannot modify a sealed record snapshot.');if(at<array.count&&at<array.liveCount&&!array.values.has(at)||array.values.get(at)===state.ownerProxy){array.values.set(at,state.ownerProxy);array.dirty.add(Math.floor(at/pageSize));}}
function objectValue(state,path){let value=state.current===null?sourceObject(state):state.current;for(const key of path){if(value==null||typeof value!=='object')return undefined;value=value[key];}return value;}
function mutable(state){assertCurrent(state.generation);if(state.sealed)throw TypeError('Cannot modify a sealed record snapshot.');if(state.current===null)state.current=jsonCopy(sourceObject(state));markChanged(state);return state.current;}
function mutableParent(state,path){let value=mutable(state);for(const key of path){if(value==null||typeof value!=='object')throw failure('تغير سجل المدرسة أثناء تعديله.');value=value[key];}if(value==null||typeof value!=='object')throw failure();return value;}
function detachChildren(state,path){
 if(!state.proxies)return;const retained=[];
 for(const [key,reference] of state.proxies){const proxy=reference.deref(),metadata=proxy&&objects.get(proxy);if(!metadata){state.proxies.delete(key);continue;}if(metadata.path.length>=path.length&&path.every((key,i)=>metadata.path[i]===key))retained.push([key,reference,metadata]);}
 if(!retained.length)return;const current=objectValue(state,path);if(!current||typeof current!=='object')return;
 const detached={generation:state.generation,current:jsonCopy(current),originArray:null,originIndex:0,originPath:emptyPath,proxies:new Map(),sealed:false,ownerArray:null};
 for(const [key,reference,metadata] of retained){state.proxies.delete(key);metadata.state=detached;metadata.path=metadata.path.slice(path.length);detached.proxies.set(JSON.stringify(metadata.path),reference);}
}
const objectHandlers={
 get(target,key,receiver){const {state,path}=target[proxyState725];assertCurrent(state.generation);const value=objectValue(state,path);if(key===Symbol.toStringTag||key==='toJSON')return undefined;const next=Reflect.get(value,key,receiver);return next&&typeof next==='object'&&!objects.has(next)&&!arrays.has(next)?objectProxy(state,path.concat(String(key)),next):next;},
 set(target,key,value){const {state,path}=target[proxyState725],next=objects.get(value),here=path.concat(String(key));if(next?.state===state&&next.path.length===here.length&&here.every((key,i)=>next.path[i]===key))return true;const parent=mutableParent(state,path);detachChildren(state,here);return Reflect.set(parent,key,value);},
 deleteProperty(target,key){const {state,path}=target[proxyState725],parent=mutableParent(state,path);detachChildren(state,path.concat(String(key)));return Reflect.deleteProperty(parent,key);},
 has(target,key){const {state,path}=target[proxyState725];assertCurrent(state.generation);return key in objectValue(state,path);},
 ownKeys(target){const {state,path}=target[proxyState725];assertCurrent(state.generation);return Reflect.ownKeys(objectValue(state,path));},
 getOwnPropertyDescriptor(target,key){const {state,path,proxy}=target[proxyState725];assertCurrent(state.generation);const value=objectValue(state,path),descriptor=Object.getOwnPropertyDescriptor(value,key);if(!descriptor)return undefined;if(Array.isArray(target)&&key==='length'){target.length=value.length;return Object.getOwnPropertyDescriptor(target,'length');}
  // Object.keys and hasOwnProperty inspect the descriptor. Keep a native
  // media accessor lazy until its value is actually requested. Route explicit
  // access through the proxy to retain generation and copy-on-write checks.
  if(descriptor.get)return {configurable:true,enumerable:descriptor.enumerable,get:()=>proxy[key],set:state.sealed?undefined:next=>{proxy[key]=next;}};
  return {configurable:true,enumerable:descriptor.enumerable,writable:!state.sealed,value:proxy[key]};
 },
 defineProperty(target,key,descriptor){if(!own(descriptor,'value')||descriptor.get||descriptor.set||descriptor.configurable===false)throw failure('تعريف حقل السجل غير متوافق.');const {state,path}=target[proxyState725],parent=mutableParent(state,path);detachChildren(state,path.concat(String(key)));return Reflect.defineProperty(parent,key,{...descriptor,configurable:true});},
 preventExtensions(){throw failure('يجب إغلاق صورة السجلات عبر قارئ السجلات.');},
 setPrototypeOf(){throw failure('لا يمكن تغيير بنية سجل المدرسة.');}
};
const emptyPath=Object.freeze([]);
function objectProxy(state,path=emptyPath,initial=objectValue(state,path)){
 const key=path.length?JSON.stringify(path):null,prior=state.proxies?.get(key)?.deref();if(prior)return prior;
 if(!initial||typeof initial!=='object')return initial;
 const target=Array.isArray(initial)?new Array(initial.length):{},result=new Proxy(target,objectHandlers),metadata={state,path,proxy:result};
 // Only a proxy's private, extensible target holds this slot. All visible
 // keys/descriptors are supplied by the record, including on nested arrays.
 // Avoid a second 1-entry-per-row WeakMap for large historical scans.
 Object.defineProperty(target,proxyState725,{value:metadata,configurable:true});
 objects.set(result,metadata);if(path.length){state.proxies??=new Map();state.proxies.set(key,new WeakRef(result));}return result;
}
function lazyRow(array,at){
 assertCurrent(array.generation);if(array.values.has(at))return array.values.get(at);
 const existing=array.rows.get(at)?.deref();if(existing)return existing;
 const value=sourceAt(array,at);if(value===null||typeof value!=='object')return value;
 const state={generation:array.generation,current:null,originArray:array,originIndex:at,originPath:emptyPath,proxies:null,sealed:array.sealed,ownerArray:array,ownerIndex:at,ownerProxy:null};
 const proxy=objectProxy(state,emptyPath,value);state.ownerProxy=proxy;array.rows.set(at,new WeakRef(proxy));return proxy;
}
function arrayValue(state,at){if(state.values.has(at))return state.values.get(at)===hole?undefined:state.values.get(at);return at<state.count&&at<state.liveCount?lazyRow(state,at):undefined;}
function mutableArray(state){assertCurrent(state.generation);if(state.sealed)throw TypeError('Cannot modify a sealed record snapshot.');}
function fromMarker(marker,generation=config().generation){
 if(!isMarker(marker)||typeof WeakRef!=='function')throw failure('قارئ السجلات المحلي غير متوافق.');assertCurrent(generation);
 const beforeCount=own(marker,'beforeCount')?marker.beforeCount:marker.count;
 const state={generation,beforeCount,liveCount:beforeCount,count:marker.count,parts:marker.parts.slice(),values:new Map(),rows:new Map(),dirty:new Set(),sealed:false};
 for(const page of marker.pages||[]){state.dirty.add(page.index);page.rows.forEach((row,offset)=>state.values.set(page.index*pageSize+offset,row));}
 const target=new Array(state.count);
 const result=new Proxy(target,{
  get(target,key,receiver){assertCurrent(state.generation);const at=index(key);if(at!==null)return arrayValue(state,at);if(key==='length')return state.count;return Reflect.get(target,key,receiver);},
  set(target,key,value){
   mutableArray(state);const at=index(key);
   if(at!==null){state.values.set(at,value);state.rows.delete(at);state.dirty.add(Math.floor(at/pageSize));if(at>=state.count){state.count=at+1;target.length=state.count;}return true;}
   if(key==='length'){if(!Number.isInteger(value)||value<0||value>10000000)throw RangeError('Invalid array length');if(value<state.count){for(let page=Math.floor(value/pageSize);page<Math.ceil(state.count/pageSize);page++)state.dirty.add(page);state.liveCount=Math.min(state.liveCount,value);for(const at of state.values.keys())if(at>=value)state.values.delete(at);for(const at of state.rows.keys())if(at>=value)state.rows.delete(at);}state.count=value;target.length=value;return true;}
   return Reflect.set(target,key,value,target);
  },
  deleteProperty(target,key){mutableArray(state);const at=index(key);if(at!==null){state.values.set(at,hole);state.rows.delete(at);state.dirty.add(Math.floor(at/pageSize));return true;}return Reflect.deleteProperty(target,key);},
  has(target,key){assertCurrent(state.generation);const at=index(key);return at!==null?at<state.count&&(state.values.has(at)?state.values.get(at)!==hole:at<state.liveCount):Reflect.has(target,key);},
  ownKeys(){assertCurrent(state.generation);const keys=[];for(let at=0;at<state.count;at++)if(state.values.has(at)?state.values.get(at)!==hole:at<state.liveCount)keys.push(String(at));return keys.concat(Reflect.ownKeys(target).filter(key=>index(key)===null));},
  getOwnPropertyDescriptor(target,key){assertCurrent(state.generation);const at=index(key);if(at!==null){if(!(at<state.count&&(state.values.has(at)?state.values.get(at)!==hole:at<state.liveCount)))return undefined;return {enumerable:true,configurable:true,writable:!state.sealed,value:arrayValue(state,at)};}return Reflect.getOwnPropertyDescriptor(target,key);},
  defineProperty(target,key,descriptor){const at=index(key);if(at!==null||key==='length'){if(!own(descriptor,'value')||descriptor.get||descriptor.set||descriptor.configurable===false&&key!=='length')throw failure();return Reflect.set(result,key,descriptor.value);}mutableArray(state);return Reflect.defineProperty(target,key,descriptor);},
  preventExtensions(){throw failure('يجب إغلاق صورة السجلات عبر قارئ السجلات.');},
  setPrototypeOf(){throw failure('لا يمكن تغيير بنية سجلات المدرسة.');}
 });
 arrays.set(result,state);return result;
}
function rawAt(value,at){const array=arrays.get(value);if(!array)return value[at];assertCurrent(array.generation);if(at>=array.count)return undefined;if(array.values.has(at)){const next=array.values.get(at);if(next===hole)return undefined;const object=objects.get(next);if(object)assertCurrent(object.state.generation);return object?objectValue(object.state,object.path):next;}return at<array.liveCount?sourceAt(array,at):undefined;}
function scan(value,visit){if(!arrays.has(value)||typeof visit!=='function')return false;for(let at=0;at<value.length;at++)visit(rawAt(value,at),at);return true;}
// Only cache offsets from immutable native pages. Edited pages can contain ordinary
// mutable objects, so always evaluate their current rows, including inserted photos.
const photoOffsetsByArray = new WeakMap();
function scanStudentPhotos(value, visit) {
 const state = arrays.get(value);
 if (!state || typeof visit !== 'function') return false;
 assertCurrent(state.generation);
 let pages = photoOffsetsByArray.get(value);
 if (!pages) { pages = new Map(); photoOffsetsByArray.set(value, pages); }
 for (let start = 0; start < state.count; start += pageSize) {
  const page = start / pageSize, end = Math.min(start + pageSize, state.count);
  const clean = !state.dirty.has(page) && end <= state.liveCount;
  const cached = clean && pages.get(page);
  if (cached) {
   for (const offset of cached) visit(rawAt(value, start + offset));
   continue;
  }
  const offsets = [];
  for (let at = start; at < end; at++) {
   const row = rawAt(value, at);
   if (row?.typeId === 'studentPhoto') { offsets.push(at - start); visit(row); }
  }
  if (clean) pages.set(page, Uint8Array.from(offsets));
 }
 return true;
}
function changedIndices(a,b){const left=arrays.get(a),right=arrays.get(b);if(!left||!right||left.generation!==right.generation)return null;assertCurrent(left.generation);const out=[],count=Math.max(left.count,right.count);for(let page=0;page<Math.ceil(count/pageSize);page++){const lc=Math.max(0,Math.min(pageSize,left.count-page*pageSize)),rc=Math.max(0,Math.min(pageSize,right.count-page*pageSize));if(lc===rc&&!left.dirty.has(page)&&!right.dirty.has(page)&&left.parts[page]&&left.parts[page]===right.parts[page])continue;for(let at=page*pageSize;at<Math.min(count,(page+1)*pageSize);at++)out.push(at);}return out;}
function equal(a,b,compare){const changed=changedIndices(a,b);if(changed===null)return null;if(a.length!==b.length)return false;return changed.every(at=>compare(rawAt(a,at),rawAt(b,at),at));}
function readSlice(value,start,end){if(!arrays.has(value))return value.slice(start,end);const result=[];for(let at=start;at<Math.min(value.length,end);at++)result.push(rawAt(value,at));return result;}
function findRow(rows,predicate){
 if(!isArray(rows))return rows.find(predicate);
 for(let at=0;at<rows.length;at++)if(predicate(rawAt(rows,at)))return rows[at];
}
function hasId(value,id){
 const key=String(id);
 for(let at=0;at<value.length;at++)if(String(rawAt(value,at)?.id)===key)return true;
 return false;
}
function uniqueKeys(value,keyOf){if(!arrays.has(value))return null;const seen=new Set();for(let at=0;at<value.length;at++){const key=keyOf(rawAt(value,at));if(key===null||seen.has(key))return false;seen.add(key);}return true;}
function sameKeyedRows(a,b){const changed=changedIndices(a,b);if(changed===null)return null;const key=value=>value&&typeof value==='object'&&!Array.isArray(value)&&value.id!=null?String(value.id):null,unique=value=>nativeUniqueKeys725(value)===true||uniqueKeys(value,key);if(unique(a)!==true||a.length!==b.length&&unique(b)!==true)return null;for(const at of changed){const x=at<a.length?key(rawAt(a,at)):null,y=at<b.length?key(rawAt(b,at)):null;if(at<a.length&&x===null||at<b.length&&y===null||at<a.length&&at<b.length&&x!==y)return null;}return changed;}

// New audit entries only dirty the last native page. Keep the old physical
// head to detect legacy writers that still prepend their latest event.
const auditTails=new WeakMap();
function appendAudit(rows,row){
 const head=rows[0];
 rows.push(row);
 auditTails.set(rows,{head,latest:row});
}
function recentAudit(rows,summaryId){
 if(!rows?.length)return null;
 const head=rows[0],tracked=auditTails.get(rows);
 if(tracked&&tracked.head===head&&rows[rows.length-1]===tracked.latest)return tracked.latest;
 if(head?.id===summaryId)return head;
 const tail=rows[rows.length-1];
 return tail?.id!=null&&String(tail.id)===String(summaryId)?tail:head;
}
function isArray(value){return arrays.has(value);}
function contains(value,seen=new WeakSet()){
 if(!value||typeof value!=='object'||seen.has(value))return false;
 if(arrays.has(value)||objects.has(value))return true;
 seen.add(value);
 for(const key of Object.keys(value)){
  // The host registered this property as text. Discovering record arrays
  // must not read a photograph or document into the UI process.
  if(root.SchoolLazyMedia723?.reference?.(value,key)){root.SchoolLazyMedia723.field(value,key);continue;}
  if(contains(value[key],seen))return true;
 }
 return false;
}
function same(a,b){
 const left=arrays.get(a),right=arrays.get(b);
 if(left&&right){assertCurrent(left.generation);assertCurrent(right.generation);if(left.generation!==right.generation||left.count!==right.count||left.beforeCount!==right.beforeCount||left.liveCount!==right.liveCount||left.values.size||right.values.size||left.parts.length!==right.parts.length)return false;return left.parts.every((value,i)=>value===right.parts[i]);}
 const x=objects.get(a),y=objects.get(b);if(!x||!y)return false;assertCurrent(x.state.generation);assertCurrent(y.state.generation);return x.state===y.state&&JSON.stringify(x.path)===JSON.stringify(y.path);
}
// A temporary canonical view computes one row at a time. It is consumed by the
// signature encoder inside this call, never serialized as a storage marker.
// Count retained ordinary values without expanding lazy attachments. This is
// conservative for JSON objects and strings; one oversized row remains one
// bounded native page and is never grouped with another row.
function retainedSize725(value,limit=maxCanonicalBytes){
 if(value===null||typeof value!=='object')return typeof value==='string'?48+2*value.length:16;
 let bytes=64;for(const key of Object.keys(value)){
  bytes+=48+2*key.length;if(root.SchoolLazyMedia723?.reference?.(value,key)){bytes+=256;continue;}
  const descriptor=Object.getOwnPropertyDescriptor(value,key);if(!descriptor||!own(descriptor,'value'))return limit+1;
  bytes+=retainedSize725(descriptor.value,limit-bytes);if(bytes>limit)return limit+1;
 }return bytes;
}
function canonicalCapable725(settings){return typeof settings.canonicalCall==='function'||root.document&&typeof root.SchoolAppHost?.canonicalArray725==='function'||settings.canonical===true;}
function canonicalCall725(generation,command){
 const settings=assertCurrent(generation),text=typeof command==='string'?command:JSON.stringify(command);
 if(typeof text!=='string'||text.length>maxCanonicalRequest||utf8Length(text)>maxCanonicalRequest)throw failure('تجاوز طلب ترتيب السجلات الحد المسموح.');
 let response;
 if(typeof settings.canonicalCall==='function')response=settings.canonicalCall(generation,text);
 else if(root.document&&typeof root.SchoolAppHost?.canonicalArray725==='function'){observeReadSite730('canonical');response=root.SchoolAppHost.canonicalArray725(generation,text);}
 else{
  let address;try{address=new URL(settings.pageUrl);}catch{throw failure();}
  if(address.origin!=='https://school.local'||!['/__school_page725','/__school_bootstrap_page725'].includes(address.pathname)||address.username||address.password||address.hash)throw failure();
  address.pathname=address.pathname.replace('__school_page725','__school_canonical725').replace('__school_bootstrap_page725','__school_bootstrap_canonical725');address.searchParams.set('generation',generation);address.searchParams.set('request',text);
  if(typeof root.XMLHttpRequest!=='function')throw failure();const request=new root.XMLHttpRequest();request.open('GET',address.href,false);request.send();if(request.status!==200)throw failure();response=request.responseText;
 }
 assertCurrent(generation);
 // A single original row may occupy the original page limit. The extra
 // allowance is only for the fixed response envelope, never another row.
 const responseLimit=maxCanonicalBytes+maxCanonicalRequest+512;
 if(typeof response!=='string'||!response.length||response.length>responseLimit)throw failure();const responseBytes=utf8Length(response);if(responseBytes>responseLimit)throw failure();
 let result;try{result=JSON.parse(response);}catch{throw failure();}
 if(!result||typeof result!=='object'||Array.isArray(result)||result.version!==1||own(result,'error')||responseBytes>maxCanonicalBytes&&(typeof command==='string'||!['read','read-window726'].includes(command.action)||!Array.isArray(result.rows)||result.rows.length!==1))throw failure();return result;
}
function canonicalOpen725(generation,descriptor){
 const text=JSON.stringify({action:'open',descriptor});
 if(text.length>maxCanonicalUpload)throw failure('تجاوز وصف السجلات الحد المسموح.');
 if(text.length<=maxCanonicalRequest&&utf8Length(text)<=maxCanonicalRequest)return canonicalCall725(generation,text);
 // Count UTF-8 with bounded temporary buffers. The assembled command is never
 // sent through either bridge as one large message.
 let bytes=0;
 for(let at=0;at<text.length;){let end=Math.min(at+canonicalChunk,text.length);if(end<text.length&&text.charCodeAt(end-1)>=0xd800&&text.charCodeAt(end-1)<=0xdbff&&text.charCodeAt(end)>=0xdc00&&text.charCodeAt(end)<=0xdfff)end--;bytes+=utf8Length(text.slice(at,end));if(bytes>maxCanonicalUpload)throw failure('تجاوز وصف السجلات الحد المسموح.');at=end;}
 const begun=canonicalCall725(generation,{action:'begin',characters:text.length});if(!sha(begun.upload))throw failure();let upload=begun.upload;
 try{
  for(let offset=0;offset<text.length;){let end=Math.min(offset+canonicalChunk,text.length);if(end<text.length&&text.charCodeAt(end-1)>=0xd800&&text.charCodeAt(end-1)<=0xdbff&&text.charCodeAt(end)>=0xdc00&&text.charCodeAt(end)<=0xdfff)end--;const added=canonicalCall725(generation,{action:'append',upload,offset,chunk:text.slice(offset,end)});if(added.upload!==upload||added.next!==end)throw failure();offset=end;}
  const result=canonicalCall725(generation,{action:'finish',upload});upload=null;return result;
 }catch(error){if(upload)try{canonicalCall725(generation,{action:'cancel',upload});}catch{}throw error;}
}
// Temporary, display-only views. Never retain raw rows in a UI cache or
// pass this projection to writes. rawAt includes unsaved copy-on-write edits.
// Only wrap named, paged tables. All other tables keep their ordinary identity.
function displayTables768(source,keys,nested=[]){
 let result=source;
 for(const key of keys){
  const value=source?.[key];
  if(!arrays.has(value))continue;
  if(result===source)result={...source};
  result[key]=mappedArrayView725(value,at=>rawAt(value,at),true);
 }
 if(nested.length&&source?.v12){
  const inner=displayTables768(source.v12,nested);
  if(inner!==source.v12){if(result===source)result={...source};result.v12=inner;}
 }
 return result;
}
function mappedArrayView725(value,row,preserveHoles=false){
 const target=new Array(value.length);
 return new Proxy(target,{get(target,key,receiver){const at=index(key);return at===null?Reflect.get(target,key,receiver):at<value.length?row(at):undefined;},has(target,key){const at=index(key);return at===null?Reflect.has(target,key):at<value.length&&(!preserveHoles||at in value);},ownKeys(){return preserveHoles?Reflect.ownKeys(value):Array.from({length:value.length},(_,i)=>String(i)).concat('length');},getOwnPropertyDescriptor(target,key){const at=index(key);if(at===null)return Reflect.getOwnPropertyDescriptor(target,key);if(at>=value.length||preserveHoles&&!(at in value))return undefined;return {enumerable:true,configurable:true,writable:false,value:row(at)};},set(){throw failure('لا يمكن تعديل صورة التحقق.');},defineProperty(){throw failure('لا يمكن تعديل صورة التحقق.');},deleteProperty(){throw failure('لا يمكن تعديل صورة التحقق.');}});
}
function canonicalDirtySupported725(state){
 // Unsaved custom values must keep the old conversion order. JSON transport
 // would otherwise run Date/toJSON, drop functions, or normalize sparse data
 // before stable() sees them. Ordinary native source pages are already JSON.
 const active=new WeakSet();
 function intrinsicPrototype(prototype,intrinsic){
  if(!prototype)return false;const constructor=Object.getOwnPropertyDescriptor(prototype,'constructor');
  if(!constructor||!own(constructor,'value')||typeof constructor.value!=='function')return false;
  const back=Object.getOwnPropertyDescriptor(constructor.value,'prototype');
  return !!back&&own(back,'value')&&back.value===prototype&&Function.prototype.toString.call(constructor.value)===Function.prototype.toString.call(intrinsic);
 }
 function ordinary(value){
  // JSON consults toJSON even when hidden or inherited. Inspect descriptors,
  // never the property or constructor getters, before transporting dirty data.
  const seen=new Set();for(let cursor=value;cursor!==null;cursor=Object.getPrototypeOf(cursor)){if(seen.has(cursor)||seen.size>=64||Object.getOwnPropertyDescriptor(cursor,'toJSON'))return false;seen.add(cursor);}
  const prototype=Object.getPrototypeOf(value);
  if(!Array.isArray(value))return prototype===null||intrinsicPrototype(prototype,Object);
  if(!intrinsicPrototype(prototype,Array)||!intrinsicPrototype(Object.getPrototypeOf(prototype),Object))return false;
  // Array.map also consults constructor/species; custom array behavior cannot
  // survive JSON projection. Intrinsic prototypes from other realms are safe.
  if(Object.getOwnPropertyDescriptor(value,'constructor')||Object.getOwnPropertyDescriptor(value,Symbol.iterator))return false;
  for(const key of ['map','every']){if(Object.getOwnPropertyDescriptor(value,key))return false;const method=Object.getOwnPropertyDescriptor(prototype,key),builtin=Object.getOwnPropertyDescriptor(Array.prototype,key);if(!method||!builtin||!own(method,'value')||!own(builtin,'value')||typeof method.value!=='function'||typeof builtin.value!=='function'||Function.prototype.toString.call(method.value)!==Function.prototype.toString.call(builtin.value))return false;}
  return true;
 }
 function supported(value,depth=0){
  const object=objects.get(value);if(object){assertCurrent(object.state.generation);value=objectValue(object.state,object.path);}
  if(value===null||typeof value==='string'||typeof value==='boolean')return true;
  if(typeof value==='number')return Number.isFinite(value)&&!Object.is(value,-0);
  if(!value||typeof value!=='object'||arrays.has(value)||depth>256||active.has(value)||!ordinary(value))return false;
  if(Array.isArray(value))for(let at=0;at<value.length;at++)if(!own(value,at))return false;
  active.add(value);try{for(const key of Object.keys(value)){if(root.SchoolLazyMedia723?.reference?.(value,key))continue;const descriptor=Object.getOwnPropertyDescriptor(value,key);if(!descriptor||!own(descriptor,'value')||!supported(descriptor.value,depth+1))return false;}return true;}finally{active.delete(value);}
 }
 for(const [at,next] of state.values)if(at<state.count&&next!==hole&&!supported(next))return false;return true;
}
function canonicalDescriptor725(value){
 // Inspect actual dirty rows, not UI proxies: enumerating a proxy's property
 // descriptors can read attachment getters before project sees their refs.
 return projectArray(value,next=>{const object=objects.get(next);if(object){assertCurrent(object.state.generation);next=objectValue(object.state,object.path);}return root.SchoolLazyMedia723?.project?root.SchoolLazyMedia723.project(next):jsonCopy(next);});
}
function nativeUniqueKeys725(value){
 const state=arrays.get(value);if(!state||!canonicalCapable725(assertCurrent(state.generation))||!canonicalDirtySupported725(state))return null;
 let token=null;
 function close(){const current=token;token=null;if(current){const result=canonicalCall725(state.generation,{action:'close',token:current});if(result.closed!==true)throw failure();}}
 try{
  // Open proves unique string IDs for this exact generation and descriptor.
  // A diff needs only that proof, not a second transfer of every record body.
  const opened=canonicalOpen725(state.generation,canonicalDescriptor725(value));if(opened.supported===false)return null;
  if(opened.supported!==true||!sha(opened.token))throw failure();token=opened.token;if(opened.count!==state.count)throw failure();close();return true;
 }catch(error){try{close();}catch{}throw error;}
}
function nativeCanonicalView725(value,convert){
 const state=arrays.get(value);if(!state||!canonicalCapable725(assertCurrent(state.generation)))return null;
 const generation=state.generation,count=value.length;let token=null,buffer=null,fallback=null,previous=null,descriptor=null,readWindow=pageSize;
 function close(){const current=token;token=null;buffer=null;previous=null;if(current){const result=canonicalCall725(generation,{action:'close',token:current});if(result.closed!==true)throw failure();}}
 function row(at){
  assertCurrent(generation);if(value.length!==count)throw failure('تغيرت السجلات أثناء حساب بصمتها.');
  if(fallback)return fallback[at];
  try{
   if(!token){
    if(!descriptor&&!canonicalDirtySupported725(state)){fallback=legacyMapView725(value,convert,true);return fallback[at];}
    descriptor??=canonicalDescriptor725(value);const opened=canonicalOpen725(generation,descriptor);
    if(opened.supported===false){fallback=legacyMapView725(value,convert,true);return fallback[at];}
    if(opened.supported!==true||!sha(opened.token))throw failure();token=opened.token;if(opened.windowRows726===1024)readWindow=1024;if(opened.count!==count)throw failure();canonicalMetrics.nativeViews++;
   }
   if(!buffer||at<buffer.after||at>=buffer.next){
    // Native materializes canonical pages on bounded temporary disk storage.
    // Keep just this raw batch; transform each row with the original caller.
    buffer=null;const response=canonicalCall725(generation,{action:readWindow===pageSize?'read':'read-window726',token,after:at,count:readWindow}),rows=response.rows;
    if(response.token!==token||response.after!==at||response.count!==count||!Array.isArray(rows)||!rows.length||rows.length>readWindow||response.next!==at+rows.length||response.next>count)throw failure();
    for(let i=0;i<rows.length;i++){const current=rows[i];if(!current||typeof current!=='object'||Array.isArray(current)||typeof current.id!=='string'||i&&rows[i-1].id>=current.id)throw failure();}
    if(previous?.next===at&&previous.id>=rows[0].id)throw failure();
    root.SchoolLazyMedia723?.hydrate?.(rows);let bytes=0;for(const current of rows){bytes+=retainedSize725(current);if(bytes>maxCanonicalBytes&&rows.length>1)throw failure();}
    // Keep only a bounded prefix for this additional ordering check; native
    // has already validated the complete UTF-16 order on disk.
    buffer={after:at,next:response.next,rows};previous={next:response.next,id:rows[rows.length-1].id.slice(0,canonicalChunk)};
    canonicalObserver726?.(generation,bytes);
    canonicalMetrics.nativeBatches++;canonicalMetrics.nativeRows+=rows.length;canonicalMetrics.maximumBytes=Math.max(canonicalMetrics.maximumBytes,bytes);canonicalMetrics.maximumRows=Math.max(canonicalMetrics.maximumRows,rows.length);if(bytes>maxCanonicalBytes)canonicalMetrics.oversizedSingleRows++;
   }
   const result=convert(buffer.rows[at-buffer.after]);if(at===count-1)close();return result;
  }catch(error){try{close();}catch{}throw error;}
 }
 // This temporary view never enters `arrays`: its token cannot become a
 // persistent array marker, overwrite source order, or change dirty COW pages.
 return mappedArrayView725({length:count},row);
}
function mapView(value,convert,canonical){
 if(!Array.isArray(value)||typeof convert!=='function')throw failure();
 return canonical&&nativeCanonicalView725(value,convert)||legacyMapView725(value,convert,canonical);
}
function legacyMapView725(value,convert,canonical){
 if(!Array.isArray(value)||typeof convert!=='function')throw failure();
 let order=null,weights=null,buffer=null;
 if(canonical){const ids=[],seen=new Set(),native=arrays.has(value);let keyed=true,ascending=true,descending=true;
  if(native)weights=new Uint32Array(value.length);
  for(let i=0;i<value.length;i++){const row=rawAt(value,i);if(!row||typeof row!=='object'||Array.isArray(row)||row.id==null){keyed=false;break;}const id=String(row.id);if(seen.has(id)){keyed=false;break;}seen.add(id);if(i){ascending=ascending&&ids[i-1]<id;descending=descending&&ids[i-1]>id;}ids.push(id);if(weights)weights[i]=retainedSize725(row);}
  if(keyed){order=Uint32Array.from({length:value.length},(_,i)=>i);order.sort((a,b)=>ids[a]<ids[b]?-1:ids[a]>ids[b]?1:0);}
  if(!keyed||ascending||descending)weights=null;
 }
 function row(at){
  if(!weights)return convert(rawAt(value,order?order[at]:at));
  if(!buffer||at<buffer.start||at>=buffer.end){
   // Arbitrary record IDs interleave physical pages. Gather a bounded window
   // in physical order, reading each required page at most once, then emit the
   // exact canonical order. Never retain all transformed historical records.
   buffer=null;let end=at,bytes=0;while(end<value.length&&end-at<maxCanonicalRows){const next=weights[order[end]];if(end>at&&bytes+next>maxCanonicalBytes)break;bytes+=next;end++;if(bytes>=maxCanonicalBytes)break;}
   const requests=Uint32Array.from({length:end-at},(_,i)=>at+i),rows=new Array(end-at);requests.sort((a,b)=>order[a]-order[b]);
   for(const position of requests)rows[position-at]=convert(rawAt(value,order[position]));
   buffer={start:at,end,rows};canonicalMetrics.windows++;canonicalMetrics.maximumBytes=Math.max(canonicalMetrics.maximumBytes,bytes);canonicalMetrics.maximumRows=Math.max(canonicalMetrics.maximumRows,end-at);if(bytes>maxCanonicalBytes)canonicalMetrics.oversizedSingleRows++;
  }const result=buffer.rows[at-buffer.start];if(at===buffer.end-1)buffer=null;return result;
 }
 return mappedArrayView725(value,row);
}
function isObject(value){return objects.has(value);}
function projectArray(value,copy=jsonCopy){
 const state=arrays.get(value);if(!state)return null;assertCurrent(state.generation);
 const marker={$schoolLazyArray725:1,count:state.count,parts:state.parts.slice()};
 const pages=[];
 for(let at=0;at<Math.ceil(state.count/pageSize);at++){
  const oldCount=Math.max(0,Math.min(pageSize,state.beforeCount-at*pageSize)),count=Math.min(pageSize,state.count-at*pageSize);
  if(!state.dirty.has(at)&&oldCount===count)continue;
  const rows=[];for(let i=0;i<count;i++){const row=arrayValue(state,at*pageSize+i);rows.push(row===undefined?null:copy(row));}pages.push({index:at,rows});
 }
 if(pages.length||state.beforeCount!==state.count){marker.beforeCount=state.beforeCount;marker.pages=pages;}
 return marker;
}
function clone(value,copy=jsonCopy){
 const array=arrays.get(value);if(array){assertCurrent(array.generation);const result=fromMarker({$schoolLazyArray725:1,count:array.beforeCount,parts:array.parts},array.generation),next=arrays.get(result);next.liveCount=array.liveCount;next.count=array.count;Reflect.set(result,'length',array.count);for(const [at,row] of array.values)next.values.set(at,row===hole?hole:copy(row));next.dirty=new Set(array.dirty);return result;}
 const object=objects.get(value);if(!object)return null;assertCurrent(object.state.generation);
 const current=object.state.current===null?null:copy(objectValue(object.state,object.path));
 const state={generation:object.state.generation,current,originArray:object.state.originArray,originIndex:object.state.originIndex,originPath:object.state.originPath.concat(object.path),proxies:null,sealed:false,ownerArray:null};
 return objectProxy(state);
}
function mediaReference(value,key){const object=objects.get(value);if(!object)return null;assertCurrent(object.state.generation);return root.SchoolLazyMedia723?.reference?.(objectValue(object.state,object.path),key)||null;}
function seal(value){const array=arrays.get(value);if(array){assertCurrent(array.generation);for(const row of array.values.values())sealValue(row);array.sealed=true;for(const ref of array.rows.values()){const row=ref.deref(),state=row&&objects.get(row)?.state;if(state)state.sealed=true;}return true;}const object=objects.get(value);if(object){object.state.sealed=true;return true;}return false;}
function sealValue(value,seen=new WeakSet()){if(!value||typeof value!=='object'||seen.has(value))return;seen.add(value);if(seal(value))return;for(const key of Object.keys(value)){if(root.SchoolLazyMedia723?.reference?.(value,key))continue;sealValue(value[key],seen);}Object.freeze(value);}
function state(value){const array=arrays.get(value);if(!array)return null;assertCurrent(array.generation);return {generation:array.generation,beforeCount:array.beforeCount,count:array.count,parts:array.parts.slice(),dirtyPages:[...array.dirty].filter(at=>at<Math.ceil(array.count/pageSize))};}
function metrics(){return {cachedPages:cache.size,cachedBytes:cacheBytes,maxCachePages,maxCacheBytes,canonical:{...canonicalMetrics,maxBytes:maxCanonicalBytes,maxRows:maxCanonicalRows}};}
return {enabled,config,configure,displayTables768,appendAudit,recentAudit,contains,same,mapView,scan,scanStudentPhotos,rawAt,readSlice,changedIndices,equal,uniqueKeys,hasId,findRow,sameKeyedRows,isMarker,fromMarker,isArray,isObject,projectArray,clone,mediaReference,seal,state,metrics,observeCanonicalReads726,observeReadSite730};
});
