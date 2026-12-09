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
// Execute the packaged worker, local diagnostic handling and actual legacy
// signature functions. No native transport, credentials or real school data.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const test=require('node:test');
const APP=path.resolve(__dirname,'../..');
const SECRET='SENSITIVE-SCHOOL-CREDENTIAL-TOKEN https://private.invalid/secret/path';
const tests=path.join(APP,'Tests/FirstDownload724/native-stage.test.cjs');
const helper=vm.createContext({require:name=>name==='node:test'?()=>{}:require(name),__dirname:path.dirname(tests),console,setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,URL,URLSearchParams,TextEncoder,TextDecoder,structuredClone,Buffer});
vm.runInContext(fs.readFileSync(tests,'utf8'),helper,{filename:tests});
const H=vm.runInContext('({host,final,metadata,token,generation,workerAssets,source})',helper);
const sha=text=>crypto.createHash('sha256').update(text).digest('hex');
function proof(text){let f=2166136261,d=5381,m=0x9e3779b9;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);f=Math.imul(f^c,16777619);d=((d<<5)+d)^c;m=Math.imul(m^c,2246822519);}return{sha:sha(text),bytes:Buffer.byteLength(text),signature:`@binary:${text.length}:${f>>>0}:${d>>>0}`,fingerprint:[text.length,f>>>0,m>>>0]};}
async function run(name,make,options={}){
 const h=H.host(),bodies=new Map(),reads={snapshot:0,summary:0,body:0},messages=[];
 const media=text=>{const hash=sha(text);bodies.set(hash,text);return{$schoolLazyBlob723:hash,bytes:Buffer.byteLength(text)};};
 const db=H.metadata();db.students=[{id:'S1',name:'طالب تجريبي'}];make(db,media);
 const response=H.final();response.nativeBootstrapComplete724.signatureUrl='https://school.local/__school_bootstrap_signatures724?token='+H.token;
 const urls=new Map();let serial=0,context;
 h.w.Blob=class{constructor(parts){this.parts=parts;}};
 h.w.URL=class extends URL{static createObjectURL(blob){const url='blob:diagnosis-'+(++serial);urls.set(url,blob.parts.join(''));return url;}static revokeObjectURL(url){urls.delete(url);}};
 h.w.Worker=class{constructor(url){const owner=this,w={console,setTimeout,clearTimeout,TextEncoder,TextDecoder,URL,crypto:crypto.webcrypto,postMessage(value){if(value.failed724&&options.forgedFailure)value={...value,...options.forgedFailure};messages.push(structuredClone(value));queueMicrotask(()=>owner.onmessage?.({data:structuredClone(value)}));}};w.globalThis=w;
  w.XMLHttpRequest=class{open(method,address,async){if(options.openThrow)throw Object.assign(Error(SECRET),{code:SECRET});assert.equal(method,'GET');assert.equal(async,false);this.url=new URL(address);}send(){assert.equal(this.url.origin,'https://school.local');assert.equal(this.url.searchParams.get('token'),H.token);assert.equal(this.url.searchParams.get('generation'),H.generation);this.status=200;
   if(this.url.pathname==='/__school_bootstrap724'){reads.snapshot++;if(options.snapshotThrow)throw Object.assign(Error(SECRET),{code:SECRET});this.responseText=JSON.stringify(db);if(options.snapshotStatus)this.status=options.snapshotStatus;if(options.snapshotText!==undefined)this.responseText=options.snapshotText;}
   else if(this.url.pathname==='/__school_bootstrap_signatures724'){reads.summary++;const after=Number(this.url.searchParams.get('after')),all=[...bodies.values()].map(proof),items=all.slice(after,after+512),next=after+items.length;const batch={version:1,generation:H.generation,after,next,total:all.length,complete:next===all.length,items};options.summary?.(batch);this.responseText=options.summaryText===undefined?JSON.stringify(batch):options.summaryText;if(options.summaryStatus)this.status=options.summaryStatus;}
   else{assert.equal(this.url.pathname,'/__school_bootstrap_blob724');reads.body++;this.responseText=bodies.get(this.url.searchParams.get('sha'));if(options.bodyStatus)this.status=options.bodyStatus;if(options.bodyText!==undefined)this.responseText=options.bodyText;}
  }};
  context=vm.createContext(w);vm.runInContext(urls.get(url),context,{filename:'exact-packaged-worker724.js'});if(options.missingHasOwn)vm.runInContext('Object.hasOwn=undefined',context);if(options.hydrateThrow)context.SchoolLazyMedia723.hydrate=()=>{throw Object.assign(Error(SECRET),{code:SECRET});};if(options.signatureThrow)context.SchoolSignatureWorker367=()=>{throw Object.assign(Error(SECRET),{code:SECRET});};
 }
 postMessage(value){queueMicrotask(()=>context.onmessage({data:structuredClone(value)}));}terminate(){context.onmessage=()=>{};}};
 h.load('operation-delta250.js');const admin=H.source('admin-auto-sync.js');vm.runInContext(signatureDeclarations730(admin)+'\n'+admin.slice(admin.indexOf('function signatureHash('),admin.indexOf('function adoptSignatureCandidate368(')),h.context);
 h.w.__schoolBackgroundWorkerSource349=H.workerAssets.map(H.source).join('\n');
 const stage=h.w.SchoolNativeBootstrap724.selection(response);
 function expand(v){if(v&&typeof v==='object'){if(Object.keys(v).length===2&&v.$schoolLazyBlob723)return bodies.get(v.$schoolLazyBlob723);if(Array.isArray(v))return v.map(expand);return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,expand(x)]));}return v;}
 let expected;try{expected=h.w.signatureCore(expand(db),true,true,true,false,true,false,true);}catch(e){expected='plain-error:'+e.name;}
 const before=JSON.stringify(h.w.db);
 try{const result=await h.w.SchoolNativeBootstrap724.signature(stage,()=>{});assert.equal(result,expected);return{name,ok:true,exactLegacySignature:true,reads,liveWorkspaceUnchanged:JSON.stringify(h.w.db)===before};}
 catch(e){return{name,ok:false,code:e.code,message:e.message,diagnostic:e.diagnostic724,phase:e.phase724,reason:e.reason724,status:e.status724,reads,failed:messages.find(m=>m.failed724),liveWorkspaceUnchanged:JSON.stringify(h.w.db)===before};}
}

