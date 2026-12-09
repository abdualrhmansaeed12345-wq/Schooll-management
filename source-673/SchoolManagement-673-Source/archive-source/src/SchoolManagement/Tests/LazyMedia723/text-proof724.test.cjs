'use strict';
// Match the declarations hoisted by the full production coordinator. These
// are exact source slices, including the Worker's legacy baseline verifier.
function signatureDeclarations730(source){
 return ['signatureV249','legacySignature','verifyBaselineWorker730'].map(name=>{
  const start=source.indexOf('function '+name+'(');if(start<0)throw Error('Production signature dependency was not found: '+name);let end=start;
  for(;;){end=source.indexOf('\n',end+1);if(end<0)end=source.length;const exact=source.slice(start,end);
   try{new vm.Script('('+exact+')');return exact;}catch(error){if(end===source.length)throw error;}}
 }).join('\n');
}
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw'),source=name=>fs.readFileSync(path.join(raw,name),'utf8');
const sha=text=>crypto.createHash('sha256').update(text).digest('hex');
// The native verifier sees UTF-8 chunks. This fixture deliberately splits UTF-8
// code points; its result is compared with the shipped UTF-16 JS algorithms.
function fixtureProof(text,chunk=65536){
 const bytes=Buffer.from(text),decoder=new TextDecoder('utf-8',{fatal:true});let units=0,fnv=2166136261,djb=5381,other=0x9e3779b9;
 const feed=s=>{units+=s.length;for(let i=0;i<s.length;i++){const code=s.charCodeAt(i);fnv=Math.imul(fnv^code,16777619);djb=((djb<<5)+djb)^code;other=Math.imul(other^code,2246822519);}};
 for(let at=0;at<bytes.length;at+=chunk)feed(decoder.decode(bytes.subarray(at,at+chunk),{stream:true}));feed(decoder.decode());
 return{sha:sha(text),bytes:bytes.length,signature:`@binary:${units}:${fnv>>>0}:${djb>>>0}`,fingerprint:[units,fnv>>>0,other>>>0]};
}
function host(){
 const bodies=new Map(),counts={mainReads:0,workerReads:0,mainBatches:0,workerBatches:0,hashes:0},root={document:{},console,setTimeout,clearTimeout,setInterval,clearInterval,TextEncoder,TextDecoder,URL,crypto:crypto.webcrypto,
  __schoolLazyBlobs723:true,__schoolUiGeneration313:'GEN723',__schoolLazyBlobUrl723:'https://school.local/__school_blob723',__schoolLazySignatureUrl723:'https://school.local/__school_blob_signatures723'};
 root.window=root;root.globalThis=root;const context=vm.createContext(root),load=name=>vm.runInContext(source(name),context,{filename:name});
 let transform=batch=>batch,selection=null;
 const batch=(generation,after,count)=>{assert.equal(generation,root.__schoolUiGeneration313);assert.equal(count,512);const all=[...bodies.values()].map(value=>fixtureProof(value));const selected=selection?all.filter(selection):all,items=selected.slice(after,after+count),next=after+items.length;
  return JSON.stringify(transform({version:1,generation,after,next,total:selected.length,complete:next===selected.length,items}));};
 function expand(value){if(value&&typeof value==='object'){if(Object.keys(value).length===2&&typeof value.$schoolLazyBlob723==='string'){assert(bodies.has(value.$schoolLazyBlob723));return bodies.get(value.$schoolLazyBlob723);}if(Array.isArray(value))return value.map(expand);return Object.fromEntries(Object.keys(value).map(key=>[key,expand(value[key])]))}return value;}
 root.SchoolAppHost={readBlob723(generation,id){assert.equal(generation,root.__schoolUiGeneration313);counts.mainReads++;return bodies.get(id);},hashJson723(generation,json){assert.equal(generation,root.__schoolUiGeneration313);counts.hashes++;return sha(JSON.stringify(expand(JSON.parse(json))));},textProofBatch724(generation,after,count){counts.mainBatches++;return batch(generation,after,count);}};
 load('lazy-media723.js');load('operation-delta250.js');load('local-baseline428.js');
 const admin=source('admin-auto-sync.js');vm.runInContext(signatureDeclarations730(admin)+'\n'+admin.slice(admin.indexOf('function signatureHash('),admin.indexOf('function adoptSignatureCandidate368(')),context);
 const reference=text=>{const digest=sha(text);bodies.set(digest,text);return{$schoolLazyBlob723:digest,bytes:Buffer.byteLength(text)};};
 const database=(count=1)=>{const db={settings:{schoolCode:'SCH-ABCDEFGH',schoolName:'Original',demoOffline:false},students:[{id:'S1',name:'Pupil'}],studentAttachments292:Array.from({length:count},(_,i)=>({id:'A'+i,studentId:'S1',name:'Attachment '+i,data:reference('data:text/plain;base64,'+i+'A'.repeat(300))}))};return root.SchoolLazyMedia723.hydrate(vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(db))+')',context));};
 return{root,context,load,bodies,counts,batch,expand,reference,database,L:root.SchoolLazyMedia723,transform:fn=>transform=fn,select:fn=>selection=fn,signature:db=>root.signatureCore(db,true,true,true,false,true,false,true)};
}
function background(h){
 const urls=new Map();let serial=0;const workers=[];
 h.root.Blob=class{constructor(parts){this.parts=parts;}};h.root.URL=class extends URL{static createObjectURL(blob){const id='blob:proof-'+(++serial);urls.set(id,blob.parts.join(''));return id;}static revokeObjectURL(id){urls.delete(id);}};
 h.root.Worker=class{constructor(url){const owner=this,w={console,setTimeout,clearTimeout,TextEncoder,TextDecoder,URL,crypto:crypto.webcrypto,btoa:text=>Buffer.from(text,'binary').toString('base64'),postMessage(message){queueMicrotask(()=>owner.onmessage?.({data:structuredClone(message)}));}};w.globalThis=w;
  w.XMLHttpRequest=class{open(method,address,async){assert.equal(method,'GET');assert.equal(async,false);this.address=new URL(address);}send(){const url=this.address;assert.equal(url.origin,'https://school.local');this.status=200;if(url.pathname==='/__school_blob_signatures723'){h.counts.workerBatches++;this.responseText=h.batch(url.searchParams.get('generation'),Number(url.searchParams.get('after')),Number(url.searchParams.get('count')));}else{assert.equal(url.pathname,'/__school_blob723');assert.equal(url.searchParams.get('generation'),h.root.__schoolUiGeneration313);h.counts.workerReads++;h.firstBodyReadStack??=new Error('unexpected media read').stack;this.responseText=h.bodies.get(url.searchParams.get('sha'));if(this.responseText===undefined)this.status=404;}}};
  this.context=vm.createContext(w);vm.runInContext(urls.get(url),this.context);workers.push(this);}
  postMessage(message){queueMicrotask(()=>this.context.onmessage({data:structuredClone(message)}));}terminate(){this.context.onmessage=()=>{};}};
 const main=fs.readFileSync(path.join(raw,'../../MainPage.cs'),'utf8'),assets=[...main.match(/string\[\] workerAssets\s*=\s*\{([^}]+)\}/)[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]);
 Object.assign(h.root,{__schoolBackgroundProtocol368:1,__schoolNativeHost:true,__schoolNativeSaveParts403:true,__schoolNativeSaveJournal408:true,__schoolNativeSaveJournal648:true,__schoolNativeJournalPayload650:true,__schoolNativeBaseline428:true,__schoolNativeSaveGeneration:1,__schoolBackgroundWorkerSource349:assets.map(source).join('\n')});
 h.load('background-sync349.js');return h.root.SchoolBackgroundSync349;
}
test('verified UTF-8 summaries preserve the exact business signature and baseline fingerprint across Unicode chunk boundaries',async()=>{
 const h=host(),values=['', 'عَرَبِيّة 🏫 e\u0301 \u2028 \u2029 \u0000 " \\ \n', 'A'.repeat(65535)+'🏫ع', 'A'.repeat(65534)+'🏫ع', 'A'.repeat(65533)+'🏫ع', 'A'.repeat(65535)+'ع'];
 const rawRows=values.map((value,i)=>({id:'R'+i,arbitraryText:h.reference(value),data:h.reference('data:text/plain;base64,'+value)})),db=h.L.hydrate({settings:{schoolCode:'SCH-ABCDEFGH'},rows:rawRows});
 await h.L.preloadTextProofs724();assert.equal(h.counts.mainBatches,1);assert.equal(h.counts.mainReads,0);
 for(const row of rawRows){const text=h.bodies.get(h.L.field(row,'arbitraryText').$schoolLazyBlob723),proof=h.L.textProof724(row,'arbitraryText');assert.equal(proof.signature,h.root.binarySignature(text));for(const chunk of [1,2,3,65535,65536])assert.deepEqual(fixtureProof(text,chunk),fixtureProof(text));}
 const plain=h.expand(JSON.parse(h.L.stringify(db)));assert.equal(h.root.SchoolLocalBaseline428.fingerprint(db),h.root.SchoolLocalBaseline428.fingerprint(plain));assert.equal(h.counts.mainReads,0);
 // Only data/dataUrl are compacted by the business signature. The other text
 // above intentionally exercises the separate exact baseline string path.
 const mediaOnly={settings:db.settings,rows:db.rows.map(row=>({id:row.id,...{data:h.L.field(row,'data')}}))};h.L.hydrate(mediaOnly);assert.equal(h.signature(mediaOnly),h.signature(h.expand(JSON.parse(h.L.stringify(mediaOnly)))));assert.equal(h.counts.mainReads,0);
});
test('the actual background worker preloads bounded summaries and prepares a cold baseline save without reading any media body',async()=>{
 const h=host(),db=h.database(1025),base=h.L.cloneJson(db),api=background(h),receipt={sha:'a'.repeat(64),sequence:'native-447',schoolId:'SCH-ABCDEFGH',isDemo:false};h.root.__schoolLocalPartsReceipt403=receipt;
 const expectedBefore=h.signature(h.expand(JSON.parse(h.L.stringify(base))));db.students[0].name='Edited';const expected=h.signature(h.expand(JSON.parse(h.L.stringify(db))));
 try{const packet=await api.packet370({database:db,schoolId:receipt.schoolId,endpoint:'https://synthetic.invalid/api/sync',known:{database:base,revision:3,signature:expectedBefore}},()=>true);
  assert.equal(packet.proof.hash,expected);assert.match(packet.payload,/^LAZY723:/);assert.equal(h.counts.workerBatches,3);assert.equal(h.counts.workerReads,0,h.firstBodyReadStack);assert.equal(h.counts.mainReads,0);assert.equal(h.counts.mainBatches,0);assert(h.counts.hashes>0);assert(packet.characters<1024*1024);
  const committed={...receipt,sha:'b'.repeat(64),sequence:'native-448'};assert.equal(await api.confirmLocalParts403(packet.localParts403.candidateId,committed),true);h.root.__schoolLocalPartsReceipt403=committed;db.settings.schoolName='Metadata only';const next=await api.packet370({database:db,schoolId:receipt.schoolId,endpoint:'https://synthetic.invalid/api/sync',known:{database:base,revision:3,signature:expectedBefore}},()=>true);assert.equal(next.localParts403.baseSha,committed.sha);assert.match(next.payload,/^PARTS403:/);assert.equal(next.proof.hash,h.signature(h.expand(JSON.parse(h.L.stringify(db)))));assert.equal(h.counts.workerBatches,3);assert.equal(h.counts.workerReads,0);assert.equal(h.counts.mainReads,0);
 }finally{api.stop();}
});
test('summary cache hits remain generation scoped and a changed document cannot accept a partially read batch',async()=>{
 const h=host(),db=h.database(3);await h.L.preloadTextProofs724();assert(h.L.textProof724(db.studentAttachments292[0],'data'));
 const sealed=h.root.SchoolLocalBaseline428.sealBase431(h.L.cloneJson(db));h.root.SchoolLocalBaseline428.fingerprint(sealed);const projected=JSON.parse(h.L.stringify(db));h.root.__schoolUiGeneration313='GEN724';assert.throws(()=>h.root.SchoolLocalBaseline428.fingerprint(sealed),{code:'LOCAL_BASELINE_INVALID428'});assert.throws(()=>h.L.textProof724(db.studentAttachments292[0],'data'),{code:'LOCAL_MEDIA_UNAVAILABLE723'});
 const current=h.L.hydrate(projected);await h.L.preloadTextProofs724();assert.equal(h.counts.mainBatches,2);assert(h.L.textProof724(current.studentAttachments292[0],'data'));assert.equal(h.counts.mainReads,0);
 const stale=host();stale.database(1);stale.transform(batch=>{stale.root.__schoolUiGeneration313='REPLACED';return batch;});await assert.rejects(stale.L.preloadTextProofs724(),{code:'LOCAL_MEDIA_UNAVAILABLE723'});
});
test('malformed, oversized, repeated and inconsistent native summary batches fail before entering the cache',async()=>{
 const changes=[batch=>({...batch,generation:'OTHER'}),batch=>({...batch,after:1}),batch=>({...batch,next:7}),batch=>({...batch,total:131073}),batch=>({...batch,complete:false}),batch=>({...batch,items:[...batch.items,batch.items[0]],next:2,total:2}),batch=>{batch.items[0].signature='@binary:10:4294967296:0';return batch;},batch=>{batch.items[0].fingerprint[1]^=1;return batch;},batch=>{batch.items[0].fingerprint[0]++;return batch;},batch=>{batch.items[0].bytes=2147483648;return batch;},batch=>{batch.items[0].sha='A'.repeat(64);return batch;}];
 for(const change of changes){const h=host();h.database();h.transform(change);await assert.rejects(h.L.preloadTextProofs724(),{code:'LOCAL_MEDIA_UNAVAILABLE723'});assert.equal(h.counts.mainReads,0);}
 const repeated=host();repeated.database(513);repeated.transform(batch=>{if(batch.after)batch.items[0]=fixtureProof(repeated.bodies.values().next().value);return batch;});await assert.rejects(repeated.L.preloadTextProofs724(),{code:'LOCAL_MEDIA_UNAVAILABLE723'});
 const length=host(),db=length.database();length.transform(batch=>{batch.items[0].bytes++;return batch;});await length.L.preloadTextProofs724();assert.throws(()=>length.L.textProof724(db.studentAttachments292[0],'data'),{code:'LOCAL_MEDIA_UNAVAILABLE723'});
});
test('only fixed local summary endpoints are accepted, and missing summaries retain real reads and exports',async()=>{
 for(const url of [null,false,17,{},'https://attacker.invalid/__school_blob_signatures723','http://school.local/__school_blob_signatures723','https://school.local:444/__school_blob_signatures723','https://school.local/__school_blob_signatures723?token=a','https://school.local/__school_bootstrap_signatures724?token=bad','https://school.local/__school_blob_signatures723#other']){const h=host();h.database();h.root.__schoolLazySignatureUrl723=url;await assert.rejects(h.L.preloadTextProofs724(),{code:'LOCAL_MEDIA_UNAVAILABLE723'});assert.equal(h.counts.mainBatches,0);}
 const h=host(),db=h.database(2),first=sha(h.bodies.values().next().value);h.select(item=>item.sha===first);await h.L.preloadTextProofs724();const plain=h.expand(JSON.parse(h.L.stringify(db)));assert.equal(h.signature(db),h.signature(plain));assert.equal(h.counts.mainReads,1);
 const exported=JSON.parse(JSON.stringify(db));assert.deepEqual(exported,plain);assert.equal(h.counts.mainReads,3);assert.equal(JSON.stringify(exported).includes('$schoolLazyBlob723'),false);
 const legacy=host(),old=legacy.database();delete legacy.root.__schoolLazySignatureUrl723;assert.equal(await legacy.L.preloadTextProofs724(),false);assert.equal(legacy.signature(old),legacy.signature(legacy.expand(JSON.parse(legacy.L.stringify(old)))));assert.equal(legacy.counts.mainReads,1);assert.equal(legacy.counts.mainBatches,0);
});
