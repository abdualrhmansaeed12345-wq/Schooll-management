'use strict';
// Actual loaded renderer/category handlers with a minimal offline DOM adapter.
// This verifies behavior, not native WebView layout or browser rendering.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('../../Resources/Raw/erp-core.js'),FS=require('../../Resources/Raw/fee-settings292-core.js');
const raw=path.resolve(__dirname,'../../Resources/Raw');
function actual(filename,start,end,last=false){const text=fs.readFileSync(path.join(raw,filename),'utf8'),a=last?text.lastIndexOf(start):text.indexOf(start),b=text.indexOf(end,a);assert(a>=0&&b>a);return text.slice(a,b);}
const renderer=actual('erp.js','function invoiceItems(','function refreshInvoiceStock435',true);
const categories=actual('financial-management292.js','function invoiceCategories(form,transport) {','function settlementReference(');
const escape=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function node(tag='div'){
 return {tagName:tag.toUpperCase(),dataset:{},children:[],hidden:false,checked:false,disabled:false,value:'',attributes:{},html:'',
  set innerHTML(value){this.html=String(value);if(this.tagName==='SELECT'){const selected=/<option value="([^"]*)" selected>/.exec(this.html);this.value=selected?.[1]||'';}},get innerHTML(){return this.html;},
  setAttribute(k,v){this.attributes[k]=String(v);},addEventListener(name,fn){this.listeners??={};this.listeners[name]=fn;},append(...values){this.children.push(...values);},before(){},after(){},querySelectorAll(){return[];}};
}
function setup(){
 const year='Y1',db={settings:{academicYearId:year,baseCurrency:'YER'},years:[{id:year,start:'2026-09-01',end:'2027-08-31'}],classes:[{id:'C1',name:'صف تجريبي',active:true,yearId:year}],students:[{id:'S1',name:'طالب أول',classId:'C1',active:true},{id:'S2',name:'طالب ثان',classId:'C1',active:true}],enrollments:[{id:'E1',yearId:year,classId:'C1',studentId:'S1',status:'مسجل'},{id:'E2',yearId:year,classId:'C1',studentId:'S2',status:'مسجل'}],feePlans:[
  {id:'T1',name:'الرسوم الدراسية',feeType:'tuition',serviceCode:'tuition',classId:'C1',yearId:year,term:'السنة كاملة',amount:100,active:true},
  {id:'U1',name:'الزي المدرسي',feeType:'uniform',serviceCode:'uniform571:P1',classId:'C1',yearId:year,term:'السنة كاملة',amount:20,active:true},
  {id:'R1',name:'التسجيل',feeType:'registration',serviceCode:'registration',classId:'C1',yearId:year,term:'السنة كاملة',amount:10,active:true}],
  routes:[{id:'ROUTE1',name:'المسار',busId:'BUS1',active:true}],buses:[{id:'BUS1',name:'الحافلة',active:true}],schoolWarehouses:[{id:'W1',name:'المخزن',active:true}],schoolSupplies:[{id:'EXTRA-UNIFORM',name:'زي مستقل',type:'uniform',salePrice:20,active:true}],invoices:[]};
 E.init(db);const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,node(['erpClass','erpStudent','erpTerm','erpWarehouse'].includes(id)?'select':'div'));return elements.get(id);};
 for(const [key,value]of Object.entries({erpClass:'C1',erpStudent:'S1',erpTerm:'السنة كاملة',erpWarehouse:'W1',erpDate:'2026-10-01',erpTransportFee:'30'}))get(key).value=value;
 get('erpTransportEnabled').checked=true;
 const host=get('erpInvoiceItems'),context={invoiceStudent:'S1',invoiceEditId:'',invoiceSelections:new Set(),invoiceFeeAmounts:{},invoiceDrafts525:new Map(),uniformDraft710:{}};
 const inputs=()=>[...host.innerHTML.matchAll(/<input\b([^>]*data-invoice-item[^>]*)>/g)].map(([,attrs])=>({value:/value="([^"]*)"/.exec(attrs)?.[1]||'',checked:/\bchecked\b/.test(attrs),dataset:{lineGroup:/data-line-group="([^"]*)"/.exec(attrs)?.[1]}}));
 const document={getElementById:get,querySelectorAll:selector=>selector==='[data-invoice-item]:checked'?inputs().filter(x=>x.checked):[],createElement:node,createTextNode:text=>({textContent:text})};
 let scans=0;const core={...E,studentFeeAvailability736(...args){scans++;return E.studentFeeAvailability736(...args);}};
 const box=vm.createContext({C:core,FS:()=>FS,$:get,D:()=>db,U:()=>({id:'ADMIN',role:'admin',isFullAdmin:true}),context,d:document,w:{SchoolRolePermissions292Core:{recordAllowed:()=>true}},year:()=>year,today:()=>get('erpDate').value,rows:key=>db[key]||[],find:(key,id)=>(db[key]||[]).find(x=>String(x.id)===String(id)),cur:()=> 'YER',esc:escape,
  opt:(rows,selected)=>'<option value="">اختر</option>'+rows.map(r=>'<option value="'+r.id+'" '+(String(r.id)===String(selected)?'selected':'')+'>'+r.name+'</option>').join(''),
  invoiceBookCatalog404:()=>({subjects:[],books:[]}),transportOptions:()=>db.buses.filter(E.active),invoiceTotal(){},table:(_headers,rows)=>'<table><tbody>'+rows.filter(row=>row.length).map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table>'});
 vm.runInContext(renderer,box);
 const add=(studentId,ids,extra={})=>db.invoices.push({id:'INV-'+db.invoices.length,number:'SYN-'+db.invoices.length,yearId:year,studentId,classId:'C1',date:'2026-10-01',term:'السنة كاملة',status:'posted',items:ids.map(id=>id==='TRANSPORT'?{type:'fee',name:'نقل مدرسي',feeType:'transport',serviceCode:'transport',isTransport:true,term:'السنة كاملة'}:{...db.feePlans.find(f=>f.id===id),id:undefined,feePlanId:id,type:'fee'}),...extra});
 const render=(reuse=false)=>box.invoiceItems(reuse),values=()=>inputs().map(x=>x.value);
 return {db,get,host,context,render,values,inputs,add,document,scans:()=>scans};
}
test('actual invoice renderer removes billed tuition/uniform/transport and keeps only unbilled registration',()=>{
 const h=setup();h.add('S1',['T1','U1','TRANSPORT']);h.render();assert.deepEqual(h.values(),['fee|R1']);assert.deepEqual(JSON.parse(h.host.dataset.invoiceCategories736),{fee:true,uniform:false,book:false,transport:false});assert.equal(h.get('erpTransportEnabled').checked,false);assert.equal(h.get('erpTransportEnabled').disabled,true);assert.match(h.host.innerHTML,/أُخفيت البنود المفوترة/);
});
test('switching students restores only that student’s eligible fees and reviewed draft selections',()=>{
 const h=setup();h.add('S1',['T1','U1','TRANSPORT']);h.render();h.context.invoiceStudent='S2';h.render();assert(h.values().includes('fee|T1'));assert(h.values().includes('fee|U1'));assert(h.values().includes('uniform|EXTRA-UNIFORM'));assert.equal(h.get('erpTransportEnabled').disabled,false);assert(h.inputs().find(x=>x.value==='fee|T1').checked);h.context.invoiceStudent='S1';h.render();assert.deepEqual(h.values(),['fee|R1']);
});
test('the actual edit renderer retains the existing invoice lines and checks only other invoices',()=>{
 const h=setup();h.add('S1',['T1','U1']);h.context.invoiceEditId='INV-0';h.context.invoiceSelections=new Set(['fee|T1','fee|U1']);h.render();assert(h.values().includes('fee|T1'));assert(h.values().includes('fee|U1'));assert(h.inputs().find(x=>x.value==='fee|U1').checked);
});
test('after proper cancellation the ordinary renderer makes the fee available again',()=>{
 const h=setup();h.add('S1',['T1','U1']);h.render();assert(!h.values().includes('fee|U1'));Object.assign(h.db.invoices[0],{cancelled:true,status:'cancelled'});h.render();assert(h.values().includes('fee|U1'));assert(h.values().includes('fee|T1'));
});
test('actual renderer preserves second-term eligibility and reacts to the chosen transport billing month',()=>{
 const h=setup();for(const f of h.db.feePlans)f.term='الفصل الثاني';h.add('S1',['T1','TRANSPORT']);h.db.invoices[0].items[0].term='الفصل الأول';h.db.invoices[0].term='الفصل الأول';h.db.invoices[0].items[1].servicePeriod695={from:'2026-10-01',to:'2026-10-31'};h.get('erpTerm').value='الفصل الثاني';h.db.settings.transportManagement292={billingCycle:'monthly'};h.render();assert(h.values().includes('fee|T1'));assert.equal(JSON.parse(h.host.dataset.invoiceCategories736).transport,false);h.get('erpDate').value='2026-11-01';h.render();assert.equal(JSON.parse(h.host.dataset.invoiceCategories736).transport,true);
});
test('book-only display refreshes reuse eligibility, while ordinary refreshes, new invoices and sync invalidation rebuild it',()=>{
 const h=setup();h.render();assert.equal(h.scans(),1);for(let i=0;i<20;i++){h.context.invoiceBookSearch='بحث'+i;h.render(true);}assert.equal(h.scans(),1,'typing book search does not rescan all invoice pages');
 h.render();assert.equal(h.scans(),2,'ordinary form handlers always recheck');h.add('S1',['T1']);h.render(true);assert.equal(h.scans(),3,'collection length change invalidates cached history');assert(!h.values().includes('fee|T1'));
 h.context.invoiceAvailability736=null;h.render(true);assert.equal(h.scans(),4,'save/sync event invalidation forces a fresh read');h.context.invoiceStudent='S2';h.render(true);assert.equal(h.scans(),5,'a different student never receives the prior history');assert(h.values().includes('fee|T1'));
});
function categoryHarness(){
 const host=node(),form=node(),transport=node(),created=[];let refresh;
 host.querySelectorAll=selector=>selector==='tbody tr'?[{hidden:false,querySelector:()=>({value:'fee|R1',dataset:{lineGroup:'fee'}})}]:[];
 host.dataset.invoiceCategories736=JSON.stringify({fee:true,uniform:true,book:false,transport:true});
 const box=vm.createContext({$:()=>host,d:{createElement:tag=>{const n=node(tag);created.push(n);return n;},createTextNode:text=>({textContent:text})},documentIcon:()=>'',MutationObserver:class{constructor(fn){refresh=fn;}observe(){}}});vm.runInContext(categories,box);box.invoiceCategories(form,transport);
 return {host,transport,buttons:created[0].children,refresh};
}
test('actual category controls disappear when no eligible lines remain and reset a now-hidden selected tab',()=>{
 const h=categoryHarness(),byId=id=>h.buttons.find(b=>b.dataset.category===id);assert.equal(byId('book').hidden,true);byId('uniform').listeners.click();assert.equal(byId('uniform').attributes['aria-pressed'],'true');h.host.dataset.invoiceCategories736=JSON.stringify({fee:true,uniform:false,book:false,transport:false});h.refresh();assert.equal(byId('uniform').hidden,true);assert.equal(byId('transport').hidden,true);assert.equal(h.transport.hidden,true);assert.equal(byId('all').attributes['aria-pressed'],'true');assert.equal(byId('fee').hidden,false);
});