const ascii='data:image/png;base64,'+'A'.repeat(70000),unicode='data:text/plain;base64,'+'عربي 🏫 e\u0301 \u0000 \u2028 \u2029 '.repeat(4000);
const attachment=(db,media)=>db.studentAttachments292=[{id:'A1',studentId:'S1',name:'شهادة 🏫.pdf',data:media(ascii)}];
const valid=[
 ['ordinary-data',attachment],['no-attachments',()=>{}],
 ['unicode-data',(db,m)=>db.studentAttachments292=[{id:'A1',data:m(unicode)}]],
 ['photo-logo',(db,m)=>{db.settings.logo=m(ascii);db.students[0].photo=m(ascii);db.users[0].photo=m(unicode);}],
 ['array-strings',(db,m)=>{db.photos=[m(ascii),m(unicode)];}],
 ['nested-media',(db,m)=>{db.rows=[{id:'R1',details:{description:'عربي',data:m(unicode),photo:m(ascii)},pictures:[m(unicode)]}];}],
 ['bom-text',(db,m)=>{db.rows=[{id:'R1',data:m('\ufeff'+ascii),photo:m('\ufeff'+unicode)}];}],
 ['unicode-boundary',(db,m)=>{db.rows=[{id:'R1',data:m('data:text/plain;base64,'+'A'.repeat(65535)+'🏫ع'),photo:m('data:text/plain;base64,'+'A'.repeat(65534)+'🏫ع')}];}]
];
for(const [name,make]of valid)test('diagnostics preserve exact legacy signature: '+name,async()=>{
 const result=await run(name,make);assert.equal(result.ok,true);assert.equal(result.exactLegacySignature,true);assert.equal(result.liveWorkspaceUnchanged,true);
});
const faults=[
 ['snapshot-open',attachment,{openThrow:true},'snapshot','read'],
 ['snapshot-send',attachment,{snapshotThrow:true},'snapshot','read',200],
 ['snapshot-http403',attachment,{snapshotStatus:403},'snapshot','status',403],
 ['snapshot-empty',attachment,{snapshotText:''},'snapshot','empty'],
 ['snapshot-size',attachment,{snapshotText:' '.repeat(32*1024*1024+1)},'snapshot','size'],
 ['snapshot-json',attachment,{snapshotText:'{'+SECRET},'parse','failed'],
 ['school-identity',(db,m)=>{attachment(db,m);db.settings.schoolCode='SCH-OTHERXX';},{},'identity','mismatch'],
 ['device-journal',(db,m)=>{attachment(db,m);db._localSync302={secret:SECRET};},{},'identity','mismatch'],
 ['account-identity',(db,m)=>{attachment(db,m);db.users[0].id='OTHER';},{},'account','mismatch'],
 ['ambiguous-account',(db,m)=>{attachment(db,m);db.users.push({...db.users[0],id:'OTHER'});},{},'account','mismatch'],
 ['hydrate-error',attachment,{hydrateThrow:true},'hydrate','failed'],
 ['summary-http403',attachment,{summaryStatus:403},'summary','status',403],
 ['summary-json',attachment,{summaryText:'{'+SECRET},'summary','failed'],
 ['summary-generation',attachment,{summary:batch=>{batch.generation='REVOKED';}},'summary','failed'],
 ['signature-error',attachment,{signatureThrow:true},'signature','failed'],
 ['photo-http403',(db,m)=>{db.students[0].photo=m(ascii);},{bodyStatus:403},'signature','status',403],
 ['photo-length',(db,m)=>{db.students[0].photo=m(ascii);},{bodyText:'short'},'signature','failed'],
 ['missing-worker-api',attachment,{missingHasOwn:true},'identity','failed']
];
for(const [name,make,options,phase,reason,status]of faults)test('failed stage has a safe stable diagnostic: '+name,async()=>{
 const result=await run(name,make,options);assert.equal(result.ok,false);assert.equal(result.liveWorkspaceUnchanged,true);
 assert.equal(result.phase,phase);assert.equal(result.reason,reason);assert.equal(result.status,status);
 assert.equal(result.failed.phase724,phase);assert.equal(result.failed.reason724,reason);assert.equal(result.failed.status724,status);
 assert.equal(result.diagnostic,'FD724-'+phase.toUpperCase()+'-'+reason.toUpperCase()+(status===undefined?'':status));
 assert(result.message.includes('لم تُفتح المدرسة'));assert(result.message.includes(result.diagnostic));
 assert(['LOCAL_MEDIA_UNAVAILABLE723','NATIVE_BOOTSTRAP_SIGNATURE724'].includes(result.code));
 const text=JSON.stringify(result);for(const value of [SECRET,H.token,'SCH-OTHERXX','مدير تجريبي','https://school.local',ascii.slice(0,100),unicode.slice(0,100)])assert(!text.includes(value));
 assert(Object.keys(result.failed).every(key=>['failed724','code','phase724','reason724','status724'].includes(key)));
 if(status===403)assert(!/تالف|سعة|ذاكرة|حجم|تجاوز/.test(result.message),'HTTP403 must not guess the native cause');
});
test('main thread normalizes unknown worker details without displaying them',async()=>{
 const result=await run('forged-worker-detail',attachment,{snapshotStatus:403,forgedFailure:{phase724:SECRET,reason724:SECRET,status724:SECRET,code:SECRET}});
 assert.equal(result.ok,false);assert.equal(result.diagnostic,'FD724-WORKER-FAILED');assert.equal(result.code,'NATIVE_BOOTSTRAP_SIGNATURE724');assert(!result.message.includes(SECRET));assert.equal(result.liveWorkspaceUnchanged,true);
});
test('main thread refuses invalid status values and phase/reason combinations',async()=>{
 for(const status of [-1,200.5,600,Infinity,SECRET]){const r=await run('invalid-status',attachment,{snapshotStatus:403,forgedFailure:{status724:status}});assert.equal(r.status,undefined);assert.equal(r.diagnostic,'FD724-SNAPSHOT-STATUS');}
 const r=await run('invalid-reason',attachment,{snapshotStatus:403,forgedFailure:{phase724:'parse',reason724:'size',status724:403}});assert.equal(r.diagnostic,'FD724-PARSE-FAILED');assert.equal(r.status,undefined);
});
