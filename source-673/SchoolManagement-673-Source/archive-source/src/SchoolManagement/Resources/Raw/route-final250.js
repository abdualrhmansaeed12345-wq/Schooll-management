/* Release 250 owns window.go after all legacy route layers have loaded. */
(function(w,d){'use strict';if(w.SchoolRouteFinal250)return;
const routes=new Set(['salaryHandover413','studyTypes250','phonePolicy250','ledgerCenter250','installments250','partners250','branches250','branchReports250','rolesPermissionsV1393R']);
let baseGo=w.SchoolV1393Revision?.go||(typeof w.go==='function'?w.go:null),watch=0;
function direct(route,arg){
 if(route==='salaryHandover413')return w.SchoolSalaryHandover413?.show();
 if(route==='studyTypes250')return w.SchoolStudyTypes250?.show?.();
 if(route==='phonePolicy250')return w.SchoolPhonePolicy250?.show?.();
 if(route==='ledgerCenter250')return w.SchoolFinance250UI?.show?.('chart');
 if(route==='installments250')return w.SchoolFinance250UI?.show?.('installments');
 if(route==='partners250')return w.SchoolFinance250UI?.show?.('partners');
 if(route==='branches250')return w.SchoolBranches250?.show?.(false);
 if(route==='branchReports250')return w.SchoolBranches250?.show?.(true);
 if(route==='rolesPermissionsV1393R')return w.SchoolRoleTemplates250?.show?.();
}
function go250(route,arg){route=String(route||'');if(routes.has(route)){if(route!=='salaryHandover413'&&w.SchoolRoleTemplates250?.template(w.currentUser?.role)&&!w.SchoolRoleTemplates250.allowedRoute(route)){w.toast?.('ليست لديك صلاحية فتح هذا التبويب.');return;}w.SchoolBack?.enter(route,arg);return direct(route,arg);}const fn=w.SchoolV1393Revision?.go||baseGo;if(typeof fn==='function'&&fn!==go250)return fn.call(w,route,arg);}
function own(){
 const preferred=w.SchoolV1393Revision?.go;if(typeof preferred==='function'&&preferred!==go250)baseGo=preferred;
 try{
  const desc=Object.getOwnPropertyDescriptor(w,'go');
  if(!desc||desc.configurable){
   Object.defineProperty(w,'go',{configurable:true,enumerable:true,get(){return go250;},set(fn){/* Legacy setters cannot replace the 250 router. */}});
  }else w.go=go250;
 }catch{try{w.go=go250}catch{}}
 try{go=go250}catch{}
}
function bind(){own();clearInterval(watch);watch=setInterval(()=>{try{if(w.go!==go250)w.go=go250;try{if(go!==go250)go=go250}catch{}}catch{}},250);}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',()=>setTimeout(bind,0),{once:true});else setTimeout(bind,0);
[100,700,1800,3200,5200,8000,12000].forEach(ms=>setTimeout(own,ms));
d.addEventListener('school:session',own);d.addEventListener('visibilitychange',()=>{if(!d.hidden)own();});
w.SchoolRouteFinal250={bind,go:go250,routes:[...routes],owner:()=>w.go===go250};
})(window,document);
