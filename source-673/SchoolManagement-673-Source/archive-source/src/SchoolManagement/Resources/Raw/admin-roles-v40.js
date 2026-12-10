(function(w,d){
  'use strict';
  const ensure=()=>{
    const select=d.getElementById('ofRole');
    if(!select||select.dataset.v40Roles)return;
    [['accountant','محاسب'],['cashier','أمين الصندوق'],['archivist','مسؤول الأرشيف'],['storekeeper','أمين المخزن'],['viceprincipal','وكيل المدرسة'],['supervisor','مشرف'],['broadcastsupervisor','مشرف الإذاعة']].forEach(([value,label])=>{
      if(select.querySelector('option[value="'+value+'"]'))return;
      const option=d.createElement('option');option.value=value;option.textContent=label;select.appendChild(option);
    });
    select.dataset.v40Roles='1';
  };
  new MutationObserver(ensure).observe(d.body,{childList:true});
  ensure();
  w.SchoolAdminRolesV40={ensure};
})(window,document);
