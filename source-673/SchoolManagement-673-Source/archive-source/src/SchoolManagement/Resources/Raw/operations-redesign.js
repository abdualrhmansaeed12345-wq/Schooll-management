(function(w,d){
 'use strict';
 const ICON_STYLE_ID='school-operations-redesign-style';
 const actionRules=[
  {re:/إضافة|جديد|جديدة|إنشاء|إصدار|تسجيل دفعة|سند قبض|سند صرف|شراء جديدة/i,icon:'＋'},
  {re:/تعديل|تحرير|تغيير/i,icon:'✎'},
  {re:/حذف|إلغاء|إيقاف|أرشفة|عكس/i,icon:'🗑'},
  {re:/حفظ|ترحيل|اعتماد/i,icon:'✓'},
  {re:/طباعة|print/i,icon:'🖨'},
  {re:/تصدير|export/i,icon:'⇩'},
  {re:/استيراد|import/i,icon:'⇧'},
  {re:/عرض|فتح|تفاصيل/i,icon:'👁'},
  {re:/بحث|search/i,icon:'⌕'},
  {re:/إغلاق|رجوع|عودة/i,icon:'×'}
 ];
 const q=(s,r=d)=>r?.querySelector(s),qa=(s,r=d)=>[...(r?.querySelectorAll(s)||[])];
 const text=x=>String(x?.textContent||'').replace(/\s+/g,' ').trim();
 const db=()=>w.db||{};
 const user=()=>{try{return w.currentUser||(typeof currentUser!=='undefined'?currentUser:null)}catch(_){return w.currentUser||null}};
 const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
 const active=x=>!!x&&!x.deletedAt&&!x.cancelled&&x.status!=='cancelled'&&x.active!==false;
 const rows=k=>Array.isArray(db()[k])?db()[k]:[];
 function notify(message){if(typeof w.toast==='function')w.toast(message);else{const box=q('.toast');if(box){box.textContent=message;box.classList.add('show');setTimeout(()=>box.classList.remove('show'),2600);}}}

 function hasBookInvoice(studentId,bookId){
  const core=w.SchoolErpCore;
  if(typeof core?.hasBookInvoice==='function')return core.hasBookInvoice(db(),studentId,bookId);
  return rows('invoices').some(i=>active(i)&&same(i.studentId,studentId)&&(i.items||[]).some(l=>l.type==='book'&&same(l.bookId,bookId)&&Number(l.quantity||0)>0));
 }

 function decorateDistributionRows(){
  const box=q('#erpDistributionRows'),book=q('#erpDistributionBook');
  if(!box||!book?.value)return;
  // Build the entitlement set once.  Calling hasBookInvoice for every student
  // used to scan every invoice for every row and could freeze a large class.
  const allowedStudents=w.SchoolErpCore?.bookInvoiceStudents?.(db(),book.value)||new Set();
  qa('[data-book-receipt]',box).forEach(input=>{
   const allowed=allowedStudents.has(String(input.dataset.bookReceipt));
   const holder=input.closest('td')||input.parentElement;
   let note=holder&&q('.sr-book-invoice-note',holder);
   if(!allowed&&!input.checked){
    input.disabled=true;
    input.title='لا يمكن التوزيع قبل وجود فاتورة بهذا الكتاب للطالب';
    if(holder&&!note){note=d.createElement('small');note.className='sr-book-invoice-note';holder.appendChild(note);}
    if(note)note.textContent='تحتاج فاتورة';
   }else{
    input.disabled=false;
    input.removeAttribute('title');
    if(note)note.remove();
   }
  });
 }

 function installDistributionGuard(){
  d.addEventListener('change',function(e){
   const input=e.target?.closest?.('[data-book-receipt]');
   if(!input||!input.checked)return;
   const book=q('#erpDistributionBook')?.value;
   if(book&&hasBookInvoice(input.dataset.bookReceipt,book))return;
   e.preventDefault();e.stopImmediatePropagation();input.checked=false;input.disabled=true;
   notify('لا يمكن توزيع الكتاب قبل وجود فاتورة للطالب تحتوي على هذا الكتاب.');
   decorateDistributionRows();
  },true);
 }

 function nextShortNumber(kind,prefix,collection){
  const data=db();data.settings=data.settings||{};const counters=data.settings.documentNumberingCounters=data.settings.documentNumberingCounters||{};
  const pattern=new RegExp('^'+prefix.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(\\d{3,})$','i');
  const used=rows(collection).map(x=>String(x.number||'').trim()).map(n=>Number(n.match(pattern)?.[1]||0)).filter(Number.isFinite);
  const current=Number(counters[kind])||0,n=Math.max(current,...used,0)+1;counters[kind]=n;
  return prefix+String(n).padStart(3,'0');
 }
 function compactInput(input,kind,prefix,collection){
  if(!input||input.dataset.srCompactNumber)return;
  const value=String(input.value||'').trim();
  const isCompact=new RegExp('^'+prefix.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\d{3}$','i').test(value);
  const autoPattern=kind==='voucher'?/^(?:ق|ص|REC|PAY|FIN)-[A-Za-z0-9_-]{5,}$/i:new RegExp('^'+prefix.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'[A-Za-z0-9_-]{5,}$','i');
  if(!value||(!isCompact&&autoPattern.test(value))){input.value=nextShortNumber(kind,prefix,collection);input.dataset.srCompactNumber='1';}
 }
 function compactInvoiceNumbers(){
  const purchase=q('#erpNumber');
  if(purchase&&/^PUR-/i.test(purchase.value))compactInput(purchase,'purchase','PUR-','bookPurchases');
  else if(purchase&&/^INV-/i.test(purchase.value))compactInput(purchase,'invoice','INV-','invoices');
  compactInput(q('#biNumber'),'invoice','INV-','invoices');
  const legacy=q('#ivNumber'),modalTitle=text(q('.modal-mask .modal-head,.modal-head'));
  if(legacy&&/فاتورة طالب جديدة|إصدار فاتورة/i.test(modalTitle))compactInput(legacy,'invoice','INV-','invoices');
  const sf=q('#sfNumber');
  if(sf){const prefix=/^(?:ق|REC)-/i.test(sf.value)?'REC-':'PAY-';compactInput(sf,'voucher',prefix,'financialVouchers');}
 }

 function iconFor(label){return actionRules.find(x=>x.re.test(label))?.icon||'';}
 // Preserve original controls and listeners. Never infer an action from its icon alone.
 const hasWords=value=>/[A-Za-z\u0621-\u064a\u066e-\u06d3]{2}/u.test(value||'');
 const actionNames={
  'data-v56-comms':{close:'إغلاق'},
  'data-v60-scroll':{top:'أعلى',bottom:'أسفل'},
  'data-v56-account':{close:'إغلاق',reverse:'عكس القيد','remove-line':'حذف السطر'},
  'data-sp':{notifications:'الإشعارات',logout:'تسجيل الخروج',close:'إغلاق',sync:'تحديث البيانات',more:'المزيد'},
  'data-ap':{close:'إغلاق',up:'تحريك لأعلى',down:'تحريك لأسفل'},
  'data-sd-command':{search:'بحث',menu:'القائمة',notifications:'الإشعارات'},
  'data-fc-action':{'batch-invoice':'فواتير جماعية','student-invoice':'فاتورة طالب',receipt:'سند قبض',payment:'سند صرف','purchase-invoice':'فاتورة مشتريات'}
 };
 function explicitLabel(button){
  const named=text(q('.sr-action-label',button));if(hasWords(named))return named;
  const labelled=(button.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>text(d.getElementById(id))).join(' ').trim();
  for(const label of [button.dataset.actionLabel,button.getAttribute('aria-label'),button.getAttribute('title'),labelled])if(hasWords(label))return String(label).trim();
  for(const [attribute,names]of Object.entries(actionNames)){const label=names[button.getAttribute(attribute)];if(label)return label;}
  if(button.matches('[data-repair-close],[data-tt-close],[data-r164-close]'))return 'إغلاق';
  const handler=(button.getAttribute('onclick')||'').trim();
  if(/^(?:SchoolV12\.)?closeModal\(/.test(handler))return 'إغلاق';
  if(/^toggleDrawer\(/.test(handler))return 'القائمة';
  if(/^globalSearch\(/.test(handler))return 'بحث';
  if(/^openTimetableForm\(0,/.test(handler))return 'إضافة حصة';
  if(/^v11ZoomOfficialResult\(-/.test(handler))return 'تصغير';
  if(/^v11ZoomOfficialResult\(\.?[0-9]/.test(handler))return 'تكبير';
  if(button.matches('.v11-picker-head>button,.v132-search-head>button'))return 'إغلاق';
  const copy=button.cloneNode(true);copy.querySelectorAll('svg,.sr-action-icon,[aria-hidden="true"]').forEach(x=>x.remove());const original=text(copy);return hasWords(original)?original:'';
 }
 function visibleWords(button,exclude=null){
  const walker=d.createTreeWalker(button,NodeFilter.SHOW_TEXT);let node;
  while((node=walker.nextNode())){if(!hasWords(node.nodeValue)||exclude?.contains(node))continue;
   // Localized captions live in a shadow root. Their hidden Arabic source still
   // belongs to legacy command handlers; inspect the rendered host for visibility.
   const caption=node.parentElement?.closest('school-ui-label');
   let parent=caption?.shadowRoot ? caption : node.parentElement,shown=true;
   while(parent&&parent!==button){
    if(parent.matches('svg,[aria-hidden="true"],[hidden]')){shown=false;break;}
    const css=getComputedStyle(parent);if(css.display==='none'||css.visibility==='hidden'||css.fontSize==='0px'){shown=false;break;}parent=parent.parentElement;}
   if(shown)return true;
  }return false;
 }
 function shortLabel(button,label){return button.closest('.topbar')?({'فتح القائمة':'القائمة','القائمة الرئيسية':'القائمة','البحث الشامل':'بحث','البحث الشامل في النظام':'بحث','فتح البحث':'بحث'})[label]||label:label;}
 function decorateActionButtons(roots){
  const seen=new Set(),targets=roots?.length?roots:[d],updates=[];
  // Read visibility for the whole batch before changing any label or class.
  // Interleaving those writes with getComputedStyle forced layout per button.
  targets.forEach(root=>{
   const buttons=[];if(root?.nodeType===1&&root.matches?.('button,[role="button"]'))buttons.push(root);
   qa('button,[role="button"]',root).forEach(button=>buttons.push(button));
   for(const button of buttons){
    if(seen.has(button))continue;seen.add(button);
    if(button.id==='schoolExpand306'||button.id==='schoolSyncIndicator328'||button.closest('#schoolScale307,svg')||button.matches('input,select,textarea'))continue;
    // The sidebar owns these labels, including collapsed mobile sections.
    // Appending another label makes its structural observer rebuild the button.
    if(button.matches('[data-sn-route]')&&q('.sn-child-label,.sn-home-label',button))continue;
    const old=q('.sr-action-label',button);
    // Navigation supplies its own visible caption, even while the drawer is closed.
    if(button.matches('summary[data-sn-group],#v12TopTabs button[data-sr-route],[data-sr-top-quick-add]')){
     if(old&&button.dataset.srRecoveredLabel==='1')updates.push({button,old,remove:true});
     continue;
    }
    // A workspace/theme can reveal the original caption after recovery ran.
    // Remove only our generated fallback; keep the control and its listeners.
    if(old&&button.dataset.srRecoveredLabel==='1'&&visibleWords(button,old)){updates.push({button,old,remove:true});continue;}
    if(old&&hasWords(text(old))){const fresh=button.dataset.srRecoveredLabel==='1'&&(button.getAttribute('aria-label')||button.title);updates.push({button,old,label:hasWords(fresh)?shortLabel(button,fresh):null});continue;}
    if(visibleWords(button))continue;
    const label=explicitLabel(button);if(label)updates.push({button,old,label,newLabel:true});
   }
  });
  for(const {button,old,label,newLabel,remove} of updates){
   if(remove){old.remove();button.classList.remove('sr-labeled-control');delete button.dataset.srRecoveredLabel;continue;}
   const span=old||d.createElement('span');span.className='sr-action-label';
   const shown=label?shortLabel(button,label):null;if(shown&&span.textContent!==shown)span.textContent=shown;
   span.removeAttribute('aria-hidden');span.removeAttribute('hidden');if(!old)button.appendChild(span);
   button.classList.add('sr-labeled-control');
   if(newLabel){button.dataset.srRecoveredLabel='1';if(!button.getAttribute('aria-label'))button.setAttribute('aria-label',label);if(!button.title)button.title=label;}
  }
 }

 function ensureGlobalSearch(){
  if(!user()&&q('#loginView:not(.hidden)'))return;
  const top=q('#shellView>.topbar,.topbar,.appbar');if(!top)return;
  let button=q('[data-sd-command="search"],.sr-global-search,button[aria-label*="بحث"],button[onclick*="globalSearch"]',top);
  if(button){
   if(!button.classList.contains('sr-global-search'))button.classList.add('sr-global-search');
   if(button.title!=='البحث الشامل')button.title='البحث الشامل';
   if(button.getAttribute('aria-label')!=='البحث الشامل')button.setAttribute('aria-label','البحث الشامل');
   return;
  }
  button=d.createElement('button');button.type='button';button.className='icon-btn sr-global-search';button.setAttribute('aria-label','البحث الشامل');button.title='البحث الشامل';button.textContent='⌕';
  button.addEventListener('click',function(e){e.preventDefault();const fn=w.SchoolNavigation?.search||w.globalSearch; if(typeof fn==='function')fn();});
  const holder=q('.sd-header-buttons',top)||top;holder.appendChild(button);
 }

 function injectStyle(){
  if(q('#'+ICON_STYLE_ID))return;
  const style=d.createElement('style');style.id=ICON_STYLE_ID;style.textContent=`
   .sr-icon-action,body .sr-labeled-control{width:auto!important;min-width:0!important;max-width:100%;height:auto!important;min-height:38px;padding:7px 10px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;line-height:1.5!important;font-size:12px!important;vertical-align:middle;gap:6px!important;box-sizing:border-box;white-space:normal!important;flex-shrink:1;overflow-wrap:anywhere}
   .sr-action-icon{display:block;line-height:1;font-size:16px}body .sr-action-label{display:inline!important;visibility:visible!important;opacity:1!important;font-size:12px!important;line-height:1.5!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;max-width:100%;min-width:0}
   .sr-book-invoice-note{display:block;color:#b04b20;font-size:9px;margin-top:3px;white-space:nowrap}
   .erp-focus-row>td{background:#fff8dc!important;transition:background .35s ease}
   .sr-global-search{position:relative}.sd-header-buttons [data-sd-command="search"].sr-global-search{display:grid!important}.sr-global-search:focus-visible{outline:3px solid #f4c65e;outline-offset:2px}
   @media(max-width:520px){.sr-icon-action,body .sr-labeled-control{min-height:40px;padding:7px 9px!important;font-size:12px!important}.sr-action-icon{font-size:15px}.sd-header-buttons{flex-wrap:wrap!important;gap:5px!important}}

   body #shellView .topbar .sd-header-buttons .sr-labeled-control{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:66px!important;width:auto!important;height:auto!important;min-height:42px!important;gap:5px!important;padding:7px 9px!important;overflow:visible!important;flex:0 1 auto!important}
   body #shellView .topbar .sd-header-buttons .sr-action-label,body #schoolPortal .sp-header-actions .sr-action-label{position:static!important;inset:auto!important;transform:none!important;width:auto!important;min-width:0!important;height:auto!important;white-space:normal!important;text-indent:0!important;clip:auto!important;clip-path:none!important;overflow:visible!important;flex:0 1 auto!important}
   body #schoolPortal .sp-header{flex-wrap:wrap!important;gap:8px!important}
   body #schoolPortal .sp-header-actions{display:flex!important;flex-wrap:wrap!important;gap:6px!important;min-width:0!important}
   body #schoolPortal .sp-header-actions .sr-labeled-control{min-width:72px!important;width:auto!important;height:auto!important;min-height:42px!important}
   body button[data-v60-scroll].sr-labeled-control{display:flex!important;flex-direction:column!important;gap:1px!important;width:100%!important;min-width:0!important;min-height:40px!important;padding:3px 1px!important}
   body button[data-v60-scroll] .sr-action-label{font-size:9px!important;white-space:nowrap!important;line-height:1.3!important}
   @media(max-width:760px){body #shellView .topbar{flex-wrap:wrap!important;align-items:center!important;height:auto!important;min-height:0!important}body #shellView .topbar .sd-top-brand{flex:1 1 100%!important;width:100%!important;max-width:100%!important}body #shellView .topbar .sd-header-buttons{display:flex!important;flex-wrap:wrap!important;justify-content:flex-start!important;gap:5px!important;width:100%!important;flex:1 1 100%!important;min-width:0!important}body #shellView .topbar .sd-header-buttons .sr-labeled-control{flex:1 1 65px!important;min-width:65px!important;max-width:100%!important}body #shellView .topbar .sd-header-buttons button{max-width:100%!important}}


   @media(max-width:760px){body #shellView .topbar .sd-header-buttons .sr-labeled-control{flex-direction:column!important;gap:2px!important;min-height:54px!important;padding:6px 8px!important}body #shellView .topbar .sd-header-buttons .sr-action-label{white-space:nowrap!important;overflow-wrap:normal!important;font-size:11px!important;line-height:1.4!important;flex:none!important}body #shellView .topbar .sd-header-buttons .sr-labeled-control svg{width:21px!important;height:21px!important;flex:none!important}}

  `;d.head.appendChild(style);
 }

 let observer,scheduled=false,running=false;
 const dirtyRoots=new Set();
 function queueRun(root){
  if(root)dirtyRoots.add(root);
  if(scheduled||running)return;
  scheduled=true;
  const execute=()=>{scheduled=false;run();};
  if(typeof w.requestAnimationFrame==='function')w.requestAnimationFrame(execute);else w.setTimeout(execute,16);
 }
 function run(){
  if(running)return;
  running=true;
  const roots=[...dirtyRoots].filter(node=>{
   if(!node.isConnected && node!==d)return false;
   for(let parent=node.parentNode;parent;parent=parent.parentNode)if(dirtyRoots.has(parent))return false;
   return true;
  });
  const initial=!dirtyRoots.size;dirtyRoots.clear();
  // The decorators change labels, notes and attributes themselves.  Pausing
  // the observer prevents those harmless writes from triggering repeated
  // whole-page scans while a large class distribution table is being built.
  observer?.disconnect();
  try{injectStyle();ensureGlobalSearch();compactInvoiceNumbers();decorateDistributionRows();if(initial||roots.length)decorateActionButtons(roots);}
  finally{running=false;observer?.observe(d.body,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['aria-label','title','disabled','class','hidden']});}
 }
 w.SchoolActionLabels={refresh:()=>queueRun(d),audit:()=>qa('button,[role="button"]').filter(b=>b.getBoundingClientRect().width>0&&b.getBoundingClientRect().height>0&&!visibleWords(b)&&!/^\d+$/.test(text(b))).map(b=>({tag:b.tagName,id:b.id,label:explicitLabel(b),html:b.outerHTML.slice(0,500)}))};
 installDistributionGuard();
 function start(){
  observer=new MutationObserver(records=>{
   records.forEach(record=>{
    const target=record.target?.nodeType===1?record.target:record.target?.parentElement;
    // This status button owns its label and is already excluded by the decorator.
    if(target?.closest?.('#schoolSyncIndicator328'))return;
    if(record.type==='attributes'&&record.oldValue!==undefined&&record.oldValue===target?.getAttribute?.(record.attributeName))return;
    if(record.type==='attributes'&&['class','hidden'].includes(record.attributeName)){
     if(target===d.body||target?.matches?.('#shellView,#v12TopTabs,.topbar,.sd-header-buttons'))dirtyRoots.add(target);
     else if(target?.closest?.('button,[role="button"]'))dirtyRoots.add(target.closest('button,[role="button"]'));
     return;
    }
    const owner=target?.closest?.('button,[role="button"]');
    if(owner){dirtyRoots.add(owner);return;}
    if(record.type==='attributes'){dirtyRoots.add(target||d);return;}
    for(const node of record.addedNodes){
     if(node.nodeType===1&&(node.matches('button,[role="button"],input,select,#erpDistributionRows')||node.querySelector('button,[role="button"],#erpDistributionRows')))dirtyRoots.add(node);
    }
   });
   if(dirtyRoots.size)queueRun();
  });
  run();
  w.addEventListener('resize',()=>{for(const host of qa('#v12TopTabs,#shellView .topbar,#schoolPortal .sp-header'))queueRun(host);});
 }
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);
