'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/portal-tabs.js'),'utf8');
function harness(role='teacher'){
 const listeners={},timers=[],main={innerHTML:''},root={dataset:{},querySelector:s=>s==='.sp-main'?main:null,removeAttribute(){},setAttribute(k,v){this[k]=v;}};
 const document={readyState:'loading',body:{dataset:{}},getElementById:id=>id==='schoolPortal'?root:null,querySelector:()=>null,addEventListener:(t,f)=>(listeners[t]??=[]).push(f)};
 const shown=[],database={settings:{academicYearId:'Y1',schoolCode:'SYNTHETIC511'},years:[{id:'Y1'}],students:[],v12:{}};
 const window={db:database,currentUser:{id:'USER511',role},SchoolPortalCore:{role:u=>u.role,profileRole:u=>u.role,students:()=>[],year:()=>database.years[0],today:()=>'2026-11-12',can:()=>true,same:(a,b)=>String(a??'')===String(b??'')},SchoolPortal:{show:page=>shown.push(page),icon:()=>'',setSelectedChild(){}},setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout:()=>{},MutationObserver:class{observe(){}},requestAnimationFrame:f=>f(),scrollTo(){}};
 const c=vm.createContext({...window,window,document});vm.runInContext(source,c);for(const f of listeners.DOMContentLoaded||[])f();while(timers.length)timers.shift()();
 function click(selector,dataset){const target={dataset,closest:s=>s===selector?target:null};for(const f of listeners.click||[])f({target,preventDefault(){},stopPropagation(){},stopImmediatePropagation(){}});}
 return {window,root,main,shown,click};
}
test('teacher service grid visibly opens the existing monthly transport page',()=>{const h=harness();assert.match(h.main.innerHTML,/data-pt-route="transportStaff509"/);h.click('[data-pt-route]',{ptRoute:'transportStaff509'});assert.deepEqual(h.shown,['transportStaff509']);assert.equal(h.window.SchoolPortalTabs.view250().page,'live:transportStaff509');});
test('bottom navigation records its transport page so background tab refresh does not replace it with home',()=>{const h=harness();h.click('#schoolPortal [data-sp]',{sp:'transportStaff509'});h.main.innerHTML='ACTIVE-TRANSPORT-EDITOR';h.window.SchoolPortalTabs.refresh();assert.equal(h.main.innerHTML,'ACTIVE-TRANSPORT-EDITOR');assert.equal(h.window.SchoolPortalTabs.view250().page,'legacy:transportStaff509');});
test('restoring a saved teacher transport view re-enters the existing portal page',()=>{const h=harness();h.window.SchoolPortalTabs.restoreView250({page:'live:transportStaff509'});assert.deepEqual(h.shown,['transportStaff509']);assert.equal(h.window.SchoolPortalTabs.view250().page,'live:transportStaff509');});
test('pupil services do not gain the teacher monthly transport entry',()=>{const h=harness('student');assert.doesNotMatch(h.main.innerHTML,/data-pt-route="transportStaff509"/);assert.match(h.main.innerHTML,/data-pt-route="transport"/);});
