'use strict';
const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'../..');
function edit(name,fn){if(process.argv[2]==='resume'&&['MainPage.Hybrid435.cs','Resources/Raw/erp-core.js','Resources/Raw/student-invoice-total-v43.js'].includes(name))return;const file=path.join(root,name),old=fs.readFileSync(file,'utf8'),next=fn(old);if(next===old)throw Error('No edit for '+name);fs.writeFileSync(file,next);}
function replace(s,a,b){if(!s.includes(a)&&a.startsWith('  '))a=a.slice(1);if(!s.includes(a))throw Error('Expected source not found: '+a.slice(0,90));return s.replace(a,b);}
edit('MainPage.Hybrid435.cs',s=>{
 s=replace(s,'"wifi-start" or "wifi-stop" or "wifi-status"','"wifi-start" or "wifi-save" or "wifi-stop" or "wifi-status"');
 s=replace(s,'await SchoolLanNetwork435.StartAsync(WorkspacePolicy.Text(q, "ssid"), WorkspacePolicy.Text(q, "password"))','await SchoolLanNetwork435.StartAsync(school, WorkspacePolicy.Text(q, "ssid"), WorkspacePolicy.Text(q, "password"))');
 s=replace(s,'} else result = new { ok = true, wifi = action == "wifi-stop" ? SchoolLanNetwork435.Stop() : SchoolLanNetwork435.Status() };','} else if (action == "wifi-save") {\n                    if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson) throw new InvalidOperationException("تغير حساب المدير؛ لم تُحفظ إعدادات الشبكة.");\n                    result = new { ok = true, wifi = await SchoolLanNetwork435.SaveSettingsAsync(school, WorkspacePolicy.Text(q, "ssid"), WorkspacePolicy.Text(q, "password")) };\n                } else result = new { ok = true, wifi = action == "wifi-stop" ? await SchoolLanNetwork435.StopAsync(school) : await SchoolLanNetwork435.StatusAsync(school) };');return s;
});
edit('Resources/Raw/erp-core.js',s=>{
 const at='function physicalStock(d,bookId,warehouseId){return stock(d,bookId,warehouseId,true);}';
 const extra=`
// Read both stock views once per visible group. Price is not stock, and receipt
// cost is never silently promoted to a selling price. No record is modified.
function bookStockRows435(d,bookIds,warehouseId){
 const physical=stockSnapshot(d,true),available=stockSnapshot(d,false);
 return bookIds.map(bookId=>{const key=stockKey(bookId,warehouseId),onHand=warehouseId?(physical.get(key)||0):0,sellable=warehouseId?(available.get(key)||0):0;
  return {bookId:String(bookId),warehouseId:String(warehouseId||''),physical:onHand,reserved:Math.max(0,onHand-sellable),available:sellable};});
}
`;
 s=replace(s,at,at+extra);s=replace(s,'money,invalidateStock,stock,physicalStock,validateStock','money,invalidateStock,stock,physicalStock,bookStockRows435,validateStock');return s;
});
edit('Resources/Raw/student-invoice-total-v43.js',s=>{
 s=replace(s,"const type=String(item.value||'').split('|')[0],row=item.closest('tr');","const value=String(item.value||''),separator=value.indexOf('|'),type=separator<0?value:value.slice(0,separator),key=separator<0?'':value.slice(separator+1),row=item.closest('tr');\n    if(type==='book'){const book=(w.db?.schoolBooks||[]).find(x=>String(x.id)===key);return num(w.SchoolErpCore?.bookPrice?.(w.db,book)??book?.price);}");
 s=replace(s,"return num(row?.querySelectorAll('td')?.[2]?.textContent);","// Never infer an amount from a table column: column 3 is now the subject.\n    const definition=w.SchoolErpCore?.feeDefinition?.(w.db,key,form.querySelector('#erpClass')?.value);\n    return num(definition?.amount);");return s;
});
edit('Resources/Raw/erp.js',s=>{
 s=replace(s,"  const bookRows=visibleBooks.map(x=>{const key='book|'+x.id,available=warehouse?C.stock(D(),x.id,warehouse):0,blocked=!warehouse||(!negative&&available<=0);return ['<input type=\"checkbox\" data-invoice-item value=\"'+esc(key)+'\" '+(selected.has(key)?'checked ':'')+(blocked?'disabled':'')+'>',esc(x.name),esc(subjectNames.get(String(x.subjectId))||''),C.bookPrice(D(),x),'نسخة واحدة',warehouse?available:'اختر المخزن'];});",
 `  C.invalidateStock();
  const stockRows435=new Map(C.bookStockRows435(D(),visibleBooks.map(x=>x.id),warehouse).map(x=>[x.bookId,x]));
  const bookRows=visibleBooks.map(x=>{const key='book|'+x.id,stock=stockRows435.get(String(x.id)),available=stock.available,price=C.bookPrice(D(),x),blocked=!warehouse||(!negative&&available<=0);return ['<input type="checkbox" data-invoice-item value="'+esc(key)+'" '+(selected.has(key)?'checked ':'')+(blocked?'disabled':'')+'>',esc(x.name),esc(subjectNames.get(String(x.subjectId))||''),'<span data-book-price435="'+esc(x.id)+'">'+(price>0?price+' '+esc(cur()):'<strong class="sw-error">'+(D().settings.allowZeroPriceBookSale===true?'مجاني حسب السياسة':'سعر البيع غير محدد')+'</strong>')+'</span>','نسخة واحدة','<span data-book-stock435="'+esc(x.id)+'">'+(warehouse?'فعلي: '+stock.physical+' · محجوز: '+stock.reserved+' · متاح: '+available:'اختر المخزن')+'</span>'];});`);
 s=replace(s,"  const host=$('erpInvoiceItems');if(!host)return;host.innerHTML=bookToolbar+table(","  const pricingNote435=books.some(x=>C.bookPrice(D(),x)<=0)&&D().settings.allowZeroPriceBookSale!==true?'<p class=\"sw-error\" role=\"status\">توجد كتب بلا سعر بيع. الكمية المتاحة مستقلة عن السعر؛ حدّد سعر البيع من «الكتب وأسعار البيع». تكلفة الشراء لا تتحول تلقائيًا إلى سعر بيع.</p>':'';\n  const host=$('erpInvoiceItems');if(!host)return;host.innerHTML=bookToolbar+pricingNote435+table(");
 s=replace(s,"function refreshSyncedList(){if($('erpDialog'))return false;",`function refreshInvoiceStock435(){
 const form=$('erpForm'),warehouse=$('erpWarehouse')?.value||'';if(!form||!$('erpInvoiceItems'))return false;
 const nodes=[...form.querySelectorAll('[data-book-stock435]')];if(!nodes.length)return false;
 C.invalidateStock();const current=new Map(C.bookStockRows435(D(),nodes.map(x=>x.dataset.bookStock435),warehouse).map(x=>[x.bookId,x]));
 for(const node of nodes){const row=current.get(node.dataset.bookStock435);node.textContent=warehouse?'فعلي: '+row.physical+' · محجوز: '+row.reserved+' · متاح: '+row.available:'اختر المخزن';}
 // Do not replace the form or overwrite selections/typed amounts during a sync.
 return true;
}
function refreshSyncedList(){if($('erpDialog'))return refreshInvoiceStock435();`);
 return s;
});
edit('Resources/Raw/billing-ui.js',s=>{
 const old="'<div>'+rows('schoolBooks').filter(b=>C().active(b)&&C().same(b.classId,cid)).map(b=>'<label class=\"bi-line\"><input type=\"checkbox\" data-bi-item=\"book\" value=\"'+esc(b.id)+'\" '+(isSelected('book',b.id)?'checked':'')+'> '+esc(b.name)+' <b>'+Number(b.price||0)+' '+esc(C().currencyLabel(D()))+'</b></label>').join('')+'</div>'";
 s=replace(s,old,'bookRows435(cid)');
 s=replace(s," function renderDefinitions(){",` function bookRows435(cid){
  const books=rows('schoolBooks').filter(b=>C().active(b)&&C().same(b.classId,cid));C().invalidateStock();
  const stocks=new Map(C().bookStockRows435(D(),books.map(b=>b.id),selectedWarehouse).map(x=>[x.bookId,x]));
  return '<div class="bi-book-list435">'+books.map(b=>{const stock=stocks.get(String(b.id)),price=C().bookPrice(D(),b);return '<label class="bi-line"><input type="checkbox" data-bi-item="book" value="'+esc(b.id)+'" '+(isSelected('book',b.id)?'checked':'')+'><span>'+esc(b.name)+'<small>سعر البيع: <b>'+(price>0?price+' '+esc(C().currencyLabel(D())):D().settings.allowZeroPriceBookSale===true?'مجاني حسب السياسة':'غير محدد — عيّن السعر')+'</b></small><small data-batch-book-stock435="'+esc(b.id)+'">'+(selectedWarehouse?'فعلي: '+stock.physical+' · محجوز: '+stock.reserved+' · متاح: '+stock.available:'اختر المخزن لعرض الكمية')+'</small></span></label>';}).join('')+'</div>';
 }
 function renderDefinitions(){`);
 s=replace(s," d.querySelectorAll('[data-bi-definition]').forEach", " if($('biWarehouse'))$('biWarehouse').onchange=()=>{captureDefinitions();renderDefinitions();};\n d.querySelectorAll('[data-bi-definition]').forEach");return s;
});
console.log(JSON.stringify({stockAmountSeparation:true,zeroSalePricesNotInvented:true,sixColumnTotalFixed:true,openInvoiceStockRefresh:true,nativeWifiPrivateStorageWired:true}));
