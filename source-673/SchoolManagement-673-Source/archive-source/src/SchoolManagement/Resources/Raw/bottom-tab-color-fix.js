(function(w,d){
  'use strict';
  const apply=()=>{const buttons=d.querySelectorAll('#v12TopTabs button');if(!buttons.length)return;const root=getComputedStyle(d.documentElement),normal=root.getPropertyValue('--app-bottom-text').trim()||'#49647a',active=root.getPropertyValue('--app-on-bottom-active').trim()||normal;buttons.forEach(button=>{const color=button.classList.contains('active')||button.classList.contains('v135-active')?active:normal;button.style.setProperty('color',color,'important');button.querySelectorAll('b').forEach(label=>label.style.setProperty('color',color,'important'));});};
  let queued=false;const schedule=()=>{if(queued)return;queued=true;w.requestAnimationFrame(()=>{queued=false;apply();});};
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',apply,{once:true});else apply();
  new MutationObserver(schedule).observe(d.documentElement,{attributes:true,attributeFilter:['style','class']});
  new MutationObserver(schedule).observe(d.body,{childList:true});
  w.SchoolBottomTabColors={apply};
})(window,document);
