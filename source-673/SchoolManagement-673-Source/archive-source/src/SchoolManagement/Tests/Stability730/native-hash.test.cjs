'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {host,background}=require('../LazyRecords725/records-host.cjs');
const generation='a'.repeat(32),otherGeneration='b'.repeat(32),digest='c'.repeat(64);

function fixture(t,options={}){
 const h=host(257),w=h.root,api=w.SchoolLazyMedia723,requests=[],events=new Map(),timers=new Map();
 w.__schoolUiGeneration313=generation;
 // Build a compact synthetic input from the independent native protocol oracle.
 const json=JSON.stringify({monthlyAssessments:h.stored.marker});
 let legacy=0,clock=0;const native=w.SchoolAppHost.hashJson723;
 w.SchoolAppHost.hashJson723=(...args)=>{legacy++;return native(...args);};
 w.SchoolAppHost.hashJsonAsync730=(generation,id,json)=>{requests.push({generation,id,json});return true;};
 w.addEventListener=(name,fn)=>events.set(name,fn);
 if(options.clock){w.setTimeout=(fn,ms)=>{const id=++clock;timers.set(id,{fn,ms});return id;};w.clearTimeout=id=>timers.delete(id);}
 // Load again so the page lifecycle listener belongs to this synthetic scope.
 h.load('lazy-media723.js');const media=w.SchoolLazyMedia723;
 t.after(()=>media.cancelNativeHashes730());
 const complete=(request,extra={})=>media.acceptNativeHash730({id:request.id,generation:request.generation,ok:true,sha:digest,...extra});
 return {h,w,media,json,requests,events,timers,complete,native,legacy:()=>legacy};
}

test('native hashing returns an unresolved promise while the page can handle another task',async t=>{
 const f=fixture(t),expected=f.native(generation,f.json),promise=f.media.hashJson(f.json);let settled=false;
 promise.then(()=>{settled=true;});
 assert.equal(f.requests.length,1);assert.equal(f.requests[0].json,f.json);assert.equal(f.requests[0].generation,generation);
 assert.match(f.requests[0].id,/^HASH730-[a-f0-9]{32}$/);
 await new Promise(resolve=>setTimeout(resolve,0));assert.equal(settled,false);
 assert.equal(f.complete(f.requests[0],{sha:expected}),true);assert.equal(await promise,expected);assert.equal(f.legacy(),0);
});

test('ordinary JSON keeps its existing non-native hashing path',t=>{
 const f=fixture(t);assert.equal(f.media.hashJson('{"ordinary":730}'),null);assert.equal(f.requests.length,0);assert.equal(f.legacy(),0);
});

for(const mode of ['refused','throws','native-error'])test('advertised asynchronous '+mode+' does not retry through the blocking bridge',async t=>{
 const f=fixture(t);
 if(mode==='refused')f.w.SchoolAppHost.hashJsonAsync730=()=>false;
 if(mode==='throws')f.w.SchoolAppHost.hashJsonAsync730=()=>{throw Error('Synthetic bridge rejection');};
 const promise=f.media.hashJson(f.json),rejected=assert.rejects(promise);
 if(mode==='native-error')f.complete(f.requests[0],{ok:false,sha:''});
 await rejected;assert.equal(f.legacy(),0);
});

test('an old host retains the exact legacy digest contract',async t=>{
 const f=fixture(t),expected=f.native(generation,f.json);delete f.w.SchoolAppHost.hashJsonAsync730;
 assert.equal(await f.media.hashJson(f.json),expected);assert.equal(f.legacy(),1);
});

