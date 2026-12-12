(function(w,d){
'use strict';
const copyRecord725=value=>w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(value):structuredClone(value);
const copyRows725=value=>w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(value):value.slice();
const C=w.SchoolWorkspaceCore, $=id=>d.getElementById(id), esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), D=()=>w.db||{}, U=()=>w.currentUser;
const labels={admin:'مدير النظام',manager:'مدير فرع',schoolManager:'مدير المدرسة',driver:'السائق',parent:'ولي الأمر',student:'الطالب',teacher:'المعلم',classHead:'رئيس الفصل',employee:'موظف',accountant:'محاسب',viceprincipal:'وكيل المدرسة',cashier:'أمين الصندوق',archivist:'مسؤول الأرشيف',storekeeper:'أمين المخزن',supervisor:'مشرف',floorsupervisor:'مشرف الدور',controller:'رئيس الكنترول',broadcastsupervisor:'مشرف الإذاعة'};
let route='', draft=[], passwords=new Map(), deviceKeys680=new Map(), session='', reportData=[], reportTitle='', rosterKind='students', backupStatus={};
let accountSelected=new Set(),shareBatch=[],sharePage=0,shareOpened=new Set(),passwordVersions=new Map(),credentialScopes528=new Map();
let directoryPage=0,selected=new Set(),directoryFocus='',directoryRows=[];const pageSize=10;
function directoryRole605(user){const role=C.role(user);return role==='manager'&&!String(user?.branchId||'').trim()?'schoolManager':role;}
let nativeDirectory326=null,directoryRequest326=0;
let accountCreateBusy390=false,draftPage392=0,accountJob415=null;
const rows=k=>C.rows(D(),k), button=(a,t,cl='',id='')=>`<button type="button" class="${cl}" data-sw="${a}" data-id="${esc(id)}">${t}</button>`;
function yearClasses(yearId=D().settings?.academicYearId){return(w.SchoolAcademicCore?.classes?.(D(),yearId)||rows('classes').filter(x=>!x.yearId&&!x.academicYearId||C.same(x.yearId||x.academicYearId,yearId))).filter(x=>x.active!==false&&!x.deletedAt&&!x.archived&&!x.archivedAt&&!['archived','deleted','stopped','cancelled'].includes(x.status));}
function refreshClassOptions(id,yearId=D().settings?.academicYearId){const field=$(id);if(!field)return;const selected=field.value,items=yearClasses(yearId),html='<option value="">جميع الفصول</option>'+items.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');if(field.innerHTML!==html){field.innerHTML=html;field.value=items.some(x=>C.same(x.id,selected))?selected:'';}}
function allowed(module,action='view'){return !!U()&&U().active!==false&&C.admin(U())&&(module!=='users'||!U().branchId||U().isFullAdmin===true||String(U().username||'').toLowerCase()==='admin');}
function requireRight(module,action='view'){if(!allowed(module,action))throw Error('لا توجد صلاحية لتنفيذ هذه العملية.');}
function msg(t){if(w.SchoolPortal)w.SchoolPortal.notify(t);else if(w.toast)w.toast(t);}
function save(reason){D().settings=D().settings||{};D().settings.autoCreateAccounts=false;if(w.saveDb)return w.saveDb(reason);else throw Error('الحفظ المحلي غير متاح.');}
function native(cmd){if(!w.__schoolNativeHost){msg('هذه الوظيفة متاحة داخل التطبيق المثبت.');return false;}w.schoolAppNavigate('schoolapp://'+cmd);return true;}
function page(title,sub,html,extra=''){if(w.closeDrawer)w.closeDrawer();const output=`<section class="sw-page ${extra}" dir="rtl"><header class="sw-hero"><small>إدارة المدرسة</small><h2>${esc(title)}</h2><p>${esc(sub)}</p></header>${html}</section>`;w.setContent(title,output);}
function dialog(title,html,foreground635=false){close();const el=d.createElement(foreground635?'dialog':'div');el.id='swDialog';el.className='sw-dialog sw-page'+(foreground635?' sw-credential-front635':'');el.dir='rtl';el.innerHTML=`<section role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sw-toolbar"><h3 style="flex:1">${esc(title)}</h3>${button('close','إغلاق')}</div>${html}<div id="swError" role="alert"></div></section>`;d.body.appendChild(el);if(foreground635){el.addEventListener('cancel',e=>{e.preventDefault();if($('swDialog')===el)close();});try{el.showModal();}catch(_){el.setAttribute('open','');}}const first=el.querySelector('input,select');if(first)first.focus({preventScroll:true});}
function close(){const el=$('swDialog');if(el)el.remove();draft=[];}
function formField(id,label,value='',type='text'){return `<div><label for="${id}">${esc(label)}</label><input id="${id}" type="${type}" value="${esc(value)}"></div>`;}

function stats(items){return '<div class="sw-metrics">'+items.map(([value,label,tone])=>'<div class="sw-metric '+(tone||'')+'"><span class="sw-metric-dot"></span><b>'+value+'</b><span>'+label+'</span></div>').join('')+'</div>';}
function initials(name){return String(name||'؟').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('');}
function pager(count){const pages=Math.max(1,Math.ceil(count/pageSize));directoryPage=Math.max(0,Math.min(directoryPage,pages-1));return '<div class="sw-pagination"><span>'+count+' سجل · صفحة '+(directoryPage+1)+' من '+pages+'</span><div>'+button('page-prev','‹ السابق')+button('page-next','التالي ›')+'</div></div>';}
function recordsTable(headers,body,title){return '<div class="sg-scroll"><table class="sg-table" aria-label="'+esc(title)+'"><thead><tr>'+headers.map((h,i)=>'<th scope="col" '+(i===0?'class="sg-check" data-sg-control':i===headers.length-1?'class="sg-actions" data-sg-control':'')+'>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';}
function accounts(){nativeDirectory326=null;directoryRequest326++;install();requireRight('users');directoryPage=0;directoryFocus='';const us=rows('users');page('المستخدمون وكلمات المرور','كل حساب في مكانه. وصول واضح وآمن إلى المدرسة.',
 stats([[us.length,'إجمالي الحسابات'],[us.filter(u=>u.active!==false).length,'حساب فعّال','mint'],[us.filter(u=>u.mustChangePassword||u.forcePasswordChange).length,'كلمة مرور مؤقتة','amber']])+
 '<p id="swAccountJob415" role="status">'+esc(accountJob415?.message||'')+'</p><div class="sw-directory-body"><div class="sw-directory-toolbar"><div><h3>حسابات المدرسة</h3><p>إدارة الدخول والتواصل مع أصحاب الحسابات</p></div><div class="sw-toolbar">'+button('security','الأمان والبصمة')+button('bulk-share','إرسال الحسابات عبر واتساب')+button('bulk-print-credentials465','طباعة بيانات الدخول')+'</div></div><div class="sw-filters"><div class="sw-search-field"><span>⌕</span><input id="swSearch" type="search" placeholder="ابحث بالاسم أو المستخدم أو الهاتف"></div><select id="swRole" aria-label="نوع الحساب"><option value="">جميع الأدوار</option>'+Object.keys(labels).map(r=>'<option value="'+r+'">'+labels[r]+'</option>').join('')+'</select><select id="swAccountClass" aria-label="الفصل الدراسي"><option value="">جميع الفصول</option>'+yearClasses().map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select><select id="swAccountStatus" aria-label="حالة الحساب"><option value="">كل الحالات</option><option value="active">فعّال</option><option value="inactive">موقوف</option></select><select id="swAccountSort" aria-label="ترتيب الحسابات"><option value="name-asc">الاسم: أ إلى ي</option><option value="name-desc">الاسم: ي إلى أ</option><option value="number-asc">الرقم: تصاعدي</option><option value="number-desc">الرقم: تنازلي</option></select></div><div class="sw-list-caption"><label><input type="checkbox" id="swSelectAccounts"> تحديد نتائج البحث</label>'+button('provision','＋ إنشاء حسابات','sw-primary')+'<button type="button" onclick="SchoolOffice.account()">إنشاء مستخدم إداري</button>'+'<span id="swAccountSelection"></span></div><div id="swAccountRows"></div><div id="swDirectoryPager"></div></div><div class="sw-secondary-links">'+button('permissions','تهيئة الأدوار والصلاحيات')+button('bindings','إدارة ارتباط الأجهزة')+'</div>','sw-directory');renderAccounts();}
function renderAccounts(){if(!$('swAccountRows'))return;const indexed={students:new Map(rows('students').map(x=>[String(x.id),x])),guardians:new Map(rows('guardians').map(x=>[String(x.id),x])),staff:new Map(rows('staff').map(x=>[String(x.id),x]))},phones=new Map(rows('users').map(u=>{const role=C.role(u),record=role==='parent'?indexed.guardians.get(String(u.guardianId)):role==='student'||role==='classHead'&&u.studentId&&!u.staffId&&!u.teacherId?indexed.students.get(String(u.studentId)):indexed.staff.get(String(u.staffId||u.teacherId));return[String(u.id),String(record&&(record.phone||record.mobile)||u.phone||'')];}));const classMap=C.accountClasses(D()),classNames=new Map(rows('classes').map(c=>[String(c.id),c.name])),classFilter=$('swAccountClass').value,query=C.norm($('swSearch').value),role=$('swRole').value,status=$('swAccountStatus').value;directoryRows=rows('users').filter(u=>(!query||C.norm([u.name,u.username,phones.get(String(u.id))].join(' ')).includes(query))&&(!role||directoryRole605(u)===role)&&(!status||(status==='active'?u.active!==false:u.active===false))&&(!classFilter||(classMap.get(String(u.id))||[]).includes(classFilter))&&(!directoryFocus||C.same(u.id,directoryFocus)));directoryRows=C.sortDirectory(directoryRows,$('swAccountSort')?.value);const html=pager(directoryRows.length);$('swAccountRows').innerHTML=recordsTable(['تحديد','الاسم','اسم المستخدم','الدور','الفصل','الهاتف','الحالة','الإجراءات'],visibleDirectoryRows326().map(u=>'<tr class="sw-person '+(accountSelected.has(String(u.id))?'is-selected':'')+'" data-id="'+esc(u.id)+'"><td class="sg-check" data-sg-control><input type="checkbox" data-account-select="'+esc(u.id)+'" '+(accountSelected.has(String(u.id))?'checked':'')+' aria-label="تحديد '+esc(u.name||u.username)+'"></td><td class="sg-name">'+esc(u.name||u.username)+'</td><td dir="ltr">'+esc(u.username)+'</td><td>'+esc(labels[directoryRole605(u)]||u.role)+'</td><td class="sw-account-classes">'+esc((classMap.get(String(u.id))||[]).map(id=>classNames.get(id)).join('، ')||'لا يرتبط بفصل')+'</td><td class="sg-number">'+esc(phones.get(String(u.id))||'—')+'</td><td><span class="sw-state '+(u.active===false?'off':'')+'">'+(u.active===false?'موقوف':'فعّال')+'</span></td><td class="sg-actions" data-sg-control>'+button('account-menu','•••','sw-more',u.id)+'</td></tr>').join('')||'<tr><td colspan="8" class="sw-empty">لا توجد حسابات تطابق البحث.</td></tr>','حسابات المدرسة');$('swDirectoryPager').innerHTML=html;updatePager();updateAccountSelection();}
function accountMenu(id){const u=rows('users').find(x=>C.same(x.id,id));if(!u)return;if(w.SchoolErpCore?.admin(u)||w.SchoolErpCore?.office(u))return w.SchoolOffice.account(id);dialog(u.name||u.username,'<p class="sw-muted">'+esc(labels[directoryRole605(u)]||u.role)+' · <b dir="ltr">'+esc(u.username)+'</b></p><div class="sw-menu-actions">'+button('edit-account','تعديل بيانات الحساب','',id)+(!u.deletedAt?'<button type="button" data-erp="account-toggle" data-id="'+esc(id)+'">'+(u.active===false?'تفعيل الحساب':'توقيف الحساب')+'</button>':'')+(!C.admin(u)&&!C.same(u.id,U()?.id)&&!u.deletedAt?button('archive-account','حذف منطقي للحساب','',id)+button('end-account-sessions','إنهاء جلساته','',id):'')+(u.deletedAt?button('restore-account','استعادة الحساب','',id):'')+(C.role(u)==='teacher'&&!u.deviceKeyHash680&&allowed('users','edit')&&allowed('users','share')&&w.SchoolSetupCore?.manager?.(U())?button('issue-teacher-code','إصدار رمز اعتماد أول جهاز','',id):'')+button('share','إرسال بيانات الدخول عبر واتساب','sw-primary',id)+button('print-credentials','طباعة بيانات الدخول','',id)+(!C.admin(u)?button('set-password','تعيين كلمة مرور باختياري','',id)+button('reset','توليد كلمة مرور جديدة','',id):'')+'</div>');}
function updatePager(){const prev=d.querySelector('[data-sw="page-prev"]'),next=d.querySelector('[data-sw="page-next"]');if(prev)prev.disabled=directoryPage===0;if(next)next.disabled=(directoryPage+1)*pageSize>=(nativeDirectory326?.total??directoryRows.length);}

function provision(){if(accountCreateBusy390){msg('تجهيز الحسابات مستمر؛ يمكنك متابعة التقدم في حسابات المدرسة.');return;}requireRight('users','add');dialog('إنشاء الحسابات',`<div class="sw-grid"><div><label>نوع الحساب</label><select id="swCreateRole">${['parent','student','teacher','classHead','manager','schoolManager','driver','viceprincipal','accountant','cashier','archivist','storekeeper','supervisor','floorsupervisor','controller','broadcastsupervisor'].map(r=>`<option value="${r}">${labels[r]}</option>`).join('')}</select></div><div><label>الفرع — مطلوب لمدير الفرع</label><select id="swCreateBranch"><option value="">كل المدرسة / غير محدد</option>${(w.SchoolAccountManagement292?.activeBranches(D())||[]).map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select></div><div id="swHeadControls" hidden><label>\u0645\u0635\u062f\u0631 \u0631\u0626\u064a\u0633 \u0627\u0644\u0641\u0635\u0644<select id="swHeadSource"><option value="staff">\u0645\u0639\u0644\u0645 / \u0645\u0648\u0638\u0641</option><option value="student">\u0637\u0627\u0644\u0628</option></select></label><label>\u0627\u0644\u0641\u0635\u0644<select id="swHeadClass">${yearClasses().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label></div><div><label>طريقة كلمة المرور</label><select id="swPasswordMode"><option value="random">توليد عشوائي لكل حساب</option><option value="custom">كلمة أكتبها للمحدد</option></select></div>${formField('swPrefix','بداية كلمة المرور العشوائية',D().settings&&D().settings.accountPasswordPrefix||'AaBb')}<div id="swProvisionCustom" hidden>${formField('swProvisionPassword','كلمة المرور للمحدد','','password')}${formField('swProvisionConfirm','تأكيد كلمة المرور','','password')}<small>7 خانات على الأقل، حروف وأرقام.</small></div></div><p class="sw-muted">تضاف 6 حروف وأرقام عشوائية. تُعرض أسماء الدخول المقترحة للمراجعة؛ يمكن تعديل كتابة الاسم الإنجليزي قبل الحفظ.</p>${button('preview-accounts','عرض الحسابات الناقصة','sw-primary')}<div id="swDraft"></div>`);}
function provisionPassword(){if($('swPasswordMode').value==='custom'){const p=$('swProvisionPassword').value;if(p!==$('swProvisionConfirm').value)throw Error('كلمتا المرور غير متطابقتين.');return C.validatePassword(p);}return C.password($('swPrefix').value.trim(),w.crypto);}
function renderDraft392(){const host=$('swDraft');if(!host)return;const pages=Math.max(1,Math.ceil(draft.length/60));draftPage392=Math.max(0,Math.min(draftPage392,pages-1));host.innerHTML='<div class="sw-toolbar">'+button('check-draft','تحديد الكل')+button('uncheck-draft','إلغاء الكل')+'<span>'+draft.filter(x=>x.selected392).length+' محدد من '+draft.length+'</span></div>'+draft.slice(draftPage392*60,(draftPage392+1)*60).map((x,n)=>{const i=draftPage392*60+n;return '<div class="sw-row"><input type="checkbox" data-draft="'+i+'" '+(x.selected392?'checked':'')+' aria-label="إنشاء حساب '+esc(x.name)+'"><div class="sw-row-main"><label>'+esc(x.name)+'</label><input dir="ltr" data-username="'+i+'" value="'+esc(x.username)+'" aria-label="اسم مستخدم '+esc(x.name)+'"></div></div>';}).join('')+(draft.length?'<div class="sw-toolbar">'+button('draft-prev392','السابق')+'<span>'+(draftPage392+1)+' / '+pages+'</span>'+button('draft-next392','التالي')+button('commit-accounts','إنشاء المحدد وحفظه','sw-primary')+'</div><p id="swCreateProgress390" role="status" aria-live="polite"></p>':'<p class="sw-empty">جميع أصحاب هذا الدور لديهم حسابات.</p>');}
function preview(){requireRight('users','add');if(accountCreateBusy390)return;provisionPassword();const r=$('swCreateRole').value,headSource=r==='classHead'?$('swHeadSource').value:'staff',headClass=r==='classHead'?$('swHeadClass').value:'',allocate=C.usernameAllocator390(rows('users'));draft=C.candidates(D(),r,headSource).filter(x=>r!=='classHead'||C.same(x.links.classId,headClass)).map(x=>({...x,username:allocate(x.name),selected392:!['classHead','manager'].includes(r)}));draftPage392=0;renderDraft392();}
async function commitAccounts(){
 requireRight('users','add');if(accountCreateBusy390)return;
 const originalDb=D(),originalUser=U(),dialogNode=$('swDialog'),r=$('swCreateRole').value,branchId527=$('swCreateBranch')?.value||'',headSource=r==='classHead'?$('swHeadSource').value:'staff',headClass=r==='classHead'?$('swHeadClass').value:'',prefix=$('swPrefix').value.trim(),random=$('swPasswordMode').value==='random',indices=draft.map((x,i)=>x.selected392?i:-1).filter(i=>i>=0);
 if(!indices.length)throw Error('حدد حساباً واحداً على الأقل.');if(r==='manager'&&(!branchId527||indices.length!==1))throw Error('حدد فرعًا فعالًا ومديرًا واحدًا له.');if(r==='schoolManager'&&branchId527)throw Error('مدير المدرسة الكامل لا يرتبط بفرع واحد.');if(r==='classHead'&&indices.length!==1)throw Error('اختر رئيس فصل واحداً فقط لهذا الفصل.');
 const assertCandidates=()=>{if(r==='classHead'){const classes=C.accountClasses(originalDb);if(originalDb.users.some(u=>u.active!==false&&C.role(u)==='classHead'&&(classes.get(String(u.id))||[]).some(id=>C.same(id,headClass))))throw Error('يوجد رئيس فصل نشط لهذا الفصل؛ أوقف تكليفه أولاً.');}return new Set(C.candidates(originalDb,r,headSource).filter(x=>r!=='classHead'||C.same(x.links.classId,headClass)).map(x=>String(x.ownerId)));},owners=assertCandidates(),jobs=indices.map(i=>{const item=draft[i];if(!item||item.role!==r||!owners.has(String(item.ownerId)))throw Error('تغيرت قائمة الحسابات. اعرض المعاينة مجدداً.');return {...item,links:{...item.links},username:item.username,value:provisionPassword()};}),cancelled=()=>D()!==originalDb||U()!==originalUser||!allowed('users','add');
 accountCreateBusy390=true;const controls=[...dialogNode.querySelectorAll('input,select,button')].filter(x=>x.dataset.sw!=='close'),disabled=controls.map(x=>x.disabled);controls.forEach(x=>x.disabled=true);let queued=false,changed=false,completed=0,rollbackUsers=null,rollbackAudit527,rollbackBranches527,rollbackLegacy527;const oldPrefix=originalDb.settings.accountPasswordPrefix;
 const report=(message)=>{accountJob415={running:accountCreateBusy390,completed,total:jobs.length,message};const el=$('swCreateProgress390');if(el&&$('swDialog')===dialogNode)el.textContent=message;const banner=$('swAccountJob415');if(banner)banner.textContent=message;};
 report('بدأ إعداد '+jobs.length+' حساب في الخلفية؛ ستظهر الحسابات بعد حفظ كل دفعة محليًا.');
 try{
  // All drafts/password inputs and the authorized account context were copied above.
  // The immutable job continues after leaving the modal; no account is reported
  // as saved until the original native durable receipt has arrived.
  if($('swDialog')===dialogNode){close();accounts();}
  await new Promise(resolve=>setTimeout(resolve,0));
  for(let offset=0;offset<jobs.length;offset+=16){
   if(cancelled())throw Error('تغير حساب الإدارة أو المدرسة؛ أوقفت الدفعات المتبقية.');
   const current=originalDb.users,batch=jobs.slice(offset,offset+16),liveOwners=assertCandidates();
   if(batch.some(x=>!liveOwners.has(String(x.ownerId))))throw Error('تغير أصحاب بعض الحسابات؛ راجع القائمة قبل إعادة تجهيز المتبقي.');
   const created=await C.prepareAccounts390(current,batch,w.crypto,{cancelled,progress:(done)=>report('تجهيز '+(offset+done)+' / '+jobs.length+'؛ المحفوظ حتى الآن '+completed)});
   if(!['parent','guardian','student','driver','classHead','tailor'].includes(r)){
    for(const item of created){
     const issued=await newDeviceCode715();
     item.deviceKey680=issued.code;
     item.u.deviceKeyHash680=issued.hash;
     await saveIssuedCode687(item.u.deviceKeyHash680,item.deviceKey680);
    }
   }
   if(cancelled())throw Error('تغيرت صلاحيات الجلسة أثناء التجهيز.');
   // Preserve independent edits to other users; reject only reused IDs, names or owner links.
   const latest=originalDb.users,ownerNow=assertCandidates();
   if(created.some(x=>latest.some(u=>C.same(u.id,x.u.id)||String(u.username).toLowerCase()===x.u.username))||batch.some(x=>!ownerNow.has(String(x.ownerId))))throw Error('تغيرت حسابات أخرى أثناء التجهيز؛ حُفظت الدفعات السابقة ولا تُكرر.');
   rollbackUsers=latest;rollbackAudit527=originalDb.v12?.accountAudit292;rollbackBranches527=originalDb.v12?.branches250;rollbackLegacy527=originalDb.branches;changed=true;queued=false;
   originalDb.users=copyRows725(latest);originalDb.v12=originalDb.v12||{};originalDb.v12.accountAudit292=copyRows725(rollbackAudit527||[]);if(rollbackBranches527)originalDb.v12.branches250=copyRecord725(rollbackBranches527);if(rollbackLegacy527)originalDb.branches=copyRecord725(rollbackLegacy527);
   for(const x of created){const prepared527={};for(const k of ['staffId','teacherId','employeeId','studentId','guardianId','classId','passwordHash','passwordSalt','passwordAlgorithm','passwordVersion','passwordResetAt','deviceKeyHash680'])if(x.u[k]!=null)prepared527[k]=x.u[k];const result=w.SchoolAccountManagement292.save(originalDb,originalUser,null,{name:x.u.name,username:x.u.username,role:r,staffId:x.u.staffId,branchId:branchId527,active:true,mustChangePassword:true,prepared527});x.u=result.user;}
   if(random)originalDb.settings.accountPasswordPrefix=prefix;
   if(save('إنشاء '+created.length+' حساب حسب الدور')===false)throw Error('تعذر بدء الحفظ المحلي للحسابات.');queued=true;
   if(w.__schoolNativeHost){if(typeof w.SchoolOfflineData?.committed!=='function')throw Error('خدمة تأكيد الحفظ المحلي غير متاحة.');if(await w.SchoolOfflineData.committed()===false)throw Error('لم يصل تأكيد حفظ دفعة الحسابات؛ راجع الحسابات الموجودة دون تكرارها.');}
   if(cancelled())throw Error('تغيرت الجلسة؛ الدفعة المؤكدة محفوظة ولن تتكرر.');
   created.forEach(x=>rememberCredential(x.u,x.value,x.deviceKey680));completed+=created.length;queued=false;changed=false;rollbackUsers=null;
   w.SchoolAutoSync?.saved?.();report('حُفظ '+completed+' / '+jobs.length+' حساب؛ إرسال التغييرات في الخلفية.');
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(!cancelled()){if($('swDialog')===dialogNode){close();accounts();}else if($('swAccountRows'))renderAccounts();msg('حُفظ '+completed+' حساب على الجهاز. يمكن متابعة حالة الإرسال من مركز المزامنة.');}

 }catch(error){if(changed&&!queued){originalDb.users=rollbackUsers;if(rollbackAudit527===undefined)delete originalDb.v12.accountAudit292;else originalDb.v12.accountAudit292=rollbackAudit527;if(rollbackBranches527)originalDb.v12.branches250=rollbackBranches527;if(rollbackLegacy527)originalDb.branches=rollbackLegacy527;originalDb.settings.accountPasswordPrefix=oldPrefix;}report('المحفوظ '+completed+' / '+jobs.length+' — '+error.message);if(queued)throw Error('تعذر تأكيد الدفعة الأخيرة؛ راجع الحسابات قبل إعادة الإنشاء. '+error.message);throw error;}
 finally{accountCreateBusy390=false;if(accountJob415)accountJob415.running=false;if($('swDialog')===dialogNode)controls.forEach((x,i)=>x.disabled=disabled[i]);}
}
function tailorAccount584(supplierId){
 requireRight('users','add');
 const database=D(),actor=U(),supplier=rows('suppliers').find(s=>C.same(s.id,supplierId)&&s.active!==false&&!s.deletedAt);
 if(!supplier)throw Error('اختر موردًا فعالًا محفوظًا في قاعدة المدرسة.');
 const existing=rows('users').find(u=>u.role==='tailor'&&C.same(u.tailorSupplierId,supplierId)&&!u.deletedAt&&u.active!==false);
 if(existing)return accountMenu(existing.id);
 dialog('إنشاء حساب للمورد — '+supplier.name,'<p class="sw-muted">حساب دخول للخياط مرتبط بسجل المورد الحالي فقط. لا يُنشأ موظف أو مورد جديد.</p>'+formField('sw584Username','اسم المستخدم','','text')+formField('sw584Password','كلمة المرور المؤقتة','','password')+formField('sw584Confirm','تأكيد كلمة المرور','','password')+button('save-tailor584','حفظ الحساب','sw-primary',supplier.id));
}
async function saveTailor584(supplierId){
 requireRight('users','add');if(accountCreateBusy390)throw Error('توجد عملية إنشاء حساب جارية.');
 const database=D(),actor=U(),supplier=rows('suppliers').find(s=>C.same(s.id,supplierId)&&s.active!==false&&!s.deletedAt),form=$('swDialog');
 if(!supplier||!form)throw Error('المورد غير متاح.');
 const username=$('sw584Username').value.trim(),password=C.validatePassword($('sw584Password').value);
 if(password!==$('sw584Confirm').value)throw Error('كلمتا المرور غير متطابقتين.');
 const core=w.SchoolAccountManagement292,input={name:supplier.name,username,role:'tailor',tailorSupplierId:String(supplier.id),dataScope:'assigned',active:true,mustChangePassword:true};
 if(!core)throw Error('خدمة الحسابات غير متاحة.');
 core.validate(database,null,input);
 accountCreateBusy390=true;const controls=[...form.querySelectorAll('input,button')],priorDisabled=controls.map(x=>x.disabled);controls.forEach(x=>x.disabled=true);
 let queued=false,changed=false,oldUsers,oldAudit;
 try{
  const credentials={};await C.securePassword(credentials,password,w.crypto);
  requireRight('users','add');if(D()!==database||U()!==actor||$('swDialog')!==form||!rows('suppliers').some(s=>C.same(s.id,supplierId)&&s.active!==false&&!s.deletedAt&&s.name===supplier.name))throw Error('تغيرت جلسة الإدارة أو المورد.');
  oldUsers=database.users;database.v12=database.v12||{};oldAudit=database.v12.accountAudit292;
  database.users=copyRecord725(oldUsers||[]);database.v12.accountAudit292=copyRecord725(oldAudit||[]);changed=true;
  const prepared527={};for(const k of ['passwordHash','passwordSalt','passwordAlgorithm','passwordVersion','passwordResetAt'])prepared527[k]=credentials[k];
  const result=core.save(database,actor,null,{...input,prepared527});
  if(typeof w.saveDb!=='function'||w.saveDb('إنشاء حساب دخول للمورد '+supplier.name)===false)throw Error('تعذر بدء الحفظ المحلي.');
  queued=true;if(w.__schoolNativeHost){if(typeof w.SchoolOfflineData?.committed!=='function')throw Error('خدمة تأكيد الحفظ المحلي غير متاحة.');if(await w.SchoolOfflineData.committed()===false)throw Error('لم يُؤكد حفظ حساب المورد محليًا.');}
  if(D()===database&&U()===actor){rememberCredential(result.user,password);w.SchoolAutoSync?.saved?.();showCredential(result.user);}
 }catch(e){if(changed&&!queued){database.users=oldUsers;if(oldAudit===undefined)delete database.v12.accountAudit292;else database.v12.accountAudit292=oldAudit;}throw queued?Error('لم يتأكد الحفظ؛ راجع الحساب قبل إعادة الإنشاء. '+e.message):e;}
 finally{accountCreateBusy390=false;if($('swDialog')===form)controls.forEach((x,i)=>x.disabled=priorDisabled[i]);}
}
function setPasswordDialog(id){requireRight('users','edit');const u=rows('users').find(x=>C.same(x.id,id));if(!u||C.admin(u))throw Error('الحساب غير متاح هنا.');dialog('تعيين كلمة مرور — '+(u.name||u.username),formField('swCustomPassword','كلمة المرور الجديدة','','password')+formField('swCustomConfirm','تأكيد كلمة المرور','','password')+'<p class="sw-muted">7 خانات على الأقل، حروف وأرقام. لا يشترط حرف كبير أو رمز.</p>'+button('save-password','حفظ كلمة المرور','sw-primary',id));}
async function savePassword(id){const value=$('swCustomPassword').value;if(value!==$('swCustomConfirm').value)throw Error('كلمتا المرور غير متطابقتين.');C.validatePassword(value);await reset(id,value);}
// Do not publish or cache a generated password until this device has confirmed
// the write. A lost confirmation is different from a rejected enqueue.
const passwordJobs765=new WeakSet();
// A lookup is valid for one synchronous pass only. Never retain directory
// records across a yield, a sync merge or a switch to another school.
function ownerLookup765(db){
 const tables=new Map();
 function one(table,id){
  if(id==null)return [];
  if(!tables.has(table)){
   const byId=new Map();
   for(const row of C.rows(db,table))if(row?.id!=null&&!byId.has(String(row.id)))byId.set(String(row.id),row);
   tables.set(table,byId);
  }
  const row=tables.get(table).get(String(id));
  return row?[row]:[];
 }
 return u=>C.ownerPhone({
  get guardians(){return one('guardians',u.guardianId);},
  get students(){return one('students',u.studentId);},
  get staff(){return one('staff',u.staffId||u.teacherId);}
 },u);
}
function actorState765(u){return JSON.stringify([recipient764(u),u.active,u.deletedAt,u.accountStatus,u.isFullAdmin]);}
function passwordTarget765(u){
 return u&&u.id!=null&&!C.admin(u)&&u.active!==false&&!u.deletedAt&&
  !['disabled','deleted','blocked'].includes(String(u.accountStatus||'').trim().toLowerCase());
}
async function changePasswords765(users,custom,batch){
 requireRight('users','edit');
 const db=D(),actor=U(),scope=credentialScope528(),epoch=w.__workspaceEpoch,form=$('swDialog'),
  origin=route,nativeHost=!!w.__schoolNativeHost,selection=shareBatch;
 if(passwordJobs765.has(db))throw Error('تغيير كلمات المرور قيد الحفظ. انتظر تأكيد الجهاز.');
 if(!users.length)return;
 if(nativeHost&&typeof w.SchoolOfflineData?.committed!=='function')throw Error('تأكيد الحفظ المحلي غير متاح. أعد فتح الحسابات.');
 const actorState=actorState765(actor);
 const drafts=users.map(u=>({u,before:JSON.stringify(u)}));
 if(new Set(users.map(u=>String(u.id))).size!==users.length)throw Error('تكرر حساب في قائمة المشاركة. أعد فتح القائمة.');
 function check(applied,first=false){
  requireRight('users','edit');
  const fail=()=>{throw Error('تغيّرت الجلسة أو الحسابات. افتح القائمة مجددًا قبل متابعة العملية.');};
  if(D()!==db||actor!==U()||epoch!==w.__workspaceEpoch||scope!==credentialScope528()||!!w.__schoolNativeHost!==nativeHost)fail();
  if(!applied&&($('swDialog')!==form||route!==origin||batch&&shareBatch!==selection))fail();
  const lookup=batch?ownerLookup765(db):u=>C.ownerPhone(db,u);
  const byId=new Map();
  for(const u of rows('users')){const id=String(u.id);byId.set(id,byId.has(id)?null:u);}
  const stored=byId.get(String(actor.id));
  if(!stored||actorState765(actor)!==actorState||
     ['disabled','deleted','blocked'].includes(String(stored.accountStatus||'').trim().toLowerCase())||
     stored.role!==actor.role||String(stored.branchId||'')!==String(actor.branchId||'')||
     stored.active===false||stored.deletedAt||!C.admin(stored)||stored.username!==actor.username||
     String(stored.sessionVersion||0)!==String(actor.sessionVersion||0))fail();
  for(const item of drafts){
   const u=item.u,phone=lookup(u);
   if(first)item.phone=phone;
   if(!passwordTarget765(u)||byId.get(String(u.id))!==u||
      (u.schoolId&&String(u.schoolId)!==String(db.settings?.schoolCode||db.v12?.tenant?.schoolId||''))||
      phone!==item.phone||JSON.stringify(u)!==(applied?item.after:item.before))fail();
   if(w.SchoolAccountManagement292?.canManage&&(!w.SchoolAccountManagement292.canManage(db,actor,u)||
      !w.SchoolAccountManagement292.canManage(db,stored,u)))fail();
  }
 }
 passwordJobs765.add(db);
 try{
  check(false,true);
  for(const [i,item] of drafts.entries()){
   const copy=JSON.parse(item.before);
   item.value=custom===undefined?C.password(db.settings.accountPasswordPrefix||'AaBb',w.crypto):C.validatePassword(custom);
   await C.securePassword(copy,item.value,w.crypto);
   item.copy=copy;
   if(batch&&(i+1)%20===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  check(false);
  try{
   for(const item of drafts){
    const edits=item.edits=[];
    const {u,copy}=item;
    for(const key of new Set([...Object.keys(u),...Object.keys(copy)])){
     if(Object.hasOwn(u,key)===Object.hasOwn(copy,key)&&JSON.stringify(u[key])===JSON.stringify(copy[key]))continue;
     const present=Object.hasOwn(copy,key),next=copy[key];
     edits.push({u,key,present,next,had:Object.hasOwn(u,key),previous:u[key]});
     if(present)u[key]=next;else delete u[key];
    }
    item.applied=passwordVersion(u);
    item.after=JSON.stringify(u);
   }
   const accepted=await save(batch?'توليد كلمات مرور جديدة لـ '+users.length+' حساب للمشاركة':'إعادة تعيين كلمة المرور لـ '+users[0].username);
   if(accepted===false)throw Error('لم يقبل الجهاز حفظ التعديل. أعد المحاولة.');
  }catch(error){
   // Restore only this attempted credential edit, never another actor's changes.
   for(const item of drafts){
    if(!item.edits||item.applied&&passwordVersion(item.u)!==item.applied)continue;
    if(item.edits.some(e=>Object.hasOwn(e.u,e.key)!==e.present||e.u[e.key]!==e.next))continue;
    for(const e of item.edits){if(e.had)e.u[e.key]=e.previous;else delete e.u[e.key];}
   }
   throw error;
  }
  if(nativeHost&&await w.SchoolOfflineData.committed()===false)throw Error('لم يتأكد حفظ الحسابات. راجع حالة الحفظ المحلي قبل المتابعة.');
  check(true);
  for(const item of drafts)rememberCredential(item.u,item.value);
  if($('swDialog')===form&&route===origin&&(!batch||shareBatch===selection)){
   if(batch)renderShareBatch();else showCredential(users[0]);
  }
 }finally{passwordJobs765.delete(db);}
}
async function reset(id,custom){
 install();requireRight('users','edit');
 const u=rows('users').find(x=>C.same(x.id,id));
 if(!passwordTarget765(u))throw Error('الحساب غير متاح لإعادة التعيين هنا.');
 return changePasswords765([u],custom,false);
}
function showCredential(u){const value=credential(u);let connectionCode='';try{connectionCode=w.SchoolConnection.forAccount(u);}catch(_){}dialog('بيانات الدخول الجديدة',`<p>${esc(u.name)}</p><div class="sw-card"><label>رمز اتصال المدرسة الكامل (SCH1)</label>${connectionCode?`<textarea readonly dir="ltr" rows="5" style="width:100%;overflow-wrap:anywhere">${esc(connectionCode)}</textarea>`:'<p class="sw-muted">يلزم حفظ اتصال المدرسة الموثق لإظهار رمز SCH1. لا يوجد رمز بديل.</p>'}<label>اسم المستخدم</label><b class="sw-ltr">${esc(u.username)}</b><label>كلمة المرور المؤقتة</label><b class="sw-ltr">${esc(value||'')}</b></div><p class="sw-muted">يلزم تغيير الكلمة عند أول دخول. احتفظ بها أو شاركها الآن؛ لا تُحفظ كلمة المرور الجديدة كنص في قاعدة البيانات.</p>${button('share','مراجعة رسالة واتساب','sw-primary',u.id)}${button('print-credentials','طباعة بيانات الدخول','',u.id)}`);}
async function credentialQr(){if(typeof w.qrcode==='function')return w.qrcode;await new Promise((resolve,reject)=>{const script=d.createElement('script');script.src='certificates/qrcode.js';script.onload=resolve;script.onerror=()=>reject(Error('تعذر تحميل رمز تنزيل التطبيق. افتح الشاشة مجدداً.'));d.head.appendChild(script);});if(typeof w.qrcode!=='function')throw Error('تعذر تجهيز رمز تنزيل التطبيق.');return w.qrcode;}
let credentialRenderer465;
async function credentialRendererReady465(){if(w.SchoolCredentialPrint465)return w.SchoolCredentialPrint465;if(!credentialRenderer465)credentialRenderer465=new Promise((resolve,reject)=>{const script=d.createElement('script');script.src='credential-print465.js';script.onload=()=>w.SchoolCredentialPrint465?resolve(w.SchoolCredentialPrint465):reject(Error('تعذر تجهيز بطاقات الدخول.'));script.onerror=()=>{script.remove();reject(Error('تعذر تحميل بطاقات الدخول؛ أعد فتح الشاشة.'));};d.head.appendChild(script);}).catch(error=>{credentialRenderer465=null;throw error;});return credentialRenderer465;}
function bulkPrintCredentials465(){requireRight('users','share');dialog('طباعة بطاقات بيانات الدخول','<div class="sw-grid"><label>الحسابات<select id="swCredentialGroup465"><option value="selected">الحسابات المحددة ('+accountSelected.size+')</option><option value="all">كل الحسابات النشطة</option>'+Object.keys(labels).map(role=>'<option value="'+esc(role)+'">'+esc(labels[role])+'</option>').join('')+'</select></label><label>الفصل<select id="swCredentialClass465"><option value="">جميع الفصول</option>'+yearClasses().map(c=>'<option value="'+esc(c.id)+'" '+(C.same(c.id,$('swAccountClass')?.value)?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label><label>تخطيط الورقة<select id="swCredentialRows465"><option value="3">عمودان × ثلاثة صفوف (6 بطاقات)</option><option value="4">عمودان × أربعة صفوف (8 بطاقات)</option></select></label></div><p class="sw-muted">تطبع الحسابات النشطة المسموحة لك، حتى 100 حساب في الدفعة. كلمة المرور تظهر فقط إذا كانت مؤقتة ومتاحة في هذه الجلسة؛ لا تُغيّر كلمات المرور أثناء الطباعة.</p>'+button('output-credentials465','معاينة وطباعة / PDF','sw-primary'));}
async function outputBulkCredentials465(){requireRight('users','share');const group=$('swCredentialGroup465')?.value,cls=$('swCredentialClass465')?.value||'',classMap=C.accountClasses(D()),ids=rows('users').filter(u=>u.active!==false&&!u.deletedAt&&(group==='selected'?accountSelected.has(String(u.id)):group==='all'||C.role(u)===group)&&(!cls||(classMap.get(String(u.id))||[]).some(id=>C.same(id,cls)))).map(u=>u.id);return outputCredentials465(ids,Number($('swCredentialRows465')?.value||3));}
async function printCredentials(id){return outputCredentials465([id],3);}
async function outputCredentials465(ids,rowCount){requireRight('users','share');if(!Array.isArray(ids)||!ids.length||ids.length>100)throw Error('حدد من حساب واحد إلى 100 حساب نشط للطباعة.');if(![3,4].includes(rowCount))throw Error('اختر ثلاثة أو أربعة صفوف.');const users=ids.map(id=>rows('users').find(u=>C.same(u.id,id)));for(const u of users){assertCredentialAccount250(u);w.SchoolSchoolSetup?.requirePublishedAccount(u);}const contexts=users.map(credentialContext250);await localCredentialAccount250(users[0]);const [qr,renderer]=await Promise.all([credentialQr(),credentialRendererReady465()]);users.forEach((u,i)=>assertCredentialContext250(u,contexts[i]));const cfg=D().settings||{},playUrl=String(cfg.playStoreUrl||'https://play.google.com/store/apps/details?id=com.alhumairi.schoolmanagement');if(!/^https:\/\/play\.google\.com\/store\/apps\/details\?id=[A-Za-z0-9._-]+$/.test(playUrl))throw Error('رابط التطبيق في إعدادات المدرسة غير صالح.');const schoolCode=w.SchoolConnection?.schoolCode462?w.SchoolConnection.schoolCode462():String(cfg.schoolCode||D().v12?.tenant?.schoolId||'').trim();if(!schoolCode)throw Error('رمز المدرسة غير مهيأ. احفظ إعدادات الربط أولاً.');const qrSvg=value=>{const code=qr(0,'M');code.addData(value,'Byte');code.make();return code.createSvgTag({cellSize:2,margin:4,scalable:true});},downloadQr=qrSvg(playUrl),year=cfg.academicYearId,enrolled=new Set(rows('enrollments').filter(e=>C.same(e.yearId,year)&&e.active!==false&&!e.deletedAt&&!e.cancelled).map(e=>String(e.studentId)));const deviceKeys=new Map(await Promise.all(users.map(async u=>[u,await readIssuedCode687(u)])));users.forEach((u,i)=>assertCredentialContext250(u,contexts[i]));const cards=users.map(u=>{const connectionCode=w.SchoolConnection.forAccount(u);
 const core=w.SchoolConnectionCore,info=core?.parse(connectionCode);
 if(!info||info.s!==schoolCode||info.u!==String(u.username).trim()||info.e!==core.endpoint(w.SchoolSyncProfileCore.config(D()).endpoint))throw Error('رمز اتصال الطباعة لا يطابق المدرسة أو الحساب أو الخادم. راجع إعدادات الربط.');
 const role=C.role(u),linked=role==='parent'?w.SchoolPortalCore?.guardianStudentIds?.(D(),u.guardianId):null,children=rows('students').filter(s=>s.active!==false&&!s.deletedAt&&(role==='parent'?(linked?linked.has(String(s.id)):C.same(s.guardianId,u.guardianId)):C.same(s.id,u.studentId))&&(!cfg.academicBoundariesVersion||enrolled.has(String(s.id)))).map(s=>s.fullName||s.name||'').filter(Boolean);return{schoolName:cfg.schoolName||D().v12?.schoolProfile?.name||'المدرسة',schoolCode,connectionCode,role:labels[role]||role,roleKey:role,name:u.name||u.username,username:u.username,children,deviceKey:deviceKeys.get(u),temporaryPassword:credential(u),downloadQr};});users.forEach((u,i)=>{assertCredentialContext250(u,contexts[i]);w.SchoolSchoolSetup?.requirePublishedAccount(u);});const html=renderer.document(cards,{rowsPerPage:rowCount});if(typeof w.SchoolPrint?.html!=='function')throw Error('خدمة الطباعة غير متاحة.');return w.SchoolPrint.html(html,'بطاقات دخول المدرسة - '+cards.length+' حساب');}
function assertCredentialAccount250(u){requireRight('users','share');const actor=U(),storedActor=rows('users').find(x=>C.same(x.id,actor?.id)),valid=x=>!!x&&x.active!==false&&!x.deletedAt&&!['disabled','deleted','blocked'].includes(String(x.accountStatus||'').trim().toLowerCase())&&!(Date.parse(String(x.blockedUntil||''))>Date.now());if(!w.SchoolSetupCore?.manager?.(actor)||!valid(actor)||!valid(storedActor)||!w.SchoolSetupCore.manager(storedActor)||String(actor.sessionVersion||0)!==String(storedActor.sessionVersion||0)||String(actor.username||'').trim().toLowerCase()!==String(storedActor.username||'').trim().toLowerCase())throw Error('صلاحية إدارة الحسابات غير متاحة؛ أعد تسجيل الدخول.');if(w.SchoolEntryIsolation?.demo)throw Error('البيانات التجريبية لا تُرسل لمستخدم مدرسة حقيقي.');if(!valid(u))throw Error('الحساب غير موجود أو موقوف أو محظور.');if(!w.SchoolSetupCore?.linked?.(D()))throw Error('أنشئ مساحة المدرسة أولاً قبل تجهيز بيانات المستخدم.');const config=w.SchoolSyncProfileCore?.config?.(D()),schoolCode=String(D().settings?.schoolCode||D().v12?.tenant?.schoolId||'').trim(),tenant=String(D().v12?.tenant?.schoolId||schoolCode).trim();if(!schoolCode||config?.schoolId!==schoolCode||tenant!==schoolCode||(actor.schoolId&&String(actor.schoolId)!==schoolCode)||(u.schoolId&&String(u.schoolId)!==schoolCode))throw Error('تغيّر ربط مساحة المدرسة؛ افتح الحساب من المدرسة الصحيحة.');if(w.SchoolAccountManagement292?.canManage&&(!w.SchoolAccountManagement292.canManage(D(),actor,u)||!w.SchoolAccountManagement292.canManage(D(),storedActor,u)))throw Error('الحساب خارج نطاق الفرع المسموح لك.');if(!String(u.username||'').trim())throw Error('اسم المستخدم غير مهيأ.');}
// Delayed output must still belong to the intended person, even on an in-place sync edit.
function recipient764(u){
 return JSON.stringify([u?.id,u?.username,u?.role,u?.schoolId,u?.branchId,u?.studentId,u?.guardianId,
  u?.staffId,u?.teacherId,u?.supplierId,u?.driverId,u?.name,u?.phone,u?.mobile,u?.sessionVersion||0]);
}
function credentialContext250(u){const cfg=w.SchoolSyncProfileCore?.config?.(D())||{};return {database:D(),actor:U(),actorVersion:String(U()?.sessionVersion||0),schoolId:cfg.schoolId,endpoint:cfg.endpoint,recipient:recipient764(u),deviceHash:u?.deviceKeyHash680,scope:credentialScope528(),version:passwordVersion(u)};}
function assertCredentialContext250(u,context){assertCredentialAccount250(u);const cfg=w.SchoolSyncProfileCore?.config?.(D())||{};if(D()!==context.database||U()!==context.actor||String(U()?.sessionVersion||0)!==context.actorVersion||cfg.schoolId!==context.schoolId||cfg.endpoint!==context.endpoint||rows('users').find(x=>C.same(x.id,u.id))!==u||credentialScope528()!==context.scope||recipient764(u)!==context.recipient||u.deviceKeyHash680!==context.deviceHash||passwordVersion(u)!==context.version)throw Error('تغيّرت الجلسة أو بيانات الحساب؛ افتح الحساب وأعد المحاولة.');}
async function localCredentialAccount250(u){assertCredentialAccount250(u);const context=credentialContext250(u);if(w.__schoolNativeHost){if(typeof w.SchoolOfflineData?.committed!=='function')throw Error('تعذر التحقق من حفظ بيانات الحساب على الجهاز.');if(await w.SchoolOfflineData.committed()===false)throw Error('لم يُؤكد حفظ الحساب محليًا. أعد الحفظ قبل الطباعة أو المشاركة.');}assertCredentialContext250(u,context);return u;}
async function share(id){requireRight('users','share');const u=rows('users').find(x=>C.same(x.id,id));if(!u)throw Error('الحساب غير موجود.');await localCredentialAccount250(u);const key=await readIssuedCode687(u),pw=credential(u);if(!pw&&!key){dialog('إرسال بيانات الدخول',`<p>كلمة المرور الحالية لا يمكن عرضها. أنشئ كلمة جديدة ثم أرسلها لصاحب الحساب.</p>${!C.admin(u)?button('reset','توليد كلمة مرور جديدة','sw-primary',id):''}`,true);return;}const recipient=C.ownerPhone(D(),u),connectionCode=w.SchoolConnection.forAccount(u);dialog('مراجعة رسالة واتساب',`<p>المستلم: <b>${esc(u.name)}</b> · ${esc(labels[directoryRole605(u)]||u.role)}</p><div class="sw-grid">${formField('swRecipient','الرقم المسجل لصاحب الحساب',recipient)}${formField('swDial','رمز الدولة للأرقام المحلية',D().settings.whatsappDialCode||'')}</div><p class="sw-muted">رقم الطالب يخص الطالب نفسه. راجع الرقم؛ فتح واتساب يجهز الرسالة وتضغط أنت على إرسال.</p><div class="sw-card"><p>المدرسة: ${esc(D().settings.schoolName||'')}</p><p>اسم المستخدم: <b dir="ltr">${esc(u.username)}</b></p><p>كلمة المرور المؤقتة: <b dir="ltr">${esc(pw||'استخدم كلمة مرور الحساب الحالية')}</b></p>${key?'<p>رمز اعتماد أول جهاز: <b dir="ltr">'+esc(key)+'</b></p>':''}<p>رمز اتصال المدرسة الكامل (SCH1):</p><textarea readonly dir="ltr" rows="5" style="width:100%;overflow-wrap:anywhere">${esc(connectionCode)}</textarea><p>في الدخول الأول الصق رمز SCH1 الكامل في حقل رمز المدرسة، ثم أدخل اسم المستخدم وكلمة المرور. تأكد من رقم المستلم قبل الإرسال.</p></div>${button('send-whatsapp','فتح واتساب بالرسالة','sw-primary',id)}`,true);}
// The device code stays on the issuing installation. Account records contain only its verifier.
async function deviceCodeStore687(scope, hash, value){
 if(!scope||!/^[a-f0-9]{64}$/.test(hash))return '';
 const key=JSON.stringify([scope,hash]),aad=new TextEncoder().encode(key);
 const request=w.indexedDB.open('school-account-issuance-687',1);
 request.onupgradeneeded=()=>request.result.createObjectStore('codes');
 const vault=await new Promise((ok,no)=>{request.onsuccess=()=>ok(request.result);request.onerror=()=>no(request.error);});
 try{
  if(value){
   const bytes=new TextEncoder().encode(value);
   const check=Array.from(new Uint8Array(await w.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   if(check!==hash)throw Error('رمز الاعتماد لا يطابق الحساب.');
   const cipher=await w.crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   const iv=w.crypto.getRandomValues(new Uint8Array(12));
   const encrypted=await w.crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},cipher,bytes);
   await new Promise((ok,no)=>{const tx=vault.transaction('codes','readwrite');tx.oncomplete=ok;tx.onabort=()=>no(tx.error);tx.objectStore('codes').put({cipher,iv,encrypted},key);});
   return value;
  }
  const record=await new Promise((ok,no)=>{const get=vault.transaction('codes').objectStore('codes').get(key);get.onsuccess=()=>ok(get.result);get.onerror=()=>no(get.error);});
  if(!record)return '';
  return new TextDecoder().decode(await w.crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:aad},record.cipher,record.encrypted));
 }finally{vault.close();}
}
function schoolForCode687(){return String(D().settings?.schoolCode||D().v12?.tenant?.schoolId||'').trim().toUpperCase();}
async function newDeviceCode715(){
 const hex=bytes=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
 const code=hex(w.crypto.getRandomValues(new Uint8Array(12)));
 const digest=await w.crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
 return {code,hash:hex(new Uint8Array(digest))};
}
async function issueTeacherCode715(id){
 const user=rows('users').find(u=>C.same(u.id,id)),context=credentialContext250(user);
 const check=()=>{requireRight('users','edit');assertCredentialContext250(user,context);if(C.role(user)!=='teacher'||user.deviceKeyHash680)throw Error('راجع رمز المعلم في بيانات الدخول.');};
 check();
 const school=schoolForCode687();if(!school||w.SchoolEntryIsolation?.demo)throw Error('افتح مساحة المدرسة الرسمية لإصدار الرمز.');
 const issued=await newDeviceCode715();
 check();await deviceCodeStore687(school,issued.hash,issued.code);check();
 user.deviceKeyHash680=issued.hash;context.deviceHash=issued.hash;
 try{if(save('إصدار رمز اعتماد أول جهاز للمعلم')===false)throw Error('تعذر حفظ رمز المعلم.');}
 catch(error){if(user.deviceKeyHash680===issued.hash)delete user.deviceKeyHash680;throw error;}
 if(w.__schoolNativeHost){
  if(typeof w.SchoolOfflineData?.committed!=='function'||await w.SchoolOfflineData.committed()===false)throw Error('لم يُؤكد حفظ الرمز على الجهاز. راجع حالة الحفظ.');
 }
 assertCredentialContext250(user,context);if(user.deviceKeyHash680!==issued.hash)throw Error('تغير رمز المعلم.');
 w.SchoolAutoSync?.saved?.();
 dialog('رمز اعتماد أول جهاز للمعلم','<p>'+esc(user.name||user.username)+'</p><p dir="ltr"><strong>'+esc(issued.code)+'</strong></p><p>سلّم الرمز للمعلم بعد اكتمال مزامنة الحساب مع المدرسة.</p>',true);
}
async function saveIssuedCode687(hash,value){
 requireRight('users','add');
 if(!w.SchoolSetupCore?.manager?.(U())||w.SchoolEntryIsolation?.demo)return;
 const scope=schoolForCode687();if(!scope)return;
 await deviceCodeStore687(scope,hash,value);
}
async function readIssuedCode687(u){
 if(!u?.deviceKeyHash680)return '';
 assertCredentialAccount250(u);
 const context=credentialContext250(u),hash=u.deviceKeyHash680,entry=deviceKeys680.get(String(u.id));
 const value=entry&&entry.hash===hash&&entry.scope===credentialScope528()?entry.key:await deviceCodeStore687(schoolForCode687(),hash);
 assertCredentialContext250(u,context);if(u.deviceKeyHash680!==hash)throw Error('تغيّر رمز الحساب؛ افتح تفاصيله مجدداً.');
 return value;
}

async function retainIssuedCode687(u,value){
 assertCredentialAccount250(u);requireRight('users','edit');
 const context=credentialContext250(u),hash=u.deviceKeyHash680;
 await deviceCodeStore687(schoolForCode687(),hash,value.trim());
 assertCredentialContext250(u,context);
 if(u.deviceKeyHash680!==hash)throw Error('تغيّر رمز الحساب؛ افتح النموذج مجدداً.');
}
function message680(u,pw,issued){
 const entry=deviceKeys680.get(String(u.id));
 const key=issued??(entry&&entry.scope===credentialScope528()&&entry.hash===u.deviceKeyHash680?entry.key:'');
 pw=pw||'استخدم كلمة مرور حسابك الحالية';
 const text=w.SchoolConnection.message(u,pw);
 return text+(key?'\nرمز اعتماد أول جهاز: '+key:'');
}
async function sendWhatsApp(id){
 requireRight('users','share');
 const recipient=$('swRecipient'),dial=$('swDial'),form=$('swDialog');
 if(!recipient||!dial)throw Error('أعد فتح مراجعة الرسالة.');
 const number=C.phone(recipient.value,dial.value.trim()),target=rows('users').find(x=>C.same(x.id,id));
 const phone=target&&C.ownerPhone(D(),target);
 const u=await localCredentialAccount250(target),pw=credential(u),key=await readIssuedCode687(u);
 if(!pw&&!key)throw Error('أعد توليد كلمة المرور.');
 if(form!==$('swDialog')||recipient!==$('swRecipient')||dial!==$('swDial')||
    C.phone(recipient.value,dial.value.trim())!==number||C.ownerPhone(D(),u)!==phone)
  throw Error('تغيّر رقم المستلم أو نموذج الرسالة. راجع الرقم مجددًا قبل الإرسال.');
 const text=message680(u,pw,key);const a=d.createElement('a');a.href='https://wa.me/'+number+'?text='+encodeURIComponent(text);a.rel='noopener';d.body.appendChild(a);a.click();a.remove();}

function clearCredentials(){deviceKeys680.clear();passwords.clear();passwordVersions.clear();credentialScopes528.clear();accountSelected.clear();shareBatch=[];shareOpened.clear();session='';close();}
function passwordVersion(u){return recipient764(u)+'|'+String(u.passwordHash||u.hash||u.password||u.temporaryPassword||'')+'|'+String(u.passwordSalt||u.salt||'')+'|'+String(u.passwordVersion||0);}
function credentialScope528(){return [String(D().settings?.schoolCode||D().v12?.tenant?.schoolId||'').trim().toUpperCase(),U()?.id,U()?.username,U()?.role,U()?.sessionVersion||0].join('|');}
function rememberCredential(u,value,key){const id=String(u.id);if(key)deviceKeys680.set(id,{key,scope:credentialScope528(),hash:u.deviceKeyHash680});passwords.set(id,value);passwordVersions.set(id,passwordVersion(u));credentialScopes528.set(id,credentialScope528());}
function credential(u){if(!u)return '';const id=String(u.id);if(passwordVersions.get(id)===passwordVersion(u)&&credentialScopes528.get(id)===credentialScope528())return passwords.get(id)||'';return !u.passwordHash&&!u.hash?u.temporaryPassword||u.password||'':'';}
function updateAccountSelection(){if($('swAccountSelection'))$('swAccountSelection').textContent=accountSelected.size+' حساب محدد';if($('swSelectAccounts'))$('swSelectAccounts').checked=directoryRows.length>0&&directoryRows.every(u=>accountSelected.has(String(u.id)));}
function bulkShare(){requireRight('users','share');dialog('إرسال حسابات المدرسة عبر واتساب','<label>المستلمون<select id="swShareGroup"><option value="selected">الحسابات المحددة ('+accountSelected.size+')</option><option value="parent">أولياء الأمور</option><option value="student">الطلاب</option><option value="teacher">المعلمون</option><option value="classHead">رؤساء الفصول</option></select></label>'+formField('swBatchDial','مفتاح الدولة',D().settings.whatsappDialCode||D().settings.countryDialCode||'967')+'<p>تُجهّز رسالة مستقلة لكل حساب على رقمه المسجل؛ اضغط إرسال من داخل واتساب.</p>'+button('prepare-share','عرض قائمة الإرسال','sw-primary'));}
function rememberCreatedCredential528(u,password,context){if(!allowed('users','share')||D()!==context?.database||U()!==context?.actor||rows('users').find(x=>C.same(x.id,u?.id))!==u||u.passwordHash!==context?.hash528||String(u.passwordVersion||0)!==String(context?.version528||0)||typeof password!=='string'||!password||password.length>128)return false;rememberCredential(u,password,context.deviceKey680);return true;}
function batchAccounts(){
 const byId=new Map();
 for(const u of rows('users'))if(u?.id!=null&&!byId.has(String(u.id)))byId.set(String(u.id),u);
 return shareBatch.map(id=>byId.get(String(id))).filter(passwordTarget765);
}
function batchPhone(u,lookup){try{return C.phone(lookup?lookup(u):C.ownerPhone(D(),u),D().settings.whatsappDialCode||D().settings.countryDialCode||'967');}catch(_){return '';}}
function prepareShare(){requireRight('users','share');const group=$('swShareGroup').value,dial=$('swBatchDial').value.trim().replace(/^\+/, '');if(!/^\d{1,4}$/.test(dial))throw Error('مفتاح الدولة غير صالح.');shareBatch=rows('users').filter(u=>u.active!==false&&!C.admin(u)&&(group==='selected'?accountSelected.has(String(u.id)):C.role(u)===group)).map(u=>String(u.id));if(!shareBatch.length)throw Error('لا توجد حسابات فعالة ضمن الاختيار.');D().settings.whatsappDialCode=dial;save('حفظ مفتاح الدولة لرسائل الحسابات');sharePage=0;shareOpened.clear();renderShareBatch();}
function renderShareBatch(){requireRight('users','share');const us=batchAccounts(),lookup=ownerLookup765(D()),missing=us.filter(u=>!credential(u)&&batchPhone(u,lookup));sharePage=Math.max(0,Math.min(sharePage,Math.ceil(us.length/20)-1));dialog('رسائل حسابات المدرسة','<p>'+us.length+' حساب · '+missing.length+' تحتاج كلمة مرور جديدة · '+us.filter(u=>!batchPhone(u)).length+' بدون رقم صالح</p><p class="sw-muted">كل زر يفتح بيانات صاحبه وحده. «فُتحت الرسالة» لا تعني أنها أُرسلت.</p>'+(missing.length?button('batch-generate','توليد كلمات جديدة للحسابات التي تحتاجها ('+missing.length+')','sw-primary'):'')+'<div class="sw-batch-list">'+us.slice(sharePage*20,sharePage*20+20).map(u=>'<article class="sw-card"><h3>'+esc(u.name||u.username)+'</h3><p dir="ltr">'+esc(u.username)+' · '+esc(C.ownerPhone(D(),u)||'لا يوجد رقم')+'</p><small>'+(!batchPhone(u)?'أضف رقماً صالحاً في سجل صاحب الحساب':!credential(u)&&u.deviceKeyHash680?'إرسال رمز الاعتماد إن كان محفوظاً على هذا الجهاز':!credential(u)?'يلزم توليد كلمة جديدة':shareOpened.has(String(u.id))?'فُتحت الرسالة':'جاهز للمشاركة')+'</small>'+((credential(u)||u.deviceKeyHash680)&&batchPhone(u)?button('batch-open','فتح واتساب','sw-primary',u.id):'')+'</article>').join('')+'</div><div class="sw-toolbar">'+(sharePage?button('batch-prev','السابق'):'')+'<span>صفحة '+(sharePage+1)+' من '+Math.max(1,Math.ceil(us.length/20))+'</span>'+((sharePage+1)*20<us.length?button('batch-next','التالي'):'')+'</div>');}
async function generateBatchPasswords(){
 requireRight('users','edit');
 const lookup=ownerLookup765(D());
 const users=batchAccounts().filter(u=>!credential(u)&&batchPhone(u,lookup));
 return changePasswords765(users,undefined,true);
}
async function openBatchRecipient(id){requireRight('users','share');const u=await localCredentialAccount250(batchAccounts().find(u=>C.same(u.id,id))),pw=credential(u),number=batchPhone(u),key=await readIssuedCode687(u);if(!u||(!pw&&!key)||!number||number!==batchPhone(u))throw Error('تغيرت بيانات الحساب؛ راجع قائمة الإرسال.');const text=message680(u,pw,key);const a=d.createElement('a');a.href='https://wa.me/'+number+'?text='+encodeURIComponent(text);a.rel='noopener';d.body.appendChild(a);a.click();a.remove();shareOpened.add(String(id));renderShareBatch();}

function roster(kind){nativeDirectory326=null;directoryRequest326++;requireRight(kind);rosterKind=kind;directoryPage=0;directoryFocus='';selected.clear();const paged=w.SchoolQuery326?.available?.()===true,list=paged?[]:rows(kind),student=kind==='students',title=student?'الطلاب':'المعلمون والموظفون';page('إدارة '+title,student?'رحلة كل طالب تبدأ بملف منظم، ومتابعة سهلة.':'فريق المدرسة وتكليفاته في مساحة واحدة.',
 stats([[paged?'…':list.length,student?'إجمالي الطلاب':'فريق المدرسة'],[paged?'…':list.filter(x=>x.active!==false&&!/withdrawn|منسحب/.test(x.status||'')).length,'نشط','mint'],[paged?'…':student?new Set(list.map(x=>x.classId).filter(Boolean)).size:list.filter(x=>x.type==='معلم').length,student?'فصل دراسي':'معلم','amber']])+
 '<div class="sw-directory-body"><div class="sw-directory-toolbar"><div><h3>'+ (student?'سجل الطلاب':'سجل الموظفين')+'</h3><p>ابحث، صفِّ النتائج، وافتح الملف المطلوب</p></div><div class="sw-toolbar">'+button('add-record',student?'＋ إضافة طالب':'＋ إضافة موظف','sw-primary')+(student?button('import-students','⇧ استيراد الطلاب')+button('export-students','↓ تصدير الكل Excel')+button('export-class','↓ تصدير الفصل Excel'):'')+'</div></div><div class="sw-filters"><div class="sw-search-field"><span>⌕</span><input id="swRosterSearch" type="search" placeholder="ابحث بالاسم، الرقم أو الهاتف"></div>'+(student?'<details class="sw-roster-filters"><summary>تصفية الطلاب حسب السنة والفصل والصف</summary><label>السنة الدراسية<select id="swRosterYear">'+rows('years').map(y=>'<option value="'+esc(y.id)+'" '+(C.same(y.id,D().settings?.academicYearId)?'selected':'')+'>'+esc(y.name||y.id)+'</option>').join('')+'</select></label><label>الفصل الدراسي<select id="swRosterTerm"><option value="">السنة كاملة</option><option>الفصل الأول</option><option>الفصل الثاني</option><option>الفصل الثالث</option></select></label><label>الصف / الشعبة<select id="swRosterClass" aria-label="الفصل"><option value="">جميع الفصول</option>'+yearClasses().map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label></details>':'')+'<select id="swRosterStatus" aria-label="حالة السجل"><option value="">كل الحالات</option><option value="active">نشط</option><option value="inactive">غير نشط</option></select><select id="swRosterSort" aria-label="ترتيب السجلات"><option value="name-asc">الاسم: أ إلى ي</option><option value="name-desc">الاسم: ي إلى أ</option><option value="number-asc">الرقم: تصاعدي</option><option value="number-desc">الرقم: تنازلي</option></select></div><div class="sw-selection-bar"><label><input type="checkbox" id="swSelectPage"> تحديد الصفحة</label><span id="swSelectedCount">لم تُحدد سجلات</span><button type="button" data-sw="directory-tools">إجراءات السجل</button></div><div id="swRoster"></div><div id="swDirectoryPager"></div></div><div class="sw-bulk-dock" id="swBulkDock" hidden><b id="swBulkCount"></b>'+button('delete-selected','حذف المحددين','sw-danger')+button('clear-roster','إلغاء التحديد')+'</div>','sw-directory');renderRoster();}
function rosterScope(){const yearId=$('swRosterYear')?.value||D().settings?.academicYearId||'',term=$('swRosterTerm')?.value||'',all=rows('enrollments'),legacy=!all.length&&!D().settings?.academicBoundariesVersion,map=new Map();for(const e of all)if(C.same(e.yearId,yearId)&&e.active!==false&&!e.deletedAt&&!['cancelled','withdrawn','notCopied','غير منسوخ'].includes(e.status))map.set(String(e.studentId),e);return{yearId,term,legacy,map,classId:x=>map.get(String(x.id))?.classId||x.classId,visible:x=>legacy||map.has(String(x.id))&&(!term||!map.get(String(x.id))?.term||map.get(String(x.id)).term===term)};}
function renderRoster(){if(w.SchoolQuery326?.available()&&$('swRoster'))return renderRosterQuery326();nativeDirectory326=null;if(!$('swRoster'))return;refreshClassOptions('swRosterClass',$('swRosterYear')?.value||D().settings?.academicYearId);const query=C.norm($('swRosterSearch').value),cls=$('swRosterClass')?.value,status=$('swRosterStatus').value,student=rosterKind==='students',scope=rosterScope(),classRows=new Map(rows('classes').map(c=>[String(c.id),c])),guardianRows=new Map(rows('guardians').map(g=>[String(g.id),g]));directoryRows=rows(rosterKind).filter(x=>(!student||scope.visible(x)||!!query)&&(!query||(student?C.studentSearchText(x,guardianRows.get(String(x.guardianId)),classRows.get(String(scope.classId(x)))):C.norm([x.fullName||x.name,x.studentNo||x.code,x.phone].join(' '))).includes(query))&&(!cls||C.same(student?scope.classId(x):x.classId,cls))&&(!status||(status==='active')===(x.active!==false&&!/withdrawn|منسحب/.test(x.status||'')))&&(!directoryFocus||C.same(x.id,directoryFocus)));if(query&&$('swRoster')?.closest('details[data-auto-fold250]'))$('swRoster').closest('details[data-auto-fold250]').open=true;directoryRows=C.sortDirectory(directoryRows,$('swRosterSort')?.value);const html=pager(directoryRows.length),classes=new Map([...classRows].map(([id,c])=>[id,c.name])),guardians=new Map([...guardianRows].map(([id,g])=>[id,g.fullName||g.name]));$('swRoster').innerHTML=recordsTable(student?['تحديد','الرقم','اسم الطالب','الفصل','ولي الأمر','الهاتف','الحالة','الملف']:['تحديد','الرقم','المعلم / الموظف','الوظيفة / التخصص','الهاتف','الحالة','الملف'],visibleDirectoryRows326().map(x=>'<tr class="sw-person '+(selected.has(String(x.id))?'is-selected':'')+'" data-id="'+esc(x.id)+'"><td class="sg-check" data-sg-control><input type="checkbox" data-record="'+esc(x.id)+'" '+(selected.has(String(x.id))?'checked':'')+' aria-label="تحديد '+esc(x.fullName||x.name)+'"></td><td class="sg-number">'+esc(x.studentNo||x.code||x.id)+'</td><td class="sg-name">'+esc(x.fullName||x.name)+'</td><td>'+esc(student?classes.get(String(scope.classId(x)))||'غير موزع على فصل':x.type||x.specialization||'موظف')+'</td>'+(student?'<td>'+esc(guardians.get(String(x.guardianId))||'—')+'</td>':'')+'<td class="sg-number">'+esc(x.phone||x.mobile||'—')+'</td><td><span class="sw-state '+(x.active===false||/withdrawn|منسحب/.test(x.status||'')?'off':'')+'">'+esc(student&&!scope.visible(x)?'غير مسجل في السنة المختارة':x.active===false?'غير نشط':({active:'نشط',withdrawn:'منسحب',graduated:'متخرج',inactive:'غير نشط'}[x.status]||x.status||'نشط'))+'</span></td><td class="sg-actions" data-sg-control>'+button('edit-record','فتح الملف','sw-open-file',x.id)+'</td></tr>').join('')||'<tr><td colspan="'+(student?8:7)+'" class="sw-empty">لا توجد سجلات تطابق البحث.</td></tr>',student?'سجل الطلاب':'سجل المعلمين والموظفين');$('swDirectoryPager').innerHTML=html;updatePager();updateSelection();if(student&&!query&&!cls&&!status)setTimeout(()=>w.SchoolClassViews250?.refresh?.(),0);}
function visibleDirectoryRows326(){return nativeDirectory326?directoryRows:directoryRows.slice(directoryPage*pageSize,(directoryPage+1)*pageSize);}
async function renderRosterQuery326(){
 const host=$('swRoster');if(!host)return;const generation=++directoryRequest326,kind=rosterKind,student=kind==='students';
 refreshClassOptions('swRosterClass',$('swRosterYear')?.value||D().settings?.academicYearId);
 const request={collection:kind,yearId:$('swRosterYear')?.value||D().settings?.academicYearId||'',term:$('swRosterTerm')?.value||'',query:$('swRosterSearch')?.value||'',classId:$('swRosterClass')?.value||'',status:$('swRosterStatus')?.value||'',sort:$('swRosterSort')?.value||'name-asc',entityId:directoryFocus,offset:Math.max(0,directoryPage)*pageSize,limit:pageSize};
 host.setAttribute('aria-busy','true');
 if(!host.children.length)host.innerHTML='<p role="status">جارٍ قراءة الصفحة…</p>';
 try{
  // Give the loading state a paint before the live local query can sort a
  // large roster. Obsolete navigation/filter requests never start the read.
  await new Promise(resolve=>{if(w.requestAnimationFrame)w.requestAnimationFrame(()=>w.setTimeout(resolve,0));else w.setTimeout(resolve,0);});
  if(generation!==directoryRequest326||$('swRoster')!==host||rosterKind!==kind)return;
  const result=await (w.SchoolQuery326.view349||w.SchoolQuery326.page)(request);if(generation!==directoryRequest326||$('swRoster')!==host||rosterKind!==kind)return;
  nativeDirectory326={request,total:result.total};directoryRows=result.rows;directoryPage=Math.floor(result.offset/pageSize);
  const html=pager(result.total);
  host.innerHTML=recordsTable(student?['تحديد','الرقم','اسم الطالب','الفصل','ولي الأمر','الهاتف','الحالة','الملف']:['تحديد','الرقم','المعلم / الموظف','الوظيفة / التخصص','الهاتف','الحالة','الملف'],directoryRows.map(x=>{
   const inactive=x.active===false||/withdrawn|منسحب/.test(x.status||'');
   return '<tr class="sw-person '+(selected.has(String(x.id))?'is-selected':'')+'" data-id="'+esc(x.id)+'"><td class="sg-check" data-sg-control><input type="checkbox" data-record="'+esc(x.id)+'" '+(selected.has(String(x.id))?'checked':'')+' aria-label="تحديد '+esc(x.fullName||x.name)+'"></td><td class="sg-number">'+esc(x.studentNo||x.employeeNo||x.code||x.id)+'</td><td class="sg-name">'+esc(x.fullName||x.name)+'</td><td>'+esc(student?x._query326?.className||'غير موزع على فصل':x.type||x.specialization||'موظف')+'</td>'+(student?'<td>'+esc(x._query326?.guardianName||'—')+'</td>':'')+'<td class="sg-number">'+esc(x.phone||x.mobile||'—')+'</td><td><span class="sw-state '+(inactive?'off':'')+'">'+esc(x.active===false?'غير نشط':({active:'نشط',withdrawn:'منسحب',graduated:'متخرج',inactive:'غير نشط'}[x.status]||x.status||'نشط'))+'</span></td><td class="sg-actions" data-sg-control>'+button('edit-record','فتح الملف','sw-open-file',x.id)+'</td></tr>';
  }).join('')||'<tr><td colspan="'+(student?8:7)+'" class="sw-empty">لا توجد سجلات تطابق البحث.</td></tr>',student?'سجل الطلاب':'سجل المعلمين والموظفين');
  $('swDirectoryPager').innerHTML=html;updatePager();updateSelection();
  const metrics=host.closest('.sw-page')?.querySelectorAll('.sw-metric b');if(metrics?.[0])metrics[0].textContent=String(result.total);if(metrics?.[1])metrics[1].textContent=String(result.activeTotal??result.total);if(metrics?.[2])metrics[2].textContent=String(student?result.classTotal??0:result.teacherTotal??0);
 }catch(error){if(generation===directoryRequest326&&$('swRoster')===host)host.innerHTML='<p class="sw-error" role="alert">'+esc(error.message)+'</p>';}
 finally{if(generation===directoryRequest326&&$('swRoster')===host)host.removeAttribute('aria-busy');}
}

function updateSelection(){const count=selected.size;if($('swSelectedCount'))$('swSelectedCount').textContent=count?'تم تحديد '+count+' سجل':'لم تُحدد سجلات';if($('swBulkDock'))$('swBulkDock').hidden=!count;if($('swBulkCount'))$('swBulkCount').textContent=count+' محدد';if($('swSelectPage'))$('swSelectPage').checked=visibleDirectoryRows326().length>0&&visibleDirectoryRows326().every(x=>selected.has(String(x.id)));}
function printRoster(){const student=rosterKind==='students',list=directoryRows,scope=rosterScope(),classes=new Map(rows('classes').map(c=>[String(c.id),c.name])),guardians=new Map(rows('guardians').map(g=>[String(g.id),g.fullName||g.name]));const heads=student?['م','رقم الطالب','الاسم','الفصل','الجنس','ولي الأمر','الهاتف']:['م','الرقم','الاسم','الوظيفة','الهاتف'];const body=list.map((x,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(x.studentNo||x.code||x.id)+'</td><td>'+esc(x.fullName||x.name)+'</td><td>'+esc(student?classes.get(String(scope.classId(x)))||'—':x.type||x.specialization||'—')+'</td>'+(student?'<td>'+esc(x.gender||x.sex||'—')+'</td><td>'+esc(guardians.get(String(x.guardianId))||'—')+'</td>':'')+'<td>'+esc(x.phone||x.mobile||'—')+'</td></tr>').join('');const title=student?'سجل الطلاب':'سجل المعلمين والموظفين',html='<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>'+title+'</title><style>@page{size:A4;margin:12mm}body{font:12px Tahoma,Arial;color:#17384e}h2{text-align:center;margin:8px 0}p{margin:6px 0 12px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #506477;padding:7px;text-align:right}th{background:#eaf1f5}tr{break-inside:avoid}.report-frame{border:1px solid #506477;padding:12px}</style></head><body><main class="report-frame"><h2>'+title+'</h2><p>عدد السجلات: '+list.length+' · السنة: '+esc(rows('years').find(y=>C.same(y.id,scope.yearId))?.name||scope.yearId)+' · الفصل: '+esc(scope.term||'السنة كاملة')+' · تاريخ الطباعة: '+new Date().toLocaleDateString('en-CA')+'</p><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></main></body></html>';w.SchoolPrint?.html?.(html,title);}
function directoryTools(){dialog('إجراءات السجل','<div class="sw-menu-actions">'+button('select-roster','تحديد جميع نتائج البحث')+button('print-roster','طباعة الصفحة المعروضة / PDF')+button('export-roster',rosterKind==='students'?'تصدير النتائج Excel':'تصدير السجل CSV')+button('delete-all','حذف كل '+(rosterKind==='students'?'الطلاب':'الموظفين'),'sw-danger')+'</div>');}

function deletePreview(all){requireRight(rosterKind,'delete');const ids=all?rows(rosterKind).map(x=>String(x.id)):Array.from(selected);if(!ids.length)throw Error('حدد سجلات للحذف.');const plan=C.deletion(D(),rosterKind,ids,false);dialog('مراجعة الحذف',`<div class="sw-error">سيُحذف ${plan.records} سجل، و${plan.accounts} حساب دخول مرتبط، و${plan.related} سجل تشغيلي مرتبط. لا يشمل ذلك النسخ الاحتياطية أو لقطات أرشيف السنوات.</div><p>تبقى حسابات أولياء الأمور وبيانات أبنائهم الآخرين محفوظة. لا يمكن التراجع عن الحذف إلا باستعادة نسخة احتياطية.</p>${formField('swDeleteConfirm',rosterKind==='students'?'اكتب «حذف '+plan.records+'» لتأكيد عدد ملفات الطلاب':'اكتب حذف للتأكيد')}<div class="sw-toolbar">${button('commit-delete','حذف السجلات المذكورة','sw-danger')}${button('close','إلغاء')}</div>`);draft={kind:rosterKind,ids,plan};}
function commitDelete(){requireRight(draft.kind,'delete');const confirmation=draft.kind==='students'?'حذف '+draft.plan.records:'حذف';if($('swDeleteConfirm').value.trim()!==confirmation)throw Error('اكتب «'+confirmation+'» لتأكيد السجلات التي راجعتها.');const p=C.deletion(D(),draft.kind,draft.ids,false);if(JSON.stringify(p)!==JSON.stringify(draft.plan))throw Error('تغيرت السجلات، أغلق النافذة وراجع الحذف من جديد.');const kind=draft.kind;C.deletion(D(),kind,draft.ids,true);save('حذف '+p.records+' سجل من '+kind);close();roster(kind);}
const reportGroups=[['الطلاب والنتائج',[['student-report','ملف الطالب','الدرجات والحضور والسجل'],['certificate-templates','قوالب الشهادات','ابتدائي وإعدادي وثانوي'],['transfer-documents','خطابات نقل الطلاب','معاينة وطباعة خطابات النقل'],['class-report','كشف الفصل والنتائج','الطلاب والمواد والمعدلات'],['top-report','أوائل الفصول','ترتيب مستقل لكل فصل'],['saved-results','كشوف النتائج المستوردة','عرض وطباعة الكشوف الرسمية'],['historical','استيراد نتائج سنوات سابقة','اختيار السنة ومعاينة قبل الاعتماد']]],['الحضور والعمل',[['attendance-report','الحضور والغياب','فترة محددة وفصل محدد'],['staff-report','تقارير الموظفين','السجل الوظيفي والتكليفات'],['staff-attendance','حضور الموظفين','سجل الدوام']],],['المالية والأرشيف',[['finance-report','الرسوم والمدفوعات','الفواتير والسداد'],['years','أرشيف السنوات','نتائج وسجلات السنوات السابقة'],['backup','النسخ الاحتياطي','مكان الحفظ والنسخ التلقائي']]]];
function reports(){requireRight('reports');page('مركز التقارير','اختر التقرير، ثم حدّد الفصل والفترة. الطباعة والتصدير متاحان داخل كل تقرير.',reportGroups.map(([name,items])=>`<h3>${name}</h3><div class="sw-grid">${items.map(([id,title,sub])=>`<button class="sw-report sw-card" data-sw="${id}"><span class="sw-avatar">${id.includes('attendance')?'✓':id.includes('top')?'★':'▤'}</span><span><b>${title}</b><small>${sub}</small></span><span style="margin-right:auto">‹</span></button>`).join('')}</div>`).join(''));}
function reportTable(title,headers,data){reportData=[headers,...data];reportTitle=title;return `<div class="sw-toolbar">${button('print-report','طباعة / حفظ PDF','sw-primary')}${button('export-report','تصدير CSV')}</div><div class="sw-table"><table><thead><tr>${headers.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${data.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${headers.length}">لا توجد سجلات ضمن الاختيار.</td></tr>`}</tbody></table></div>`;}
function attendanceReport(){requireRight('reports');const today=new Date().toISOString().slice(0,10);page('تقرير الحضور والغياب','إحصاء السجل اليومي حسب الفترة والفصل.',`<section class="sw-card"><div class="sw-grid">${formField('swFrom','من تاريخ',today.slice(0,8)+'01','date')}${formField('swTo','إلى تاريخ',today,'date')}<div><label>الفصل</label><select id="swClass"><option value="">جميع الفصول</option>${yearClasses().map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div></div>${button('refresh-attendance','عرض التقرير','sw-primary')}</section><section class="sw-card" id="swReport"></section>`);refreshAttendance();}
function refreshAttendance(){requireRight('reports');const from=$('swFrom').value,to=$('swTo').value,cls=$('swClass').value;if(!from||!to||from>to)throw Error('راجع تاريخ بداية ونهاية التقرير.');const year=D().settings.academicYearId;const data=rows('students').filter(s=>!cls||C.same(s.classId,cls)).map(s=>{const a=rows('attendance').filter(x=>C.same(x.studentId,s.id)&&(!x.yearId||C.same(x.yearId,year))&&x.date>=from&&x.date<=to);const seen=new Map();a.forEach(x=>seen.set(x.date,x));const list=[...seen.values()];return[s.fullName||s.name,(rows('classes').find(c=>C.same(c.id,s.classId))||{}).name||'',...['حاضر','غائب','متأخر','بعذر'].map(status=>list.filter(x=>x.status===status).length)];});$('swReport').innerHTML=`<h3>الفترة ${esc(from)} — ${esc(to)}</h3>`+reportTable('الحضور والغياب '+from+' إلى '+to,['الطالب','الفصل','حاضر','غائب','متأخر','بعذر'],data);}
function backup(){requireRight('backup');page('النسخ الاحتياطي',w.__schoolDesktopHost?'اختر ملفاً أو مجلداً على الكمبيوتر لحفظ النسخ الاحتياطية.':'اختر مكان الحفظ من نافذة Android، بما فيه Google Drive إذا كان متاحاً على هاتفك.',`<div class="sw-grid"><section class="sw-card"><h3>نسخة يدوية</h3><p>اختر اسم الملف وموقعه عند كل حفظ. صيغة النسخة متوافقة مع استعادة ملفات smedb الحالية.</p><div class="sw-toolbar">${button('backup-now','حفظ نسخة الآن','sw-primary')}${button('restore','استعادة نسخة')}</div></section><section class="sw-card"><h3>نسخ تلقائي إلى المكان المختار</h3><p>اختر ملفاً ثابتاً في Google Drive أو مجلداً على الجهاز. يُحدّث الملف بعد عدد العمليات الذي تحدده، ويستمر حفظ بيانات التطبيق محلياً بين النسخ. عند تعذر الوصول يحتفظ التطبيق بالبيانات محلياً ويعيد المحاولة.</p><div class="sw-toolbar">${button('backup-file','اختيار ملف تلقائي','sw-primary')}${button('backup-folder','اختيار مجلد')}${button('backup-stop','إيقاف التلقائي')}</div><div class="sw-toolbar"><label>الحفظ التلقائي بعد عدد عمليات<input id="swBackupInterval" type="number" min="1" max="10000" value="${backupStatus.interval||10}"></label>${button('backup-policy','حفظ عدد العمليات')}</div><div id="swBackupStatus" class="sw-success"></div></section></div>`);renderBackupStatus();native('backup-status');}
function renderBackupStatus(){if($('swBackupInterval')&&d.activeElement!==$('swBackupInterval')&&backupStatus.interval)$('swBackupInterval').value=backupStatus.interval;if($('swBackupStatus'))$('swBackupStatus').textContent=(backupStatus.message?backupStatus.message+' — بعد كل '+(backupStatus.interval||10)+' عمليات':'')||'لم يُحدد مكان للنسخ التلقائي بعد.';}
function exportStudents(scope='all'){
 requireRight('students','export');const scopeInfo=rosterScope(),yearId=scopeInfo.yearId,selectedClass=$('swRosterClass')?.value||'';
 if(scope==='class'&&!selectedClass)throw Error('اختر الفصل أولاً لتصدير كشفه.');
 const classes=new Map(rows('classes').map(c=>[String(c.id),c])),guardians=new Map(rows('guardians').map(g=>[String(g.id),g])),enrollments=new Map(rows('enrollments').filter(e=>C.same(e.yearId,yearId)&&e.active!==false&&!e.deletedAt).map(e=>[String(e.studentId),e]));
 const classOf=s=>classes.get(String(enrollments.get(String(s.id))?.classId||s.classId||''));
 const list=(scope==='results'?directoryRows:rows('students')).filter(s=>scopeInfo.visible(s)&&(scope!=='class'||C.same(classOf(s)?.id,selectedClass))).slice().sort((a,b)=>{
  const ca=classOf(a),cb=classOf(b),order=Number(ca?.gradeOrder??ca?.order??0)-Number(cb?.gradeOrder??cb?.order??0);
  return order||String(ca?.name||'').localeCompare(String(cb?.name||''),'ar')||String(ca?.section||'').localeCompare(String(cb?.section||''),'ar')||String(a.fullName||a.name||'').localeCompare(String(b.fullName||b.name||''),'ar');
 });
 const matrix=[['م','الرقم الأكاديمي','اسم الطالب','الصف','الشعبة','الجنس','ولي الأمر','هاتف الطالب','هاتف ولي الأمر','الحالة','السنة الدراسية']];
 const year=rows('years').find(y=>C.same(y.id,yearId));for(const [i,s] of list.entries()){const cls=classOf(s),guardian=guardians.get(String(s.guardianId));matrix.push([String(i+1),String(s.studentNo||s.code||s.id||''),s.fullName||s.name||'',cls?.name||'',cls?.section||'',s.gender||s.sex||'',guardian?.fullName||guardian?.name||'',String(s.phone||s.mobile||''),String(guardian?.phone||guardian?.mobile||''),s.status||'',year?.name||'']);}
 const label=scope==='class'?'كشف-'+(classes.get(String(selectedClass))?.name||'الفصل'):scope==='results'?'نتائج-بحث-الطلاب':'جميع-الطلاب';
 if(w.__schoolNativeHost){w.__schoolPendingWorkbookJson=JSON.stringify({sheets:[{name:'الطلاب',rows:matrix}]});native('download-xlsx?name='+encodeURIComponent(label+'.xlsx'));}
 else exportCsv(label,matrix);
}
function exportCsv(name,matrix){const text=C.csv(matrix);if(w.__schoolNativeHost){w.__v11PendingDownloadB64=btoa(unescape(encodeURIComponent(text)));native('download?name='+encodeURIComponent(name+'.csv')+'&mime='+encodeURIComponent('text/csv'));}else{const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})),a=d.createElement('a');a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}
function extendDrawer(nav){if(w.SchoolNavigation)w.SchoolNavigation.render(nav);}
function refreshAccounts(){const filters={};for(const id of ['swSearch','swRole','swAccountClass','swAccountStatus','swAccountSort']){const el=$(id);if(el)filters[id]=el.value;}const position=directoryPage;accounts();for(const [id,value]of Object.entries(filters))if($(id))$(id).value=value;directoryPage=position;renderAccounts();return true;}
function handles(r){if(!C.admin(U()))return false;return ['users','usersV8','credentials','accountsV1393T','studentAccountsV12','accountsCenterV121','reports','reportsV1393R','reportsV1393T','backup','backupV12','backupV1393T','students','studentRegistry','staff','staffRegistry'].includes(r);}
function open(r){route=r;w.SchoolDesign?.noteRoute?.(r);try{if(['users','usersV8','credentials','accountsV1393T','studentAccountsV12','accountsCenterV121'].includes(r))accounts();else if(r.startsWith('reports'))reports();else if(r.startsWith('backup'))backup();else if(['students','studentRegistry'].includes(r))roster('students');else roster('staff');}catch(e){msg(e.message);}return true;}
const actions={'issue-teacher-code':issueTeacherCode715,'save-tailor584':saveTailor584,'set-password':setPasswordDialog,'save-password':savePassword,'bulk-share':bulkShare,'prepare-share':prepareShare,'batch-next':()=>{sharePage++;renderShareBatch();},'batch-prev':()=>{sharePage--;renderShareBatch();},'batch-generate':generateBatchPasswords,'batch-open':openBatchRecipient,close,provision,security:()=>w.SchoolSecurity.show(),'import-students':()=>w.go('studentImportV6'),'export-students':()=>exportStudents('all'),'export-class':()=>exportStudents('class'),'account-menu':accountMenu,'directory-tools':directoryTools,'page-prev':()=>{directoryPage--;directoryFocus='';$('swAccountRows')?renderAccounts():renderRoster();},'page-next':()=>{directoryPage++;directoryFocus='';$('swAccountRows')?renderAccounts():renderRoster();},'preview-accounts':preview,'commit-accounts':commitAccounts,reset,share,'print-credentials':printCredentials,'bulk-print-credentials465':bulkPrintCredentials465,'output-credentials465':outputBulkCredentials465,'send-whatsapp':sendWhatsApp,'edit-account':id=>{close();w.SchoolV1393Targeted.editAccount(id)},permissions:()=>w.go('rolesPermissionsV1393R'),bindings:()=>{w.setContent('ارتباط الأجهزة','<section class="sw-card"><div id="v1393rDeviceList"></div></section>');w.SchoolV1393Revision.loadDeviceBindings();},'check-draft':()=>{if(accountCreateBusy390)return;draft.forEach(x=>x.selected392=true);renderDraft392();},'uncheck-draft':()=>{if(accountCreateBusy390)return;draft.forEach(x=>x.selected392=false);renderDraft392();},'draft-prev392':()=>{if(!accountCreateBusy390){draftPage392--;renderDraft392();}},'draft-next392':()=>{if(!accountCreateBusy390){draftPage392++;renderDraft392();}},'select-roster':()=>{directoryRows.forEach(x=>selected.add(String(x.id)));close();renderRoster();},'clear-roster':()=>{selected.clear();renderRoster();},'delete-selected':()=>deletePreview(false),'delete-all':()=>deletePreview(true),'commit-delete':commitDelete,'add-record':()=>{requireRight(rosterKind,'add');if(rosterKind==='students')w.go('studentAddV1393T');else w.openEntity('staff',0);},'edit-record':id=>{requireRight(rosterKind,'edit');if(rosterKind==='students')w.openStudentForm(Number(id));else w.openEntity('staff',id);},'print-roster':()=>{requireRight(rosterKind,'export');close();printRoster();},'export-roster':()=>{requireRight(rosterKind,'export');if(rosterKind==='students')exportStudents('results');else exportCsv(rosterKind,[['الاسم','الرقم','الهاتف'],...rows(rosterKind).map(x=>[x.fullName||x.name,x.studentNo||x.code||x.id,x.phone])]);},'certificate-templates':()=>w.SchoolCertificates.show(),'transfer-documents':()=>w.SchoolCertificates.show('transferDocuments'),'student-report':()=>w.SchoolV1393Targeted.showStudentReport(),'class-report':()=>w.SchoolV1393Targeted.showClassReport(),'top-report':()=>w.SchoolV1393Targeted.showTopStudents(),'staff-report':()=>w.SchoolV1393Targeted.showStaffReport(),'attendance-report':attendanceReport,'refresh-attendance':refreshAttendance,'staff-attendance':()=>w.go('staffAttendanceV1393T'),'saved-results':()=>w.v11ShowSavedResults(),'historical':()=>w.SchoolV1393Targeted?.showHistoricalImport?.()||w.go('historicalResultsV1393T'),'finance-report':()=>w.go('finance'),years:()=>w.go('yearsArchiveV1393R'),backup,'print-report':()=>w.SchoolV60?.officialPrint?.('#content',reportTitle||'تقرير المدرسة'),'export-report':()=>{requireRight('reports','export');exportCsv(reportTitle,reportData);},'backup-now':()=>{requireRight('backup','export');w.v133BackupExport();},restore:()=>{requireRight('backup','import');if(w.confirm('استعادة النسخة تستبدل بيانات هذا الجهاز. هل تريد اختيار نسخة للاستعادة؟'))native('backup-restore');},'backup-policy':()=>{requireRight('backup','export');const n=Number($('swBackupInterval').value);if(!Number.isInteger(n)||n<1||n>10000)throw Error('حدد عدداً صحيحاً من 1 إلى 10000.');w.__schoolBackupInterval=n;native('backup-policy');},'backup-file':()=>{requireRight('backup','export');native('backup-pick?mode=file');},'backup-folder':()=>{requireRight('backup','export');native('backup-pick?mode=folder');},'backup-stop':()=>{requireRight('backup','export');native('backup-stop');}};
const previousExport326=actions['export-roster'];actions['export-roster']=async()=>{if(!nativeDirectory326)return previousExport326();const original=directoryRows;try{directoryRows=await w.SchoolQuery326.all(nativeDirectory326.request);return previousExport326();}finally{directoryRows=original;}};
actions['select-roster']=async()=>{const list=nativeDirectory326?await w.SchoolQuery326.all(nativeDirectory326.request):directoryRows;list.forEach(x=>selected.add(String(x.id)));close();return renderRoster();};
const openCurrentStudentForm=id=>{if(typeof w.schoolV6OpenStudentForm==='function')return w.schoolV6OpenStudentForm(id==null||id===''?'':String(id));if(typeof w.openStudentForm==='function')return w.openStudentForm(Number(id)||0);return w.go('studentAddV1393T',id)};
actions['archive-account']=id=>{requireRight('users','delete');const core=w.SchoolAccountManagement292;if(!core)throw Error('خدمة إدارة الحسابات غير متاحة.');if(!w.confirm('حذف الحساب من الاستخدام مع حفظ سجلاته التاريخية؟'))return;core.softDelete(D(),U(),[id]);save('حذف منطقي لحساب مستخدم');close();refreshAccounts();};
actions['restore-account']=id=>{requireRight('users','edit');w.SchoolAccountManagement292.restore(D(),U(),id);save('استعادة حساب مستخدم');close();refreshAccounts();};
actions['end-account-sessions']=id=>{requireRight('users','edit');close();return w.SchoolV1393Targeted.endAccountSessions(id);};
actions['add-record']=()=>{requireRight(rosterKind,'add');if(rosterKind==='students')openCurrentStudentForm('');else w.openEntity('staff',0);};
actions['edit-record']=id=>{requireRight(rosterKind,'edit');if(rosterKind==='students'){const studentId=String(id);try{if(typeof w.SchoolAcademicHistory292?.openProfile==='function')return w.SchoolAcademicHistory292.openProfile(studentId,'overview');if(typeof w.v11OpenStudentProfile==='function')return w.v11OpenStudentProfile(studentId,'overview');if(typeof w.schoolV6StudentDetails==='function')return w.schoolV6StudentDetails(studentId);if(typeof w.openStudentProfile==='function')return w.openStudentProfile(studentId);if(typeof w.SchoolStudentFiles?.show==='function')return w.SchoolStudentFiles.show(studentId);}catch(error){w.toast?.('تعذر فتح ملف الطالب.');throw error;}return openCurrentStudentForm(studentId);}else w.openEntity('staff',id);};
d.addEventListener('click',async e=>{const r=e.target.closest('[data-sw-route]');if(r){e.preventDefault();return w.go(r.dataset.swRoute);}const b=e.target.closest('[data-sw]');if(!b)return;e.preventDefault();const fn=actions[b.dataset.sw];if(!fn)return;try{b.disabled=true;await fn(b.dataset.id);}catch(x){const out=$('swError');if(out){out.className='sw-error';out.textContent=x.message;}else msg(x.message);}finally{b.disabled=false;}});

let filterTimer;
d.addEventListener('input',e=>{if(!['swSearch','swRosterSearch'].includes(e.target.id))return;clearTimeout(filterTimer);filterTimer=setTimeout(()=>{directoryPage=0;directoryFocus='';$('swAccountRows')?renderAccounts():renderRoster();},150);});
d.addEventListener('input',e=>{if(!accountCreateBusy390&&e.target.matches('[data-username]')){const item=draft[Number(e.target.dataset.username)];if(item)item.username=e.target.value;}});
d.addEventListener('change',e=>{if(e.target.matches('[data-draft]')){if(!accountCreateBusy390){const item=draft[Number(e.target.dataset.draft)];if(item)item.selected392=e.target.checked;}return;}if(e.target.id==='swPasswordMode'){$('swProvisionCustom').hidden=e.target.value!=='custom';$('swPrefix').closest('div').hidden=e.target.value==='custom';}if(e.target.id==='swCreateRole'&&$('swHeadControls'))$('swHeadControls').hidden=e.target.value!=='classHead';if(['swCreateRole','swHeadSource','swHeadClass'].includes(e.target.id)&&$('swDraft')){$('swDraft').innerHTML='';draft=[];}if(e.target.matches('[data-account-select]')){const id=e.target.dataset.accountSelect;e.target.checked?accountSelected.add(id):accountSelected.delete(id);e.target.closest('.sw-person')?.classList.toggle('is-selected',e.target.checked);updateAccountSelection();}if(e.target.id==='swSelectAccounts'){directoryRows.forEach(u=>e.target.checked?accountSelected.add(String(u.id)):accountSelected.delete(String(u.id)));renderAccounts();}if(['swRole','swAccountClass','swAccountStatus','swAccountSort','swRosterYear','swRosterTerm','swRosterClass','swRosterStatus','swRosterSort'].includes(e.target.id)){directoryPage=0;directoryFocus='';$('swAccountRows')?renderAccounts():renderRoster();}if(e.target.matches('[data-record]')){const id=e.target.dataset.record;e.target.checked?selected.add(id):selected.delete(id);e.target.closest('.sw-person').classList.toggle('is-selected',e.target.checked);updateSelection();}if(e.target.id==='swSelectPage'){visibleDirectoryRows326().forEach(x=>e.target.checked?selected.add(String(x.id)):selected.delete(String(x.id)));renderRoster();}});

function install(){const key=U()?String(D().settings&&D().settings.schoolCode||'')+'|'+String(U().id)+'|'+C.role(U()):'';if(key!==session){passwords.clear();passwordVersions.clear();credentialScopes528.clear();accountSelected.clear();shareBatch=[];shareOpened.clear();session=key;}if(D().settings)D().settings.autoCreateAccounts=false;extendDrawer(d.querySelector('#drawer nav'));}
w.SchoolWorkspace={retainIssuedCode687,readIssuedCode687,saveIssuedCode687,tailorAccount584,rememberCreatedCredential528,shareCredentials:id=>share(id),credentialMessage:id=>{const u=rows('users').find(x=>C.same(x.id,id));assertCredentialAccount250(u);const pw=credential(u);if(!pw)throw Error('كلمة المرور الحالية غير قابلة للعرض؛ جهز كلمة جديدة من إدارة الحساب.');return message680(u,pw);},accountJob415:()=>accountJob415?{...accountJob415}:null,refreshAccounts,refreshSyncedLists:()=>{if(!U())return false;if($('swAccountRows')){renderAccounts();return true;}if($('swRoster')){renderRoster();return true;}return false;},handles,open,clearCredentials,extendDrawer,backupStatus:s=>{backupStatus=s;renderBackupStatus();},reports,accounts,core:C,rosterRows:()=>directoryRows.slice(),rosterIsPaged:()=>!!nativeDirectory326||w.SchoolQuery326?.available()===true,rosterScope,focusRecord:id=>{directoryFocus=String(id);directoryPage=0;$("swAccountRows")?renderAccounts():renderRoster();}};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();setInterval(install,4000);
})(window,document);
