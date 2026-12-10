(function(w,d){'use strict';
if(w.SchoolFinancialManagement292)return;
const Core=w.SchoolFinancialManagement292Core,$=id=>d.getElementById(id),D=()=>w.db||{},U=()=>w.currentUser||{},F=()=>w.SchoolFinanceCore;
if(!Core)return;
const state={financialYearId:'',query:''};
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const rows=key=>Core.rows(D(),key),same=Core.same,active=Core.active;
const money=(value,currency)=>Number(value||0).toLocaleString('en-US',{maximumFractionDigits:2})+' '+esc(currency||w.SchoolErpCore?.currencyLabel?.(D())||D().settings?.baseCurrency||'');
const option=(list,label,value='',empty='اختر')=>'<option value="">'+empty+'</option>'+list.map(row=>'<option value="'+esc(row.id)+'" '+(same(row.id,value)?'selected':'')+'>'+esc(label(row))+'</option>').join('');
const can=action=>Core.permission(U(),action);
function save(reason){if(typeof w.saveDb!=='function'||w.saveDb(reason)===false)throw Error('لم يثبت حفظ التعديل على هذا الجهاز. تحقق من مساحة التخزين وأعد الحفظ؛ لم يبدأ تنبيه المزامنة لهذا التعديل.');w.SchoolOfficeSync?.saved?.();enhance(true);}
function scope(){return {...(w.SchoolFinanceCenterV54?.scope?.()||{}),financialYearId:state.financialYearId};}
function managerReport737(){
 if(!can('view'))throw Error('عرض الموقف المالي خارج صلاحيات المستخدم.');
 const filter=scope(),fy=rows('financialYears').find(y=>same(y.id,filter.financialYearId));
 if(fy){filter.from=filter.from&&filter.from>fy.start?filter.from:fy.start;filter.to=filter.to&&filter.to<fy.end?filter.to:fy.end;}
 if(typeof w.SchoolReportsCenter292?.openManager737!=='function')throw Error('مركز التقارير غير جاهز؛ أعد فتح النظام.');
 close();return w.SchoolReportsCenter292.openManager737(filter);
}
function close(){d.querySelector('.fm292-modal')?.remove();}
function modal(title,body){close();const host=d.createElement('div');host.className='fm292-modal';host.innerHTML='<section role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><header><h2>'+esc(title)+'</h2><button type="button" data-fm292="close" aria-label="إغلاق">×</button></header><div class="fm292-modal-body">'+body+'</div><p class="fm292-error" id="fm292Error"></p></section>';d.body.append(host);return host;}
function error(message){const host=$('fm292Error');if(host)host.textContent=message;else w.toast?.(message);}
function selectAccounts(type=''){return option(rows('financialAccounts').filter(active).filter(row=>!type||row.type===type),row=>(row.type==='bank'?'بنك: ':'صندوق: ')+(row.name||row.id));}
function selectCenters(){return option(rows('financialCostCenters292').filter(active),row=>row.code+' — '+row.name,'','بلا مركز تكلفة');}
function top(){
 Core.init(D());const summary=Core.dashboard(D(),scope(),F()),issues=Core.controlIssues(D(),scope()),cfg=Core.policy(D()),years=rows('financialYears').filter(active);
 return '<section class="fm292-command" aria-label="الرقابة المالية الموحدة"><div class="fm292-command-title"><span>الرقابة والإجراءات المالية</span><b>'+(cfg.mode==='advanced'?'الوضع المتقدم':'الوضع المبسط')+'</b><em class="'+(issues.some(x=>x.severity==='high')?'danger':'ok')+'">'+issues.length+' تنبيه رقابي</em></div><div class="fm292-command-tools"><label>السنة المالية<select data-fm292-filter="financialYear"><option value="">حسب السنة/الفترة المعروضة</option>'+years.map(row=>'<option value="'+esc(row.id)+'" '+(same(row.id,state.financialYearId)?'selected':'')+'>'+esc(row.name||row.id)+'</option>').join('')+'</select></label><label class="fm292-search"><span>بحث مالي شامل</span><input type="search" id="fm292Search" value="'+esc(state.query)+'" placeholder="رقم مستند، طالب، ولي أمر، مورد، مرجع"></label><button type="button" data-fm292="search">بحث</button><button type="button" data-rec534="open">الالتزامات والمصروفات الدورية</button>'+(w.SchoolReportsCenter292?.visibleReports?.().some(r=>r.id==='managerFinance737')?'<button type="button" data-fm292="manager737">الموقف المالي والأرباح</button>':'')+'<button type="button" data-fm292="statements">كشوف الأطراف</button><button type="button" data-fm292="control">الرقابة <strong>'+issues.length+'</strong></button><button type="button" data-fm292="approvals">الاعتمادات <strong>'+summary.pendingApprovals+'</strong></button><button type="button" data-fm292="cash">إقفال الصندوق <strong>'+summary.openCashSessions+'</strong></button><button type="button" data-fm292="bank">البنك والتحويل</button><button type="button" data-fm292="cost-centers">مراكز التكلفة</button>'+(can('manageSettings')?'<button type="button" data-fm292="settings">سياسة المدير</button>':'')+'</div><p class="fm292-policy"><b>سياسة السجل المالي:</b> العمليات المعتمدة لا تُحذف. الإلغاء ينشئ قيدًا عكسيًا ويحفظ الأصل والمنفذ والسبب للمراجعة.</p></section>';
}
function enhancePaymentMethods(){const select=$('sfMethod');if(!select||select.dataset.financial292)return false;const previous=select.value,methods=Core.policy(D()).paymentMethods.filter(method=>method.active!==false);select.innerHTML=methods.map(method=>{const value=method.id===method.accountType?method.id:method.accountType+'-'+method.id;return '<option value="'+esc(value)+'">'+esc(method.name)+'</option>';}).join('');const exact=[...select.options].find(item=>item.value===previous),kind=F()?.method?.(previous)||previous,compatible=[...select.options].find(item=>F()?.method?.(item.value)===kind);select.value=(exact||compatible||select.options[0])?.value||'';select.dataset.financial292='1';select.dispatchEvent(new Event('change',{bubbles:true}));return true;}
// Presentation keeps the original controls and their listeners intact. The final
// invoice/payment extensions attach asynchronously, so decorate their actual DOM
// once they are present instead of constructing another posting form.
const documentIcons={receipt:'M4 5h16v15H4z M12 7v8 M8 11l4 4 4-4',payment:'M4 5h16v15H4z M12 16V8 M8 12l4-4 4 4',book:'M3 4q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1z M12 5v15',uniform:'M8 3l-5 4 3 4 2-1v11h8V10l2 1 3-4-5-4q-4 5-8 0z',document:'M8 3h7l5 5v13H4V3h4 M14 3v6h6 M8 13h8 M8 17h8',student:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a8 8 0 0 1 16 0v2',items:'M4 5h16v14H4z M4 10h16 M9 5v14',wallet:'M3 6h18v14H3z M3 6V3h15 M15 11h6v5h-6z',cart:'M3 3h3l3 12h10l2-8H7 M10 21h0 M18 21h0',transport:'M5 3h14v14H5z M5 10h14 M8 20h0 M16 20h0',preview:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'};
function documentIcon(name){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+('<path d="'+(documentIcons[name]||documentIcons.document)+'"/>')+'</svg>';}
function documentCard(title,icon,extra=''){const card=d.createElement('section');card.className='fm292-document-card '+extra;card.innerHTML='<h3 class="fm292-document-title">'+documentIcon(icon)+'<span>'+title+'</span></h3><div class="fm292-fields"></div>';return card;}
function moveFields(ids,host){ids.forEach(id=>{const field=$(id),node=field?.closest('label');if(node&&node.parentElement!==host)host.append(node);});}
function disclosure(node,title,icon){
 if(!node)return null;if(node.parentElement?.classList.contains('fm292-disclosure'))return node.parentElement;
 // The invoice transport panel is already a disclosure: keep one heading and one click.
 if(node.tagName==='DETAILS'){node.classList.add('fm292-disclosure');const summary=node.querySelector(':scope>summary');if(summary)summary.innerHTML=documentIcon(icon)+'<span>'+title+'</span>';return node;}
 const details=d.createElement('details');details.className='fm292-disclosure';details.open=true;details.innerHTML='<summary>'+documentIcon(icon)+'<span>'+title+'</span></summary>';node.before(details);details.append(node);return details;
}
function documentActions(form){let actions=form.querySelector('.fm292-document-actions');if(!actions){actions=form.querySelector('.sr-invoice-actions')||d.createElement('div');actions.classList.add('fm292-document-actions');form.append(actions);}for(const button of form.querySelectorAll('button[type="submit"]'))if(button.parentElement!==actions)actions.append(button);if(form.lastElementChild!==actions)form.append(actions);}
const documentLabels = {
 invoice: {title:'إنشاء فاتورة طالب', context:'فواتير الطلاب', icon:'document', party:'الطالب', select:'erpStudent', sub:'erpClass', subLabel:'الصف والشعبة'},
 purchase: {title:'إنشاء فاتورة شراء', context:'المشتريات', icon:'cart', party:'المورد', select:'v34PurchaseSupplier', sub:'v34PurchaseWarehouse', subLabel:'المخزن'},
 receipt: {title:'إنشاء سند قبض', context:'السندات المالية', icon:'receipt', party:'الدافع', sub:'sfAccount', subLabel:'الحساب المالي'},
 payment: {title:'إنشاء سند صرف', context:'السندات المالية', icon:'payment', party:'المستلم', sub:'sfAccount', subLabel:'الحساب المالي'}
};
function documentHeader(dialog,kind) {
 const head=dialog.querySelector(':scope > section > .sw-toolbar'), heading=head?.querySelector('h2');
 if(!heading||head.dataset.fm292Document)return;
 dialog.classList.add('fm292-document','fm292-document-'+kind);
 head.dataset.fm292Document=kind;
 const labels=documentLabels[kind],settings=D().settings||{},year=rows('years').find(row=>same(row.id,settings.academicYearId));
 const title=d.createElement('div');title.className='fm292-document-heading';
 const context=d.createElement('small');
 context.textContent=[settings.schoolName||settings.school?.name,labels.context,year?.name||year?.title||year?.label].filter(Boolean).join('  /  ');
 const icon=d.createElement('span');icon.className='fm712-hero-icon';icon.innerHTML=documentIcon(labels.icon);
 heading.before(title);if(!/تعديل|تصحيح/.test(heading.textContent))heading.textContent=labels.title;
 title.append(icon,context,heading);
 const campus=d.createElement('div');campus.className='fm712-campus ho-campus';campus.setAttribute('aria-hidden','true');head.prepend(campus);
 dialog.querySelector(':scope > section').setAttribute('aria-labelledby',heading.id||(heading.id='fm712DocumentTitle'));
}
function documentLayout(form,kind) {
 const labels=documentLabels[kind],shell=d.createElement('div'),main=d.createElement('div'),rail=d.createElement('aside'),nav=d.createElement('nav');
 shell.className='fm712-layout';main.className='fm712-main';rail.className='fm712-rail';nav.className='fm712-steps';nav.setAttribute('aria-label','انتقل إلى قسم في المستند');
 const original=[...form.children].filter(node=>!node.matches('#erpError,.fm292-document-actions,.sr-invoice-actions,button[type=submit]'));
 main.append(...original);shell.append(main,rail);form.append(nav,shell);
 const party=documentCard(labels.party,kind==='purchase'?'cart':'student','fm712-party');
 const body=party.lastElementChild;body.className='fm712-party-body';
 const avatar=d.createElement('span');avatar.className='fm712-avatar';avatar.innerHTML=documentIcon(kind==='purchase'?'cart':'student');
 const info=d.createElement('div'),name=d.createElement('strong'),sub=d.createElement('small');info.append(name,sub);body.append(avatar,info);rail.append(party);
 const value=id=>{const input=$(id);return input?.value?(input.tagName==='SELECT'?input.selectedOptions[0]?.textContent:input.value)||'':'';};
 const show=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
 const voucher=kind==='receipt'||kind==='payment';
 let summary;
 if(voucher){
  summary=documentCard('ملخص السند','wallet','fm712-voucher-summary');
  summary.lastElementChild.className='fm712-voucher-values';
  for(const label of ['مبلغ السند','طريقة السداد','رقم السند']){
   const row=d.createElement('div'),caption=d.createElement('span'),amount=d.createElement('strong');
   caption.textContent=label;row.append(caption,amount);summary.lastElementChild.append(row);
  }
  rail.append(summary);
 }
 function refresh(){
  let person=value(labels.select);
  if(voucher){
   const visible=id=>{const input=$(id);return input?.getClientRects().length?value(id):'';};
   person=['sfParty','sfStudent','sfStaff','sfSupplier583','sfInvoice'].map(visible).find(Boolean)||'';
   const amounts=summary.querySelectorAll('.fm712-voucher-values strong');
   const raw=Number($('sfAmount')?.value),currency=value('sfCurrency')||D().settings?.baseCurrency||'';
   show(amounts[0],(Number.isFinite(raw)?raw:0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+currency);
   show(amounts[1],value('sfMethod')||'—');show(amounts[2],value('sfNumber')||'—');
  }
  show(name,person||'لم يُحدَّد '+labels.party+' بعد');
  show(sub,labels.subLabel+' · '+(value(labels.sub)||'—'));
 }
 let queued=false;
 function schedule(){if(queued)return;queued=true;w.requestAnimationFrame(()=>{queued=false;if(form.isConnected)refresh();});}
 form.addEventListener('input',schedule);form.addEventListener('change',schedule);form.addEventListener('click',schedule);
 const stops=[];
 function mark(current){stops.forEach(({button,target})=>{if(target===current)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});}
 function stop(target,label){
  if(!target)return;
  const button=d.createElement('button'),number=d.createElement('span'),caption=d.createElement('span');
  button.type='button';number.setAttribute('aria-hidden','true');number.textContent=(stops.length+1).toLocaleString('ar-EG');caption.textContent=label;
  target.id=target.id||'fm712Step'+(stops.length+1);target.tabIndex=-1;button.setAttribute('aria-controls',target.id);button.append(number,caption);nav.append(button);
  button.addEventListener('click',()=>{if(target.tagName==='DETAILS')target.open=true;target.focus({preventScroll:true});target.scrollIntoView({block:'start',behavior:'instant'});mark(target);});
  stops.push({button,target});if(stops.length===1)mark(target);
 }
 form.addEventListener('focusin',e=>{const hit=stops.find(({target})=>target.contains(e.target));if(hit)mark(hit.target);});
 refresh();return {main,rail,stop};
}
function invoiceCategories(form,transport) {
 const host=$('erpInvoiceItems'),switcher=d.createElement('div'),empty=d.createElement('p');
 switcher.className='fm712-categories';switcher.setAttribute('role','group');switcher.setAttribute('aria-label','عرض بنود الفاتورة حسب النوع');
 empty.className='fm712-empty';empty.setAttribute('role','status');host.before(switcher);host.after(empty);
 if(transport)switcher.after(transport);
 let category='all';
 const choices=[['all','جميع البنود','items'],['fee','الرسوم','document'],['book','الكتب','book'],['transport','النقل','transport'],['uniform','الزي المدرسي','uniform']];
 function apply(){
  const available=host.dataset.invoiceCategories736?JSON.parse(host.dataset.invoiceCategories736):null;
  for(const button of switcher.children)button.hidden=button.dataset.category!=='all'&&available!==null&&!available[button.dataset.category];
  if(category!=='all'&&available!==null&&!available[category])category='all';
  let count=0;
  for(const row of host.querySelectorAll('tbody tr')){
   const input=row.querySelector('[data-invoice-item]'),kind=input?.dataset.lineGroup||input?.value.split('|')[0];
   row.hidden=category!=='all'&&kind!==category;
   if(input&&!row.hidden)count++;
  }
  for(const node of host.querySelectorAll(':scope > .erp-invoice-book-tools,:scope > p:not([data-invoice-billed736])'))node.hidden=!['all','book'].includes(category)||available!==null&&!available.book;
  if(transport){transport.hidden=available!==null&&!available.transport||!['all','transport'].includes(category);if(category==='transport')transport.open=true;}
  empty.hidden=count>0||category==='transport'||category==='all'&&(!available||Object.values(available).some(Boolean));
  if(!empty.hidden)empty.textContent=category==='all'?'لا توجد رسوم جديدة لهذا الطالب في الفترة المحددة. يمكنك مراجعة فواتيره القائمة لسداد المتبقي.':'لا توجد بنود من هذا النوع للصف والمخزن المحددين.';
  for(const button of switcher.children)button.setAttribute('aria-pressed',String(button.dataset.category===category));
 }
 for(const [key,label,icon] of choices){
  const button=d.createElement('button');button.type='button';button.dataset.category=key;button.innerHTML=documentIcon(icon);button.append(d.createTextNode(label));switcher.append(button);
  button.addEventListener('click',()=>{category=key;apply();});
 }
 // Reapply only when the existing item renderer replaces its table (class, books or warehouse).
 new MutationObserver(apply).observe(host,{childList:true});
 form.addEventListener('invalid',e=>{if(host.contains(e.target)){category='all';apply();}},true);
 apply();
}
function settlementReference(amountId,accountId,referenceId,label){
 const amount=$(amountId),account=$(accountId)?.closest('label');
 if(!amount||!account||$(referenceId))return;
 const container=d.createElement('label'),input=d.createElement('input');
 input.id=referenceId;input.type='text';input.autocomplete='off';
 container.append(d.createTextNode(label),input);account.after(container);
 const update=()=>{container.hidden=!(Number(amount.value)>0);};
 amount.addEventListener('input',update);amount.addEventListener('change',update);update();
}
function decorateInvoice(form){
 const basic=form.querySelector('.sr-invoice-details-block'),fields=basic?.querySelector('.sr-invoice-fields'),items=form.querySelector('.sr-invoice-items-block'),summary=$('srInvoiceSummary'),payment=$('v40InvoicePayment');
 if(!form.dataset.srInvoiceDecorated||!fields||!items||!summary||!payment)return;
 if(!form.dataset.fm292Document){
  form.dataset.fm292Document='invoice';documentHeader($('erpDialog'),'invoice');
  const ui=documentLayout(form,'invoice');basic.classList.add('fm292-document-card');fields.classList.add('fm292-fields');
  basic.querySelector('.sr-invoice-block-title').innerHTML=documentIcon('document')+'<span>بيانات الطالب والفاتورة</span>';
  const fieldsOrder=['erpClass','erpStudent','erpTerm','erpDate','erpDue','erpNumber','erpWarehouse','erpDiscount','erpSiblingDiscount473'];
  const ordered=fieldsOrder.map(id=>$(id)?.closest('label')).filter(Boolean);
  fields.prepend(...new Set(ordered));
  const classroom=$('erpClass'),classCaption=[...classroom.closest('label').childNodes].find(node=>node.nodeType===3&&node.textContent.trim());
  if(classCaption)classCaption.textContent='الصف والشعبة';classroom.setAttribute('aria-label','الصف والشعبة');
  const summaryTitle=summary.querySelector('.sr-invoice-block-title');
  if(summaryTitle)summaryTitle.innerHTML=documentIcon('wallet')+'<span>ملخص الفاتورة</span>';
  items.classList.add('fm292-document-card');items.querySelector('.sr-invoice-block-title').innerHTML=documentIcon('items')+'<span>بنود الفاتورة</span>';
  const transport=disclosure(form.querySelector('.erp-transport-box'),'الحافلة والمسار ورسوم النقل','transport');
  if(transport&&$('erpTransportEnabled')?.checked)transport.open=true;
  invoiceCategories(form,transport);
  payment.classList.add('fm292-document-card','fm292-payment-card');items.after(payment);
  settlementReference('v40PaidCash','v40CashAccount','v40CashReference','مرجع الدفعة النقدية');
  settlementReference('v40PaidBank','v40BankAccount','v40BankReference','مرجع الإيداع أو التحويل البنكي');
  ui.rail.append(summary);
  const oldLayout=form.querySelector('.sr-invoice-summary-layout'),paper=oldLayout?.querySelector('.sr-invoice-preview');
  if(paper){payment.after(paper);const details=disclosure(paper,'معاينة الفاتورة قبل الحفظ','preview');details.open=false;}oldLayout?.remove();
  ui.main.querySelectorAll(':scope > .erp-doc-section-title').forEach(node=>node.classList.add('fm292-redundant-title'));
  ui.stop(basic,'الطالب والفاتورة');ui.stop(items,'اختيار البنود');ui.stop(payment,'طريقة السداد');ui.stop(summary,'مراجعة الإجمالي');
 }
 documentActions(form);
}
function decoratePurchase(form){
 const fields=form.querySelector('.v34-purchase-head'),entry=form.querySelector('.v34-purchase-entry'),lines=$('v34PurchaseLines'),settlement=form.querySelector('.v34-purchase-settlement'),summary=$('v34PurchaseSummary');
 if(!fields||!entry||!lines||!settlement||!summary)return;
 if(!form.dataset.fm292Document){
  form.dataset.fm292Document='purchase';documentHeader($('erpDialog'),'purchase');
  const ui=documentLayout(form,'purchase'),basic=documentCard('بيانات الفاتورة والمورد','document');
  fields.before(basic);basic.lastElementChild.replaceWith(fields);fields.classList.add('fm292-fields');
  [entry,lines,settlement,summary].forEach(node=>node.classList.add('fm292-document-card'));
  settlement.classList.add('fm292-payment-card');
  settlementReference('v34PurchaseCash','v34PurchaseCashAccount','v34PurchaseCashReference','مرجع الدفعة النقدية');
  settlementReference('v34PurchaseBank','v34PurchaseBankAccount','v34PurchaseBankReference','مرجع الإيداع أو التحويل البنكي');
  const totals=documentCard('ملخص فاتورة الشراء','wallet','fm712-purchase-summary');totals.lastElementChild.replaceWith(summary);ui.rail.append(totals);
  ui.main.querySelectorAll(':scope > .erp-doc-section-title').forEach(node=>node.classList.add('fm292-redundant-title'));
  ui.stop(basic,'المورد والفاتورة');ui.stop(entry,'إضافة الأصناف');ui.stop(lines,'الأصناف المختارة');ui.stop(settlement,'توزيع السداد');ui.stop(totals,'الإجمالي');
 }
 form.querySelectorAll('.cfg-grid').forEach(node=>node.classList.add('fm292-fields'));documentActions(form);
}
function decorateVoucher(form){
 if(!form.dataset.fm292Document){
  const original=form.querySelector(':scope > .cfg-grid');if(!original)return;
  const kind=$('sfPaymentKind')?'payment':'receipt';form.dataset.fm292Document=kind;documentHeader($('sfDialog'),kind);
  const ui=documentLayout(form,kind),basic=documentCard('بيانات السند','document'),party=documentCard(kind==='receipt'?'الدافع وتخصيص التحصيل':'المستلم وجهة الصرف','student'),amount=documentCard('المبلغ والحساب المالي','wallet','fm292-voucher-amount');
  original.before(basic,party,amount);moveFields(['sfNumber','sfDate','sfCategory','sfReference'],basic.lastElementChild);
  moveFields(['sfReceiptKind','sfPaymentKind','sfInvoice','sfStudent',...(kind==='receipt'?['sfParty','sfStaff','sfPeriod']:[])],party.lastElementChild);
  ['sfPaymentStaff','sfPaymentPeriod','sfPartyWrap','sfPurchaseWrap','sfInvoiceStatus'].forEach(id=>{const node=$(id);if(node)party.lastElementChild.append(node);});
  const tools=original.querySelector('.sf-invoice-tools');if(tools)party.lastElementChild.append(tools);
  moveFields(['sfAmount','sfMethod','sfAccount','sfCurrency','sfExchangeRate','sfDescription'],amount.lastElementChild);
  const allocation=$('sfAllocation326'),balance=$('sfBalance');if(allocation)party.append(allocation);if(balance)amount.append(balance);
  original.classList.add('fm292-document-residual');
  ui.stop(basic,'بيانات السند');ui.stop(party,kind==='receipt'?'الدافع':'المستلم');ui.stop(amount,'المبلغ والحساب');ui.stop(ui.rail.querySelector('.fm712-voucher-summary'),'مراجعة السند');
 }
 const preview=$('sdReceiptPreview');if(preview&&!preview.parentElement?.classList.contains('fm292-disclosure'))disclosure(preview,'معاينة السند قبل الحفظ','preview').open=false;
 documentActions(form);
}
function enhanceDocuments(){
 const form=$('erpForm'),voucher=$('sfForm');
 if(form&&($('erpInvoiceItems')||$('v34PurchaseNumber'))){form.classList.add('fm292-document-form');if($('erpInvoiceItems'))decorateInvoice(form);else decoratePurchase(form);}
 if(voucher&&$('sfNumber')&&$('sfAmount')){voucher.classList.add('fm292-document-form');decorateVoucher(voucher);}
}
let commandRevision328=0;
function commandContext328(){return{database:D(),actor:U(),key:JSON.stringify([w.SchoolQuery326?.scopeKey?.(),state.financialYearId,scope(),w.__schoolNativeSaveSeq||0,w.__schoolNativeSaveGeneration||0,commandRevision328])};}
function enhance(force=false){
 enhancePaymentMethods();enhanceDocuments();
 const page=d.querySelector('#content .fc-page'),mount=page?.querySelector('[data-fm292-mount]');
 if(!page)return false;
 // The controls are a child tab of finance. Keep the summary and navigation at the top.
 page.querySelector(':scope > .fm292-host')?.remove();
 if(!mount||!can('view'))return false;
 let host=mount.querySelector('.fm292-host');
 const context=commandContext328(),prior=host?.__commandContext328;
 if(host&&!force&&prior?.database===context.database&&prior?.actor===context.actor&&prior?.key===context.key)return true;
 if(!host){host=d.createElement('div');host.className='fm292-host fm292-tab-host709';mount.append(host);}
 const field=host.querySelector('#fm292Search'),focused=field&&d.activeElement===field,selection=focused?[field.selectionStart,field.selectionEnd]:null;
 if(field)state.query=field.value;
 host.innerHTML=top();host.__commandContext328=context;
 if(focused){const replacement=host.querySelector('#fm292Search');replacement?.focus({preventScroll:true});if(selection)replacement?.setSelectionRange(...selection);}
 return true;
}
function control(){const issues=Core.controlIssues(D(),scope());modal('تقارير الرقابة المالية','<div class="fm292-summary">'+[['مرتفع',issues.filter(x=>x.severity==='high').length],['متوسط',issues.filter(x=>x.severity==='medium').length],['الإجمالي',issues.length]].map(x=>'<article><small>'+x[0]+'</small><b>'+x[1]+'</b></article>').join('')+'</div><div class="fm292-table"><table><thead><tr><th>الأهمية</th><th>الفحص</th><th>السجل</th><th>التنبيه</th></tr></thead><tbody>'+(issues.map(issue=>'<tr><td>'+esc(issue.severity==='high'?'مرتفع':'متوسط')+'</td><td>'+esc(issue.code)+'</td><td>'+esc(issue.id||'')+'</td><td>'+esc(issue.message)+'</td></tr>').join('')||'<tr><td colspan="4">لا توجد مخالفات في النطاق الحالي.</td></tr>')+'</tbody></table></div><div class="fm292-actions"><button type="button" data-fm292="go-reports">فتح التقارير المالية</button><button type="button" data-fm292="go-ledger">فتح الأستاذ العام</button></div>');}
function approvals(){const list=rows('financialApprovals292').slice().sort((a,b)=>String(b.requestedAt||'').localeCompare(String(a.requestedAt||'')));modal('سجل الاعتمادات المالية','<p>تُراجع الطلبات من هنا، ويمنع النظام منشئ العملية من اعتمادها إذا فعّل المدير الفصل بين المهام.</p><div class="fm292-table"><table><thead><tr><th>النوع</th><th>المستند</th><th>المبلغ</th><th>الطالب</th><th>المنشئ</th><th>الحالة</th><th>القرار</th></tr></thead><tbody>'+(list.map(row=>'<tr><td>'+esc(row.kind)+'</td><td>'+esc(row.number||row.recordId)+'</td><td>'+money(row.amount)+'</td><td>'+esc(row.studentName||'—')+'</td><td>'+esc(row.requestedByName||row.requestedBy)+'</td><td>'+esc(row.status)+'</td><td>'+(row.status==='pending'&&can('approve')?'<button data-fm292="approve" data-id="'+esc(row.id)+'">اعتماد</button><button data-fm292="reject" data-id="'+esc(row.id)+'">رفض</button>':'—')+'</td></tr>').join('')||'<tr><td colspan="7">لا توجد طلبات اعتماد.</td></tr>')+'</tbody></table></div>');}
function costCenters(){const list=rows('financialCostCenters292');modal('مراكز التكلفة','<form id="fm292CostForm"><div class="fm292-grid"><label>الرمز<input id="fm292CostCode" required maxlength="30"></label><label>الاسم<input id="fm292CostName" required maxlength="100"></label><label>الفرع<select id="fm292CostBranch">'+option(rows('v12.branches250').concat(rows('branches')).filter(active),row=>row.name||row.id,'','كل الفروع')+'</select></label><button type="submit" '+(!can('add')?'disabled':'')+'>حفظ مركز التكلفة</button></div></form><div class="fm292-table"><table><thead><tr><th>الرمز</th><th>الاسم</th><th>الفرع</th><th>الحالة</th></tr></thead><tbody>'+(list.map(row=>'<tr><td>'+esc(row.code)+'</td><td>'+esc(row.name)+'</td><td>'+esc(row.branchId||'الكل')+'</td><td>'+(active(row)?'فعال':'موقوف')+'</td></tr>').join('')||'<tr><td colspan="4">لم تُعرّف مراكز تكلفة.</td></tr>')+'</tbody></table></div>');$('fm292CostForm').onsubmit=event=>{event.preventDefault();try{Core.costCenterSave(D(),U(),{code:$('fm292CostCode').value,name:$('fm292CostName').value,branchId:$('fm292CostBranch').value});save('حفظ مركز تكلفة مالي');costCenters();}catch(ex){error(ex.message);}};}
function cash(){const open=rows('cashSessions292').filter(row=>row.status==='open'),accounts=rows('financialAccounts').filter(active).filter(row=>row.type==='cash');modal('الإقفال اليومي للصندوق','<form id="fm292CashOpen"><div class="fm292-grid"><label>الصندوق<select id="fm292CashAccount" required>'+option(accounts,row=>row.name||row.id)+'</select></label><label>رصيد الافتتاح المعدود<input id="fm292CashOpening" type="number" step="0.01"></label><button type="submit" '+(!can('add')?'disabled':'')+'>فتح يوم الصندوق</button></div></form><div class="fm292-table"><table><thead><tr><th>الصندوق</th><th>اليوم</th><th>الافتتاح</th><th>الإجراء</th></tr></thead><tbody>'+(open.map(row=>'<tr><td>'+esc(row.accountName)+'</td><td>'+esc(row.date)+'</td><td>'+money(row.openingCounted)+'</td><td>'+(can('approve')?'<button data-fm292="cash-close" data-id="'+esc(row.id)+'">عد وإقفال</button>':'بانتظار المعتمد')+'</td></tr>').join('')||'<tr><td colspan="4">لا توجد جلسة صندوق مفتوحة.</td></tr>')+'</tbody></table></div><p>يسجل النظام الرصيد الدفتري والمبلغ المعدود والفرق وسبب الفرق وهوية المعتمد.</p>');$('fm292CashOpen').onsubmit=event=>{event.preventDefault();try{Core.openCashSession(D(),U(),{accountId:$('fm292CashAccount').value,openingCounted:$('fm292CashOpening').value,yearId:D().settings.academicYearId},F());save('فتح جلسة صندوق يومية');cash();}catch(ex){error(ex.message);}};}
function cashClose(sessionId){const row=rows('cashSessions292').find(item=>same(item.id,sessionId));modal('إقفال '+(row?.accountName||'الصندوق'),'<form id="fm292CashClose"><label>المبلغ المعدود فعليًا<input id="fm292CashCounted" type="number" step="0.01" required></label><label>سبب الفرق عند وجوده<textarea id="fm292CashReason" maxlength="500"></textarea></label><button type="submit">اعتماد الإقفال</button></form>');$('fm292CashClose').onsubmit=event=>{event.preventDefault();try{Core.closeCashSession(D(),U(),sessionId,{counted:$('fm292CashCounted').value,reason:$('fm292CashReason').value},F());save('إقفال الصندوق اليومي');cash();}catch(ex){error(ex.message);}};}
function bank(){const reconciliations=rows('bankReconciliations292').slice().reverse().slice(0,20);modal('البنوك والتحويلات والمطابقة','<div class="fm292-split"><form id="fm292Transfer"><h3>تحويل بين حسابين</h3><label>من حساب<select id="fm292TransferFrom" required>'+selectAccounts()+'</select></label><label>إلى حساب<select id="fm292TransferTo" required>'+selectAccounts()+'</select></label><label>المبلغ<input id="fm292TransferAmount" type="number" min="0.01" step="0.01" required></label><label>مركز التكلفة<select id="fm292TransferCost">'+selectCenters()+'</select></label><label>البيان<textarea id="fm292TransferDescription">تحويل بين الحسابات</textarea></label><button type="submit" '+(!can('add')?'disabled':'')+'>ترحيل التحويل وقيده</button></form><form id="fm292Reconcile"><h3>مطابقة حساب بنكي</h3><label>الحساب البنكي<select id="fm292BankAccount" required>'+selectAccounts('bank')+'</select></label><label>من<input id="fm292BankFrom" type="date" required></label><label>إلى<input id="fm292BankTo" type="date" required></label><label>الرصيد الدفتري<input id="fm292BookClosing" type="number" step="0.01" required></label><label>رصيد كشف البنك<input id="fm292StatementClosing" type="number" step="0.01" required></label><button type="submit" '+(!can('add')?'disabled':'')+'>حفظ المطابقة</button></form></div><div class="fm292-table"><table><thead><tr><th>الحساب</th><th>الفترة</th><th>الفرق</th><th>الحالة</th><th></th></tr></thead><tbody>'+(reconciliations.map(row=>'<tr><td>'+esc(row.accountName)+'</td><td>'+esc(row.from)+' — '+esc(row.to)+'</td><td>'+money(row.difference)+'</td><td>'+esc(row.status)+'</td><td>'+(row.status==='draft'&&can('approve')?'<button data-fm292="reconcile-close" data-id="'+esc(row.id)+'">إقفال</button>':'—')+'</td></tr>').join('')||'<tr><td colspan="5">لا توجد مطابقات بنكية.</td></tr>')+'</tbody></table></div>');
 $('fm292Transfer').onsubmit=event=>{event.preventDefault();try{Core.assertSensitiveOnline(D(),navigator.onLine,'التحويل المالي');Core.transfer(D(),U(),{fromAccountId:$('fm292TransferFrom').value,toAccountId:$('fm292TransferTo').value,amount:$('fm292TransferAmount').value,costCenterId:$('fm292TransferCost').value,description:$('fm292TransferDescription').value},F());save('ترحيل تحويل مالي بين حسابين');bank();}catch(ex){error(ex.message);}};
 $('fm292Reconcile').onsubmit=event=>{event.preventDefault();try{Core.reconcileBank(D(),U(),{accountId:$('fm292BankAccount').value,from:$('fm292BankFrom').value,to:$('fm292BankTo').value,bookClosing:$('fm292BookClosing').value,statementClosing:$('fm292StatementClosing').value});save('حفظ مطابقة بنكية');bank();}catch(ex){error(ex.message);}};
}
function settings(){const cfg=Core.policy(D());modal('سياسة المدير للمركز المالي','<form id="fm292Settings"><div class="fm292-grid"><label>وضع التشغيل<select id="fm292Mode"><option value="simple" '+(cfg.mode==='simple'?'selected':'')+'>مبسط</option><option value="advanced" '+(cfg.mode==='advanced'?'selected':'')+'>متقدم</option></select></label><label>خانات الترقيم<input id="fm292Digits" type="number" min="3" max="12" value="'+esc(cfg.numberDigits)+'"></label><label>بادئة الفاتورة<input id="fm292InvoicePrefix" value="'+esc(cfg.invoicePrefix)+'"></label><label>بادئة القبض<input id="fm292ReceiptPrefix" value="'+esc(cfg.receiptPrefix)+'"></label><label>بادئة الصرف<input id="fm292PaymentPrefix" value="'+esc(cfg.paymentPrefix)+'"></label><label>بادئة التحويل<input id="fm292TransferPrefix" value="'+esc(cfg.transferPrefix)+'"></label></div><label><input id="fm292RequireApproval" type="checkbox" '+(cfg.requireApproval?'checked':'')+'> تفعيل الاعتمادات المالية</label><label><input id="fm292Separation" type="checkbox" '+(cfg.separationOfDuties?'checked':'')+'> منع منشئ العملية من اعتمادها</label><label><input id="fm292Offline" type="checkbox" '+(cfg.blockSensitiveOffline?'checked':'')+'> منع التحويلات والقرارات الحساسة دون اتصال</label><label><input id="fm292DailyClose" type="checkbox" '+(cfg.requireDailyCashClose?'checked':'')+'> إلزام الإقفال اليومي للصندوق</label><h3>طرق الدفع</h3><div class="fm292-methods">'+cfg.paymentMethods.map(method=>'<label><input type="checkbox" data-fm292-method="'+esc(method.id)+'" '+(method.active?'checked':'')+'> '+esc(method.name)+'</label>').join('')+'</div><button type="submit">حفظ السياسة</button></form>');$('fm292Settings').onsubmit=event=>{event.preventDefault();try{Core.saveSettings(D(),U(),{mode:$('fm292Mode').value,numberDigits:$('fm292Digits').value,invoicePrefix:$('fm292InvoicePrefix').value,receiptPrefix:$('fm292ReceiptPrefix').value,paymentPrefix:$('fm292PaymentPrefix').value,transferPrefix:$('fm292TransferPrefix').value,requireApproval:$('fm292RequireApproval').checked,separationOfDuties:$('fm292Separation').checked,blockSensitiveOffline:$('fm292Offline').checked,requireDailyCashClose:$('fm292DailyClose').checked,paymentMethods:cfg.paymentMethods.map(method=>({...method,active:d.querySelector('[data-fm292-method="'+method.id+'"]')?.checked===true}))});save('تحديث سياسة المدير للمركز المالي');close();}catch(ex){error(ex.message);}};}
function search(){state.query=$('fm292Search')?.value||state.query;const results=Core.search(D(),state.query,scope());modal('نتائج البحث المالي','<p>عُثر على '+results.length+' نتيجة من السجلات المالية الحقيقية.</p><div class="fm292-table"><table><thead><tr><th>النوع</th><th>الرقم</th><th>التاريخ</th><th>الطرف</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody>'+(results.map(row=>'<tr><td>'+esc(row.label)+'</td><td>'+esc(row.number)+'</td><td>'+esc(row.date)+'</td><td>'+esc(row.party||'—')+'</td><td>'+money(row.amount,row.row?.currency)+'</td><td>'+esc(row.status||'—')+'</td></tr>').join('')||'<tr><td colspan="6">لا توجد نتائج مطابقة.</td></tr>')+'</tbody></table></div>');}
function statements(){const suppliers=[...rows('suppliers'),...rows('bookSuppliers')].filter((row,index,list)=>list.findIndex(other=>same(other.id,row.id))===index);modal('كشوف الطلاب وأولياء الأمور والموردين','<div class="fm292-grid"><label>نوع الطرف<select id="fm292PartyType"><option value="student">طالب</option><option value="guardian">ولي أمر</option><option value="supplier">مورد</option></select></label><label>الطرف<select id="fm292Party"></select></label><button type="button" data-fm292="statement-show">عرض الكشف</button></div><div id="fm292Statement"><p>اختر الطرف لعرض حركاته من الفواتير والسندات والمشتريات نفسها.</p></div>');const lists={student:rows('students').filter(active),guardian:rows('guardians').filter(active),supplier:suppliers.filter(active)},refresh=()=>{$('fm292Party').innerHTML=option(lists[$('fm292PartyType').value]||[],row=>row.name||row.fullName||row.supplier||row.id);};$('fm292PartyType').onchange=refresh;refresh();}
function showStatement(){const type=$('fm292PartyType')?.value,partyId=$('fm292Party')?.value;if(!partyId)throw Error('اختر الطالب أو ولي الأمر أو المورد.');const report=Core.statement(D(),type,partyId,scope()),host=$('fm292Statement');host.innerHTML='<div class="fm292-summary"><article><small>مدين</small><b>'+money(report.totalDebit)+'</b></article><article><small>دائن/مسدد</small><b>'+money(report.totalCredit)+'</b></article><article><small>الرصيد</small><b>'+money(report.balance)+'</b></article></div><div class="fm292-table"><table><thead><tr><th>التاريخ</th><th>النوع</th><th>الرقم</th><th>مدين</th><th>دائن</th><th>الرصيد</th><th>الحالة</th></tr></thead><tbody>'+(report.items.map(row=>'<tr><td>'+esc(row.date)+'</td><td>'+esc(row.type)+'</td><td>'+esc(row.number)+'</td><td>'+money(row.debit)+'</td><td>'+money(row.credit)+'</td><td>'+money(row.balance)+'</td><td>'+esc(row.status||'—')+'</td></tr>').join('')||'<tr><td colspan="7">لا توجد حركات للطرف في النطاق الحالي.</td></tr>')+'</tbody></table></div><button type="button" data-fm292="statement-print">طباعة الكشف</button>';}
function decide(id,approved){const reason=approved?'':w.prompt?.('سبب الرفض (خمسة أحرف على الأقل):','')||'';try{Core.assertSensitiveOnline(D(),navigator.onLine,'قرار الاعتماد');const decision=Core.decideApproval(D(),U(),id,approved?'approved':'rejected',reason);if(approved&&decision.kind==='invoice'){const invoice=(D().invoices||[]).find(x=>Core.same(x.id,decision.recordId));w.SchoolNotifications250?.invoiceCreated?.(invoice);for(const plan of D().v12?.installmentPlans||[])if(Core.same(plan.invoiceId,invoice?.id))w.SchoolNotifications250?.planCreated?.(invoice,plan);}save(approved?'اعتماد عملية مالية':'رفض عملية مالية');approvals();}catch(ex){error(ex.message);}}
d.addEventListener('change',event=>{const field=event.target.closest('[data-fm292-filter]');if(!field)return;state.financialYearId=field.value;enhance(true);});
d.addEventListener('input',event=>{if(event.target?.id==='fm292Search')state.query=event.target.value;});
d.addEventListener('keydown',event=>{if(event.target?.id==='fm292Search'&&event.key==='Enter'){event.preventDefault();search();}});
d.addEventListener('click',event=>{const button=event.target.closest('[data-fm292]');if(!button)return;event.preventDefault();try{switch(button.dataset.fm292){case'close':close();break;case'manager737':managerReport737();break;case'control':control();break;case'approvals':approvals();break;case'cost-centers':costCenters();break;case'cash':cash();break;case'cash-close':cashClose(button.dataset.id);break;case'bank':bank();break;case'settings':settings();break;case'search':search();break;case'statements':statements();break;case'statement-show':showStatement();break;case'statement-print':w.SchoolV60?.officialPrint?.('#fm292Statement','كشف حساب مالي');break;case'approve':decide(button.dataset.id,true);break;case'reject':decide(button.dataset.id,false);break;case'reconcile-close':Core.closeReconciliation(D(),U(),button.dataset.id);save('إقفال مطابقة بنكية');bank();break;case'go-reports':close();w.go?.('reportsV1393R');break;case'go-ledger':close();w.go?.('ledgerCenter250');break;}}catch(ex){error(ex.message);}},true);
// Amount summaries replace text nodes. They do not require decorating the
// document again or scanning financial history on every keystroke.
let enhanceQueued=false;
const observer=new MutationObserver(records=>{if(enhanceQueued||!records.some(record=>[...record.addedNodes].some(node=>node.nodeType===1&&(node.matches?.('#erpForm,#sfForm,#v40InvoicePayment,.fc-page,button[type="submit"],#sdReceiptPreview')||node.querySelector?.('#erpForm,#sfForm,#v40InvoicePayment,.fc-page,button[type="submit"],#sdReceiptPreview')))))return;enhanceQueued=true;const run=()=>{enhanceQueued=false;enhance();};if(w.requestAnimationFrame)w.requestAnimationFrame(run);else w.setTimeout(run,0);});observer.observe(d.documentElement,{subtree:true,childList:true});
d.addEventListener('school-data-saved',refreshCommand328);d.addEventListener('school-sync-applied',refreshCommand328);
function refreshCommand328(){commandRevision328++;if(enhanceQueued)return;enhanceQueued=true;const run=()=>{enhanceQueued=false;enhance();};if(w.requestAnimationFrame)w.requestAnimationFrame(run);else w.setTimeout(run,0);}
function installApprovalHooks(){const wrap=(api,name,kind)=>{if(!api||typeof api[name]!=='function'||api[name].__approval292)return;const original=api[name];function hooked(db,user){const result=original.apply(this,arguments);if(result?.id&&!w.SchoolRecurringExpenses534?.isPosting535?.(db)&&Core.policy(db).requireApproval&&!result.cancelledAt&&!result.deletedAt)Core.requestApproval(db,user,{kind,recordId:result.id,reason:'مراجعة تلقائية حسب سياسة المدير'});if(kind==='invoice'&&db===D())w.SchoolNotifications250?.invoiceCreated?.(result);return result;}Object.assign(hooked,original);hooked.__approval292=true;hooked.__original=original;api[name]=hooked;};wrap(w.SchoolFinanceCore,'post','voucher');wrap(w.SchoolErpCore,'invoice','invoice');wrap(w.SchoolErpCore,'returnStudentInvoice','return');wrap(w.SchoolErpCore,'returnPurchase','return');wrap(w.SchoolAccountingV56Core,'postJournal','journal');}
const install=()=>{Core.init(D());installApprovalHooks();const center=w.SchoolFinanceCenterV54;if(center&&!center.__financial292){const priorShow=center.show,priorRender=center.render;center.show=function(){const result=priorShow.apply(this,arguments);enhance();return result;};center.render=function(){const result=priorRender.apply(this,arguments);enhance();return result;};center.__financial292=true;}enhance();};
w.SchoolFinancialManagement292={managerReport737,enhance,control,approvals,costCenters,cash,bank,settings,search};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();setTimeout(install,500);
})(window,document);
