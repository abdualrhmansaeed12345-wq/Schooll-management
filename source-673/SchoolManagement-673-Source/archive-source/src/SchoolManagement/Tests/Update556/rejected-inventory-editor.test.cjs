'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../../Resources/Raw');
const view=fs.readFileSync(path.join(root,'inventory-management292.js'),'utf8');
const sync=fs.readFileSync(path.join(root,'school-sync-center.js'),'utf8');
const Inventory=require('../../Resources/Raw/inventory-management292-core.js');
const H=require('../Inventory495/harness.cjs');

test('rejected inventory record opens a real, specific item editor',()=>{
  assert.match(sync,/info\.table==='schoolSupplies'&&w\.SchoolInventoryManagement292\?\.editItem/);
  assert.match(sync,/editItem\(info\.recordId\)/);
  const f=H.fixture(),record={id:'REVIEW-556',name:'Synthetic rejected item',active:true};
  (f.db.schoolSupplies||=[]).push(record);
  const reached=new Error('Reached the item edit permission');
  const window={db:f.db,currentUser:f.actor,SchoolInventoryManagement292Core:{...Inventory,
    requirePermission(database,actor,action){assert.equal(database,f.db);assert.equal(actor,f.actor);assert.equal(action,'edit');throw reached;}
  }};
  require('node:vm').runInNewContext(view,{window,document:{readyState:'loading',addEventListener(){}}});
  assert.throws(()=>window.SchoolInventoryManagement292.editItem(record.id),e=>e===reached);
  assert.throws(()=>window.SchoolInventoryManagement292.editItem('missing-556'),/الصنف المطلوب/);
  assert.match(view,/if\(action==='item-edit'\)return itemNew\(idValue\)/);
});
test('editing preserves the same item and reference fields, not a duplicate',()=>{
  assert.match(view,/function itemNew\(itemId=''\)/);
  assert.match(view,/Core\.requirePermission\(D\(\),U\(\),old\?'edit':'add'\)/);
  assert.match(view,/const input=\{\.\.\.\(old\|\|\{\}\),type:/);assert.match(view,/persistDefinition567\(form,old\?'تعديل صنف مخزون':'حفظ صنف مخزون',\(db,user\)=>Core\.itemSave\(db,user,input\)/);
  const f=H.fixture();
  Inventory.itemSave(f.db,f.actor,{id:'SUP-EDIT556',name:'خدمة الزي القديمة',sku:'SERVICE-556',type:'service',salePrice:500,active:true});
  const before=structuredClone(f.db);
  Inventory.itemSave(f.db,f.actor,{...f.db.schoolSupplies.find(x=>x.id==='SUP-EDIT556'),name:'خدمة الزي المصححة',salePrice:800});
  const records=f.db.schoolSupplies.filter(x=>x.id==='SUP-EDIT556');
  assert.equal(records.length,1);
  assert.equal(records[0].salePrice,800);
  assert.equal(records[0].type,'service');
  assert.equal(records[0].sku,'SERVICE-556');
  assert.equal(records[0].name,'خدمة الزي المصححة');
  f.validate(f.packet(before,f.db));
});
test('old or inactive items and governed grade-uniform components are not edited directly',()=>{
  assert.match(view,/if\(itemId&&!active\(old\)\)throw Error/);
  assert.match(view,/String\(old\.id\)\.startsWith\('UNIFORM555-'\)/);
  assert.match(view,/if\(old\)\{for\(const \[id,value\]/);
  assert.match(view,/old\?\.reorderLevel\?\?Core\.policy/);
});
test('rejected review workflow still requires the server ACK, never marks old rejection as accepted',()=>{
  assert.match(sync,/reviewRejected461/);
  assert.match(sync,/apply-repair461:/);
  assert.match(sync,/نجاح هذه المراجعة لا يعني اعتماد التصحيح على الخادم/);
});
