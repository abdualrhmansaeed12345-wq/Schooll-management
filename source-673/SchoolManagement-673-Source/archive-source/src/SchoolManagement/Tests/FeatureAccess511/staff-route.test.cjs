'use strict';
const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const text=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/workspace.js'),'utf8');
function harness(role='admin'){
 const listeners={},calls=[],messages=[],db={settings:{schoolCode:'SYNTHETIC511'},staff:[]};
 const w={db,currentUser:{id:'U511',role,active:true},SchoolWorkspaceCore:{admin:u=>u.role==='admin',rows:(d,k)=>d[k]||[],role:u=>u.role},openEntity:(...args)=>calls.push(args),toast:m=>messages.push(m)};
 const d={readyState:'loading',addEventListener:(t,f)=>(listeners[t]??=[]).push(f),getElementById:()=>null};
 const c=vm.createContext({window:w,document:d,setInterval:()=>0,setTimeout:()=>0});vm.runInContext(text.replace('w.SchoolWorkspace={','rosterKind="staff";\nw.SchoolWorkspace={'),c);
 return {calls,messages,async click(id){const button={dataset:{sw:'edit-record',id},disabled:false},target={closest:s=>s==='[data-sw]'?button:null};for(const f of listeners.click||[])await f({target,preventDefault(){}});assert.equal(button.disabled,false);}};
}
test('actual roster click passes original text and numeric-looking staff IDs without creating an add form',async()=>{const h=harness();await h.click('STAFF-511-A');await h.click('0007');assert.deepEqual(h.calls,[['staff','STAFF-511-A'],['staff','0007']]);});
test('staff route keeps its authorization gate for a teacher account',async()=>{const h=harness('teacher');await h.click('STAFF-511-A');assert.deepEqual(h.calls,[]);assert.match(h.messages[0],/لا توجد صلاحية/);});
