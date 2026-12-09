(function(w){
'use strict';
function open(id){
 if(w.SchoolErp?.invoiceForm)return w.SchoolErp.invoiceForm(id==null?'':id);
 throw Error('خدمة فاتورة الطالب لم تكتمل تهيئتها.');
}
w.openStudentInvoice=open;
w.SchoolStudentInvoiceEntry={open};
})(window);