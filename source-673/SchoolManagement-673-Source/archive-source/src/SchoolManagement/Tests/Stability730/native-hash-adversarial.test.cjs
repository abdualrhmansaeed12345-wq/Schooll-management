'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {host,background}=require('../LazyRecords725/records-host.cjs');

function fixture(t){
 const h=host(257),w=h.root,requests=[],nativeHash=w.SchoolAppHost.hashJson723;
 let blocking=0;
 w.SchoolAppHost.hashJson723=()=>{blocking++;throw Error('The asynchronous host must not use its blocking bridge');};
 w.SchoolAppHost.hashJsonAsync730=(generation,id,json)=>{requests.push({generation,id,json});return true;};
 const media=w.SchoolLazyMedia723;
 const input=label=>JSON.stringify({monthlyAssessments:h.stored.marker,syntheticLabel:label});
 const expected=json=>nativeHash(w.__schoolUiGeneration313,json);
 const complete=(request,sha,extra={})=>media.acceptNativeHash730({id:request.id,generation:request.generation,ok:true,sha,...extra});
 t.after(()=>media.cancelNativeHashes730());
 return {h,w,media,requests,input,expected,complete,blocking:()=>blocking};
}

function workers(t,f){
 const bg=background(f.h),Base=f.w.Worker,instances=[];
 f.w.Worker=class extends Base{
  constructor(url){
   super(url);instances.push(this);this.hashReplies=[];this.timers=new Set();
   // A real terminated Worker loses its timers. Model that boundary so a
   // deliberately abandoned Worker hash cannot leave a Node timeout behind.
   this.context.setTimeout=(fn,ms,...args)=>{const timer=setTimeout(()=>{this.timers.delete(timer);fn(...args);},ms);this.timers.add(timer);return timer;};
   this.context.clearTimeout=timer=>{this.timers.delete(timer);clearTimeout(timer);};
  }
  postMessage(message){if(message.lazyHashReply723)this.hashReplies.push(message);return super.postMessage(message);}
  terminate(){for(const timer of this.timers)clearTimeout(timer);this.timers.clear();super.terminate();}
 };
 t.after(()=>bg.api.stop());
 return {bg,instances};
}

test('eight distinct native digests completed in reverse order retain their input identities',async t=>{
 const f=fixture(t),inputs=Array.from({length:8},(_,i)=>f.input('reverse-'+i)),expected=inputs.map(f.expected),settled=[];
 assert.equal(new Set(expected).size,8);
 const promises=inputs.map((json,i)=>f.media.hashJson(json).then(sha=>{settled.push(i);return sha;}));
 // This proves task progress while the synthetic native boundary is held;
 // it is not a browser frame, Android timing, storage write or native ACK.
 let taskProgress=false;await new Promise(resolve=>setImmediate(()=>{taskProgress=true;resolve();}));
 assert.equal(taskProgress,true);assert.deepEqual(settled,[]);assert.equal(f.requests.length,8);
 for(let i=7;i>=0;i--){assert.equal(f.complete(f.requests[i],expected[i]),true);await Promise.resolve();assert.equal(settled.at(-1),i);}
 assert.deepEqual(await Promise.all(promises),expected);assert.equal(f.blocking(),0);
});

test('the actual background stop cancels all admitted hashes and releases their slots',async t=>{
 const f=fixture(t),{bg}=workers(t,f);await bg.api.signature367(f.h.database);
 const pending=Array.from({length:8},(_,i)=>f.media.hashJson(f.input('cancel-'+i)));
 const outcomes=Promise.allSettled(pending),old=f.requests.slice();
 bg.api.stop();assert((await outcomes).every(result=>result.status==='rejected'&&result.reason.code==='LOCAL_MEDIA_UNAVAILABLE723'));
 for(const request of old)assert.equal(f.complete(request,f.expected(request.json)),false);
 const next=Array.from({length:8},(_,i)=>f.media.hashJson(f.input('new-'+i))),fresh=f.requests.slice(8);
 assert.equal(fresh.length,8);assert(fresh.every(request=>!old.some(prior=>prior.id===request.id)));
 const wanted=fresh.map(request=>f.expected(request.json));
 fresh.forEach((request,i)=>assert.equal(f.complete(request,wanted[i]),true));
 assert.deepEqual(await Promise.all(next),wanted);assert.equal(f.blocking(),0);
});

test('an in-flight old Worker digest cannot complete an identically numbered request in its successor',async t=>{
 const f=fixture(t),{bg,instances}=workers(t,f);await bg.api.signature367(f.h.database);
 const oldWorker=instances[0],oldPromise=oldWorker.context.SchoolLazyMedia723.hashJson(f.input('old-worker'));
 // A terminated browser Worker has no observer. This catch only prevents an
 // abandoned VM promise from becoming an unhandled rejection in the adapter.
 oldPromise.catch(()=>{});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(f.requests.length,1);
 const oldNative=f.requests[0];bg.api.stop();
 await bg.api.signature367(f.h.database);assert.equal(instances.length,2);
 const current=instances[1],promise=current.context.SchoolLazyMedia723.hashJson(f.input('new-worker'));
 // Keep cleanup observable through the awaited original promise, even if an
 // earlier identity assertion fails before reaching that await.
 promise.catch(()=>{});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(f.requests.length,2);
 const request=f.requests[1];assert.notEqual(request.id,oldNative.id);
 assert.equal(f.complete(oldNative,f.expected(oldNative.json)),false);
 await Promise.resolve();assert.deepEqual(oldWorker.hashReplies,[]);assert.deepEqual(current.hashReplies,[]);
 const wanted=f.expected(request.json);assert.notEqual(wanted,f.expected(oldNative.json));
 assert.equal(f.complete(request,wanted),true);assert.equal(await promise,wanted);
 // Both Worker contexts start their own counter at one. Only the current
 // context receives this reply, despite the repeated Worker-local identifier.
 assert.equal(current.hashReplies.length,1);assert.equal(current.hashReplies[0].lazyHashReply723,'MEDIA723-1');
 assert.deepEqual(oldWorker.hashReplies,[]);assert.equal(f.blocking(),0);
});

test('one malformed native result rejects only its request while wrong-scope callbacks leave the other pending',async t=>{
 const f=fixture(t),a=f.media.hashJson(f.input('bad-result')),b=f.media.hashJson(f.input('valid-result'));
 const rejected=assert.rejects(a,error=>error.code==='LOCAL_MEDIA_UNAVAILABLE723');let settled=false;
 b.then(()=>{settled=true;});const [bad,good]=f.requests;
 assert.equal(f.complete(good,f.expected(good.json),{generation:'WRONG-DOCUMENT730'}),false);
 assert.equal(f.complete({...good,id:'HASH730-'+'0'.repeat(32)},f.expected(good.json)),false);
 assert.equal(f.complete(bad,'invalid-digest'),false);await rejected;await Promise.resolve();assert.equal(settled,false);
 assert.equal(f.complete(bad,f.expected(bad.json)),false);
 const wanted=f.expected(good.json);assert.equal(f.complete(good,wanted),true);assert.equal(await b,wanted);assert.equal(f.blocking(),0);
});
