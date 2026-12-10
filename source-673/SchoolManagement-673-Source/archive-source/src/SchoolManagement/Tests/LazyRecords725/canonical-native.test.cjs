'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {host}=require('./records-host.cjs');
const json=value=>JSON.parse(JSON.stringify(value));
function wellFormed(value){for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){const next=value.charCodeAt(++i);if(!(next>=0xdc00&&next<=0xdfff))return false;}else if(c>=0xdc00&&c<=0xdfff)return false;}return true;}
function textProofs(h){
 h.root.__schoolLazySignatureUrl723='https://school.local/__school_blob_signatures723';h.counts.proofs=0;
 h.root.SchoolAppHost.textProofBatch724=(generation,after,count)=>{
  assert.equal(generation,h.root.__schoolUiGeneration313);h.counts.proofs++;
  const all=[...h.bodies].map(([sha,text])=>{const bytes=Buffer.from(text),decoder=new TextDecoder('utf-8',{fatal:true});let units=0,fnv=2166136261,djb=5381,other=2654435769;const feed=value=>{units+=value.length;for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);fnv=Math.imul(fnv^c,16777619);djb=((djb<<5)+djb)^c;other=Math.imul(other^c,2246822519);}};for(let at=0;at<bytes.length;at+=17)feed(decoder.decode(bytes.subarray(at,at+17),{stream:true}));feed(decoder.decode());return {sha,bytes:bytes.length,signature:'@binary:'+units+':'+(fnv>>>0)+':'+(djb>>>0),fingerprint:[units,fnv>>>0,other>>>0]};}),items=all.slice(after,after+count),next=after+items.length;
  return JSON.stringify({version:1,generation,after,next,total:all.length,complete:next===all.length,items});
 };
}
// An independent native-protocol oracle. It materializes raw projected rows,
// sorting UTF-16BE keys as the disk implementation does, without JS mapView.
function native(h,options={}){
 textProofs(h);
 const views=new Map(),uploads=new Map(),calls=[],counts={opens:0,unsupported:0,sourcePages:0,reads:0,closes:0,begins:0,appends:0,finishes:0,cancels:0};let serial=0;
 const token=()=>h.sha('canonical-oracle725-'+(++serial));
 function open(descriptor){
  counts.opens++;assert(h.root.SchoolLazyRecords725.isMarker(descriptor));
  const rows=descriptor.parts.flatMap(part=>{counts.sourcePages++;assert(h.pages.has(part));return JSON.parse(h.pages.get(part));});rows.length=descriptor.count;
  for(const page of descriptor.pages||[])for(let i=0;i<page.rows.length;i++)rows[page.index*128+i]=page.rows[i];
  const ids=new Set();for(let i=0;i<rows.length;i++){const row=rows[i];if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.id!=='string'||!wellFormed(row.id)||ids.has(row.id)){counts.unsupported++;return {version:1,supported:false};}ids.add(row.id);}
  const ordered=rows.map(row=>({row,key:Buffer.from(row.id,'utf16le').swap16()})).sort((a,b)=>Buffer.compare(a.key,b.key)).map(entry=>entry.row),handle=token();views.set(handle,ordered);return {version:1,supported:true,token:handle,count:ordered.length};
 }
 function dispatch(request){
  switch(request.action){
   case 'open':return open(request.descriptor);
   case 'read-window726':assert.equal(options.wide,true);assert.equal(request.count,1024);
   case 'read':{counts.reads++;assert(views.has(request.token));const rows=views.get(request.token),limit=Math.min(request.count,options.batch||128),batch=rows.slice(request.after,request.after+limit);return {version:1,token:request.token,after:request.after,next:request.after+batch.length,count:rows.length,rows:batch};}
   case 'close':counts.closes++;assert(views.delete(request.token));return {version:1,closed:true};
   case 'begin':{counts.begins++;assert(Number.isSafeInteger(request.characters)&&request.characters>0&&request.characters<=32*1024*1024);const upload=token();uploads.set(upload,{text:'',characters:request.characters});return {version:1,upload};}
   case 'append':{counts.appends++;const current=uploads.get(request.upload);assert(current);assert.equal(request.offset,current.text.length);assert(request.chunk.length>0&&request.chunk.length<=8192&&wellFormed(request.chunk));current.text+=request.chunk;assert(current.text.length<=current.characters);assert(Buffer.byteLength(current.text)<=32*1024*1024);return {version:1,upload:request.upload,next:current.text.length};}
   case 'finish':{counts.finishes++;const current=uploads.get(request.upload);assert(current);assert.equal(current.text.length,current.characters);uploads.delete(request.upload);const complete=JSON.parse(current.text);assert.equal(complete.action,'open');return open(complete.descriptor);}
   case 'cancel':counts.cancels++;uploads.delete(request.upload);return {version:1,cancelled:true};
   default:throw Error('Unexpected canonical action.');
  }
 }
 function call(generation,text){assert.equal(generation,h.root.__schoolUiGeneration313);assert(Buffer.byteLength(text)<=64*1024);const request=JSON.parse(text);calls.push(request);const response=dispatch(request),changed=options.response?.(request,response);return JSON.stringify(changed===undefined?response:changed);}
 h.root.SchoolAppHost.canonicalArray725=call;return {call,calls,counts,views,uploads};
}
function setRows(h,rows){const parts=[];for(let at=0;at<rows.length;at+=128){const text=JSON.stringify(rows.slice(at,at+128)),hash=h.sha(text);h.pages.set(hash,text);parts.push(hash);}h.database.monthlyAssessments=h.root.SchoolLazyRecords725.fromMarker({$schoolLazyArray725:1,count:rows.length,parts});}

