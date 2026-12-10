(function(w,d){
'use strict';
const D=()=>w.db||{},U=()=>w.currentUser||null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const admin=()=>!!U()&&U().active!==false&&!!w.SchoolWorkspaceCore?.admin(U());
const icon=key=>w.SchoolPortal?.icon?.(key)||'<span class="sq-fallback-icon" aria-hidden="true">+</span>';
const tell=message=>{if(w.SchoolPortal?.notify)return w.SchoolPortal.notify(message);if(typeof w.toast==='function')return w.toast(message);w.alert(message);};
const go=route=>(w.SchoolV1393Revision?.go||w.go)?.(route);
const defaults=[
 {id:'qa-student',kind:'route',route:'studentAddV1393T',label:'تسجيل طالب',icon:'users',tone:'navy'},
 {id:'qa-guardian',kind:'route',route:'guardians',label:'إضافة ولي أمر',icon:'user',tone:'gold'},
 {id:'qa-receipt',kind:'voucher',voucherType:'receipt',label:'سند قبض',icon:'wallet',tone:'gold'},
 {id:'qa-payment',kind:'voucher',voucherType:'payment',label:'سند صرف',icon:'wallet',tone:'navy'},
 {id:'qa-invoice',kind:'route',route:'invoices',label:'إنشاء فاتورة طالب',icon:'file',tone:'navy'},
 {id:'qa-purchase',kind:'route',route:'bookPurchases',label:'إنشاء فاتورة شراء',icon:'book',tone:'gold'},
 {id:'qa-staff',kind:'route',route:'staffDirectoryV16',label:'إضافة موظف',icon:'users',tone:'gold'},
 {id:'qa-notice',kind:'route',route:'notificationsV12',label:'إرسال إشعار',icon:'bell',tone:'gold'},
 {id:'qa-report',kind:'route',route:'reportsV1393R',label:'فتح التقارير',icon:'grades',tone:'navy'}
];
const routeCatalog=()=>{const list=[...(w.SchoolNavigation?.catalog?.()||[])];if(!list.some(x=>String(x.route)==='invoices'))list.push({route:'invoices',label:'إنشاء فاتورة طالب',group:'الإدارة المالية'});return list;};
const validRoutes=()=>new Set(routeCatalog().map(x=>String(x.route||'')));
const uid=()=>`qa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
function normalize(value,index){
 const item=value&&typeof value==='object'?value:{};
 const tone=item.tone==='gold'?'gold':'navy';
 if(item.kind==='voucher'&&['receipt','payment'].includes(item.voucherType))return {id:String(item.id||uid()),kind:'voucher',voucherType:item.voucherType,label:String(item.label||''),icon:String(item.icon||'wallet'),tone};
 if(item.kind==='route'&&validRoutes().has(String(item.route||'')))return {id:String(item.id||uid()),kind:'route',route:String(item.route),label:String(item.label||''),icon:String(item.icon||'book'),tone};
 return null;
}
function items(){
 const saved=D().settings?.quickAdd?.items;
 const source=Array.isArray(saved)&&saved.length?saved:defaults;
 return source.map(normalize).filter(Boolean).map((item,index)=>({...item,label:item.label||label(item,index)}));
}
function label(item,index=0){
 if(item.kind==='voucher')return item.voucherType==='receipt'?'سند قبض':'سند صرف';
 return routeCatalog().find(x=>String(x.route)===String(item.route))?.label||defaults[index]?.label||'اختصار سريع';
}
function save(next,reason){
 if(!admin())throw Error('إدارة الإضافات السريعة متاحة لمدير النظام فقط.');
 const db=D();db.settings=db.settings||{};
 db.settings.quickAdd={version:1,items:next};
 if(typeof w.saveDb!=='function')throw Error('خدمة حفظ الإعدادات غير متاحة.');
 w.saveDb(reason);
}
function close(){d.getElementById('sqMask')?.remove();}
function panel(title,body,tools=''){close();const root=d.createElement('div');root.id='sqMask';root.className='sq-mask';root.innerHTML='<section class="sq-panel" role="dialog" aria-modal="true" aria-labelledby="sqTitle"><header class="sq-head"><div><small>النظام المدرسي</small><h2 id="sqTitle">'+esc(title)+'</h2></div><div class="sq-tools">'+tools+'<button type="button" class="sq-close" data-sq="close" aria-label="إغلاق">×</button></div></header>'+body+'</section>';d.body.appendChild(root);root.addEventListener('click',event=>{if(event.target===root)close();});}
function actionCard(item){return '<button type="button" class="sq-action sq-'+esc(item.tone)+'" data-sq="run" data-id="'+esc(item.id)+'"><span class="sq-action-icon">'+icon(item.icon)+'</span><strong>'+esc(item.label)+'</strong><small>'+esc(item.kind==='voucher'?(item.voucherType==='receipt'?'تسجيل دفعة':'تسجيل مصروف'):'فتح التبويب')+'</small></button>';}
function open(){
 if(!admin())return tell('القائمة السريعة متاحة لمدير النظام فقط.');
 const actions=items();
 panel('القائمة السريعة','<p class="sq-intro">اختر العملية المطلوبة. يمكنك إدارة هذه القائمة من زر الإعدادات.</p><div class="sq-grid">'+actions.map(actionCard).join('')+'</div>','<button type="button" class="sq-manage" data-sq="manage" title="إدارة الإضافات السريعة" aria-label="إدارة الإضافات السريعة">⚙</button>');
}
function routeOptions(selected=''){
 const entries=routeCatalog().filter(x=>x.route&&x.route!=='dashboard');
 return '<option value="">اختر تبويب النظام</option>'+entries.map(x=>'<option value="'+esc(x.route)+'" '+(String(x.route)===String(selected)?'selected':'')+'>'+esc(x.label)+' — '+esc(x.group||'النظام')+'</option>').join('');
}
function managerRow(item,index,total){return '<article class="sq-manager-row"><span class="sq-mini '+esc(item.tone)+'">'+icon(item.icon)+'</span><div><b>'+esc(item.label)+'</b><small>'+esc(item.kind==='voucher'?(item.voucherType==='receipt'?'سند قبض':'سند صرف'):routeCatalog().find(x=>String(x.route)===String(item.route))?.label||item.route)+'</small></div><div class="sq-row-tools"><button type="button" data-sq="up" data-id="'+esc(item.id)+'" '+(!index?'disabled':'')+' aria-label="تحريك لأعلى">↑</button><button type="button" data-sq="down" data-id="'+esc(item.id)+'" '+(index===total-1?'disabled':'')+' aria-label="تحريك لأسفل">↓</button><button type="button" data-sq="edit" data-id="'+esc(item.id)+'">تعديل</button><button type="button" class="sq-danger" data-sq="delete" data-id="'+esc(item.id)+'">حذف</button></div></article>';}
function manage(){
 if(!admin())return tell('إدارة الإضافات السريعة متاحة لمدير النظام فقط.');
 const actions=items();
 panel('إدارة الإضافات السريعة','<p class="sq-intro">أضف الاختصارات، عدّل أسماءها، غيّر ترتيبها أو احذفها. تظهر التغييرات فور حفظها في كل أجهزة الإدارة المتزامنة.</p><div class="sq-manager-list">'+(actions.length?actions.map((item,index)=>managerRow(item,index,actions.length)).join(''):'<p class="sq-empty">لا توجد إضافات سريعة. أضف أول اختصار الآن.</p>')+'</div><div class="sq-manager-footer"><button type="button" class="sq-add" data-sq="add">＋ إضافة سريعة</button><button type="button" class="sq-secondary" data-sq="restore">استعادة القائمة الافتراضية</button></div>');
}
function editor(id=''){
 if(!admin())return;
 const current=items().find(x=>x.id===id)||{id:'',kind:'route',route:'',voucherType:'receipt',label:'',icon:'book',tone:'navy'};
 panel(id?'تعديل إضافة سريعة':'إضافة سريعة جديدة','<form id="sqForm" class="sq-form"><label>نوع الإضافة<select id="sqKind"><option value="route" '+(current.kind==='route'?'selected':'')+'>تبويب من النظام</option><option value="voucher" '+(current.kind==='voucher'?'selected':'')+'>سند مالي مباشر</option></select></label><label id="sqRouteWrap">التبويب<select id="sqRoute">'+routeOptions(current.route)+'</select></label><label id="sqVoucherWrap">نوع السند<select id="sqVoucher"><option value="receipt" '+(current.voucherType==='receipt'?'selected':'')+'>سند قبض</option><option value="payment" '+(current.voucherType==='payment'?'selected':'')+'>سند صرف</option></select></label><label>اسم الاختصار<input id="sqLabel" maxlength="48" required value="'+esc(current.label)+'"></label><label>الأيقونة<select id="sqIcon">'+['users','user','wallet','file','bell','book','grades','calendar','sync','home','clipboard'].map(key=>'<option value="'+key+'" '+(key===current.icon?'selected':'')+'>'+esc(key)+'</option>').join('')+'</select></label><label>لون البطاقة<select id="sqTone"><option value="navy" '+(current.tone==='navy'?'selected':'')+'>كحلي</option><option value="gold" '+(current.tone==='gold'?'selected':'')+'>ذهبي</option></select></label><p id="sqFormError" class="sq-form-error" role="alert"></p><div class="sq-form-actions"><button type="button" class="sq-secondary" data-sq="manage">إلغاء</button><button type="submit" class="sq-add">حفظ</button></div></form>');
 const form=d.getElementById('sqForm'),kind=d.getElementById('sqKind'),route=d.getElementById('sqRoute'),voucher=d.getElementById('sqVoucher'),labelInput=d.getElementById('sqLabel');
 const refresh=()=>{const isVoucher=kind.value==='voucher';d.getElementById('sqRouteWrap').hidden=isVoucher;d.getElementById('sqVoucherWrap').hidden=!isVoucher;if(!labelInput.value.trim()){labelInput.value=isVoucher?(voucher.value==='receipt'?'سند قبض':'سند صرف'):routeCatalog().find(x=>String(x.route)===String(route.value))?.label||'';}};
 kind.onchange=refresh;route.onchange=()=>{labelInput.value=routeCatalog().find(x=>String(x.route)===String(route.value))?.label||labelInput.value;};voucher.onchange=()=>{labelInput.value=voucher.value==='receipt'?'سند قبض':'سند صرف';};refresh();
 form.onsubmit=event=>{event.preventDefault();try{const next=items(),isVoucher=kind.value==='voucher',item=isVoucher?{id:current.id||uid(),kind:'voucher',voucherType:voucher.value,label:labelInput.value.trim(),icon:d.getElementById('sqIcon').value,tone:d.getElementById('sqTone').value}:{id:current.id||uid(),kind:'route',route:route.value,label:labelInput.value.trim(),icon:d.getElementById('sqIcon').value,tone:d.getElementById('sqTone').value};if(!item.label)throw Error('اكتب اسم الاختصار.');if(item.kind==='route'&&!validRoutes().has(item.route))throw Error('اختر تبويباً صالحاً من النظام.');const index=next.findIndex(x=>x.id===id);if(index<0)next.push(item);else next[index]=item;save(next,id?'تعديل إضافة سريعة':'إضافة اختصار سريع');manage();tell('تم حفظ الإضافة السريعة.');}catch(error){d.getElementById('sqFormError').textContent=error.message||String(error);}};
}
function update(action,id){const next=items(),index=next.findIndex(x=>x.id===id);if(index<0)return;if(action==='delete'){if(!w.confirm('حذف هذا الاختصار من القائمة السريعة؟'))return;next.splice(index,1);}if(action==='up'&&index>0)[next[index-1],next[index]]=[next[index],next[index-1]];if(action==='down'&&index<next.length-1)[next[index+1],next[index]]=[next[index],next[index+1]];save(next,action==='delete'?'حذف إضافة سريعة':'ترتيب الإضافات السريعة');manage();}
function run(id){const item=items().find(x=>x.id===id);if(!item)return;close();if(item.kind==='voucher'){const openVoucher=w.schoolV9OpenVoucherForm||w.schoolV8OpenVoucherForm||w.SchoolFinance?.open;if(typeof openVoucher!=='function')return tell('خدمة السندات غير متاحة حالياً.');return setTimeout(()=>openVoucher(item.voucherType),0);}if(item.kind==='route'&&item.route==='bookPurchases'){const openPurchase=w.SchoolErp?.purchaseForm;if(typeof openPurchase!=='function')return tell('خدمة فواتير الشراء غير متاحة حالياً.');return setTimeout(()=>openPurchase(),0);}if(item.kind==='route'&&item.route==='invoices'){const openInvoice=w.SchoolErp?.invoiceForm||w.SchoolBilling?.open;if(typeof openInvoice!=='function')return tell('خدمة الفواتير غير متاحة حالياً.');return setTimeout(()=>openInvoice(),0);}go(item.route);}
d.addEventListener('click',event=>{const button=event.target.closest('[data-sq]');if(!button)return;event.preventDefault();try{const action=button.dataset.sq,id=button.dataset.id;if(action==='close')return close();if(action==='open')return open();if(action==='manage')return manage();if(action==='add')return editor();if(action==='edit')return editor(id);if(action==='delete'||action==='up'||action==='down')return update(action,id);if(action==='restore'){if(!w.confirm('استعادة الإضافات السريعة الافتراضية؟'))return;save(defaults.map(x=>({...x})),'استعادة الإضافات السريعة الافتراضية');return manage();}if(action==='run')return run(id);}catch(error){tell(error.message||String(error));}});
w.SchoolQuickAdd={open,manage,items};
})(window,document);
