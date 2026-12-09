(function(w,d){
'use strict';
if(w.SchoolBottomAppearanceV56)return;
const selectors='#v12TopTabs button,#schoolPortal .sp-nav button,.role-bottom-nav button,.portal-bottom-tabs button';
function colors(){const s=getComputedStyle(d.documentElement);return {text:s.getPropertyValue('--app-bottom-text').trim()||'#264e73',icon:s.getPropertyValue('--app-bottom-icon').trim()||'#07999f',active:s.getPropertyValue('--app-bottom-active').trim()||'#123b62',background:s.getPropertyValue('--app-bottom-background').trim()||'#ffffff'};}
function apply(){if(!d.body)return;const buttons=d.querySelectorAll(selectors);if(!buttons.length)return;const c=colors();buttons.forEach(button=>{const selected=button.classList.contains('active')||button.classList.contains('is-active')||button.classList.contains('v135-active')||button.getAttribute('aria-current')==='page';button.style.setProperty('color',c.text,'important');button.style.setProperty('background-color',selected?c.active:'transparent','important');button.querySelectorAll('b,strong,small').forEach(label=>label.style.setProperty('color',c.text,'important'));const icon=button.querySelector(':scope > span:first-child,.pt-tab-icon,svg');if(icon){icon.style.setProperty('color',c.icon,'important');icon.querySelectorAll?.('svg,path,circle,rect,line,polyline,polygon').forEach?.(shape=>{shape.style.setProperty('color',c.icon,'important');if(shape.getAttribute('stroke')&&shape.getAttribute('stroke')!=='none')shape.style.setProperty('stroke',c.icon,'important');});}});}
let queued=false;function schedule(){if(queued)return;queued=true;w.requestAnimationFrame(()=>{queued=false;apply();});}
function install(){if(d.body&&!d.body.dataset.bottomAppearanceV56){d.body.dataset.bottomAppearanceV56='1';new MutationObserver(records=>{
 const nav='#v12TopTabs,#schoolPortal .sp-nav,.role-bottom-nav,.portal-bottom-tabs';
 for(const change of records){
  if(change.target.closest?.(nav)||Array.from(change.addedNodes||[]).some(node=>node.nodeType===1&&(node.matches(nav)||node.querySelector(nav)))){schedule();break;}
 }
}).observe(d.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-current']});}const a=w.SchoolAppearance;if(a&&!a.__bottomV56&&typeof a.apply==='function'){const old=a.apply;a.apply=function(){const result=old.apply(this,arguments);if(result!==false)schedule();return result;};a.__bottomV56=true;}apply();}
w.SchoolBottomAppearanceV56={apply};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();setTimeout(install,500);
})(window,document);
