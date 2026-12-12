(function(w,d){'use strict';if(w.SchoolNotificationAdmin255)return;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),same=(a,b)=>String(a??'')===String(b??''),$=id=>d.getElementById(id);
let query='',order='newest',page=0,clearing461=false;
function db(){const value=w.db||{};value.v12=value.v12||{};value.v12.notifications=Array.isArray(value.v12.notifications)?value.v12.notifications:[];return value;}
function allowed(){if(!w.SchoolWorkspaceCore?.admin?.(w.currentUser))throw Error('إدارة الإشعارات متاحة لإدارة المدرسة فقط.');}
async function clearAll(){
 if(clearing461)return false;
 try{allowed();if(!w.confirm?.('حذف جميع إشعارات المدرسة لكل المستخدمين؟ لن تُحذف العمليات المرتبطة، ويبقى سجل التدقيق.'))return false;
  clearing461=true;const value=db(),owner=w.currentUser;let rollback=null;
  try{
   const count=w.SchoolNotificationYear312.clearAll(value,owner,{captureRollback:undo=>{rollback=undo;}});
   if(typeof w.saveDb!=='function'||await w.saveDb('حذف جميع إشعارات المدرسة')===false)throw Error('تعذر حفظ الحذف؛ بقيت الإشعارات كما كانت.');
   await w.SchoolOfflineData?.committed?.();
   if(w.db===value&&w.currentUser===owner){w.SchoolNativeServices?.resetNotifications?.();w.SchoolWorkflow?.refresh?.();show();w.toast?.('حُذفت '+count+' إشعارًا من العرض. سجل التدقيق والعمليات محفوظان.');}
   return true;
  }catch(error){rollback?.();throw error;}
 }catch(error){w.toast?.(error.message);return false;}finally{clearing461=false;}
}
function users(){return (db().users||[]).filter(x=>x.active!==false&&!x.deletedAt);}
function students(){return (db().students||[]).filter(x=>x.active!==false&&!x.deletedAt);}
function options(rows,selected='',blank='اختر'){return '<option value="">'+esc(blank)+'</option>'+rows.map(x=>'<option value="'+esc(x.id)+'" '+(same(x.id,selected)?'selected':'')+'>'+esc(x.name||x.fullName||x.username||x.id)+'</option>').join('');}
function mayReceive(user){
 return w.SchoolNotificationYear312.mayReceive(db(),user,w);
}
function recipients(audience,classId,studentId,userId){
 const selected=new Set(),C=w.SchoolPortalCore,value=db();
 const children=students().filter(child=>audience==='student'?same(child.id,studentId):audience==='class'&&same(C?.classId?.(value,child)||child.classId,classId)),family=new Set(children.flatMap(child=>C?.familyRecipients402?.(value,child)||[]).map(String));
 for(const user of users()){if(!mayReceive(user))continue;const role=String(C?.profileRole?.(user)||user.role||'').toLowerCase(),id=String(user.id);
  if(audience==='all'||audience==='user'&&same(user.id,userId)||audience==='staff'&&(user.staffId||user.teacherId||user.employeeId||['teacher','classHead'].includes(C?.role?.(user))||w.SchoolErpCore?.office?.(user))||audience==='accountants'&&/accountant|cashier|محاسب|امين صندوق/.test(role)||audience==='parents'&&/parent|guardian|ولي/.test(role)||['class','student'].includes(audience)&&family.has(id)&&children.some(child=>C?.addressed?.(value,user,{yearId:value.settings?.academicYearId,classId:C.classId(value,child),studentId:child.id,recipients:[user.id]},child)))selected.add(id);
 }
 return [...selected];
}
function audienceScope451(audience,classId,studentId,userId){
 const selected=students().find(row=>same(row.id,studentId));
 if(audience==='student')return {classId:selected?(w.SchoolPortalCore?.classId?.(db(),selected)||selected.classId||''):'',studentId,userId:''};
 return {classId:audience==='class'?classId:'',studentId:'',userId:audience==='user'?userId:''};
}
async function saveForm451(form,old,mask){
 allowed();const value=db(),owner=w.currentUser,audience=form.elements.audience.value,scope=audienceScope451(audience,form.elements.classId.value,form.elements.studentId.value,form.elements.userId.value),selected=recipients(audience,scope.classId,scope.studentId,scope.userId);
 if(audience==='class'&&!scope.classId)throw Error('اختر الفصل.');if(audience==='student'&&!scope.studentId)throw Error('اختر الطالب.');if(audience==='user'&&!scope.userId)throw Error('اختر المستخدم.');if(!selected.length)throw Error('لا يوجد مستلمون مرتبطون بالاختيار.');
 const title=form.elements.title.value.trim(),body=form.elements.body.value.trim();if(!title||!body)throw Error('اكتب عنوان الإشعار ورسالته.');
 const scheduledAt=form.elements.scheduledAt.value?new Date(form.elements.scheduledAt.value).toISOString():'',items=value.v12.notifications,before=old.id?{...old}:null,row=old.id?items.find(x=>same(x.id,old.id)):{id:'N255-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),createdAt:new Date().toISOString(),createdBy:owner.id,sourceType:'manual255',active:true};
 if(!row||row.deletedAt)throw Error('الإشعار غير موجود أو حُذف؛ حدّث القائمة.');
 Object.assign(row,{yearId:old.yearId||value.settings?.academicYearId,title,body,message:body,type:form.elements.type.value,audience,...scope,recipients:selected,scheduledAt,targetRoute:form.elements.targetRoute.value,updatedAt:new Date().toISOString(),updatedBy:owner.id});if(!old.id)items.push(row);const written=JSON.stringify(row);let committed=false;
 try{
  const persist=async()=>{if(typeof w.saveDb!=='function'||await w.saveDb(old.id?'تعديل إشعار':'إنشاء إشعار')===false)throw Error('تعذر حفظ الإشعار على الجهاز.');};
  if(typeof w.SchoolAutoSync?.commitLocal327==='function'){const proof=await w.SchoolAutoSync.commitLocal327(persist);if(w.__schoolNativeHost&&!proof)throw Error('لم يكتمل تأكيد الحفظ المحلي.');}else{await persist();await w.SchoolOfflineData?.committed?.();}
  committed=true;if(w.db===value&&w.currentUser===owner){mask.remove();show();w.SchoolWorkflow?.refresh?.();w.toast?.('تم حفظ الإشعار للمستلمين المحددين وجُهّز للمزامنة.');}return true;
 }catch(error){if(!committed&&JSON.stringify(row)===written){if(before){for(const key of Object.keys(row))if(!Object.hasOwn(before,key))delete row[key];Object.assign(row,before);}else{const index=items.indexOf(row);if(index>=0)items.splice(index,1);}}throw error;}
}
function targetLabel(n){if(n.audience==='all')return 'الجميع';if(n.audience==='parents')return 'أولياء الأمور';if(n.audience==='staff')return 'الموظفون';if(n.audience==='accountants')return 'المحاسبون';if(n.audience==='class')return 'فصل: '+((db().classes||[]).find(x=>same(x.id,n.classId))?.name||n.classId);if(n.audience==='student')return 'طالب: '+(students().find(x=>same(x.id,n.studentId))?.name||n.studentId);if(n.audience==='user')return 'مستخدم: '+(users().find(x=>same(x.id,n.userId))?.name||n.userId);return (n.recipients||[]).length+' مستلم';}
function source(){const scope=w.SchoolNotificationYear312?.context(db(),w.currentUser);return db().v12.notifications.filter(x=>!x.deletedAt&&(!scope||w.SchoolNotificationYear312.visible(db(),x,w.currentUser,'n:',scope))).slice();}
function sorted(){const rows=source().filter(x=>!query||[x.title,x.body,x.message,x.type,targetLabel(x)].join(' ').toLocaleLowerCase('ar').includes(query.toLocaleLowerCase('ar'))),collator=new Intl.Collator('ar',{numeric:true,sensitivity:'base'});rows.sort((a,b)=>order==='az'?collator.compare(a.title||'',b.title||''):order==='za'?collator.compare(b.title||'',a.title||''):String(b.createdAt||'').localeCompare(String(a.createdAt||'')));return rows;}
function readCount(n){return new Set((db().v12.readReceipts||[]).filter(r=>same(r.notificationId,n.id)||r.noticeKey==='n:'+n.id).map(r=>String(r.userId))).size;}
function queryAvailable326(){return w.SchoolQuery326?.available?.()===true;}
function request326(){return{purpose:'notificationAdmin326',collection:'v12.notifications',viewerId:String(w.currentUser?.id||''),query,sort:order==='az'?'name-asc':order==='za'?'name-desc':'date-desc',limit:40,offset:page*40};}
function scope326(){if(w.SchoolQuery326?.scopeKey)return w.SchoolQuery326.scopeKey();const user=w.currentUser||{},data=w.db||{};return JSON.stringify([user.id,user.username,user.role,user.active,user.deletedAt,user.isFullAdmin,user.branchId,user.dataScope,user.roleTemplateScope,user.roleTemplatePermissions,user.officePermissions,user.v12Permissions,user.permissionsV1393T,data.settings?.schoolCode,data.v12?.tenant?.schoolId,data.settings?.syncV6?.schoolId,data.settings?.academicYearId,data.settings?.currentBranchId,data.settings?.activeBranchId,data.settings?.branchScoped,data.settings?.officeScoped,data.v12?.branchScope250,data.v12?.scopedBootstrap,w.SchoolEntryIsolation?.demo,w.SchoolEntryIsolation?.demoSession]);}
function context326(){const request=request326();return JSON.stringify([scope326(),w.SchoolQuery326?.defaults?.(request)||request]);}
function cards326(rows,now){return rows.map(n=>{const future=n.scheduledAt&&new Date(n.scheduledAt).getTime()>now,status=n.active===false?'موقوف':future?'مجدول':'منشور';return '<article class="n255-card" data-n255-id="'+esc(n.id)+'"><div><small>'+esc(n.type||'إشعار')+' · '+esc(status)+' · '+esc(n._query326?.targetLabel??targetLabel(n))+'</small><h3>'+esc(n.title||'إشعار')+'</h3><p>'+esc(n.body||n.message||'')+'</p><small>أنشئ '+esc(String(n.createdAt||'').slice(0,16).replace('T',' '))+' · قرأه '+(n._query326?.readCount??readCount(n))+' من '+(n.recipients||[]).length+'</small></div><div class="n255-actions"><button type="button" data-n255="open" data-id="'+esc(n.id)+'">فتح الوجهة</button><button type="button" data-n255="edit" data-id="'+esc(n.id)+'">تعديل</button><button type="button" data-n255="archive" data-id="'+esc(n.id)+'">إيقاف</button></div></article>';}).join('')||'<p class="sw-empty">لا توجد إشعارات مطابقة.</p>';}
let queryToken326=0,view326=null;
function render326(result,loading=false,error=''){
 let host=$('notificationAdmin255');
 const keep=host&&view326?.scope===scope326();
 if(!keep){
  w.setContent('إدارة الإشعارات','<section class="n255-page" id="notificationAdmin255"><header class="n255-head"><div><h2>إدارة الإشعارات</h2><p>إنشاء التنبيهات وتحديد المستلمين وموعد الإرسال ومتابعة القراءة.</p></div><button type="button" data-n255="clear-all" class="sw-danger">حذف جميع الإشعارات</button><button type="button" data-n255="new" class="sw-primary">＋ إشعار جديد</button></header><div class="n255-metrics"></div><div class="n255-filters"><label>بحث<input id="n255Search" type="search" value="'+esc(query)+'" placeholder="العنوان أو الرسالة أو المستلم"></label><label>الترتيب<select id="n255Order"><option value="newest" '+(order==='newest'?'selected':'')+'>الأحدث أولاً</option><option value="az" '+(order==='az'?'selected':'')+'>أبجدي تصاعدي</option><option value="za" '+(order==='za'?'selected':'')+'>أبجدي تنازلي</option></select></label><button type="button" data-n255="csv" class="sd-secondary">تصدير النتائج</button><button type="button" data-n255="print" class="sd-secondary">طباعة النتائج</button></div><p id="n255ReadStatus326" hidden></p><div class="n255-list"></div><div class="n255-pagination"></div></section>');
  host=$('notificationAdmin255');view326={scope:scope326()};
 }
 if(!host)return;
 if(result){
  const total=result.total||0,pages=Math.max(1,Math.ceil(total/40));page=Math.floor(result.offset/40);
  host.querySelector('.n255-metrics').innerHTML='<b>'+total+' إشعار مطابق</b><b>'+(result.scheduledTotal||0)+' مجدول</b><b>'+(result.activeTotal||0)+' فعال</b>';
  host.querySelector('.n255-list').innerHTML=cards326(result.rows||[],Date.now());
  host.querySelector('.n255-pagination').innerHTML='<button type="button" data-n255="prev" '+(page===0?'disabled':'')+'>السابق</button><span>صفحة '+(page+1)+' من '+pages+'</span><button type="button" data-n255="next" '+(page>=pages-1?'disabled':'')+'>التالي</button>';
 }
 const initial=loading&&!host.querySelector('.n255-list').children.length,status=$('n255ReadStatus326');status.hidden=!initial&&!error;status.setAttribute('role',error?'alert':'status');
 status.innerHTML=error?esc(error)+' <button type="button" data-n255="retry-read">إعادة المحاولة</button>':initial?'جاري قراءة الإشعارات…':'';
 if(loading)host.setAttribute('aria-busy','true');else host.removeAttribute('aria-busy');
 for(const button of host.querySelectorAll('[data-n255="csv"],[data-n255="print"]'))button.disabled=loading;
}
function show(){try{allowed();w.SchoolDesign?.noteRoute?.('notificationsV12');w.closeDrawer?.();const token=++queryToken326;
 if(!queryAvailable326()){const all=sorted(),pages=Math.max(1,Math.ceil(all.length/40));page=Math.max(0,Math.min(page,pages-1));render326({rows:all.slice(page*40,(page+1)*40),total:all.length,scheduledTotal:all.filter(x=>x.scheduledAt&&new Date(x.scheduledAt).getTime()>Date.now()).length,activeTotal:all.filter(x=>x.active!==false).length,offset:page*40});return true;}
 const database=w.db,account=w.currentUser,context=context326(),request=request326(),cached=w.SchoolQuery326.peek?.(request),preview=cached?null:w.SchoolQuery326.preview336?.(request,true);render326(cached||preview,!cached&&!preview);const host=$('notificationAdmin255');
 const current=()=>token===queryToken326&&w.db===database&&w.currentUser===account&&context326()===context&&queryAvailable326()&&$('notificationAdmin255')===host;
 (async()=>{for(let attempt=0;attempt<2;attempt++){let result;try{result=await (w.SchoolQuery326.view349||w.SchoolQuery326.page)(request);}catch(error){if(attempt===0&&error.code==='QUERY_SNAPSHOT_CHANGED'&&current())continue;throw error;}if(!current())return;render326(result);break;}})().catch(error=>{if(current())render326(null,false,error.message||'تعذر قراءة الإشعارات المحلية.');});return true;
 }catch(error){w.toast?.(error.message);return false;}}
async function report326(print=false){try{allowed();const database=w.db,context=context326(),host=$('notificationAdmin255'),native=queryAvailable326(),list=native?await w.SchoolQuery326.all(request326()):sorted();if(w.db!==database||context326()!==context||$('notificationAdmin255')!==host||native&&!queryAvailable326())throw Error('تغيّرت شاشة الإشعارات أثناء إعداد التقرير.');allowed();const headings=['التاريخ','العنوان','الرسالة','النوع','المستلمون','عدد القراءات'],cells=list.map(n=>[n.createdAt||'',n.title||'',n.body||n.message||'',n.type||'',n._query326?.targetLabel??targetLabel(n),n._query326?.readCount??readCount(n)]);
 if(print){const html='<h2>الإشعارات — '+list.length+' نتيجة</h2><table><thead><tr>'+headings.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+cells.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';if(!w.SchoolPrint?.html)throw Error('خدمة الطباعة غير متاحة.');w.SchoolPrint.html(html,'الإشعارات');}
 else{if(typeof w.saveBlob!=='function')throw Error('خدمة التصدير غير متاحة.');const csv=[headings,...cells].map(row=>row.map(value=>'"'+String(value??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');w.saveBlob(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),'Notifications.csv');}return true;
 }catch(error){w.toast?.(error.message);return false;}}
function form(id='',seat=null){allowed();const formDatabase451=db(),formOwner451=w.currentUser,old=source().find(x=>same(x.id,id))||(seat?{title:'رقم الجلوس — '+seat.exam,body:'رقم جلوس الطالب '+(students().find(s=>same(s.id,seat.studentId))?.name||'')+' في '+seat.exam+' هو '+seat.number,audience:'student',classId:seat.classId,studentId:seat.studentId}:{}),mask=d.createElement('div');mask.id='n255Dialog';mask.className='sw-dialog n255-dialog';mask.innerHTML='<section role="dialog" aria-modal="true"><header><h2>'+(id?'تعديل الإشعار':'إشعار جديد')+'</h2><button type="button" data-n255="close" aria-label="إغلاق">×</button></header><form id="n255Form"><label>العنوان<input name="title" value="'+esc(old.title||'')+'" required maxlength="150"></label><label>الرسالة<textarea name="body" required maxlength="2000">'+esc(old.body||old.message||'')+'</textarea></label><div class="n255-grid"><label>النوع<select name="type">'+['إشعار عام','رسوم','حضور','موعد','إجازة','تقييم','تعميم'].map(x=>'<option '+(old.type===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>المستلمون<select name="audience"><option value="all">الجميع</option><option value="parents">أولياء الأمور</option><option value="staff">الموظفون</option><option value="accountants">المحاسبون</option><option value="class">فصل محدد</option><option value="student">طالب وولي أمره</option><option value="user">مستخدم محدد</option></select></label><label>الفصل<select name="classId">'+options((db().classes||[]).filter(x=>x.active!==false),old.classId)+'</select></label><label>الطالب<select name="studentId">'+options(students(),old.studentId)+'</select></label><label>المستخدم<select name="userId">'+options(users(),old.userId)+'</select></label><label>موعد الظهور (اختياري)<input name="scheduledAt" type="datetime-local" value="'+esc(old.scheduledAt?String(old.scheduledAt).slice(0,16):'')+'"></label><label>الوجهة<select name="targetRoute">'+[['','حسب النوع'],['students','الطلاب'],['invoices','فواتير الطلاب'],['installments250','الأقساط'],['attendance','حضور الطلاب'],['evaluations','تقييم الأداء'],['appointmentsV12','المواعيد'],['holidaysV12','الإجازات الرسمية'],['grades','الدرجات'],['textbooksV12','الكتب والمخزون']].map(([key,label])=>'<option value="'+key+'" '+(old.targetRoute===key?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div><p id="n255Error" role="alert"></p><button type="submit" class="sw-primary">حفظ الإشعار</button></form></section>';d.body.appendChild(mask);mask.querySelector('[name="audience"]').value=old.audience||'all';if(seat)for(const name of ['audience','classId','studentId','userId'])mask.querySelector('[name='+name+']').disabled=true;mask.querySelector('form').onsubmit=async e=>{e.preventDefault();const form=e.target,button=form.querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;try{if(w.db!==formDatabase451||w.currentUser!==formOwner451)throw Error('تغيّرت جلسة المستخدم؛ أعد فتح الإشعار.');await saveForm451(form,old,mask);}catch(error){const output=mask.querySelector('#n255Error');if(output)output.textContent=error.message||String(error);}finally{button.disabled=false;}};mask.querySelector('[name="title"]').focus();}
async function archive(id){
 try{allowed();const value=db(),owner=w.currentUser,n=source().find(x=>same(x.id,id));if(!n||!w.confirm?.('إيقاف الإشعار مع إبقاء سجل إنشائه وقراءته؟'))return false;const at=new Date().toISOString(),written={active:false,archivedAt:at,archivedBy:owner.id,updatedAt:at,updatedBy:owner.id},prior=Object.fromEntries(Object.keys(written).map(key=>[key,{exists:Object.hasOwn(n,key),value:n[key]}]));Object.assign(n,written);
  try{if(typeof w.saveDb!=='function'||await w.saveDb('إيقاف إشعار')===false)throw Error('تعذر حفظ إيقاف الإشعار.');await w.SchoolOfflineData?.committed?.();}catch(error){if(Object.entries(written).every(([key,value])=>n[key]===value))for(const [key,old]of Object.entries(prior)){if(old.exists)n[key]=old.value;else delete n[key];}throw error;}
  if(w.db===value&&w.currentUser===owner)show();return true;
 }catch(error){w.toast?.(error.message||String(error));return false;}
}
d.addEventListener('click',e=>{const b=e.target.closest('[data-n255]');if(!b)return;e.preventDefault();const action=b.dataset.n255,id=b.dataset.id;if(action==='retry-read')return show();if(action==='csv')return report326();if(action==='print')return report326(true);if(action==='close')return $('n255Dialog')?.remove();if(action==='clear-all')return clearAll();if(action==='new')return form();if(action==='edit')return form(id);if(action==='archive')return archive(id);if(action==='open'){const n=source().find(x=>same(x.id,id));if(n){w.SchoolWorkflow?.markRead?.(['n:'+n.id]);w.SchoolNotificationRoutes255?.open?.(n,w);}return;}if(action==='prev'){page--;return show();}if(action==='next'){page++;return show();}});
d.addEventListener('input',e=>{if(e.target.id==='n255Search'){query=e.target.value;page=0;clearTimeout(show.timer);show.timer=setTimeout(show,180);}});
d.addEventListener('change',e=>{if(e.target.id==='n255Order'){order=e.target.value;page=0;show();}});
function refreshSyncedList(){if(!$('notificationAdmin255')||$('n255Dialog'))return false;return show();}
w.SchoolNotificationAdmin255={show,refreshSyncedList,clearAll,form,recipients,source,audienceScope451};
})(window,document);
