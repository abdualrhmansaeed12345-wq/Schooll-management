'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const {Event}=require('../AutoSync493/harness.cjs');
const {centerHarness}=require('./center-harness.cjs');
const source=fs.readFileSync(process.env.SCHOOL_RELIABLE730_SOURCE||path.resolve(__dirname,'../../Resources/Raw/reliable-sync.js'),'utf8');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
function host({storedIdentity=false}={}){
 const h=centerHarness(),events=[],wire=[],timers=new Map();let sequence=0;
 h.api.pause();h.db.v12.tenant.status='Settled local metadata730';
 if(storedIdentity){h.w.__schoolNativeInstallationId='';h.storage.set('school.v1393.installation.id',' APP-EXISTING730 ');}
 h.w.document=h.doc;h.w.crypto=webcrypto;
 h.doc.addEventListener('school-sync-progress',event=>events.push(event));
 const start=(f,ms)=>{const id=++sequence;timers.set(id,{f,ms});return id;},stop=id=>timers.delete(id);
 vm.runInNewContext(source,{window:h.w,CustomEvent:Event,TextEncoder,TextDecoder,Uint8Array,URL,btoa,atob,setTimeout:start,clearTimeout:stop},{filename:'reliable-sync.js'});
 const endpoint=h.db.settings.syncUrl,schoolId=h.db.settings.schoolCode,api=h.w.SchoolReliableSync;
 api.observe(endpoint,{ok:true,resumableSync:1});
 // The raw network answer is controlled; ownership, transport publishing,
 // status consumption, center completion and all guards are real modules.
 function download(answer){h.w.SchoolSyncActions.download=()=>api.request(endpoint,{action:'pull',schoolId},async(url,packet)=>{wire.push({url,packet});return answer.promise;},{setTimeout:start,clearTimeout:stop});return h.center.run('download');}
 return{...h,events,wire,timers,download};
}
for(const outcome of ['success','rejection'])test('real transport progress retires through manual '+outcome+' without persisting progress or acknowledging originals',async()=>{
 const h=host({storedIdentity:outcome==='success'}),answer=deferred(),before=JSON.stringify(h.db),originals=JSON.stringify(h.db._localSyncAck317);
 const done=h.download(answer);await h.drain();await h.advance(250);
 assert.equal(h.wire.length,1);assert.equal(h.center.isBusy(),true);assert.equal(h.badge.dataset.syncState,'busy');
 const first=h.events[0];assert(first?.syncContext730,'The actual publisher must attach its original context');
 assert.equal(first.syncContext730.database,h.db);assert.equal(first.syncContext730.user,h.user);
 if(outcome==='success')assert.equal(first.syncContext730.installationId,'APP-EXISTING730','Stored identity normalization must match the consumer');
 assert.equal(h.doc.getElementById('schoolAutoSyncStatus').textContent,first.detail,'Actual transport progress reaches the live manual owner');
 assert.equal(JSON.stringify(h.db),before,'Serializing foreground state keeps settled metadata while progress is live');
 if(outcome==='success'){answer.resolve({ok:true,schoolId:h.db.settings.schoolCode,revision:1});assert((await done).ok);}
 else{answer.reject(Object.assign(Error('Original server rejection730'),{code:'BUSINESS_RULE_REJECTED'}));assert.equal(await done,false);assert.equal(h.elements.get('schoolSetupStatus').textContent,'Original server rejection730');}
 await h.advance(250);
 assert.equal(h.center.isBusy(),false);assert.equal(h.timers.size,0);assert.notEqual(h.badge.dataset.syncState,'busy');assert.notEqual(h.badge.dataset.syncState,'synced');
 assert.equal(JSON.stringify(h.db._localSyncAck317),originals);assert.equal(h.db.v12.tenant.status,'Settled local metadata730');assert.equal(h.writes.length,0);
 assert.doesNotMatch(h.doc.getElementById('schoolAutoSyncStatus').textContent,/جارٍ|بانتظار اعتماد|اكتمل النقل/);
 // Replaying the exact old event cannot create new work after finally cleanup.
 h.doc.dispatchEvent(first);await h.advance(250);assert.notEqual(h.badge.dataset.syncState,'busy');assert.equal(h.db.v12.tenant.status,'Settled local metadata730');
});
test('old actual transport events cannot repaint a newer activity after the workspace epoch changes',async()=>{
 const h=host(),answer=deferred(),done=h.download(answer);await h.drain();await h.advance(250);
 const old=h.events[0];assert(old?.syncContext730);h.w.__workspaceEpoch='NEXT730';h.emit('document','school:session');
 const fresh=h.api.beginActivity730('sending'),before=h.doc.getElementById('schoolAutoSyncStatus').textContent;
 h.doc.dispatchEvent(old);await h.advance(250);assert.equal(h.doc.getElementById('schoolAutoSyncStatus').textContent,before);assert.match(h.badge.title,/إرسال/);
 const count=h.events.length;answer.resolve({ok:true,schoolId:h.db.settings.schoolCode,revision:1});assert.equal(await done,false);await h.advance(250);
 assert.equal(h.events.length,count,'The old native callback must not publish a new-workspace completion');
 assert.equal(h.badge.dataset.syncState,'busy');assert.match(h.badge.title,/إرسال/);assert.equal(h.db.v12.tenant.status,'Settled local metadata730');
 h.api.endActivity730(fresh);assert.notEqual(h.badge.dataset.syncState,'busy');assert.notEqual(h.badge.dataset.syncState,'synced');assert.equal(h.timers.size,0);
});
