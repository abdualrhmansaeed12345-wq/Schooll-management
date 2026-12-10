'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/synced-view-refresh-248.js'),'utf8');
function harness(){
 let id=0,busy=false,route='students',editing=false;
 const timers=new Map(),events=new Map(),calls=[];
 const schedule=fn=>{timers.set(++id,fn);return id;},cancel=i=>timers.delete(i);
 const d={hidden:false,activeElement:{matches:()=>editing},querySelectorAll:()=>[],addEventListener:(n,fn)=>events.set(n,fn)};
 const w={db:{settings:{schoolCode:'SCH-TEST639'}},currentUser:{id:'A'},__workspaceEpoch:'E1',scrollX:0,scrollY:0,scrollTo(){},SchoolInputActivity302:{busy:()=>busy},SchoolDesign:{currentRoute:()=>route},requestIdleCallback:schedule,cancelIdleCallback:cancel,schoolGradeRefresh372:()=>{calls.push('grades:'+route);return true;},SchoolStudentManagement292:{refreshSyncedList:()=>{calls.push('students:'+route);return true;}},SchoolDashboardDataRefresh:()=>{calls.push('dashboard:'+route);return true;},console};
 vm.runInNewContext(source,{window:w,document:d,setTimeout:schedule,clearTimeout:cancel,getComputedStyle:()=>({visibility:'visible'})});
 return {w,d,calls,timers,emit:(n,detail)=>events.get(n)?.({detail}),busy:v=>busy=v,route:v=>route=v,editing:v=>editing=v,step:()=>{const next=timers.entries().next().value;if(!next)return false;timers.delete(next[0]);next[1]();return true;},drain(){let n=0;while(this.step())if(++n>100)throw Error('Unbounded refresh scheduling');}};
}
test('bursts coalesce and background list refresh waits for navigation without losing updates',()=>{
 const h=harness();h.busy(true);for(let i=0;i<100;i++)h.emit('school-data-saved');assert.equal(h.timers.size,1);
 h.step();h.step();assert.equal(h.calls.length,0);assert.equal(h.w.SchoolSyncedViewRefresh.pending(),true);
 h.busy(false);h.drain();assert.deepEqual(h.calls,['grades:students','students:students','dashboard:students']);assert.equal(h.w.SchoolSyncedViewRefresh.pending(),false);
});
test('route switch between slices restarts visible view pass and never refreshes departed route',()=>{
 const h=harness();h.emit('school-sync-applied');h.step();h.step();assert.deepEqual(h.calls,['grades:students']);
 h.route('reports');h.drain();assert.deepEqual(h.calls,['grades:students','grades:reports','students:reports','dashboard:reports']);
});
test('departed account and workspace cannot continue background rendering',()=>{
 const h=harness();h.emit('school-data-saved');h.step();h.step();h.w.__workspaceEpoch='E2';h.w.currentUser={id:'B'};h.drain();assert.deepEqual(h.calls,['grades:students']);assert.equal(h.w.SchoolSyncedViewRefresh.pending(),false);
 h.emit('school-sync-applied');h.drain();assert.equal(h.calls.length,4);
});
test('open editor preserves pending updates until focus leaves; metadata-only events do not redraw',()=>{
 const h=harness();h.emit('school-sync-applied',{businessChanged:false});h.emit('school-data-saved',{businessChanged:false});assert.equal(h.timers.size,0);
 h.editing(true);h.emit('school-data-saved');h.drain();assert.equal(h.calls.length,0);assert.equal(h.w.SchoolSyncedViewRefresh.pending(),true);
 h.editing(false);h.emit('focusout');h.drain();assert.equal(h.calls.length,3);
});
test('a new business change during an existing pass is not dropped',()=>{
 const h=harness();h.emit('school-data-saved');h.step();h.step();h.emit('school-sync-applied');h.drain();assert.deepEqual(h.calls,['grades:students','students:students','dashboard:students','grades:students','students:students','dashboard:students']);
});
