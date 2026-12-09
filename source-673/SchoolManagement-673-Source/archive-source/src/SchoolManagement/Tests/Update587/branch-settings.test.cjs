'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/school-settings.js'),'utf8');
function harness(key){
 const status={textContent:''},button={disabled:false},body={innerHTML:'',querySelector:s=>s==='button'?button:status};
 const db={settings:{branchScoped:true,schoolName:'Synthetic school',term1Start:'2026-09-01',academicYearId:'Y1'},v12:{schoolCalendar:{weekDays:['السبت'],dayStart:'07:30',lessonsPerDay:6,lessonMinutes:40}}},actor={id:'BRANCH587',username:'branch.manager',branchId:'B1',role:'manager',isFullAdmin:false};
 const w={SchoolOfficeSync:{run:async force=>{assert.equal(force,true);return true;}}};
 const c=vm.createContext({D:()=>db,U:()=>actor,w,esc:v=>String(v??'').replace(/</g,'&lt;')});
 vm.runInContext(src.slice(src.indexOf('function branchSettingsView('),src.indexOf('function sectionForm('))+src.slice(src.indexOf('function renderSection('),src.indexOf('function show(tab)')),c);
 const panel={open:true,dataset:{cfgSection:key},querySelector:()=>body};c.renderSection(panel);return {db,actor,c,body,button,status,w};
}
for(const key of ['profile','calendar'])test('branch '+key+' is read only before any save or synchronization',()=>{
 const h=harness(key),before=structuredClone(h.db);assert.match(h.body.innerHTML,/للقراءة فقط/);assert(!/<form|<input|type="submit"/.test(h.body.innerHTML));assert.deepEqual(h.db,before);
 if(key==='calendar'){assert.match(h.body.innerHTML,/2026-09-01/);assert.match(h.body.innerHTML,/07:30/);}
});
test('branch synchronization uses the scoped service and displays failures without claiming completion',async()=>{
 const h=harness('sync');await h.button.onclick();assert.match(h.status.textContent,/اكتملت/);assert.equal(h.button.disabled,false);
 h.w.SchoolOfficeSync.run=async()=>{throw Error('SYNTHETIC_CONNECTION_FAILED');};await h.button.onclick();assert.equal(h.status.textContent,'SYNTHETIC_CONNECTION_FAILED');assert.equal(h.button.disabled,false);
 h.w.SchoolOfficeSync.run=async()=>false;await h.button.onclick();assert.match(h.status.textContent,/لم يتأكد/);
 delete h.w.SchoolOfficeSync;await h.button.onclick();assert.match(h.status.textContent,/غير جاهزة/);
});
