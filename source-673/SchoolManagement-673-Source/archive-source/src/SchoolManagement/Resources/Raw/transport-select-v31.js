(function(w,d){
  'use strict';
  const q=s=>d.querySelector(s);
  function refresh(){
    const input=q('#erpTransportEnabled'),box=q('.erp-transport-box');if(!input||!box||box.hasAttribute('data-transport-compact502'))return;
    const label=input.closest('label')||input.parentElement;if(label&&!label.querySelector('[data-v31-transport-select]')){
      const b=d.createElement('button');b.type='button';b.className='v31-transport-select';b.dataset.v31TransportSelect='1';b.textContent=input.checked?'رسوم النقل محددة':'تحديد رسوم النقل';b.addEventListener('click',()=>{input.checked=true;input.dispatchEvent(new Event('change',{bubbles:true}));});label.appendChild(b);
    }
    const button=label?.querySelector('[data-v31-transport-select]');if(button)button.textContent=input.checked?'رسوم النقل محددة':'تحديد رسوم النقل';
    const route=q('#erpTransportRoute'),fee=q('#erpTransportFee');if(route&&fee&&route.value&&!Number(fee.value)){const r=(w.db?.routes||[]).find(x=>String(x.id)===String(route.value));const value=r?.fee??r?.amount??r?.monthlyFee??r?.price;if(value!=null){fee.value=value;fee.dispatchEvent(new Event('input',{bubbles:true}));}}
    const items=q('#erpInvoiceItems');if(items){items.querySelectorAll('tbody tr').forEach(row=>{if(!/رسوم النقل/.test(row.textContent||''))return;row.classList.add('v31-transport-row');if(!row.querySelector('[data-v31-transport-row-select]')){const cell=row.querySelector('td');if(cell){const b=d.createElement('button');b.type='button';b.className='v31-transport-row-select';b.dataset.v31TransportRowSelect='1';b.textContent=input.checked?'محدد':'تحديد';b.addEventListener('click',()=>{input.checked=true;input.dispatchEvent(new Event('change',{bubbles:true}));});cell.appendChild(b);}}});}
  }
  d.addEventListener('click',e=>{if(e.target.closest('[data-v31-transport-row-select]'))e.preventDefault();});
  const observer=new MutationObserver(refresh);observer.observe(d.body,{childList:true});
  [0,150,500,1200].forEach(ms=>setTimeout(refresh,ms));
  w.SchoolTransportSelectV31={refresh};
})(window,document);
