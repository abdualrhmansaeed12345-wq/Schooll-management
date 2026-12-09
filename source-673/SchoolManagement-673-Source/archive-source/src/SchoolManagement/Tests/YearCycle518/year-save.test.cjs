'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const S=process.env.SCHOOL_REVIEW518_ROOT||path.resolve(__dirname,'../..'),{fixture,deferred,Q,copy}=require(path.join(S,'Tests/YearSync477/year-ui-fixture.cjs'));
const errorText='حساب منفذ سياسة الطلاب غير موجود.';
function rejected(){return Object.assign(Error(errorText),{code:'LOCAL_BUSINESS_RULE_REJECTED',localValidation512:true});}
function dialog(h){const button={disabled:false,dataset:{}},attrs={};const box={setAttribute:(k,v)=>attrs[k]=v,querySelector:s=>s==='.yc292-dialog'?box:null,querySelectorAll:()=>[button],remove(){delete h.nodes.yearClosing292Dialog;}};h.nodes.yearClosing292Dialog=box;h.nodes.yc292Progress={hidden:true,textContent:''};return{button,attrs};}
test('before-write rejection restores original year, unlocks dialog and creates no fake pending save',async()=>{
 const h=fixture({save:(_label,w)=>{w.db.settings.academicYearId=1;throw rejected();}});h.preview();const before=copy(h.database),ui=dialog(h);const p=h.api.__commit477();await h.flush();await p;
 assert.equal(h.api.pendingLocal477(),false);assert.equal(h.committedCalls(),0);assert.deepEqual(copy(h.database),before);assert(h.messages.includes(errorText));assert.equal(ui.button.disabled,false);assert.equal(ui.attrs['aria-busy'],'false');assert.equal(h.nodes.yc292Progress.hidden,true);assert(!h.messages.some(x=>x.startsWith('تم الإقفال محليًا')));
});
test('pre-write reject without prior rollback still restores only the immediate year mutation',async()=>{
 const h=fixture({save:()=>{throw rejected();}});h.preview();const before=copy(h.database),p=h.api.__commit477();await h.flush();await p;assert.deepEqual(copy(h.database),before);assert.equal(h.api.pendingLocal477(),false);assert(h.messages.includes(errorText));
});
test('retry after correcting the rejected context commits one closing, not a duplicate batch',async()=>{
 let attempts=0;const h=fixture({save:(_label,w)=>{if(++attempts===1){w.db.settings.academicYearId=1;throw rejected();}return true;}});h.preview();let p=h.api.__commit477();await h.flush();await p;assert.equal(h.database.v12.yearClosings.filter(x=>x.status==='posted').length,0);
 h.preview();p=h.api.__commit477();await h.flush();await p;assert.equal(h.database.v12.yearClosings.filter(x=>x.status==='posted').length,1);assert.equal(h.database.settings.academicYearId,2);assert.equal(h.committedCalls(),1);assert.equal(h.api.pendingLocal477(),false);
});
test('unknown synchronous enqueue failure remains uncertain and retains the closing for exact retry',async()=>{
 const h=fixture({save:()=>{throw Error('Synthetic uncertain native delivery');}});h.preview();const p=h.api.__commit477();await h.flush();await p;assert.equal(h.api.pendingLocal477(),true);assert.equal(h.database.v12.yearClosings.filter(x=>x.status==='posted').length,1);assert.equal(h.committedCalls(),0);assert(h.messages.some(x=>x.includes('لم يتأكد الحفظ المحلي')));
});
test('awaited durability failure is not misclassified as a before-write rejection',async()=>{
 const gate=deferred(),h=fixture({committed:()=>gate.promise});h.preview();const p=h.api.__commit477();await h.flush();const batch=h.database.v12.yearClosings[0].closingBatchId;gate.reject(rejected());await p;assert.equal(h.api.pendingLocal477(),true);assert.equal(h.database.v12.yearClosings[0].closingBatchId,batch);assert.equal(h.database.settings.academicYearId,2);
});
test('a rejected reopen restores the original closing and no phantom ACK request',async()=>{
 const database=Q.fixture();Q.close(database);const h=fixture({database,save:()=>{throw rejected();}}),before=copy(h.database);await h.api.reopen(1);assert.deepEqual(copy(h.database),before);assert.equal(h.api.pendingLocal477(),false);assert.equal(h.committedCalls(),0);assert(h.messages.includes(errorText));
});
test('pre-write rejected year metadata action recovers without invoking its completion callback',async()=>{
 const h=fixture({save:()=>{throw rejected();}});let complete=0;const before=copy(h.database);const result=await h.api.runLocalMutation477({action:'manageSettings',label:'Synthetic year change',mutate:d=>{d.settings.academicYearId=2;},complete:()=>complete++});assert.equal(result,false);assert.equal(complete,0);assert.equal(h.committedCalls(),0);assert.equal(h.api.pendingLocal477(),false);assert.deepEqual(copy(h.database),before);
});
