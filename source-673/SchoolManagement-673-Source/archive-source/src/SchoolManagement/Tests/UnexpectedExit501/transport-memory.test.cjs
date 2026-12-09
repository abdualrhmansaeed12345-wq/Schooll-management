'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {setImmediate:turn}=require('node:timers/promises');
if(process.env.EXIT501_SOURCE)process.env.AUTO_SYNC493_SOURCE=process.env.EXIT501_SOURCE;
const {harness}=require('../AutoSync493/harness.cjs');
const response=h=>({ok:true,schoolId:h.db.settings.schoolCode,revision:1,synthetic:Array.from({length:4096},(_,id)=>({id,value:'Synthetic memory retention '+id}))});
async function collect(ref){
 for(let i=0;i<20;i++){await turn();global.gc();if(ref.deref()===undefined)return true;}
 return false;
}
async function completedResponse(h){
 const out=await h.api.transport('pull',{},async()=>response(h));
 assert.equal(out.synthetic.length,4096);
 return new WeakRef(out);
}
async function rejectedResponse(h){
 try{await h.api.transport('pull',{},async()=>{throw Object.assign(Error('Synthetic failure'),{details:response(h)});});}
 catch(error){assert.equal(error.message,'Synthetic failure');return new WeakRef(error);}
 throw Error('Expected failure');
}
test('an idle live coordinator releases the completed response after its caller finishes',async()=>{
 assert.equal(typeof global.gc,'function','Run node with --expose-gc');
 const h=harness(),ref=await completedResponse(h);
 assert.equal(await collect(ref),true,'The coordinator retains the entire completed response while idle');
 assert.equal(h.w.SchoolAutoSync,h.api,'The coordinator remains alive and usable');
});
test('an idle coordinator releases a rejected response without hiding the caller error',async()=>{
 const h=harness(),ref=await rejectedResponse(h);
 assert.equal(await collect(ref),true,'The queue retains a failed response after the caller handles it');
 assert.equal((await h.api.transport('pull',{},async()=>response(h))).ok,true);
});
test('requests still serialize, return exact results and continue after failure',async()=>{
 const h=harness(),events=[];let release;
 const blocked=new Promise(resolve=>release=resolve),out=response(h),error=Error('Expected first rejection');
 const first=h.api.transport('pull',{},async()=>{events.push('first');await blocked;throw error;});
 const second=h.api.transport('pull',{},async()=>{events.push('second');return out;});
 const settled=Promise.allSettled([first,second]);await h.drain();assert.deepEqual(events,['first']);release();
 const result=await settled;assert.equal(result[0].reason,error);assert.equal(result[1].value,out);assert.deepEqual(events,['first','second']);
});
test('waiting for the transport still prevents the automatic run from overtaking it',async()=>{
 const h=harness(),events=[];let release;
 const blocked=new Promise(resolve=>release=resolve);
 const manual=h.api.transport('pull',{},async()=>{events.push('manual');await blocked;return response(h);});
 h.transport(async action=>{events.push(action);return {ok:true,schoolId:h.db.settings.schoolCode,revision:1,database:structuredClone(h.db)};});
 const auto=h.api.run(true);await h.drain();assert.deepEqual(events,['manual']);release();await manual;await auto;
 assert(events.length>1);assert.equal(events[0],'manual');
});
test('a session switch rejects queued work before sending without changing pending originals',async()=>{
 const h=harness();h.db._localSyncAck317={operations:[{operationId:'SYNTHETIC501',status:'Pending',payloadJson:'{"changes":[]}'}]};
 const before=JSON.stringify(h.db._localSyncAck317);let release,calls=0;
 const blocked=new Promise(resolve=>release=resolve);
 const first=h.api.transport('pull',{},async()=>{await blocked;return response(h);});
 const next=h.api.transport('pull',{},async()=>{calls++;return response(h);});const settled=Promise.allSettled([first,next]);await h.drain();
 h.w.currentUser={id:'ANOTHER501',username:'another',role:'admin'};release();const results=await settled;
 assert.equal(results[1].status,'rejected');assert.equal(calls,0);assert.equal(JSON.stringify(h.db._localSyncAck317),before);
});
