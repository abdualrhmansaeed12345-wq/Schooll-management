(function(w,d){
  'use strict';
  if(w.SchoolUnifiedStudentInvoiceV47)return;
  const num=value=>{
    const arabic='٠١٢٣٤٥٦٧٨٩',persian='۰۱۲۳۴۵۶۷۸۹';
    const raw=String(value==null?'':value).replace(/[٠-٩]/g,x=>String(arabic.indexOf(x))).replace(/[۰-۹]/g,x=>String(persian.indexOf(x))).replace(/[٬,\s]/g,'').replace(/[^\d.\-]/g,'');
    const n=Number(raw);return Number.isFinite(n)?n:0;
  };
  const data=()=>w.db||{}, rows=key=>Array.isArray(data()[key])?data()[key]:[];
  const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
  const price=row=>{
    if(!row)return 0;
    for(const key of ['amount','fee','monthlyFee','defaultAmount','unitPrice','value','price','cost']){
      const n=num(row[key]);if(n>0)return n;
    }
    return 0;
  };
  const find=(key,id)=>rows(key).find(row=>same(row.id,id));
  const form=()=>d.getElementById('erpForm');
  const definition=(key,classId)=>w.SchoolErpCore?.feeDefinition?.(data(),key,classId)||find('feePlans',key)||find('feeRangePlans',key);
  function routeAmount(current){
    const route=find('routes',current.querySelector('#erpTransportRoute')?.value);
    const studentId=current.querySelector('#erpStudent')?.value;
    const assignment=w.SchoolErpCore?.currentTransportAssignment?.(data(),studentId)||rows('transportAssignments').find(x=>same(x.studentId,studentId)&&x.active!==false);
    return price(route)||price(assignment);
  }
  function defaults(current){
    if(!current)return;
    const classId=current.querySelector('#erpClass')?.value||'';
    current.querySelectorAll('[data-invoice-fee-amount]').forEach(input=>{
      if(d.activeElement===input||String(input.value).trim()!=='')return;
      const n=price(definition(input.dataset.feeKey,classId));
      if(n>0){input.value=String(n);input.dataset.invoiceDefaultAmount='1';}
    });
    const transport=current.querySelector('#erpTransportEnabled');
    const fee=current.querySelector('#erpTransportFee');
    if(transport?.checked&&fee&&d.activeElement!==fee&&num(fee.value)<=0){
      const n=routeAmount(current);
      if(n>0){fee.value=String(n);fee.dataset.invoiceDefaultAmount='1';}
    }
  }
  function feeAmount(input,current){
    const [type,key]=String(input.value||'').split('|');
    if(type==='uniform')return num(find('schoolSupplies',key)?.salePrice)*num(input.closest('tr')?.querySelector('[data-uniform-qty710]')?.value);
    if(type==='transport')return num(current.querySelector('#erpTransportFee')?.value);
    if(type==='book'){
      const book=find('schoolBooks',key);
      return price(w.SchoolErpCore?.bookPrice?{amount:w.SchoolErpCore.bookPrice(data(),book)}:book);
    }
    const editor=input.closest('tr')?.querySelector('[data-invoice-fee-amount]')||current.querySelector('[data-invoice-fee-amount][data-fee-key="'+key+'"]');
    return editor?num(editor.value):price(definition(key,current.querySelector('#erpClass')?.value));
  }
  function update(){
    const current=form();if(!current)return false;
    defaults(current);
    let total=0;
    current.querySelectorAll('[data-invoice-item]:checked').forEach(input=>{total+=feeAmount(input,current);});
    total=w.SchoolErp?.invoiceDraftSummary?.(current)?.net??Math.max(0,total-num(current.querySelector('#erpDiscount')?.value));
    const currency=data().settings?.currencyName||data().settings?.currency||data().settings?.baseCurrency||'';
    const summary=d.getElementById('erpInvoiceTotal');
    if(summary)summary.textContent='الإجمالي المحدد: '+Math.round(total*100)/100+(currency?' '+currency:'');
    const totalBox=d.getElementById('v40Total'),cash=num(d.getElementById('v40PaidCash')?.value),bank=num(d.getElementById('v40PaidBank')?.value),paid=cash+bank;
    if(totalBox)totalBox.textContent=String(Math.round(total*100)/100);
    const paidBox=d.getElementById('v40PaidTotal'),remaining=d.getElementById('v40Remain'),error=d.getElementById('v40PaidError');
    if(paidBox)paidBox.textContent=String(Math.round(paid*100)/100);
    if(remaining)remaining.textContent=String(Math.round(Math.max(0,total-paid)*100)/100);
    if(error)error.textContent=paid>total?'المبلغ المدفوع لا يمكن أن يتجاوز إجمالي الفاتورة.':'';
    return total;
  }
  function selectedZero(current){
    const zero=[];
    current.querySelectorAll('[data-invoice-item]:checked').forEach(input=>{
      if(feeAmount(input,current)<=0)zero.push(input.closest('tr')?.children?.[1]?.textContent?.trim()||'بند رسوم');
    });
    return zero;
  }
  function bind(current){
    if(!current||current.dataset.unifiedInvoiceV47)return;
    current.dataset.unifiedInvoiceV47='1';
    defaults(current);update();
    current.addEventListener('submit',event=>{
      defaults(current);
      const missing=selectedZero(current);
      if(missing.length){event.preventDefault();event.stopImmediatePropagation();w.toast?.('أدخل مبلغاً أكبر من صفر للبند: '+missing.join('، '));}
    },true);
  }
  let timer=0;
  function schedule(target){
    if(!target?.closest?.('#erpForm'))return;
    if(target.matches?.('[data-invoice-fee-amount]'))target.dataset.invoiceDefaultAmount='0';
    clearTimeout(timer);timer=w.setTimeout(()=>{bind(form());update();},0);
  }
  d.addEventListener('input',event=>schedule(event.target),true);
  d.addEventListener('change',event=>schedule(event.target),true);
  d.addEventListener('click',event=>schedule(event.target),true);
  // A summary update changes a text node that this observer can see.  Do not
  // initialize the same form again, otherwise it loops and freezes the dialog.
  let attachedForm=null;
  const attach=()=>{
    const current=form();
    if(!current||current===attachedForm)return;
    attachedForm=current;
    bind(current);update();
  };
  if(d.body&&w.MutationObserver)new w.MutationObserver(attach).observe(d.body,{childList:true,subtree:true});
  const original=w.SchoolErp?.invoiceForm;
  if(typeof original==='function'&&!original.__unifiedStudentInvoiceV47){
    const open=function(id){const result=original.call(this,id==null?'':id);w.setTimeout(attach,0);return result;};
    open.__unifiedStudentInvoiceV47=true;w.SchoolErp.invoiceForm=open;
    w.openStudentInvoice=open;
    w.SchoolStudentInvoice={open,update};
  }
  w.SchoolUnifiedStudentInvoiceV47={price,defaults,update,open:id=>w.SchoolErp?.invoiceForm?.(id==null?'':id)};
})(window,document);
