/* Block local financial mutations inside an approved closed period before save/sync. */
(function(w){'use strict';if(w.SchoolFinancialClose250)return;
const L=()=>w.SchoolLedger250,D=()=>w.db;
function day(row){return String(row?.date||row?.transactionDate||row?.acquisitionDate||row?.createdAt||'').slice(0,10);}
function assertDay(value){if(value)L()?.assertOpen?.(D(),value);}
function wrap(api,name,resolve){const base=api?.[name];if(typeof base!=='function'||base.__close250)return;const fn=function(){const v=resolve?.apply(this,arguments);if(v)assertDay(v);return base.apply(this,arguments);};fn.__close250=true;api[name]=fn;}
function install(){
 const f=w.SchoolFinanceCore,e=w.SchoolErpCore;
 if(f){wrap(f,'post',function(d,u,input){return input?.date});for(const n of ['cancel','deleteVoucher'])wrap(f,n,function(d,u,id){return day((d?.financialVouchers||[]).find(x=>String(x.id)===String(id)))});wrap(f,'correct',function(d,u,id,input){assertDay(day((d?.financialVouchers||[]).find(x=>String(x.id)===String(id))));return input?.date});}
 if(e){wrap(e,'invoice',function(d,u,x){return x?.date});wrap(e,'updateInvoice',function(d,u,id,x){assertDay(day((d?.invoices||[]).find(v=>String(v.id)===String(id))));return x?.date});for(const n of ['cancelInvoice','deleteInvoice'])wrap(e,n,function(d,u,id){return day((d?.invoices||[]).find(x=>String(x.id)===String(id)))});wrap(e,'purchase',function(d,u,x){return x?.date});wrap(e,'updatePurchase',function(d,u,id,x){assertDay(day((d?.bookPurchases||[]).find(v=>String(v.id)===String(id))));return x?.date});for(const n of ['cancelPurchase','deletePurchase'])wrap(e,n,function(d,u,id){return day((d?.bookPurchases||[]).find(x=>String(x.id)===String(id)))});}

}
w.SchoolFinancialClose250={install};install();setTimeout(install,500);
})(window);
