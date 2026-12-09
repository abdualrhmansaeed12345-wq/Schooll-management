(function(w,d){'use strict';if(w.SchoolUi255)return;
let scheduled=false;
const sortableTitle=/الفصول والشعب|تقييم أداء|طلبات الإجازة|إجازات الموظفين|الإجازات الرسمية|مقابلات أولياء الأمور|تعريف الموردين|الكتب المدرسية والمخازن|فروع المدرسة/;
const collator=new Intl.Collator('ar',{numeric:true,sensitivity:'base'});
function modals(){
 for(const overlay of d.querySelectorAll('.sw-dialog,.sp-dialog-mask,.se-modal-mask,#modalRoot')){
  const shell=overlay.matches('#modalRoot')?overlay.querySelector('.modal'):overlay.querySelector('section[role="dialog"],.sp-dialog,.se-modal,section');
  if(!shell||shell.dataset.schoolClose255==='1')continue;
  shell.dataset.schoolClose255='1';shell.classList.add('school-modal-shell255');
  let close=[...shell.querySelectorAll('button,[role="button"]')].find(x=>x.matches('[data-erp="close"],[data-sn-close],.sd-password-dialog-close,.modal-close,[aria-label*="إغلاق"],[aria-label*="اغلاق"]')||/^(إغلاق|اغلاق|×|✕|✖)$/.test(String(x.textContent||'').trim()));
  if(close&&close.classList.contains('sd-password-dialog-close'))continue;
  if(!close){close=d.createElement('button');close.type='button';close.setAttribute('aria-label','إغلاق النافذة');close.addEventListener('click',()=>{if(overlay.id==='modalRoot'){w.closeModal?.();return;}overlay.remove();});shell.prepend(close);}
  close.textContent='×';close.classList.add('school-modal-close255');
 }
}
function sortable(){
 const title=String(d.getElementById('headerTitle')?.textContent||'');
 if(!sortableTitle.test(title))return;
 for(const table of d.querySelectorAll('#content table')){
  const body=table.tBodies?.[0],heads=table.tHead?.rows?.[0]?.cells;
  if(!body||!heads||body.rows.length<2)continue;
  [...heads].forEach((th,index)=>{if(index===heads.length-1&&/إجراء|عمليات|الإجراء/.test(th.textContent))return;if(th.dataset.sort255)return;th.dataset.sort255=String(index);th.tabIndex=0;th.setAttribute('role','button');th.setAttribute('aria-sort','none');th.title='ترتيب تصاعدي أو تنازلي';th.classList.add('school-sort255');});
 }
}
function refresh(){scheduled=false;modals();sortable();}
function schedule(){if(scheduled)return;scheduled=true;w.setTimeout(refresh,70);}
d.addEventListener('click',e=>{const th=e.target.closest('th[data-sort255]');if(!th)return;const table=th.closest('table'),body=table?.tBodies?.[0];if(!body)return;const index=Number(th.dataset.sort255),direction=th.dataset.sortDirection255==='asc'?'desc':'asc',rows=[...body.rows];rows.sort((a,b)=>{const x=a.cells[index]?.textContent?.trim()||'',y=b.cells[index]?.textContent?.trim()||'';return(direction==='asc'?1:-1)*collator.compare(x,y);});body.replaceChildren(...rows);table.querySelectorAll('th[data-sort255]').forEach(x=>{x.dataset.sortDirection255=x===th?direction:'';x.setAttribute('aria-sort',x===th?(direction==='asc'?'ascending':'descending'):'none');x.querySelector('.school-sort-arrow255')?.remove();});const mark=d.createElement('span');mark.className='school-sort-arrow255';mark.textContent=direction==='asc'?'↑':'↓';th.appendChild(mark);});
d.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('th[data-sort255]')){e.preventDefault();e.target.click();}});
function install(){refresh();new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true});}
w.SchoolUi255={refresh};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);