test('native canonical stream matches the original UTF-16 business signature and keeps source order',()=>{
 const h=host(1),R=h.root.SchoolLazyRecords725,L=h.root.SchoolLazyMedia723;
 setRows(h,['\ue000','\u{10000}','z','a','', 'عربي','A','😀','\u0000'].map((id,i)=>({id,nested:{value:i,text:'school 🏫'},score:i,updatedAt:'ignored'})));
 const expected=h.signature(h.plain()),before=JSON.stringify(L.project(h.database)),n=native(h,{batch:3});
 assert.equal(h.signature(h.database),expected);assert.equal(JSON.stringify(L.project(h.database)),before);assert.equal(h.database.monthlyAssessments[0].id,'\ue000');assert.equal(n.counts.reads,3);assert.equal(n.counts.closes,1);assert.equal(n.views.size,0);assert.equal(R.isArray(h.database.monthlyAssessments),true);
});

test('dirty scores, IDs, append, truncate and reordered COW pages use the same canonical oracle',()=>{
 const edits=[rows=>{rows[130].score=211;},rows=>{rows[130].id='changed-😀';},rows=>rows.push({id:'appended',score:3}),rows=>{rows.length=259;},rows=>{const prior=rows[12];rows[12]=rows[140];rows[140]=prior;rows[140].score=88;}];
 for(const edit of edits){const h=host(513,{scrambledIds:true}),L=h.root.SchoolLazyMedia723,R=h.root.SchoolLazyRecords725,original=L.cloneJson(h.database),originalProjection=JSON.stringify(L.project(original)),n=native(h);edit(h.database.monthlyAssessments);const descriptor=JSON.stringify(L.project(h.database));assert.equal(h.signature(h.database),h.signature(h.plain()));assert.equal(JSON.stringify(L.project(h.database)),descriptor);assert.equal(JSON.stringify(L.project(original)),originalProjection);assert.equal(R.isArray(h.database.monthlyAssessments),true);assert.equal(n.counts.unsupported,0);assert.equal(n.views.size,0);assert(n.calls.find(call=>call.action==='open').descriptor.pages.length>0);}
});

