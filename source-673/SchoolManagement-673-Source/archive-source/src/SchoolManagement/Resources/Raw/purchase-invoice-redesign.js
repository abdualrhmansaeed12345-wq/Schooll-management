(function(w,d){
 'use strict';
 if(w.__schoolPurchaseInvoiceRedesignLoaded)return;
 w.__schoolPurchaseInvoiceRedesignLoaded=true;
 const q=(s,r=d)=>r?.querySelector(s),qa=(s,r=d)=>[...(r?.querySelectorAll(s)||[])];
 const data=()=>w.db||{};
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const currency=()=>w.SchoolErpCore?.currencyLabel?.(data())||data().settings?.currencyName||data().settings?.baseCurrency||'';
 const number=value=>Number(String(value??'').replace(/[^0-9.-]/g,''))||0;
 const money=value=>Number(value||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const value=id=>q('#'+id)?.value||'';
 const selected=id=>q('#'+id)?.selectedOptions?.[0]?.textContent?.trim()||'—';
 const title=(icon,text)=>'<div class="sr-purchase-block-title"><span aria-hidden="true">'+icon+'</span><strong>'+text+'</strong></div>';
 function lines(form){return qa('#erpLines .sg-table tbody tr',form).map(row=>{const cells=qa('td',row);return {name:cells[0]?.textContent?.trim()||'كتاب',qty:number(cells[1]?.textContent),cost:number(cells[2]?.textContent),total:number(cells[3]?.textContent)};});}
 function totals(form){const list=lines(form);return {list,count:list.length,qty:list.reduce((n,line)=>n+line.qty,0),total:list.reduce((n,line)=>n+line.total,0)};}
 function render(dialog){
  const form=q('#erpForm',dialog);if(!form)return;const t=totals(form),summary=q('#srPurchaseSummary',form),paper=q('#srPurchasePaper',form);
  if(summary)summary.innerHTML=title('▤','ملخص المبلغ')+'<div class="sr-purchase-summary-rows"><div class="sr-purchase-summary-row"><span>عدد الأصناف</span><strong>'+t.count+'</strong></div><div class="sr-purchase-summary-row"><span>إجمالي النسخ</span><strong>'+t.qty+'</strong></div><div class="sr-purchase-summary-row is-total"><span>المجموع الكلي</span><strong>'+money(t.total)+' <small>'+esc(currency())+'</small></strong></div></div>';
  if(!paper)return;
  q('#srPurchaseNumber',paper).textContent=value('erpNumber')||'—';q('#srPurchaseDate',paper).textContent=value('erpDate')||'—';q('#srPurchaseSupplier',paper).textContent=q('#erpSupplier')?.tagName==='SELECT'?selected('erpSupplier'):value('erpSupplier')||'—';q('#srPurchaseWarehouse',paper).textContent=selected('erpWarehouse');q('#srPurchaseClass',paper).textContent=selected('erpClass');
  const list=q('#srPurchaseLines',paper);if(list)list.innerHTML=t.list.length?t.list.map((line,index)=>'<div class="sr-purchase-paper-line"><small>'+(index+1)+'</small><span>'+esc(line.name)+' <small>× '+line.qty+'</small></span><strong>'+money(line.total)+' '+esc(currency())+'</strong></div>').join(''):'<div class="sr-purchase-paper-empty">أضف أصناف الكتب لتظهر معاينة الفاتورة.</div>';
  const total=q('#srPurchaseTotal',paper);if(total)total.innerHTML='<span>المجموع الكلي</span><strong>'+money(t.total)+' '+esc(currency())+'</strong>';
 }
 function decorate(dialog){
  const form=q('#erpForm',dialog),entry=q('#erpPurchaseBooks',form),lineBox=q('#erpLines',form),fields=q(':scope > .cfg-grid',form);if(!form||!entry||!lineBox||!fields)return;
  dialog.classList.add('sr-purchase-invoice-dialog');q('section[role=dialog]',dialog)?.classList.add('sr-purchase-invoice-modal');
  if(!form.dataset.srPurchaseDecorated){
   form.dataset.srPurchaseDecorated='1';fields.classList.add('sr-purchase-fields');
   const details=d.createElement('section');details.className='sr-purchase-block sr-purchase-details';details.innerHTML=title('✎','بيانات الفاتورة');fields.parentNode.insertBefore(details,fields);details.appendChild(fields);
   const add=d.createElement('section');add.className='sr-purchase-block sr-purchase-add-block';add.innerHTML=title('＋','إضافة صنف كتاب');entry.parentNode.insertBefore(add,entry);add.appendChild(entry);
   const entryGrid=q('.cfg-grid',entry);if(entryGrid)entryGrid.classList.add('sr-purchase-book-entry');const addButton=q('[data-erp="purchase-line"]',entry);if(addButton)addButton.classList.add('sr-purchase-add-line');
   const lineSection=d.createElement('section');lineSection.className='sr-purchase-block sr-purchase-lines-block';lineSection.innerHTML=title('▤','أصناف الكتب');lineBox.parentNode.insertBefore(lineSection,lineBox);lineSection.appendChild(lineBox);
   const summary=d.createElement('section');summary.id='srPurchaseSummary';summary.className='sr-purchase-block sr-purchase-summary-card';
   const preview=d.createElement('section');preview.className='sr-purchase-block sr-purchase-preview';preview.innerHTML=title('◉','معاينة الفاتورة')+'<div id="srPurchasePaper" class="sr-purchase-paper"><div class="sr-purchase-paper-head"><div class="sr-purchase-paper-logo">▤</div><div><b>'+esc(data().settings?.schoolName||'نظام المدارس')+'</b><small>فاتورة مشتريات الكتب</small></div><div class="sr-purchase-paper-number">رقم الفاتورة<strong id="srPurchaseNumber">—</strong></div></div><div class="sr-purchase-paper-meta"><div><small>تاريخ الفاتورة</small><span id="srPurchaseDate">—</span></div><div><small>المورد</small><span id="srPurchaseSupplier">—</span></div><div><small>المخزن</small><span id="srPurchaseWarehouse">—</span></div><div><small>فصل الكتب</small><span id="srPurchaseClass">—</span></div></div><div id="srPurchaseLines" class="sr-purchase-paper-lines"></div><div id="srPurchaseTotal" class="sr-purchase-paper-total"><span>المجموع الكلي</span><strong>0.00</strong></div></div>';
   const layout=d.createElement('div');layout.className='sr-purchase-summary-layout';lineSection.after(layout);layout.append(summary,preview);
   const submit=q('[type=submit]',form);if(submit){const actions=d.createElement('div');actions.className='sr-purchase-actions';submit.parentNode.insertBefore(actions,submit);actions.appendChild(submit);}
   form.addEventListener('input',()=>render(dialog));form.addEventListener('change',()=>setTimeout(()=>render(dialog),0));
  }
  render(dialog);
 }
 function run(){const dialog=q('#erpDialog');if(dialog&&q('#erpPurchaseBooks',dialog))decorate(dialog);}
 const observer=new MutationObserver(run);function start(){run();observer.observe(d.body,{childList:true});}
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);
