/* Attendance bulk tools for release 250; uses the existing attendance controller and permissions. */
(function(w,d){'use strict';if(w.SchoolAttendanceTools250)return;let queued=false,busy=false;
function host(){return d.getElementById('atWorkspace');}
function message(text){const p=d.getElementById('atMessage');if(p)p.textContent=text;w.SchoolPortal?.notify?.(text);}
function unlocked(){return !!host()&&!d.querySelector('.at-locked')&&!d.querySelector('[data-at="all-present"]')?.disabled;}
function decorate(){queued=false;const root=host();if(!root)return;d.getElementById('attendanceBulk250')?.remove();
 const settings=d.getElementById('atPolicyMode');if(settings){for(const o of settings.options)if(o.value==='supervisor')o.textContent='مشرف الدور أو مشرف الفصل تحدده الإدارة';}
}
function emit(el){el.dispatchEvent(new Event('change',{bubbles:true}));}
async function all(){const base=d.querySelector('[data-at="all-present"]');if(base&&!base.disabled)return base.click();for(const s of d.querySelectorAll('[data-at-change="status"]:not(:disabled)')){if(!s.value){s.value='حاضر';emit(s);}}}
async function clear(){if(!unlocked())throw Error('التحضير مرحّل أو مقفل ولا يمكن إلغاء تحديده.');const fields=[...d.querySelectorAll('[data-at-change="status"]:not(:disabled)')];for(const s of fields){if(s.value){s.value='';emit(s);await new Promise(r=>setTimeout(r,0));}}message('تم إلغاء تحديد حالات التحضير غير المرحّلة. اضغط حفظ الحضور لتثبيت المسودة.');}
async function save(){if(!w.currentUser)throw Error('انتهت جلسة المستخدم.');if(typeof w.saveDb==='function'&&w.saveDb('حفظ مسودة حضور الطلاب')===false)throw Error('تعذر حفظ مسودة الحضور على الجهاز.');message('تم حفظ الحضور دون ترحيل. يمكنك المراجعة ثم الضغط على ترحيل التحضير.');if(w.SchoolAttendanceCore?.admin?.(w.currentUser)){w.SchoolAutoSync?.saved?.();w.SchoolAutoSync?.run?.();}else w.SchoolPortal?.sync?.(false);}
async function act(name){if(busy)return;busy=true;try{if(name==='all')await all();else if(name==='clear')await clear();else if(name==='save')await save();}catch(e){message(e.message||String(e));}finally{busy=false;}}
d.addEventListener('click',e=>{const b=e.target.closest('[data-att250]');if(!b)return;e.preventDefault();void act(b.dataset.att250);},true);
function schedule(){if(!queued){queued=true;setTimeout(decorate,80);}}
function install(){decorate();new MutationObserver(schedule).observe(d.getElementById('content')||d.body,{childList:true,subtree:true});d.addEventListener('school:session',schedule);}
w.SchoolAttendanceTools250={decorate,all,clear,save};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
