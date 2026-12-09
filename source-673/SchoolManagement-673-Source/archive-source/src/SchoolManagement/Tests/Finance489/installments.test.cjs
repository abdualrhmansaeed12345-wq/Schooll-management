'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sourceRoot=process.env.SCHOOL489_SOURCE_ROOT||path.resolve(__dirname,'../..');
const core=fs.readFileSync(path.join(sourceRoot,'Resources/Raw/installments250-core.js'),'utf8');
const ui=fs.readFileSync(path.join(sourceRoot,'Resources/Raw/finance250-ui.js'),'utf8');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const plan=(id,invoiceId)=>({id,invoiceId,studentId:'S1',currency:'YER',totalCents:10000,active:true,version:1,schedule:[{id:'الفصل الأول-1',term:'الفصل الأول',dueDate:'2026-11-01',amountCents:10000}]});
 return{settings:{academicYearId:'Y2',baseCurrency:'YER',closedYearIds:['Y1']},years:[{id:'Y1',name:'2025–2026',status:'closed'},{id:'Y2',name:'2026–2027',status:'open'}],students:[{id:'S1',name:'طالب اختبار',guardianId:'G1'}],users:[{id:'P1',role:'parent',guardianId:'G1',active:true}],invoices:[{id:'I-OLD',number:'OLD-INVOICE',studentId:'S1',yearId:'Y1',total:100,paid:20},{id:'I-NOW',number:'CURRENT-INVOICE',studentId:'S1',yearId:'Y2',total:100,paid:30},{id:'I-UNKNOWN',number:'UNKNOWN-INVOICE',studentId:'S1',total:100,paid:0}],v12:{installmentPlans:[plan('P-OLD','I-OLD'),plan('P-NOW','I-NOW'),plan('P-UNKNOWN','I-UNKNOWN')],notifications:[]}};
}
function boot(db=fixture()){
 const events={},elements={},messages=[],selected=[];let html='',saves=0,saveResult=true;
 const d={readyState:'loading',addEventListener(type,fn){(events[type]??=[]).push(fn);},getElementById(id){return elements[id]||(elements[id]={id,value:'',textContent:'',scrollIntoView(){}});},querySelectorAll(query){if(query==='[data-f250-plan-check]:checked')return selected.map(id=>({dataset:{f250PlanCheck:id},checked:true}));return[];}};
 const L={admin(u){if(u.role!=='admin')throw Error('صلاحية غير كافية');},init(db){db.v12??={};return db.v12.ledger250??={analytics:[]};},cents(v){const n=Number(v||0);if(!Number.isFinite(n))throw Error('رقم غير صالح');return Math.round(n*100);},money(v){return Number(v||0)/100;},date(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v))||Number.isNaN(Date.parse(v)))throw Error('تاريخ غير صالح');return v;}};
 const w={db,currentUser:{id:'A1',role:'admin'},SchoolLedger250:L,SchoolPortal:{notify(x){messages.push(String(x));}},setContent(title,content){html=content;},saveDb(){saves++;return saveResult;},confirm(){return true;}};
 const context=vm.createContext({window:w,document:d,console,setTimeout(){},clearTimeout(){}});
 vm.runInContext(core,context,{filename:'installments250-core.js'});vm.runInContext(ui,context,{filename:'finance250-ui.js'});
 const api={w,d,events,messages,selected,get html(){return html;},get saves(){return saves;},failSave(){saveResult=false;},show(){assert.equal(w.SchoolFinance250UI.show('installments'),true);},changeYear(value){for(const fn of events.change||[])fn({target:{id:'f250InstallmentYear',value}});},click(action,id=''){const button={dataset:{f250:action,id},closest(selector){return selector==='[data-f250]'?this:null;}};for(const fn of events.click||[])fn({target:button,preventDefault(){}});},setForm(invoice='I-NOW'){for(const [id,value]of Object.entries({f250Invoice:invoice,f250FirstTotal:'100',f250FirstCount:'2',f250FirstStart:'2026-11-01',f250SecondTotal:'0',f250SecondCount:'1',f250SecondStart:'2027-01-01'}))d.getElementById(id).value=value;}};
 api.show();return api;
}
test('default installment view includes only current-year invoices and plans',()=>{
 const app=boot();assert.match(app.html,/CURRENT-INVOICE/);assert.doesNotMatch(app.html,/OLD-INVOICE|UNKNOWN-INVOICE|data-id="P-OLD"|data-id="P-UNKNOWN"/);assert.match(app.html,/f250InstallmentYear/);
});
test('history selection displays old debt without mutation controls',()=>{
 const app=boot();const before=copy(app.w.db);app.changeYear('Y1');assert.match(app.html,/OLD-INVOICE/);assert.doesNotMatch(app.html,/CURRENT-INVOICE|data-f250="cancel-all-plans"|data-f250="cancel-plan"/);assert.match(app.html,/<fieldset[^>]+disabled/);assert.deepEqual(app.w.db,before);
});
test('cancel-all affects only active current-year plans and leaves old balances intact',()=>{
 const app=boot(),old=copy(app.w.db.v12.installmentPlans[0]),unknown=copy(app.w.db.v12.installmentPlans[2]),invoices=copy(app.w.db.invoices);app.click('cancel-all-plans');assert.equal(app.w.db.v12.installmentPlans[1].active,false);assert.deepEqual(app.w.db.v12.installmentPlans[0],old);assert.deepEqual(app.w.db.v12.installmentPlans[2],unknown);assert.deepEqual(app.w.db.invoices,invoices);assert.equal(app.saves,1);
});
test('a forged or stale selected plan cannot cancel an older-year plan or partially cancel current plans',()=>{
 const app=boot(),before=copy(app.w.db.v12.installmentPlans);app.selected.push('P-NOW','P-OLD');app.click('cancel-selected-plans');assert.deepEqual(app.w.db.v12.installmentPlans,before);assert.equal(app.saves,0);assert.match(app.d.getElementById('f250InstallmentError').textContent,/السنة|خطط/);
});
test('history and closed-year actions remain guarded even if invoked directly',()=>{
 const app=boot();app.changeYear('Y1');const before=copy(app.w.db);app.setForm('I-OLD');app.click('save-plan');app.click('cancel-plan','P-OLD');app.click('cancel-all-plans');assert.deepEqual(app.w.db,before);assert.equal(app.saves,0);
 app.w.db.settings.closedYearIds.push('Y2');app.changeYear('Y2');app.click('cancel-all-plans');assert.equal(app.saves,0);
});
test('failed local save restores installment state and notifications',()=>{
 const app=boot(),beforePlans=copy(app.w.db.v12.installmentPlans),beforeNotices=copy(app.w.db.v12.notifications);app.failSave();app.click('cancel-all-plans');assert.deepEqual(copy(app.w.db.v12.installmentPlans),beforePlans);assert.deepEqual(copy(app.w.db.v12.notifications),beforeNotices);assert.match(app.d.getElementById('f250InstallmentError').textContent,/تعذر حفظ/);
});
test('plan and parent notification are persisted in one successful local transaction',()=>{
 const app=boot();app.setForm();const invoices=copy(app.w.db.invoices);app.click('save-plan');assert.equal(app.saves,1);assert.equal(app.w.db.v12.installmentPlans[1].schedule.length,2);assert.equal(app.w.db.v12.notifications.length,1);assert.equal(app.w.db.v12.notifications[0].sourceId,'P-NOW');assert.deepEqual(app.w.db.invoices,invoices);
});
test('failed plan save restores both plan and newly prepared parent notification',()=>{
 const app=boot(),before=copy(app.w.db.v12);app.setForm();app.failSave();app.click('save-plan');assert.deepEqual(copy(app.w.db.v12),before);assert.equal(app.saves,1);
});
test('an invoice outside the current year cannot be saved by a stale form value',()=>{
 const app=boot(),before=copy(app.w.db.v12);app.setForm('I-OLD');app.click('save-plan');assert.deepEqual(app.w.db.v12,before);assert.equal(app.saves,0);assert.match(app.d.getElementById('f250InstallmentError').textContent,/السنة الحالية/);
});
test('school or active-year changes reset the history selection and never show the previous school',()=>{
 const app=boot();app.changeYear('Y1');app.w.db=fixture();app.w.db.invoices=app.w.db.invoices.filter(x=>x.id==='I-NOW').map(x=>({...x,number:'SECOND-SCHOOL'}));app.show();assert.match(app.html,/SECOND-SCHOOL/);assert.doesNotMatch(app.html,/OLD-INVOICE/);
 app.w.db.settings.academicYearId='Y3';app.w.db.years.push({id:'Y3',name:'2027–2028'});app.show();assert.doesNotMatch(app.html,/SECOND-SCHOOL|OLD-INVOICE/);
});
test('legacy records with no year remain visible only in an explicit read-only view',()=>{
 const app=boot();app.changeYear('');assert.match(app.html,/UNKNOWN-INVOICE/);assert.doesNotMatch(app.html,/CURRENT-INVOICE|OLD-INVOICE/);assert.match(app.html,/<fieldset[^>]+disabled/);const before=copy(app.w.db);app.click('cancel-all-plans');assert.deepEqual(app.w.db,before);
});
test('the invoice year is authoritative over a mismatched plan year',()=>{
 const db=fixture();db.v12.installmentPlans[0].yearId='Y2';const app=boot(db);assert.doesNotMatch(app.html,/OLD-INVOICE|data-id="P-OLD"/);app.click('cancel-all-plans');assert.equal(db.v12.installmentPlans[0].active,true);
});

