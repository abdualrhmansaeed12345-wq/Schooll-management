'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const source=fs.readFileSync(process.env.SCHOOL_READ_SITE_SOURCE730||path.join(__dirname,'../../Resources/Raw/lazy-records725.js'),'utf8');
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
function fixture({document=true,native=true,registrationFails=false}={}){
 const listeners=new Map(),logs=[],order=[],root={module:{exports:{}},TextEncoder,TextDecoder,WeakRef,URL,performance,console:{info:line=>{logs.push(String(line));order.push('trace');}},__schoolNativeHost:native,__schoolLazyRecords725:true,__schoolLazyCanonical725:true,__schoolUiGeneration313:'PRIVATE-DOCUMENT-ID730',__schoolNativeSaveGeneration:1,__schoolNativeSavePending:false,__schoolNativeSaveFailed:false};
 if(document)root.document={addEventListener(name,fn){if(registrationFails)throw Error('Diagnostic registration refused');listeners.set(name,[...(listeners.get(name)||[]),fn]);}};
 root.window=root;
 const rows=[{id:'PRIVATE-STUDENT-ID730',score:10},{id:'PRIVATE-STUDENT-SECOND730',score:20}],text=JSON.stringify(rows),sha=digest(text);let pageReads=0,canonicalReads=0;
 root.SchoolAppHost={readPage725(generation,id){order.push('native-page');pageReads++;assert.equal(generation,root.__schoolUiGeneration313);assert.equal(id,sha);return text;},canonicalArray725(generation,json){order.push('native-canonical');canonicalReads++;assert.equal(generation,root.__schoolUiGeneration313);const request=JSON.parse(json),token='f'.repeat(64);if(request.action==='open')return JSON.stringify({version:1,supported:true,token,count:rows.length});if(request.action==='read'||request.action==='read-window726'){const selected=rows.slice(request.after,request.after+request.count);return JSON.stringify({version:1,token,after:request.after,next:request.after+selected.length,count:rows.length,rows:selected});}if(request.action==='close')return JSON.stringify({version:1,closed:true});throw Error('Unexpected canonical request');}};
 const context=vm.createContext(root);vm.runInContext(source,context,{filename:'file:///android_asset/lazy-records725.js'});const api=root.module.exports;
 const emit=(detail={phase:'complete',generation:root.__schoolNativeSaveGeneration,seq:1})=>{for(const fn of listeners.get('school-native-save-progress')||[])fn({detail});};
 const ack=(generation=1,overrides={})=>{root.__schoolNativeSaveGeneration=generation;root.__schoolNativeSavePending=false;root.__schoolNativeSaveFailed=false;root.__schoolNativeSaveAck={ok:true,current:true,generation,seq:String(generation),...overrides};emit({phase:'complete',generation,seq:generation});};
 function fakeStack(value){root.__syntheticStack730=value;vm.runInContext('var OriginalError730=globalThis.__originalError730||(globalThis.__originalError730=Error);Error=function(message){const error=new OriginalError730(message);Object.defineProperty(error,"stack",{get(){if(globalThis.__stackThrows730)throw new OriginalError730("Stack unavailable");globalThis.__stackReads730=(globalThis.__stackReads730||0)+1;return globalThis.__syntheticStack730;}});return error;};Error.prototype=OriginalError730.prototype;',context);}
 const stack=n=>'Error: PRIVATE-ERROR-MESSAGE730\n    at savedTimer'+n+' (file:///android_asset/academic-history292-core.js?token=PRIVATE-TOKEN730:'+String(20+n)+':4)';
 const record=()=>api.fromMarker({$schoolLazyArray725:1,count:rows.length,parts:[sha]});
 return{root,context,api,logs,order,rows,sha,emit,ack,fakeStack,stack,record,pageReads:()=>pageReads,canonicalReads:()=>canonicalReads};
}
const entries=f=>f.logs.map(line=>{assert(line.startsWith('LOCAL_READSITE730 '));return JSON.parse(line.slice('LOCAL_READSITE730 '.length));});

