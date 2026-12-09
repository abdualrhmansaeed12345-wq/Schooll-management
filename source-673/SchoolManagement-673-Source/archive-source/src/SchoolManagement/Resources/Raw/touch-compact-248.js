/* Reserve only the real visible fixed navigation height; do not intercept touch gestures. */
(function(w,d){'use strict';if(w.SchoolCompactTouch248)return;let queued=false;const observed=new WeakSet();
const resizer=w.ResizeObserver?new ResizeObserver(schedule):null;
function update(){queued=false;for(const table of d.querySelectorAll('.school-native-pan>table')){if(table.closest('.sl-page,.ct-paper,.school-wallet-card,[data-print-paper]'))continue;const row=table.querySelector('tr');const columns=row?[...row.children].reduce((n,x)=>n+(x.colSpan||1),0):0;if(columns>6){table.classList.add('school-wide-touch-table');const width=Math.min(columns*76,2200)+'px';if(table.style.getPropertyValue('--touch-table-min')!==width)table.style.setProperty('--touch-table-min',width);}}let reserve=12;const height=w.innerHeight||d.documentElement.clientHeight;
 for(const el of d.querySelectorAll('#v12TopTabs,#schoolPortal .sp-nav,.bottom-nav,[data-fixed-bottom-nav]')){if(resizer&&!observed.has(el)){observed.add(el);resizer.observe(el);}const r=el.getBoundingClientRect(),s=getComputedStyle(el);if(s.position==='fixed'&&s.visibility!=='hidden'&&s.display!=='none'&&r.width>0&&r.height>0&&r.bottom>=height-24&&r.top<height)reserve=Math.max(reserve,Math.ceil(height-r.top)+12);}
 if(d.documentElement.style.getPropertyValue('--school-bottom-reserve')!==reserve+'px')d.documentElement.style.setProperty('--school-bottom-reserve',reserve+'px');
}
function schedule(){if(!queued){queued=true;w.requestAnimationFrame(update);}}
function install(){update();new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true});w.addEventListener('resize',schedule,{passive:true});w.visualViewport?.addEventListener('resize',schedule,{passive:true});d.addEventListener('focusin',schedule);d.addEventListener('focusout',schedule);}
w.SchoolCompactTouch248={refresh:update,nativeGestures:true};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
