(function(w,d){
  'use strict';
  if(w.SchoolStudentInvoiceTotalV43)return;
  w.SchoolStudentInvoiceTotalV43=true;
  const digits='٠١٢٣٤٥٦٧٨٩',persian='۰۱۲۳۴۵۶۷۸۹';
  const num=value=>{
    let raw=String(value==null?'':value).trim()
      .replace(/[٠-٩]/g,x=>String(digits.indexOf(x)))
      .replace(/[۰-۹]/g,x=>String(persian.indexOf(x)))
      .replace(/[٬,\s]/g,'').replace(/[^\d.\-]/g,'');
    const result=Number(raw);return Number.isFinite(result)?result:0;
  };
  const format=value=>(Math.round((Number(value)||0)*100)/100).toLocaleString('ar');
  function amountFor(item,form){
    const value=String(item.value||''),separator=value.indexOf('|'),type=separator<0?value:value.slice(0,separator),key=separator<0?'':value.slice(separator+1),row=item.closest('tr');
    if(type==='book'){const book=(w.db?.schoolBooks||[]).find(x=>String(x.id)===key);return num(w.SchoolErpCore?.bookPrice?.(w.db,book)??book?.price);}
    if(type==='uniform')return num((w.db?.schoolSupplies||[]).find(r=>String(r.id)===key)?.salePrice)*num(row?.querySelector('[data-uniform-qty710]')?.value);
    if(type==='transport')return num(form.querySelector('#erpTransportFee')?.value||d.getElementById('erpTransportFee')?.value);
    const own=row?.querySelector('[data-invoice-fee-amount]');
    if(own)return num(own.value);
    const keyed=form.querySelector('[data-invoice-fee-amount][data-fee-key="'+String(item.value||'').split('|')[1]+'"]');
    if(keyed)return num(keyed.value);
    // Never infer an amount from a table column: column 3 is now the subject.
    const definition=w.SchoolErpCore?.feeDefinition?.(w.db,key,form.querySelector('#erpClass')?.value);
    return num(definition?.amount);
  }
  function update(){
    const form=d.getElementById('erpForm');if(!form)return false;
    let total=0;(d.getElementById('erpInvoiceItems')||form).querySelectorAll('[data-invoice-item]:checked').forEach(item=>{total+=amountFor(item,form);});
    total=w.SchoolErp?.invoiceDraftSummary?.(form)?.net??Math.max(0,total-num(form.querySelector('#erpDiscount')?.value||d.getElementById('erpDiscount')?.value));
    const summary=d.getElementById('erpInvoiceTotal');if(summary)summary.textContent='الإجمالي المحدد: '+format(total);
    const cash=num(form.querySelector('#v40PaidCash')?.value||d.getElementById('v40PaidCash')?.value),bank=num(form.querySelector('#v40PaidBank')?.value||d.getElementById('v40PaidBank')?.value),paid=cash+bank,remaining=Math.max(0,total-paid);
    const paidBox=d.getElementById('v40PaidTotal'),totalBox=d.getElementById('v40Total'),remainBox=d.getElementById('v40Remain'),error=d.getElementById('v40PaidError');
    if(totalBox)totalBox.textContent=format(total);if(paidBox)paidBox.textContent=format(paid);if(remainBox)remainBox.textContent=format(remaining);if(error)error.textContent=paid>total?'المبلغ المدفوع لا يمكن أن يتجاوز إجمالي الفاتورة.':'';
    return true;
  }
  let timer=0;function schedule(target){if(!target?.closest?.('#erpForm')&&!d.getElementById('erpForm'))return;clearTimeout(timer);timer=w.setTimeout(update,0);}
  d.addEventListener('input',e=>schedule(e.target),true);d.addEventListener('change',e=>schedule(e.target),true);d.addEventListener('click',e=>schedule(e.target),true);
  new MutationObserver(records=>{if(records.some(x=>[...x.addedNodes].some(n=>n.nodeType===1&&(n.id==='erpForm'||n.querySelector?.('#erpForm,[data-invoice-item],[data-invoice-fee-amount]')))))schedule(d.getElementById('erpForm'));}).observe(d.body,{childList:true,subtree:true});
  w.SchoolStudentInvoiceTotalV43={update};
})(window,document);