test('only a current successful native complete event arms tracing, including late globals',()=>{
 const f=fixture({native:null});assert.equal(typeof f.api.observeReadSite730,'function');f.fakeStack(f.stack(1));
 for(let i=0;i<10000;i++)f.api.observeReadSite730('page');
 assert.equal(f.root.__stackReads730||0,0,'Pre-ACK reads must spend no stack budget');
 f.root.__schoolNativeHost=true;
 const invalid=[{ok:false},{current:false},{generation:2},{generation:NaN}];
 for(const override of invalid){f.root.__schoolNativeSaveAck={ok:true,current:true,generation:1,seq:'1',...override};f.emit();f.api.observeReadSite730('page');}
 f.root.__schoolNativeSaveAck={ok:true,current:true,generation:1,seq:'1'};
 f.emit({phase:'sqlite',generation:1,seq:1});f.api.observeReadSite730('page');
 f.emit({phase:'complete',generation:1,seq:2});f.api.observeReadSite730('page');
 f.root.__schoolNativeSavePending=true;f.emit();f.api.observeReadSite730('page');
 f.root.__schoolNativeSavePending=false;f.root.__schoolNativeSaveFailed=true;f.emit();f.api.observeReadSite730('page');
 assert.equal(f.logs.length,0);
 f.root.__schoolNativeSaveFailed=false;f.ack();f.api.observeReadSite730('page');assert.equal(entries(f).length,1);
});