test('nonstring, duplicate, invalid-surrogate and sparse IDs retain the exact legacy fallback',()=>{
 const cases=[[{id:2},{id:1}], [{id:'same',score:1},{id:'same',score:2}], [{id:1},{id:'1'}], [{id:'\ud800'},{id:'a'}], [{id:'z'},null,{id:'a'}]];
 for(const rows of cases){const h=host(1);setRows(h,rows);const expected=h.signature(h.plain()),n=native(h);assert.equal(h.signature(h.database),expected);assert.equal(n.counts.unsupported,1);assert.equal(n.counts.reads,0);assert.equal(n.views.size,0);}
 const h=host(257),n=native(h);delete h.database.monthlyAssessments[129];assert.equal(h.signature(h.database),h.signature(h.plain()));assert.equal(n.counts.unsupported,1);assert.equal(n.counts.reads,0);
});

test('unsaved Date, custom serialization and nested sparse rows preserve conversion before JSON',()=>{
 const edits=[h=>{h.database.monthlyAssessments[130].nested.date=vm.runInContext('new Date("2026-12-06T00:00:00Z")',h.context);},h=>{h.database.monthlyAssessments[130].nested={toJSON(){return {updatedAt:'kept by custom serialization'};}};},h=>{h.database.monthlyAssessments[130].nested=[{id:'z'},,{id:'a'}];},h=>{h.database.monthlyAssessments[130].nested=[{id:NaN},{id:'A'}];}];
 for(const edit of edits){const h=host(257);edit(h);const signature=()=>h.root.signatureCore(h.database,true,true,true,false,true,false,false),expected=signature(),n=native(h);assert.equal(signature(),expected);assert.equal(n.counts.opens,0);assert.equal(n.counts.reads,0);}
});

test('hidden and inherited toJSON descriptors fall back without invoking methods or getters',()=>{
 const shapes=[
  hook=>Object.defineProperty({score:3},'toJSON',{value:hook}),
  hook=>Object.defineProperty({score:3},'toJSON',{get:hook}),
  hook=>Object.assign(Object.create(Object.defineProperty({},'toJSON',{value:hook})),{score:3}),
  hook=>Object.assign(Object.create(Object.defineProperty({},'toJSON',{get:hook})),{score:3}),
  hook=>Object.defineProperty([{id:'z'},{id:'a'}],'toJSON',{value:hook}),
  hook=>Object.defineProperty([{id:'z'},{id:'a'}],'toJSON',{get:hook}),
  hook=>Object.setPrototypeOf([{id:'z'},{id:'a'}],Object.defineProperty(Object.create(Array.prototype),'toJSON',{value:hook})),
  hook=>Object.setPrototypeOf([{id:'z'},{id:'a'}],Object.defineProperty(Object.create(Array.prototype),'toJSON',{get:hook})),
 ];
 for(const make of shapes){const h=host(257);let calls=0;h.database.monthlyAssessments[130].nested=make(()=>{calls++;throw Error('toJSON must not run during canonical support checks');});const signature=()=>h.root.signatureCore(h.database,true,true,true,false,true,false,false),expected=signature(),n=native(h);assert.equal(calls,0);assert.equal(signature(),expected);assert.equal(calls,0);assert.equal(n.counts.opens,0);assert.equal(n.counts.reads,0);}
});

test('ordinary realm prototypes remain native while custom prototypes retain legacy behavior',()=>{
 const cases=[
  {make:()=>({score:3,nested:[{id:'z'},{id:'a'}]}),native:true},
  {make:()=>Object.assign(Object.create(null),{score:3}),native:true},
  {make:h=>vm.runInContext('({score:3,nested:[{id:"z"},{id:"a"}]})',h.context),native:true},
  {make:()=>Object.assign(Object.create({inherited:4}),{score:3}),native:false},
  {make:()=>new(class {constructor(){this.score=3;}})(),native:false},
  {make:()=>Object.setPrototypeOf([{id:'z'},{id:'a'}],Object.create(Array.prototype)),native:false},
  {make:(h,hook)=>Object.assign(Object.create(Object.defineProperty({},'constructor',{get:hook})),{score:3}),native:false},
 ];
 for(const item of cases){const h=host(257);let calls=0;h.database.monthlyAssessments[130].nested=item.make(h,()=>{calls++;throw Error('constructor getter must not run');});const signature=()=>h.root.signatureCore(h.database,true,true,true,false,true,false,false),expected=signature(),n=native(h);assert.equal(signature(),expected);assert.equal(calls,0);assert.equal(n.counts.opens,item.native?1:0);}
 for(const key of ['map','every']){const h=host(257);let calls=0;const rows=[{id:'z'},{id:'a'}];Object.defineProperty(rows,key,{get(){calls++;return Array.prototype[key];}});h.database.monthlyAssessments[130].nested=rows;const signature=()=>h.root.signatureCore(h.database,true,true,true,false,true,false,false),expected=signature(),before=calls,n=native(h);assert.equal(signature(),expected);assert.equal(calls,2*before);assert.equal(n.counts.opens,0);}
});

