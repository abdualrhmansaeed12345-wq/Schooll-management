(function(w,d){
 'use strict';
 const E=()=>w.SchoolErp,C=()=>w.SchoolErpCore,D=()=>w.db,esc=x=>E().esc(x),rows=k=>C().rows(D()),find=(k,id)=>C().find(D(),k,id),same=C().same;
 d.addEventListener('click',function(event){
  const button=event.target.closest('[data-erp="invoice-view"]');
  if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();
  const invoice=find('invoices',button.dataset.id);if(!invoice)return;
  const student=find('students',invoice.studentId),cls=find('classes',invoice.classId||C().studentClass(D(),invoice.studentId));
  const items=(invoice.items||[{name:invoice.description,quantity:1,unitPrice:invoice.amount||invoice.total}]).map(line=>{const route=line.routeId?find('routes',line.routeId):null,bus=line.busId?find('buses',line.busId):null;return '<tr><td>'+esc(line.name||'')+'</td><td>'+esc(line.definitionName||'')+'</td><td>'+esc(route?.name||'')+'</td><td>'+esc(bus?.name||bus?.plate||'')+'</td><td>'+esc(line.quantity||1)+'</td><td>'+esc(line.unitPrice||0)+'</td><td>'+esc(C().round((line.quantity||1)*(line.unitPrice||0)))+'</td></tr>';}).join('');
  const total=C().round(invoice.total||invoice.amount||0),paid=C().round(invoice.paid||0),cash=C().round(invoice.paidCash||0),bank=C().round(invoice.paidBank||0),remaining=w.SchoolFinanceCore?.remaining(invoice)??Math.max(0,total-paid);
  const content='<h2>فاتورة '+esc(invoice.number||'')+'</h2><p>'+esc(student?.name||invoice.studentName||'')+' — '+esc(cls?.name||'')+'</p><p>'+esc(invoice.date||'')+' · '+esc(invoice.term||'غير محدد')+'</p><div class="sw-table"><table><thead><tr><th>البند</th><th>التعريف</th><th>المسار</th><th>الحافلة</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead><tbody>'+items+'</tbody></table></div><div class="sw-grid"><div class="sw-card"><b>الإجمالي</b><h3>'+total+'</h3></div><div class="sw-card"><b>المدفوع</b><h3>'+paid+'</h3><small>نقدي: '+cash+' · بنكي: '+bank+'</small></div><div class="sw-card"><b>المتبقي</b><h3>'+remaining+'</h3></div></div>'+(Number(remaining)>0?'<p class="sw-muted">يمكن تسجيل دفعة جديدة من زر «تسجيل دفعة».</p>':'<p class="sw-success">الفاتورة مسددة بالكامل.</p>');
  E().modal('عرض الفاتورة',content+E().button('print-invoice','طباعة الفاتورة',invoice.id),()=>{});
 },true);
})(window,document);