test('real native ACK callback arms before its confirmed callback',()=>{
 const f=fixture(),index=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/index.html'),'utf8'),start=index.indexOf('window.v138NativeDbSaveComplete=function('),end=index.indexOf('window.v139RetryNativeSave=',start);
 assert(start>=0&&end>start);f.fakeStack(f.stack(1));
 f.root.localReceipt403=()=>{};f.root.CustomEvent=class{constructor(type,options){this.type=type;this.detail=options.detail;}};
 f.root.document.dispatchEvent=event=>{if(event.type==='school-native-save-progress')f.emit(event.detail);return true;};
 f.root.SchoolSaveFeedback={confirmed(){f.api.observeReadSite730('hash');}};f.root.SchoolAutoSync={saved(){}};
 vm.runInContext('var generation=1,seq=1,numericGeneration=1,flushGeneration=1,lastSaveProgressEvent326=null;'+index.slice(start,end),f.context,{filename:'file:///android_asset/index.html'});
 f.root.__schoolNativeSavePending=true;f.root.__schoolNativeSaveSeq=1;f.root.v138NativeDbSaveComplete('1',true,'',1);
 assert.equal(f.root.__schoolNativeSavePending,false);assert.equal(f.root.__schoolNativeSaveAck.ok,true);assert.equal(entries(f)[0].kind,'hash');
});

test('post-ACK preparation remains observable after a newer save starts, without changing its ACK',()=>{
 const f=fixture();f.fakeStack(f.stack(1));f.ack();const receipt=JSON.stringify(f.root.__schoolNativeSaveAck);
 f.root.__schoolNativeSavePending=true;f.root.__schoolNativeSaveGeneration=2;f.api.observeReadSite730('hash');
 assert.equal(entries(f).length,1);assert.equal(JSON.stringify(f.root.__schoolNativeSaveAck),receipt);assert.equal(f.root.__schoolNativeSavePending,true);
 f.root.__schoolUiGeneration313='OTHER-PRIVATE-DOCUMENT730';f.fakeStack(f.stack(2));f.api.observeReadSite730('blob');assert.equal(f.logs.length,1);
});

test('eight distinct sites per ACK and thirty-two per document cannot be refilled by duplicate events',()=>{
 const f=fixture();
 for(let generation=1;generation<=5;generation++){
  f.ack(generation);
  for(let i=0;i<20;i++){f.fakeStack(f.stack(generation*100+i));f.api.observeReadSite730('page');}
  assert.equal(f.logs.length,Math.min(generation*8,32));
  f.emit({phase:'complete',generation,seq:generation});f.ack(generation);
  f.fakeStack(f.stack(999));f.api.observeReadSite730('hash');assert.equal(f.logs.length,Math.min(generation*8,32));
 }
 assert(entries(f).every(x=>x.stack.length<=8));
});

test('duplicate stacks and bounded attempts do not flood logs or consume another native boundary',()=>{
 const f=fixture();f.fakeStack(f.stack(1));f.ack();
 for(let i=0;i<10000;i++)f.api.observeReadSite730('page');
 assert.equal(f.logs.length,1);assert((f.root.__stackReads730||0)<=32,'A long repeated loop must not construct a stack on every read');
 f.fakeStack(f.stack(2));f.api.observeReadSite730('hash');assert.equal(entries(f).at(-1).kind,'hash');assert.equal(f.logs.length,2);
});

test('sanitization retains static asset callsites while excluding URLs, IDs, hashes and error values',()=>{
 const f=fixture(),secret='b'.repeat(64);
 f.fakeStack('Error: PRIVATE-STUDENT-ID730 '+secret+'\n    at onSchoolSaved (file:///android_asset/student-consistency.js?studentId=PRIVATE-STUDENT-ID730&token=PRIVATE-TOKEN730:75:8)\n    at '+secret+' (https://school.local/index.html?secret='+secret+':900:10)\n    at inlineTimer (file:///android_asset/:499:11)\n    at external (https://outside.invalid/PRIVATE-STUDENT-ID730.js?token=PRIVATE-TOKEN730:4:9)\n    at value='+secret+' (file:///android_asset/'+secret+'.js:2:1)\n'+Array.from({length:20},(_,i)=>'    at staticFunction'+i+' (file:///android_asset/academic-core.js:'+(100+i)+':3)').join('\n'));
 f.ack();f.api.observeReadSite730('canonical');const line=f.logs[0],entry=entries(f)[0];
 assert(entry.stack.length<=8);assert(Buffer.byteLength(line)<=1536);assert.match(line,/onSchoolSaved/);assert.match(line,/student-consistency\.js/);assert.match(line,/index\.html/);
 for(const privateValue of ['PRIVATE','https:','file:','?','token=',secret])assert(!line.includes(privateValue),privateValue+' escaped into diagnostics');
 assert.deepEqual(Object.keys(entry).sort(),['ack','at','call','kind','stack']);
 const before=f.logs.length;f.api.observeReadSite730('PRIVATE-STUDENT-ID730');assert.equal(f.logs.length,before);
});

test('a Worker or ordinary browser never emits native read diagnostics',()=>{
 for(const options of [{document:false},{native:false}]){const f=fixture(options);assert.equal(typeof f.api.observeReadSite730,'function');f.fakeStack(f.stack(1));f.ack();f.api.observeReadSite730('hash');assert.equal(f.logs.length,0);assert.equal(f.root.__stackReads730||0,0);}
});

test('native page and canonical hooks report before I/O, preserve bytes and retain cache semantics',()=>{
 const f=fixture();f.fakeStack(f.stack(1));f.ack();const record=f.record();assert.equal(record[0].id,f.rows[0].id);assert.equal(f.pageReads(),1);assert.deepEqual(f.order.slice(0,2),['trace','native-page']);
 const before=f.logs.length;assert.equal(record[1].score,20);assert.equal(f.pageReads(),1);assert.equal(f.logs.length,before);
 f.fakeStack(f.stack(2));f.order.length=0;const view=f.api.mapView(record,row=>row,true);assert.deepEqual(JSON.parse(JSON.stringify(view)),f.rows);assert.equal(f.order[0],'trace');assert.equal(f.order[1],'native-canonical');assert(f.canonicalReads()>=3);
 assert.deepEqual(Array.from(f.api.state(record).dirtyPages),[]);
});

test('actual V8 callsites from a packaged asset are retained without host filesystem paths',()=>{
 const f=fixture();f.ack();assert.equal(f.record()[0].score,10);const entry=entries(f)[0];
 assert.equal(entry.kind,'page');assert(entry.stack.some(frame=>frame.includes('readPageRow@lazy-records725.js:')));
 assert(entry.stack.length>0&&entry.stack.length<=8);assert(Buffer.byteLength(f.logs[0])<=1536);
 assert(!f.logs[0].includes('/workspace/'));assert(!f.logs[0].includes(f.sha));assert(!f.logs[0].includes(f.rows[0].id));
});

test('diagnostic stack, console and registration failures never change native results or thrown errors',()=>{
 for(const failure of ['stack','console','registration']){
  const f=fixture({registrationFails:failure==='registration'});f.fakeStack(f.stack(1));f.ack();
  if(failure==='stack')f.root.__stackThrows730=true;
  if(failure==='console')f.root.console.info=()=>{throw Error('Diagnostic console refused');};
  assert.equal(f.record()[0].score,10);assert.equal(f.pageReads(),1);
  const nativeError=Error('Original native integrity error');f.root.SchoolAppHost.canonicalArray725=()=>{throw nativeError;};
  assert.throws(()=>JSON.stringify(f.api.mapView(f.record(),row=>row,true)),error=>error===nativeError);
 }
 const f=fixture();f.fakeStack(f.stack(1));f.ack();const nativeError=Error('Original page unavailable');f.root.SchoolAppHost.readPage725=()=>{throw nativeError;};
 assert.throws(()=>f.record()[0].score,error=>error===nativeError);assert.equal(f.logs.length,1,'The before-call trace survives the native failure');
});
