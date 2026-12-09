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
// The real business-signature functions over a verified native projection.
// File access is confined to this synthetic test's content-addressed directory.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const [snapshot,documents,generation,mode='remote']=process.argv.slice(2);
const recordsMode=mode==='records-remote'||mode==='records-cold'||mode==='fixture-remote'||mode==='fixture-cold';
const raw=path.resolve(__dirname,'../../Resources/Raw');
globalThis.window=globalThis;globalThis.document={};
globalThis.__schoolLazyBlobs723=true;globalThis.__schoolUiGeneration313=generation;globalThis.__schoolLazyBlobUrl723='https://school.local/__school_bootstrap_blob724';
globalThis.__schoolLazyRecords725=recordsMode;globalThis.__schoolLazyPageUrl725='https://school.local/__school_bootstrap_page725';
let reads=0,bodyBytes=0,pageReads=0,pageBytes=0;
globalThis.SchoolAppHost={readBlob723(g,sha){
 if(g!==generation||!/^[a-f0-9]{64}$/.test(sha))throw Error('Invalid synthetic media capability.');
 const bytes=zlib.gunzipSync(fs.readFileSync(path.join(documents,sha+'.gz')));
 if(crypto.createHash('sha256').update(bytes).digest('hex')!==sha)throw Error('Corrupt fixture body.');
 reads++;bodyBytes+=bytes.length;return bytes.toString('utf8');
},readPage725(g,sha){
 if(!recordsMode||g!==generation||!/^[a-f0-9]{64}$/.test(sha))throw Error('Invalid synthetic record capability.');
 const bytes=fs.readFileSync(path.join(path.dirname(snapshot),'pages725',sha+'.json'));
 pageReads++;pageBytes+=bytes.length;return bytes.toString('utf8');
}};
globalThis.SchoolLazyRecords725=require(path.join(raw,'lazy-records725.js'));
globalThis.SchoolLazyMedia723=require(path.join(raw,'lazy-media723.js'));
globalThis.SchoolDelta250=require(path.join(raw,'operation-delta250.js'));
globalThis.SchoolLocalBaseline428=require(path.join(raw,'local-baseline428.js'));
const source=fs.readFileSync(path.join(raw,'admin-auto-sync.js'),'utf8');
const begin=source.indexOf('function signatureHash('),end=source.indexOf('function adoptSignatureCandidate368(');
if(begin<0||end<=begin)throw Error('Production signature source was not found.');
const data=SchoolLazyMedia723.hydrate(JSON.parse(fs.readFileSync(snapshot,'utf8')));
const signature=vm.runInThisContext('(function(){const window=globalThis;'+signatureDeclarations730(source)+'\n'+source.slice(begin,end)+';return signature;})();',{filename:'actual-admin-signature724.js'});
let result;
if(mode==='remote'||mode==='records-remote'||mode==='fixture-remote')result={signature:signature(data)};
else{
 const base=data._localSync302?.baseDatabase;
 if(!base||data._localSync302.signature!==signature(base))throw Error('Cold baseline differs from the exact downloaded server snapshot.');
 const before=JSON.parse(SchoolLazyMedia723.stringify(base)),beforeFingerprint=SchoolLocalBaseline428.fingerprint(base),packed=SchoolLocalBaseline428.pack(data),restored=SchoolLocalBaseline428.restore(packed);
 // Restoring a removed object property can append it in insertion order. The
 // established baseline contract compares every value/type/array position and
 // marker, while object-key order is intentionally canonicalized by its hashes.
 assert.deepStrictEqual(JSON.parse(SchoolLazyMedia723.stringify(restored._localSync302.baseDatabase)),before,'First baseline pack/restore changed a downloaded value or media reference.');
 if(recordsMode){
  assert(SchoolLazyRecords725.isArray(base.monthlyAssessments),'Cold history lost native page backing.');
  assert(SchoolLazyRecords725.isArray(restored._localSync302.baseDatabase.monthlyAssessments),'Restored history expanded into a full array.');
  const cloned=SchoolLazyMedia723.cloneJson(base),original=base.monthlyAssessments[129].score;
  cloned.monthlyAssessments[129].score=original+1;
  assert.equal(base.monthlyAssessments[129].score,original,'Copy-on-write edit changed the signed baseline.');
  const projected=SchoolLazyMedia723.project(cloned.monthlyAssessments);
  assert.equal(projected.pages.length,1,'One record edit expanded unchanged history pages.');
 }
 if(SchoolLocalBaseline428.fingerprint(restored._localSync302.baseDatabase)!==beforeFingerprint||signature(restored._localSync302.baseDatabase)!==data._localSync302.signature)throw Error('First baseline pack/restore changed the exact baseline fingerprint or business signature.');
 result={signature:signature(base),coldBaselineVerified:true,packedBaseline:!!packed._localSync302.basePatch428};
}
process.stdout.write(JSON.stringify({...result,reads,bodyBytes,pageReads,pageBytes,recordCache:SchoolLazyRecords725.metrics(),peakRssBytes:process.resourceUsage().maxRSS*1024}));
