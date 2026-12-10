(function(w,d){
'use strict';
const E=()=>w.SchoolErp,C=()=>w.SchoolErpCore,B=()=>w.SchoolBillingCore,D=()=>w.db,U=()=>w.currentUser,$=id=>d.getElementById(id),esc=x=>E().esc(x),rows=k=>C().rows(D(),k);
function open(batch=false){
 if(!batch&&typeof w.SchoolErp?.invoiceForm==='function')return w.SchoolErp.invoiceForm();
 C().requireRight(D(),U(),'finance','add');let reviewed='',batchId=E().uid(),selectedItems=new Set(),selectedWarehouse='',selectedRoute='auto',scope='',pending403=null;const database403=D(),user403=String(U()?.id||'');
 const terms=['الفصل الأول','الفصل الثاني','السنة كاملة'].map(id=>({id,name:id})),date=w.SchoolPortalCore.today(D());
 E().modal(batch?'إصدار فواتير جماعية للفصل':'فاتورة طالب من التعريفات','<div class="cfg-grid">'+E().field('biNumber','رقم أول فاتورة (تلقائي)',C().nextDocumentNumber(D(),'invoice')).replace('<input ', '<input readonly ')+E().field('biDate','التاريخ',date,'date')+E().field('biDue','الاستحقاق',date,'date')+E().select('biClass','الفصل',rows('classes').filter(C().active))+E().select('biTerm','الفصل الدراسي',terms,'السنة كاملة')+E().field('biDiscount','خصم لكل طالب',0,'number')+'<label class="cfg-check"><input id="biSiblingDiscount473" type="checkbox" checked> تطبيق خصم الإخوة للمستحقين على مستوى المدرسة</label></div><div id="biStudents"></div><div class="sw-toolbar">'+[['tuition','الرسوم الدراسية / الأخرى'],['book','رسوم الكتب'],['transport','رسوم الباص'],['uniform','رسوم الزي']].map(([k,t])=>'<label><input type="checkbox" data-bi-category="'+k+'"> '+t+'</label>').join('')+'</div><div id="biDefinitions"></div><button type="button" id="biPreviewButton">مراجعة الفواتير والإجمالي</button><div id="biPreview" aria-live="polite"></div>',async()=>{
  if(D()!==database403||String(U()?.id||'')!==user403)throw Error('تغيرت جلسة المستخدم؛ أعد فتح الفواتير الجماعية.');
  if(w.__schoolNativeHost&&typeof w.SchoolOfflineData?.committed!=='function')throw Error('خدمة تأكيد الحفظ المحلي غير متاحة.');
  const releaseSync429=await w.SchoolAutoSync?.holdLocalWrites402?.();
  try{
  if(D()!==database403||String(U()?.id||'')!==user403)throw Error('تغيرت جلسة المستخدم؛ أعد فتح الفواتير الجماعية.');
  if(!pending403){
   const spec=read();if(JSON.stringify(spec)!==reviewed)throw Error('راجع الفواتير والإجمالي قبل الحفظ.');
   const checkpoints=w.SchoolLocalCheckpoint403,snapshot=checkpoints?checkpoints.capture(database403):JSON.stringify(database403);
   const commit=()=>{const result=B().commit(database403,U(),spec);const invoicesById=new Map(result.invoices.map(invoice=>[String(invoice.id),invoice]));for(const plan of result.plans||[]){const invoice=plan.invoiceId==null?null:invoicesById.get(String(plan.invoiceId));if(invoice)w.SchoolNotifications250?.planCreated?.(invoice,plan);}w.SchoolNotifications250?.installment?.();E().save('إصدار '+result.count+' فاتورة للصف');return result;};
   if(checkpoints)pending403=checkpoints.run(database403,snapshot,commit);
   else try{pending403=commit();}catch(error){Object.keys(database403).forEach(k=>delete database403[k]);Object.assign(database403,JSON.parse(snapshot));throw error;}
  }else E().save('تأكيد حفظ الفواتير الجماعية');
  try{if(w.__schoolNativeHost){billingForm403.querySelectorAll('input,select,textarea,#biPreviewButton,#biAll,#biNone').forEach(node=>node.disabled=true);await w.SchoolOfflineData.committed();}}
  catch(error){throw Error('لم يتأكد الحفظ المحلي بعد؛ أعد الحفظ لتأكيد الفواتير نفسها دون تكرارها. '+error.message);}
  if(D()!==database403||String(U()?.id||'')!==user403)throw Error('تغيرت جلسة المستخدم بعد الحفظ؛ أعد فتح قائمة الفواتير.');
  w.toast?.('تم إنشاء '+pending403.count+' فاتورة، الإجمالي '+pending403.total+' '+C().currencyLabel(database403));
  // The existing modal closes only after the durable local commit above.
  // A replacement form opened while saving owns its own view and must remain.
  const stillOpen435=billingForm403?.isConnected&&$('erpForm')===billingForm403;
  return {skipRefresh:!stillOpen435};
  }finally{releaseSync429?.();}
 });
 const billingForm403=$('erpForm');
 $('biClass').onchange=refresh;$('biTerm').onchange=refresh;
 d.querySelectorAll('[data-bi-category]').forEach(x=>x.onchange=()=>{captureDefinitions();renderDefinitions();});
 const itemKey=(type,id)=>String(type)+'::'+String(id),isSelected=(type,id)=>selectedItems.has(itemKey(type,id));
 function clearPreview(){reviewed='';if($('biPreview'))$('biPreview').innerHTML='';}
 function captureDefinitions(){d.querySelectorAll('[data-bi-item]').forEach(x=>{const key=itemKey(x.dataset.biItem,x.value);if(x.checked)selectedItems.add(key);else selectedItems.delete(key);});if($('biWarehouse'))selectedWarehouse=$('biWarehouse').value;if($('biRoute'))selectedRoute=$('biRoute').value||'auto';}
 function refresh(){captureDefinitions();clearPreview();const nextScope=[$('biClass').value,$('biTerm').value].join('|');if(scope&&scope!==nextScope){selectedItems.clear();selectedWarehouse='';selectedRoute='auto';}scope=nextScope;const students=$('biClass').value?C().enrolled(D(),$('biClass').value):[];
 $('biStudents').innerHTML=batch?'<div class="sw-toolbar"><button type="button" id="biAll">تحديد الكل</button><button type="button" id="biNone">إلغاء التحديد</button><span>'+students.length+' طالب</span></div><div class="bi-students">'+students.map(s=>'<label><input type="checkbox" data-bi-student value="'+esc(s.id)+'" checked> '+esc(C().name(s))+'</label>').join('')+'</div>':E().select('biStudent','الطالب',students);
 if(batch){$('biAll').onclick=()=>d.querySelectorAll('[data-bi-student]').forEach(x=>x.checked=true);$('biNone').onclick=()=>d.querySelectorAll('[data-bi-student]').forEach(x=>x.checked=false);}
 renderDefinitions();
 }
 function chosen(k){return !!d.querySelector('[data-bi-category="'+k+'"]')?.checked;}
 function bookLines435(cid){
  const books=C().curriculumBooks(D(),cid);C().invalidateStock();
  const stocks=new Map(C().bookStockRows435(D(),books.map(b=>b.id),selectedWarehouse).map(x=>[x.bookId,x]));
  return books.map(b=>{const stock=stocks.get(String(b.id)),price=C().bookPrice(D(),b);return '<label class="bi-line"><input type="checkbox" data-bi-item="book" value="'+esc(b.id)+'" '+(isSelected('book',b.id)?'checked':'')+'><span>'+esc(b.name)+'<small>سعر البيع: <b>'+(price>0?price+' '+esc(C().currencyLabel(D())):D().settings.allowZeroPriceBookSale===true?'مجاني حسب السياسة':'غير محدد — عيّن السعر')+'</b></small><small data-batch-book-stock435="'+esc(b.id)+'">'+(selectedWarehouse?'فعلي: '+stock.physical+' · محجوز: '+stock.reserved+' · متاح: '+stock.available:'اختر المخزن لعرض الكمية')+'</small></span></label>';}).join('');
 }
 function renderDefinitions(){captureDefinitions();clearPreview();const cid=$('biClass').value,term=$('biTerm').value,fees=B().definitions(D(),cid,term);
 const feeGroup=(k,title)=>'<section class="sw-card"><h3>'+title+'</h3>'+fees.filter(f=>B().category(f)===k).map(f=>'<label class="bi-line"><input type="checkbox" data-bi-item="fee" value="'+esc(f.id)+'" '+(isSelected('fee',f.id)?'checked':'')+'> '+esc(f.name)+' <b>'+f.amount+' '+esc(C().currencyLabel(D()))+'</b></label>').join('')+'<button type="button" data-bi-definition="classFees">فتح تعريف رسوم الفصل</button></section>';
 $('biDefinitions').innerHTML='<p class="sw-muted">تبقى اختيارات كل قسم محفوظة عند فتح قسم آخر، ولا تدخل الفاتورة إلا الأقسام المحددة أعلاه.</p>'+(chosen('tuition')?feeGroup('tuition','الرسوم الدراسية والأخرى'):'')+(chosen('uniform')?feeGroup('uniform','تعريفات الزي لهذا الفصل'):'')+(chosen('book')?'<section class="sw-card"><h3>كتب الفصل بأسعار البيع</h3>'+E().select('biWarehouse','المخزن',rows('schoolWarehouses').filter(C().active),selectedWarehouse,'اختر المخزن')+'<div>'+bookLines435(cid)+'</div><button type="button" data-bi-definition="textbooksV12">فتح تعريف الكتب وأسعار البيع</button></section>':'')+(chosen('transport')?'<section class="sw-card"><h3>مسارات الباص ورسومها</h3><label>المسار<select id="biRoute"><option value="auto" '+(selectedRoute==='auto'?'selected':'')+'>خط السير المرتبط بكل طالب</option>'+rows('routes').filter(C().active).map(r=>'<option value="'+esc(r.id)+'" '+(C().same(r.id,selectedRoute)?'selected':'')+'>'+esc(r.name)+' - '+esc(r.fee??r.amount??r.monthlyFee??r.price??r.cost??'غير مسعّر')+'</option>').join('')+'</select></label><p>في الفواتير الجماعية يمكن احتساب خط مختلف لكل طالب حسب ارتباطه بالمواصلات.</p><button type="button" data-bi-definition="routes">فتح تعريف خطوط السير</button></section>':'');
 if($('biWarehouse'))$('biWarehouse').onchange=()=>{captureDefinitions();renderDefinitions();};
 d.querySelectorAll('[data-bi-definition]').forEach(b=>b.onclick=()=>{if(!w.confirm('فتح التعريفات وإغلاق مسودة الفاتورة الحالية؟'))return;$('erpDialog')?.remove();w.go(b.dataset.biDefinition);});
 }
 function read(){captureDefinitions();const cid=$('biClass').value,term=$('biTerm').value,fees=B().definitions(D(),cid,term),allowed=(type,id)=>{if(type==='book')return chosen('book');if(type!=='fee')return false;const fee=fees.find(x=>C().same(x.id,id)),category=fee&&B().category(fee);return category==='tuition'&&chosen('tuition')||category==='uniform'&&chosen('uniform');},selections=[...selectedItems].map(key=>{const at=key.indexOf('::');return{type:key.slice(0,at),id:key.slice(at+2)};}).filter(x=>allowed(x.type,x.id));if(chosen('transport'))selections.push({type:'transport',id:selectedRoute||'auto'});return {batchId,number:$('biNumber').value.trim(),date:$('biDate').value,dueDate:$('biDue').value,classId:cid,term,discount:$('biDiscount').value,...($('biSiblingDiscount473')?.checked===false?{applySiblingDiscount:false}:{}),studentIds:batch?[...d.querySelectorAll('[data-bi-student]:checked')].map(x=>x.value):[$('biStudent').value].filter(Boolean),warehouseId:selectedWarehouse,selections};}
 function stockTable(stock){return stock?.length?'<h3>فحص مخزون الكتب قبل الحفظ</h3>'+E().table(['الكتاب','المخزن','المطلوب','المتاح قبل الدفعة','المتبقي بعد الدفعة'],stock.map(x=>[esc(x.bookName),esc(x.warehouseName),x.requested,x.available,x.remaining??x.available-x.requested])):'';}
 $('biPreviewButton').onclick=()=>{try{const spec=read(),r=B().preview(D(),U(),spec);reviewed=JSON.stringify(spec);$('erpError').textContent='';$('erpError').hidden=true;$('biPreview').innerHTML=stockTable(r.stock)+'<h3>'+r.count+' فاتورة - الإجمالي '+r.total+' '+esc(C().currencyLabel(D()))+'</h3>'+E().table(['الطالب','البنود والتعريفات','الإجمالي'],r.invoices.map(x=>[esc(x.studentName),x.items.map(l=>esc(l.definitionName||l.name)+' ('+l.unitPrice+')').join('<br>'),x.total]));}catch(e){reviewed='';$('biPreview').innerHTML=stockTable(e.details);const error=$('erpError');error.textContent=e.message;error.hidden=false;error.scrollIntoView?.({block:'start',behavior:'smooth'});error.focus?.({preventScroll:true});}};
 refresh();
}
d.addEventListener('click',e=>{const b=e.target.closest('[data-erp="batch-invoice"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();try{open(true);}catch(x){w.toast?.(x.message);}},true);
w.SchoolBilling={open};
if(w.SchoolErp){const editInvoiceForm=w.SchoolErp.invoiceForm;w.SchoolErp.invoiceForm=function(id=''){const editId=String(id??'').trim();if(!editId)return editInvoiceForm.call(w.SchoolErp,'');const existing=(D().invoices||[]).find(x=>C().same(x.id,editId));if(!existing)throw Error('تعذر العثور على الفاتورة المراد تعديلها. أعد فتح قائمة الفواتير وحاول مرة أخرى.');if(typeof editInvoiceForm!=='function')throw Error('محرر الفاتورة غير متاح.');return editInvoiceForm.call(w.SchoolErp,existing.id);};}
})(window,document);
