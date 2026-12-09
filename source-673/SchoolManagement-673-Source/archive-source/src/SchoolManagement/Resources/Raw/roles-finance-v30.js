(function(w,d){
  'use strict';
  const copyRecord725=value=>w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(value):structuredClone(value);
  const C=()=>w.SchoolErpCore,W=()=>w.SchoolWorkspaceCore,E=()=>w.SchoolErp,D=()=>w.db||{},U=()=>w.currentUser||{},$=id=>d.getElementById(id);
  const rows=k=>Array.isArray(D()[k])?D()[k]:[], same=(a,b)=>a!=null&&b!=null&&String(a)===String(b), esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const role=()=>C()?.role(U())||String(U().role||'');
  const staffName=s=>C()?.name(s)||s?.fullName||s?.name||'';
  const accountLabel=a=>(a.name||a.title||a.id)+' — '+(a.type==='bank'?'بنك':'صندوق نقدي');
  const isRoot=u=>!!u&&C()?.admin(u)&&(u.isFullAdmin===true||C()?.role(u)==='admin'||String(u.username||'').toLowerCase()==='admin'||C()?.role(u)==='manager'&&!u.branchId&&!D().settings?.branchScoped&&!D().v12?.branchScope250);
  const manageable=u=>!!u&&(same(u.id,U().id)?isRoot(U()):(!isRoot(u)||isRoot(U())&&rows('users').some(x=>isRoot(x)&&x.active!==false&&!same(x.id,u.id))));
  const field=(id,label,value='',type='text',extra='')=>'<label class="v30-field"><span>'+esc(label)+'</span><input id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
  const select=(id,label,items,selected='',empty='اختر')=>'<label class="v30-field"><span>'+esc(label)+'</span><select id="'+id+'"><option value="">'+esc(empty)+'</option>'+items.map(x=>'<option value="'+esc(x.id)+'" '+(same(x.id,selected)?'selected':'')+'>'+esc(x.label||x.name||x.fullName||x.id)+'</option>').join('')+'</select></label>';
  function permissionsHtml(old,selectedRole){
    if(selectedRole==='tailor')return '<p>الخياط: عرض سياسات الزي وطلبات التفصيل المعتمدة المسندة إلى مورده فقط، دون مالية أو صلاحيات مخزون أو سجلات أخرى.</p>';
    if(selectedRole==='manager')return '<p class="sw-muted">مدير الفرع يدير بيانات الفرع المرتبط بحسابه فقط؛ حدد الفرع في البيانات الأساسية.</p>';
    if(['admin','schoolManager'].includes(selectedRole))return '<p class="sw-muted">هذا الدور يدير نطاق المدرسة كاملاً حسب مستوى الحساب، ولا يحتاج تحديداً يدوياً لكل قسم.</p>';
    const template=w.SchoolRolePermissions292Core?.template(D(),selectedRole,true);
    if(template)return '<p class="sw-muted">تُطبّق صلاحيات دور «'+esc(template.name||selectedRole)+'» من شاشة الأدوار والصلاحيات.</p>';
    const temp={role:selectedRole==='schoolManager'?'manager':selectedRole,active:true,officePermissions:same(selectedRole,old?.role)?old?.officePermissions||{}:{}};
    return (selectedRole==='registrar'?'<p>لتسجيل طالب في السنة الحالية، فعّل العرض والإضافة في ملفات الطلاب، وحدد نطاق المدرسة أو الفرع. عند استخدام قالب دور، اختر شاشة «تسجيل لهذا العام» في تبويباته.</p>':'')+'<div class="v30-permissions-scroll"><table class="v30-permissions"><thead><tr><th>القسم</th><th>عرض</th><th>إضافة</th><th>تعديل</th><th>حذف</th><th>تصدير</th><th>إعداد</th></tr></thead><tbody>'+Object.entries(C().modules||{}).map(([m,label])=>'<tr><th>'+esc(label)+'</th>'+['view','add','edit','delete','export','configure'].map(a=>'<td><input type="checkbox" data-v30-module="'+esc(m)+'" data-v30-action="'+a+'" '+((selectedRole==='driver'?w.SchoolPortalCore?.can?.(D(),temp,m,a):C().can(D(),temp,m,a))?'checked':'')+' aria-label="'+esc(label)+' '+a+'"></td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  }
  const financialRole=r=>['accountant','cashier'].includes(r);
  const defaultFund=user=>String(user.financialAccountId||user.cashboxId||user.assignedFinancialAccountId||user.accountId||'');
  const fundIds=values=>[...new Set(values.filter(v=>v!=null&&v!=='').map(String))].sort();
  function eligibleFunds(branch){
    const finance=w.SchoolFinanceCore;
    return rows('financialAccounts').filter(a=>finance.active(a)&&finance.accountInBranch(a,branch));
  }
  function fundFields(branch,primary,allowed){
    const accounts=eligibleFunds(branch).map(a=>({id:a.id,label:accountLabel(a)}));
    const choices=accounts.map(a=>'<label><input type="checkbox" data-v30-allowed-account value="'+esc(a.id)+'" '+(allowed.includes(String(a.id))?'checked':'')+'>'+esc(a.label)+'</label>').join('');
    const unavailable=primary&&!accounts.some(a=>same(a.id,primary));
    return select('ofFinancialAccount','الصندوق / الحساب المالي',accounts,primary,'اختر الصندوق أو الحساب')+
      '<fieldset class="v30-allowed-accounts"><legend>الصناديق والبنوك المسموحة</legend>'+choices+'</fieldset>'+
      (unavailable?'<p class="sw-muted">الحساب المالي السابق غير متاح لهذا الفرع. اختر حسابًا فعالًا لتنفيذ عمليات جديدة.</p>':'');
  }
  function account(id){
    if(!isRoot(U()))throw Error('إدارة المستخدمين متاحة لمدير النظام ومدير المدرسة فقط.');
    const old=rows('users').find(x=>same(x.id,id))||{};
    const openedDatabase=D(),openedActor=U(),openedEpoch=w.__workspaceEpoch,openedImage=JSON.stringify(old);
    if(id&&(old.id==null||!manageable(old)))throw Error('هذا الحساب محمي ولا يمكن تعديله من الحساب الحالي.');
    const allRoles=Object.fromEntries(w.SchoolAccountManagement292.roleOptions(D()).filter(x=>!['parent','student'].includes(x.value)).map(x=>[x.value,x.label]));
    const initialRole=C()?.role(old)==='admin'?'admin':old.role==='manager'&&!old.branchId?'schoolManager':old.role||'employee',branches=w.SchoolAccountManagement292.activeBranches(D()).map(x=>({id:x.id,label:x.name}));
    const ownManager=!!id&&same(old.id,U().id)&&isRoot(U());
    const needsDeviceKey=role=>!['admin','tailor'].includes(role);
    const initiallyActive=old.active!==false&&old.disabled!==true&&old.accountStatus!=='disabled';
    const oldPrimary=defaultFund(old),oldAllowed=fundIds([oldPrimary,...(Array.isArray(old.allowedFinancialAccountIds)?old.allowedFinancialAccountIds:[])]);
    const staffChoices=()=>rows('staff').filter(s=>s.active!==false&&!s.deletedAt).map(s=>({id:s.id,label:staffName(s)}));
    const deviceKey680=id?'':Array.from(w.crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
    const html='<div class="v30-user-form"><nav class="v30-user-tabs" aria-label="تبويبات إضافة المستخدم">'+[['identity','البيانات الأساسية'],['permissions','الصلاحيات والتبويبات'],['finance','الصندوق المالي']].map(([k,t],i)=>'<button type="button" data-v30-user-tab="'+k+'" class="'+(!i?'active':'')+'">'+t+'</button>').join('')+'</nav><section data-v30-user-panel="identity" class="v30-user-panel is-active"><div class="v30-user-grid">'+select('ofStaff','الموظف المرتبط',staffChoices(),old.staffId,'اختر الموظف')+field('ofName','الاسم',old.name||old.fullName||'')+field('ofUsername','اسم المستخدم بالإنجليزية',old.username||'')+select('ofRole','الدور',Object.entries(allRoles).map(([rid,label])=>({id:rid,label})),initialRole)+select('ofTailor','الخياط / المورد المرتبط',rows('suppliers').filter(s=>s.active!==false&&!s.deletedAt).map(s=>({id:s.id,label:s.name||s.fullName||s.id})),old.tailorSupplierId,'اختر المورد')+select('ofBranch','الفرع — إلزامي لمدير الفرع',branches,old.branchId,'كل المدرسة / غير محدد')+(!id?field('ofPassword','كلمة المرور — حروف وأرقام','','password','minlength="7"')+field('ofDeviceKey680','رمز اعتماد أول جهاز — سلّمه لصاحب الحساب',deviceKey680,'text','readonly dir="ltr"'): ownManager?'<button type="button" id="ofOwnPassword720">تغيير كلمة مروري</button>': old.deviceKeyHash680&&needsDeviceKey(initialRole)?field('ofExistingDevice687','رمز اعتماد أول جهاز','','text','readonly dir="ltr"'): '')+'<label class="v30-field v30-check"><span>الحساب</span><input type="checkbox" id="ofActive" '+(initiallyActive?'checked':'')+'> حساب فعال</label></div></section><section data-v30-user-panel="permissions" class="v30-user-panel"><div id="ofPermissions">'+permissionsHtml(old,initialRole)+'</div></section><section data-v30-user-panel="finance" class="v30-user-panel"><div id="ofAccountWrap">'+(financialRole(initialRole)?fundFields(old.branchId,oldPrimary,oldAllowed):'')+'</div><p class="sw-muted">يمكن ربط صندوق وبنوك محددة. يرى المحاسب سنداته فقط ولا تظهر له أرصدة الحسابات.</p></section></div>'+(!id?'':'<div class="sw-toolbar">'+'<button type="button" data-sw="share" data-id="'+esc(id)+'">إرسال بيانات الدخول</button><button type="button" data-sw="print-credentials" data-id="'+esc(id)+'">طباعة بيانات الدخول</button>'+E().button('account-reset','تعيين كلمة جديدة',id)+(manageable(old)?E().button('account-toggle',old.active===false?'تفعيل الحساب':'توقيف الحساب',id):'')+E().button('account-delete','حذف الحساب',id)+'</div>');
    let pending527=null,lastGridRole='',lastFundRole=initialRole,lastFundBranch=String(old.branchId||'');
    const chosenIds=()=>fundIds([...d.querySelectorAll('[data-v30-allowed-account]:checked')].map(x=>x.value));
    const fundDrafts=new Map();
    let fundsEdited=false;
    const checkContext=()=>{
      if(D()!==openedDatabase||U()!==openedActor||w.__workspaceEpoch!==openedEpoch||!isRoot(U())||
        !isRoot(rows('users').find(row=>same(row.id,U().id)))||
        (id&&JSON.stringify(rows('users').find(row=>same(row.id,id)))!==openedImage))
        throw Error('تغيرت الجلسة أو بيانات المستخدم منذ فتح النموذج. أغلقه وأعد فتحه.');
    };
    const complete528=()=>{if(D()!==pending527.database||U()!==pending527.actor)throw Error('تغيرت المدرسة أو الجلسة أثناء تأكيد حفظ الحساب.');if(pending527.temporary528)w.SchoolWorkspace?.rememberCreatedCredential528?.(pending527.user528,pending527.temporary528,pending527);pending527=null;};
    E().modal(id?'إدارة مستخدم إداري':'إضافة مستخدم إداري',html,async()=>{
      if(pending527){if(D()!==pending527.database||U()!==pending527.actor)throw Error('تغيرت المدرسة أو الجلسة أثناء حفظ الحساب.');if(await w.SchoolOfflineData?.committed?.()===false)throw Error('لم يؤكد الجهاز حفظ الحساب؛ أعد المحاولة.');complete528();return {skipRefresh:true};}

      checkContext();
      const staff=rows('staff').find(x=>same(x.id,$('ofStaff')?.value)),selectedRole=$('ofRole')?.value||initialRole,username=String($('ofUsername')?.value||'').trim().toLowerCase(),fullName=String($('ofName')?.value||'').trim(),accountId=financialRole(selectedRole)?$('ofFinancialAccount')?.value||'':'';
      if(!['admin','tailor'].includes(selectedRole)&&!staff)throw Error('حدد الموظف المرتبط بالمستخدم.');
      if(!fullName)throw Error('اكتب اسم المستخدم.');
      if(!/^[a-z][a-z0-9._-]{1,39}$/.test(username))throw Error('اسم المستخدم يجب أن يكون إنجليزياً من خانتين على الأقل.');
      if(rows('users').some(x=>!same(x.id,id)&&String(x.username||'').toLowerCase()===username))throw Error('اسم المستخدم مكرر.');
      const branchId=['schoolManager','tailor'].includes(selectedRole)?'':$('ofBranch')?.value||'';
      const active=$('ofActive')?.checked!==false,roleChanged=initialRole!==selectedRole;
      const scopeChanged=String(old.branchId||'')!==String(branchId),finance=financialRole(selectedRole);
      if(id&&!manageable(rows('users').find(x=>same(x.id,id))))throw Error('الحساب محمي.');
      const allowedFinancialAccountIds=fundIds([accountId,...chosenIds()]);
      const assignFunds=finance&&(!id||roleChanged||scopeChanged||fundsEdited||!initiallyActive&&active);
      const validateFunds=()=>{
        if(!assignFunds)return;
        if(active&&!accountId)throw Error('حدد الصندوق أو الحساب المالي لهذا المستخدم.');
        const eligible=eligibleFunds(branchId);
        if(allowedFinancialAccountIds.some(key=>!eligible.some(a=>same(a.id,key))))
          throw Error('اختر حسابات مالية فعالة من الفرع المحدد أو من حسابات المدرسة المشتركة.');
      };
      validateFunds();
      const officePermissions=!id||roleChanged?{}:copyRecord725(old.officePermissions||{});
      let permissionChanged=false;
      d.querySelectorAll('[data-v30-module]').forEach(input=>{
        const module=input.dataset.v30Module,action=input.dataset.v30Action;
        const changed=typeof input.defaultChecked==='boolean'&&input.checked!==input.defaultChecked;
        if(!id||roleChanged||changed||selectedRole==='archivist'&&['students','documents'].includes(module)&&officePermissions[module]?.[action]===undefined){
          officePermissions[module]={...(officePermissions[module]||{}),[action]:input.checked};
        }
        permissionChanged=permissionChanged||changed;
      });
      const moneyChanged=assignFunds&&(oldPrimary!==accountId||JSON.stringify(oldAllowed)!==JSON.stringify(allowedFinancialAccountIds));
      const form527=d.getElementById('erpForm'),formState527=()=>JSON.stringify([...form527.querySelectorAll('input,select')].map(x=>[x.id,x.value,x.checked])),formImage527=formState527(),epoch527=w.__workspaceEpoch;
      const database=D(),actor=U(),beforeUsers=database.users,prepared527=staff||!id||old.staffId!=null?{staffId:staff?.id||''}:{};
      if(!id||roleChanged||permissionChanged||selectedRole==='archivist')prepared527.officePermissions=officePermissions;
      if(assignFunds||roleChanged&&financialRole(initialRole))Object.assign(prepared527,{
        financialAccountId:accountId,cashboxId:accountId,assignedFinancialAccountId:accountId,
        allowedFinancialAccountIds:finance?allowedFinancialAccountIds:[]
      });
      const temporary528=!id?String($('ofPassword')?.value||''):'';
      if(!id){if(!String($('ofPassword')?.value||''))throw Error('اكتب كلمة مرور للمستخدم.');if(selectedRole==='admin')prepared527.schoolKeyFirstDevice720=true;
      if(needsDeviceKey(selectedRole)){
        const bytes=await w.crypto.subtle.digest('SHA-256',new TextEncoder().encode(deviceKey680));
        prepared527.deviceKeyHash680=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
        await w.SchoolWorkspace.saveIssuedCode687(prepared527.deviceKeyHash680,deviceKey680);
      }
      const credential={};await W().securePassword(credential,$('ofPassword').value,w.crypto);for(const k of ['passwordHash','passwordSalt','passwordAlgorithm','passwordVersion','passwordResetAt'])if(credential[k]!=null)prepared527[k]=credential[k];}
      if(D()!==database||U()!==actor||!isRoot(actor)||w.__workspaceEpoch!==epoch527||d.getElementById('erpForm')!==form527||formState527()!==formImage527||database.users!==beforeUsers)throw Error('تغيرت الحسابات أثناء تجهيز كلمة المرور؛ أعد فتح النموذج.');
      checkContext();validateFunds();
      if(w.__schoolNativeHost&&typeof w.SchoolOfflineData?.committed!=='function')throw Error('خدمة تأكيد الحفظ المحلي غير متاحة.');
      const beforeAudit=database.v12?.accountAudit292,beforeBranches=database.v12?.branches250,beforeLegacy=database.branches;
      database.users=w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(beforeUsers||[]):(beforeUsers||[]).map(user=>id&&same(user.id,id)?structuredClone(user):user);database.v12=database.v12||{};database.v12.accountAudit292=w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(beforeAudit||[]):(beforeAudit||[]).slice();if(beforeBranches)database.v12.branches250=copyRecord725(beforeBranches);if(beforeLegacy)database.branches=copyRecord725(beforeLegacy);
      try{const saved528=w.SchoolAccountManagement292.save(database,actor,id?database.users.find(x=>same(x.id,id)):null,{name:fullName,username,role:id&&selectedRole===initialRole&&initialRole==='admin'?old.role:selectedRole,staffId:staff?.id,tailorSupplierId:$('ofTailor')?.value,branchId,...(selectedRole==='registrar'&&(!id||roleChanged||scopeChanged)?{dataScope:branchId?'branch':'school'}:{}),...(!id||active!==initiallyActive?{active}:{}),prepared527});
        if(id&&!saved528.securityChanged&&!w.SchoolAccountManagement292.isProtected(saved528.user)&&(permissionChanged||moneyChanged))
          w.SchoolAccountManagement292.endSessions(database,actor,id,saved528.audit527.at);
        E().save((id?'تعديل':'إضافة')+' مستخدم إداري وربط الصندوق');pending527={database,actor,deviceKey680:needsDeviceKey(selectedRole)?deviceKey680:'',user528:saved528.user,temporary528,hash528:saved528.user.passwordHash,version528:saved528.user.passwordVersion};}
      catch(error){database.users=beforeUsers;if(beforeAudit===undefined)delete database.v12.accountAudit292;else database.v12.accountAudit292=beforeAudit;if(beforeBranches)database.v12.branches250=beforeBranches;if(beforeLegacy)database.branches=beforeLegacy;throw error;}
      if(await w.SchoolOfflineData?.committed?.()===false)throw Error('لم يؤكد الجهاز حفظ الحساب؛ أعد المحاولة.');complete528();
      w.SchoolWorkspace?.refreshSyncedLists?.();
      w.toast?.('تم حفظ المستخدم وبقيت الشاشة في إدارة المستخدمين.');
      return {skipRefresh:true};
    });
    const ownPassword=$('ofOwnPassword720');
    if(ownPassword)ownPassword.onclick=()=>{checkContext();w.SchoolPassword.show();};
    const codeField=$('ofExistingDevice687');
    if(codeField)w.SchoolWorkspace.readIssuedCode687(old).then(value=>{
      if(!codeField.isConnected)return;
      codeField.value=value;
      if(!value){
        codeField.readOnly=false;codeField.type='password';codeField.autocomplete='off';
        codeField.placeholder='أدخل الرمز السابق إن كان لديك';
        const keep=d.createElement('button');keep.type='button';keep.textContent='حفظ نسخة الرمز على هذا الجهاز';
        codeField.after(keep);
        keep.onclick=async()=>{
          keep.disabled=true;
          try{await w.SchoolWorkspace.retainIssuedCode687(old,codeField.value);if(codeField.isConnected){codeField.type='text';codeField.readOnly=true;keep.remove();}}
          catch(error){codeField.setCustomValidity(error.message);codeField.reportValidity();codeField.setCustomValidity('');}
          finally{keep.disabled=false;}
        };
      }
    }).catch(()=>{if(codeField.isConnected)codeField.placeholder='تعذر عرض الرمز لهذا الحساب';});
    const update=(syncIdentity=false)=>{const r=$('ofRole')?.value||initialRole,wrap=$('ofAccountWrap');const personalKey=$('ofDeviceKey680');
      if(personalKey)personalKey.closest('label').hidden=!needsDeviceKey(r);
      if(id&&w.SchoolAccountManagement292.isProtected(old)){
        $('ofRole').disabled=true;$('ofActive').disabled=true;
        if(!ownManager)$('ofUsername').readOnly=true;
      }
      if($('ofBranch')){const branch=$('ofBranch');branch.required=r==='manager';branch.disabled=['schoolManager','tailor'].includes(r);if(branch.disabled)branch.value='';if(id&&w.SchoolAccountManagement292.isProtected(old))branch.disabled=true;const heading=branch.closest?.('label')?.querySelector?.('span');if(heading)heading.textContent=r==='schoolManager'?'مدير المدرسة — يشمل كل فروع المدرسة':r==='manager'?'مدير الفرع — اختر الفرع (إلزامي)':'الفرع — اختياري حسب الدور';}const tailor=$('ofTailor'),staffField=$('ofStaff');if(tailor){tailor.required=r==='tailor';tailor.disabled=r!=='tailor';tailor.closest('label').hidden=r!=='tailor';}if(staffField){staffField.disabled=r==='tailor';staffField.closest('label').hidden=r==='tailor';if(r==='tailor')staffField.value='';}const branchValue=$('ofBranch')?.value||'',finance=financialRole(r),tab=d.querySelector('[data-v30-user-tab="finance"]');
      if(tab)tab.hidden=!finance;
      if(wrap){
        wrap.hidden=!finance;
        if(lastFundRole!==r||lastFundBranch!==branchValue){
          const previous=financialRole(lastFundRole)?{primary:$('ofFinancialAccount')?.value||'',allowed:chosenIds()}:null;
          if(previous)fundDrafts.set(lastFundBranch,previous);
          if(finance){
            const draft=fundDrafts.get(branchValue)||previous||{primary:'',allowed:[]};
            wrap.innerHTML=fundFields(branchValue,draft.primary,draft.allowed);
          }
        }
        wrap.onchange=()=>{fundsEdited=true;};
      }
      lastFundRole=r;lastFundBranch=branchValue;
      const p=$('ofPermissions');if(p&&lastGridRole!==r){p.innerHTML=permissionsHtml(old,r);lastGridRole=r;}
      const s=rows('staff').find(x=>same(x.id,$('ofStaff')?.value));if(syncIdentity&&s&&!id){$('ofName').value=staffName(s);$('ofUsername').value=w.SchoolWorkspaceCore?.unique?.(staffName(s),rows('users'))||$('ofUsername').value;}};
    $('ofRole').onchange=()=>update(false);$('ofStaff').onchange=()=>update(true);if($('ofBranch'))$('ofBranch').onchange=()=>update(false);update(false);
  }
  function installAccountForm(){if(w.SchoolOffice&&!w.SchoolOffice.account.__v30){w.SchoolOffice.account=account;w.SchoolOffice.account.__v30=true;}}
  function enhanceUsers(){const body=d.querySelector('.sw-directory');if(!body||!body.querySelector('#swAccountRows')||body.querySelector('[data-v30-users-tabs]'))return;const nav=d.createElement('nav');nav.dataset.v30UsersTabs='1';nav.className='v30-user-tabs v30-users-page-tabs';nav.innerHTML='<button type="button" class="active" data-v30-users-nav="accounts">الحسابات</button><button type="button" data-v30-users-nav="new">إضافة مستخدم إداري</button><button type="button" data-v30-users-nav="provision">إنشاء حسابات الدور</button><button type="button" data-v30-users-nav="permissions">الصلاحيات</button><button type="button" data-v30-users-nav="bindings">ارتباط الأجهزة</button>';body.insertBefore(nav,body.firstChild);}
  function officeRolePage(){const r=role(),config={archivist:[['yearsArchiveV1393R','أرشيف السنوات'],['students','أرشيف الطلاب'],['reports','تقارير الأرشيف']],accountant:[['financeV8','لوحة المالية'],['invoices','فواتير المبيعات'],['payments','سندات القبض والصرف'],['reports','التقارير المالية']],cashier:[['financeV8','لوحة الصندوق'],['payments','سندات القبض والصرف'],['reports','تقرير الصندوق']],storekeeper:[['inventory','المخزون'],['books','الكتب والمشتريات'],['reports','تقارير المخازن']]}[r];const content=d.getElementById('content'),cards=content?.querySelector('.ap-settings-cards');if(!config||!cards||content.querySelector('[data-v30-office-department]'))return;const dept=(C().departments||{})[r]||r;const hero=content.querySelector('.sw-hero');if(hero){const h=hero.querySelector('h2'),p=hero.querySelector('p');if(h)h.textContent='مرحباً بك يا '+dept;if(p)p.textContent=staffName(U())||U().name||U().username||'';}const section=d.createElement('section');section.dataset.v30OfficeDepartment='1';section.className='v30-department-panel';section.innerHTML='<h3>إدارة '+esc(dept)+'</h3><div class="v30-department-grid">'+config.map(x=>'<button type="button" data-v30-office-route="'+x[0]+'"><b>'+esc(x[1])+'</b><span>فتح الشاشة</span></button>').join('')+'</div>';cards.insertAdjacentElement('afterend',section);}
  function filterFinance(){const root=d.getElementById('sfPage');if(!root)return;const current=U(),r=role(),assigned=current.financialAccountId||current.cashboxId||current.assignedFinancialAccountId||'';const vouchers=rows('financialVouchers');if(!root.dataset.v30FinanceReady){const table=root.querySelector('table');if(table){const head=table.querySelector('thead tr');if(head&&!head.querySelector('[data-v30-creator-head]')){const th=d.createElement('th');th.dataset.v30CreatorHead='1';th.textContent='المحاسب / المرحّل';head.appendChild(th);}table.querySelectorAll('tbody tr').forEach(row=>{const number=String(row.cells[0]?.textContent||'').trim(),v=vouchers.find(x=>String(x.number||'')===number);const td=d.createElement('td');td.textContent=v?.createdByName||rows('users').find(u=>same(u.id,v?.createdBy))?.name||'—';row.appendChild(td);row.dataset.v30Creator=String(v?.createdBy||'');row.dataset.v30Account=String(v?.accountId||v?.financialAccountId||'');});}root.dataset.v30FinanceReady='1';}
    if(!root.querySelector('[data-v30-finance-scope]')){const banner=d.createElement('div');banner.dataset.v30FinanceScope='1';banner.className='v30-finance-scope';banner.textContent=['accountant','cashier'].includes(r)?'نطاق العمل: '+(rows('financialAccounts').find(a=>same(a.id,assigned))?.name||'الصندوق المرتبط بالحساب'):'يمكن للمدير مراجعة المحاسب المرحّل لكل عملية وتصفية السجل باسمه.';root.insertBefore(banner,root.firstChild);}
    if(financialRole(r)){
      const ids=new Set(fundIds([defaultFund(current),...(current.allowedFinancialAccountIds||[])]));
      const scopedIds=new Set(rows('financialAccounts').filter(a=>ids.has(String(a.id))&&w.SchoolFinanceCore.accountInBranch(a,current.branchId)).map(a=>String(a.id)));
      root.querySelectorAll('tbody tr[data-v30-account]').forEach(row=>{row.hidden=!scopedIds.has(row.dataset.v30Account)||row.dataset.v30Creator!==String(current.id);});root.querySelectorAll('.sw-grid .sw-card').forEach(card=>{const a=rows('financialAccounts').find(x=>card.textContent.includes(String(x.name||'')));if(a)card.hidden=!scopedIds.has(String(a.id));});}
    if(isRoot(current)&&!root.querySelector('[data-v30-creator-filter]')){const bar=root.querySelector('.sw-toolbar');if(bar){const sel=d.createElement('select');sel.dataset.v30CreatorFilter='1';sel.innerHTML='<option value="">كل المحاسبين المرحّلين</option>'+rows('users').filter(x=>['accountant','cashier'].includes(C().role(x))).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name||x.username)+'</option>').join('');bar.appendChild(sel);sel.onchange=()=>root.querySelectorAll('tbody tr[data-v30-creator]').forEach(row=>{row.hidden=!!sel.value&&row.dataset.v30Creator!==sel.value;});}}
  }
  function installFinanceScope(){const sf=w.SchoolFinance;if(!sf||!sf.show||sf.show.__v30Scope){return;}const original=sf.show;const wrapped=function(){const current=U(),assigned=current.financialAccountId||current.cashboxId||current.assignedFinancialAccountId||'',scoped=['accountant','cashier'].includes(role())&&assigned,core=w.SchoolFinanceCore,oldTotals=core?.unifiedTotals;if(scoped&&core&&oldTotals)core.unifiedTotals=(db,filters)=>oldTotals(db,{...(filters||{}),accountId:assigned});try{return original.apply(this,arguments);}finally{if(scoped&&core&&oldTotals)core.unifiedTotals=oldTotals;}};wrapped.__v30Scope=true;sf.show=wrapped;}
  function boot(){installAccountForm();installFinanceScope();enhanceUsers();officeRolePage();filterFinance();}
  d.addEventListener('click',e=>{const tab=e.target.closest('[data-v30-user-tab]');if(tab){const root=tab.closest('.v30-user-form');root?.querySelectorAll('[data-v30-user-tab]').forEach(x=>x.classList.toggle('active',x===tab));root?.querySelectorAll('[data-v30-user-panel]').forEach(x=>x.classList.toggle('is-active',x.dataset.v30UserPanel===tab.dataset.v30UserTab));return;}const nav=e.target.closest('[data-v30-users-nav]');if(nav){const a=nav.dataset.v30UsersNav;if(a==='new')return w.SchoolOffice?.account();if(a==='provision')return d.querySelector('[data-sw="provision"]')?.click();if(a==='permissions')return w.go?.('rolesPermissionsV1393R');if(a==='bindings')return d.querySelector('[data-sw="bindings"]')?.click();}const route=e.target.closest('[data-v30-office-route]');if(route)w.go?.(route.dataset.v30OfficeRoute);});
  new MutationObserver(boot).observe(d.getElementById('content')||d.body,{childList:true});boot();
})(window,document);
