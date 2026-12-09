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
// Oracle uses the actual production business-signature and baseline functions.
// The small leaf tuple is calculated with JS charCodeAt, including surrogate
// pairs, independently of the native incremental UTF-8 decoder.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw');
let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',s=>input+=s);
process.stdin.on('end',async()=>{try{
 const request=JSON.parse(input),source=fs.readFileSync(path.join(raw,'admin-auto-sync.js'),'utf8');
 const begin=source.indexOf('function signatureHash('),end=source.indexOf('function adoptSignatureCandidate368(');
 if(begin<0||end<=begin)throw Error('Production signature source was not found.');
 globalThis.window=globalThis;globalThis.document={};
 globalThis.SchoolDelta250=require(path.join(raw,'operation-delta250.js'));
 const algorithms=vm.runInThisContext('(function(){const window=globalThis;'+signatureDeclarations730(source)+'\n'+source.slice(begin,end)+';return {signature,binarySignature};})();',{filename:'production-text-proof724.js'});
 if(request.mode==='leaves'){
  const values=request.values.map(text=>{
   let fnv=2166136261,mix=0x9e3779b9;
   for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);fnv=Math.imul(fnv^c,16777619);mix=Math.imul(mix^c,2246822519);}
   return {signature:algorithms.binarySignature(text),fingerprint:[text.length,fnv>>>0,mix>>>0],bytes:Buffer.byteLength(text,'utf8')};
  });process.stdout.write(JSON.stringify({values}));return;
 }
 if(request.mode!=='workspace')throw Error('Unknown synthetic oracle mode.');
 globalThis.__schoolLazyBlobs723=true;globalThis.__schoolUiGeneration313=request.generation;
 globalThis.__schoolLazyBlobUrl723='https://school.local/__school_blob723';
 globalThis.__schoolLazySignatureUrl723='https://school.local/__school_blob_signatures723';
 let bodyReads=0,batchReads=0;
 globalThis.SchoolAppHost={
  readBlob723(){bodyReads++;throw Error('A verified summary must not reopen the body.');},
  textProofBatch724(generation,after,count){
   if(generation!==request.generation||count!==512)throw Error('Unexpected native summary request.');
   const batch=request.batches.find(value=>value.after===after);if(!batch)throw Error('Missing exact native summary batch.');
   batchReads++;return JSON.stringify(batch);
  }
 };
 globalThis.SchoolLazyMedia723=require(path.join(raw,'lazy-media723.js'));
 const local=require(path.join(raw,'local-baseline428.js'));
 const expectedSignature=algorithms.signature(request.database),expectedFingerprint=local.fingerprint(request.database);
 const expectedBase=local.fingerprint(request.database._localSync302.baseDatabase);
 const projected=SchoolLazyMedia723.hydrate(request.projection);
 await SchoolLazyMedia723.preloadTextProofs724();
 if(algorithms.signature(projected)!==expectedSignature)throw Error('Native summaries changed the business signature.');
 if(local.fingerprint(projected)!==expectedFingerprint)throw Error('Native summaries changed the baseline fingerprint.');
 const packed=local.pack(projected),restored=local.restore(packed);
 if(!packed._localSync302.basePatch428||local.fingerprint(restored._localSync302.baseDatabase)!==expectedBase)throw Error('The exact original baseline did not survive pack/restore.');
 if(bodyReads!==0)throw Error('Cold business/baseline calculation read attachment bodies.');
 process.stdout.write(JSON.stringify({signature:expectedSignature,fingerprint:expectedFingerprint,bodyReads,batchReads,coldBaselineVerified:true}));
 }catch(error){process.stderr.write(String(error.stack||error));process.exitCode=1;}});
