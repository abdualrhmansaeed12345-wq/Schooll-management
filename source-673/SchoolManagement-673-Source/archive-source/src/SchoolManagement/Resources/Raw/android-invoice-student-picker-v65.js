(function(w,d){
'use strict';
if(w.SchoolInvoiceStudentPickerV65)return;
const text=v=>String(v==null?'':v),esc=v=>text(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let activePicker=null;
function closePicker(){if(activePicker){activePicker.remove();activePicker=null;}d.body?.classList.remove('v65-student-picker-open');}
function selectedLabel(select){const option=select?.options?.[select.selectedIndex];return text(option?.textContent).trim()||'اختر الطالب';}
function choices(select){return Array.from(select?.options||[]).filter(option=>text(option.value));}
function refresh(select,button){const available=choices(select),label=selectedLabel(select);button.disabled=available.length===0;button.querySelector('strong').textContent=select.value?label:(available.length?'اختر الطالب':'اختر الفصل أولاً');button.querySelector('small').textContent=available.length?(select.value?'اضغط لتغيير الطالب':'قائمة طلاب الفصل المحدد'):'لن تظهر القائمة إلا بعد اختيار الفصل';}
function openPicker(select,button){
 closePicker();
 const rows=choices(select);
 if(!rows.length){w.toast?.('اختر الفصل أولاً لتظهر قائمة طلابه.');return;}
 const mask=d.createElement('div');mask.id='invoiceStudentPicker';mask.className='v65-student-picker';mask.dataset.invoicePicker='1';
 mask.innerHTML='<section role="dialog" aria-modal="true" aria-label="اختيار الطالب"><header><div><small>فاتورة الطالب</small><h2>اختر الطالب</h2></div><button type="button" data-v65-close aria-label="إغلاق">×</button></header><label class="v65-search"><span>⌕</span><input type="search" autocomplete="off" placeholder="ابحث باسم الطالب أو رقمه"></label><div class="v65-picker-list"></div><footer><button type="button" data-v65-close>إلغاء</button></footer></section>';
 const list=mask.querySelector('.v65-picker-list'),search=mask.querySelector('input');
 const render=()=>{const needle=text(search.value).trim().toLocaleLowerCase('ar'),visible=rows.filter(option=>text(option.textContent).toLocaleLowerCase('ar').includes(needle));list.innerHTML=visible.length?visible.map(option=>'<button type="button" data-v65-student="'+esc(option.value)+'" class="'+(text(option.value)===text(select.value)?'is-selected':'')+'"><span>'+esc(text(option.textContent).trim())+'</span><em>'+((text(option.value)===text(select.value))?'مختار':'اختيار')+'</em></button>').join(''):'<p>لا يوجد طالب مطابق للبحث.</p>';};
 render();d.body.appendChild(mask);activePicker=mask;d.body.classList.add('v65-student-picker-open');
 w.setTimeout?.(()=>search.focus(),0);
 search.addEventListener('input',render);
 mask.addEventListener('click',event=>{
   if(event.target===mask||event.target.closest('[data-v65-close]')){event.preventDefault();closePicker();return;}
   const item=event.target.closest('[data-v65-student]');if(!item)return;
   event.preventDefault();select.value=item.dataset.v65Student;select.dispatchEvent(new Event('change',{bubbles:true}));select.blur?.();refresh(select,button);closePicker();
 });
}
function enhance(form){
 const select=form?.querySelector?.('#erpStudent');if(!select||select.dataset.v65StudentPicker)return;
 select.dataset.v65StudentPicker='1';select.classList.add('v65-hidden-student-select');
 const field=select.closest('label')||select.parentElement;
 const box=d.createElement('div');box.className='v65-student-picker-field';
 box.innerHTML='<button type="button" class="v65-student-open"><span>الطالب</span><strong>اختر الطالب</strong><small>اختر الفصل أولاً</small><i>⌄</i></button>';
 field.appendChild(box);
 const button=box.querySelector('button'),refreshButton=()=>refresh(select,button);
 button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();openPicker(select,button);});
 select.addEventListener('change',refreshButton);
 new MutationObserver(refreshButton).observe(select,{childList:true,subtree:true});
 refreshButton();
}
function attach(){const form=d.querySelector('#erpDialog #erpForm');if(form)enhance(form);if(activePicker&&!d.getElementById('erpDialog'))closePicker();}
function install(){if(d.body)new MutationObserver(attach).observe(d.body,{childList:true,subtree:true});attach();}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install);else install();
w.SchoolInvoiceStudentPickerV65={attach,close:closePicker};
})(window,document);