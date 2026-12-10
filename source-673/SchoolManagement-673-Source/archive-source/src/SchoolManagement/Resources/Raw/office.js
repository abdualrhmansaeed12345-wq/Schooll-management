(function(w,d){'use strict';const C=w.SchoolErpCore,W=w.SchoolWorkspaceCore,$=id=>d.getElementById(id),D=()=>w.db,U=()=>w.currentUser,rows=k=>C.rows(D(),k),E=()=>w.SchoolErp,esc=v=>E().esc(v),name=C.name,find=(k,id)=>C.find(D(),k,id),year=()=>D().settings.academicYearId;
const routes={yearRegistration292:'students',dashboard:'reports',feesHubV15:'finance',bookSuppliers:'books',bookDistribution:'books',schoolStores:'books',academicHub293:'academic',textbooksV12:'books',bookPurchases:'books',classFees:'finance',fees:'finance',invoices:'finance',financeV8:'finance',payments:'finance',expenses:'finance',currencySettings:'finance',library:'library',inventory:'inventory',booksInventoryHubV16:'inventory',yearsArchiveV1393R:'years',morningAssembly:'activities',schoolRadio:'activities',detailedReports:'reports',students:'students',studentFiles:'students',studentProfile:'students',transport:'transport',buses:'transport',routes:'transport',monthlyAssessments:'grades',grades:'grades',scheduleGeneratorV12:'academic',examSchedulesV12:'academic',examSeats:'academic',lessonPlans:'academic',attendance:'attendance',staffAttendanceV1393T:'attendance',myAttendanceV121:'attendance',changeOwnPasswordV12:'self',syncTenantV12:'self',notificationsV12:'notifications',reportsV1393R:'reports',complaintsV12:'notifications',dataRequestsV12:'requests',registrationSettings275:'settings',onlineRegistrationReview275:'onlineRegistration',onlinePaymentReview275:'onlineRegistration'};
let lessonDay='';const dayValue=offset=>{const base=w.SchoolPortalCore.today(D()),[y,m,day]=base.split('-').map(Number),date=new Date(y,m-1,day+offset);return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');};
function admin(){if(!C.admin(U()))throw Error('إدارة الحسابات متاحة لمدير النظام ومدير المدرسة فقط.');}
function root(u){return String(u?.username||'').toLowerCase()==='admin'||C.role(u)==='admin'||u?.isFullAdmin===true;}
function manageable(u){return u&&!C.same(u.id,U()?.id)&&(!root(u)||root(U())&&rows('users').some(x=>root(x)&&x.active!==false&&!C.same(x.id,u.id)));}
function staffChoicesForRole(role,selectedId){const list=(W.candidates(D(),role)||[]).map(x=>find('staff',x.ownerId)).filter(Boolean);const current=selectedId?find('staff',selectedId):null;if(current&&!list.some(x=>C.same(x.id,current.id)))list.unshift(current);return list.filter((x,i,a)=>x&&a.findIndex(y=>C.same(y.id,x.id))===i);}
function staffSelectMarkup(role,selectedId){return E().select('ofStaff','اختر من المعلمين والموظفين',staffChoicesForRole(role,selectedId),selectedId);}
function account(id){admin();const old=find('users',id)||{},allRoles={...(root(U())?{admin:'مدير النظام'}:{}),manager:'مدير المدرسة',...C.departments,teacher:'معلم',classHead:'رئيس الفصل',employee:'موظف'};if(id&&!manageable(old)){if(C.same(old.id,U().id))return w.SchoolPassword.show();throw Error('حساب مدير النظام محمي.');}const initialRole=old.role||'manager';E().modal(id?'إدارة حساب الموظف':'إنشاء مستخدم إداري','<div class="cfg-grid"><div id="ofStaffWrap">'+staffSelectMarkup(initialRole,old.staffId)+'</div>'+E().field('ofName','الاسم',old.name)+E().field('ofUsername','اسم المستخدم بالإنجليزية',old.username)+E().select('ofRole','الدور',Object.entries(allRoles).map(([id,name])=>({id,name})),initialRole)+(!id?E().field('ofPassword','كلمة المرور — حروف وأرقام','','password'):'')+'<label><input type="checkbox" id="ofActive" '+(old.active!==false?'checked':'')+'> حساب فعال</label></div><h3>صلاحيات العمل</h3><div id="ofPermissions"></div>'+(!id?'':'<div class="sw-toolbar">'+E().button('account-reset','تعيين كلمة جديدة',id)+(manageable(old)?E().button('account-toggle',old.active===false?'تفعيل الحساب':'توقيف الحساب',id):'')+E().button('account-delete','حذف الحساب',id)+'</div>'),async()=>{admin();if(id&&!manageable(find('users',id)))throw Error('الحساب محمي.');const staff=find('staff',$('ofStaff').value),role=$('ofRole').value,username=$('ofUsername').value.trim().toLowerCase(),fullName=$('ofName').value.trim();if(role!=='admin'&&!staff||!fullName||!Object.hasOwn(allRoles,role)||!/^[a-z][a-z0-9._-]{1,39}$/.test(username))throw Error('حدد الموظف والاسم والدور واسم دخول إنجليزي من خانتين على الأقل.');if(role!=='admin'&&!staffChoicesForRole(role,old.staffId).some(x=>C.same(x.id,staff.id)))throw Error('اختر موظفاً مناسباً لهذا الدور.');if(rows('users').some(u=>!C.same(u.id,id)&&String(u.username).toLowerCase()===username))throw Error('اسم المستخدم مكرر.');const permissions={};d.querySelectorAll('[data-of-module]').forEach(input=>{const p=permissions[input.dataset.ofModule]=permissions[input.dataset.ofModule]||{};p[input.dataset.ofAction]=input.checked;});const record={...old,id:id||E().uid(),name:fullName,username,staffId:staff?.id||'',role,isFullAdmin:role==='admin',active:$('ofActive').checked,officePermissions:permissions,roleTemplatePermissions:w.SchoolRoleTemplates250?.template(role)?.permissions||null,roleTemplateActive:w.SchoolRoleTemplates250?.template(role)?.active!==false,updatedAt:new Date().toISOString()};if(!id)await W.securePassword(record,$('ofPassword').value,crypto);admin();const target=find('users',id);if(target)Object.assign(target,record);else D().users.push(record);E().save('حفظ حساب إداري وصلاحياته');w.SchoolWorkspace.open('usersV8');});const refreshStaff=()=>{const role=$('ofRole').value||initialRole,selected=$('ofStaff').value||old.staffId||'';$('ofStaffWrap').innerHTML=staffSelectMarkup(role,selected);attachStaff();};const syncStaff=()=>{const s=find('staff',$('ofStaff').value);if(s){$('ofName').value=name(s);if(!id)$('ofUsername').value=W.unique(name(s),rows('users'));}else if(!id){$('ofName').value='';$('ofUsername').value='';}};const attachStaff=()=>{$('ofStaff').onchange=syncStaff;syncStaff();};const permissions=()=>{const role=$('ofRole').value;const temp={role,active:true,officePermissions:C.same(role,old.role)?old.officePermissions:{}};$('ofPermissions').innerHTML=['admin','manager'].includes(role)?'<p>مدير المدرسة يدير المدرسة كاملة، ولا يحذف حساب مدير النظام.</p>':E().table(['القسم','عرض','إضافة','تعديل','حذف','تصدير','إعداد'],Object.entries(C.modules).map(([m,label])=>[label,...['view','add','edit','delete','export','configure'].map(a=>'<input type="checkbox" data-of-module="'+m+'" data-of-action="'+a+'" '+(C.can(D(),temp,m,a)?'checked':'')+' aria-label="'+label+' '+a+'">')]));};$('ofRole').onchange=()=>{refreshStaff();$('ofStaffWrap').hidden=$('ofRole').value==='admin';permissions();};attachStaff();permissions();$('ofStaffWrap').hidden=initialRole==='admin';}

function reset(id){admin();const u=find('users',id);if(!manageable(u))throw Error('الحساب محمي.');E().modal('كلمة مرور جديدة لـ '+esc(u.name),E().field('ofNewPassword','كلمة المرور الجديدة','','password')+E().field('ofConfirm','تأكيدها','','password'),async()=>{if($('ofNewPassword').value!==$('ofConfirm').value)throw Error('كلمتا المرور غير متطابقتين.');const draft={...u};await W.securePassword(draft,$('ofNewPassword').value,crypto);admin();if(!manageable(u))throw Error('الحساب محمي.');Object.assign(u,draft,{updatedAt:new Date().toISOString()});E().save('إعادة تعيين كلمة مرور حساب إداري');});}
function isBranchManager575(){const u=U(),role=String(u?.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();return !!u?.branchId&&u.isFullAdmin!==true&&String(u.username||'').toLowerCase()!=='admin'&&['manager','schoolmanager','مدير','مديرالمدرسه'].includes(role);}
function branchReady575(){return isBranchManager575()&&(D().settings?.officeScoped===true||D().v12?.scopedBootstrap===true)&&w.SchoolOfficeSync?.eligible?.(U(),D())===true;}
const branchRoutes575={dashboard:'self',students:'students',studentFiles:'students',studentProfile:'students',staffDirectoryV16:'academic',teachingAssignmentsV12:'academic',classSubjectsV13107:'academic',scheduleGeneratorV12:'academic',examSchedulesV12:'academic',grades:'grades',monthlyAssessments:'grades',attendance:'attendance',staffAttendanceV1393T:'attendance',onlineRegistrationReview275:'onlineRegistration',onlinePaymentReview275:'onlineRegistration',invoices:'finance',payments:'finance',financeV8:'finance',feesHubV15:'finance',reportsV1393R:'reports',syncTenantV12:'self',changeOwnPasswordV12:'self'};
function branchPermitted575(r){return r==='dashboard'||branchReady575()&&Object.hasOwn(branchRoutes575,r)&&w.SchoolRoleTemplates253?.allowedRoute?.(r)!==false&&(branchRoutes575[r]==='self'||C.can(D(),U(),branchRoutes575[r],'view'));}
function branchDashboard575(){
 const ready=branchReady575();
 w.closeDrawer?.();w.SchoolDesign?.noteRoute?.('dashboard');
 if(!ready){w.setContent('إدارة الفرع','<section class="sw-card">أعد تسجيل الدخول بحساب مدير الفرع لتحميل بياناته المصرح بها. لم تُعرض بيانات الإدارة العامة.</section>');return true;}
 const labels={students:'طلاب الفرع',staffDirectoryV16:'موظفو الفرع',teachingAssignmentsV12:'تكليفات المعلمين',classSubjectsV13107:'مواد الفصول',scheduleGeneratorV12:'الجدول',examSchedulesV12:'الاختبارات',grades:'الدرجات',attendance:'الحضور',staffAttendanceV1393T:'دوام الموظفين',onlineRegistrationReview275:'التسجيل الإلكتروني',onlinePaymentReview275:'المدفوعات الإلكترونية',feesHubV15:'الإدارة المالية',invoices:'الفواتير',payments:'التحصيل',reportsV1393R:'التقارير',syncTenantV12:'مزامنة الفرع',changeOwnPasswordV12:'كلمة المرور'};
 const groups=[['الطلاب والموظفون',['students','staffDirectoryV16','attendance','staffAttendanceV1393T']],['المالية والتسجيل',['invoices','payments','feesHubV15','onlineRegistrationReview275','onlinePaymentReview275']],['الأعمال الأكاديمية',['teachingAssignmentsV12','classSubjectsV13107','scheduleGeneratorV12','examSchedulesV12','grades']],['التقارير والحساب',['reportsV1393R','syncTenantV12','changeOwnPasswordV12']]];
 const items=groups.flatMap(([,keys])=>keys.filter(branchPermitted575).map(route=>({route,label:labels[route]})));
 w.setContent('إدارة الفرع',deskHome('manager',items,[]));return true;
}
function permittedRoute(r){
 if(r==='yearRegistration292')return (!isBranchManager575()||branchPermitted575(r))&&!!w.SchoolOnlineRegistration?.canRegisterManagement718?.(D(),U());
 if(r==='schoolUniform')return permittedRoute('inventory')||permittedRoute('booksInventoryHubV16');
 if(isBranchManager575())return branchPermitted575(r);
 const actor=U();if(C.role(actor)==='archivist'&&['reports','detailedReports','reportsV1393R'].includes(r))return false;if(!C.office(actor)&&!C.admin(actor))return false;
 if(['inventory','booksInventoryHubV16'].includes(r)&&!C.can(D(),actor,'inventory','view'))return false;
 if(w.SchoolRoleTemplates250?.template(actor?.role,true))return w.SchoolRoleTemplates250.allowedRoute(r);
 if(C.role(actor)==='cashier'&&['invoices','classFees','fees','bookPurchases','bookSuppliers'].includes(r))return false;
 if(C.role(actor)==='storekeeper'&&r==='bookPurchases')return false;
 return ['dashboard','changeOwnPasswordV12','syncTenantV12','appearanceV12'].includes(r)||!!(routes[r]&&C.can(D(),actor,routes[r]));
}
function accountantTools(){const top=d.querySelector('#shellView>.topbar'),accountant=C.role(U())==='accountant';if(!top)return;let bar=$('ofAccountantTools');if(!accountant){bar?.remove();return;}if(bar)return;bar=d.createElement('div');bar.id='ofAccountantTools';bar.className='of-accountant-tools';bar.innerHTML=(w.__schoolDesktopHost?'<button type="button" data-of-accountant="back" aria-label="رجوع خطوة">↩ رجوع</button>':'')+'<button type="button" data-of-accountant="quick">＋ إضافة سريعة</button><button type="button" data-of-accountant="notifications">🔔 الإشعارات</button><button type="button" data-of-accountant="relogin">إعادة الدخول</button><button type="button" data-of-accountant="logout">خروج</button>';top.appendChild(bar);}
function quickMenu(){let box=d.getElementById('ofQuickDialog');if(box){box.remove();return;}box=d.createElement('div');box.id='ofQuickDialog';box.className='sw-dialog sw-page';box.innerHTML='<section role="dialog" aria-modal="true" aria-label="إضافة سريعة للمحاسب"><div class="sw-toolbar"><h2>إضافة سريعة</h2><button type="button" data-of-accountant="close-quick">إغلاق</button></div><div class="of-accountant-quick"><button data-of-quick="invoice">فاتورة طالب</button><button data-of-quick="receipt">سند قبض</button><button data-of-quick="payment">سند صرف</button><button data-of-quick="purchase">فاتورة شراء</button></div></section>';d.body.appendChild(box);}
function accountantQuick(action){
 if(!C.can(D(),U(),'finance','add'))throw Error('ليست لديك صلاحية إضافة عملية مالية.');
 if(action==='receipt'||action==='payment')return w.SchoolFinance.open(action);
 if(!C.canDocument495(D(),U(),action==='purchase'?'purchase':'invoice','add'))throw Error('إصدار هذا المستند غير مفوض لحسابك.');
 w.SchoolFinance.show('financeV8');const key=action==='purchase'?'purchase-invoice':'sales-invoice',button=d.querySelector('#sfPage [data-sf="'+key+'"]');
 if(!button)throw Error('تعذر فتح نموذج العملية.');button.click();
}
function accountantMetrics696(){
 const actor=U();
 const totals=new Map();
 const recent=[];
 const preview=(D().settings?.officeScoped===true||D().v12?.scopedBootstrap===true)&&D().users?.length===1&&C.same(D().users[0]?.id,actor.id)&&w.SchoolOfficeSync?.eligible?.(actor,D())===true;

 for(const invoice of rows('invoices')){
  if(!C.active(invoice)||invoice.cancelled||!C.same(invoice.yearId,year())||actor.branchId&&!C.same(invoice.branchId||find('classes',invoice.classId)?.branchId,actor.branchId))continue;
  const rules=w.SchoolRolePermissions292Core;if(!rules?.recordAllowed?.(D(),actor,invoice,{module:'finance',dataType:'financial'}))continue;
  const currency=invoice.currency||D().settings.baseCurrency||'YER',t=totals.get(currency)||{billed:0,paid:0};
  t.billed+=Number(invoice.total)||0;t.paid+=Number(invoice.paid)||0;totals.set(currency,t);
  if(preview){
   const date=String(invoice.date||invoice.createdAt||'').slice(0,10);
   if(/^\d{4}-\d{2}-\d{2}$/.test(date)){
    const index=recent.findIndex(entry=>date>entry.date);
    if(index>=0||recent.length<5)recent.splice(index<0?recent.length:index,0,{date,invoice,currency});
    if(recent.length>5)recent.pop();
   }
  }

 }
 return [...totals].map(([currency,t])=>{
  const amounts=[['المفوتر للطلاب',t.billed],['المسدّد',t.paid],['المتبقي',t.billed-t.paid]];
  const cards=amounts.map(([label,value],index)=>'<article data-of-metric="'+index+'"><small>'+label+'</small><b>'+esc(value.toLocaleString('ar',{maximumFractionDigits:2})+' '+currency)+'</b></article>').join('');
  const percent=t.billed>0&&t.paid>=0&&t.paid<=t.billed?Math.round(100*t.paid/t.billed):null;
  const chart=percent===null?'':'<section class="rb-collection"><div class="rb-ring" aria-hidden="true" style="--paid:'+percent+'%"><b>'+percent+'%</b></div><div><strong>تحصيل فواتير الطلاب</strong><p>'+percent+'% من المفوتر · '+esc(currency)+'</p></div></section>';
  return '<div class="se-finance-metrics of-accountant-metrics" aria-label="ملخص فواتير الطلاب — '+esc(currency)+'">'+cards+'</div>'+chart;
 }).join('')+(recent.length?boardTable('آخر الفواتير',['رقم الفاتورة','التاريخ','القيمة','العملة'],recent.map(({invoice,date,currency})=>[invoice.number||invoice.id,date,invoice.total,currency]),''):'');
}
function accountantPanels(items,quick,metrics=''){
 const groups=[
  ['summary','ملخص الحسابات',['feesHubV15','bookSuppliers','bookPurchases','classFees']],
  ['students','حسابات الطلاب',['invoices','students','studentFiles','studentProfile']],
  ['payments','القبض والصرف',['financeV8','payments','expenses']],
  ['funds','الصناديق والبنوك',[]],
  ['reports','التقارير',['reportsV1393R','detailedReports']]
 ];
 const actor=U(),fundIds=new Set([actor.financialAccountId||actor.cashboxId||actor.assignedFinancialAccountId||actor.accountId,...(actor.allowedFinancialAccountIds||[])].filter(Boolean).map(String));
 const funds=C.can(D(),actor,'finance','view')?rows('financialAccounts').filter(a=>fundIds.has(String(a.id))&&a.active!==false&&!a.deletedAt&&(!actor.branchId||!a.branchId||C.same(a.branchId,actor.branchId))):[];
 const named=new Set(groups.flatMap(g=>g[2]));
 const links=entries=>entries.map(x=>'<button type="button" data-of-route="'+esc(x.route)+'"><b>'+esc(x.label)+'</b><span aria-hidden="true">↗</span></button>').join('');
 const sections=groups.map(([id,label,routes])=>{
  let body=links(items.filter(x=>routes.includes(x.route)||id==='summary'&&!named.has(x.route)));
  if(id==='payments')body+=quick.filter(x=>['receipt','payment'].includes(x[0])).map(([key,title])=>'<button type="button" data-of-quick="'+key+'">'+esc(title)+'</button>').join('');
  if(id==='funds'&&C.can(D(),actor,'finance','view'))body=funds.length?funds.map(a=>'<article class="of-accountant-fund"><span aria-hidden="true">'+(a.type==='bank'?'▤':'▣')+'</span><div><b>'+esc(a.name)+'</b><small>'+(a.type==='bank'?'بنك':'صندوق نقدي')+'</small></div></article>').join(''):'<p>لم تُعيّن الإدارة حسابًا ماليًا متاحًا لهذا المستخدم.</p>';
  return {id,label,body,metrics:id==='summary'?metrics:''};
 }).filter(s=>s.body||s.metrics);
 return '<section data-of-accountant-panels><nav class="of-accountant-tabs" role="tablist" aria-label="أقسام المحاسب">'+sections.map((s,i)=>'<button type="button" role="tab" id="of-tab-'+s.id+'" aria-controls="of-panel-'+s.id+'" aria-selected="'+(i===0)+'" aria-pressed="'+(i===0)+'" tabindex="'+(i===0?'0':'-1')+'" data-of-panel="'+s.id+'">'+s.label+'</button>').join('')+'</nav>'+sections.map((s,i)=>'<section class="of-accountant-panel" role="tabpanel" id="of-panel-'+s.id+'" aria-labelledby="of-tab-'+s.id+'" tabindex="0" '+(i?'hidden':'')+'><h3>'+s.label+'</h3>'+s.metrics+'<div class="of-accountant-links">'+s.body+'</div></section>').join('')+'</section>';
}
function accountantTab708(button){
 const root=button?.closest('[data-of-accountant-panels]');
 if(!root||C.role(U())!=='accountant')return;
 for(const other of root.querySelectorAll('[data-of-panel]')){
  const active=other===button;
  other.setAttribute('aria-pressed',String(active));
  other.setAttribute('aria-selected',String(active));
  other.tabIndex=active?0:-1;
  root.querySelector('#'+other.getAttribute('aria-controls')).hidden=!active;
 }
}
d.addEventListener('click',event=>accountantTab708(event.target.closest?.('[data-of-panel]')));
d.addEventListener('keydown',event=>{
 const button=event.target.closest?.('[data-of-panel]'),root=button?.closest('[data-of-accountant-panels]');
 if(!root||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)||C.role(U())!=='accountant')return;
 const tabs=Array.from(root.querySelectorAll('[data-of-panel]')),index=tabs.indexOf(button);
 const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowLeft'?1:-1)+tabs.length)%tabs.length;
 event.preventDefault();accountantTab708(tabs[next]);tabs[next].focus();
});
function boardTable(title,headers,body,empty){
 return '<section class="rb-panel"><h3>'+esc(title)+'</h3>'+(body.length?'<div class="rb-scroll"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(cell=>'<td>'+esc(cell??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p>'+esc(empty)+'</p>')+'</section>';
}
const deskTitles={manager:'لوحة تحكم مدير الفرع',registrar:'لوحة التحكم – التسجيل',controller:'رئيس الكنترول',accountant:'لوحة تحكم المحاسب',archivist:'لوحة مدير الأرشيف',storekeeper:'لوحة مدير المخزون'};
function deskHome(role,items,quick,extra=''){
 const data=D(),user=U(),settings=data.settings||{},school=settings.schoolName||'نظام إدارة المدارس',today=w.SchoolPortalCore?.today?.(data)||new Date().toISOString().slice(0,10);
 const yearName=name(find('years',year()))||year()||'—',itemsByRoute=new Map(items.map(it=>[it.route,it]));
 const scoped=(settings.officeScoped===true||data.v12?.scopedBootstrap===true)&&data.users?.length===1&&C.same(data.users[0].id,user.id)&&w.SchoolOfficeSync?.eligible?.(user,data);
 const scope=scoped?w.SchoolRolePermissions292Core?.createReadScopeChecker?.(data,user):null;
 const has=(route,module)=>itemsByRoute.has(route)&&C.can(data,user,module,'view');
 const allowed=(row,module)=>row&&row.active!==false&&!row.deletedAt&&!row.cancelled&&scope?.(row,{module})&&(!user.branchId||!row.branchId||C.same(user.branchId,row.branchId));
 const records=(list,module)=>!scope?[]:(Array.isArray(list)?list:[]).filter(row=>allowed(row,module));
 const annual=r=>C.same(r.yearId||r.academicYearId,year());
 const fmt=n=>Number(n).toLocaleString('ar-YE',{maximumFractionDigits:2});
 const mark=k=>'<span class="dk-icon" aria-hidden="true">'+(w.SchoolDesign?.icon?.(k)||'◆')+'</span>';
 const button=(route,label,icon)=>itemsByRoute.has(route)?'<button type="button" data-of-route="'+esc(route)+'">'+mark(icon||'file')+'<span>'+esc(label||itemsByRoute.get(route).label)+'</span></button>':'';
 const panels=[],tiles=[];
 const card=(label,value,key,tone='blue')=>tiles.push('<article class="dk-kpi dk-'+tone+'">'+mark(key)+'<div><small>'+esc(label)+'</small><strong>'+esc(value??'—')+'</strong></div></article>');
 const box=(title,html,span=6,icon='file')=>panels.push('<section class="dk-panel dk-span'+span+'"><h3>'+mark(icon)+esc(title)+'</h3>'+html+'</section>');
 const empty=text=>'<p class="dk-empty">'+esc(text||'لا توجد سجلات متاحة ضمن نطاق الحساب.')+'</p>';
 const table=(heads,list)=>'<div class="dk-scroll"><table><thead><tr>'+heads.map(s=>'<th>'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'+list.slice(0,6).map(row=>'<tr>'+row.map(cell=>'<td>'+esc(cell??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(!list.length?empty():'');
 const buttons=list=>'<div class="dk-buttons">'+list.join('')+'</div>';
 const quickButtons=quick.map(([key,label])=>'<button type="button" data-of-quick="'+esc(key)+'">'+mark('plus')+'<span>'+esc(label)+'</span></button>');
 const linkBox=(title,list,span)=>{const links=list.filter(Boolean);if(links.length)box(title,buttons(links),span,'briefcase');};
 const ring=(title,parts)=>{
  const palette=['#163965','#dbb659','#6093cd','#86b9d5','#d3dbe5'],total=parts.reduce((n,p)=>n+p[1],0);let pos=0;
  const stops=parts.map(([label,n],i)=>{const first=pos;pos+=total?n/total*100:0;return palette[i%5]+' '+first+'% '+pos+'%';});
  return '<div class="dk-ring-wrap"><div class="dk-donut" style="background:'+(total?'conic-gradient('+stops.join(',')+')':'#e3e8ef')+'"><b>'+esc(total?fmt(total):'—')+'</b></div><div class="dk-legend">'+parts.map(([label,n],i)=>'<div><i style="background:'+palette[i%5]+'"></i>'+esc(label)+' <b>'+esc(fmt(n))+'</b></div>').join('')+'</div></div>';
 };
 const latest=list=>[...list].sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')));
 const students=has('students','students')&&scope?records(C.enrolled(data),'students'):[];
 const classes=new Map((data.classes||[]).filter(r=>allowed(r,'academic')||allowed(r,'students')).map(r=>[String(r.id),name(r)]));
 const subjects=new Map((data.subjects||[]).filter(r=>allowed(r,'academic')||allowed(r,'grades')).map(r=>[String(r.id),name(r)]));
 const studentIds=new Set(students.map(r=>String(r.id)));
 const branch=(data.v12?.branches250||[]).find(r=>C.same(r.id,user.branchId));
 const accountIds=new Set([user.financialAccountId||user.cashboxId||user.assignedFinancialAccountId||user.accountId,...(Array.isArray(user.allowedFinancialAccountIds)?user.allowedFinancialAccountIds:[])].filter(Boolean).map(String));
 const availableAccounts=new Set((data.financialAccounts||[]).filter(a=>accountIds.has(String(a.id))&&(!user.branchId||!a.branchId||C.same(a.branchId,user.branchId))).map(a=>String(a.id)));
 if(role==='accountant'||role==='manager'){
  const finance=has('payments','finance')||has('financeV8','finance');
  const base=settings.baseCurrency||'YER';
  const vouchers=finance?records(data.financialVouchers,'finance').filter(r=>w.SchoolFinanceCore.active(r)&&w.SchoolFinancialYear326.active(r)&&!r.canceledAt&&annual(r)&&['receipt','payment'].includes(r.type)&&(role==='manager'?C.same(r.branchId,user.branchId):availableAccounts.has(String(r.accountId||r.financialAccountId))&&C.same(r.createdBy,user.id))):[];
  const valued=vouchers.map(r=>({r,n:r.baseAmount??((r.currency||base)===base?r.amount:null)})).filter(x=>x.n!=null&&Number.isFinite(+x.n));
  const total=type=>valued.reduce((n,x)=>n+(x.r.type===type?+x.n:0),0);
  const cash=n=>scope?fmt(n)+' '+base:'—',income=total('receipt'),spent=total('payment');
  const invoices=has('invoices','finance')?records(data.invoices,'finance').filter(r=>w.SchoolFinancialYear326.activeInvoice(r)&&annual(r)&&(role!=='manager'||C.same(r.branchId,user.branchId))):[];
  if(role==='accountant'){
   if(finance){card('صافي القبض والصرف',cash(income-spent),'coins','navy');card('المقبوضات',cash(income),'coins','green');card('المصروفات',cash(spent),'coins','red');card('السندات',scope?fmt(vouchers.length):null,'file');}
   if(has('invoices','finance'))card('الفواتير',scope?fmt(invoices.length):null,'file');
  }else{
   if(has('students','students'))card('طلاب الفرع',scope?fmt(students.length):null,'cap','green');
   if(has('staffDirectoryV16','academic'))card('الموظفون',scope?fmt(records(data.staff,'academic').filter(r=>C.same(r.branchId,user.branchId)).length):null,'briefcase');
   if(finance)card('صافي الحركة',cash(income-spent),'coins','gold');
   linkBox('إجراءات سريعة',[button('attendance','تسجيل حضور','check'),button('students','طلاب الفرع','cap'),button('payments','التحصيل','coins'),button('reportsV1393R','التقارير','file')],4);
   if(has('attendance','attendance')){
    const visible=records(data.attendance,'attendance').filter(r=>!user.branchId||C.same(r.branchId,user.branchId)||studentIds.has(String(r.studentId)));
    const counts=w.SchoolHomeOverview.dailyAttendance(visible,today,year());
    box('الحضور اليومي',ring('الحضور',[['حاضر',counts.present],['غائب',counts.absent]]),4,'check');
   }
  }
  if(finance){
   const groups=new Map(),months=new Map();
   for(const {r,n} of valued){const key=String(r.date||'').slice(0,7);if(/^\d{4}-\d{2}$/.test(key)){const v=months.get(key)||[0,0];v[r.type==='receipt'?0:1]+=Number(n);months.set(key,v);}if(r.type==='payment'){const k=r.category||'أخرى';groups.set(k,(groups.get(k)||0)+Number(n));}}
   if(role==='accountant'){const parts=[...groups].sort((a,b)=>b[1]-a[1]);const pieces=parts.slice(0,4);if(parts.length>4)pieces.push(['أخرى',parts.slice(4).reduce((n,x)=>n+x[1],0)]);box('توزيع المصروفات',ring('المصروفات',pieces),5,'coins');}
   const bars=[...months].sort((a,b)=>a[0].localeCompare(b[0])).slice(-6),max=Math.max(1,...bars.flatMap(x=>x[1]));
   box('المقبوضات والمصروفات الشهرية','<small>المقبوضات ▪ المصروفات · '+esc(base)+'</small>'+(bars.length?'<div class="dk-bars">'+bars.map(([m,v])=>'<div><span>'+v.map((n,i)=>'<i class="dk-bar'+i+'" style="height:'+Math.max(0,n/max*100)+'%" title="'+esc(fmt(n))+'"></i>').join('')+'</span><small>'+esc(m)+'</small></div>').join('')+'</div>':empty()),role==='manager'?4:7,'coins');
  }
  if(has('invoices','finance'))box('آخر الفواتير',table(['رقم الفاتورة','التاريخ','القيمة','العملة'],latest(invoices).slice(0,6).map(r=>[r.number||r.id,r.date,fmt(w.SchoolFinanceCore.totalOf(r)),r.currency||base])),6);
  if(finance)box('آخر الحركات المالية',table(['التاريخ','نوع السند','البيان','المبلغ'],latest(vouchers).slice(0,6).map(r=>[r.date,r.type==='receipt'?'قبض':'صرف',r.description||r.number,fmt(r.amount||0)+' '+(r.currency||base)])),6,'coins');
 }
 if(role==='registrar'){
  const admit=has('onlineRegistrationReview275','onlineRegistration'),requests=admit?records(data.v12?.registrationRequests,'onlineRegistration').filter(annual):[];
  if(has('students','students'))card('إجمالي الطلاب',scope?fmt(students.length):null,'cap');
  if(admit){card('طلبات القبول',scope?fmt(requests.length):null,'file');card('قيد المراجعة',scope?fmt(requests.filter(r=>r.status==='pending').length):null,'clock','gold');card('المقبولون',scope?fmt(requests.filter(r=>r.status==='approved').length):null,'check','green');}
  if(has('students','students'))box('قائمة الطلاب',button('students','بحث في دليل الطلاب','filter')+table(['رقم الملف','اسم الطالب','الفصل'],students.slice(0,6).map(r=>[r.studentNo||r.code||r.id,name(r),classes.get(String(r.classId))])),8,'cap');
  linkBox('إجراءات سريعة',[button('yearRegistration292','تسجيل طالب جديد','plus'),button('onlineRegistrationReview275','مراجعة طلبات القبول'),button('studentFiles','الوثائق'),button('students','البحث في الطلاب')],4);
  if(itemsByRoute.has('yearRegistration292'))box('تسجيل طالب جديد',buttons([button('yearRegistration292','فتح استمارة تسجيل الطالب','plus')]),4,'cap');
  if(admit)box('أحدث طلبات القبول',table(['رقم الطلب','التاريخ','الحالة'],latest(requests).map(r=>[r.number||r.id,r.date||r.createdAt?.slice(0,10),({pending:'قيد المراجعة',approved:'مقبول',rejected:'مرفوض'})[r.status]||r.status])),6);
 }
 if(role==='controller'){
  const grid=w.SchoolExamGridCore,exams=scope&&has('examSchedulesV12','academic')&&grid?.can(data,user,'view')?grid.records(data).filter(r=>allowed(r,'academic')&&classes.has(String(r.classId))&&grid.can(data,user,'view',(data.classes||[]).find(c=>C.same(c.id,r.classId)))):[];
  const grades=has('grades','grades')?records(data.grades,'grades').filter(annual):[];
  if(has('students','students'))card('إجمالي الطلاب',scope?fmt(students.length):null,'cap');
  if(has('examSchedulesV12','academic')){card('اختبارات اليوم',scope?fmt(exams.filter(r=>r.date===today).length):null,'calendar','gold');card('الاختبارات القادمة',scope?fmt(exams.filter(r=>r.date>today).length):null,'clock');}
  if(has('grades','grades'))card('طلاب لهم درجات',scope?fmt(new Set(grades.map(r=>r.studentId).filter(Boolean)).size):null,'file','gold');
  if(has('examSchedulesV12','academic'))box('جدول الاختبارات',table(['التاريخ','المادة','الصف','الوقت','القاعة'],exams.filter(r=>r.date>=today).sort((a,b)=>String(a.date).localeCompare(String(b.date))).map(r=>[r.date,subjects.get(String(r.subjectId)),classes.get(String(r.classId)),[r.start,r.end].filter(Boolean).join(' – '),r.room])),7,'calendar');
  if(has('grades','grades'))box('أحدث عمليات رصد الدرجات',table(['المادة','الصف','الدرجة'],latest(grades).slice(0,6).map(r=>[subjects.get(String(r.subjectId)),classes.get(String(r.classId)),r.score??r.mark??r.grade])),5,'file');
  if(has('grades','grades')){
   const finals=records(data.annualResults,'grades').filter(annual);
   const pass=finals.filter(r=>['pass','passed','ناجح'].includes(r.result)).length,fail=finals.filter(r=>['failed','fail','راسب'].includes(r.result)).length;
   box('إحصائيات النتائج',ring('النتائج',[['ناجحون',pass],['راسبون',fail]]),4,'cap');
  }
  linkBox('التقارير والنتائج',[button('grades'),button('monthlyAssessments'),button('reportsV1393R'),button('detailedReports')],4);
  if(has('examSchedulesV12','academic'))box('المراقبون اليوم',table(['المراقب','القاعة','وقت الاختبار'],exams.filter(r=>r.date===today&&r.supervisorId).map(r=>[r.supervisorName||r.supervisorId,r.room,r.start])),4,'briefcase');
 }
 if(role==='archivist'||role==='storekeeper'){
  const inventory=has('inventory','inventory')||has('booksInventoryHubV16','inventory'),docs=has('students','students')&&C.can(data,user,'documents','view');
  const inv=w.SchoolInventoryManagement292Core,warehouse=new Map();
  const canStock=r=>{if(!r.warehouseId||!inv)return false;if(!warehouse.has(r.warehouseId))warehouse.set(r.warehouseId,inv.permission(data,user,'view',r.warehouseId));return warehouse.get(r.warehouseId);};
  const stock=inventory?records(data.schoolSupplies,'inventory').filter(canStock):[];
  const files=docs?records(rows('studentDocuments'),'documents').filter(r=>studentIds.has(String(r.studentId))):[];
  if(inventory){card('الأصناف المتاحة',scope?fmt(stock.length):null,'box','green');card('المخازن الممثلة',scope?fmt(new Set(stock.map(r=>r.warehouseId)).size):null,'building','gold');}
  if(docs){card('إجمالي الملفات',scope?fmt(files.length):null,'file','gold');card('ملفات الطلاب',scope?fmt(students.length):null,'cap');}
  linkBox('إجراءات سريعة',[button('inventory','إدارة المخزون','box'),button('students','ملفات الطلاب','cap'),button('studentFiles','الأرشيف والوثائق'),button('yearsArchiveV1393R','أرشيف السنوات')],4);
  if(inventory){
   const groups=new Map();for(const r of stock){const key=r.type||'supply';groups.set(key,(groups.get(key)||0)+1);}
   const labels={book:'كتب',supply:'مستلزمات',uniform:'زي مدرسي',asset:'عهد وأصول',consumable:'مواد استهلاكية',service:'خدمات'};
   box('الأصناف حسب النوع',ring('الأصناف',[...groups].map(([k,v])=>[labels[k]||k,v])),4,'box');
  }
  if(inventory)box('أبرز أصناف المخزون',table(['رقم الصنف','اسم الصنف','الوحدة','حد الطلب'],stock.map(r=>[r.sku||r.code||r.id,name(r),r.unit||r.unitName,r.reorderLevel])),4,'box');
  if(docs){box('أحدث الملفات المضافة',table(['اسم الوثيقة','التصنيف','تاريخ الإضافة'],latest(files).map(r=>[r.fileName||r.title||r.name,r.documentType||r.type,r.date||r.createdAt?.slice(0,10)])),7);const types=new Map();for(const r of files){const key=r.documentType||r.type||'أخرى';types.set(key,(types.get(key)||0)+1);}box('الملفات حسب التصنيف',ring('الملفات',[...types]),5,'file');}
  if(inventory){const moves=records(data.inventoryMovements292,'inventory').filter(r=>annual(r)&&canStock(r));box('آخر حركة المخزون',table(['التاريخ','نوع الحركة','الكمية'],latest(moves).map(r=>[r.date||r.createdAt?.slice(0,10),r.type||r.movementType,r.quantity??r.qty])),6,'box');}
 }
 if(role==='manager'&&itemsByRoute.has('onlineRegistrationReview275')){
  const pending=records(data.v12?.registrationRequests,'onlineRegistration').filter(r=>annual(r)&&C.same(r.branchId,user.branchId)&&r.status==='pending');
  box('متابعة طلبات الفرع',table(['رقم الطلب','التاريخ','الحالة'],latest(pending).slice(0,6).map(r=>[r.number||r.id,r.date||r.createdAt?.slice(0,10),'قيد المراجعة'])),6,'clock');
 }
 const crest=w.SchoolDesign?.brand?.()||mark('building');
 const sidebar='<aside class="dk-side"><div class="dk-brand">'+crest+'<strong>'+esc(school)+'</strong></div><span class="dk-current">'+mark('cap')+'لوحة التحكم</span><nav>'+items.map(it=>button(it.route,it.label,it.icon||'file')).join('')+'</nav></aside>';
 const label=deskTitles[role],tools=quickButtons.length?'<div class="dk-quick">'+quickButtons.join('')+'</div>':'';
 return '<section class="dk-office rb-board" data-v30-office-department="495" data-desk-role="'+role+'" dir="rtl"><div class="dk-mast">'+mark('cap')+'<b>نظام إدارة المدارس</b><span>'+esc(name(user)||user.username)+'</span></div><div class="dk-body">'+sidebar+'<main class="dk-main"><header class="dk-title"><div>'+mark('briefcase')+'<h2>'+esc(label)+'</h2></div><span>'+esc(branch?.name||school)+' · '+esc(yearName)+'</span></header><div class="dk-kpis">'+tiles.join('')+'</div><div class="dk-panels">'+panels.join('')+'</div>'+tools+extra+'<p id="officeSyncStatus" role="status"></p></main></div></section>';
}
function dashboard(){
 accountantTools();const role=C.role(U()),profiles={
  accountant:{description:'الفواتير والتحصيل والمشتريات من تعريفات المدرسة المعتمدة، ضمن الحسابات المالية المسندة إليك.',links:[['feesHubV15','الإدارة المالية'],['invoices','فواتير الطلاب'],['payments','التحصيل والسندات'],['bookSuppliers','الموردون'],['bookPurchases','المشتريات'],['classFees','تعريفات الرسوم']]},
  cashier:{description:'سندات القبض والصرف على الصندوق والحسابات التي أسندتها الإدارة إليك.',links:[['financeV8','سنداتي والصندوق'],['payments','تحصيل الرسوم']]},
  registrar:{description:'تسجيل الطلاب في السنة الحالية وإدارة ملفاتهم ضمن النطاق الذي حدده المدير.',links:[['yearRegistration292','تسجيل طالب لهذا العام'],['students','ملفات الطلاب']]},
  archivist:{description:'ملفات الطلاب ومرفقاتهم وسجل السنوات. رفع المستندات واستبدالها يحفظ الإصدارات السابقة دون تعديل تسجيل الطالب أو درجاته.',links:[['students','ملفات الطلاب والمرفقات'],['yearsArchiveV1393R','أرشيف السنوات']]},
  storekeeper:{description:'الأصناف والمخازن والاستلام والصرف والجرد والطلبات ضمن نطاقك، مع بقاء الاعتمادات والسياسات لدى الإدارة.',links:[['inventory','العمليات والجرد والطلبات'],['textbooksV12','الكتب والمخازن'],['bookDistribution','تسليم الكتب للطلاب'],['bookSuppliers','دليل الموردين'],['library','المكتبة والإعارة']]}
 },profile=profiles[role],catalog=w.SchoolNavigation.catalog(),preferred=profile?[...profile.links,['reportsV1393R','تقارير العمل'],['syncTenantV12','حالة المزامنة']].map(([route,label])=>({route,label})):[],seen=new Set(),items=[...preferred,...catalog].filter(x=>routes[x.route]&&x.route!=='dashboard'&&permittedRoute(x.route)&&!seen.has(x.route)&&seen.add(x.route));
 const financial=C.can(D(),U(),'finance','add'),quick=[...(C.canDocument495(D(),U(),'invoice','add')?[['invoice','فاتورة طالب']]:[]),...(financial?[['receipt','سند قبض'],['payment','سند صرف']]:[]),...(C.canDocument495(D(),U(),'purchase','add')?[['purchase','فاتورة شراء']]:[])];
 const quickButtons=quick.length?'<div class="of-accountant-quick"><h3>عملية جديدة</h3>'+quick.map(([key,label])=>'<button type="button" data-of-quick="'+key+'">＋ '+esc(label)+'</button>').join('')+'</div>':'';
 if(Object.hasOwn(deskTitles,role)){
  w.closeDrawer?.();
  const extra=role==='accountant'?'<details class="dk-details"><summary>أقسام المحاسب والصناديق</summary>'+accountantPanels(items,quick,items.some(x=>x.route==='invoices')?accountantMetrics696():'')+'</details>':'';
  w.setContent(deskTitles[role],deskHome(role,items,quick,extra));
  return;
 }
 const content='<header class="sw-hero"><h2>'+esc(C.departments[role]||'مكتب المدرسة')+'</h2><p>'+esc(profile?.description||name(U()))+'</p></header>'+quickButtons+'<div class="ap-settings-cards">'+items.map(x=>'<button type="button" data-of-route="'+esc(x.route)+'"><b>'+esc(x.label)+'</b></button>').join('')+'</div>';
 w.setContent('مكتب '+(C.departments[role]||'المدرسة'),'<section class="sw-page" data-v30-office-department="495">'+content+'<p id="officeSyncStatus" role="status"></p></section>');
}
function academicCenter453(){
 if(!C.office(U())||!C.can(D(),U(),'academic','view')||!permittedRoute('academicHub293'))throw Error('ليست لديك صلاحية عرض مركز العمل الأكاديمي.');
 const links=[['grades','grades','الدرجات والنتائج','المتابعة والامتحانات والنتائج المتاحة لحسابك'],['monthlyAssessments','grades','المتابعة الشهرية','عرض درجات المتابعة وإدخالها حسب الصلاحيات'],['attendance','attendance','حضور الطلاب','عرض الحضور ومتابعته للفصول المتاحة'],['reportsV1393R','reports','التقارير','تقارير الطلاب والفصول والنتائج']].filter(([key,module])=>C.can(D(),U(),module,'view')&&permittedRoute(key));
 const counts=[['classes','academic','الفصول المتاحة'],['subjects','academic','المواد المتاحة'],['students','students','الطلاب المتاحون']].filter(([,module])=>C.can(D(),U(),module,'view'));
 const currentYear=find('years',D().settings?.academicYearId),yearName=name(currentYear)||String(D().settings?.academicYearId||'غير محددة');
 w.closeDrawer?.();w.SchoolDesign?.noteRoute?.('academicHub293');
 w.setContent('مركز العمل الأكاديمي','<section id="officeAcademicPage453" class="sw-page"><header class="sw-hero"><h2>مركز العمل الأكاديمي</h2><p>'+esc(name(U())||U().username)+' · '+esc(C.departments[C.role(U())]||U().role)+'</p><p>السنة الدراسية: '+esc(yearName)+'</p></header><section class="sw-card"><div class="school250-grid">'+counts.map(([key,,label])=>'<div><span>'+label+'</span><strong>'+rows(key).length+'</strong></div>').join('')+'</div><p class="sw-muted">تخص الأعداد والعمليات البيانات المتاحة لهذا الحساب.</p></section><div class="ap-settings-cards">'+links.map(([key,,label,description])=>'<button type="button" data-of-academic453="'+esc(key)+'"><b>'+label+'</b><small>'+description+'</small></button>').join('')+'</div>'+(links.length?'':'<p class="sw-card" role="status">لا توجد عمليات إضافية متاحة ضمن صلاحيات هذا الحساب.</p>')+'</section>');return true;
}
d.addEventListener('click',event=>{
 const button=event.target.closest('[data-of-academic453]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();
 const key=button.dataset.ofAcademic453,module=routes[key];
 if(!C.office(U())||!C.can(D(),U(),'academic','view')||!permittedRoute('academicHub293')||!['grades','monthlyAssessments','attendance','reportsV1393R'].includes(key)||!module||!C.can(D(),U(),module,'view')||!permittedRoute(key)){w.toast?.('ليست لديك صلاحية فتح هذه الشاشة.');return;}
 w.SchoolNavigation?.openRoute?.(key);
},true);

let syncPage453=null;
function syncPageContext453(){return{db:D(),user:U(),key:JSON.stringify([D()?.settings?.schoolCode||D()?.v12?.tenant?.schoolId,U()?.id,w.__workspaceEpoch])};}
function syncPageCurrent453(context){return !!context&&D()===context.db&&U()===context.user&&syncPageContext453().key===context.key&&(C.office(U())||branchReady575())&&permittedRoute('syncTenantV12')&&!!$('officeSyncPage453');}
function refreshSyncPage453(context=syncPage453){
 if(!syncPageCurrent453(context))return false;const pending=D().settings?.officePending;
 for(const [key,value]of Object.entries({students:rows('students').length,invoices:rows('invoices').length,vouchers:rows('financialVouchers').length,pending:Array.isArray(pending?.changes)?pending.changes.length:0,revision:Number(D().v12?.tenant?.revision||D()._sync?.revision||0)})){const el=$('officeSyncCount453-'+key);if(el)el.textContent=String(value);}
 return true;
}
function syncStatusPage453(){
 if(!(C.office(U())||branchReady575())||!permittedRoute('syncTenantV12'))throw Error('حساب قسم فعال مطلوب لعرض المزامنة.');
 const context=syncPageContext453(),code=String(D().settings?.schoolCode||D().v12?.tenant?.schoolId||''),pending=D().settings?.officePending,connected=!!code&&!!(D().settings?.syncApiUrl||D().settings?.syncUrl);
 w.closeDrawer?.();w.SchoolDesign?.noteRoute?.('syncTenantV12');
 w.setContent('مزامنة حساب القسم','<section id="officeSyncPage453" class="sw-page"><header class="sw-hero"><h2>مزامنة حساب القسم</h2><p>'+esc(name(U())||U().username)+' · '+esc(C.departments[C.role(U())]||U().role)+'</p><p>المدرسة: '+esc(code||'غير محددة')+'</p></header><section class="sw-card"><p>'+(connected?'حساب المدرسة مرتبط.':'لم يكتمل ربط المدرسة لهذا الحساب؛ راجع مسؤول النظام.')+'</p><div class="school250-grid">'+[['students','الطلاب المتاحون'],['invoices','الفواتير المتاحة'],['vouchers','السندات المتاحة'],['pending','السجلات في الدفعة المعلقة'],['revision','آخر مراجعة مستلمة']].map(([key,label])=>'<div><span>'+label+'</span><strong id="officeSyncCount453-'+key+'">0</strong></div>').join('')+'</div><p class="sw-muted">الأعداد تخص البيانات المتاحة لهذا الحساب.</p><button type="button" data-of-sync453>مزامنة الآن</button><p id="officeSyncStatus" role="status" aria-live="polite">'+(pending?'توجد دفعة قيد المزامنة؛ اضغط مزامنة الآن لمتابعتها.':'اضغط مزامنة الآن لتحديث بيانات الحساب.')+'</p></section></section>');
 syncPage453=context;refreshSyncPage453(context);return true;
}
w.addEventListener('school-office-sync-status',event=>{if(!refreshSyncPage453())return;const output=$('officeSyncStatus');if(output)output.textContent=String(event?.detail?.text||'');});
d.addEventListener('click',async event=>{
 const button=event.target.closest('[data-of-sync453]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();if(button.disabled)return;
 const context=syncPage453,output=$('officeSyncStatus'),waiting='جارٍ مزامنة بيانات الحساب…';if(!syncPageCurrent453(context)){if(output)output.textContent='تغيرت جلسة الحساب؛ أعد فتح صفحة المزامنة.';return;}
 button.disabled=true;button.setAttribute('aria-busy','true');if(output)output.textContent=waiting;
 try{if(typeof w.SchoolOfficeSync?.run!=='function')throw Error('خدمة مزامنة القسم غير جاهزة؛ أعد المحاولة.');const result=await w.SchoolOfficeSync.run(true);if(!syncPageCurrent453(context)||$('officeSyncStatus')!==output)return;refreshSyncPage453(context);if(output&&output.textContent===waiting)output.textContent=result===true?'تمت مزامنة بيانات الحساب.':'لم تكتمل المزامنة؛ راجع الاتصال ثم أعد المحاولة.';}
 catch(error){if(syncPageCurrent453(context)&&$('officeSyncStatus')===output&&output)output.textContent='لم تكتمل المزامنة: '+(error?.message||String(error));}
 finally{if(syncPageCurrent453(context)){button.disabled=false;button.removeAttribute('aria-busy');}}
},true);
function students(){C.requireRight(D(),U(),'students');w.setContent('أرشيف الطلاب','<section class="sw-page"><h2>أرشيف الطلاب ومرفقاتهم</h2>'+E().select('ofClass','الفصل',rows('classes'))+'<div id="ofStudents"></div></section>');const fill=()=>{$('ofStudents').innerHTML=E().table(['الرقم','الطالب','الفصل','الملف'],C.enrolled(D(),$('ofClass').value).map(s=>[esc(s.studentNo||s.code),esc(name(s)),esc(name(find('classes',C.studentClass(D(),s.id)))),E().button('student-files','المرفقات والملف الطبي',s.id)]));};$('ofClass').onchange=fill;fill();}
function route(r,arg){accountantTools();if(isBranchManager575()){if(!branchPermitted575(r)){w.setContent('غير مصرح','<div class="sw-card">هذا التبويب غير مضاف إلى صلاحيات الفرع.</div>');return true;}if(r==='dashboard')return branchDashboard575();if(r==='syncTenantV12')return syncStatusPage453();}if(!C.office(U()))return false;if(!permittedRoute(r)){w.setContent('غير مصرح','<div class="sw-card">هذا التبويب غير مضاف إلى صلاحيات حسابك.</div>');return true;}if(r==='dashboard'){dashboard();return true;}if(r==='yearRegistration292')return w.SchoolYearRegistration292.show()??true;if(r==='schoolUniform')return w.SchoolInventoryManagement292?.openUniform?.()??false;if(['inventory','booksInventoryHubV16'].includes(r)&&w.SchoolInventoryManagement292?.render){const inventory=w.SchoolInventoryManagement292;(inventory.open||inventory.render).call(inventory);return true;}if(r==='students'){if(typeof w.SchoolStudentManagement292?.show==='function')w.SchoolStudentManagement292.show();else students();return true;}if(r==='syncTenantV12')return syncStatusPage453();if(r==='academicHub293')return academicCenter453();return false;}
function lessonsMarkup(){const selected=lessonDay||dayValue(0),list=rows('lessonPlans').filter(l=>C.same(l.yearId,year())&&(C.admin(U())||C.same(l.staffId,U()?.staffId||U()?.teacherId))&&(!lessonDay||l.date===lessonDay));return '<section class="sw-card"><h3>تحضير دروس '+(lessonDay?'التاريخ '+esc(selected):'اليوم')+'</h3><div class="sw-toolbar"><button type="button" data-of-lesson-day="today">دروس اليوم</button><button type="button" data-of-lesson-day="tomorrow">دروس الغد</button><button type="button" data-of-lesson-day="all">كل الأيام</button><button type="button" data-of-lesson="new">إضافة درس</button></div>'+E().table(['التاريخ','الفصل','المادة','عنوان الدرس','الأهداف والوسائل','التنفيذ','الإجراء'],list.map(l=>[esc(l.date),esc(name(find('classes',l.classId))),esc(name(find('subjects',l.subjectId))),esc(l.title),esc([l.objectives,l.resources].filter(Boolean).join(' — ')),esc(l.status),'<button type="button" data-of-lesson="'+esc(l.id)+'">تعديل التحضير</button>']))+(C.role(U())==='teacher'?(w.SchoolTeacherTools?.lessonControls()||''):'')+'</section>';}
function lessonForm(id){const existing=id?find('lessonPlans',id):null;if(id&&!existing)throw Error('لم يعد الدرس موجوداً.');const teacher=w.SchoolPortalCore.role(U())==='teacher',assignments=teacher?w.SchoolPortalCore.assignments(D(),U()):rows('classSubjects').filter(a=>!a.yearId||C.same(a.yearId,year()));if(teacher&&existing&&!C.same(existing.staffId,U().staffId||U().teacherId))throw Error('هذا الدرس يخص معلماً آخر.');if(!teacher)C.requireRight(D(),U(),'academic',existing?'edit':'add');E().modal('تحضير درس','<div class="cfg-grid">'+E().select('ofLessonAssignment','الفصل / المادة',assignments.map(a=>({id:a.id,name:name(find('classes',a.classId))+' — '+name(find('subjects',a.subjectId))})))+E().field('ofLessonDate','التاريخ',lessonDay||dayValue(0),'date')+E().field('ofLessonTitle','عنوان الدرس')+E().field('ofLessonGoals','الأهداف')+E().field('ofLessonResources','الوسائل والصفحات')+E().select('ofLessonStatus','الحالة',[{id:'planned',name:'مخطط'},{id:'done',name:'تم التنفيذ'}],'planned')+'</div>',()=>{const a=assignments.find(a=>C.same(a.id,$('ofLessonAssignment').value));if(!a||!$('ofLessonTitle').value.trim())throw Error('حدد التكليف وعنوان الدرس.');const l={id:existing?.id||E().uid(),classId:a.classId,subjectId:a.subjectId,staffId:teacher?(U().staffId||U().teacherId):a.staffId,date:$('ofLessonDate').value,title:$('ofLessonTitle').value.trim(),objectives:$('ofLessonGoals').value.trim(),resources:$('ofLessonResources').value.trim(),status:$('ofLessonStatus').value,yearId:year(),updatedAt:new Date().toISOString()};D().lessonPlans=D().lessonPlans||[];const saved=D().lessonPlans.find(x=>C.same(x.id,l.id)||(C.same(x.staffId,l.staffId)&&C.same(x.classId,l.classId)&&C.same(x.subjectId,l.subjectId)&&C.same(x.yearId,l.yearId)&&x.date===l.date));if(saved)Object.assign(saved,l,{id:saved.id});else D().lessonPlans.push(l);if(teacher)w.SchoolPortal.enqueue('lesson_plan',l);else E().save('حفظ تحضير درس');if(teacher)w.SchoolPortalTabs.show('todayLessons');else lessons();});if(existing){const a=assignments.find(a=>C.same(a.classId,existing.classId)&&C.same(a.subjectId,existing.subjectId));$('ofLessonAssignment').value=a?.id||'';$('ofLessonAssignment').disabled=true;$('ofLessonDate').value=existing.date;$('ofLessonDate').disabled=true;for(const [field,key] of [['ofLessonTitle','title'],['ofLessonGoals','objectives'],['ofLessonResources','resources'],['ofLessonStatus','status']])$(field).value=existing[key]||'';}}
function lessons(){if(w.SchoolPortalCore.role(U())==='teacher')return w.SchoolPortalTabs.show('todayLessons');w.setContent('تحضير الدروس','<section class="sw-page">'+lessonsMarkup()+'</section>');}
d.addEventListener('click',e=>{const action=e.target.closest('[data-of-accountant],[data-of-quick]');if(action){e.preventDefault();try{const kind=action.dataset.ofAccountant||action.dataset.ofQuick;if(action.dataset.ofQuick){d.getElementById('ofQuickDialog')?.remove();return accountantQuick(kind);}if(kind==='back')return w.SchoolBack?.back();if(kind==='quick')return quickMenu();if(kind==='close-quick')return d.getElementById('ofQuickDialog')?.remove();if(kind==='notifications')return w.go?.('notificationsV12');if(kind==='relogin')return w.SchoolV1393Targeted?.relogin?.();if(kind==='logout')return w.SchoolV1393Targeted?.exitSession?.();}catch(error){w.toast?.(error.message||String(error));}return;}const b=e.target.closest('[data-of-route],[data-of-lesson],[data-of-lesson-day],[data-erp="account-delete"],[data-erp="account-reset"],[data-erp="account-toggle"],[data-erp="student-files"]');if(!b)return;e.preventDefault();try{if(b.dataset.ofRoute)w.go(b.dataset.ofRoute);else if(b.dataset.ofLessonDay){lessonDay=b.dataset.ofLessonDay==='today'?dayValue(0):b.dataset.ofLessonDay==='tomorrow'?dayValue(1):'';lessons();}else if(b.dataset.ofLesson)lessonForm(b.dataset.ofLesson==='new'?null:b.dataset.ofLesson);else if(b.dataset.erp==='student-files')w.SchoolStudentFiles.show(b.dataset.id);else if(b.dataset.erp==='account-reset')reset(b.dataset.id);else if(b.dataset.erp==='account-toggle'){admin();const u=find('users',b.dataset.id);if(!manageable(u))throw Error('لا يمكن توقيف حساب مدير النظام أو حسابك الحالي.');const next=u.active===false;u.active=next;u.updatedAt=new Date().toISOString();E().save(next?'تفعيل حساب إداري':'توقيف حساب إداري');$('erpDialog')?.remove();$('swDialog')?.remove();w.SchoolWorkspace.open('usersV8');}else{admin();const u=find('users',b.dataset.id);if(!manageable(u))throw Error('لا يمكن حذف حساب مدير النظام أو حسابك الحالي.');if(w.confirm('حذف حساب '+u.name+'؟ تبقى بيانات الموظف وسجلاته محفوظة.')){const result=w.SchoolAccountManagement292.softDelete(D(),U(),[u.id]);if(!result.changed.length)throw Error('تعذر حذف هذا الحساب بصلاحيات المستخدم الحالي.');E().save('حذف حساب مستخدم');$('erpDialog')?.remove();$('swDialog')?.remove();w.SchoolWorkspace.open('usersV8');}}}catch(x){if($('erpError'))$('erpError').textContent=x.message;else w.toast?.(x.message);}});
w.SchoolOffice={designedHome:()=>isBranchManager575()||C.office(U())&&Object.hasOwn(deskTitles,C.role(U())),isBranchManager575,branchDashboard575,account,reset,root,route,permittedRoute,dashboard,students,lessonsMarkup,lessons};
})(window,document);
