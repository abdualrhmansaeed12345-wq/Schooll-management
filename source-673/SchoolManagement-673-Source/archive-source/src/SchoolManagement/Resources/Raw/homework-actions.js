/* Owner-scoped edit/delete commands; the server repeats all authorization checks. */
(function(w,d){'use strict';
 const C=w.SchoolExperienceCore,D=()=>w.db||{},U=()=>w.currentUser;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const notify=s=>w.SchoolPortal?.notify(s);
 let returnFocus=null;
 function close(){d.getElementById('hwActionDialog')?.remove();returnFocus?.focus?.();returnFocus=null;}
 function open(id,deleting=false){
   try{
     const h=(D().homeworks||[]).find(x=>String(x.id)===String(id));
     if(!C.canEditHomework(D(),U(),h)||!w.SchoolPortalCore.can(D(),U(),'homeworks','edit'))throw Error('هذا الواجب خارج صلاحيتك.');
     const original={title:String(h.title||''),dueDate:String(h.dueDate||'')},identity=String(U().id);
     close();returnFocus=d.activeElement;const mask=d.createElement('div');
     mask.id='hwActionDialog';mask.className='se-modal-mask';
     mask.innerHTML='<section class="se-modal" role="dialog" aria-modal="true" aria-labelledby="hwActionTitle"><h3 id="hwActionTitle">'+(deleting?'حذف الواجب':'تعديل الواجب')+'</h3><form id="hwActionForm">'+
       (deleting?'<p>هل تريد حذف واجب «'+esc(h.title)+'»؟ سيختفي عن الطلاب وأولياء الأمور بعد المزامنة، ويبقى سجل العملية محفوظاً.</p>':
        '<label>نص الواجب<textarea name="title" rows="5" required maxlength="4000">'+esc(h.title)+'</textarea></label><label>موعد التسليم<input type="date" name="dueDate" required value="'+esc(h.dueDate)+'"></label>')+
       '<p class="se-error" role="alert" id="hwActionError"></p><div class="se-modal-actions"><button type="button" data-hw-close>إلغاء</button><button type="submit" class="'+(deleting?'se-danger':'se-primary')+'">'+(deleting?'تأكيد الحذف':'حفظ التعديل')+'</button></div></form></section>';
     d.body.appendChild(mask);
     mask.querySelector('[data-hw-close]').onclick=close;
     mask.addEventListener('keydown',e=>{
       if(e.key==='Escape'){e.preventDefault();close();}
       if(e.key==='Tab'){
         const focusable=[...mask.querySelectorAll('button,input,textarea')].filter(x=>!x.disabled);
         const first=focusable[0],last=focusable.at(-1);
         if(e.shiftKey&&d.activeElement===first){e.preventDefault();last.focus();}
         else if(!e.shiftKey&&d.activeElement===last){e.preventDefault();first.focus();}
       }
     });
     mask.onclick=e=>{if(e.target===mask)close();};
     const form=mask.querySelector('form');
     form.onsubmit=e=>{
       e.preventDefault();const error=mask.querySelector('#hwActionError');
       try{
         if(String(U()?.id)!==identity)throw Error('تغيرت جلسة الدخول؛ أغلق النافذة وحاول مجدداً.');
         const live=(D().homeworks||[]).find(x=>String(x.id)===String(id));
         if(!live||String(live.title||'')!==original.title||String(live.dueDate||'')!==original.dueDate)
           throw Error('تغير الواجب أثناء التحرير. أغلق النافذة وزامن ثم راجع البيانات.');
         if(!w.SchoolPortalCore.can(D(),U(),'homeworks','edit'))throw Error('لا توجد صلاحية للتعديل.');
         const fields=new FormData(form),op=C.homeworkChange(D(),U(),id,{title:fields.get('title'),dueDate:fields.get('dueDate')},deleting);
         const before={...live},gradeBefore=(D().monthlyAssessments||[]).map(x=>({...x})),now=new Date().toISOString();
         if(deleting)Object.assign(live,{deletedAt:now,deletedBy:U().id});
         else Object.assign(live,{title:op.payload.title,dueDate:op.payload.dueDate});
         live.updatedAt=now;live.updatedBy=U().id;
         try{w.SchoolTeacherHomeworkScores?.refreshSource(D(),before);w.SchoolTeacherHomeworkScores?.refreshSource(D(),live);w.SchoolPortal.enqueue(op.type,op.payload);}catch(ex){for(const key of Object.keys(live))delete live[key];Object.assign(live,before);D().monthlyAssessments=gradeBefore;throw ex;}
         close();w.SchoolPortal.show('homework');
         notify(deleting?'حُفظ طلب الحذف؛ يصل إلى المستفيدين بعد نجاح المزامنة.':'حُفظ التعديل محلياً؛ يصل إلى المستفيدين بعد نجاح المزامنة.');
       }catch(ex){error.textContent=ex.message;}
     };
     mask.querySelector(deleting?'[data-hw-close]':'textarea').focus();
   }catch(ex){notify(ex.message);}
 }
 d.addEventListener('click',e=>{
   const b=e.target.closest('[data-hw-edit],[data-hw-delete]');if(!b)return;e.preventDefault();
   open(b.getAttribute('data-hw-edit')||b.getAttribute('data-hw-delete'),b.hasAttribute('data-hw-delete'));
 });
 w.SchoolHomeworkActions={edit:id=>open(id),remove:id=>open(id,true),close};
})(window,document);
