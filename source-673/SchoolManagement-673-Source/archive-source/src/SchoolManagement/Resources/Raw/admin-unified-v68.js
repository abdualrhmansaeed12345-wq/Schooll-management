(function(w,d){
'use strict';
if(w.AdminUnifiedV68)return;
const D=()=>w.db||{},U=()=>w.currentUser||{};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const same=(a,b)=>String(a??'')===String(b??'');
const toast=m=>w.toast?w.toast(m):alert(m);
const admin=()=>!!w.SchoolWorkspaceCore?.admin?.(U());
function save(reason){w.__schoolFinanceTotalsCache=null;return w.saveDb?.(reason);}
function rowOf(el){return el.closest('tr');}
function hostOf(el){return el.closest('.sw-card,.erp-panel,.sw-page,#sfPage,.v1393t-report-card')||el.closest('table')?.parentElement||d.getElementById('content');}
function ensureCheck(row,kind,id){
 if(!row||row.querySelector('[data-v68-check]'))return;
 row.dataset.v68Kind=kind;row.dataset.v68Id=id;
 const first=row.children[0]||row.insertCell(0);
 first.insertAdjacentHTML('afterbegin','<label class="v68-row-check"><input type="checkbox" data-v68-check="'+kind+'" value="'+esc(id)+'"> تحديد</label> ');
}
function checked(kind,scope){return Array.from(scope.querySelectorAll('[data-v68-check="'+kind+'"]:checked')).map(x=>x.value).filter(Boolean);}
function toolbar(host,kind,label){
 if(!host||host.querySelector('[data-v68-toolbar="'+kind+'"]'))return;
 host.insertAdjacentHTML('afterbegin','<div class="v68-bulkbar" data-v68-toolbar="'+kind+'"><div><b>'+esc(label)+'</b><small>حدد سجلاً أو كل السجلات المعروضة ثم نفّذ الإجراء.</small></div><button type="button" data-v68-select-all="'+kind+'">تحديد الكل</button><button type="button" data-v68-edit-one="'+kind+'">تعديل المحدد</button><button type="button" class="danger" data-v68-delete-selected="'+kind+'">حذف المحدد</button><button type="button" class="danger" data-v68-delete-visible="'+kind+'">حذف الكل</button></div>');
}
function decorateFinancial(){if(w.SchoolOperationsRepair)return;
 d.querySelectorAll('[data-sf="delete-final"][data-id],[data-sf="cancel"][data-id],[data-sf="voucher-edit"][data-id]').forEach(b=>{
  const row=rowOf(b),id=b.dataset.id;if(!row||!id)return;ensureCheck(row,'voucher',id);toolbar(hostOf(row),'voucher','عمليات السندات المالية');
 });
 d.querySelectorAll('[data-erp="delete-invoice-final"][data-id],[data-erp="cancel-invoice"][data-id],[data-erp="invoice-edit"][data-id]').forEach(b=>{
  const row=rowOf(b),id=b.dataset.id;if(!row||!id)return;ensureCheck(row,'invoice',id);toolbar(hostOf(row),'invoice','عمليات الفواتير');
  const actions=row.querySelector('.sd-row-actions,td:last-child');
  if(actions&&!row.querySelector('[data-erp="invoice-edit"]')&&w.SchoolWorkspaceCore?.admin?.(U()))actions.insertAdjacentHTML('afterbegin','<button type="button" data-erp="invoice-edit" data-id="'+esc(id)+'">✎ تعديل</button>');
 });
}
function clickExisting(kind,id,action){
 const attr=kind==='voucher'?'data-sf':'data-erp',edit=kind==='voucher'?'voucher-edit':'invoice-edit';
 const selector='['+attr+'="'+(action==='edit'?edit:(kind==='voucher'?'delete-final':'delete-invoice-final'))+'"][data-id="'+CSS.escape(id)+'"]';
 const b=d.querySelector(selector); if(b){b.click();return true;} return false;
}
function deleteIds(kind,ids){
 if(!ids.length)return toast('حدد عملية واحدة على الأقل.');
 if(!w.confirm('سيتم حذف '+ids.length+' عملية محددة بعد عكس أثرها المالي إن وجد. هل تريد المتابعة؟'))return;
 if(!w.confirm('تأكيد أخير للحذف النهائي. يفضل وجود نسخة احتياطية قبل المتابعة.'))return;
 const errors=[];
 ids.forEach(id=>{try{if(kind==='voucher')w.SchoolFinanceCore?.deleteVoucher?.(D(),U(),id);else w.SchoolErpCore?.deleteInvoice?.(D(),U(),id);}catch(e){errors.push(id+': '+(e.message||e));}});
 save(kind==='voucher'?'حذف سندات مالية محددة':'حذف فواتير محددة');
 toast(errors.length?'تم حذف الممكن وتعذر: '+errors.join(' | '):'تم الحذف وتحديث الحسابات.');
 setTimeout(()=>{if(kind==='voucher')w.SchoolFinance?.show?.();else w.SchoolErp?.show?.('invoices')||w.go?.('invoices');},250);
}
function decorateReports(){
 d.querySelectorAll('.v62-dash').forEach(x=>x.remove());
 d.querySelectorAll('.v55-report-result table,.v1393t-report-card table').forEach(t=>t.closest('.v68-table-wrap')||t.parentElement?.classList.add('v68-table-wrap'));
 d.querySelectorAll('.v55-analysis,.v1393t-report-kpis').forEach(x=>x.classList.add('v68-report-block'));
}

function decorateSettings(){d.querySelectorAll('.v60-settings-nav,.cfg-tabs').forEach(nav=>nav.classList.add('repair-settings-tabs'));}
function decorateTeacher(){
 const root=d.getElementById('schoolPortal'); if(!root||!/teacher/.test(String(root.className+' '+root.dataset.ptRole+' '+d.body.className)))return;
 const tabs=root.querySelector('#ptUserTabs .pt-tabs-grid'); if(tabs){tabs.style.display='grid';tabs.style.overflow='visible';}
}
function run(){decorateFinancial();decorateReports();decorateSettings();decorateTeacher();}
d.addEventListener('click',e=>{
 const sel=e.target.closest('[data-v68-select-all]');if(sel){const host=hostOf(sel),kind=sel.dataset.v68SelectAll,boxes=host.querySelectorAll('[data-v68-check="'+kind+'"]');const all=Array.from(boxes).every(x=>x.checked);boxes.forEach(x=>x.checked=!all);return;}
 const edit=e.target.closest('[data-v68-edit-one]');if(edit){const host=hostOf(edit),kind=edit.dataset.v68EditOne,ids=checked(kind,host);if(ids.length!==1)return toast('حدد سجلاً واحداً فقط للتعديل.');if(!clickExisting(kind,ids[0],'edit'))toast('لم أجد زر تعديل لهذا السجل أو السجل غير قابل للتعديل.');return;}
 const del=e.target.closest('[data-v68-delete-selected]');if(del){const host=hostOf(del),kind=del.dataset.v68DeleteSelected;deleteIds(kind,checked(kind,host));return;}
 const all=e.target.closest('[data-v68-delete-visible]');if(all){const host=hostOf(all),kind=all.dataset.v68DeleteVisible,ids=Array.from(host.querySelectorAll('[data-v68-check="'+kind+'"]')).map(x=>x.value).filter(Boolean);deleteIds(kind,ids);return;}
 const settings=e.target.closest('[data-v68-open-settings]');if(settings){w.SchoolV60?.showSettings?.('policies')||w.SchoolExperience?.show?.('v60Settings')||w.go?.('v60Settings');return;}
},true);
let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;observer.disconnect();try{run();}finally{observer.observe(d.documentElement,{childList:true,subtree:true});}});});observer.observe(d.documentElement,{childList:true,subtree:true});
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',run,{once:true});else run();
w.AdminUnifiedV68={run,deleteIds};
})(window,document);
