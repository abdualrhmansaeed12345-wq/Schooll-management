(function(w,d){
  'use strict';
  const pad=n=>String(n).padStart(2,'0');
  const date=()=>{const x=new Date();return x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate());};
  const apply=()=>d.querySelectorAll('input[type="date"]:not([data-date-optional="true"])').forEach(input=>{if(!input.value)input.value=date();});
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',apply,{once:true});else apply();
  const watch=root=>root&&new MutationObserver(apply).observe(root,{childList:true});
  watch(d.getElementById('content'));watch(d.body);
  w.SchoolDateDefaults={today:date,apply};
})(window,document);
