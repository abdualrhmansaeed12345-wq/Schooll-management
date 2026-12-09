'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw',n),'utf8');
test('legacy login and menu normalization refuse branch manager promotion, retain whole-school manager',()=>{
 const s=read('index.html'),start=s.indexOf('function v11IsFullAdmin(user){'),end=s.indexOf('function v11AllPermissions()',start);
 const old=s.slice(start,end),other=s.match(/function isAdmin\(u\)\{if\(!u\)return false;const r=n\(u.role\)[^\n]+/)[0];
 const norm=x=>String(x||'').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/\s/g,'');
 const ctx=vm.createContext({v11Role:u=>norm(u.role),v11User:()=>null,V11_ADMIN_ROLES:new Set(['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه']),n:norm});
 vm.runInContext(old+'\n'+other,ctx);
 for(const role of ['manager','schoolmanager','مدير المدرسة','مدير','admin']){
  const u={id:'B1-MGR',username:'branch.manager',role,branchId:'B1',isFullAdmin:false,permissions:{finance:false}};
  const before=JSON.stringify(u);
  assert.equal(ctx.v11IsFullAdmin(u),false,role);assert.equal(ctx.isAdmin(u),false,role);
  assert.equal(JSON.stringify(u),before);
 }
 const prior={username:'branch.manager',role:'مدير',branchId:'B1',branchManager:true,isFullAdmin:true};
 assert.equal(ctx.v11IsFullAdmin(prior),false);assert.equal(ctx.isAdmin(prior),false);
 for(const u of [{...prior,mainBranchAdmin680:true},{username:'admin',role:'admin'},{username:'principal',role:'manager'},{username:'owner',role:'مدير',isFullAdmin:true,branchId:'B1'}]){
  assert.equal(ctx.v11IsFullAdmin(u),true);assert.equal(ctx.isAdmin(u),true);
 }
});
test('uniform editor opens with no selected grade, changes grade, submits real definition without touching movements',async()=>{
 const U=require('../../Resources/Raw/school-uniform555-core.js'),H=require('../Inventory495/harness.cjs'),f=H.fixture();
 f.db.gradeLevels292=[{id:'G568',name:'الصف الرابع',active:true}];const before=structuredClone(f.db);
 const fields=Object.fromEntries(['gradeId','price','components','tailorSupplierId','measurementAddress','measurementInstructions'].map(k=>[k,{value:''}]));
 let changed,submitted=0; const form={elements:fields};
 const direct={checked:true,disabled:false};fields.directTailor584=direct;
 const nodes={im584Direct:direct,im584Mode:{textContent:''},im555UniformPolicy:form,im555Grade:{addEventListener:(e,cb)=>{changed=cb;}},im555Price:fields.price,im555Components:fields.components,im555Tailor:fields.tailorSupplierId,im555MeasurePlace:fields.measurementAddress,im555MeasureNotes:fields.measurementInstructions};
 const c=vm.createContext({w:{SchoolUniform555:U},D:()=>f.db,U:()=>f.actor,Core:{requirePermission(){}},modal(){},uniformOverview561:()=>'',option:()=>'',rows:k=>f.db[k]||[],active:()=>true,name:r=>r.name,$:k=>nodes[k],persistDefinition567:async(form,reason,mutate)=>{mutate(f.db,f.actor);submitted++;return true;}});
 const s=read('inventory-management292.js'),start=s.indexOf('function uniformPolicy555(selectedGrade571='),end=s.indexOf('function uniformArchive571(',start);
 vm.runInContext(s.slice(start,end),c);c.uniformPolicy555();assert.equal(typeof form.onsubmit,'function');assert.equal(fields.price.value,'');
 fields.gradeId.value='G568';changed();fields.price.value='12000';fields.components.value='قميص\nبنطال';direct.checked=false;
 assert.equal(await form.onsubmit({preventDefault(){}}),true);assert.equal(submitted,1);
 const saved=U.details(f.db,'G568');assert.equal(saved.parent.salePrice,12000);assert.equal(saved.components.length,2);
 for(const k of ['invoices','payments','inventoryMovements292','inventoryReservations292'])assert.deepEqual(f.db[k],before[k]);
 fields.gradeId.value='';changed();assert.equal(fields.price.value,'');
});