test('at most eight native requests are retained and completed slots are reusable',async t=>{
 const f=fixture(t),promises=Array.from({length:8},()=>f.media.hashJson(f.json));
 assert.equal(new Set(f.requests.map(request=>request.id)).size,8);
 assert.throws(()=>f.media.hashJson(f.json),error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');assert.equal(f.requests.length,8);
 f.complete(f.requests[0]);assert.equal(await promises[0],digest);
 const ninth=f.media.hashJson(f.json);assert.equal(f.requests.length,9);assert(!f.requests.slice(0,8).some(request=>request.id===f.requests[8].id));
 for(const request of f.requests.slice(1))f.complete(request);
 assert.deepEqual(await Promise.all([...promises.slice(1),ninth]),Array(8).fill(digest));
});

test('wrong request and generation cannot complete another native hash',async t=>{
 const f=fixture(t),promise=f.media.hashJson(f.json);let settled=false;promise.finally(()=>{settled=true;});
 assert.equal(f.complete({...f.requests[0],id:'HASH730-'+'0'.repeat(32)}),false);
 assert.equal(f.complete(f.requests[0],{generation:otherGeneration}),false);
 await Promise.resolve();assert.equal(settled,false);
 assert.equal(f.complete(f.requests[0]),true);assert.equal(await promise,digest);
 assert.equal(f.complete(f.requests[0]),false);
});

for(const mode of ['generation','bridge'])test('a changed '+mode+' rejects the old native result',async t=>{
 const f=fixture(t),promise=f.media.hashJson(f.json),rejected=assert.rejects(promise,error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');
 if(mode==='generation')f.w.__schoolUiGeneration313=otherGeneration;else f.w.SchoolAppHost={...f.w.SchoolAppHost};
 assert.equal(f.complete(f.requests[0]),false);await rejected;assert.equal(f.legacy(),0);
});

for(const extra of [{sha:'bad'},{ok:'true'},{extra:'unexpected'}])test('malformed native digest is rejected '+JSON.stringify(extra),async t=>{
 const f=fixture(t),promise=f.media.hashJson(f.json),rejected=assert.rejects(promise,error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');
 assert.equal(f.complete(f.requests[0],extra),false);await rejected;assert.equal(f.legacy(),0);
});

test('the existing 120-second deadline is retained and releases its slot',async t=>{
 const f=fixture(t,{clock:true}),promise=f.media.hashJson(f.json),rejected=assert.rejects(promise);
 assert.equal(f.timers.size,1);const timer=[...f.timers.values()][0];assert.equal(timer.ms,120000);timer.fn();
 await rejected;assert.equal(f.timers.size,0);assert.equal(f.complete(f.requests[0]),false);assert.equal(f.legacy(),0);
});

for(const reason of ['worker-stop','pagehide'])test(reason+' cancels pending hashes without accepting a stale result',async t=>{
 const f=fixture(t),promise=f.media.hashJson(f.json),rejected=assert.rejects(promise);
 if(reason==='pagehide')f.events.get('pagehide')();else f.media.cancelNativeHashes730();
 await rejected;assert.equal(f.complete(f.requests[0]),false);assert.equal(f.legacy(),0);
});

test('the compact 32MiB UTF-8 limit is enforced before native admission',t=>{
 const f=fixture(t),over='{"$schoolLazyArray725":1,"text":"'+'ع'.repeat(16*1024*1024)+'"}';
 assert.throws(()=>f.media.hashJson(over),error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');assert.equal(f.requests.length,0);
});

test('a stopped Worker cannot send a hash request or error into its successor',async t=>{
 const h=host(129),w=h.root,bg=background(h),workers=[],Base=w.Worker;
 w.Worker=class extends Base{constructor(url){super(url);workers.push(this);}};
 const requests=[];w.SchoolAppHost.hashJsonAsync730=(generation,id,json)=>{requests.push({generation,id,json});return true;};
 t.after(()=>bg.api.stop());await bg.api.signature367(h.database);
 const first=workers[0],oldHandler=first.onmessage,oldError=first.onerror;
 bg.api.stop();await bg.api.signature367(h.database);assert.equal(workers.length,2);
 const json=JSON.stringify({monthlyAssessments:h.stored.marker});
 oldHandler({data:{lazyHash723:'MEDIA723-1',generation:w.__schoolUiGeneration313,json}});oldError();
 await Promise.resolve();assert.equal(requests.length,0);
 // The successor still performs its own exact signature work.
 const proof=await bg.api.signature367(h.database);assert.equal(proof.hash,h.signature(h.database));assert.equal(workers.length,2);
});

test('the active Worker receives the digest only after asynchronous native completion',async t=>{
 const h=host(129),w=h.root,bg=background(h),workers=[],Base=w.Worker,requests=[];
 w.Worker=class extends Base{constructor(url){super(url);workers.push(this);}};
 const native=w.SchoolAppHost.hashJson723;let legacy=0;
 w.SchoolAppHost.hashJson723=()=>{legacy++;throw Error('Blocking native hash is forbidden in this fixture');};
 w.SchoolAppHost.hashJsonAsync730=(generation,id,json)=>{requests.push({generation,id,json});return true;};
 t.after(()=>bg.api.stop());await bg.api.signature367(h.database);
 const worker=workers[0],json=JSON.stringify({monthlyAssessments:h.stored.marker}),expected=native(w.__schoolUiGeneration313,json);
 const promise=worker.context.SchoolLazyMedia723.hashJson(json);
 await new Promise(resolve=>setTimeout(resolve,0));assert.equal(requests.length,1);assert.equal(legacy,0);
 const request=requests[0];assert.equal(w.SchoolLazyMedia723.acceptNativeHash730({id:request.id,generation:request.generation,ok:true,sha:expected}),true);
 assert.equal(await promise,expected);assert.equal(legacy,0);
});
