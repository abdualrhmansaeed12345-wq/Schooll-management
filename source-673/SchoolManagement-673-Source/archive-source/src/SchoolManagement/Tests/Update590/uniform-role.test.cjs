'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const H=require('../Inventory495/harness.cjs'),U=require('../../Resources/Raw/school-uniform555-core.js');
const source=fs.readFileSync(require('node:path').resolve(__dirname,'../../Resources/Raw/index.html'),'utf8');
function navigation(db){
 const script=source.match(/<script id="school-v112-final-fix">([\s\S]*?)<\/script>/)[1];
 const at=script.lastIndexOf('})();');assert(at>=0);
 const c=vm.createContext({db,currentUser:db.users[0],document:{readyState:'loading',addEventListener(){}},setTimeout(){},clearTimeout(){},go:()=>42,schoolV8FinishLogin:()=>43,localStorage:{setItem(){}},console});c.window=c;
 vm.runInContext(script.slice(0,at)+'window.qa590={normalizeAdmins,patchFinalGo,patchBiometricLoginBinding,patchAdminGuards};'+script.slice(at),c);
 c.qa590.patchAdminGuards();c.qa590.patchFinalGo();c.qa590.patchBiometricLoginBinding();c.qa590.normalizeAdmins();assert.equal(c.go('inventory'),42);assert.equal(c.schoolV8FinishLogin(c.currentUser,false),43);
 const start=source.indexOf('function v11AdminCompatCall('),end=source.indexOf('function v11InstallAdminCompatibility(',start);
 c.v11User=()=>c.currentUser;c.v11IsFullAdmin=()=>true;vm.runInContext(source.slice(start,end),c);
 assert.equal(c.v11AdminCompatCall(()=>c.currentUser.role,null,[]),db.users[0].role);
}
test('legacy navigation is read-only for admin aliases, inactive users and branch roles',()=>{
 for(const role of ['admin','مدير','schoolManager']){
  const db={settings:{},users:[{id:'ADM',username:'admin',role,active:true,isFullAdmin:true,permissions:{finance:true}},{id:'B',username:'branch',role:'manager',branchId:'B1',isFullAdmin:false,permissions:{finance:false}},{id:'OFF',username:'old',role:'manager',active:false,permissions:{finance:false}}]};
  const before=structuredClone(db);navigation(db);assert.deepEqual(db,before);
 }
});
test('create and edit a uniform after legacy navigation; account tampering is still rejected',()=>{
 const f=H.fixture();f.db.gradeLevels292=[{id:'G590',name:'الصف الرابع',active:true}];
 const supplier={id:'TAILOR590',name:'Synthetic tailor',active:true};f.db.suppliers.push(supplier);
 for(const price of [30000,35000]){
  const before=structuredClone(f.db);navigation(f.db);
  U.save(f.db,f.actor,{gradeId:'G590',price,tailorCost571:20000,tailorSupplierId:supplier.id,components:['قميص','بنطال'],directTailor584:true});
  assert.deepEqual(f.db.users,before.users);
  f.validate(f.packet(before,f.db));
  const bad=structuredClone(f.db);bad.users[0].role=bad.users[0].role==='admin'?'مدير':'admin';
  assert.throws(()=>f.validate(f.packet(before,bad)),/حفظ تعريفات المخزون|صلاحيات|تدقيق|حساب/);
  assert.equal(U.details(f.db,'G590').parent.salePrice,price);
 }
});
