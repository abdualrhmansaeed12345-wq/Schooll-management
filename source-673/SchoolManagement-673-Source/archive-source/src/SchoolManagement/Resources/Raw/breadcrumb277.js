(function(w,d){
'use strict';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let currentRoute='dashboard';
const financeRoutes=new Set(['feesHubV15','financeV8','invoices','payments','expenses','ledgerCenter250','accountingV12','installments250','partners250','onlinePaymentReview275','bookPurchases']);
const financeNames=/فاتور|سند|صندوق|بنك|حساب|قيد|مصروف|ايراد|إيراد|قسط|أقساط|مشتريات|دفعات|المراجعة المالية/;
function item(route){const key=w.SchoolNavigation?.canonical?.(route)||route;return w.SchoolNavigation?.catalogAll?.().find(x=>x.route===key)||null;}
function path(title){
 const actual=w.SchoolBack?.inspect?.().current?.route;if(actual&&item(actual))currentRoute=w.SchoolNavigation?.canonical?.(actual)||actual;const x=item(currentRoute),parts=[];
 if(financeRoutes.has(currentRoute)||x?.group==='الإدارة المالية'){
  parts.push({label:'الإدارة المالية',route:'feesHubV15'});
  if(title!=='مركز الإدارة المالية')parts.push({label:'مركز الإدارة المالية',route:'feesHubV15'});
  if(/صندوق|بنك|حساب/.test(title)&&title!=='مركز الإدارة المالية')parts.push({label:'الحسابات',route:'financeV8'});
 }else if(x&&x.group!=='الرئيسية')parts.push({label:x.group,route:''});
 if(x&&x.label!==title&&parts[parts.length-1]?.label!==x.label)parts.push({label:x.label,route:currentRoute});
 if(title&&parts[parts.length-1]?.label!==title)parts.push({label:title,route:''});
 return parts.length?parts:[{label:title||'الرئيسية',route:''}];
}
function draw(title){const nav=d.getElementById('schoolBreadcrumb277');if(!nav)return;const parts=path(title);nav.innerHTML=parts.map((x,i)=>'<span class="bc277-segment">'+(i<parts.length-1&&x.route?'<button type="button" data-bc277-route="'+e(x.route)+'">'+e(x.label)+'</button>':'<span '+(i===parts.length-1?'aria-current="page"':'')+'>'+e(x.label)+'</span>')+'</span>').join('<span class="bc277-separator" aria-hidden="true">‹</span>');}
function routeOf(route){if(typeof route==='string'&&route)currentRoute=w.SchoolNavigation?.canonical?.(route)||route;}
function install(){
 const bar=d.querySelector('#shellView > .topbar');if(bar&&!d.getElementById('schoolBreadcrumb277')){const nav=d.createElement('nav');nav.id='schoolBreadcrumb277';nav.className='school-breadcrumb277';nav.setAttribute('aria-label','مسار الشاشة');bar.insertAdjacentElement('afterend',nav);}
 if(typeof w.setContent==='function'&&!w.setContent.breadcrumb277){const base=w.setContent;let lastTitle,lastRoute,lastUser;
 w.setContent=function(title,html){const found=w.SchoolNavigation?.catalogAll?.().find(x=>x.label===title);if(found)routeOf(found.route);const sameScreen=lastTitle===title && lastRoute===currentRoute && lastUser===w.currentUser;
 const positions=[];
 if(sameScreen){for(let el=d.getElementById('content');el;el=el.parentElement)if(el.scrollTop||el.scrollLeft)positions.push([el,el.scrollTop,el.scrollLeft]);}
 const out=base.apply(this,arguments);draw(title);
 for(const [el,top,left] of positions){el.scrollTop=top;el.scrollLeft=left;}
 lastTitle=title;lastRoute=currentRoute;lastUser=w.currentUser;return out;};w.setContent.breadcrumb277=true;try{setContent=w.setContent}catch(_){}}
 if(typeof w.go==='function'&&!w.go.breadcrumb277){const base=w.go;w.go=function(route){routeOf(route);return base.apply(this,arguments)};w.go.breadcrumb277=true;try{go=w.go}catch(_){}}
 if(w.SchoolV1393Revision?.go&&!w.SchoolV1393Revision.go.breadcrumb277){const base=w.SchoolV1393Revision.go;w.SchoolV1393Revision.go=function(route){routeOf(route);return base.apply(this,arguments)};w.SchoolV1393Revision.go.breadcrumb277=true;}
 draw(d.getElementById('headerTitle')?.textContent||'الرئيسية');
 const portal=d.getElementById('schoolPortal');if(portal){const renderPortal=()=>{const main=portal.querySelector(':scope > .sp-main'),header=portal.querySelector(':scope > .sp-header');if(!main||!header)return;const title=main.querySelector('h1,h2')?.textContent?.trim()||'الرئيسية',role=portal.dataset.role,root={parent:'بوابة ولي الأمر',student:'بوابة الطالب',teacher:'بوابة المعلم',classHead:'بوابة رئيس الفصل'}[role]||'بوابة المدرسة';let nav=portal.querySelector(':scope > .school-breadcrumb277');if(!nav){nav=d.createElement('nav');nav.className='school-breadcrumb277 portal-breadcrumb277';nav.setAttribute('aria-label','مسار الشاشة');header.insertAdjacentElement('afterend',nav)}const markup='<span>'+e(root)+'</span><span class="bc277-separator" aria-hidden="true">‹</span><span aria-current="page">'+e(title)+'</span>';if(nav.innerHTML!==markup)nav.innerHTML=markup;};new MutationObserver(renderPortal).observe(portal,{childList:true,subtree:true});renderPortal();}
}
d.addEventListener('click',event=>{const button=event.target.closest('[data-bc277-route]');if(!button)return;event.preventDefault();(w.SchoolV1393Revision?.go||w.go)?.(button.dataset.bc277Route)});
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