test('scrambled large histories require one source scan and one canonical read per page',()=>{
 const h=host(32769,{scrambledIds:true}),expected=h.signature(h.plain()),reads=h.counts.pages,n=native(h),pageCount=Math.ceil(h.rows.length/128);
 assert.equal(h.signature(h.database),expected);assert.equal(h.counts.pages,reads);assert.equal(n.counts.sourcePages,pageCount);assert.equal(n.counts.reads,pageCount);assert.equal(n.counts.opens,1);assert.equal(n.counts.closes,1);assert.equal(n.views.size,0);
 const metrics=h.root.SchoolLazyRecords725.metrics().canonical;assert.equal(metrics.nativeRows,h.rows.length);assert.equal(metrics.nativeBatches,pageCount);assert(metrics.maximumBytes<=metrics.maxBytes);assert(metrics.maximumRows<=128);
});

test('same-length COW diff proves native string-ID uniqueness without a second body scan',()=>{
 const h=host(32769,{scrambledIds:true}),L=h.root.SchoolLazyMedia723,D=h.root.SchoolDelta250,before=L.cloneJson(h.database),plainBefore=h.expand(JSON.parse(L.stringify(before))),n=native(h);h.database.monthlyAssessments[0].score=99;
 const wanted=D.diff(plainBefore,h.plain()),reads=h.counts.pages,actual=D.diff(before,h.database);assert.deepEqual(json(actual),json(wanted));assert.equal(actual.length,1);assert.equal(h.counts.pages-reads,0);assert.equal(n.counts.opens,1);assert.equal(n.counts.reads,0);assert.equal(n.counts.closes,1);assert.equal(n.views.size,0);
});

test('native uniqueness preserves append, truncation, changed IDs and nonstring fallback semantics',()=>{
 const edits=[rows=>{rows[130].id='changed-id';},rows=>rows.push({id:'new-id',score:7}),rows=>{rows.length=129;}];
 for(const edit of edits){const h=host(257,{scrambledIds:true}),L=h.root.SchoolLazyMedia723,D=h.root.SchoolDelta250,before=L.cloneJson(h.database),plainBefore=h.expand(JSON.parse(L.stringify(before))),n=native(h);edit(h.database.monthlyAssessments);assert.deepEqual(json(D.diff(before,h.database)),json(D.diff(plainBefore,h.plain())));assert.equal(n.views.size,0);assert(n.counts.opens>0);assert.equal(n.counts.reads,0);}
 for(const rows of [[{id:1,score:0},{id:2,score:0}],[{id:'same',score:0},{id:'same',score:1}],[{id:'a',score:0},null]]){const h=host(1);setRows(h,rows);const L=h.root.SchoolLazyMedia723,D=h.root.SchoolDelta250,before=L.cloneJson(h.database),plainBefore=h.expand(JSON.parse(L.stringify(before))),n=native(h);h.database.monthlyAssessments[0].score=99;assert.deepEqual(json(D.diff(before,h.database)),json(D.diff(plainBefore,h.plain())));assert.equal(n.counts.unsupported,1);assert.equal(n.views.size,0);}
});

