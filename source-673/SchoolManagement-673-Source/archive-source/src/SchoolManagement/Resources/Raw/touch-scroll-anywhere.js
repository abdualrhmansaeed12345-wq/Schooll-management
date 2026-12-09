/* Native bidirectional touch scrolling. Never intercept touches, taps, selection or pinch zoom. */
(function(w,d){'use strict';
if(w.SchoolTouchLayout)return;
let pending=false,observer;const watched=new WeakSet();
const wrappers='.table-wrap,.sg-scroll,.sw-table,.sp-table-wrap,.sd-table-wrap,.v12-table-wrap,.v1393t-table-wrap,.v1393t-report-table,.v56-table,.v60-table-wrap,.fc-table,.sl-screen-table,.eg-scroll,.exam-grid-scroll';
const preview='.sl-page,.ct-paper,.wallet-card,.school-wallet-card,[data-print-paper],#slPages,#ccPreview';
function panRegion(el){if(!el||el.matches('html,body,#content,#shellView'))return;el.classList.add('school-native-pan');if(!el.hasAttribute('tabindex'))el.tabIndex=0;if(!el.hasAttribute('aria-label'))el.setAttribute('aria-label','جدول قابل للتمرير باللمس أفقياً وعمودياً');}
function enhanceTable(table){if(table.closest(preview)||table.closest('table table')||table.matches('[data-no-touch-wrap]'))return;let host=table.parentElement;if(!host)return;if(!host.matches(wrappers+',.school-native-pan')&&!host.matches('td,th')){const wrap=d.createElement('div');wrap.className='school-table-scroll';host.insertBefore(wrap,table);wrap.appendChild(table);host=wrap;}if(host.matches('td,th'))return;panRegion(host);}
function viewport(){const vv=w.visualViewport,style=d.documentElement.style;for(const [key,value]of [['--school-view-height',(vv?vv.height:w.innerHeight)+'px'],['--school-view-top',(vv?vv.offsetTop:0)+'px']])if(style.getPropertyValue(key)!==value)style.setProperty(key,value);const keyboard=!!vv&&w.innerHeight-vv.height>140&&!!d.activeElement?.matches('input,textarea,[contenteditable=true]');d.body?.classList.toggle('school-keyboard-open',keyboard);}
function refresh(){if(!d.body)return;pending=false;observer?.disconnect();try{d.querySelectorAll('#content table,#schoolPortal table,.sw-dialog table,.v56-modal table,.tw-modal table,.tdp-modal table,.v12-modal table,#modalRoot table').forEach(enhanceTable);d.querySelectorAll(wrappers).forEach(el=>{if(!el.closest(preview))panRegion(el);});viewport();}finally{observer?.observe(d.body,{childList:true,subtree:true});}}
function queue(){if(pending)return;pending=true;w.requestAnimationFrame(refresh);}
function install(){observer=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1)))queue();});refresh();w.addEventListener('resize',queue,{passive:true});w.visualViewport?.addEventListener('resize',viewport,{passive:true});w.visualViewport?.addEventListener('scroll',viewport,{passive:true});d.addEventListener('focusin',viewport);d.addEventListener('focusout',()=>w.setTimeout(viewport,100));}
w.__schoolTouchScrollAnywhere=true;w.SchoolTouchLayout={refresh,viewport,version:2,nativeGestures:true};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
