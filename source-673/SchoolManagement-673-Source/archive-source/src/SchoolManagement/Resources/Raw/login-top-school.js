(function(w,d){
 'use strict';
 if(w.__schoolLoginTopNameLoaded)return;
 w.__schoolLoginTopNameLoaded=true;
 const q=(s,r=d)=>r?.querySelector(s);
 function name(){const s=w.db?.settings||{};return s.schoolName||s.name||'نظام إدارة المدارس المتكامل';}
 function apply(){
  const title=q('#spLoginSchoolName');if(title)title.textContent=name();
  const version=w.SchoolUpdateNotice250?.VERSION,footer=q('.sp-login-footer>span');
  if(footer&&version)footer.textContent=footer.textContent.replace(/\d+\.\d+\.\d+/,version);
 }
 function start(){apply();w.addEventListener('school:session',apply);}
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);