test('a failed native uniqueness proof is never replaced by an unverified page scan',()=>{
 const h=host(257),L=h.root.SchoolLazyMedia723,R=h.root.SchoolLazyRecords725,before=L.cloneJson(h.database),n=native(h,{response:(request,response)=>request.action==='open'?{...response,count:258}:undefined});
 assert.throws(()=>R.sameKeyedRows(before.monthlyAssessments,h.database.monthlyAssessments),error=>error.code==='LOCAL_RECORD_PAGE_UNAVAILABLE725');assert.equal(h.counts.pages,0);assert.equal(n.counts.reads,0);assert.equal(n.counts.closes,1);assert.equal(n.views.size,0);
});

test('large dirty descriptors upload bounded UTF-16 chunks without expanding lazy attachment bodies',()=>{
 const h=host(257);let bodiesAtOpen=null;const n=native(h,{response:request=>{if(request.action==='finish')bodiesAtOpen=h.counts.bodies;}});h.database.monthlyAssessments[4].score=123;h.database.monthlyAssessments[130].nested.text=('عربي 🏫 \\"\n').repeat(12000);const expected=h.signature(h.plain()),blobReads=h.counts.bodies;
 assert.equal(h.signature(h.database),expected);assert.equal(n.counts.begins,1);assert(n.counts.appends>2);assert.equal(n.counts.finishes,1);assert.equal(n.uploads.size,0);assert.equal(n.views.size,0);assert.equal(bodiesAtOpen,blobReads);assert.equal(h.counts.bodies,blobReads);assert.equal(h.counts.proofs,1);
 const chunks=n.calls.filter(call=>call.action==='append');assert(chunks.every(call=>call.chunk.length<=8192&&wellFormed(call.chunk)));const uploaded=JSON.parse(chunks.map(call=>call.chunk).join(''));assert(uploaded.descriptor.pages[0].rows[4].data.$schoolLazyBlob723);assert(!JSON.stringify(uploaded).includes(h.bodies.values().next().value));
});

test('bad upload acknowledgments cancel the upload and do not switch to page fallback',()=>{
 for(const change of [response=>({...response,next:response.next+1}),response=>({...response,upload:'f'.repeat(64)})]){const h=host(257),n=native(h,{response:(request,response)=>request.action==='append'?change(response):undefined});h.database.monthlyAssessments[130].nested.text='x'.repeat(100000);const reads=h.counts.pages;
  assert.throws(()=>h.signature(h.database),error=>error.code==='LOCAL_RECORD_PAGE_UNAVAILABLE725');assert.equal(n.counts.cancels,1);assert.equal(n.counts.finishes,0);assert.equal(n.uploads.size,0);assert(h.counts.pages-reads<=1);
 }
});

test('tampered tokens, counts, offsets, empty batches and native errors fail without a legacy fallback',()=>{
 const cases=[
  (request,response)=>request.action==='open'?{...response,token:'bad'}:undefined,
  (request,response)=>request.action==='open'?{...response,count:999}:undefined,
  (request,response)=>request.action==='read'?{...response,token:'f'.repeat(64)}:undefined,
  (request,response)=>request.action==='read'?{...response,after:response.after+1}:undefined,
  (request,response)=>request.action==='read'?{...response,next:response.next+1}:undefined,
  (request,response)=>request.action==='read'?{...response,rows:[],next:response.after}:undefined,
  (request,response)=>request.action==='read'?{...response,error:'original page verification failed'}:undefined,
  (request,response)=>{if(request.action==='read')throw Error('native integrity failure725');},
 ];
 for(const response of cases){const h=host(257),n=native(h,{response});assert.throws(()=>h.signature(h.database));assert.equal(h.counts.pages,0);assert.equal(n.counts.unsupported,0);}
});

test('generation changes around native calls abort the canonical view',()=>{
 for(const action of ['open','read']){const h=host(257),n=native(h,{response:(request,response)=>{if(request.action===action)h.root.__schoolUiGeneration313='CHANGED725';}});assert.throws(()=>h.signature(h.database),error=>error.code==='LOCAL_RECORD_PAGE_UNAVAILABLE725');assert.equal(h.counts.pages,0);assert.equal(n.counts.unsupported,0);}
});

