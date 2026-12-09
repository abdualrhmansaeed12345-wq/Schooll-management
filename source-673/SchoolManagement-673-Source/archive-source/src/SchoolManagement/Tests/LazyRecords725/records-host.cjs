'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw'),source=name=>fs.readFileSync(path.join(raw,name),'utf8'),sha=value=>crypto.createHash('sha256').update(value).digest('hex');
function host(count=1025,options={}){
 const pages=new Map(),bodies=new Map(),counts={pages:0,bodies:0,hashes:0};
 const root={document:{},console,setTimeout,clearTimeout,setInterval,clearInterval,TextEncoder,TextDecoder,URL,crypto:crypto.webcrypto,__schoolLazyBlobs723:true,__schoolLazyRecords725:true,__schoolUiGeneration313:'RECORDS725',__schoolLazyPageUrl725:'https://school.local/__school_page725',__schoolLazyBlobUrl723:'https://school.local/__school_blob723'};
 root.window=root;root.globalThis=root;const context=vm.createContext(root),load=name=>vm.runInContext(source(name),context,{filename:name});
 const ref=value=>{const hash=sha(value);bodies.set(hash,value);return {$schoolLazyBlob723:hash,bytes:Buffer.byteLength(value)};};
 const rows=Array.from({length:count},(_,i)=>({id:'R'+String(options.scrambledIds?(Math.imul(i,2654435761)>>>0):count-i).padStart(10,'0'),yearId:'Y'+i%6,studentId:'S'+i%5,score:i%100,nested:{status:'approved',text:'عربي 🏫 '+i},...(i===4?{data:ref('data:text/plain;base64,'+'Q'.repeat(300))}:{})}));
 function compact(list){const parts=[],logical=[];for(let at=0;at<list.length;at+=128){const json=JSON.stringify(list.slice(at,at+128)),hash=sha(json);parts.push(hash);pages.set(hash,json);logical.push(sha(JSON.stringify(expand(JSON.parse(json)))));}return {marker:{$schoolLazyArray725:1,count:list.length,parts},logical};}
 function expand(value){if(value&&typeof value==='object'){if(value.$schoolLazyBlob723){assert(bodies.has(value.$schoolLazyBlob723));return bodies.get(value.$schoolLazyBlob723);}if(value.$schoolLazyArray725===1){const list=value.parts.flatMap(hash=>JSON.parse(pages.get(hash)));list.length=value.count;for(const page of value.pages||[])page.rows.forEach((row,offset)=>list[page.index*128+offset]=row);return list.map(expand);}if(Array.isArray(value))return value.map(expand);return Object.fromEntries(Object.keys(value).map(key=>[key,expand(value[key])]));}return value;}
 const stored=compact(rows),header={settings:{schoolCode:'SCH-ABCDEFGH',academicYearId:'Y5',schoolName:'Original',demoOffline:false},users:[{id:'U1',username:'admin',role:'admin',active:true}],students:[{id:'S1',name:'Original pupil'}],monthlyAssessments:stored.marker,v12:{operationLedger:[]}};
 root.SchoolAppHost={readPage725(generation,hash){assert.equal(generation,root.__schoolUiGeneration313);counts.pages++;assert(pages.has(hash));return pages.get(hash);},readBlob723(generation,hash){assert.equal(generation,root.__schoolUiGeneration313);counts.bodies++;return bodies.get(hash);},hashJson723(generation,json){assert.equal(generation,root.__schoolUiGeneration313);counts.hashes++;return sha(JSON.stringify(expand(JSON.parse(json))));}};
 for(const name of ['lazy-records725.js','lazy-media723.js','operation-delta250.js','local-baseline428.js','local-save-parts403.js'])load(name);
 const admin=source('admin-auto-sync.js');
 // The actual Worker source also uses these declarations from later in the
 // coordinator. A partial signature host must retain the same hoisted code.
 function declaration(name){const start=admin.indexOf('function '+name+'(');assert(start>=0,name);let end=start;
  for(;;){end=admin.indexOf('\n',end+1);if(end<0)end=admin.length;const exact=admin.slice(start,end);
   try{new vm.Script('('+exact+')');return exact;}catch(error){if(end===admin.length)throw error;}}}
 const late=['signatureV249','legacySignature','verifyBaselineWorker730'].map(declaration).join('\n');
 vm.runInContext(late+'\n'+admin.slice(admin.indexOf('function signatureHash('),admin.indexOf('async function warmSignature367(')),context);
 const database=root.SchoolLazyMedia723.hydrate(vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(header))+')',context));
 const plain=()=>vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(expand(JSON.parse(root.SchoolLazyMedia723.stringify(database)))))+')',context);
 return {root,context,load,database,plain,counts,pages,bodies,stored,rows,expand,sha,signature:value=>root.signatureCore(value,true,true,true,false,true,false,true)};
}

function background(h){
 const urls=new Map();let serial=0;const statistics={packets:0,maxPacketBytes:0};
 h.root.Blob=class{constructor(parts){this.parts=parts;}};
 h.root.URL=class extends URL{static createObjectURL(blob){const id='blob:records-'+(++serial);urls.set(id,blob.parts.join(''));return id;}static revokeObjectURL(id){urls.delete(id);}};
 const transfer=(value,context)=>{const detached=structuredClone(value),json=JSON.stringify(detached);statistics.packets++;statistics.maxPacketBytes=Math.max(statistics.maxPacketBytes,Buffer.byteLength(json));return vm.runInContext('JSON.parse('+JSON.stringify(json)+')',context);};
 h.root.Worker=class{
  constructor(url){const owner=this,w={console,setTimeout,clearTimeout,TextEncoder,TextDecoder,URL,crypto:crypto.webcrypto,btoa:value=>Buffer.from(value,'binary').toString('base64'),postMessage(value){queueMicrotask(()=>owner.onmessage?.({data:transfer(value,h.context)}));}};w.globalThis=w;
   w.XMLHttpRequest=class{open(method,address,async){assert.equal(method,'GET');assert.equal(async,false);this.address=new URL(address);}send(){const url=this.address;assert.equal(url.origin,'https://school.local');this.status=200;const generation=url.searchParams.get('generation'),hash=url.searchParams.get('sha');if(url.pathname==='/__school_page725')this.responseText=h.root.SchoolAppHost.readPage725(generation,hash);else if(url.pathname==='/__school_blob723')this.responseText=h.root.SchoolAppHost.readBlob723(generation,hash);else throw Error('Unexpected worker endpoint');}};
   this.context=vm.createContext(w);vm.runInContext(urls.get(url),this.context);
  }
  postMessage(value){const detached=transfer(value,this.context);queueMicrotask(()=>Promise.resolve(this.context.onmessage({data:detached})).catch(error=>this.onerror?.(error)));}
  terminate(){this.context.onmessage=()=>{};}
 };
 const main=fs.readFileSync(path.join(raw,'../../MainPage.cs'),'utf8'),assets=[...main.match(/string\[\] workerAssets\s*=\s*\{([^}]+)\}/)[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]);
 Object.assign(h.root,{__schoolBackgroundProtocol368:1,__schoolNativeHost:true,__schoolNativeSaveParts403:true,__schoolNativeSaveJournal408:true,__schoolNativeSaveJournal648:true,__schoolNativeJournalPayload650:true,__schoolNativeBaseline428:true,__schoolNativeSaveGeneration:1,__schoolBackgroundWorkerSource349:assets.map(source).join('\n')});
 h.load('background-sync349.js');return {api:h.root.SchoolBackgroundSync349,statistics};
}
module.exports={host,background};
