'use strict';
// Synthetic data; load the original persistence chain and actual ACK notifier.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const {harness,copy}=require('../ProfileEdits512/fixture.cjs');
test('actual old native-save ACK cannot approve a newer unvalidated live edit',()=>{
 const h=harness({originalPersist:true}),emitted=[];
 h.context.__schoolNativeSaveGeneration=1;h.context.__schoolNativeSavePending=false;h.context.__schoolNativeSaveFailed=false;
 h.context.CustomEvent=class{constructor(type,options){this.type=type;this.detail=options?.detail;}};
 h.document.dispatchEvent=event=>{emitted.push({type:event.type,detail:copy(event.detail)});return h.document.dispatch(event.type,h.document.body);};
 const source=fs.readFileSync(path.join(root,'Resources/Raw/save-success.js'),'utf8');
 const start=source.indexOf('  function notifyLocalSaved()'),end=source.indexOf('\n  function saved(',start);
 assert(start>=0&&end>start,'The actual source ACK notifier must exist');
 vm.runInContext('(function(w,d){'+source.slice(start,end)+';w.__actualAckNotice512=notifyLocalSaved;})(window,document);',h.context,{filename:'save-success.js#notifyLocalSaved'});
 h.data.staff[0].phone='000512';assert.equal(h.context.saveDb('Synthetic accepted write A'),true);assert.equal(h.writes.length,1);
 const accepted=copy(h.data),originalTotal=h.data.invoices[0].total;
 h.data.invoices[0].total=originalTotal+1;
 // The source really emits school-data-saved with generation=1 here.
 h.context.__actualAckNotice512();
 assert.deepEqual(emitted,[{type:'school-data-saved',detail:{generation:1,source:'sqlite'}}]);
 assert.throws(()=>h.context.saveDb('Synthetic later invalid edit B'),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');
 assert.equal(h.writes.length,1,'The later invalid edit must never reach disk');assert.equal(h.context.db.invoices[0].total,originalTotal);assert.equal(h.context.db.staff[0].phone,'000512','Earlier valid local edit survives');
 assert.deepEqual(copy(h.context.db.invoices),accepted.invoices);
});
