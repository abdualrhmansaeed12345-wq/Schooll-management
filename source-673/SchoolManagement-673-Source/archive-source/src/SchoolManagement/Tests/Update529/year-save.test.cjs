'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),P=require('../ProfileEdits512/fixture.cjs'),Q=require('../Sync445/year-fixture.cjs');
function fixture(data=Q.fixture()){const h=P.harness({data,originalPersist:true}),c=h.context,frames=[];c.requestAnimationFrame=fn=>(frames.push(fn),frames.length);c.confirm=()=>true;c.SchoolYearClosing292Core=Q.C;const button=new h.Node('button'),dialog=new h.Node('section',{id:'yearClosing292Dialog'});dialog.buttons=[button];dialog.querySelector=s=>s==='.yc292-dialog'?dialog:null;const progress=new h.Node('p',{id:'yc292Progress'});const from=new h.Node('select',{id:'yc292From'}),to=new h.Node('select',{id:'yc292To'});from.value=1;to.value=2;const save=c.saveDb;c.saveDb=label=>save(label,{systemOperation:true});vm.runInContext(fs.readFileSync(P.root+'/Resources/Raw/year-closing292.js','utf8').replace('w.SchoolYearClosing292={','w.SchoolYearClosing292={__commit529:commit,__preview529:doPreview,'),c);return{...h,c,frames,button,dialog,progress,async run(){c.SchoolYearClosing292.__preview529();const pending=c.SchoolYearClosing292.__commit529();for(let i=0;i<12;i++){frames.shift()?.();await Promise.resolve();}await pending;}};}
test('confirmed real guard rejection restores the replacement database and the unsaved closing boundary',async()=>{const h=fixture(),c=h.c,before=structuredClone(c.db),original=c.db;const prior={operations:[{operationId:'ORIGINAL529',payloadJson:'IMMUTABLE529'}],groups:[]};c.db._localSyncAck317=structuredClone(prior);c.SchoolSyncAck317={captureLocalBoundary510:()=>({}),sealLocalBoundary510:()=>{c.db._localSyncAck317={...prior,operations:[...prior.operations,{operationId:'UNSAVED529'}]};}};c.db.v12.operationLedger[0].action='FORGED529';await h.run();assert.notEqual(c.db,original);assert.equal(c.db.settings.academicYearId,1);assert.equal(c.db.v12.yearClosings.length,0);assert.equal(JSON.stringify(c.db.v12.operationLedger),JSON.stringify(before.v12.operationLedger));assert.deepEqual(structuredClone(c.db._localSyncAck317),prior);assert.equal(h.writes.length,0);assert.equal(h.button.disabled,false);assert.equal(h.progress.hidden,true);assert.equal(h.dialog.getAttribute('aria-busy'),'false');assert.equal(c.SchoolYearClosing292.pendingLocal477(),false);});
test('retry on the real replacement root closes exactly once without relogin',async()=>{const h=fixture(),c=h.c;c.db.invoices[0].total++;await h.run();assert.equal(h.writes.length,0);assert.equal(c.db.settings.academicYearId,1);await h.run();assert.equal(h.writes.length,1);assert.equal(c.db.settings.academicYearId,2);assert.equal(c.db.v12.yearClosings.filter(x=>x.status==='posted').length,1);});
test('an arbitrary error cannot claim the guard owned a rollback in another database',()=>{const h=fixture();assert.equal(h.c.SchoolLocalValidation512.ownsRollback529(Object.assign(Error('forged529'),{localValidation512:true}),h.c.db),false);assert.equal(h.c.SchoolLocalValidation512.ownsRollback529({},structuredClone(h.c.db)),false);});

test('year alias materialization cannot authorize a different pupil name during close',()=>{const h=fixture(),c=h.c,b=structuredClone(c.db),p=Q.C.preview(c.db,c.currentUser,{fromYearId:1,toYearId:2});Q.C.commit(c.db,c.currentUser,{fromYearId:1,toYearId:2,policy:p.policy,previewSignature:p.signature});c.SchoolStudentConsistency.reconcile(c.db);c.db.students[0].fullName='FORGED529';assert.throws(()=>h.rules.validate(b,c.db));});

test('close commits once with a missing checked audit row and 230 previously acknowledged operations',async()=>{
 const data=Q.fixture(), history=[{id:'AUD-existing',hash:'abcdef00'}];
 data.v12.auditChain=structuredClone(history);
 const journal={operations:Array.from({length:230},(_,i)=>({operationId:'accepted-'+i,status:'Acknowledged'})),groups:[]};
 data._localSyncAck317=structuredClone(journal);
 const h=fixture(data);
 h.c.db.v12.auditChain=[];
 await h.run();
 assert.equal(h.writes.length,1);
 assert.equal(h.c.db.v12.yearClosings.filter(x=>x.status==='posted').length,1);
 assert.deepEqual(structuredClone(h.c.db.v12.auditChain),history);
 assert.deepEqual(structuredClone(h.c.db._localSyncAck317),journal);
});
