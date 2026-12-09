'use strict';
// Isolated UI/service regression fixtures. No files in a running school are opened.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'../..'),raw=name=>fs.readFileSync(path.join(root,'Resources/Raw',name),'utf8'),clone=x=>JSON.parse(JSON.stringify(x)),beforePath=path.join(root,'artifacts/Update491/BeforeAll/Resources/Raw');
function base(){
 const actor={id:'ADMIN491',username:'admin491',role:'admin',isFullAdmin:true,active:true},db={settings:{academicYearId:'Y491',schoolCode:'SCH-TEST491',classResponsibilities:{C1:{activities:'user:U1',behavior:'user:OLD',homework:'user:U3'},C2:{activities:'user:U2',attendance:'staff:S2'},OLDCLASS:{monitoring:'user:OLD'}},classResponsibilityReviewers:{C1:{activities:'user:U2'},C2:{behavior:'user:U3'}}},years:[{id:'Y491'},{id:'YOLD',closed:true,gradePolicy:{assessmentPolicy:{version:0,termTotal:40}}}],classes:[{id:'C1',name:'الفصل الأول',yearId:'Y491'},{id:'C2',name:'الفصل الثاني',yearId:'Y491'},{id:'OLDCLASS',name:'الفصل السابق',yearId:'YOLD'}],users:[actor,{id:'U1',name:'أحمد إدخال',role:'teacher',active:true},{id:'U2',name:'مدقق ثان',role:'teacher',active:true},{id:'U3',name:'مسؤول ثالث',role:'teacher',active:true},{id:'OLD',name:'اختيار محفوظ موقوف',role:'teacher',active:false}],staff:[{id:'S2',name:'مشرف ثان',active:true}],students:[],grades:[{id:'GOLD',yearId:'YOLD',studentId:'STOLD',total:38}],v12:{operationLedger:[{id:'KEEP'}]}};
 const messages=[],saved=[],listeners={},doc={readyState:'loading',getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(type,fn)=>(listeners[type]||=[]).push(fn),documentElement:{}};
 const w={db,currentUser:actor,document:doc,SchoolV61Core:require('../../Resources/Raw/v61-core.js'),SchoolAcademicYearScope326:require('../../Resources/Raw/academic-year-scope326.js'),SchoolWorkspaceCore:require('../../Resources/Raw/workspace-core.js'),SchoolAcademicCore:require('../../Resources/Raw/academic-core.js'),SchoolV60Core:require('../../Resources/Raw/v60-core.js'),toast:x=>messages.push(String(x)),saveDb:reason=>{saved.push(reason);return w.failSave?false:true;},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,addEventListener:(type,fn)=>(listeners[type]||=[]).push(fn),MutationObserver:class{observe(){}disconnect(){}},console};
 w.window=w;w.globalThis=w;
 vm.runInNewContext(raw('v61-operational-fixes.js').replace('w.SchoolV61={','w.SchoolV61={test491:{saveClassResponsibilities,responsibilityChoices491,responsibilityOptionPage491,classResponsibilitiesMarkup},'),w,{filename:'v61-operational-fixes.js'});
 return {w,db,actor,doc,messages,saved,api:w.SchoolV61.test491};
}
function select(kind,original,value=original,review=false){return {dataset:{[review?'v61ReviewKind':'v61Kind']:kind,v61Original:original,v61Chosen:value},value,hasAttribute:name=>review&&name==='data-v61-review-kind'};}
function form(h,cards){const form={__responsibilityContext491:{database:h.db,actor:h.actor,yearId:'Y491'},querySelectorAll:()=>cards.map(c=>({dataset:{v61Class:c.id,v61Ready:'1'},querySelectorAll:()=>c.fields}))};return form;}
test('large responsibility screen creates class headings without multiplying account option lists',()=>{
 const h=base();for(let i=0;i<10000;i++)h.db.users.push({id:'L'+i,name:'حساب '+i,active:true,role:'parent'});for(let i=0;i<120;i++)h.db.classes.push({id:'LC'+i,name:'فصل '+i,yearId:'Y491'});
 const before=JSON.stringify(h.db),html=h.api.classResponsibilitiesMarkup();assert(!html.includes('<option'));assert.equal((html.match(/data-v61-class="/g)||[]).length,122);assert(html.length<60000);assert.equal(JSON.stringify(h.db),before);assert.equal(h.saved.length,0);
});
test('choice paging keeps selected token outside the first page and can reach the final record',()=>{
 const h=base();for(let i=0;i<600;i++)h.db.users.push({id:'L'+i,name:'حساب '+i,active:true,role:'parent'});const groups=h.api.responsibilityChoices491('C1',true),first=h.api.responsibilityOptionPage491('user:L599',groups,'',50),last=h.api.responsibilityOptionPage491('',groups,'',1000);
 assert.match(first.html,/<option value="user:L599" selected>/);assert.equal(first.shown,50);assert(first.matched>600);assert.match(last.html,/value="user:L599"/);assert.equal(last.shown,last.matched);assert((first.html.match(/<option/g)||[]).length<=52);
});
test('inactive saved assignment is displayed and searchable accounts are not removed from the catalogue',()=>{
 const h=base(),groups=h.api.responsibilityChoices491('C1',false),saved=h.api.responsibilityOptionPage491('user:OLD',groups,'مسؤول ثالث',50),search=h.api.responsibilityOptionPage491('',groups,'احمد',50);
 assert.match(saved.html,/<option value="user:OLD" selected>/);assert.match(saved.html,/اختيار محفوظ موقوف/);assert.match(saved.html,/value="user:U3"/);assert.match(search.html,/value="user:U1"/);
});
test('saving one edited field preserves unopened classes, old-year assignments and untouched inactive choices',()=>{
 const h=base(),oldYear=JSON.stringify([h.db.years,h.db.grades]),before=clone(h.db.settings),f=form(h,[{id:'C1',fields:[select('activities','user:U1','user:U3'),select('behavior','user:OLD'),select('homework','user:U3'),select('activities','user:U2','user:U2',true)]}]);
 h.api.saveClassResponsibilities(f);assert.equal(h.saved.length,1);assert.equal(h.db.settings.classResponsibilities.C1.activities,'user:U3');assert.equal(h.db.settings.classResponsibilities.C1.behavior,'user:OLD');assert.deepEqual(clone(h.db.settings.classResponsibilities.C2),before.classResponsibilities.C2);assert.deepEqual(clone(h.db.settings.classResponsibilities.OLDCLASS),before.classResponsibilities.OLDCLASS);assert.deepEqual(clone(h.db.settings.classResponsibilityReviewers),before.classResponsibilityReviewers);assert.equal(JSON.stringify([h.db.years,h.db.grades]),oldYear);
});
test('an unchanged form does not save defaults or add audit rows',()=>{
 const h=base(),before=JSON.stringify(h.db);h.api.saveClassResponsibilities(form(h,[{id:'C1',fields:[select('behavior','user:OLD'),select('homework','user:U3')]}]));assert.equal(h.saved.length,0);assert.equal(JSON.stringify(h.db),before);
});
test('sync updates to untouched fields and unopened classes survive a local draft save',()=>{
 const h=base(),f=form(h,[{id:'C1',fields:[select('activities','user:U1','user:U3'),select('homework','user:U3')]}]);h.db.settings.classResponsibilities.C1.homework='user:U2';h.db.settings.classResponsibilities.C2.attendance='user:U1';h.db.settings.unrelatedSync491='KEEP';h.api.saveClassResponsibilities(f);
 assert.equal(h.saved.length,1);assert.equal(h.db.settings.classResponsibilities.C1.activities,'user:U3');assert.equal(h.db.settings.classResponsibilities.C1.homework,'user:U2');assert.equal(h.db.settings.classResponsibilities.C2.attendance,'user:U1');assert.equal(h.db.settings.unrelatedSync491,'KEEP');
});
test('a concurrent change of the same edited field refuses the stale draft before mutation',()=>{
 const h=base(),f=form(h,[{id:'C1',fields:[select('activities','user:U1','user:U3')]}]);h.db.settings.classResponsibilities.C1.activities='user:U2';const before=JSON.stringify(h.db);h.api.saveClassResponsibilities(f);assert.equal(h.saved.length,0);assert.equal(JSON.stringify(h.db),before);assert.match(h.messages.at(-1),/المزامنة/);
});
for(const change of ['database','year','actor','permission'])test('responsibility draft cannot save after '+change+' changes',()=>{
 const h=base(),f=form(h,[{id:'C1',fields:[select('activities','user:U1','user:U3')]}]);if(change==='database')h.w.db=clone(h.db);if(change==='year')h.db.settings.academicYearId='YOLD';if(change==='actor')h.w.currentUser={...h.actor};if(change==='permission'){h.actor.role='teacher';h.actor.isFullAdmin=false;}const before=JSON.stringify(h.w.db);h.api.saveClassResponsibilities(f);assert.equal(h.saved.length,0);assert.equal(JSON.stringify(h.w.db),before);
});
test('reviewer independence remains enforced',()=>{const h=base(),before=JSON.stringify(h.db);h.api.saveClassResponsibilities(form(h,[{id:'C1',fields:[select('activities','user:U1','user:U2')]}]));assert.equal(h.saved.length,0);assert.equal(JSON.stringify(h.db),before);assert.match(h.messages.at(-1),/مختلفاً/);});
test('failed local save restores all responsibility values and prior ledger',()=>{const h=base(),before=JSON.stringify(h.db);h.w.failSave=true;h.api.saveClassResponsibilities(form(h,[{id:'C1',fields:[select('activities','user:U1','user:U3')]}]));assert.equal(h.saved.length,1);assert.equal(JSON.stringify(h.db),before);assert.match(h.messages.at(-1),/تعذر حفظ/);});
function loadNavigation(source){const h=base();vm.runInNewContext(source,h.w,{filename:'navigation.js'});return h;}
test('legacy settings aliases share one hub; every prior setting action and all canonical school sections remain available with the preexisting terms-to-calendar alias',()=>{
 const h=loadNavigation(raw('navigation.js')),N=h.w.SchoolNavigation;
 for(const route of ['settings','systemSettings','schoolSettings','v60Settings','schoolHubV16','settingsCenter','systemSettingsCenter'])assert.equal(N.canonical(route),'settingsHub293');
 const actions=new Set(N.settingsCatalog.flatMap(x=>x.actions.map(a=>a[0]+'|'+a[1])));for(const key of ['profile','grades','calendar','admission','attachments','attendance','floors'])assert(actions.has('school|'+key),key);assert(!actions.has('school|terms'),'Terms use the existing canonical calendar section');assert(actions.has('route|syncTenantV12'));for(const key of ['policies','numbering'])assert(actions.has('v60|'+key));assert(actions.has('route|currencySettings'));
 if(fs.existsSync(path.join(beforePath,'navigation.js'))){const old=loadNavigation(fs.readFileSync(path.join(beforePath,'navigation.js'),'utf8')).w.SchoolNavigation;for(const action of old.settingsCatalog.flatMap(x=>x.actions))assert(actions.has(action[0]+'|'+action[1]),'Dropped '+action.join('|'));}
});
test('SchoolSettings and V60 deep links delegate once to the unified hub and keep administrative guard',()=>{
 const h=base(),calls=[];h.w.SchoolNavigation={showSettingsCenter:x=>{calls.push(x);return true;}};vm.runInNewContext(raw('school-settings.js'),h.w,{filename:'school-settings.js'});vm.runInNewContext(raw('v60-system.js'),h.w,{filename:'v60-system.js'});
 for(const key of ['profile','grades','calendar','terms','admission','attachments','attendance','floors','sync']){const n=calls.length;h.w.SchoolSettings.show(key);assert.equal(calls.length,n+1);assert.equal(calls.at(-1).kind,'school');assert.equal(calls.at(-1).key,key==='terms'?'calendar':key);}
 for(const key of ['policies','numbering','currencies']){const n=calls.length;h.w.SchoolV60.showSettings(key);assert.equal(calls.length,n+1);assert.equal(calls.at(-1).kind,'v60');assert.equal(calls.at(-1).key,key);}
 h.actor.role='teacher';h.actor.isFullAdmin=false;assert.throws(()=>h.w.SchoolSettings.show('grades'));const n=calls.length;h.w.SchoolV60.showSettings('policies');assert.equal(calls.length,n);
});
test('V60 read forms use a detached default view and never populate missing settings in the school',()=>{
 const h=base();delete h.db.settings.numbering;h.db.currencies=[];const before=JSON.stringify(h.db);
 vm.runInNewContext(raw('v60-system.js').replace('w.SchoolV60={','w.SchoolV60={test491:{numberingForm,currenciesForm,policiesForm},'),h.w,{filename:'v60-system.js'});
 for(const key of ['numberingForm','currenciesForm','policiesForm'])assert(h.w.SchoolV60.test491[key]().length>0);assert.equal(JSON.stringify(h.db),before);assert.equal(h.saved.length,0);
});
test('appearance systemSettings handler opens the same hub',()=>{
 const h=base(),calls=[];h.w.SchoolNavigation={showSettingsCenter:()=>calls.push('hub')};vm.runInNewContext(raw('appearance.js'),h.w,{filename:'appearance.js'});h.w.SchoolAppearance.show('systemSettings');assert.deepEqual(calls,['hub']);assert.equal(h.saved.length,0);
});

test('responsibility audit before/after snapshots cannot change with later local or sync mutations',()=>{
 const h=base(),prior=h.db.settings.classResponsibilities;h.api.saveClassResponsibilities(form(h,[{id:'C1',fields:[select('activities','user:U1','user:U3')]}]));assert.equal(h.saved.length,1);const audit=h.db.v12.operationLedger.at(-1),before=JSON.stringify(audit);
 h.db.settings.classResponsibilities.C1.activities='user:U2';h.db.settings.classResponsibilityReviewers.C2.behavior='user:U1';prior.C1.activities='user:OLD';assert.equal(JSON.stringify(audit),before);
});
test('school profile currency preview does not initialize ERP defaults or school tables',()=>{
 const h=base();h.w.SchoolErpCore=require('../../Resources/Raw/erp-core.js');h.db.currencies=[];const before=JSON.stringify(h.db);
 vm.runInNewContext(raw('school-settings.js').replace('w.SchoolSettings={','w.SchoolSettings={currencyPreview491:schoolCurrencyLabel491,'),h.w,{filename:'school-settings.js'});
 assert(h.w.SchoolSettings.currencyPreview491());assert.equal(JSON.stringify(h.db),before);assert.equal(h.saved.length,0);
});

test('opening floor supervisor settings leaves a missing assignment table absent until an actual save',()=>{
 const h=base(),before=JSON.stringify(h.db);vm.runInNewContext(raw('floor-supervisors-v51.js'),h.w,{filename:'floor-supervisors-v51.js'});
 assert(h.w.SchoolFloorSupervisors.settingsHtml().includes('floorAssignmentFloor'));assert.equal(JSON.stringify(h.db),before);assert.equal(h.saved.length,0);
});
