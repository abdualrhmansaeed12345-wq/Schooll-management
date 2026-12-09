'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.SCHOOL_TEST_ROOT||path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),R=require(path.join(raw,'online-registration-core.js'));
const fixture=require('./http-cases.cjs').fixture;
function setup({rejectSave=false}={}){
 const {db,policy,target}=fixture(root);R.savePeriod(db,db.users[0],{...policy,open:true,minimumPayment:0});const parent=db.users.find(u=>u.id==='PARENT-EN477'),values=new Map(),events=[],listeners={};let nativeSnapshot;
 const timers=new Map();let timerId=0;
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
 const doc={readyState:'loading',addEventListener:(kind,fn)=>(listeners[kind]??=[]).push(fn),getElementById:()=>null,querySelector:()=>null};
 const w={db,currentUser:parent,__workspaceEpoch:'QUEUE477',__schoolNativeHost:true,__schoolNativeInstallationId:'SYNTHETIC-QUEUE477',__v113SessionPassword:'SYNTHETIC-QUEUE477',navigator:{onLine:false},SchoolPortalCore:require(path.join(raw,'portal-core.js')),SchoolGradePolicyCore:require(path.join(raw,'grade-policy-core.js')),SchoolOnlineRegistration:R,localStorage:storage,v139NativeSaveDatabase403:database=>{events.push('prepare-native');if(rejectSave)return false;nativeSnapshot=structuredClone(database);return true;},SchoolOfflineData:{committed:()=>{events.push('native-ack');return Promise.reject(Error('Synthetic missing native acknowledgement'));}}};
 const c=vm.createContext({window:w,document:doc,localStorage:storage,navigator:w.navigator,setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),setInterval:()=>0,queueMicrotask,console,Date,Map,Set,JSON,Uint8Array,TextEncoder,TextDecoder,structuredClone});
 // Use the active native scheduling function. It retains the live database
 // and snapshots it at its 75ms flush, rather than snapshotting at enqueue time.
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),start=index.indexOf('window.v139NativeSaveDatabase403=function(database){'),end=index.indexOf('window.v139PendingLocalSnapshot403=',start);assert(start>=0&&end>start);
 Object.assign(c,{blockedBaseline428:()=>{events.push('prepare-native');return rejectSave;},native:true,pendingDatabase403:null,localSnapshotProof403:null,pendingJson:'',preparedJson:'',savedJson:'',compressionTicket335:0,generation:0,saveTimer:0});
 w.v139FlushNativeSave=()=>{assert.equal(c.pendingDatabase403,w.db);nativeSnapshot=structuredClone(c.pendingDatabase403);return true;};
 vm.runInContext(index.slice(start,end),c,{filename:'index.html#v139NativeSaveDatabase403'});
 vm.runInContext(fs.readFileSync(path.join(raw,'portal.js'),'utf8'),c,{filename:'portal.js'});
 vm.runInContext(fs.readFileSync(path.join(raw,'portal-proof-store276.js'),'utf8'),c,{filename:'portal-proof-store276.js'});
 const ui=fs.readFileSync(path.join(raw,'online-registration-ui275.js'),'utf8').replace('})(window,document);','w.__queueTest477={persistRequest};\n})(window,document);');vm.runInContext(ui,c,{filename:'online-registration-ui275.js'});
 const input={requestId:'REG-QUEUE-CONTRACT477',studentId:'S1',yearId:2,expectedClassId403:target.id,entryTerm:'first',selectedFeeIds:[],paidAmount:0};
 return{w,db,input,values,events,native:()=>{if(!nativeSnapshot){const entry=[...timers.values()].find(x=>x.ms===75);assert(entry,'active native bridge schedules a flush');entry.fn();}return nativeSnapshot;},run:()=>w.__queueTest477.persistRequest('registration',input)};
}
test('actual proof-store/portal reject preparation before retaining a native queue entry',async()=>{
 const h=setup({rejectSave:true}),before=h.db.v12.registrationRequests.length;await assert.rejects(h.run());assert.equal(h.db.v12.registrationRequests.length,before);assert.equal(h.w.SchoolPortal.pendingQueue().length,0);assert.equal(h.values.get('school.portal.pending.'+h.db.settings.schoolCode),undefined);assert.deepEqual(h.events,['prepare-native']);
});
test('actual native queue acceptance is independent from a later missing native acknowledgement',async()=>{
 const h=setup(),saved=await h.run(),queue=JSON.parse(h.values.get('school.portal.pending.'+h.db.settings.schoolCode));assert.equal(saved.status,'local_pending');assert.equal(queue.length,1);assert.equal(queue[0].payload.requestId,h.input.requestId);assert.equal(queue[0].userId,h.w.currentUser.id);assert.deepEqual(h.events,['prepare-native']);assert.equal(h.native().v12.portalQueue[0].id,queue[0].id);
});
test('a queued request restored from the actual native snapshot is still visibly awaiting submission',async()=>{
 const h=setup();await h.run();const queue=JSON.parse(h.values.get('school.portal.pending.'+h.db.settings.schoolCode)),snapshot=h.native();h.w.db=snapshot;h.w.currentUser=snapshot.users.find(u=>u.id==='PARENT-EN477');h.w.__workspaceEpoch='QUEUE477-RESTART';
 const restored=h.w.SchoolPortal.pendingQueue();assert.equal(restored.length,1);assert.equal(restored[0].id,queue[0].id);assert.equal(snapshot.v12.registrationRequests.find(r=>r.id===h.input.requestId).status,'local_pending');
});
test('an actual IndexedDB open failure occurs before any native queue acceptance',async()=>{
 const h=setup();h.input.proofData='data:image/png;base64,SYNTHETIC';h.w.indexedDB={open:()=>{const req={};queueMicrotask(()=>req.onerror());return req;}};
 await assert.rejects(h.run());assert.equal(h.db.v12.registrationRequests.length,0);assert.equal(h.events.length,0);assert.equal(h.values.size,0);
});
