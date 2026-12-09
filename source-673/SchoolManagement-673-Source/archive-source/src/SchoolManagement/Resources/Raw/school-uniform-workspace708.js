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
 const items=all('schoolSupplies').filter(row=>I.active(row)&&row.type==='uniform'&&!row.parentItemId&&!Array.isArray(row.uniformComponents584)&&
  (!row.warehouseId||visible.has(String(row.warehouseId)))&&(!scope.branchId||!row.branchId||I.same(row.branchId,scope.branchId))&&(!row.branchId||!user.branchId||user.isFullAdmin===true||I.same(row.branchId,user.branchId))&&
  recordAllowed(row)).map(row=>{
   const stores=warehouses.filter(store=>!row.warehouseId||I.same(store.id,row.warehouseId));
   const quantity=I.round(stores.reduce((n,store)=>n+I.balance(db,'supply',row.id,store.id),0));
   const reserved=I.round(stores.reduce((n,store)=>n+I.reserved(db,'supply',row.id,store.id),0));
   return {row,quantity,reserved,available:I.round(quantity-reserved)};
  });
 const itemIds=new Set(items.map(item=>String(item.row.id)));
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
 return '<div class="im292-table"><table><thead><tr>'+['الصنف / طقم الزي','طريقة التوفير','المقاس / اللون','بالمخزن','محجوز','متاح'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+(body||'<tr><td colspan="6">عرّف سياسة الصف أو أضف صنف زي، ثم سجّل استلام المخزون.</td></tr>')+'</tbody></table></div>';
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
 if(!model.canCost||!w.SchoolUniform555?.stockFinance708)return '';
 const report=w.SchoolUniform555.stockFinance708(context.db,context.user,context.scope||{});
 const amount=value=>value==null?'غير مكتمل':Number(value||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const values=[['إيراد مفوتر',report.totals.billed],['إيراد مقابل الكمية المسلّمة',report.totals.deliveredRevenue],[report.missingCostQuantity?'تكلفة مثبتة — البيانات غير مكتملة':'تكلفة الأطقم المسلّمة',report.totals.postedCost],['هامش الأطقم المسلّمة',report.totals.margin]];
 const cards='<div class="uw708-metrics uw708-finance">'+values.map(([title,value])=>'<article><small>'+esc(title)+'</small><b>'+amount(value)+'</b><span>'+esc(report.currency)+'</span></article>').join('')+'</div>';
 const body=report.rows.map(row=>{
  const item=context.db.schoolSupplies?.find(item=>String(item.id)===String(row.itemId));
  return '<tr>'+[row.number||row.invoiceId,row.studentName||'—',item?.name||row.itemId,row.quantity,row.deliveredQuantity,amount(row.quantity?row.billed/row.quantity:null),amount(row.deliveredQuantity&&row.postedCost!=null?row.postedCost/row.deliveredQuantity:null),amount(row.billed),amount(row.deliveredRevenue),amount(row.postedCost),amount(row.margin)].map(value=>'<td>'+esc(value)+'</td>').join('')+'</tr>';
 }).join('');
 const stages=[['قماش وخامات',report.stages.raw],['تصنيع جارٍ',report.stages.wip],['أطقم جاهزة',report.stages.finished]];
 return '<article class="uw708-card"><h3>تكلفة الزي وهامش الأطقم المسلّمة</h3><p>القيم بالعملة الأساسية '+esc(report.currency)+'. تكلفة المسلّم من القيود المعتمدة، والمرتجع يعكس تكلفته. الإيراد المفوتر منفصل عن إيراد الكمية المسلّمة؛ ولا يعني تحصيلاً نقدياً.</p>'+cards+(report.missingCostQuantity?'<p class="uw708-note">توجد '+report.missingCostQuantity+' قطعة مسلّمة دون تكلفة محاسبية محفوظة. تظهر كمية التسليم الفعلية، ويبقى الربح غير مكتمل حتى مراجعة مستندات التكلفة؛ لم تُفترض تكلفة صفرية.</p>':'')+'<h3>صافي حركة مراحل المخزون خلال السنة</h3><div class="uw708-stage-balances">'+stages.map(([title,value])=>'<span>'+esc(title)+' <b>'+amount(value)+'</b></span>').join('')+'</div><p>حركة المراحل تخص السنة المحددة ولا تشمل الرصيد الافتتاحي.</p><div class="im292-table"><table><thead><tr>'+['الفاتورة','الطالب','الصنف','المفوتر','المسلّم','سعر البيع للوحدة','تكلفة الوحدة المسلّمة','الإيراد المفوتر','إيراد المسلّم','تكلفة المسلّم','هامش المسلّم'].map(title=>'<th>'+title+'</th>').join('')+'</tr></thead><tbody>'+(body||'<tr><td colspan="11">لم تُسجّل عمليات زي في النطاق المحدد بعد.</td></tr>')+'</tbody></table></div><p>حركة المراحل وتكلفة التسليم تخص العمليات التي اعتمدت دورة المخزون المحاسبية الجديدة. تبقى المستندات السابقة في تقاريرها وتكلفتها الأصلية.</p></article>';
}
function render(context){
 const {db,user,scope={}}=context,model=viewModel(db,user,scope);
 const currentOwner=JSON.stringify([db.settings?.schoolCode||db.v12?.tenant?.schoolId,user.id,user.role,scope.yearId,scope.branchId,scope.warehouseId]);
 if(currentOwner!==ownerKey){selectedTab='overview';ownerKey=currentOwner;}
 const addItem=model.can('add')?button('إضافة صنف زي ومقاس','data-uw708','new-uniform'):'';
 const policy=model.schoolManager?button('سياسة الزي ورسوم الصف','data-im292','uniform-policy555'):'';
 const purchase=model.canPurchase?button('فاتورة شراء قماش أو زي','data-uw708','purchase'):'';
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
  section('التعريف والرسوم','حدد سعر الطقم ووصفه لكل صف. للمقاسات والألوان عرّف أطقمًا كاملة واربطها بسياسة الشراء الجاهز؛ وصف المكونات لا يضيف رصيدًا.',policy+addItem)+
  section('القماش والتصنيع','الشراء الجاهز: فاتورة شراء ثم استلام الصنف نفسه في المخزن. التصنيع: استلام قماش، صرف للخياط ثم استلام الأطقم.',purchase+receive+issue)+
  section('الفوترة والتسليم','أصدر فاتورة الطالب، ثم سجّل تسليم الزي من المخزن على الفاتورة نفسها.',deliver)+
  section('حساب المدرسة مع الخياط','اعتمد أجرة دفعة التصنيع وسدد دفعاتها من حساب المورد أو الخياط.',pay+supplierReport)+'</div>';
 const materials='<div class="uw708-grid">'+section('الخامات والمشتريات','سجّل القماش بالمتر أو اللفة والإكسسوارات بوحدتها المعتمدة، وحدد المخزن والمورد في فاتورة الشراء.',raw+purchase+receive+supplier)+section('عهدة التصنيع','اربط صرف المواد بمرجع دفعة وقطعة زي وجهة التفصيل؛ تظهر تكلفتها الفعلية في سجل التصنيع.',issue+estimates)+'</div>';
 const accounts=()=>productionAccounts(context,model);
 const production=()=>'<div class="uw708-actions">'+issue+estimates+pay+'</div><p class="uw708-note">أجرة خياط التصنيع تخص دفعة المدرسة. اختر «اعتماد أجرة التفصيل» في سجل الدفعة لإثبات استحقاقه، ثم سجّل دفعاته من سند الصرف.</p>'+accounts()+(content(context.production)||'<div class="uw708-empty">لا توجد دفعات تصنيع في النطاق المحدد. ابدأ بصرف القماش لدفعة جديدة.</div>');
 const gradeRows=new Map(),levels=new Map((db.gradeLevels292||[]).map(g=>[String(g.id),g.name]));
 for(const x of model.items){
  const id=String(x.row.uniformGradeId571||db.schoolSupplies?.find(p=>String(p.id)===String(x.row.uniformPolicyId734||''))?.uniformGradeId571||''),row=gradeRows.get(id)||{qty:0,reserved:0,available:0};
  row.qty+=x.quantity;row.reserved+=x.reserved;row.available+=x.available;gradeRows.set(id,row);
 }
 const gradeTable='<h3>رصيد الزي حسب الصف</h3><div class="im292-table"><table><thead><tr><th>الصف</th><th>في المخزن</th><th>محجوز</th><th>متاح</th></tr></thead><tbody>'+[...gradeRows].map(([id,v])=>'<tr><td>'+esc(id?(levels.get(id)||id):'أصناف مشتركة دون صف')+'</td><td>'+v.qty+'</td><td>'+v.reserved+'</td><td>'+v.available+'</td></tr>').join('')+'</tbody></table></div>';
 const returns='<h3>آخر سندات التسليم</h3><div class="im292-table"><table><tbody>'+model.deliveries.slice(-40).reverse().map(r=>'<tr><td>'+esc(r.receiptNumber)+'</td><td>'+esc(r.studentName)+'</td><td>'+esc(r.itemName)+'</td><td>'+esc(r.quantity)+'</td><td>'+esc(r.freeDelivery?'مجاني':'على الفاتورة')+'</td><td>'+(model.can('edit')?button('مرتجع','data-im292','delivery-return','data-id="'+esc(r.id)+'"'):'')+'</td></tr>').join('')+'</tbody></table></div>';
 const sales='<div class="uw708-actions">'+deliver+'</div><p class="uw708-note">اختر بند الزي في فاتورة الطالب. الفوترة والتسليم خطوتان مرتبطتان. سجّل صرف القطعة مرة واحدة عند تسليمها للطالب، وسجّل المرتجع من سند التسليم.</p>'+gradeTable+stockTable(model)+returns;
 const reports=()=>stockFinance(context,model)+'<div class="uw708-grid">'+section('تقديرات التصنيع','راجع كمية الخامات وأجرة التفصيل المتوقعة قبل اعتمادها. تظهر التكلفة المرحلة في التقرير أعلاه.',estimates)+section('المستحقات والدفعات','مستحقات تصنيع المدرسة ودفعاته في سجل الدفعات أدناه. كشف التفصيل المباشر مخصص للسياسات السابقة المرتبطة بفاتورة كل طالب.',supplierReport+statement+pay)+'</div>'+accounts()+(content(context.production)||'');
 const panels=[['overview','نظرة عامة',overview],['policy','السياسة والرسوم',()=>'<div class="uw708-actions">'+policy+addItem+supplier+'</div>'+content(context.policyOverview)],['materials','القماش والمشتريات',materials],['production','التصنيع والخياط',production],['sales','البيع والتسليم',sales],...(model.canCost?[['reports','التقارير والأرباح',reports]]:[])];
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
  return;
 }
 if(kind==='purchase'){
  if(!E.canDocument495(db,user,'purchase','add'))throw Error('إصدار فاتورة الشراء خارج صلاحية حسابك.');
  return w.SchoolErp.purchaseForm();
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
