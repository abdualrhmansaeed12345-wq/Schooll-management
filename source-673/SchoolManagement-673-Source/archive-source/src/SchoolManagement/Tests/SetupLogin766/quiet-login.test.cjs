'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/portal-login.js'),'utf8');
function setup(){
 const begin=source.indexOf('  function prepareMountedSchool(){');
 const end=source.indexOf('  restoreRememberedUsername();',begin);
 assert(begin>0&&end>begin);
 let timer, idle, snapshots=0,metadata=0;
 const events={},form={isConnected:true,addEventListener(name,fn){events[name]=fn;}};
 const window={__schoolNativeHost:true,__workspaceSchoolReady:true,db:{settings:{}},
  SchoolEntryIsolation:{locked:()=>true,officialData:d=>d===window.db},
  SchoolLazyMedia723:{enabled:()=>true},
  SchoolAutoSync:{baselinePreparation730(){metadata++;return {ready:false}},
   async prepareBaseline730(){snapshots++}},
  setTimeout(fn,ms){assert(ms>=500);return timer=fn},
  clearTimeout(id){if(timer===id)timer=null},
  requestIdleCallback(fn){idle=fn}};
 vm.runInNewContext(source.slice(begin,end),{form,window});
 return {events,window,form,timeout(){timer()},idle(){idle()},counts(){return [metadata,snapshots]}};
}
test('rapid typing invalidates scheduled work before reading baseline metadata',()=>{
 const s=setup();s.timeout();
 for(let i=0;i<120;i++){s.events.focusin();s.events.keydown();s.events.input();}
 s.idle();assert.deepEqual(s.counts(),[0,0]);
 s.timeout();s.idle();assert.deepEqual(s.counts(),[1,1]);
});
for(const phase of ['submit','school-change','signed-in','restored','detached']){
 test('no speculative snapshot after '+phase,()=>{
  const s=setup();s.timeout();
  if(phase==='submit')s.events.submit();
  if(phase==='school-change')s.window.db={settings:{}};
  if(phase==='signed-in')s.window.currentUser={id:'QA'};
  if(phase==='restored')s.window.db.settings.localRestoreAwaitingSyncSetup=true;
  if(phase==='detached')s.form.isConnected=false;
  s.idle();assert.deepEqual(s.counts(),[0,0]);
 });
}
