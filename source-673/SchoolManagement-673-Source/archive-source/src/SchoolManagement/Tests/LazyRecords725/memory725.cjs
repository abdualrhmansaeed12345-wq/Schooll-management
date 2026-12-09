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
// Separate process so a fixed V8 heap is an enforced gate, not an estimate.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const count=131072,mode=process.argv[2]||'public',raw=path.resolve(__dirname,'../../Resources/Raw'),source=name=>fs.readFileSync(path.join(raw,name),'utf8');
const offsets=new Map(),parts=Array.from({length:count/128},(_,i)=>{const hash=crypto.createHash('sha256').update('synthetic-page-'+i).digest('hex');offsets.set(hash,i*128);return hash;});
let reads=0;const root={document:{},console,TextEncoder,TextDecoder,URL,setTimeout,clearTimeout,crypto:crypto.webcrypto,__schoolLazyBlobs723:true,__schoolLazyRecords725:true,__schoolUiGeneration313:'MEMORY725',__schoolLazyBlobUrl723:'https://school.local/__school_blob723',__schoolLazyPageUrl725:'https://school.local/__school_page725'};root.window=root;root.globalThis=root;
root.SchoolAppHost={readPage725(generation,hash){assert.equal(generation,'MEMORY725');assert(offsets.has(hash));reads++;const at=offsets.get(hash);return JSON.stringify(Array.from({length:128},(_,offset)=>{const i=at+offset;return {id:'R'+String(mode==='scrambled'?(Math.imul(i,2654435761)>>>0):i).padStart(mode==='scrambled'?10:8,'0'),yearId:'Y'+i%6,score:i%100,text:'سجل تاريخي '+i+' '+('x'.repeat(2048))};}));}};
const context=vm.createContext(root),load=name=>vm.runInContext(source(name),context,{filename:name});
for(const name of ['lazy-records725.js','lazy-media723.js','operation-delta250.js','local-baseline428.js','v60-core.js'])load(name);
root.database=root.SchoolLazyMedia723.hydrate({settings:{schoolCode:'SCH-MEMORY'},monthlyAssessments:{$schoolLazyArray725:1,count,parts}});
if(mode==='public'){
 const selected=root.database.monthlyAssessments.filter(row=>row.yearId==='Y0');assert.equal(selected.length,Math.ceil(count/6));
 const ids=root.database.monthlyAssessments.map(row=>row.id);assert.equal(ids.length,count);assert.equal(ids[count-1],'R00131071');
 let sum=0;root.database.monthlyAssessments.forEach(row=>sum+=row.score);assert.equal(sum,Array.from({length:count},(_,i)=>i%100).reduce((a,b)=>a+b,0));
 assert.equal(root.database.monthlyAssessments.includes(selected[10]),true);selected[10].score=900;assert.equal(root.database.monthlyAssessments[60].score,900);
}else if(mode==='internal'||mode==='scrambled'){
 const original=root.SchoolLazyMedia723.cloneJson(root.database);const normalized=root.SchoolV60Core.dedupeRows(root.database.monthlyAssessments,'monthlyAssessments');assert(root.SchoolLazyRecords725.isArray(normalized));
 const admin=source('admin-auto-sync.js');vm.runInContext(signatureDeclarations730(admin)+'\n'+admin.slice(admin.indexOf('function signatureHash('),admin.indexOf('async function warmSignature367(')),context);
 const first=root.signatureCore(root.database,true,true,true,false,true,false,true);root.database.monthlyAssessments[17].score=777;
 assert.equal(root.SchoolDelta250.diff(original,root.database).length,1);const second=root.signatureCore(root.database,true,true,true,false,true,false,true);assert.notEqual(second,first);
 const baseline=root.SchoolLocalBaseline428;const fingerprint=baseline.fingerprint(original);root.database._localSync302={baseDatabase:original};const restored=baseline.restore(root.SchoolLazyMedia723.cloneJson(baseline.pack(root.database)));assert.equal(baseline.fingerprint(restored._localSync302.baseDatabase),fingerprint);assert.equal(restored.monthlyAssessments[17].score,777);assert.equal(restored._localSync302.baseDatabase.monthlyAssessments[17].score,17);
 if(mode==='scrambled'){assert(reads<100000,'Canonical signature read amplification: '+reads);const metrics=root.SchoolLazyRecords725.metrics().canonical;assert(metrics.maximumBytes<=metrics.maxBytes);assert(metrics.maximumRows<=metrics.maxRows);}
}else throw Error('Unknown memory gate');
console.log(JSON.stringify({mode,rows:count,logicalTextBytesAtLeast:count*2048,pageReads:reads,heapUsed:process.memoryUsage().heapUsed,maxRssBytes:process.resourceUsage().maxRSS*1024,cache:root.SchoolLazyRecords725.metrics()}));
