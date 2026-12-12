'use strict';
// Actual inline dispatcher, final router and registration UI; synthetic data
// and DOM boundaries only. Reproduce a legacy rebind between router ticks.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const read=name=>fs.readFileSync(path.join(raw,name),'utf8');
const index=read('index.html');
const start=index.indexOf('function callBase(route,arg){');
const end=index.indexOf('\nfunction install(',start);
assert.match(index.slice(end,end+80),/^\nfunction install\((?:retry766=false)?\)\{/);
assert(start>=0&&end>start,'Extract the actual dispatcher and its legacy rebind');
const dispatcher=index.slice(start,end);

function environment(role='admin'){
 const listeners=new Map(),timers=[],rendered=[],notices=[],fallback=[],history=[];
 let closes=0,saves=0;
 const actor={id:'SYNTHETIC731',username:'fixture731',role,active:true};
 const db={settings:{schoolCode:'SCH-SYNTHETIC731',academicYearId:'Y731'},
  users:[actor],years:[{id:'Y731',name:'Synthetic year',active:true}],
  students:[],classes:[],staff:[],financialAccounts:[],
  v12:{registrationRequests:[],onlinePaymentRequests:[],registrationPeriods:[],operationLedger:[]}};
 const document={readyState:'loading',hidden:false,
  getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],
  addEventListener(name,fn){listeners.set(name,[...(listeners.get(name)||[]),fn]);}};
 const w=vm.createContext({document,console,db,currentUser:actor,
  structuredClone,Date,Math,crypto:require('node:crypto').webcrypto,
  setTimeout(fn){timers.push(fn);return timers.length;},clearTimeout(){},
  setInterval(fn){timers.push(fn);return timers.length;},clearInterval(){}});
 w.window=w;
 // In an actual document, the legacy global function declaration makes go
 // non-configurable. The final router therefore cannot install its accessor.
 Object.defineProperty(w,'go',{value:()=>{},writable:true,enumerable:true,configurable:false});
 w.SchoolOnlineRegistration=require('../../Resources/Raw/online-registration-core.js');
 w.SchoolAcademicStructure292Core=require('../../Resources/Raw/academic-structure292-core.js');
 w.SchoolFinancialYear326=require('../../Resources/Raw/financial-year326-core.js');
 w.SchoolBack={enter:route=>history.push(route)};
 w.closeDrawer=()=>{closes++;};
 w.setContent=(title,html)=>rendered.push({title,html});
 w.toast=message=>notices.push(message);
 w.saveDb=()=>{saves++;throw Error('Reading a registration screen must not save school data');};
 w.v139LegacyGo=route=>fallback.push(route);
 vm.runInContext('(function(){const U=()=>window.currentUser,state={};const API=window.SchoolV1393Revision={};function patchDrawer(){}\n'+dispatcher+'\nAPI.rebindForTest=bindRoutes;bindRoutes();})();',w,{filename:'index.html:actual-dispatcher'});
 vm.runInContext(read('route-final250.js'),w,{filename:'route-final250.js'});
 vm.runInContext(read('online-registration-ui275.js'),w,{filename:'online-registration-ui275.js'});
 for(const fn of listeners.get('DOMContentLoaded')||[])fn();
 w.SchoolRouteFinal250.bind();
 const snapshot=JSON.stringify(db);
 return {w,db,actor,rendered,notices,fallback,history,snapshot,
  rebind(){w.SchoolV1393Revision.rebindForTest();},
  assertUnchanged(){assert.equal(JSON.stringify(db),snapshot);assert.equal(saves,0);},
  get closes(){return closes;}};
}

for(const [route,title,selector] of [
 ['onlineRegistrationReview275','طلبات التسجيل الإلكتروني','or275-admin'],
 ['onlinePaymentReview275','دفعات الطلاب الإلكترونية','or275-admin'],
 ['registrationSettings275','فترة ورسوم التسجيل','or275Policy']
]){
 test(route+' remains reachable immediately after the actual legacy rebind',()=>{
  const h=environment();
  assert.equal(h.w.SchoolRouteFinal250.owner(),true);
  h.w.go(route);
  assert.equal(h.rendered.at(-1)?.title,title,'The registered UI is initially reachable');
  h.rendered.length=0;
  h.rebind();
  assert.equal(h.w.SchoolRouteFinal250.owner(),false,'Exercise the real interval before final-router reownership');
  h.w.go(route);
  assert.equal(h.rendered.at(-1)?.title,title,'Legacy rebind must preserve the registered screen');
  assert.match(h.rendered.at(-1).html,new RegExp(selector));
  assert.equal(h.rendered.length,1,'The route renders once');
  assert.deepEqual(h.fallback,[],'The supported route cannot reach an unknown-tab fallback');
  assert.equal(h.closes,2);
  h.assertUnchanged();
 });
}

test('registration dispatch retains the actual UI account restriction after a legacy rebind',()=>{
 const h=environment('student');h.rebind();
 assert.throws(()=>h.w.go('onlineRegistrationReview275'),/خارج صلاحيات حسابك/);
 assert.throws(()=>h.w.go('onlinePaymentReview275'),/خارج صلاحيات حسابك/);
 assert.throws(()=>h.w.go('registrationSettings275'),/متاحة لمدير النظام/);
 assert.deepEqual(h.rendered,[]);assert.deepEqual(h.fallback,[]);h.assertUnchanged();
});

test('explicit route-template denial is checked before registration rendering',()=>{
 const h=environment();h.rebind();
 h.w.SchoolRoleTemplates250={template:()=>({active:true}),allowedRoute:()=>false};
 h.w.go('onlineRegistrationReview275');
 assert.deepEqual(h.rendered,[]);assert.deepEqual(h.fallback,[]);
 assert.match(h.notices.at(-1),/ليست لديك صلاحية/);h.assertUnchanged();
});

test('unrelated routes retain the original fallback and no registration write occurs',()=>{
 const h=environment();h.rebind();h.w.go('unregistered-synthetic731');
 assert.deepEqual(h.fallback,['unregistered-synthetic731']);assert.deepEqual(h.rendered,[]);h.assertUnchanged();
});