test('canonical views open on first row, close on last, and reopen the same snapshot',()=>{
 const h=host(3),n=native(h),R=h.root.SchoolLazyRecords725,source=h.database.monthlyAssessments,view=R.mapView(source,value=>json(value),true);assert.equal(n.counts.opens,0);assert.equal(R.isArray(view),false);assert.equal(R.projectArray(view),null);
 const first=JSON.stringify(view);assert.equal(n.counts.opens,1);assert.equal(n.views.size,0);source[0].score=999;assert.equal(JSON.stringify(view),first);assert.equal(n.counts.opens,2);assert.equal(n.counts.closes,2);assert.equal(source[0].score,999);source.length=2;assert.throws(()=>JSON.stringify(view),error=>error.code==='LOCAL_RECORD_PAGE_UNAVAILABLE725');
});

test('worker endpoint preserves the native capability token for normal and bootstrap pages',()=>{
 for(const prefix of ['','bootstrap_']){const h=host(257,{scrambledIds:true}),expected=h.signature(h.plain()),n=native(h),token='private-route-capability725';h.root.document=undefined;h.root.SchoolLazyRecords725.configure({enabled:true,generation:h.root.__schoolUiGeneration313,pageUrl:'https://school.local/__school_'+prefix+'page725?token='+token,canonical:true});
  h.root.XMLHttpRequest=class{open(method,address,synchronous){assert.equal(method,'GET');assert.equal(synchronous,false);this.address=new URL(address);}send(){assert.equal(this.address.origin,'https://school.local');this.status=200;if(this.address.pathname==='/__school_blob_signatures723'){this.responseText=h.root.SchoolAppHost.textProofBatch724(this.address.searchParams.get('generation'),Number(this.address.searchParams.get('after')),Number(this.address.searchParams.get('count')));return;}if(this.address.pathname==='/__school_blob723'){this.responseText=h.root.SchoolAppHost.readBlob723(this.address.searchParams.get('generation'),this.address.searchParams.get('sha'));return;}assert.equal(this.address.pathname,'/__school_'+prefix+'canonical725');assert.equal(this.address.searchParams.get('token'),token);this.responseText=n.call(this.address.searchParams.get('generation'),this.address.searchParams.get('request'));}};
  assert.equal(h.signature(h.database),expected);assert.equal(n.counts.opens,1);assert.equal(n.counts.closes,1);
 }
});

test('configured native handler and older hosts both retain the original signature',()=>{
 const older=host(257,{scrambledIds:true}),expected=older.signature(older.plain());assert.equal(older.signature(older.database),expected);assert.equal(older.root.SchoolLazyRecords725.metrics().canonical.nativeViews,0);
 const h=host(257,{scrambledIds:true}),wanted=h.signature(h.plain()),n=native(h);h.root.document=undefined;h.root.SchoolLazyRecords725.configure({enabled:true,generation:h.root.__schoolUiGeneration313,pageUrl:'https://school.local/__school_page725',canonicalCall:n.call});h.root.document={};assert.equal(h.signature(h.database),wanted);assert.equal(n.counts.opens,1);
});


test('a negotiated window reduces native reads and reports verified progress without changing the business signature',()=>{
 const h=host(1),records=h.root.SchoolLazyRecords725,events=[];
 setRows(h,Array.from({length:2050},(_,i)=>({id:String(2050-i).padStart(6,'0'),score:i%17})));
 const expected=h.signature(h.plain());
 const bridge=native(h,{wide:true,batch:1024,response:(q,reply)=>q.action==='open'?{...reply,windowRows726:1024}:reply});
 const stop=records.observeCanonicalReads726(p=>events.push(p));
 assert.equal(h.signature(h.database),expected);stop();
 assert.equal(bridge.calls.filter(q=>q.action==='read-window726').length,3);
 assert.ok(events.length>0&&events.every(p=>p.generation===h.root.__schoolUiGeneration313&&p.pages>0&&p.bytes>0));
 const previous=events.length;
 assert.equal(h.signature(h.database),expected);
 assert.equal(events.length,previous);
});
