(function(w,d){
'use strict';
if(w.SchoolInvoiceTotalLiveV41)return;
w.SchoolInvoiceTotalLiveV41=true;
let pending=false;
function relevant(target){
 return !!target?.matches?.('[data-invoice-item],[data-invoice-fee-amount],#erpTransportEnabled,#erpTransportBus,#erpTransportRoute,#erpTransportFee,#erpDiscount,#v40TransportRoute,#v40TransportBus,#v40TransportFee,[data-v40-transport]');
}
function refresh(){
 pending=false;
 if(!d.getElementById('erpForm'))return;
 try{w.SchoolInvoicePaidTransportV40?.updateSummary?.();}catch(_){}
}
function schedule(target){
 if(!relevant(target)||pending)return;
 pending=true;
 const run=()=>w.setTimeout? w.setTimeout(refresh,0):refresh();
 w.requestAnimationFrame?w.requestAnimationFrame(run):run();
}
d.addEventListener('input',event=>schedule(event.target),true);
d.addEventListener('change',event=>schedule(event.target),true);
})(window,document);