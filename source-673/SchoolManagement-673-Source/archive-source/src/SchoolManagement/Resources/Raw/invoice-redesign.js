(function(w,d){
 'use strict';
 if(w.__schoolInvoiceRedesignLoaded)return;
 w.__schoolInvoiceRedesignLoaded=true;
 const q=(s,r=d)=>r?.querySelector(s),qa=(s,r=d)=>[...(r?.querySelectorAll(s)||[])];
 const data=()=>w.db||{};
 const find=(key,id)=>(Array.isArray(data()[key])?data()[key]:[]).find(x=>String(x.id)===String(id))||{};
 const currency=()=>w.SchoolErpCore?.currencyLabel?.(data())||data().settings?.currencyName||data().settings?.baseCurrency||'';
 const digits='٠١٢٣٤٥٦٧٨٩',persian='۰۱۲۳۴۵۶۷۸۹';
 const number=value=>{
  const raw=String(value??'').replace(/[٠-٩]/g,char=>String(digits.indexOf(char))).replace(/[۰-۹]/g,char=>String(persian.indexOf(char))).replace(/[٬,\s]/g,'').replace(/[^\d.\-]/g,'');
  const parsed=Number(raw);return Number.isFinite(parsed)?parsed:0;
 };
 const money=value=>number(value).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const selectedText=id=>q('#'+id)?.selectedOptions?.[0]?.textContent?.trim()||'—';
 function selectedItems(form){
   return qa('#erpInvoiceItems [data-invoice-item]:checked',form).map(input=>{
    const [type,id]=String(input.value||'').split('|'),classId=q('#erpClass',form)?.value||'';
    if(type==='transport'){
     const route=find('routes',q('#erpTransportRoute',form)?.value);
     return {type,id,name:route.name||route.title||'رسوم النقل',amount:number(q('#erpTransportFee',form)?.value)};
    }
    const row=type==='book'?find('schoolBooks',id):(w.SchoolErpCore?.feeDefinition?.(data(),id,classId)||find('feePlans',id));
    if(type==='book')return {type,id,name:row.name||'كتاب',amount:number(w.SchoolErpCore?.bookPrice?.(data(),row)??row.price)};
    const typed=q('[data-invoice-fee-amount]',input.closest('tr'))||q('[data-invoice-fee-amount][data-fee-key="'+String(id).replace(/"/g,'\\"')+'"]',form);
    const entered=number(typed?.value);
    return {type,id,name:row.name||'بند رسوم',amount:entered||number(row.amount)};
   });
 }
 function totals(form){
  const draft=w.SchoolErp?.invoiceDraftSummary?.(form);if(draft)return draft;
  const items=selectedItems(form),gross=items.reduce((sum,item)=>sum+item.amount,0),discount=Math.max(0,number(q('#erpDiscount',form)?.value)),net=Math.max(0,gross-discount),paid=Math.max(0,number(q('#v40PaidCash',form)?.value)+number(q('#v40PaidBank',form)?.value));
  return {items,gross,discount,net,paid,remaining:Math.max(0,net-paid),currency:currency()};
 }
 function blockTitle(icon,title){return '<div class="sr-invoice-block-title"><span aria-hidden="true">'+icon+'</span><strong>'+title+'</strong></div>';}
 function row(label,value,klass){return '<div class="sr-invoice-summary-row '+(klass||'')+'"><span>'+label+'</span><strong><span data-sr-amount>'+money(value)+'</span> <small data-sr-currency>'+safe(currency())+'</small></strong></div>';}
 const setText=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value;};
 function render(dialog){
  const form=q('#erpForm',dialog);if(!form)return;
  const t=totals(form),student=selectedText('erpStudent'),className=selectedText('erpClass'),term=selectedText('erpTerm'),number=q('#erpNumber',form)?.value||'—',date=q('#erpDate',form)?.value||'—';
  const summary=q('#srInvoiceSummary',form);if(summary){if(!q('[data-sr-amount]',summary))summary.innerHTML=blockTitle('▤','ملخص المبلغ')+'<div class="sr-invoice-summary-rows">'+row('إجمالي الرسوم',t.gross)+row('إجمالي الخصومات',t.discount,'is-discount')+row('المبلغ بعد الخصم',t.net,'is-total')+row('المدفوع عند الإصدار',t.paid,'is-paid')+row('المبلغ المتبقي',t.remaining,'is-remaining')+'</div>';const values=[t.gross,t.discount,t.net,t.paid,t.remaining];qa('[data-sr-amount]',summary).forEach((node,index)=>setText(node,money(values[index])));qa('[data-sr-currency]',summary).forEach(node=>setText(node,t.currency));}
  const paper=q('#srInvoicePaper',form);if(!paper)return;
  setText(q('#srPaperNumber',paper),number);setText(q('#srPaperDate',paper),date);setText(q('#srPaperStudent',paper),student);setText(q('#srPaperClass',paper),className);setText(q('#srPaperTerm',paper),term);
  const lines=q('#srPaperLines',paper);if(lines){const key=JSON.stringify([t.items.map(item=>[item.name,item.amount]),t.currency]);if(lines.dataset.srLines!==key){lines.dataset.srLines=key;lines.innerHTML=t.items.length?t.items.map((item,index)=>'<div class="sr-invoice-paper-line"><small>'+(index+1)+'</small><span>'+safe(item.name)+'</span><strong>'+money(item.amount)+' '+safe(t.currency)+'</strong></div>').join(''):'<div class="sr-invoice-paper-empty">حدد بنود الرسوم لتظهر المعاينة هنا.</div>';}}
  setText(q('#srPaperTotal strong',paper),money(t.net)+' '+t.currency);
 }
 function decorateCreate(dialog){
  const form=q('#erpForm',dialog),items=q('#erpInvoiceItems',form),fields=q('.cfg-grid',form);if(!form||!items||!fields)return;
  dialog.classList.add('sr-student-invoice-dialog');const section=q('section[role=dialog]',dialog);section?.classList.add('sr-student-invoice-modal');
  // The body MutationObserver also sees the DOM writes made by render().  Never
  // render again from the observer once this exact form has been decorated;
  // input/change listeners below remain responsible for live recalculation.
  if(form.dataset.srInvoiceDecorated)return;
  if(!form.dataset.srInvoiceDecorated){
   form.dataset.srInvoiceDecorated='1';fields.classList.add('sr-invoice-fields');
   const details=d.createElement('section');details.className='sr-invoice-block sr-invoice-details-block';details.innerHTML=blockTitle('✎','بيانات الفاتورة');fields.parentNode.insertBefore(details,fields);details.appendChild(fields);
   const help=qa(':scope>p',form).find(p=>!p.id);if(help)help.classList.add('sr-invoice-help');
   const itemBlock=d.createElement('section');itemBlock.className='sr-invoice-block sr-invoice-items-block';itemBlock.innerHTML=blockTitle('▤','تفاصيل الرسوم');items.parentNode.insertBefore(itemBlock,items);itemBlock.appendChild(items);
   const summary=d.createElement('section');summary.id='srInvoiceSummary';summary.className='sr-invoice-block sr-invoice-summary-card';const preview=d.createElement('section');preview.className='sr-invoice-block sr-invoice-preview';preview.innerHTML=blockTitle('▣','معاينة الفاتورة')+'<div id="srInvoicePaper" class="sr-invoice-paper"><div class="sr-invoice-paper-head"><div class="sr-invoice-paper-logo">▤</div><div><b>'+safe(data().settings?.schoolName||'نظام إدارة المدارس المتكامل')+'</b><small>فاتورة الرسوم الطلابية</small></div><div class="sr-invoice-paper-number">رقم الفاتورة<strong id="srPaperNumber">—</strong></div></div><div class="sr-invoice-paper-meta"><div><small>التاريخ</small><span id="srPaperDate">—</span></div><div><small>الطالب</small><span id="srPaperStudent">—</span></div><div><small>الفصل</small><span id="srPaperClass">—</span></div><div><small>الفصل الدراسي</small><span id="srPaperTerm">—</span></div></div><div id="srPaperLines" class="sr-invoice-paper-lines"></div><div id="srPaperTotal" class="sr-invoice-paper-total"><span>المبلغ المستحق</span><strong>0.00</strong></div></div>';
   const layout=d.createElement('div');layout.className='sr-invoice-summary-layout';itemBlock.after(layout);layout.append(summary,preview);
   const oldTotal=q('#erpInvoiceTotal',form);oldTotal?.classList.add('sr-invoice-total-legacy');
   const submit=q('[type=submit]',form);if(submit){submit.classList.add('sr-invoice-submit');const actions=d.createElement('div');actions.className='sr-invoice-actions';submit.parentNode.insertBefore(actions,submit);actions.appendChild(submit);}
   let pending=false;const schedule=()=>{if(pending)return;pending=true;const run=()=>{pending=false;if(form.isConnected)render(dialog);};if(w.requestAnimationFrame)w.requestAnimationFrame(run);else w.setTimeout(run,0);};
   form.addEventListener('input',schedule);form.addEventListener('change',schedule);
   new MutationObserver(schedule).observe(items,{childList:true});
  }
  render(dialog);
 }
 function decorateView(dialog){
  const form=q('#erpForm',dialog);if(!form||q('#erpInvoiceItems',form))return;
  const heading=q('header',dialog);if(!heading)return;
  dialog.classList.add('sr-invoice-view-dialog');q('section[role=dialog]',dialog)?.classList.add('sr-invoice-view-modal');
 }
 function decoratePage(){const root=q('#sdInvoiceList');if(root){q('.erp-page')?.classList.add('sr-student-invoices-page');}}
 function run(){decoratePage();const dialog=q('#erpDialog');if(!dialog)return;if(q('#erpInvoiceItems',dialog))decorateCreate(dialog);else decorateView(dialog);}
 const observer=new MutationObserver(run);
 function start(){run();observer.observe(d.body,{childList:true});}
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);
