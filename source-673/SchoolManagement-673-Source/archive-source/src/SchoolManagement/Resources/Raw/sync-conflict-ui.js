(function(w,d){
'use strict';
const $=selector=>d.querySelector(selector),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let plan=null,choices={},page=0,busy=false,owner=null,notice='';
function scope(){return {db:w.db,epoch:w.__workspaceEpoch,user:w.currentUser?.id,school:w.db?.settings?.schoolCode};}
function same(a,b){return !!a&&!!b&&a.db===b.db&&a.epoch===b.epoch&&a.user===b.user&&a.school===b.school;}
function clear(){plan=null;choices={};page=0;notice='';}
const management=()=>!!w.SchoolErpCore?.admin?.(w.currentUser),tenant=()=>w.db?.v12?.tenant||{};
function value(c,key){if(/password|token|secret|salt/i.test(JSON.stringify(c.path)))return 'قيمة أمنية محجوبة';const exists=c[key==='local'?'localExists':key==='remote'?'remoteExists':'beforeExists'];if(!exists)return 'غير موجود / محذوف';const v=c[key];return typeof v==='object'?JSON.stringify(v).slice(0,700):String(v??'فارغ');}
function render(){
 const here=scope();if(!same(owner,here)){owner=here;clear();busy=false;}
 if(!management()||!tenant().conflict){$('#schoolSyncConflictResolution')?.remove();clear();return;}
 const content=$('#schoolSyncCenter'),records=plan?.conflicts||tenant().conflictRecords||[];
 let box=$('#schoolSyncConflictResolution');
 const hasRejected=w.db?._localSyncAck317?.operations?.some(op=>['Rejected','Conflict'].includes(op.status));
 if(!content||(!records.length&&hasRejected&&!plan)){box?.remove();return;}
 if(!box){box=d.createElement('section');box.id='schoolSyncConflictResolution';box.className='sw-card';content.appendChild(box);}
 if(busy)return;
 if(!records.length&&!plan){
  box.innerHTML='<button type="button" class="btn outline" data-school-sync-resolve="inspect">فحص اختلافات الحقول عند الحاجة</button>';return;
 }const pages=Math.max(1,Math.ceil(records.length/30));page=Math.min(page,pages-1);const start=page*30;
 box.innerHTML='<h3>'+(records.length?'حل تعارضات المزامنة — '+records.length+' حقل':'فحص نسخة المدرسة والعمليات المحفوظة')+'</h3><p>التعديلات المحلية محفوظة. رفض عملية أو الحاجة لمراجعة الاتصال لا يعني وجود تعارض حقول. العمليات المالية والأقفال تحتاج تصحيحًا موثقًا ولا تُستبدل تلقائيًا.</p>'+
 '<div class="toolbar"><button type="button" class="btn outline" data-school-sync-resolve="inspect">عرض / تحديث الحقول المتعارضة</button><button type="button" class="btn outline" data-school-sync-resolve="merge">إعادة الدمج الآمن</button></div>'+(!plan?'<p>اضغط عرض الحقول لتحميل النسخة الحالية والتحقق منها قبل اختيار الحل.</p>':!records.length?'<p>لم يجد الفحص حقولًا تحتاج اختيار قيمة. إذا استمر الرفض، افتح العملية المرفوضة في مركز المزامنة لمعرفة سببها؛ لا تلغِ مساحة المدرسة ولا تعِد إنشائها.</p>':
 '<div style="overflow-x:auto"><table style="width:100%;min-width:650px"><thead><tr><th>السجل والحقل</th><th>آخر قيمة مؤكدة</th><th>هذا الجهاز</th><th>الخادم</th><th>الحل</th></tr></thead><tbody>'+records.slice(start,start+30).map((c,i)=>'<tr><td>'+esc(c.tableLabel)+'<br><strong>'+esc(c.recordName)+'</strong><br>'+esc(c.recordId)+' — '+esc(c.field)+'</td><td style="overflow-wrap:anywhere;max-width:220px">'+esc(value(c,'before'))+'</td><td style="overflow-wrap:anywhere;max-width:220px">'+esc(value(c,'local'))+'</td><td style="overflow-wrap:anywhere;max-width:220px">'+esc(value(c,'remote'))+'</td><td><select data-school-conflict-choice="'+(start+i)+'"><option value="">اختر الحل</option><option value="server" '+(choices[c.id]==='server'?'selected':'')+'>قيمة الخادم</option>'+(!c.protected?'<option value="local" '+(choices[c.id]==='local'?'selected':'')+'>قيمة هذا الجهاز</option>':'')+'</select>'+(c.protected?'<p>القيمة المحلية ستبقى في سجل المراجعة لإنشاء التصحيح.</p>':'')+'<button type="button" class="btn outline" data-school-conflict-route="'+esc(c.route)+'">فتح مكان السجل</button></td></tr>').join('')+'</tbody></table></div><div class="toolbar"><button data-school-sync-resolve="prev" '+(!page?'disabled':'')+'>السابق</button><span>'+ (page+1)+' / '+pages+'</span><button data-school-sync-resolve="next" '+(page>=pages-1?'disabled':'')+'>التالي</button><button class="btn" data-school-sync-resolve="apply">اعتماد الاختيارات وحفظ سجل المراجعة</button></div>')+'<p role="status" data-school-sync-result>'+esc(notice)+'</p>';
}
async function act(button){
 const action=button.dataset.schoolSyncResolve;if(action==='prev'||action==='next'){page+=action==='next'?1:-1;render();return;}
 const ticket=scope();if(!same(owner,ticket)||!management()||!tenant().conflict){render();return;}
 busy=true;button.disabled=true;notice='';const result=$('#schoolSyncConflictResolution [data-school-sync-result]');if(result)result.textContent='جارٍ التحقق من نسخة المدرسة…';
 try{
  if(action==='inspect'){
   const inspected=await w.SchoolAutoSync.reviewConflict();
   if(!same(ticket,scope()))return;
   if(!inspected||!Array.isArray(inspected.conflicts))throw Error('لم يكتمل فحص نسخة المدرسة؛ أعد المحاولة دون حذف العمليات.');
   plan=inspected;choices={};page=0;
   if(!plan.conflicts.length){
    const ok=await w.SchoolAutoSync.resolveConflict('merge');
    if(!same(ticket,scope()))return;
    if(ok===true)plan=null;
    else notice='لا توجد حقول للاختيار، لكن لم يكتمل الدمج. راجع سبب العملية المرفوضة أو الاتصال في مركز المزامنة؛ لم تُحذف البيانات أو تُعتمد العملية.';
   }
  }else if(action==='apply'){
   if(!plan||!plan.conflicts.length)throw Error('اعرض الحقول أولًا؛ لا توجد اختيارات يمكن اعتمادها الآن.');
   const ok=await w.SchoolAutoSync.resolveFields({...choices},plan.fingerprint);
   if(!same(ticket,scope()))return;
   if(ok!==true)throw Error('لم يعتمد الخادم حل الحقول؛ التعديلات المحلية محفوظة.');
   plan=null;
  }else if(action==='merge'){
   const ok=await w.SchoolAutoSync.resolveConflict('merge');
   if(!same(ticket,scope()))return;
   if(ok!==true)throw Error('لم يكتمل الدمج. افحص الحقول أو سبب العملية المرفوضة في مركز المزامنة دون إلغاء مساحة المدرسة.');
   plan=null;
  }
 }catch(e){if(same(ticket,scope()))notice=e.message||'لم يعتمد الحل؛ البيانات محفوظة.';}
 finally{if(same(ticket,scope())){busy=false;button.disabled=false;render();}}
}
d.addEventListener('change',e=>{const select=e.target.closest('[data-school-conflict-choice]');if(!select||!plan||busy||!same(owner,scope()))return;const c=plan.conflicts[Number(select.dataset.schoolConflictChoice)];if(c)choices[c.id]=select.value;});
d.addEventListener('click',e=>{const route=e.target.closest('[data-school-conflict-route]');if(route){e.preventDefault();w.SchoolNavigation?.openRoute?w.SchoolNavigation.openRoute(route.dataset.schoolConflictRoute):w.go?.(route.dataset.schoolConflictRoute);return;}const b=e.target.closest('[data-school-sync-resolve]');if(!b||busy)return;e.preventDefault();void act(b);});
function install(){render();const content=$('#content');if(content&&w.MutationObserver)new MutationObserver(()=>{if(!$('#schoolSyncConflictResolution'))render();}).observe(content,{childList:true});w.setInterval(()=>{if(!same(owner,scope())||!$('#schoolSyncConflictResolution')||!tenant().conflict)render();},1500);}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
