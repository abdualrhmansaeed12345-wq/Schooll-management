(function(w,d){
'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let selectedTab='overview',ownerKey='',activePanels=null;
const content=value=>(typeof value==='function'?value():value)||'';
function viewModel(db,user,scope={}){
 const I=w.SchoolInventoryManagement292Core,E=w.SchoolErpCore;
 I.requirePermission(db,user,'view');
 const all=key=>I.rows(db,key),yearId=String(scope.yearId||db.settings?.academicYearId||''),closed=new Set((db.settings?.closedYearIds||[]).map(String));
 for(const row of db.v12?.yearClosings||[])if(I.active(row)&&row.status==='posted')closed.add(String(row.fromYearId||''));
 const writable=yearId===String(db.settings?.academicYearId||'')&&!closed.has(yearId);
 const can=action=>(writable||['view','viewCost','print','export'].includes(action))&&I.permission(db,user,action);
 const recordAllowed=row=>w.SchoolRolePermissions292Core?.recordAllowed?.(db,user,row,{module:'inventory'})??true;
 const warehouses=all('schoolWarehouses').filter(row=>I.active(row)&&
  (!scope.warehouseId||I.same(row.id,scope.warehouseId))&&(!scope.branchId||!row.branchId||I.same(row.branchId,scope.branchId))&&
  (!user.branchId||user.isFullAdmin===true||I.same(row.branchId,user.branchId))&&I.permission(db,user,'view',row.id)&&recordAllowed(row));
 const visible=new Set(warehouses.map(row=>String(row.id)));
 const visibleUniforms=all('schoolSupplies').filter(row=>I.active(row)&&row.type==='uniform'&&!row.parentItemId&&!Array.isArray(row.uniformComponents584)&&
  (!row.warehouseId||visible.has(String(row.warehouseId)))&&(!scope.branchId||!row.branchId||I.same(row.branchId,scope.branchId))&&(!row.branchId||!user.branchId||user.isFullAdmin===true||I.same(row.branchId,user.branchId))&&
  recordAllowed(row));
 const items=visibleUniforms.filter(row=>!I.uniformPolicyOnly735(row)).map(row=>{
   const stores=warehouses.filter(store=>!row.warehouseId||I.same(store.id,row.warehouseId));
   const quantity=I.round(stores.reduce((n,store)=>n+I.balance(db,'supply',row.id,store.id),0));
   const reserved=I.round(stores.reduce((n,store)=>n+I.reserved(db,'supply',row.id,store.id),0));
   return {row,quantity,reserved,available:I.round(quantity-reserved)};
  });
 // Historical policy deliveries retain their original receipt and return path.
 const itemIds=new Set(visibleUniforms.map(row=>String(row.id)));
 const deliveries=all('studentItemDeliveries292').filter(row=>I.active(row)&&row.status==='delivered'&&row.itemType==='supply'&&itemIds.has(String(row.itemId))&&visible.has(String(row.warehouseId))&&I.inScope(row,scope)&&recordAllowed(row));
 const schoolManager=writable&&I.admin(user)&&(!user.branchId||user.isFullAdmin===true)&&db.settings?.branchScoped!==true;
 return {items,deliveries,warehouses,can,schoolManager,readOnly:!writable,canCost:can('viewCost'),canPurchase:writable&&E.canDocument495(db,user,'purchase','add'),canInvoice:writable&&E.canDocument495(db,user,'invoice','add'),canPay:writable&&E.can(db,user,'finance','add'),canSupplier:writable&&E.can(db,user,'books','configure')};
}
function button(label,attribute,value,extra=''){
 return '<button type="button" '+attribute+'="'+esc(value)+'" '+extra+'>'+esc(label)+'</button>';
}
function section(title,copy,buttons){return '<article class="uw708-card"><h3>'+esc(title)+'</h3><p>'+esc(copy)+'</p><div class="uw708-actions">'+buttons+'</div></article>';}
function stockTable(model){
 const body=model.items.map(({row,quantity,reserved,available})=>'<tr><td><button type="button" class="link" data-im292="card" data-item="supply:'+esc(row.id)+'">'+esc(row.name)+'</button></td><td>'+esc(row.uniformSupplyMode671==='readyPurchase'?'شراء جاهز':'تصنيع المدرسة')+'</td><td>'+esc([row.size,row.color].filter(Boolean).join(' / ')||'—')+'</td><td>'+quantity+'</td><td>'+reserved+'</td><td>'+available+'</td></tr>').join('');
 return '<div class="im292-table"><table><thead><tr>'+['الصنف / طقم الزي','طريقة التوفير','المقاس / اللون','بالمخزن','محجوز','متاح'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+(body||'<tr><td colspan="6">لا توجد أطقم فعلية في هذا النطاق. للشراء الجاهز أضف طقماً بمقاسه ولونه واربطه بسياسة الصف، ثم اشترِ الصنف نفسه وسجّل استلامه في المخزن.</td></tr>')+'</tbody></table></div>';
}
function productionAccounts(context,model){
 const {db,user,scope={}}=context,I=w.SchoolInventoryManagement292Core;
 if(!model.canCost||!w.SchoolUniform555?.productionFinance708)return '';
 const stores=new Set(model.warehouses.filter(row=>I.permission(db,user,'viewCost',row.id)).map(row=>String(row.id)));
 const entries=w.SchoolUniform555.productionFinance708(db,scope.yearId||db.settings?.academicYearId).filter(row=>stores.has(String(row.warehouseId)));
 const amount=value=>Number(value||0).toLocaleString('en-US',{maximumFractionDigits:2});
 const body=entries.map(row=>{
  const supplier=I.rows(db,'suppliers').find(s=>I.same(s.id,row.supplierId));
  const action=!row.recognized&&model.schoolManager&&model.canPurchase?button('اعتماد أجرة التفصيل','data-im292','uniform-production-cost708','data-id="'+esc(row.reference)+'"'):
   row.recognized&&row.remaining>0&&model.canPay?button('سند صرف','data-uw708','supplier-payment','data-supplier="'+esc(row.supplierId)+'"'):'';
  return '<tr><td>'+esc(row.reference)+'</td><td>'+esc(supplier?.name||row.supplierId)+'</td><td>'+esc(row.currency)+'</td><td>'+amount(row.labor)+'</td><td>'+(row.recognized?amount(row.paid):'—')+'</td><td>'+(row.recognized?amount(row.remaining):'بانتظار اعتماد الأجرة')+'</td><td>'+action+'</td></tr>';
 }).join('');
 return body?'<article class="uw708-card"><h3>مستحقات خياط التصنيع ودفعاته</h3><div class="im292-table"><table><thead><tr>'+['الدفعة','الخياط / المورد','العملة','أجرة التفصيل','المدفوع','المتبقي','الإجراء'].map(text=>'<th>'+text+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div></article>':'';
}
function stockFinance(context,model){
 if(!model.canCost||!w.SchoolUniform555?.profitability736)return '';
 const report=w.SchoolUniform555.profitability736(context.db,context.user,context.scope||{}),stock=report.stock;
 const amount=value=>value==null?'غير مكتمل':Number(value||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),itemName=id=>context.db.schoolSupplies?.find(item=>String(item.id)===String(id))?.name||id||'—';
 const cards=report.groups.map(g=>'<h4>'+esc(g.currency)+'</h4><div class="uw708-metrics uw708-finance">'+[['إيراد مفوتر',g.billed],['محصّل نقدًا',g.collected],['مسدد من أرصدة الطالب',g.creditApplied],['المتبقي على الطلاب',g.balance],['إيراد المسلّم / التفصيل المباشر',g.recognizedRevenue],['تكلفة مثبتة',g.cost],['ربح / خسارة التشغيل',g.profit],['هامش الربح %',g.marginPercent]].map(([title,value])=>'<article><small>'+esc(title)+'</small><b>'+amount(value)+'</b></article>').join('')+'</div>').join('');
 const policyRows=report.policies.map(r=>'<tr>'+[itemName(r.policyId),r.currency,amount(r.billed),amount(r.collected),amount(r.balance),amount(r.recognizedRevenue),amount(r.cost),amount(r.profit),r.marginPercent==null?'غير مكتمل':amount(r.marginPercent)+'%'].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
 const body=report.rows.map(row=>'<tr>'+[row.number||row.invoiceId,row.studentName||'—',itemName(row.itemId),row.method==='stock'?'من مخزون المدرسة':'تفصيل مباشر',row.currency,amount(row.billed),amount(row.collected),amount(row.balance),amount(row.recognizedRevenue),amount(row.cost),amount(row.margin)].map(value=>'<td>'+esc(value)+'</td>').join('')+'</tr>').join('');
 const missing=report.rows.reduce((n,r)=>n+Number(r.missingCostQuantity||0),0),stages=[['قماش وخامات',stock.stages.raw],['تصنيع جارٍ',stock.stages.wip],['أطقم جاهزة',stock.stages.finished]];
 return '<article class="uw708-card"><h3>أرباح الزي والتحصيل حسب السياسة</h3><p>الربح = إيراد الأطقم المسلّمة والتفصيل المباشر − تكلفتها المثبتة. المتبقي = المفوتر − النقد المحصل − الأرصدة المطبقة؛ القيمة السالبة رصيد للطالب. كل عملة معروضة مستقلة.</p>'+cards+(!report.complete?'<p class="uw708-note">الربح غير مكتمل: '+esc(missing?missing+' قطعة بلا تكلفة مثبتة. ':'')+esc(report.issues.join('، '))+' راجع استلام المشتريات وتكلفة الإنتاج أو اعتماد أجرة الخياط.</p>':'')+'<details><summary>كيف أعرف الربح وكيف أحسّنه؟</summary><ol><li>حدد سعر بيع الطقم في سياسة الصف.</li><li>أثبت شراء الطقم أو القماش وأجرة التفصيل وبقية تكلفة الدفعة، ثم استلم الصنف الصحيح.</li><li>أنشئ فاتورة الزي وسجل التسليم؛ يظهر الفرق بين قيمة المسلّم وتكلفته هنا.</li><li>سجل سند القبض لتحصيل الطالب وسند الصرف لتسوية المورد. السداد يغير الأرصدة ولا يعيد خصم التكلفة من الربح.</li></ol><p>مثال: طقم بيعُه 15,000 وتكلفته 10,000 يحقق 5,000 ربحًا وهامشًا 33.33% بعد التسليم. يبقى الربح قائمًا إن كان البيع آجلًا، ويظهر غير المحصل في المتبقي.</p><p>الشراء المخزني غير المسلم يبقى مخزونًا؛ لا تُخصم قيمته كاملة من أرباح الأطقم المباعة. هذا هامش نشاط الزي قبل مصروفات المدرسة العامة، وصافي المدرسة النهائي في قائمة الأرباح والخسائر.</p></details><h3>ملخص سياسات الصفوف</h3><div class="im292-table"><table><thead><tr>'+['السياسة / الصنف','العملة','المفوتر','المحصّل','المتبقي','إيراد المسلّم / التفصيل','التكلفة','الربح / الخسارة','الهامش'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+(policyRows||'<tr><td colspan="9">لا توجد عمليات زي ضمن النطاق المحدد.</td></tr>')+'</tbody></table></div><details><summary>تفاصيل الفواتير ('+report.rows.length+')</summary><div class="im292-table"><table><thead><tr>'+['الفاتورة','الطالب','الصنف','طريقة التوفير','العملة','المفوتر','المحصّل','المتبقي','إيراد المسلّم / التفصيل','التكلفة','الربح / الخسارة'].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div></details><h3>صافي حركة مراحل المخزون خلال السنة</h3><div class="uw708-stage-balances">'+stages.map(([title,value])=>'<span>'+esc(title)+' <b>'+amount(value)+'</b></span>').join('')+'</div><p>حركة المراحل بالعملة الأساسية '+esc(stock.currency)+' وتخص السنة المحددة، دون الرصيد الافتتاحي. الفواتير السابقة تحتفظ بتكلفتها المثبتة.</p></article>';
}

function render(context){
 const {db,user,scope={}}=context,model=viewModel(db,user,scope);
 const currentOwner=JSON.stringify([db.settings?.schoolCode||db.v12?.tenant?.schoolId,user.id,user.role,scope.yearId,scope.branchId,scope.warehouseId]);
 if(currentOwner!==ownerKey){selectedTab='overview';ownerKey=currentOwner;}
 const addItem=model.can('add')?button('إضافة طقم جاهز ومقاس','data-uw708','new-uniform'):'';
 const policy=model.schoolManager?button('سياسة الزي ورسوم الصف','data-im292','uniform-policy555'):'';
 const purchaseReady=model.canPurchase?button('شراء أطقم جاهزة','data-uw708','purchase','data-stock-mode="readyPurchase"'):'';
 const purchaseFabric=model.canPurchase?button('شراء قماش أو خامات','data-uw708','purchase','data-stock-mode="fabric"'):'';
 const purchase=purchaseReady+purchaseFabric;
 const raw=model.can('add')?button('تعريف قماش أو خامة','data-erp','supply'):'';
 const receive=model.schoolManager&&model.can('edit')?button('استلام القماش أو الزي الجاهز','data-erp','fabric-receive697'):'';
 const issue=model.can('edit')?button('صرف قماش / إرجاع مواد','data-erp','supply-move'):'';

 const deliver=model.can('edit')?button('تسليم الزي للطالب','data-im292','uniform-delivery710'):'';
 const pay=model.canPay?button('دفعة للخياط / المورد','data-uw708','supplier-payment'):'';
 const supplier=model.canSupplier?button('إضافة مورد أو خياط','data-im292','supplier-new'):'';
 const estimates=model.canCost?button('تقدير تكلفة التصنيع','data-im292','uniform-estimate669'):'';
 const statement=model.schoolManager&&model.canCost&&model.can('export')?button('كشف الزي بالتفصيل المباشر','data-im292','uniform-statement587'):'';
 const supplierReport=model.canCost&&w.SchoolReportsCenter292?.visibleReports?.().some(row=>row.id==='supplierBalances')?button('أرصدة الموردين والخياطين','data-uw708','supplier-report','data-year-id="'+esc(scope.yearId||db.settings?.academicYearId)+'" data-branch-id="'+esc(scope.branchId||'')+'"'):'';
 const yearName=(db.years||[]).find(row=>String(row.id)===String(scope.yearId||db.settings?.academicYearId))?.name||'';
 const overview='<div class="uw708-metrics">'+[['أصناف الزي',model.items.length],['المخازن المتاحة',model.warehouses.length],['سندات التسليم',model.deliveries.length]].map(([title,value])=>'<article><small>'+esc(title)+'</small><b>'+value+'</b></article>').join('')+'</div><div class="uw708-grid">'+
  section('التعريف والرسوم','سياسة الصف تحدد سعر الطالب ووصف الطقم. للشراء الجاهز عرّف طقماً فعلياً لكل مقاس ولون واربطه بالسياسة؛ اسم السياسة لا يمثل رصيداً مخزنياً.',policy+addItem)+
  section('الشراء والاستلام','للجاهز: اختر الطقم والمقاس في سطر الشراء، ثم استلمه في مخزن الفاتورة. للتصنيع: اشترِ الخامات واستلمها، اصرفها للخياط ثم استلم المنتج النهائي. الفاتورة وحدها لا تزيد الرصيد.',purchase+receive+issue)+
  section('الفوترة والتسليم','أصدر فاتورة الطالب، ثم سجّل تسليم الزي من المخزن على الفاتورة نفسها.',deliver)+
  section('حساب المدرسة مع الخياط','اعتمد أجرة دفعة التصنيع وسدد دفعاتها من حساب المورد أو الخياط.',pay+supplierReport)+'</div>';
 const materials='<div class="uw708-grid">'+section('أطقم الزي الجاهز','عرّف الطقم والمقاس واللون واربطه بسياسة الصف. اشترِ كل مقاس في سطر مستقل، ثم اختره في استلام الزي الجاهز. يظهر الرصيد بعد حفظ الاستلام.',addItem+purchaseReady+receive)+section('قماش وخامات التصنيع','عرّف القماش بالمتر أو اللفة والإكسسوارات بوحدتها، ثم اختر المادة الفعلية والمخزن والمورد في فاتورة الشراء. منتج التصنيع النهائي يُستلم من دفعة التصنيع.',raw+purchaseFabric+receive+supplier)+section('عهدة التصنيع','اربط صرف المواد بمرجع دفعة وقطعة زي وجهة التفصيل؛ تظهر تكلفتها الفعلية في سجل التصنيع.',issue+estimates)+'</div>';
 const accounts=()=>productionAccounts(context,model);
 const production=()=>'<div class="uw708-actions">'+issue+estimates+pay+'</div><p class="uw708-note">أجرة خياط التصنيع تخص دفعة المدرسة. اختر «اعتماد أجرة التفصيل» في سجل الدفعة لإثبات استحقاقه، ثم سجّل دفعاته من سند الصرف.</p>'+accounts()+(content(context.production)||'<div class="uw708-empty">لا توجد دفعات تصنيع في النطاق المحدد. ابدأ بصرف القماش لدفعة جديدة.</div>');
 const gradeRows=new Map(),levels=new Map((db.gradeLevels292||[]).map(g=>[String(g.id),g.name]));
 for(const x of model.items){
  const id=String(x.row.uniformGradeId571||db.schoolSupplies?.find(p=>String(p.id)===String(x.row.uniformPolicyId734||''))?.uniformGradeId571||''),row=gradeRows.get(id)||{qty:0,reserved:0,available:0};
  row.qty+=x.quantity;row.reserved+=x.reserved;row.available+=x.available;gradeRows.set(id,row);
 }
 const gradeTable='<h3>رصيد الزي حسب الصف</h3><div class="im292-table"><table><thead><tr><th>الصف</th><th>في المخزن</th><th>محجوز</th><th>متاح</th></tr></thead><tbody>'+[...gradeRows].map(([id,v])=>'<tr><td>'+esc(id?(levels.get(id)||id):'أصناف مشتركة دون صف')+'</td><td>'+v.qty+'</td><td>'+v.reserved+'</td><td>'+v.available+'</td></tr>').join('')+'</tbody></table></div>';
 const returns='<h3>آخر سندات التسليم</h3><div class="im292-table"><table><tbody>'+model.deliveries.slice(-40).reverse().map(r=>'<tr><td>'+esc(r.receiptNumber)+'</td><td>'+esc(r.studentName)+'</td><td>'+esc(r.itemName)+'</td><td>'+esc(r.quantity)+'</td><td>'+esc(r.freeDelivery?'مجاني':'على الفاتورة')+'</td><td>'+(model.can('edit')?button('مرتجع','data-im292','delivery-return','data-id="'+esc(r.id)+'"'):'')+'</td></tr>').join('')+'</tbody></table></div>';
 const sales='<div class="uw708-actions">'+deliver+receive+'</div><p class="uw708-note">الرصيد المتاح يأتي من استلام الصنف الفعلي في المخزن المحدد؛ حفظ سياسة الصف أو فاتورة الشراء وحده لا يضيف رصيداً. اختر بند الزي في فاتورة الطالب. الفوترة والتسليم خطوتان مرتبطتان. سجّل صرف القطعة مرة واحدة عند تسليمها للطالب، وسجّل المرتجع من سند التسليم.</p>'+gradeTable+stockTable(model)+returns;
 const reports=()=>stockFinance(context,model)+'<div class="uw708-grid">'+section('تقديرات التصنيع','راجع كمية الخامات وأجرة التفصيل المتوقعة قبل اعتمادها. تظهر التكلفة المرحلة في التقرير أعلاه.',estimates)+section('المستحقات والدفعات','مستحقات تصنيع المدرسة ودفعاته في سجل الدفعات أدناه. كشف التفصيل المباشر مخصص للسياسات السابقة المرتبطة بفاتورة كل طالب.',supplierReport+statement+pay)+'</div>'+accounts()+(content(context.production)||'');
 const panels=[['overview','نظرة عامة',overview],['policy','السياسة والرسوم',()=>'<div class="uw708-actions">'+policy+addItem+supplier+'</div>'+content(context.policyOverview)],['materials','الشراء والاستلام',materials],['production','التصنيع والخياط',production],['sales','البيع والتسليم',sales],...(model.canCost?[['reports','التقارير والأرباح',reports]]:[])];
 activePanels=new Map(panels.map(([key,,value])=>[key,value]));
 if(!panels.some(([key])=>key===selectedTab))selectedTab='overview';
 return '<section class="uw708" aria-label="إدارة الزي المدرسي"><header class="uw708-header"><div><small>من الشراء إلى التسليم</small><h2>إدارة الزي المدرسي</h2></div><span>'+esc(yearName)+'</span></header>'+(model.readOnly?'<p class="uw708-note">السنة المحددة للقراءة فقط. لإضافة العمليات اختر السنة الحالية المفتوحة؛ تظل التقارير التاريخية متاحة للمراجعة.</p>':'')+'<nav class="uw708-tabs" role="tablist" aria-label="أقسام الزي المدرسي">'+panels.map(([key,label])=>'<button type="button" id="uw708-tab-'+key+'" role="tab" data-uw708-tab="'+key+'" aria-controls="uw708-'+key+'" aria-selected="'+(key===selectedTab)+'" tabindex="'+(key===selectedTab?0:-1)+'">'+label+'</button>').join('')+'</nav>'+panels.map(([key,,html])=>'<section id="uw708-'+key+'" role="tabpanel" tabindex="0" aria-labelledby="uw708-tab-'+key+'" '+(key===selectedTab?'data-loaded=1':'hidden')+'>'+(key===selectedTab?content(html):'')+'</section>').join('')+'</section>';
}
function selectTab(button){
 const root=button?.closest('.uw708');if(!root)return;
 selectedTab=button.dataset.uw708Tab;
 for(const tab of root.querySelectorAll('[data-uw708-tab]')){
  const selected=tab===button;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;
  const panel=root.querySelector('#'+tab.getAttribute('aria-controls'));
  if(selected&&!panel.dataset.loaded){panel.innerHTML=content(activePanels?.get(selectedTab));panel.dataset.loaded='1';}
  panel.hidden=!selected;
 }
}
function action(kind,supplierId='',reportScope={}){
 const db=w.db,user=w.currentUser,I=w.SchoolInventoryManagement292Core,E=w.SchoolErpCore;
 I.requirePermission(db,user,'view');
 if(kind==='new-uniform'){
  I.requirePermission(db,user,'add');w.SchoolInventoryManagement292.editItem();
  const type=d.getElementById('im292ItemType');if(type){type.value='uniform';type.dispatchEvent(new Event('change',{bubbles:true}));}
  const mode=d.getElementById('im671SupplyMode');if(mode){mode.value='readyPurchase';mode.dispatchEvent(new Event('change',{bubbles:true}));}
  return;
 }
 if(kind==='purchase'){
  if(!E.canDocument495(db,user,'purchase','add'))throw Error('إصدار فاتورة الشراء خارج صلاحية حسابك.');
  return w.SchoolErp.purchaseForm('',{stockMode:reportScope.stockMode==='fabric'?'fabric':'readyPurchase'});
 }
 if(kind==='supplier-payment'){
  E.requireRight(db,user,'finance','add');w.SchoolFinance.open('payment');
  const type=d.getElementById('sfPaymentKind');if(type){type.value='schoolPurchase';type.dispatchEvent(new Event('change',{bubbles:true}));}
  const supplier=d.getElementById('sfSupplier583');if(supplier&&supplierId){supplier.value=String(supplierId);supplier.dispatchEvent(new Event('change',{bubbles:true}));}
 }
 if(kind==='supplier-report'){
  const center=w.SchoolReportsCenter292;
  if(!center?.visibleReports?.().some(row=>row.id==='supplierBalances'))throw Error('كشف الموردين خارج صلاحيات حسابك.');
  Object.assign(center.centerState,{yearId:String(reportScope.yearId||db.settings?.academicYearId||''),branchId:String(reportScope.branchId||''),classId:'',studentId:'',from:'',to:typeof w.todayLocal==='function'?w.todayLocal():new Date().toISOString().slice(0,10)});
  return center.open('supplierBalances');
 }
}
if(d){
 d.addEventListener('click',event=>{
  const tab=event.target.closest?.('[data-uw708-tab]');if(tab){event.preventDefault();selectTab(tab);return;}
  const button=event.target.closest?.('[data-uw708]');if(!button)return;
  event.preventDefault();try{action(button.dataset.uw708,button.dataset.supplier,button.dataset);}catch(error){w.toast?.(error.message||String(error));}
 });
 d.addEventListener('keydown',event=>{
  const button=event.target.closest?.('[data-uw708-tab]'),root=button?.closest('.uw708');
  if(!root||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const tabs=Array.from(root.querySelectorAll('[data-uw708-tab]')),i=tabs.indexOf(button),next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(i+(event.key==='ArrowLeft'?1:-1)+tabs.length)%tabs.length;
  event.preventDefault();selectTab(tabs[next]);tabs[next].focus();
 });
}
w.SchoolUniformWorkspace708={render,viewModel};
})(window,document);
