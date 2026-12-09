(function(w,d){
'use strict';
function decorate(){
  const root=d.querySelector('#content .v55-reports');
  if(!root)return;
  const title=d.getElementById('headerTitle');
  if(title)title.textContent='مركز التقارير';
  root.querySelector('.v63-report-heading')?.remove();
}
function install(){
  const content=d.getElementById('content');
  if(!content)return;
  let queued=false;
  const run=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;decorate()})};
  new MutationObserver(run).observe(content,{childList:true,subtree:true});
  decorate();
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
}(window,document));
