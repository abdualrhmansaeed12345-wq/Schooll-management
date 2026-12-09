/* Exam dates remain editable even on weekly/official holidays; show a warning instead of blocking save. */
(function(w,d){'use strict';if(w.SchoolExamHoliday250)return;let queued=false;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function holiday(day){try{return w.SchoolHolidayV57?.forDate?.(day)||null;}catch{return null;}}
function grids(){for(const th of d.querySelectorAll('.exam-grid-page thead th')){const small=th.querySelector('small');if(!small||th.dataset.holiday250)continue;const day=small.textContent.trim(),h=holiday(day);th.dataset.holiday250='1';if(h){th.classList.add('exam-holiday250');small.insertAdjacentHTML('afterend','<em class="exam-holiday-label250">'+esc(h.title||'إجازة / عطلة')+'</em>');}}}
function modal(){const form=d.getElementById('egForm'),input=form?.elements?.namedItem('date');if(!form||!input)return;let note=d.getElementById('egHoliday250');if(!note){note=d.createElement('p');note.id='egHoliday250';note.className='sw-muted exam-holiday-note250';input.closest('label')?.after(note);input.addEventListener('change',()=>update(input,note));}update(input,note);}
function update(input,note){const day=input.value,h=holiday(day),weekday=day?/^\d{4}-\d{2}-\d{2}$/.test(day)?new Date(day+'T12:00:00').toLocaleDateString('ar-YE',{weekday:'long'}):'':'';if(!day){note.textContent='';return;}note.classList.toggle('is-holiday',!!h);note.textContent='اليوم: '+weekday+(h?' — '+(h.title||'عطلة')+'. يمكنك حفظ الموعد أو اختيار تاريخ آخر.':' — يوم متاح حسب التقويم الحالي.');}
function refresh(){queued=false;grids();modal();}
function schedule(){if(!queued){queued=true;setTimeout(refresh,80);}}
function install(){refresh();new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true});}
w.SchoolExamHoliday250={refresh};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
