'use strict';
const fs=require('fs');const file='Resources/Raw/erp.js';let s=fs.readFileSync(file,'utf8');
const before=" const form=$('erpForm'),warehouse=$('erpWarehouse')?.value||'';if(!form||!$('erpInvoiceItems'))return false;";
const after=" const form=$('erpForm'),warehouse=$('erpWarehouse')?.value||'';if(!form||!$('erpInvoiceItems')||!U()||form.dataset.stockSchool435!==String(D().settings?.schoolCode||'')||form.dataset.stockActor435!==String(U()?.id||''))return false;";
if(!s.includes(before))throw Error('Stock updater differs');s=s.replace(before,after);
const anchor="const host=$('erpInvoiceItems');if(!host)return;host.innerHTML=bookToolbar+pricingNote435";
if(!s.includes(anchor))throw Error('Stock rendering anchor missing');s=s.replace(anchor,"const host=$('erpInvoiceItems');if(!host)return;const stockForm435=$('erpForm');if(stockForm435){stockForm435.dataset.stockSchool435=String(D().settings?.schoolCode||'');stockForm435.dataset.stockActor435=String(U()?.id||'');}host.innerHTML=bookToolbar+pricingNote435");
const exportAnchor='w.SchoolErp={show,books,invoiceBookCatalog404';
const insert=`let stockRefreshTimer435=0;
function queueStockRefresh435(event){if(event?.detail?.businessChanged===false||!$('erpInvoiceItems'))return;clearTimeout(stockRefreshTimer435);stockRefreshTimer435=setTimeout(()=>{if(!d.hidden)refreshInvoiceStock435();},100);}
d.addEventListener('school-sync-applied',queueStockRefresh435);d.addEventListener('school-data-saved',queueStockRefresh435);
`;
if(!s.includes(exportAnchor))throw Error('ERP export not found');s=s.replace(exportAnchor,insert+exportAnchor);fs.writeFileSync(file,s);
let runner=fs.readFileSync('Tools/SourceDelivery435/Run-Tests435.ps1','utf8');runner=runner.replace('Tests/LocalLogin435/local-login.test.cjs','Tests/LocalLogin435/local-login.test.cjs Tests/StockWifi4352/stock-wifi.test.cjs');fs.writeFileSync('Tools/SourceDelivery435/Run-Tests435.ps1',runner);
console.log('Stock updates wired to verified local save/sync events; editable fields and pending operations remain unchanged.');
