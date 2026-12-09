(function(w,d){
 'use strict';
 if(w.__schoolLiveStudentInvoiceDesign)return;
 w.__schoolLiveStudentInvoiceDesign=true;

 const q=(selector,root=d)=>root?.querySelector(selector);
 const qa=(selector,root=d)=>[...(root?.querySelectorAll(selector)||[])];
 const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 const number=value=>Number(String(value??'').replace(/[^0-9.-]/g,''))||0;
 const money=value=>number(value).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const currency=()=>w.SchoolErpCore?.currencyLabel?.(w.db||{})||w.db?.settings?.currencyName||w.db?.settings?.baseCurrency||'';
 const value=(id,root=d)=>q('#'+id,root)?.value||'';
 const selected=(id,root=d)=>q('#'+id,root)?.selectedOptions?.[0]?.textContent?.trim()||'—';

 function title(icon,text){return '<div class="si-live-title"><span aria-hidden="true">'+icon+'</span><strong>'+text+'</strong></div>';}
 function card(icon,text,kind){const node=d.createElement('section');node.className='si-live-card '+(kind||'');node.innerHTML=title(icon,text);return node;}
 function category(form,key){return !!q('[data-bi-category="'+key+'"]',form)?.checked;}

 function readSpec(form){
  const single=q('#biStudent',form);
  const studentIds=single?[single.value].filter(Boolean):qa('[data-bi-student]:checked',form).map(input=>input.value);
  const selections=qa('[data-bi-item]:checked',form).map(input=>({type:input.dataset.biItem,id:input.value}));
  if(category(form,'transport'))selections.push({type:'transport',id:value('biRoute',form)||'auto'});
  return {
   batchId:'DESIGN-PREVIEW',number:value('biNumber',form).trim(),date:value('biDate',form),dueDate:value('biDue',form),
   classId:value('biClass',form),term:value('biTerm',form),discount:value('biDiscount',form),studentIds,
   warehouseId:value('biWarehouse',form),selections
  };
 }

 function fallbackLines(form){
  const lines=qa('[data-bi-item]:checked',form).map(input=>{
   const label=input.closest('label');
   const amount=number(q('b',label)?.textContent);
   const text=(label?.textContent||'بند رسوم').replace(/\s+/g,' ').replace(String(q('b',label)?.textContent||''),'').trim();
   return {name:text||'بند رسوم',quantity:1,unitPrice:amount};
  });
  if(category(form,'transport'))lines.push({name:'رسوم النقل',quantity:1,unitPrice:0});
  return lines;
 }

 function model(form){
  const spec=readSpec(form),fallback=fallbackLines(form);
  try{
   const result=w.SchoolBillingCore?.preview?.(w.db,w.currentUser,spec);
   const invoice=result?.invoices?.[0];
   if(invoice){
    const lines=(invoice.items||[]).map(item=>({
     name:item.definitionName||item.name||'بند رسوم',quantity:Number(item.quantity||1),unitPrice:Number(item.unitPrice||0)
    }));
    const gross=lines.reduce((sum,line)=>sum+line.quantity*line.unitPrice,0);
    const total=Number(invoice.total);
    return {spec,lines,gross,discount:Number(invoice.discount??spec.discount)||0,total:Number.isFinite(total)?total:Math.max(0,gross-(Number(spec.discount)||0)),valid:true};
   }
  }catch(_){/* The original review button remains the authority for validation. */}
  const gross=fallback.reduce((sum,line)=>sum+line.quantity*line.unitPrice,0),discount=Math.max(0,number(spec.discount));
  return {spec,lines:fallback,gross,discount,total:Math.max(0,gross-discount),valid:false};
 }

 function render(form){
  const data=model(form),summary=q('#siLiveSummary',form),paper=q('#siLivePaper',form);
  if(summary){
   summary.innerHTML=title('▦','ملخص المبلغ')+
    '<div class="si-live-summary-rows">'+
     '<div><span>إجمالي الرسوم</span><b>'+money(data.gross)+' <small>'+esc(currency())+'</small></b></div>'+
     '<div class="is-discount"><span>إجمالي الخصومات</span><b>'+money(data.discount)+' <small>'+esc(currency())+'</small></b></div>'+
     '<div class="is-net"><span>المبلغ بعد الخصم</span><b>'+money(data.total)+' <small>'+esc(currency())+'</small></b></div>'+
     '<div><span>المبلغ المدفوع</span><b>0.00 <small>'+esc(currency())+'</small></b></div>'+
     '<div class="is-remaining"><span>المبلغ المتبقي</span><b>'+money(data.total)+' <small>'+esc(currency())+'</small></b></div>'+
    '</div>';
  }
  if(!paper)return;
  const school=String(w.db?.settings?.schoolName||w.db?.settings?.name||'نظام المدارس');
  const student=selected('biStudent',form),className=selected('biClass',form),term=selected('biTerm',form);
  const items=data.lines.length?data.lines.map((line,index)=>'<div class="si-live-paper-line"><small>'+String(index+1)+'</small><span>'+esc(line.name)+(line.quantity>1?' <em>× '+line.quantity+'</em>':'')+'</span><b>'+money(line.quantity*line.unitPrice)+' '+esc(currency())+'</b></div>').join(''):'<div class="si-live-paper-empty">اختر الطالب وبنود الرسوم لتظهر معاينة الفاتورة.</div>';
  paper.innerHTML='<div class="si-live-paper-head"><div class="si-live-paper-mark">▤</div><div><b>'+esc(school)+'</b><small>فاتورة طالب</small></div><div class="si-live-paper-number"><span>رقم الفاتورة</span><strong>'+esc(value('biNumber',form)||'—')+'</strong></div></div>'+
   '<div class="si-live-paper-meta"><div><small>التاريخ</small><b>'+esc(value('biDate',form)||'—')+'</b></div><div><small>تاريخ الاستحقاق</small><b>'+esc(value('biDue',form)||'—')+'</b></div><div><small>الطالب</small><b>'+esc(student)+'</b></div><div><small>الصف / الفصل</small><b>'+esc(className)+'</b></div><div><small>الفصل الدراسي</small><b>'+esc(term)+'</b></div><div><small>حالة المعاينة</small><b class="'+(data.valid?'is-approved':'')+'">'+(data.valid?'محسوبة من النظام':'حدد البنود للمراجعة')+'</b></div></div>'+
   '<div class="si-live-paper-lines">'+items+'</div>'+
   '<div class="si-live-paper-total"><span>المبلغ المستحق</span><b>'+money(data.total)+' '+esc(currency())+'</b></div>';
 }

 function decorate(form){
  if(form.dataset.siLiveDecorated)return;
  const dialog=q('#erpDialog'),fields=q(':scope > .cfg-grid',form),students=q('#biStudents',form),definitions=q('#biDefinitions',form),categories=qa(':scope > .sw-toolbar',form).find(node=>q('[data-bi-category]',node));
  const previewButton=q('#biPreviewButton',form),preview=q('#biPreview',form),submit=q('[type="submit"]',form),error=q('#erpError',form);
  if(!dialog||!fields||!students||!definitions||!categories||!previewButton||!preview||!submit)return;
  form.dataset.siLiveDecorated='1';
  dialog.classList.add('si-live-dialog');
  q('section[role="dialog"]',dialog)?.classList.add('si-live-modal');
  fields.classList.add('si-live-fields');

  const information=card('✎','بيانات الفاتورة','si-live-information');
  fields.parentNode.insertBefore(information,fields);information.appendChild(fields);
  const studentCard=card('◉','بيانات الطالب','si-live-student');
  information.after(studentCard);studentCard.appendChild(students);
  const categoriesCard=card('▤','أنواع الرسوم','si-live-categories');
  studentCard.after(categoriesCard);categoriesCard.appendChild(categories);
  const itemsCard=card('▦','تفاصيل الرسوم','si-live-items');
  categoriesCard.after(itemsCard);itemsCard.appendChild(definitions);

  const layout=d.createElement('div');layout.className='si-live-bottom-grid';itemsCard.after(layout);
  const summary=card('▦','ملخص المبلغ','si-live-summary-card');summary.id='siLiveSummary';
  const review=card('◉','معاينة الفاتورة','si-live-review-card');
  const paper=d.createElement('div');paper.id='siLivePaper';paper.className='si-live-paper';
  const systemReview=d.createElement('div');systemReview.className='si-live-system-review';systemReview.innerHTML='<div class="si-live-system-review-title"><b>مراجعة الفواتير والإجمالي</b><small>هذه الخطوة الأصلية مطلوبة قبل الحفظ.</small></div>';
  systemReview.append(previewButton,preview);
  review.append(paper,systemReview);layout.append(summary,review);

  const actions=d.createElement('div');actions.className='si-live-actions';submit.parentNode.insertBefore(actions,submit);
  if(error)actions.appendChild(error);actions.appendChild(submit);

  let queued=false;
  const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;render(form);});};
  form.addEventListener('input',schedule);form.addEventListener('change',schedule);previewButton.addEventListener('click',()=>setTimeout(schedule,0));
  const refreshObserver=new MutationObserver(schedule);
  refreshObserver.observe(students,{childList:true,subtree:true});refreshObserver.observe(definitions,{childList:true,subtree:true});refreshObserver.observe(preview,{childList:true,subtree:true});
  render(form);
 }

 function run(){const form=q('#erpDialog #erpForm');if(form&&q('#biNumber',form)&&q('#biDefinitions',form))decorate(form);}
 const observer=new MutationObserver(run);
 // The dialog itself is attached to body. Watching its whole subtree caused
 // every table update to schedule another invoice render.
 function start(){run();observer.observe(d.body,{childList:true});}
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);
