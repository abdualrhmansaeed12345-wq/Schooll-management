'use strict';
// Execute the actual UI event handlers with synthetic records and a small form
// adapter. These are offline behavior tests, not a browser/rendering claim.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {ready,copy}=require('../Uniform734/fixtures.cjs');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const decode=value=>String(value||'').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
function formDocument(){
 const nodes=new Map();
 class Element{
  constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.value='';this.dataset={};this.events={};this.owned=[];this.options=[];this.hidden=false;this.disabled=false;this.isConnected=true;this.parentNode={firstChild:{nodeValue:''}};this.label={hidden:false};}
  set innerHTML(html){
   for(const child of this.owned)child.remove();this.owned=[];this.html=String(html);
   for(const match of this.html.matchAll(/<(\w+)\b([^>]*\bid="([^"]+)"[^>]*)>/g)){
    const [,tag,attrs,id]=match,node=new Element(tag,id);node.value=decode(attrs.match(/\bvalue="([^"]*)"/)?.[1]||'');node.readOnly=/\breadonly\b/.test(attrs);nodes.set(id,node);this.owned.push(node);
    if(tag==='select'){
     const body=this.html.slice(match.index+match[0].length).split('</select>')[0];
     node.options=[...body.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)].map(([,a,label])=>({value:decode(a.match(/\bvalue="([^"]*)"/)?.[1]??label),textContent:decode(label),selected:/\bselected\b/.test(a)}));
     node.value=(node.options.find(option=>option.selected)||node.options[0])?.value||'';
    }
   }
   if(this.tagName==='SELECT'){
    this.options=[...this.html.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)].map(([,a,label])=>({value:decode(a.match(/\bvalue="([^"]*)"/)?.[1]??label),textContent:decode(label),selected:/\bselected\b/.test(a)}));
    this.value=(this.options.find(option=>option.selected)||this.options[0])?.value||'';
   }
  }
  get innerHTML(){return this.html||'';}
  addEventListener(name,handler){(this.events[name]??=[]).push(handler);}
  querySelector(selector){if(selector.includes('type=submit'))return this.submit??=(new Element('button'));return null;}
  querySelectorAll(selector){return selector.includes('type=submit')?[this.querySelector(selector)]:[];}
  appendChild(child){child.isConnected=true;return child;}
  append(child){return this.appendChild(child);}
  remove(){this.isConnected=false;for(const child of this.owned)child.remove();if(nodes.get(this.id)===this)nodes.delete(this.id);}
  closest(selector){return selector==='label'?this.label:null;}
  cloneNode(){return new Element(this.tagName);}
  after(){}setAttribute(){}removeAttribute(){}focus(){}scrollIntoView(){}
 }
 const document={body:new Element('body'),getElementById:id=>nodes.get(id)||null,querySelector:()=>null,querySelectorAll:()=>[],createElement:tag=>new Element(tag),addEventListener(){},scrollingElement:{scrollTop:0}};
 return document;
}
function harness(){
 const f=ready('SCH-UNIFORM-UI735'),document=formDocument(),messages=[];
 Object.assign(f.ctx,{document,db:f.db,currentUser:f.actor,setTimeout:()=>0,clearTimeout(){},MutationObserver:class{observe(){}},saveDb:()=>true,toast:message=>messages.push(message),SchoolLocalCheckpoint403:{capture:copy,run:(_db,_before,operation)=>operation()}});
 for(const filename of ['purchase-grade415-core.js','erp.js','purchase-payments-v34.js'])vm.runInContext(fs.readFileSync(path.join(raw,filename),'utf8'),f.ctx,{filename});
 const get=id=>{const node=document.getElementById(id);assert.ok(node,'expected UI control '+id);return node;};
 const change=(id,value)=>{const node=get(id);node.value=value;const event={target:node};node.onchange?.(event);for(const handler of get('erpForm').events.change||[])handler(event);};
 const click=(action,index)=>{const button={dataset:{v34Purchase:action,index:String(index??'')}};for(const handler of get('erpForm').events.click||[])handler({target:{closest:()=>button}});};
 const submit=async()=>{const form=get('erpForm');await form.onsubmit({preventDefault(){},submitter:form.querySelector('[type=submit]')});return document.getElementById('erpError')?.textContent||'';};
 const addSku=(id,size='M',extra={})=>f.I.itemSave(f.db,f.actor,{id,name:'طقم الاختبار',sku:id,size,type:'uniform',uniformSupplyMode671:'readyPurchase',uniformPolicyId734:f.itemId,unit:'قطعة',salePrice:1500,...extra});
 const purchase=(id,lines)=>f.E.purchase(f.db,f.actor,{id,date:'2026-11-05',warehouseId:'W1',supplierId:'SUP1',lines,paymentPlan:{cash:0,bank:0,credit:lines.reduce((sum,line)=>sum+line.quantity*line.unitCost,0)}});
 return {...f,get,change,click,submit,messages,addSku,purchase,open:(id='',mode)=>f.ctx.SchoolErp.purchaseForm(id,mode?{stockMode:mode}:{}),options:id=>get(id).options.map(option=>option.value).filter(Boolean)};
}
const stockLine=(item,extra={})=>({itemType:'other',itemId:item.id,name:item.name,unit:item.unit||'قطعة',quantity:2,unitCost:150,...extra});
function enter(f,itemId,quantity='2',cost='150'){
 f.change('v34PurchaseStockItem',itemId);f.get('v34PurchaseQty').value=quantity;f.get('v34PurchaseCost').value=cost;f.click('add');
}

test('new ready purchase selects a physical size, excludes policy/production rows and persists itemId',async()=>{
 const f=harness(),small=f.addSku('UI-S735','S'),large=f.addSku('UI-L735','L');
 f.db.schoolSupplies.push({id:'UI-MADE735',name:'منتج تصنيع',type:'uniform',active:true,unit:'قطعة',uniformSupplyMode671:'manufactured',uniformComponents734:['قميص']});
 f.open('','readyPurchase');assert.equal(f.get('v34PurchaseItemType').value,'other');
 assert.deepEqual(f.options('v34PurchaseStockItem'),[small.id,large.id]);
 f.get('v34PurchaseSupplier').value='SUP1';enter(f,small.id);enter(f,large.id,'1');
 assert.equal(await f.submit(),'');assert.deepEqual(f.messages,[]);
 const saved=f.db.bookPurchases.at(-1);assert.deepEqual(Array.from(saved.lines,line=>line.itemId),[small.id,large.id]);
 assert.equal(saved.lines[0].name,small.name);assert.equal(saved.lines[0].itemType,'other');
 assert.equal(f.I.balance(f.db,'supply',small.id,'W1'),0,'saving the purchase does not fabricate a stock receipt');
});

test('editing a bound line retains its exact itemId and historical name after a SKU rename',async()=>{
 const f=harness(),item=f.addSku('UI-EDIT735'),saved=f.purchase('UI-EDIT-PUR735',[stockLine(item)]),snapshot=saved.lines[0].name;
 f.I.itemSave(f.db,f.actor,{...item,name:'اسم الصنف الحالي'});
 f.open(saved.id);f.click('edit',0);
 assert.equal(f.get('v34PurchaseStockItem').value,item.id);assert.equal(f.get('v34PurchaseOtherName').value,snapshot);
 f.get('v34PurchaseQty').value='3';f.click('update');assert.equal(await f.submit(),'');
 assert.equal(saved.lines[0].itemId,item.id);assert.equal(saved.lines[0].name,snapshot);assert.equal(saved.lines[0].quantity,3);
});

test('an old policy-name line stays free text on edit and is not silently cleared or rebound',async()=>{
 const f=harness(),policy=f.db.schoolSupplies.find(item=>item.id===f.itemId);f.addSku('UI-LEGACY-LINK735');
 const saved=f.purchase('UI-LEGACY-PUR735',[stockLine(policy,{itemId:undefined})]);
 f.open(saved.id);f.click('edit',0);assert.equal(f.get('v34PurchaseStockMode').value,'other');assert.equal(f.get('v34PurchaseOtherName').value,policy.name);
 f.get('v34PurchaseCost').value='170';f.click('update');assert.equal(await f.submit(),'');
 assert.equal(saved.lines[0].name,policy.name);assert.equal(Object.hasOwn(saved.lines[0],'itemId'),false);
});

test('stock purchase requires deliberate selection while generic other purchases remain available',async()=>{
 const f=harness();f.addSku('UI-REQUIRED735');f.open('','readyPurchase');
 f.get('v34PurchaseSupplier').value='SUP1';f.get('v34PurchaseQty').value='2';f.get('v34PurchaseCost').value='150';f.click('add');
 assert.match(f.messages.at(-1),/اختر الصنف الفعلي/);assert.equal(f.db.bookPurchases.length,0);
 f.change('v34PurchaseStockMode','other');f.get('v34PurchaseOtherName').value='خدمة نقل مستلزمات';f.click('add');assert.equal(await f.submit(),'');
 assert.equal(f.db.bookPurchases.at(-1).lines[0].name,'خدمة نقل مستلزمات');assert.equal(Object.hasOwn(f.db.bookPurchases.at(-1).lines[0],'itemId'),false);
});

test('fabric purchase selects the raw material and its measured stock unit',async()=>{
 const f=harness();f.addSku('UI-FAB-READY735');
 const material=f.I.itemSave(f.db,f.actor,{id:'UI-FAB735',name:'قماش تجريبي',type:'supply',unit:'متر',warehouseId:'W1'});
 f.open('','fabric');assert.deepEqual(f.options('v34PurchaseStockItem'),[material.id]);
 f.get('v34PurchaseSupplier').value='SUP1';enter(f,material.id,'2.5','20');assert.equal(await f.submit(),'');
 const line=f.db.bookPurchases.at(-1).lines[0];assert.equal(line.itemId,material.id);assert.equal(line.unit,'متر');assert.equal(line.quantity,2.5);
});

test('receipt separates ready kits and fabric; legacy policy line offers only its linked physical sizes',async()=>{
 const f=harness(),small=f.addSku('UI-RECEIVE-S735','S'),large=f.addSku('UI-RECEIVE-L735','L');
 f.addSku('UI-UNLINKED735','M',{uniformPolicyId734:''});
 const material=f.I.itemSave(f.db,f.actor,{id:'UI-RECEIVE-FAB735',name:'قماش استلام',type:'supply',unit:'متر',warehouseId:'W1'}),policy=f.db.schoolSupplies.find(item=>item.id===f.itemId);
 const legacy=f.purchase('UI-POLICY-RECEIPT735',[stockLine(policy,{itemId:undefined})]),rawPurchase=f.purchase('UI-RAW-RECEIPT735',[stockLine(material,{unit:'لفة'})]),before=copy(f.db);
 f.ctx.SchoolErp.manufacturingReceipt697();f.change('erpRawMode','readyPurchase');
 assert.equal(f.options('erpRawLine').length,1);assert.deepEqual(f.options('erpRawItem'),[small.id,large.id]);
 assert.equal(f.get('erpRawItem').value,'','multiple sizes require a deliberate choice');assert.deepEqual(copy(f.db),before,'opening and filtering is read-only');
 f.change('erpRawMode','fabric');assert.equal(f.options('erpRawLine').length,1);assert.deepEqual(f.options('erpRawItem'),[material.id]);assert.equal(f.get('erpRawFactor').label.hidden,false,'roll to meter requires the existing measured factor');
 f.change('erpRawMode','readyPurchase');f.change('erpRawItem',large.id);assert.equal(f.get('erpRawFactor').label.hidden,true);assert.equal(await f.submit(),'');
 assert.equal(f.I.balance(f.db,'supply',large.id,'W1'),2);assert.equal(f.I.balance(f.db,'supply',policy.id,'W1'),0);
 assert.deepEqual(copy(legacy),before.bookPurchases.find(p=>p.id===legacy.id),'legacy invoice label and identity stay untouched');
 assert.equal(f.I.balance(f.db,'supply',material.id,'W1'),0);assert.ok(rawPurchase);
});

test('receipt with explicit itemId cannot switch to another same-name size',()=>{
 const f=harness(),small=f.addSku('UI-EXACT-S735','S'),large=f.addSku('UI-EXACT-L735','L');f.purchase('UI-EXACT-PUR735',[stockLine(small)]);
 f.ctx.SchoolErp.manufacturingReceipt697();assert.deepEqual(f.options('erpRawItem'),[small.id]);assert.equal(f.get('erpRawItem').value,small.id);assert.ok(!f.options('erpRawItem').includes(large.id));
});


test('the policy quick path opens a complete ready kit already linked to the chosen grade policy',()=>{
 const f=harness();
 vm.runInContext(fs.readFileSync(path.join(raw,'inventory-management292.js'),'utf8'),f.ctx,{filename:'inventory-management292.js'});
 const before=copy(f.db);f.ctx.SchoolInventoryManagement292.dispatch('uniform-sku735',{id:f.itemId});
 assert.equal(f.get('im292ItemType').value,'uniform');assert.equal(f.get('im671SupplyMode').value,'readyPurchase');assert.equal(f.get('im734Policy').value,f.itemId);
 assert.equal(f.get('im734PolicyLabel').hidden,false);assert.deepEqual(copy(f.db),before,'opening the linked SKU form creates no record');
});

test('the workspace keeps real ready kits and manufactured output, while excluding ready policy descriptions',()=>{
 const f=harness(),item=f.addSku('UI-WORKSPACE735');
 f.db.schoolSupplies.push({id:'UI-WORKSPACE-MADE735',name:'منتج التصنيع الحالي',type:'uniform',uniformSupplyMode671:'manufactured',uniformComponents734:['قميص'],active:true});
 vm.runInContext(fs.readFileSync(path.join(raw,'school-uniform-workspace708.js'),'utf8'),f.ctx,{filename:'school-uniform-workspace708.js'});
 const model=f.ctx.SchoolUniformWorkspace708.viewModel(f.db,f.actor,{warehouseId:'W1'}),ids=Array.from(model.items,entry=>entry.row.id);
 assert.ok(ids.includes(item.id));assert.ok(ids.includes('UI-WORKSPACE-MADE735'));assert.ok(!ids.includes(f.itemId));
 const html=f.ctx.SchoolUniformWorkspace708.render({db:f.db,user:f.actor,scope:{warehouseId:'W1'}});
 assert.ok(html.includes('data-stock-mode="readyPurchase"'));assert.ok(html.includes('data-stock-mode="fabric"'));assert.ok(html.includes('الفاتورة وحدها لا تزيد الرصيد'));
});


test('hiding the ready descriptor from future stock choices preserves its historical delivery and return row',()=>{
 const f=harness(),legacy=require('./legacy-ready-policy735.fixture.json'),db=copy(legacy.db),actor=db.users[0];
 vm.runInContext(fs.readFileSync(path.join(raw,'school-uniform-workspace708.js'),'utf8'),f.ctx,{filename:'school-uniform-workspace708.js'});
 const before=copy(db),model=f.ctx.SchoolUniformWorkspace708.viewModel(db,actor,{warehouseId:legacy.warehouseId});
 assert.ok(!model.items.some(entry=>entry.row.id===legacy.policyId));
 assert.ok(model.deliveries.some(row=>row.id===legacy.deliveryId),'the old delivery remains in the sales/returns panel');
 assert.deepEqual(copy(db),before);
});
