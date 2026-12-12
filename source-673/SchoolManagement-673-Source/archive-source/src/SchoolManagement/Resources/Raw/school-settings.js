(function(w,d){
'use strict';
const D=()=>w.db,U=()=>w.currentUser,$=id=>d.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Scope the synchronous write to the calendar so saving terms cannot also
// initialize every guardian and rename pupils from an older school snapshot.
let calendarWrite764=null;
function writingCalendar764(db,reason){return db===calendarWrite764&&reason==='حفظ إعدادات المدرسة — calendar';}
let active='profile',genderRules404=[],genderRuleYear404='';
const profileDrafts = new WeakMap();
const monthlyGrades=[['practicalMax','الاختبار التحريري الشهري',40],['assignmentsMax','الواجبات والأنشطة',20],['oralMax','الاختبار الشفوي',20],['attendanceMax','الحضور والمواظبة',20]];
const termGrades=[['termAssessmentMax','محصلة الفصل',20],['finalExamMax','اختبار نهاية الفصل',30]];
const policyKeys=['passMark','gradeExcellent','gradeVeryGood','gradeGood'];
const thresholds=[['passMark','درجة النجاح من 100',50],['gradeExcellent','ممتاز من',90],['gradeVeryGood','جيد جداً من',80],['gradeGood','جيد من',65],['lowGradeThreshold','حد إشعار انخفاض الدرجة %',50]];
const profileExtras=[['schoolCode','الكود الرسمي للمدرسة'],['licenseNo','رقم الترخيص'],['ownershipName','جهة الملكية'],['academicYearLabel','العام الدراسي المعروض'],['educationOffice','مكتب التربية'],['ministry','الوزارة / الجهة التعليمية'],['principalName','مدير المدرسة'],['deputyName','وكيل المدرسة'],['socialWorkerName','الأخصائي الاجتماعي'],['village','القرية / الحي']];
const admissionChecks=[['allowWithoutBirthCertificate','السماح بتسجيل الطالب دون شهادة ميلاد',false],['allowNewAnyGrade','السماح بالقبول الجديد في جميع الصفوف',false],['requireGuardianPhone','اشتراط رقم هاتف ولي الأمر عند التسجيل الجديد',true],['requireTransferDocuments','اشتراط وثائق النقل وفحصها للطالب المنقول',true],['strictStudentName','اشتراط اسم الطالب رباعياً أو خماسياً أو سداسياً',true]];
function admissionPlan404(p){
 const db=D(),G=w.SchoolGenderClasses257,year=db.settings?.academicYearId,student=(db.students||[]).find(s=>String(s.id)===String(p.id)),enrollment=(db.enrollments||[]).find(e=>e.active!==false&&!e.deletedAt&&String(e.yearId)===String(year)&&String(e.studentId)===String(p.id));
 if(!G||student&&enrollment&&String(enrollment.classId)===String(p.classId)&&G.sex(p.gender||student.gender||student.sex)===G.sex(student.gender||student.sex))return null;
 return G.planIntake(db,p.classId,p.gender||student?.gender||student?.sex||'male',{actor:U(),yearId:year,allowCreate:true});
}
function admissionClass403(p){
 const db=D(),year=db.settings?.academicYearId,plan=admissionPlan404(p);if(plan?.additions.classes.length)return p.classId;
 const enrolled=(db.enrollments||[]).some(e=>e.active!==false&&!e.deletedAt&&String(e.yearId)===String(year)&&String(e.studentId)===String(p.id));if(enrolled&&!plan)return p.classId;
 const c=plan?.target||(db.classes||[]).find(c=>String(c.id)===String(p.classId));if(!c)return p.classId;
 return w.SchoolOnlineRegistration.allocateClass403(db,w.SchoolOnlineRegistration.period(db,year),c,{management:true,actor:U(),gender:plan?p.gender||'':''}).id;
}
function admissionError(p){
 try{
  const db=D(),s=db.settings||{},year=s.academicYearId,plan=admissionPlan404(p),clazz=plan?.target||(db.classes||[]).find(c=>String(c.id)===String(p.classId)),classId=clazz?.id??p.classId,R=w.SchoolOnlineRegistration;
  const limit=R?.registrationCapacity403?R.registrationCapacity403(db,R.period(db,year),clazz||classId):w.SchoolBranches250Core?.effectiveCapacity?.(db,classId)??(Number(s.classCapacity)||0);if(!limit)return '';
  let occupied=0,alreadyEnrolled=false;for(const e of db.enrollments||[]){if(e.active===false||e.deletedAt||['excluded','notCopied','غير منسوخ','cancelled','ملغى'].includes(String(e.status||'')))continue;if(String(e.yearId)!==String(year)||String(e.classId)!==String(classId))continue;occupied++;if(String(e.studentId)===String(p.id))alreadyEnrolled=true;}
  return !alreadyEnrolled&&occupied>=limit?'وصل الفصل إلى الحد الأقصى للطلاب ('+limit+').':'';
 }catch(error){return error.message;}
}
// Called only inside the student form's existing transaction/rollback boundary.
function applyAdmission404(p){
 const db=D(),plan=admissionPlan404(p),G=w.SchoolGenderClasses257,year=db.settings?.academicYearId;
 let c=plan?G.applyIntakePlan(db,plan,U()):(db.classes||[]).find(c=>String(c.id)===String(p.classId));if(!c)throw Error('اختر فصلاً موجوداً للطالب.');
 if(plan)c=w.SchoolOnlineRegistration.allocateClass403(db,w.SchoolOnlineRegistration.period(db,year),c,{management:true,actor:U(),gender:p.gender||plan.gender});
 return c;
}
function right(){if(!w.SchoolWorkspaceCore.admin(U()))throw Error('الإعدادات متاحة لإدارة المدرسة فقط.');}
function auditValue(value){
 if(typeof value==='string'&&value.startsWith('data:image/'))return '[صورة مرفوعة، '+Math.round(value.length*0.75)+' بايت]';
 return value===undefined?null:value;
}
function recordSettingsChange(db,section,previousSettings,previousProfile,changes,profile,policyBefore,policyAfter){
 const before={},after={};
 for(const key of Object.keys(changes)){
  if(JSON.stringify(previousSettings[key])===JSON.stringify(db.settings[key]))continue;
  before[key]=auditValue(previousSettings[key]);after[key]=auditValue(db.settings[key]);
 }
 if(profile)for(const key of Object.keys(profile)){
  if(JSON.stringify(previousProfile[key])===JSON.stringify(profile[key]))continue;
  before['schoolProfile.'+key]=auditValue(previousProfile[key]);
  after['schoolProfile.'+key]=auditValue(profile[key]);
 }
 if(section==='usage'&&Object.hasOwn(after,'usagePolicy617'))before.usagePolicy617=previousSettings.usagePolicy617??null;
 if(section!=='usage'&&policyAfter&&JSON.stringify(policyBefore)!==JSON.stringify(policyAfter)){before['yearGradePolicy']=policyBefore||null;after['yearGradePolicy']=policyAfter;}
 if(!Object.keys(after).length)return false;
 db.v12.operationLedger=Array.isArray(db.v12.operationLedger)?db.v12.operationLedger:[];
 const user=U()||{},at=new Date().toISOString(),id='SET-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);
 db.v12.operationLedger.push({id,operationId:id,recordId:'school-settings:'+section,table:'settings',kind:'settings',action:'update',section,
  userId:user.id||user.username||'',userName:user.fullName||user.name||user.username||'',deviceId:user.installationId||user.deviceId||'',
  branchId:db.settings.branchId||'',yearId:db.settings.academicYearId||'',at,revision:1,before,after});
 return true;
}
async function loadLoginSecurity(){
 const input=$('cfg_loginOtpEnabled'),status=$('cfg_loginOtpRemoteStatus');if(!input||!status)return;
 if(typeof w.v1392SyncRequest!=='function'){status.textContent='إعداد الخادم غير متاح على هذه النسخة.';return;}
 status.textContent='جاري قراءة إعداد الخادم...';
 try{const out=await w.v1392SyncRequest('security_settings',{readOnly:true});
  if(typeof out.loginOtpEnabled==='boolean')input.checked=out.loginOtpEnabled;
  status.textContent=out.loginOtpEnabled===false?'الخادم: التحقق موقوف، وسيتم ربط الحساب بأول جهاز.':'الخادم: التحقق مفعّل عند أول دخول.';
 }catch(e){status.textContent='تعذر قراءة حالة الخادم؛ تأكد من رابط المزامنة ثم احفظ.';}
}
async function saveLoginSecurity(enabled,assertCurrent=()=>{}){
 assertCurrent();
 if(typeof w.v1392SyncRequest!=='function')throw Error('لا يمكن تغيير سياسة الدخول دون اتصال بخادم المدرسة. احفظ إعدادات التسجيل الأخرى بعد إعادة الخيار إلى قيمته السابقة.');
 let before;
 try{before=await w.v1392SyncRequest('security_settings',{readOnly:true});assertCurrent();}
 catch(_){assertCurrent();throw Error('تعذر قراءة سياسة الدخول من الخادم. أعد المحاولة عند توفر الاتصال.');}
 if(typeof before?.loginOtpEnabled!=='boolean')throw Error('لم يرجع الخادم سياسة دخول صالحة؛ لم يتم تغيير الإعداد.');
 if(before.loginOtpEnabled===!!enabled)return {changed:false,before:before.loginOtpEnabled};
 try{assertCurrent();const out=await w.v1392SyncRequest('security_settings',{loginOtpEnabled:!!enabled});assertCurrent();
  if(out?.loginOtpEnabled!==!!enabled)throw Error('لم يؤكد الخادم تغيير سياسة الدخول.');
 }catch(_){
  assertCurrent();
  try{const state=await w.v1392SyncRequest('security_settings',{readOnly:true});assertCurrent();
   if(state?.loginOtpEnabled!==before.loginOtpEnabled){await w.v1392SyncRequest('security_settings',{loginOtpEnabled:before.loginOtpEnabled});assertCurrent();}
  }catch(_){assertCurrent();throw Error('استجابة الخادم غير مؤكدة؛ تحقق من سياسة الدخول على الخادم قبل متابعة الحفظ.');}
  throw Error('تعذر تحديث سياسة الدخول على الخادم؛ لم تُحفظ الإعدادات محلياً.');
 }
 return {changed:true,before:before.loginOtpEnabled};
}

function input(key,label,value,type='text',extra=''){return '<label>'+esc(label)+'<input id="cfg_'+key+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';}
function select(key,label,value,options){return '<label>'+label+'<select id="cfg_'+key+'">'+options.map(([id,text])=>'<option value="'+esc(id)+'" '+(String(value)===String(id)?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';}
function geoOptions(table,id,savedName,parentId){const parent={governorates:'countryId',directorates:'governorateId',uzlas:'directorateId'}[table],options=[['','غير محدد'],...(D()[table]||[]).filter(x=>(x.active!==false&&(!parent||parentId&&String(x[parent])===String(parentId)))||String(x.id)===String(id)).map(x=>[x.id,x.name])];if(id&&!options.some(x=>String(x[0])===String(id)))options.push([id,savedName||String(id)+' (محفوظ سابقاً)']);return options;}
function schoolPeople(){const found=new Set(),out=[];for(const [table,label] of [['staff','موظف أو معلم'],['teachers','معلم'],['employees','موظف']])for(const person of D()[table]||[]){if(!person||person.active===false||person.deletedAt||person.id==null)continue;const id=String(person.id);if(found.has(id))continue;found.add(id);out.push({ref:table+':'+id,name:String(person.fullName||person.name||'').trim(),label});}return out.filter(x=>x.name).sort((a,b)=>a.name.localeCompare(b.name,'ar'));}
const genderModes404=[['shared','بنين وبنات في الشعبة نفسها'],['classes','شعب منفصلة في الفرع نفسه'],['buildings','فروع / مبانٍ منفصلة'],['boys','بنين فقط'],['girls','بنات فقط']];
function genderBranches404(){return w.SchoolGenderClasses257.readScope(D()).branches.filter(b=>b.active!==false&&!b.deleted&&!b.deletedAt&&!b.archived&&!b.archivedAt);}
function genderPolicyHtml404(p){
 const policy=p.genderPolicy404||{};genderRules404=(policy.rules||[]).map(r=>({...r}));genderRuleYear404=D().settings.academicYearId;
 const branches=genderBranches404(),years=D().years||[],year=years.find(y=>String(y.id)===String(genderRuleYear404));
 const structure=w.SchoolAcademicStructure292Core.readProjection452(D()),orders=new Map();for(const g of structure.gradeLevels292||[])if(g.active!==false&&!g.deletedAt&&String(g.yearId)===String(genderRuleYear404)&&Number.isFinite(Number(g.order)))orders.set(Number(g.order),g.name||'الصف '+g.order);for(const c of structure.classes||[])if(c.active!==false&&!c.deletedAt&&[c.yearId,c.academicYearId].every(y=>!y||String(y)===String(genderRuleYear404))&&Number.isFinite(Number(c.gradeOrder)))orders.set(Number(c.gradeOrder),c.gradeName||orders.get(Number(c.gradeOrder))||'الصف '+c.gradeOrder);
 return '<h3>سياسة الطلاب والفصول</h3><div class="cfg-grid">'+select('educationGender','نظام الطلاب',p.educationGender||'mixed',[['mixed','بنين وبنات'],['boys','بنين فقط'],['girls','بنات فقط']])+select('educationLayout306','توزيع البنين والبنات',p.educationLayout306||'shared',[['shared','في الشعبة نفسها'],['classes','شعب منفصلة في الفرع نفسه'],['separate','فروع / مبانٍ منفصلة']])+select('boysBranch404','فرع البنين عند الفصل بين المباني',policy.boysBranchId||'',[['','اختيار الفرع الوحيد المطابق'],...branches.filter(b=>w.SchoolGenderClasses257.sex(b.gender)==='boys').map(b=>[b.id,b.name])])+select('girlsBranch404','فرع البنات عند الفصل بين المباني',policy.girlsBranchId||'',[['','اختيار الفرع الوحيد المطابق'],...branches.filter(b=>w.SchoolGenderClasses257.sex(b.gender)==='girls').map(b=>[b.id,b.name])])+'</div><label class="cfg-check"><input type="checkbox" id="cfg_autoCreateSections404" '+(policy.autoCreateSections===true?'checked':'')+'> تجهيز شعب البنين والبنات عند حفظ الإعدادات، واستكمال الشعبة الناقصة عند التسجيل أو الاستيراد</label><p class="sw-muted">تطبق السياسة على التسجيل في السنة الحالية. اختر فروع البنين والبنات من الفروع المحددة الجنس. تبقى سجلات الطلاب السابقة محفوظة.</p><h4>سياسات الصفوف والفروع — '+esc(year?.name||year?.label||genderRuleYear404||'حدد السنة الدراسية')+'</h4><p class="sw-muted">يمكن مثلًا إبقاء الصفوف الأول والثاني والثالث مختلطة وفصل الصفوف الأعلى. سياسة الصف الخاصة بالفرع تتقدم على سياسة الصف العامة.</p><div class="cfg-grid">'+select('genderRuleBranch404','الفرع','',[['','كل المدرسة'],...branches.map(b=>[b.id,b.name])])+select('genderRuleGrade404','الصف','',[['','كل صفوف الفرع'],...[...orders.entries()].sort((a,b)=>a[0]-b[0]).map(([n,label])=>[n,label])])+select('genderRuleMode404','السياسة','shared',genderModes404)+'</div><button type="button" id="cfg_addGenderRule404">إضافة / تحديث سياسة الصف أو الفرع</button><div id="cfg_genderRules404"></div><p id="cfg_genderPolicyError404" class="sw-error" role="alert"></p>';
}
function readGenderPolicy404(){
 if(String(genderRuleYear404)!==String(D().settings.academicYearId))throw Error('تغيرت السنة الدراسية؛ أعد فتح إعدادات السياسة قبل الحفظ.');
 const branches=genderBranches404(),branchValue=key=>branches.find(b=>String(b.id)===String($('cfg_'+key).value))?.id||'';
 return {version:1,autoCreateSections:$('cfg_autoCreateSections404').checked,boysBranchId:branchValue('boysBranch404'),girlsBranchId:branchValue('girlsBranch404'),rules:genderRules404.map(r=>({...r}))};
}
function genderDraftProfile404(){return w.SchoolGenderClasses257.validateProfile(D(),{...D().settings.schoolProfile,...D().v12?.schoolProfile,educationGender:$('cfg_educationGender').value,educationLayout306:$('cfg_educationLayout306').value,genderPolicy404:readGenderPolicy404()});}
function renderGenderRules404(){
 const holder=$('cfg_genderRules404');if(!holder)return;const branches=genderBranches404();
 const body=genderRules404.map((r,i)=>({r,i})).filter(({r})=>String(r.yearId)===String(genderRuleYear404)).map(({r,i})=>'<tr><td>'+esc(branches.find(b=>String(b.id)===String(r.branchId))?.name||'كل المدرسة')+'</td><td>'+esc(r.gradeOrder==null?'كل الصفوف':'الصف '+r.gradeOrder)+'</td><td>'+esc(genderModes404.find(([m])=>m===r.mode)?.[1]||r.mode)+'</td><td><button type="button" data-remove-gender-rule404="'+i+'">إزالة</button></td></tr>').join('');
 holder.innerHTML=body?'<div class="sw-table-wrap"><table><thead><tr><th>الفرع</th><th>الصف</th><th>السياسة</th><th>الإجراء</th></tr></thead><tbody>'+body+'</tbody></table></div>':'<p class="sw-muted">لا توجد استثناءات؛ تطبق سياسة المدرسة والفروع.</p>';
 holder.onclick=e=>{const button=e.target.closest('[data-remove-gender-rule404]');if(!button)return;genderRules404.splice(Number(button.dataset.removeGenderRule404),1);renderGenderRules404();};
}
function bindGenderPolicy404(){
 renderGenderRules404();$('cfg_addGenderRule404').onclick=()=>{const previous=genderRules404.slice(),error=$('cfg_genderPolicyError404');try{const branch=genderBranches404().find(b=>String(b.id)===$('cfg_genderRuleBranch404').value),value=$('cfg_genderRuleGrade404').value,rule={yearId:genderRuleYear404,branchId:branch?.id||'',gradeOrder:value===''?null:Number(value),mode:$('cfg_genderRuleMode404').value};const at=genderRules404.findIndex(r=>String(r.yearId)===String(rule.yearId)&&String(r.branchId||'')===String(rule.branchId||'')&&r.gradeOrder===rule.gradeOrder);if(at<0)genderRules404.push(rule);else genderRules404[at]=rule;genderDraftProfile404();renderGenderRules404();error.textContent='';}catch(e){genderRules404=previous;error.textContent=e.message;}};
}
const headerSlots709=[['right','printHeaderRight','يمين الشعار',300],['left','printHeaderLeft','يسار الشعار',300],['below','printHeaderText','أسفل الشعار واسم المدرسة',600]];
function headerEditor709(settings,profile){
 const saved=profile.printHeaderLayout709;
 return '<fieldset class="cfg-header709" id="headerEditor709"><legend>ترويسة التقارير الرسمية</legend><p>اكتب كل عبارة في سطر مستقل، ثم اختر خطه وحجمه ودرجة سماكته. تُستخدم الترويسة نفسها في التقارير والسجل الأكاديمي والسندات.</p><input type="hidden" id="cfg_printHeaderLayout709" value="'+esc(JSON.stringify(saved??null))+'"><div class="cfg-header-columns709">'+headerSlots709.map(([side,key,label,max])=>'<section class="cfg-header-block709"><label>'+label+'<textarea id="cfg_'+key+'" rows="4" maxlength="'+max+'">'+esc(side==='below'?settings[key]||'':profile[key]||'')+'</textarea></label><div id="headerStyles709-'+side+'" data-header-styles709="'+side+'"></div></section>').join('')+'</div><p class="sw-muted">حجم الخط بالنقاط (8–20). يمكن تخصيص 16 سطراً لكل موضع؛ الأسطر الإضافية القديمة تبقى ظاهرة بالتنسيق الافتراضي.</p><div class="cfg-header-preview-title709"><b>معاينة الترويسة</b><button type="button" id="headerReset709">إعادة التنسيق الافتراضي</button></div><p id="headerError709" role="status"></p><div id="headerPreview709" class="cfg-header-preview709"></div></fieldset>';
}
function readHeaderLayout709(){
 const value=$('cfg_printHeaderLayout709')?.value;
 if(!value||value==='null')return undefined;
 let layout;try{layout=JSON.parse(value);}catch{throw Error('تنسيق الترويسة غير صالح؛ أعد اختيار تنسيق الأسطر.');}
 return w.SchoolCertificateCore.validateHeaderLayout709(layout);
}
function bindHeaderEditor709(form){
 const editor=$('headerEditor709'),C=w.SchoolCertificateCore;if(!editor||!C?.headerModel709)return;
 const hidden=$('cfg_printHeaderLayout709'),message=$('headerError709');
 let layout=readHeaderLayout709()||{version:1,right:[],left:[],below:[]};
 const textLines=key=>String($('cfg_'+key)?.value||'').trim().split(/\r?\n/).slice(0,16);
 function styles(side){return [...editor.querySelectorAll('[data-header-line709="'+side+'"]')].map(row=>({font:row.querySelector('[data-header-font709]').value,size:Number(row.querySelector('[data-header-size709]').value),bold:row.querySelector('[data-header-bold709]').checked}));}
 function paint(side,key){
  const holder=$('headerStyles709-'+side);if(!holder)return;
  const lines=textLines(key);holder.innerHTML=lines.map((line,index)=>{
   const style=C.headerStyle709(layout[side]?.[index]);
   return '<div class="cfg-header-line709" data-header-line709="'+side+'"><small>السطر '+(index+1)+': '+esc(line||'فارغ')+'</small><label>الخط<select data-header-font709 aria-label="خط '+side+' السطر '+(index+1)+'">'+Object.entries(C.headerFonts709).map(([value,font])=>'<option value="'+value+'" '+(value===style.font?'selected':'')+'>'+esc(font.label)+'</option>').join('')+'</select></label><label>الحجم<input data-header-size709 type="number" min="8" max="20" step="1" value="'+style.size+'" aria-label="حجم '+side+' السطر '+(index+1)+'"></label><label class="cfg-header-bold709"><input data-header-bold709 type="checkbox" '+(style.bold?'checked':'')+'> غامق</label></div>';
  }).join('');
 }
 function preview(){
  const data=D(),profile={...data.settings?.schoolProfile,...data.v12?.schoolProfile,printHeaderRight:$('cfg_printHeaderRight').value,printHeaderLeft:$('cfg_printHeaderLeft').value,printHeaderLayout709:layout};
  const settings={...data.settings,schoolName:$('cfg_name')?.value??data.settings.schoolName,schoolPhone:$('cfg_phone')?.value??data.settings.schoolPhone,schoolAddress:$('cfg_address')?.value??data.settings.schoolAddress,printHeaderText:$('cfg_printHeaderText').value,printHeaderEnabled:$('cfg_printHeaderEnabled')?.checked!==false,schoolProfile:profile};
  const model=C.headerModel709({...data,settings,v12:{...data.v12,schoolProfile:profile}}),target=$('headerPreview709');
  target.innerHTML=model.enabled?'<div class="cfg-header-preview-grid709"><div>'+C.headerLines709(model,'right')+'</div><div class="cfg-header-preview-center709">'+(model.logo?'<img src="'+esc(model.logo)+'" alt="شعار المدرسة">':'')+(model.name?'<strong>'+esc(model.name)+'</strong>':'')+C.headerLines709(model,'below')+'</div><div class="cfg-header-preview-left709">'+C.headerLines709(model,'left')+'</div></div>':'<p>إظهار الترويسة متوقف في إعدادات الطباعة.</p>';
 }
 function changed(repaint){
  layout={version:1,...Object.fromEntries(headerSlots709.map(([side])=>[side,styles(side)]))};
  hidden.value=JSON.stringify(layout);message.textContent='';
  try{C.validateHeaderLayout709(layout);}catch(error){message.textContent=error.message;}
  if(repaint)for(const [side,key]of headerSlots709)paint(side,key);
  preview();
 }
 for(const [side,key]of headerSlots709){paint(side,key);$('cfg_'+key).addEventListener('input',()=>changed(true));}
 editor.addEventListener('input',event=>{if(event.target.matches('[data-header-size709]'))changed(false);});
 editor.addEventListener('change',event=>{if(event.target.matches('[data-header-font709],[data-header-bold709]'))changed(false);});
 for(const key of ['name','phone','address','printHeaderEnabled'])$('cfg_'+key)?.addEventListener('input',preview);
 $('headerReset709').onclick=()=>{layout={version:1,right:[],left:[],below:[]};hidden.value=JSON.stringify(layout);message.textContent='';for(const [side,key]of headerSlots709)paint(side,key);preview();};
 preview();
}
function schoolCurrencyLabel491(){const db=D(),s=db.settings||{},view={settings:{...s},currencies:Array.isArray(db.currencies)?db.currencies.map(x=>({...x})):[]};return w.SchoolERP?.currencyLabel?.(view)||w.SchoolErpCore?.currencyLabel?.(view)||s.baseCurrency||s.currencyCode||s.currency||'';}
function form(){const s=D().settings,p=Object.assign({},s.schoolProfile,D().v12?.schoolProfile),people=active==='profile'?schoolPeople():[];
 if(active==='usage')return '<h3>سياسة استخدام النظام</h3><fieldset><legend>اختر طريقة عمل المدرسة</legend><label class="cfg-check"><input type="radio" name="usagePolicy617" value="integrated" '+(s.usagePolicy617!=='financial-administrative'?'checked':'')+'> نظام أكاديمي ومالي متكامل</label><p class="sw-muted">يتطلب استكمال النتائج والاعتماد الأكاديمي والمالي قبل الإقفال.</p><label class="cfg-check"><input type="radio" name="usagePolicy617" value="financial-administrative" '+(s.usagePolicy617==='financial-administrative'?'checked':'')+'> نظام مالي وإداري دون درجات</label><p class="sw-muted">الطلاب والفصول والتسجيل والرسوم والنقل والزي والرواتب والمخزون؛ لا تُشترط الدرجات. لا تُحذف أي نتائج موجودة ولا تُنشأ نتائج وهمية.</p></fieldset>';
 if(active==='attachments')return w.SchoolStudentFiles?.settingsHtml?.()||'<div class="sw-empty">تعذر تحميل إعدادات المرفقات.</div>';
 if(active==='attendance')return w.SchoolAttendance.settingsHtml();
 if(active==='floors')return w.SchoolFloorSupervisors?.settingsHtml?.()||'<div class="sw-empty">خدمة مشرفي الأدوار لم تكتمل تهيئتها.</div>';
 if(active==='admission')return '<h3>شروط قبول وتسجيل الطلاب</h3>'+admissionChecks.map(([key,label,def])=>'<label class="cfg-check"><input id="cfg_'+key+'" type="checkbox" '+((s[key]??def)?'checked':'')+'> '+label+'</label>').join('')+'<div class="cfg-grid">'+input('classCapacity','سعة الطلاب في الشعبة (0 دون حد عام)',s.classCapacity||0,'number','required min="0" max="1000"')+input('accountPasswordPrefix','بداية كلمات مرور الحسابات',s.accountPasswordPrefix||'AaBb','text','required minlength="2" maxlength="20" pattern="[A-Za-z0-9]+"')+'</div><label class="cfg-check"><input id="cfg_applyCapacity403" type="checkbox" checked> تطبيق هذه السعة على جميع الشعب النشطة في السنة الحالية وربط سعة التسجيل بها</label><p class="sw-muted">عند الحفظ تُحدّث سعات الشعب مع سجل تدقيق، وتبقى السنوات السابقة محفوظة. يحترم النظام حد الفرع والقاعة ولا ينقل الطلاب المسجلين. عند امتلاء شعبة يسجل الطالب الجديد في شعبة موجودة من الصف نفسه.</p><h3>تحقق دخول الحسابات</h3><label class="cfg-check"><input id="cfg_loginOtpEnabled" type="checkbox" '+(s.loginOtpEnabled!==false?'checked':'')+'> طلب رمز تحقق عبر SMS/WhatsApp عند أول دخول</label><p class="sw-muted">عند إيقاف هذا الخيار يسمح النظام بالدخول باسم المستخدم وكلمة المرور، ويربط الحساب تلقائياً بأول جهاز. الجهاز الثاني يحتاج فك الارتباط من الإدارة.</p><p id="cfg_loginOtpRemoteStatus" class="sw-muted">جاري قراءة حالة الخادم...</p><h3>التحقق من أرقام الهاتف</h3><label class="cfg-check"><input id="cfg_phoneVerificationEnabled" type="checkbox" '+(s.phoneVerificationEnabled===true?'checked':'')+'> طلب التحقق عند إضافة رقم هاتف جديد أو تغييره</label><div class="cfg-grid">'+select('phoneVerificationMethod','طريقة إرسال رمز التحقق',s.phoneVerificationMethod||'whatsapp',[['whatsapp','واتساب'],['sms','رسالة SMS'],['both','واتساب أو رسالة SMS']])+'</div><p class="sw-muted">عند التفعيل ينشئ النظام رمزاً لمرة واحدة ويفتح واتساب أو تطبيق الرسائل لإرساله إلى الرقم. لا تُحفظ التعديلات حتى إدخال الرمز الصحيح. الإرسال التلقائي الكامل يحتاج ربط مزود WhatsApp Business أو بوابة SMS.</p><p class="sw-muted">تطبق الشروط على القبول الجديد. استيراد السجلات الموجودة يحافظ على بياناتها، ويطبق حد سعة الفصل. يولد النظام 6 أحرف وأرقام بعد بداية كلمة المرور.</p>';
 if(active==='profile')return '<div class="cfg-grid">'+input('name','اسم المدرسة',s.schoolName||p.name,'text','required maxlength="150"')+input('nameEn','اسم المدرسة بالإنجليزية',s.schoolNameEn,'text','maxlength="150"')+input('phone','هاتف المدرسة',s.schoolPhone||p.phone,'tel','maxlength="40"')+input('email','البريد الإلكتروني للمدرسة',s.schoolEmail||p.email,'email','maxlength="160"')+input('website','الموقع الإلكتروني (اختياري)',p.website||'','url','maxlength="240" placeholder="https://example.edu"')+input('address','عنوان المدرسة',s.schoolAddress||p.address,'text','maxlength="300"')+input('header','الترويسة الرسمية',p.header||'','text','maxlength="300"')+headerEditor709(s,p)+'<label class="cfg-check"><input type="checkbox" id="cfg_printHeaderEnabled" '+((s.printHeaderEnabled??s.officialPrintHeader)!==false?'checked':'')+'> إظهار ترويسة المدرسة في المطبوعات</label><label>نص تذييل الطباعة (اختياري، عدة أسطر)<textarea id="cfg_printFooterText" maxlength="600">'+esc(s.printFooterText||'')+'</textarea></label><label class="cfg-check"><input type="checkbox" id="cfg_printFooterEnabled" '+(s.printFooterEnabled!==false?'checked':'')+'> إظهار تذييل المدرسة في المطبوعات</label>'+select('schoolType','نوع المدرسة',s.schoolType||'أهلية',[['حكومية','حكومية'],['أهلية','أهلية / خاصة'],['مجتمعية','مجتمعية']])+input('countryDialCode','مفتاح الدولة لأرقام واتساب',s.countryDialCode||s.whatsappDialCode||'967','tel')+select('duplicateNameScope','منع تكرار الاسم',s.duplicateNameScope||s.duplicateStudentScope||'school',[['school','على مستوى المدرسة'],['class','داخل الفصل']])+'<label>عملة النظام<output>'+esc(schoolCurrencyLabel491())+'</output><small>تُدار من إعداد العملات المركزية.</small></label>'+input('timezone','المنطقة الزمنية',s.timezone||'Asia/Aden')+select('defaultLanguage','اللغة الافتراضية',s.defaultLanguage||'ar',[['ar','العربية'],['en','English']])+select('dateFormat','تنسيق التاريخ',s.dateFormat||'yyyy-MM-dd',[['yyyy-MM-dd','سنة-شهر-يوم (2026-10-01)'],['dd/MM/yyyy','يوم/شهر/سنة (01/10/2026)'],['dd-MM-yyyy','يوم-شهر-سنة (01-10-2026)'],['yyyy/MM/dd','سنة/شهر/يوم (2026/10/01)']])+'</div><label class="cfg-check"><input type="checkbox" id="cfg_absenceNotify" '+(s.absenceNotify!==false?'checked':'')+'> إشعار عند غياب الطالب</label><label class="cfg-check"><input type="checkbox" id="cfg_lowGradeNotify" '+(s.lowGradeNotify!==false?'checked':'')+'> إشعار عند انخفاض الدرجة</label><div class="sp-photo-editor"><div id="cfg_logoPreview" class="sp-photo-preview"></div><div class="sp-photo-actions"><label class="sp-photo-button">اختيار شعار المدرسة<input id="cfg_logo" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button id="cfg_logoRemove" type="button" class="sp-photo-remove" hidden>إزالة الشعار</button><p id="cfg_logoStatus" class="sp-photo-error" role="status"></p></div></div><details><summary>بيانات التواصل الظاهرة للطالب وولي الأمر</summary><p class="sw-muted">اترك الحقل فارغاً لاستخدام بيانات المدرسة الأساسية تلقائياً. لا تُرسل بقية إعدادات الإدارة إلى البوابة.</p><div class="cfg-grid">'+input('portalPhone','هاتف البوابة',p.portalPhone||'','tel','maxlength="40"')+input('portalEmail','بريد البوابة',p.portalEmail||'','email','maxlength="160"')+input('portalAddress','عنوان البوابة',p.portalAddress||'','text','maxlength="300"')+input('portalContactNote','ملاحظة تواصل قصيرة',p.portalContactNote||'','text','maxlength="300"')+'</div></details><details><summary>البيانات الرسمية والموقع</summary><div class="cfg-grid">'+select('principalPersonRef','اختر مدير المدرسة من الموظفين أو المعلمين',p.principalPersonRef||'',[['','كتابة الاسم يدوياً'],...people.map(x=>[x.ref,x.name+' · '+x.label])])+select('deputyPersonRef','اختر وكيل المدرسة من الموظفين أو المعلمين',p.deputyPersonRef||'',[['','كتابة الاسم يدوياً'],...people.map(x=>[x.ref,x.name+' · '+x.label])])+profileExtras.map(([key,label])=>input(key,label,p[key])).join('')+[['countryId','الدولة','countries'],['governorateId','المحافظة','governorates'],['directorateId','المديرية','directorates'],['uzlaId','العزلة','uzlas']].map(([key,label,table])=>select(key,label,p[key]||'',geoOptions(table,p[key],p[key.replace('Id','Name')],p[{governorates:'countryId',directorates:'governorateId',uzlas:'directorateId'}[table]]))).join('')+'</div></details>'+genderPolicyHtml404(p);
 if(active==='grades'){const currentYear=(D().years||[]).find(y=>String(y.id)===String(s.academicYearId)),gradeValues={...s,...(currentYear?.gradePolicy||{})},P=w.SchoolGradePolicyCore,saved=currentYear?.gradePolicy?.assessmentPolicy,assessment=P?.normalize?.(saved||P.defaults())||{guardianVisibility:'monthly',monthlyPeriods:2,monthlyComponents:[],termAssessment:{max:20},finalExam:{max:30},responsibilities:{}};const appliedPolicy=currentYear?P?.policy?.(D(),currentYear.id):null;const componentValues=Object.fromEntries(assessment.monthlyComponents.map(x=>[x.key,Number(x.max)])),responsible=[['','حسب صلاحية المستخدم'],...w.SchoolGradeScopeSettings326.users416(D(),assessment.responsibilities).map(x=>[x.id,(x.name||x.fullName||x.username||'مستخدم')+' — '+(x.role||'')+(x.active===false||x.deletedAt?' (غير فعال — راجع الاختيار)':'')])];return '<h3>سياسة السجل الشهري ونتيجة الفصل</h3><p class="sw-muted" data-grade-current-policy326>'+esc(appliedPolicy?'المطبّق في هذه السنة الآن: المحصلة '+appliedPolicy.termAssessment.max+' واختبار نهاية الفصل '+appliedPolicy.finalExam.max+'، والمجموع '+appliedPolicy.termTotal+'.'+(!saved?' الإعدادات أدناه سياسة جديدة مقترحة، ولا تصبح مفعّلة بمجرد عرضها. احفظها للسنة المؤهلة ثم تحقق من تأكيد المزامنة.':''):'حدد سنة دراسية لقراءة السياسة المطبّقة.')+'</p><p class="sw-muted">'+(currentYear?'تُحفظ هذه السياسة داخل السنة '+esc(currentYear.name||currentYear.id)+'، ولا تتغير نتائج السنوات المقفلة عند تعديل سنة أخرى.':'أنشئ سنة دراسية وحددها قبل حفظ سياسة الدرجات.')+'</p>'+w.SchoolGradeScopeSettings326.html()+'<h3>السياسة العامة للسنة</h3><p class="sw-muted">لتغيير فصل دراسي واحد، استخدم التخصيص أعلاه. الإعدادات التالية تخص السياسة العامة للسنة.</p><h3>سياسة درجات النظام</h3><div class="cfg-grid">'+input('monthlyPeriods','عدد السجلات الشهرية في كل فصل',assessment.monthlyPeriods,'number','required min="1" max="12" step="1"')+'</div>'+w.SchoolGradeComponentSettings323.html(assessment)+'<p class="sw-muted">الافتراضي المطابق للسجل الرسمي: شهران أو ثلاثة حسب المدرسة؛ الحضور والمواظبة20 + تحريري40 + شفوي20 + واجبات وأنشطة20 =100. يمكن تعديل الحدود مع بقاء مجموع الشهر100.</p><h3>محصلة واختبار نهاية الفصل</h3><div class="cfg-grid">'+input('termAssessmentLabel326','اسم المحصلة',assessment.termAssessment.label)+input('finalExamLabel326','اسم اختبار الفصل',assessment.finalExam.label)+select('termAssessmentSource326','طريقة المحصلة',assessment.termAssessment?.source||'approved-monthly-average',[['approved-monthly-average','تلقائي: متوسط الأشهر المعتمدة × حد المحصلة'],['manual','يدوي: إدخال المحصلة بصلاحية التعديل']])+input('termAssessmentMax','الدرجة الكبرى للمحصلة',assessment.termAssessment?.max??20,'number','required min="0" max="1000" step="0.5"')+input('finalExamMax','الدرجة الكبرى لاختبار نهاية الفصل',assessment.finalExam?.max??30,'number','required min="0" max="1000" step="0.5"')+input('termTotal326','الدرجة الكبرى لنتيجة الفصل',assessment.termTotal??50,'number','required min="0.5" max="2000" step="0.5"')+'</div><label class="cfg-check"><input id="cfg_allowTeacherAssessmentOverride315" type="checkbox" '+(assessment.termAssessment?.allowTeacherOverride?'checked':'')+'> السماح للمعلم بتعديل محصلة الفصل ضمن حدها، مع حفظ المحصلة المحسوبة وتوثيق التعديل</label><p class="sw-muted">السياسة الجديدة تبدأ بمحصلة20 واختبار30 من50، ويمكن ضبط الحدود. المحصلة التلقائية تحتاج العدد المحدد من الأشهر المكتملة والمعتمدة؛ اليدوية تحتاج صلاحية تعديل المحصلة وقيمة مدخلة. السياسة المحفوظة للسنة القديمة تبقى كما هي.</p><h3>سياسة درجات الواجبات</h3><div class="cfg-grid">'+select('homeworkCalculation324','طريقة مكون الواجبات لهذه السنة',assessment.homeworkCalculation?.mode||'legacy',[['legacy','الإعداد القديم دون تغيير الحساب التاريخي'],['manual','يدوي: يكتب المعلم المكون الشهري'],['on_receipt','نقاط عند تأكيد الاستلام'],['proportional','تلقائي نسبي: درجات الواجبات ÷ حدودها × حد المكون']])+select('homeworkScoringMode','طريقة احتساب الواجب',s.homeworkScoringMode||'manual',[['manual','يدوي: يكتب المعلم درجة الواجبات'],['on_receipt','تلقائي عند تأكيد الاستلام']])+input('homeworkPointsPerSubmission','درجة الواجب المستلم تلقائياً',s.homeworkPointsPerSubmission??1,'number','min="0" max="20" step="0.5"')+'</div><h3>مسؤولو دورة الدرجات</h3><div class="cfg-grid">'+select('gradeEntryResponsibleId','مسؤول الإدخال',assessment.responsibilities?.entryUserId||'',responsible)+select('gradeReviewerId','مسؤول المراجعة',assessment.responsibilities?.reviewUserId||'',responsible)+select('gradeApproverId','مسؤول الاعتماد',assessment.responsibilities?.approvalUserId||'',responsible)+'</div><p class="sw-muted">تُحفظ الدرجات مسودة، ثم تُرسل للتدقيق ومراجعة الكنترول والاعتماد والنشر حسب الصلاحيات. تظهر للأسرة بعد النشر، وإعادة الفتح تحتاج سبباً موثقاً.</p><h3>التقديرات والإشعارات</h3><div class="cfg-grid">'+thresholds.map(([key,label,value])=>input(key,label,gradeValues[key]??value,'number','required min="0" max="100" step="0.5"')).join('')+'</div><h3>عرض الدرجات لولي الأمر</h3><div class="cfg-grid">'+select('guardianGradeVisibility','ما الذي يظهر في بوابة ولي الأمر؟',assessment.guardianVisibility||'monthly',[['monthly','السجلات الشهرية ونتيجة نهاية الفصل'],['term','نتيجة نهاية الفصل فقط'],['hidden','إخفاء الدرجات والنتائج']])+'</div><p class="sw-muted">تُطبق السياسة على بيانات ولي الأمر في الجهاز وخادم المزامنة. الطالب يحتفظ بعرض درجاته المعتمدة.</p>'; }
 const c=D().v12?.schoolCalendar||{},currentYear=(D().years||[]).find(y=>String(y.id)===String(s.academicYearId)),pair=w.SchoolAcademicStructure292Core?.termPair?.(D(),currentYear?.id,{readOnly:true})||{},termValues={term1Start:pair.first?.start||s.term1Start||'',term1End:pair.first?.end||s.term1End||'',term2Start:pair.second?.start||s.term2Start||'',term2End:pair.second?.end||s.term2End||''};return '<h3>أيام الدراسة</h3><div class="cfg-week">'+w.SchoolAcademicCore.days.map(day=>'<label class="cfg-check"><input type="checkbox" data-cfg-day="'+day+'" '+((c.weekDays||w.SchoolAcademicCore.days.slice(0,5)).includes(day)?'checked':'')+'> '+day+'</label>').join('')+'</div><h3>اليوم الدراسي</h3><div class="cfg-grid">'+input('weeklyPeriods','عدد الحصص الأسبوعية للفصل',s.weeklyPeriods||((c.lessonsPerDay||s.lessonCount||8)*(c.weekDays||[1,2,3,4,5]).length),'number','required min="1" max="84"')+input('maxSubjectPerDay','أقصى حصص للمادة في اليوم',s.maxSubjectPerDay||2,'number','required min="1" max="12"')+input('dayStart','بداية الدوام',c.dayStart||s.schoolDayStart||'07:30','time','required')+input('lessonsPerDay','عدد الحصص',c.lessonsPerDay||s.lessonCount||8,'number','required min="1" max="12"')+input('lessonMinutes','مدة الحصة بالدقائق',c.lessonMinutes||s.lessonDurationMinutes||40,'number','required min="5" max="180"')+input('breakAfter','الاستراحة بعد الحصة',c.breakAfter||s.breakAfterPeriod||3,'number','required min="1" max="12"')+input('breakMinutes','مدة الاستراحة بالدقائق',c.breakMinutes??s.breakMinutes??20,'number','required min="0" max="120"')+'</div><h3>تواريخ فصلي '+esc(currentYear?.name||'السنة الحالية')+'</h3><p class="sw-muted">تُحفظ هذه التواريخ داخل السنة الدراسية المحددة، ولا تغيّر فصول السنوات السابقة.</p><div class="cfg-grid">'+[['term1Start','بداية الفصل الأول'],['term1End','نهاية الفصل الأول'],['term2Start','بداية الفصل الثاني'],['term2End','نهاية الفصل الثاني']].map(([key,label])=>input(key,label,termValues[key],'date','required')).join('')+'</div>';
}
const settingsSections=[['usage','سياسة استخدام النظام'],['profile','بيانات المدرسة'],['grades','الدرجات والتقديرات'],['calendar','الفصلان الدراسيان والدوام'],['admission','التسجيل والحسابات'],['attachments','المرفقات والملفات'],['attendance','التحضير ودرجات الحضور'],['floors','مشرفو الأدوار'],['sync','إعدادات المزامنة']];
function branchSettingsView(){
 const user=U();
 return D().settings?.branchScoped===true||Boolean(user?.branchId&&user.isFullAdmin!==true&&String(user.username||'').toLowerCase()!=='admin');
}
function sectionForm(key){const before=active;try{active=key;return form();}finally{active=before;}}
function finishSaved(key){const panel=d.querySelector('[data-cfg-section="'+key+'"]');if(panel){panel.open=false;panel.dataset.saved='1';}return true;}
function renderSection(panel){
 if(!panel?.open||panel.dataset.ready)return;
 const key=panel.dataset.cfgSection,body=panel.querySelector('[data-cfg-body]');
 if(!body)return;
 if(branchSettingsView()&&['profile','calendar'].includes(key)){
   const settings=D().settings||{},cal=D().v12?.schoolCalendar||{},profile={...settings.schoolProfile,...D().v12?.schoolProfile};
   const values=key==='profile'?[['اسم المدرسة',settings.schoolName||profile.name],['العنوان',profile.address||settings.schoolAddress],['الهاتف',profile.phone],['مدير المدرسة',profile.principalName],['العام الدراسي',profile.academicYearLabel||settings.academicYearId]]:[['أيام الدراسة',(cal.weekDays||[]).join('، ')],['بداية الدوام',cal.dayStart||settings.schoolDayStart],['عدد الحصص',cal.lessonsPerDay??settings.lessonCount],['مدة الحصة بالدقائق',cal.lessonMinutes??settings.lessonDurationMinutes],['بداية الفصل الأول',settings.term1Start],['نهاية الفصل الأول',settings.term1End],['بداية الفصل الثاني',settings.term2Start],['نهاية الفصل الثاني',settings.term2End]];
   body.innerHTML='<section class="sw-card"><dl class="cfg-grid">'+values.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value??'—')+'</dd></div>').join('')+'</dl><p>للقراءة فقط. تعتمد الإدارة العامة هذه البيانات لجميع الفروع.</p></section>';
   panel.dataset.ready='1';return;
 }
 if(key==='sync'&&branchSettingsView()){
   body.innerHTML='<section class="sw-card"><p>تتزامن عمليات الفرع المصرح بها تلقائيًا عند الاتصال بخادم المدرسة.</p><button type="button">مزامنة الفرع الآن</button><p role="status"></p></section>';
   const button=body.querySelector('button'),status=body.querySelector('[role=status]');
   button.onclick=async()=>{button.disabled=true;try{if(typeof w.SchoolOfficeSync?.run!=='function')throw Error('خدمة مزامنة الفرع غير جاهزة.');const ok=await w.SchoolOfficeSync.run(true);status.textContent=ok?'اكتملت مزامنة الفرع.':'لم يتأكد اكتمال المزامنة. راجع حالة اتصال حساب الفرع.';}catch(ex){status.textContent=ex.message||String(ex);}finally{button.disabled=false;}};
   panel.dataset.ready='1';return;
 }
 if(key==='sync'){body.innerHTML='<section class="sw-card"><p>إعداد الاتصال والمزامنة التلقائية، ومراجعة العمليات المعلقة وتصحيحها من مركز المزامنة.</p><button type="button" data-cfg-open-sync465>فتح إعدادات المزامنة وإصلاح العمليات</button></section>';body.querySelector('[data-cfg-open-sync465]').onclick=()=>{right();if(!w.SchoolSyncCenter?.show)throw Error('مركز المزامنة غير متاح؛ أعد فتح التطبيق بعد التحديث.');w.SchoolSyncCenter.show();};panel.dataset.ready='1';return;}
 body.innerHTML='<form id="cfgForm-'+key+'" data-cfg-form="'+key+'" class="sw-card">'+sectionForm(key)+'<div id="cfgError-'+key+'" class="cfg-section-error" role="alert"></div><button type="submit" class="sw-primary">حفظ '+(settingsSections.find(x=>x[0]===key)?.[1]||'الإعدادات')+'</button></form>';
 panel.dataset.ready='1';
 const f=body.querySelector('[data-cfg-form]');
 if(f)f.onsubmit=async e=>{e.preventDefault();if(f.dataset.saving)return;f.dataset.saving='1';const button=e.submitter||f.querySelector('[type="submit"]'),error=f.querySelector('.cfg-section-error');error.textContent='';if(button)button.disabled=true;try{await save(key,f);}catch(x){error.textContent=x.message;panel.open=true;}finally{delete f.dataset.saving;if(button)button.disabled=false;}};
 if(key==='grades'){w.SchoolGradeComponentSettings323?.bind($('cfgMonthlyComponents323'),D(),D().settings.academicYearId);w.SchoolGradeScopeSettings326?.bind($('cfgScopedPolicies326'),D(),D().settings.academicYearId);}
 if(key==='calendar'){bindCalendar448();const control=d.createElement('details');control.className='settings-fold';control.innerHTML='<summary>فتح وإغلاق الفصل الأول والثاني</summary><div data-term-controls502></div>';body.append(control);control.addEventListener('toggle',()=>{if(control.open&&!control.dataset.ready){w.showTermControl(undefined,control.querySelector('[data-term-controls502]'));control.dataset.ready='1';}});}
 if(key==='admission')loadLoginSecurity();
 if(key==='profile')bindGenderPolicy404();
 if(key==='attendance')w.SchoolAttendance?.supervisorsView?.();
 if(key==='floors')w.SchoolFloorSupervisors?.bindSettings?.();
 if(key==='profile')for(const [refKey,nameKey] of [['principalPersonRef','principalName'],['deputyPersonRef','deputyName']]){const picker=$('cfg_'+refKey),nameField=$('cfg_'+nameKey);if(picker)picker.onchange=()=>{const person=schoolPeople().find(x=>x.ref===picker.value);if(person&&nameField)nameField.value=person.name;};if(nameField)nameField.oninput=()=>{if(picker)picker.value='';};}
 if(key==='profile'&&f){const levels=[['countries','countryId'],['governorates','governorateId'],['directorates','directorateId'],['uzlas','uzlaId']];for(let i=0;i<levels.length-1;i++)$('cfg_'+levels[i][1])?.addEventListener('change',()=>{for(let n=i+1;n<levels.length;n++){const [table,key]=levels[n],select=$('cfg_'+key);if(select)select.innerHTML=geoOptions(table,'','',$('cfg_'+levels[n-1][1])?.value).map(([id,label])=>'<option value="'+esc(id)+'">'+esc(label)+'</option>').join('');}w.SchoolCompactUI?.refresh?.();});bindHeaderEditor709(f);bindProfileDraft(f);}
 w.SchoolCompactUI?.refresh?.();
}
function show(tab){
 if(tab==='terms')tab='calendar';
 if(w.SchoolNavigation?.showSettingsCenter){right();return w.SchoolNavigation.showSettingsCenter(settingsSections.some(x=>x[0]===tab)?{kind:'school',key:tab}:undefined);}
 right();w.SchoolDesign?.noteRoute?.('schoolSettings');
 const sections=settingsSections.map(([key,label])=>'<details class="settings-fold cfg-section" data-cfg-section="'+key+'"><summary><span>'+label+'</span><small>اضغط للفتح أو الطي</small></summary><div class="settings-fold-body" data-cfg-body></div></details>').join('');
 w.closeDrawer?.();w.setContent('إعدادات المدرسة والدرجات','<section class="sw-page" id="cfgPage"><header class="sw-hero"><small>إدارة المدرسة</small><h2>إعدادات المدرسة والدرجات</h2><p>افتح العنوان للوصول إلى حقوله. طي القسم لا يمسح ما كتبته.</p></header><div class="settings-accordions">'+sections+(w.SchoolV60?.settingsSectionsHtml?.()||'')+'</div></section>');
 d.querySelectorAll('[data-cfg-section]').forEach(panel=>panel.addEventListener('toggle',()=>renderSection(panel)));
 d.querySelectorAll('[data-system-section]').forEach(panel=>panel.addEventListener('toggle',()=>w.SchoolV60?.populateSection?.(panel)));
 const requested=settingsSections.some(([key])=>key===tab)?tab:'',target=d.querySelector('[data-cfg-section="'+requested+'"]');
 if(target){target.open=true;renderSection(target);if(requested!=='profile')target.scrollIntoView?.({block:'start'});}
 w.SchoolCompactUI?.refresh?.();
}

// Plan calendar changes before touching the local database or its sync snapshot.
function calendarScope448(database){
 const s=database?.settings||{};
 return JSON.stringify([w.__schoolUiGeneration313??null,s.schoolCode??null,s.fixedSchoolCode??null,s.schoolId??null,database?.v12?.tenant?.schoolId??null,s.localWorkspace435?.schoolId??null,s.academicYearId??null,!!s.demoOffline]);
}
function calendarPlan448(db,input,weekDays){
 const C=w.SchoolAcademicCore,integer=(value,min,max,label)=>{const n=Number(value);if(!Number.isInteger(n)||n<min||n>max)throw Error(label+' يجب أن يكون عددًا صحيحًا من '+min+' إلى '+max+'.');return n;};
 if(!C?.slots)throw Error('خدمة أوقات الحصص غير متاحة. أعد فتح التطبيق وحاول مجددًا.');
 const count=integer(input.lessonsPerDay,1,12,'عدد الحصص اليومية'),duration=integer(input.lessonMinutes,5,180,'مدة الحصة'),
  breakAfter=integer(input.breakAfter,1,count,'موعد الاستراحة'),breakMinutes=integer(input.breakMinutes,0,120,'مدة الاستراحة'),
  weeklyPeriods=integer(input.weeklyPeriods,1,84,'الحصص الأسبوعية'),maxSubjectPerDay=integer(input.maxSubjectPerDay,1,count,'الحد اليومي للمادة');
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.dayStart))throw Error('حدد وقت بداية اليوم الدراسي بصورة صحيحة.');
 if(!weekDays.length||new Set(weekDays).size!==weekDays.length||weekDays.some(day=>!C.days.includes(day)))throw Error('حدد أيام الدراسة بصورة صحيحة.');
 if(weeklyPeriods>count*weekDays.length)throw Error('الحد الأسبوعي يتجاوز سعة أيام الدراسة ('+(count*weekDays.length)+' حصة).');
 const changes={weeklyPeriods,maxSubjectPerDay,lessonCount:count,schoolDayStart:input.dayStart,lessonDurationMinutes:duration,periodDuration:duration,classDuration:duration,breakAfterPeriod:breakAfter,breakMinutes};
 const calendar={...(db.v12?.schoolCalendar||{}),weekDays:weekDays.slice(),dayStart:input.dayStart,lessonsPerDay:count,lessonMinutes:duration,breakAfter,breakMinutes};
 const view={...db,settings:{...db.settings,...changes},v12:{...db.v12,schoolCalendar:calendar}},slots=C.slots(view);
 if(slots.some(row=>Number(row.end.split(':')[0])>=24))throw Error('الحصص تتجاوز نهاية اليوم؛ عدّل وقت البداية أو المدة أو عدد الحصص.');
 const current=(db.timetable||[]).filter(row=>C.inYear(row,db.settings?.academicYearId)),conflicts=new Map(),weekly=new Map(),daily=new Map();
 const add=(row,reason)=>{if(!conflicts.has(row))conflicts.set(row,reason);};
 for(const row of current){
  if(!weekDays.includes(row.day))add(row,'اليوم خارج أيام الدراسة المحددة');
  if(!Number.isInteger(Number(row.period))||Number(row.period)<1||Number(row.period)>count)add(row,'رقم الحصة خارج العدد اليومي الجديد');
  const classKey=String(row.classId),dayKey=JSON.stringify([classKey,row.day,String(row.subjectId)]);
  if(!weekly.has(classKey))weekly.set(classKey,[]);weekly.get(classKey).push(row);
  if(!daily.has(dayKey))daily.set(dayKey,[]);daily.get(dayKey).push(row);
 }
 for(const list of weekly.values())if(list.length>weeklyPeriods)for(const row of list)add(row,'جدول الفصل يتجاوز الحد الأسبوعي الجديد');
 for(const list of daily.values())if(list.length>maxSubjectPerDay)for(const row of list)add(row,'حصص المادة في اليوم تتجاوز الحد الجديد');
 if(conflicts.size){
  const names=new Map((db.classes||[]).map(row=>[String(row.id),row.name||row.id]));
  const details=[...conflicts].slice(0,10).map(([row,reason])=>(names.get(String(row.classId))||row.classId)+'، '+row.day+'، الحصة '+row.period+' ('+reason+')').join('؛ ');
  throw Error('لم تُحفظ الإعدادات. عدّل الحصص المتعارضة في جدول السنة الحالية ثم أعد الحفظ: '+details+(conflicts.size>10?'؛ و'+(conflicts.size-10)+' حصص أخرى.':'.'));
 }
 return {changes,calendar,periods:slots.map(row=>({id:row.period,number:row.period,start:row.start,end:row.end,duration}))};
}
function bindCalendar448(){
 const count=$('cfg_lessonsPerDay'),weekly=$('cfg_weeklyPeriods');if(!count||!weekly)return;
 const days=()=>d.querySelectorAll('[data-cfg-day]:checked').length;
 let capacity=Number(count.value)*days();
 const update=()=>{const next=Number(count.value)*days();if(!Number.isInteger(next)||next<1||next>84)return;if(Number(weekly.value)===capacity)weekly.value=String(next);weekly.max=String(next);capacity=next;};
 count.addEventListener('input',update);d.querySelectorAll('[data-cfg-day]').forEach(field=>field.addEventListener('change',update));
}

function settingsScope456(database){
 const s=database?.settings||{},tenant=database?.v12?.tenant||{},code=value=>String(value??'').trim().toUpperCase(),school=code(s.schoolCode||s.fixedSchoolCode||s.schoolId||tenant.schoolId||s.localWorkspace435?.schoolId||w.__workspaceSchool);
 // The identity save wrapper fills missing aliases for this same school. That
 // normalization is not a workspace switch; a different nonempty code still is.
 return JSON.stringify([w.__schoolUiGeneration313??null,w.__workspaceEpoch??null,[s.schoolCode,s.fixedSchoolCode,s.schoolId,tenant.schoolId,s.localWorkspace435?.schoolId,w.__workspaceSchool].map(value=>code(value)||school),String(s.academicYearId??''),!!s.demoOffline,w.__workspaceDemo===true]);
}
function settingsActor456(user){
 if(!user||user.active===false||user.deletedAt||['disabled','deleted'].includes(String(user.accountStatus||'').toLowerCase())||Date.parse(String(user.blockedUntil||''))>Date.now()||!w.SchoolWorkspaceCore.admin(user))return null;
 return JSON.stringify([String(user.id??''),String(user.username||'').trim().toLowerCase(),w.SchoolWorkspaceCore.role?.(user)||String(user.role||''),user.isFullAdmin===true,String(user.branchId??''),String(user.sessionVersion??0),String(user.passwordVersion??0),String(user.passwordChangedAt||'')]);
}
function settingsContext456(db,user){return {database:db,user,storedActor:(db?.users||[]).some(row=>String(row.id)===String(user?.id)),actor:settingsActor456(user),scope:settingsScope456(db),password:String(w.__v113SessionPassword||w.schoolV8SessionPassword||w.SchoolV12?.sessionPassword||'')};}
function assertSettingsContext456(context){
 const db=D(),user=U(),stored=(db?.users||[]).find(row=>String(row.id)===String(user?.id));
 if(db!==context.database||user!==context.user||!context.actor||settingsActor456(user)!==context.actor||context.storedActor&&!stored||stored&&settingsActor456(stored)!==context.actor||settingsScope456(db)!==context.scope||String(w.__v113SessionPassword||w.schoolV8SessionPassword||w.SchoolV12?.sessionPassword||'')!==context.password)throw Error('تغيرت جلسة المدرسة أثناء الحفظ؛ أعد فتح الإعدادات للتحقق من النتيجة.');
}
function profileControls(form){
 const inputs=form.querySelectorAll('[id^="cfg_"]:not([type="file"])');
 return Object.fromEntries([...inputs].map(node=>[node.id.slice(4),node.type==='checkbox'?node.checked:String(node.value??'').trim()]));
}
function bindProfileDraft(form){
 const data=D(),user=U(),context=settingsContext456(data,user),settings={...data.settings};
 const profile={...settings.schoolProfile,...data.v12?.schoolProfile};
 const current=()=>{if(!form.isConnected)return false;try{assertSettingsContext456(context);return true;}catch{return false;}};
 const picker=$('cfg_logo')&&w.SchoolStudentPhotoEditor?.bind({
  input:$('cfg_logo'),preview:$('cfg_logoPreview'),remove:$('cfg_logoRemove'),error:$('cfg_logoStatus'),
  initial:settings.schoolLogo||profile.logo||settings.logo||'',current,alt:'شعار المدرسة',maxFileBytes:1024*1024,maxDimension:960
 });
 profileDrafts.set(form,{context,settings,profile,controls:profileControls(form),genderPolicy:JSON.stringify(readGenderPolicy404()),picker});
}
function mergeProfileDraft(form,draft,fields,profile,settings,currentProfile,logo){
 const values=profileControls(form);
 const changed=key=>values[key]!==draft.controls[key];
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const settingsInputs={schoolName:'name',schoolNameEn:'nameEn',schoolPhone:'phone',schoolEmail:'email',schoolAddress:'address',
  officialPrintHeader:'printHeaderEnabled',whatsappDialCode:'countryDialCode',duplicateStudentScope:'duplicateNameScope'};
 const profileInputs={countryName:'countryId',principalName:['principalName','principalPersonRef'],deputyName:['deputyName','deputyPersonRef']};
 function merge(target,current,opened,inputs){
  for(const key of Object.keys(target)){
   if(equal(opened[key],current[key])||equal(target[key],current[key]))continue;
   const input=inputs[key]||key;
   const edited=key==='logo'||key==='schoolLogo'?logo!==undefined:
    key==='genderPolicy404'?JSON.stringify(readGenderPolicy404())!==draft.genderPolicy:
    (Array.isArray(input)?input:[input]).some(changed);
   if(edited)throw Error('تغيرت قيمة عدلتها في جهاز آخر. أعد فتح الإعدادات لمراجعة القيمة قبل حفظها.');
   if(Object.hasOwn(current,key))target[key]=current[key];else delete target[key];
  }
 }
 merge(fields,settings,draft.settings,settingsInputs);
 merge(profile,currentProfile,draft.profile,profileInputs);
 for(const [globalKey,key] of [['schoolName','name'],['schoolPhone','phone'],['schoolEmail','email'],['schoolAddress','address']]){
  if(changed(key))continue;
  const globalUpdated=!equal(draft.settings[globalKey],settings[globalKey]);
  const profileUpdated=!equal(draft.profile[key],currentProfile[key]);
  if(globalUpdated&&!profileUpdated)profile[key]=String(settings[globalKey]??'');
  if(profileUpdated&&!globalUpdated)fields[globalKey]=String(currentProfile[key]??'');
 }
}
async function confirmSettingsSaved(context){
 if(w.__schoolNativeHost){if(typeof w.SchoolOfflineData?.committed!=='function')throw Error('تأكيد الحفظ المحلي غير جاهز؛ أبقِ الإعدادات مفتوحة ثم أعد المحاولة.');if(await w.SchoolOfflineData.committed()===false)throw Error('لم يتأكد حفظ الإعدادات على الجهاز؛ أعد المحاولة.');}
 assertSettingsContext456(context);
}
async function save(tab=active,form){const active=tab;right();if((branchSettingsView()||D().settings?.officeScoped)&&tab==='usage')throw Error('سياسة استخدام النظام متاحة لمدير النظام العام فقط.');if(branchSettingsView()&&['profile','calendar'].includes(tab))throw Error('تعديل بيانات المدرسة والتقويم من حساب الإدارة العامة.');const db=D(),actor=U(),saveContext456=settingsContext456(db,actor);let s=db.settings;const previousSettings={...s},previousProfile={...s.schoolProfile,...db.v12?.schoolProfile},previousGrade=db.v12?.gradeConfig,previousCalendar=db.v12?.schoolCalendar,previousLessonPeriods=db.lessonPeriods,previousCalendarScope448=calendarScope448(db),previousV12Profile=db.v12?.schoolProfile,previousTerms=active==='calendar'?JSON.parse(JSON.stringify(db.terms||[])):null,previousTermStates=active==='calendar'?JSON.parse(JSON.stringify(db.termStates||[])):null,previousAcademicAuditLength=Array.isArray(db.v12?.academicStructureAudit292)?db.v12.academicStructureAudit292.length:0,val=key=>$('cfg_'+key).value.trim(),num=key=>Number(val(key));let changes={},profile,assessmentPolicyInput,calendarDraft448,capacityBefore403=null,applyCapacity403=false;const previousYearPolicies=active==='grades'?(db.years||[]).map(year=>({year,had:Object.prototype.hasOwnProperty.call(year,'gradePolicy'),policy:year.gradePolicy})):[];const currentYear=(db.years||[]).find(year=>String(year.id)===String(s.academicYearId)),previousTermIds448=currentYear?.termIds;
 if(active==='attachments'){if(!w.SchoolStudentFiles?.saveSettings)throw Error('خدمة إعدادات المرفقات غير متاحة.');if(await w.SchoolStudentFiles.saveSettings()===false)throw Error('تعذر حفظ إعدادات المرفقات.');await confirmSettingsSaved(saveContext456);w.SchoolPortal.notify('تم حفظ سياسة المرفقات والملفات.');return finishSaved(active);}
 if(active==='attendance'){if(typeof w.SchoolAttendance?.saveSettings!=='function')throw Error('خدمة إعدادات التحضير غير متاحة.');w.SchoolAttendance.saveSettings();if(typeof w.saveDb!=='function'||w.saveDb('حفظ إعدادات التحضير')===false)throw Error('تعذر حفظ إعدادات التحضير على الجهاز.');await confirmSettingsSaved(saveContext456);w.SchoolPortal.notify('تم حفظ سياسة التحضير ودرجاته.');return finishSaved(active);}
 if(active==='floors'){if(typeof w.SchoolFloorSupervisors?.saveSettings!=='function')throw Error('خدمة حفظ مشرفي الأدوار غير متاحة.');const savedFloor=await w.SchoolFloorSupervisors.saveSettings();if(savedFloor===false)throw Error('تعذر حفظ مشرفي الأدوار.');await confirmSettingsSaved(saveContext456);w.SchoolFloorSupervisors.finishSettingsSave?.(savedFloor);w.SchoolPortal.notify('تم حفظ مشرفي الأدوار.');return finishSaved(active);}
 if(active==='usage'){
  const mode=form?.querySelector('[name=usagePolicy617]:checked')?.value;if(!['integrated','financial-administrative'].includes(mode))throw Error('اختر سياسة استخدام صحيحة.');if(mode===s.usagePolicy617)throw Error('سياسة استخدام النظام محفوظة بهذا الاختيار. اختر سياسة أخرى لتسجيل تغيير.');
  changes={usagePolicy617:mode};
 }else if(active==='profile'){
  const name=val('name');if(!name)throw Error('اسم المدرسة مطلوب.');try{new Intl.DateTimeFormat('en',{timeZone:val('timezone')});}catch(_){throw Error('المنطقة الزمنية غير صالحة.');}
  const dial=val('countryDialCode').replace(/^\+/,'');if(!/^\d{1,4}$/.test(dial))throw Error('مفتاح الدولة غير صالح.');
  const email=val('email'),portalEmail=val('portalEmail'),website=val('website'),language=val('defaultLanguage'),dateFormat=val('dateFormat');
  const validEmail=value=>!value||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);if(!validEmail(email)||!validEmail(portalEmail))throw Error('تحقق من صيغة البريد الإلكتروني للمدرسة أو البوابة.');
  if(website&&!/^https?:\/\/[^\s]+$/i.test(website))throw Error('الموقع الإلكتروني يجب أن يبدأ بـ http:// أو https://.');
  if(!['ar','en'].includes(language))throw Error('اللغة الافتراضية غير صالحة.');if(!['yyyy-MM-dd','dd/MM/yyyy','dd-MM-yyyy','yyyy/MM/dd'].includes(dateFormat))throw Error('تنسيق التاريخ غير صالح.');
  changes={printHeaderText:val('printHeaderText'),printHeaderEnabled:$('cfg_printHeaderEnabled').checked,officialPrintHeader:$('cfg_printHeaderEnabled').checked,printFooterText:val('printFooterText'),printFooterEnabled:$('cfg_printFooterEnabled').checked,schoolName:name,schoolNameEn:val('nameEn'),schoolPhone:val('phone'),schoolEmail:email,schoolAddress:val('address'),schoolType:val('schoolType'),countryDialCode:dial,whatsappDialCode:dial,duplicateNameScope:val('duplicateNameScope'),duplicateStudentScope:val('duplicateNameScope'),timezone:val('timezone'),defaultLanguage:language,dateFormat,absenceNotify:$('cfg_absenceNotify').checked,lowGradeNotify:$('cfg_lowGradeNotify').checked};
  profile=Object.assign({},s.schoolProfile,db.v12?.schoolProfile,{name,phone:val('phone'),email,website,address:val('address'),portalPhone:val('portalPhone'),portalEmail,portalAddress:val('portalAddress'),portalContactNote:val('portalContactNote'),header:val('header'),printHeaderRight:$('cfg_printHeaderRight')?.value.trim()??previousProfile.printHeaderRight??'',printHeaderLeft:$('cfg_printHeaderLeft')?.value.trim()??previousProfile.printHeaderLeft??'',configured:true,schoolType:({'حكومية':'government','أهلية':'private','مجتمعية':'community'})[val('schoolType')],educationGender:val('educationGender'),educationLayout306:val('educationLayout306'),genderPolicy404:readGenderPolicy404()});const headerLayout709=readHeaderLayout709();if(headerLayout709!==undefined)profile.printHeaderLayout709=headerLayout709;profile=w.SchoolGenderClasses257.validateProfile(db,profile);
  [...profileExtras.map(x=>x[0]),'countryId','governorateId','directorateId','uzlaId'].forEach(key=>profile[key]=val(key));for(const [refKey,nameKey] of [['principalPersonRef','principalName'],['deputyPersonRef','deputyName']]){const ref=val(refKey);const person=schoolPeople().find(x=>x.ref===ref);if(ref&&!person)throw Error('الموظف أو المعلم المحدد لمنصب '+(nameKey==='principalName'?'مدير المدرسة':'وكيل المدرسة')+' غير متاح.');profile[refKey]=ref;if(person)profile[nameKey]=person.name;}profile.countryName=profile.countryId?String((db.countries||[]).find(x=>String(x.id)===String(profile.countryId))?.name||(String(previousProfile.countryId||'')===String(profile.countryId)?previousProfile.countryName||'':'')):'';const draft=profileDrafts.get(form),logo=draft?.picker?.read();
  if(draft)assertSettingsContext456(draft.context);
  if(logo!==undefined){profile.logo=logo;changes.logo=logo;changes.schoolLogo=logo;}
  if(draft){
   if(logo===undefined&&JSON.stringify(profileControls(form))===JSON.stringify(draft.controls)&&JSON.stringify(readGenderPolicy404())===draft.genderPolicy)
    throw Error('لم تتغير بيانات المدرسة. عدّل الحقل المطلوب قبل الحفظ.');
   mergeProfileDraft(form,draft,changes,profile,s,previousProfile,logo);
  }
 }else if(active==='admission'){
 admissionChecks.forEach(([key])=>changes[key]=$('cfg_'+key).checked);changes.classCapacity=num('classCapacity');changes.accountPasswordPrefix=val('accountPasswordPrefix');changes.loginOtpEnabled=$('cfg_loginOtpEnabled').checked;changes.phoneVerificationEnabled=$('cfg_phoneVerificationEnabled').checked;changes.phoneVerificationMethod=val('phoneVerificationMethod')||'whatsapp';if(!['whatsapp','sms','both'].includes(changes.phoneVerificationMethod))throw Error('طريقة التحقق من الهاتف غير صالحة.');if(!/^[A-Za-z0-9]{2,20}$/.test(changes.accountPasswordPrefix)||!Number.isInteger(changes.classCapacity)||changes.classCapacity<0||changes.classCapacity>1000)throw Error('تحقق من سعة الفصل وبداية كلمة المرور.');
 if($('cfg_applyCapacity403')?.checked&&changes.classCapacity>0){w.SchoolAcademicStructure292Core.previewSchoolCapacity403(db,U(),changes.classCapacity);applyCapacity403=true;changes.registrationCapacitySource403='class';capacityBefore403={classes:db.classes,gradeLevels292:db.gradeLevels292,academicStages292:db.academicStages292,audit:db.v12?.academicStructureAudit292,ledger:db.v12?.operationLedger};}
 }else if(active==='grades'){
 if(currentYear&&((s.closedYearIds||[]).some(id=>String(id)===String(currentYear.id))||(db.v12?.yearClosings||[]).some(x=>String(x.fromYearId)===String(currentYear.id)&&x.status==='posted')))throw Error('السنة الدراسية مقفلة؛ لا يمكن تغيير سياسة درجاتها.');
 if(!currentYear)throw Error('أنشئ السنة الدراسية وحددها قبل حفظ سياسة الدرجات.');
  const guardianVisibility=val('guardianGradeVisibility')||currentYear?.gradePolicy?.assessmentPolicy?.guardianVisibility||'monthly';if(!['monthly','term','hidden'].includes(guardianVisibility))throw Error('سياسة عرض درجات ولي الأمر غير صالحة.');
  const editor=$('cfgMonthlyComponents323'),basePolicy=w.SchoolGradePolicyCore.normalize(currentYear.gradePolicy?.assessmentPolicy||w.SchoolGradePolicyCore.defaults()),componentDraft=editor?w.SchoolGradeComponentSettings323.read(editor,basePolicy):null;
  if(componentDraft){for(const [key,field]of Object.entries({practicalMax:'practical',assignmentsMax:'assignments',oralMax:'oral',attendanceMax:'attendanceScore'}))changes[key]=componentDraft.monthlyComponents.find(x=>x.active!==false&&x.key===field)?.max??0;}
  [...(editor?[]:monthlyGrades),...termGrades,...thresholds].forEach(([key])=>{const n=num(key);if(!Number.isFinite(n)||n<0||n>(termGrades.some(([termKey])=>termKey===key)?1000:100))throw Error('تحقق من حدود الدرجات.');changes[key]=n;});changes.monthlyPeriods=num('monthlyPeriods');if(!Number.isInteger(changes.monthlyPeriods)||changes.monthlyPeriods<(editor?1:2)||changes.monthlyPeriods>12)throw Error('عدد السجلات الشهرية يجب أن يكون من '+(editor?'1':'2')+' إلى12.');
  if(!editor&&monthlyGrades.reduce((sum,[key])=>sum+changes[key],0)!==100)throw Error('يجب أن يكون مجموع عناصر السجل الشهري 100.');const termTotal326=num('termTotal326'),assessmentSource326=val('termAssessmentSource326');if(!Number.isFinite(termTotal326)||termTotal326<=0||termTotal326>2000||Math.abs(termGrades.reduce((sum,[key])=>sum+changes[key],0)-termTotal326)>.00001)throw Error('يجب أن يساوي حد المحصلة مع حد الاختبار الدرجة الكبرى لنتيجة الفصل.');if(!['approved-monthly-average','manual'].includes(assessmentSource326))throw Error('حدد طريقة المحصلة.');
  Object.assign(changes,{monitoringMax:changes.practicalMax,homeworkMax:changes.assignmentsMax,monthlyTestMax:changes.oralMax,termExamMax:changes.finalExamMax,activitiesMax:0});
  changes.homeworkScoringMode=$('cfg_homeworkScoringMode')?.value||s.homeworkScoringMode||'manual';changes.homeworkPointsPerSubmission=$('cfg_homeworkPointsPerSubmission')?num('homeworkPointsPerSubmission'):Number(s.homeworkPointsPerSubmission??1);if(!['manual','on_receipt'].includes(changes.homeworkScoringMode)||!Number.isFinite(changes.homeworkPointsPerSubmission)||changes.homeworkPointsPerSubmission<0||(changes.homeworkScoringMode==='on_receipt'&&changes.homeworkPointsPerSubmission>changes.assignmentsMax))throw Error('حدد سياسة الواجب ودرجة تلقائية لا تتجاوز حد الواجبات الشهري.');if(changes.gradeGood<changes.passMark||changes.gradeVeryGood<changes.gradeGood||changes.gradeExcellent<changes.gradeVeryGood)throw Error('رتّب حدود النجاح والتقديرات تصاعدياً.');
  const responsibilities={};for(const [key,target]of [['gradeEntryResponsibleId','entryUserId'],['gradeReviewerId','reviewUserId'],['gradeApproverId','approvalUserId']]){const id=val(key);if(id&&!(db.users||[]).some(u=>String(u.id)===String(id)&&u.active!==false))throw Error('المسؤول المختار غير موجود أو حسابه غير فعال.');changes[key]=id;responsibilities[target]=id;}
  assessmentPolicyInput={version:Math.max(Number(basePolicy.version)||3,termTotal326===50&&assessmentSource326==='approved-monthly-average'?3:4),strictWorkflow:true,guardianVisibility,monthlyPeriods:changes.monthlyPeriods,monthlyComponents:[{key:'practical',label:'الاختبار التحريري الشهري',max:changes.practicalMax,legacyKey:'monitoring'},{key:'assignments',label:'الواجبات والأنشطة',max:changes.assignmentsMax,legacyKey:'homework'},{key:'oral',label:'الاختبار الشفوي',max:changes.oralMax,legacyKey:'monthlyTest'},{key:'attendanceScore',label:'الحضور والمواظبة',max:changes.attendanceMax}],termAssessment:{key:'assessment',label:val('termAssessmentLabel326')||'المحصلة',max:changes.termAssessmentMax,source:assessmentSource326,allowTeacherOverride:$('cfg_allowTeacherAssessmentOverride315').checked},finalExam:{key:'termExam',label:val('finalExamLabel326')||'اختبار نهاية الفصل',max:changes.finalExamMax},termTotal:termTotal326,responsibilities};
  if(componentDraft)assessmentPolicyInput={...componentDraft,...assessmentPolicyInput,monthlyComponents:componentDraft.monthlyComponents,monthlyMaximum:componentDraft.monthlyMaximum,allowCustomMonthlyMaximum:componentDraft.allowCustomMonthlyMaximum};
  if($('cfg_homeworkCalculation324')){const mode=val('homeworkCalculation324');if(mode==='legacy')delete assessmentPolicyInput.homeworkCalculation;else assessmentPolicyInput.homeworkCalculation={mode,points:changes.homeworkPointsPerSubmission};}
  w.SchoolGradePolicyCore.validate(assessmentPolicyInput);w.SchoolGradePolicyCore.assertPolicyChange(db,currentYear.id,assessmentPolicyInput);

 }else{
  ['term1Start','term1End','term2Start','term2End'].forEach(key=>changes[key]=val(key));
  if(!currentYear)throw Error('حدد سنة دراسية حالية قبل حفظ الفصلين.');if(Object.values(changes).slice(0,4).some(value=>!value))throw Error('حدد بداية ونهاية الفصلين.');if(changes.term1Start<currentYear.start||changes.term2End>currentYear.end)throw Error('تواريخ الفصلين يجب أن تقع داخل مدة السنة الدراسية الحالية.');if(changes.term1Start>changes.term1End||changes.term2Start>changes.term2End||changes.term1End>=changes.term2Start)throw Error('يجب أن تكون مدتا الفصلين مرتبتين وغير متداخلتين.');if(!w.SchoolAcademicStructure292Core?.saveTermPair)throw Error('خدمة تعريف فصلي السنة غير متاحة. أعد فتح التطبيق وحاول مجدداً.');
  calendarDraft448=calendarPlan448(db,Object.fromEntries(['dayStart','lessonsPerDay','lessonMinutes','breakAfter','breakMinutes','weeklyPeriods','maxSubjectPerDay'].map(key=>[key,val(key)])),Array.from(d.querySelectorAll('[data-cfg-day]:checked'),e=>e.dataset.cfgDay));Object.assign(changes,calendarDraft448.changes);
 }
  const refreshSettingsDraft463=()=>{
   assertSettingsContext456(saveContext456);if(db.settings===s)return;
   const live=db.settings,conflict=Object.keys(changes).find(key=>JSON.stringify(live[key])!==JSON.stringify(previousSettings[key])&&JSON.stringify(live[key])!==JSON.stringify(changes[key]));
   if(conflict)throw Error('تعارضت تعديلات الإعدادات مع تحديث وصل أثناء الحفظ. المسودة ما زالت ظاهرة؛ أعد فتح هذا القسم للتحقق من القيم وسياسة الدخول قبل إعادة المحاولة.');
   // Rebase this draft onto the refreshed settings; keep other downloaded fields.
   s=live;for(const key of Object.keys(previousSettings))delete previousSettings[key];Object.assign(previousSettings,live);
   if(applyCapacity403){w.SchoolAcademicStructure292Core.previewSchoolCapacity403(db,U(),changes.classCapacity);capacityBefore403={classes:db.classes,gradeLevels292:db.gradeLevels292,academicStages292:db.academicStages292,audit:db.v12?.academicStructureAudit292,ledger:db.v12?.operationLedger};}
  };
  if(active==='admission'&&!applyCapacity403&&Object.entries(changes).every(([key,value])=>s[key]===value))
   throw Error('إعدادات التسجيل محفوظة بهذه القيم. عدّل أحد الحقول قبل الحفظ.');
  let remoteLoginChange=null;if(active==='admission'&&changes.loginOtpEnabled!==(previousSettings.loginOtpEnabled!==false))remoteLoginChange=await saveLoginSecurity(changes.loginOtpEnabled,refreshSettingsDraft463);
  refreshSettingsDraft463();
  db.v12=db.v12||{};const globalChanges=active==='grades'?Object.fromEntries(Object.entries(changes).filter(([key])=>!['monitoringMax','homeworkMax','monthlyTestMax','attendanceMax','termExamMax','activitiesMax',...policyKeys].includes(key))):changes;Object.assign(s,globalChanges);if(active==='grades'&&currentYear){currentYear.gradePolicy=Object.assign({},currentYear.gradePolicy,Object.fromEntries(policyKeys.map(key=>[key,changes[key]])));w.SchoolGradePolicyCore.install(db,currentYear.id,assessmentPolicyInput);}if(profile){s.schoolProfile=Object.assign({},profile);db.v12.schoolProfile=Object.assign({},profile);s.firstRunSetupRequired=false;}
 if(active==='grades')db.v12.gradeConfig={version:assessmentPolicyInput.version,guardianVisibility:assessmentPolicyInput.guardianVisibility,monthlyPeriods:assessmentPolicyInput.monthlyPeriods,monthlyComponents:assessmentPolicyInput.monthlyComponents,termAssessment:assessmentPolicyInput.termAssessment,finalExam:assessmentPolicyInput.finalExam,total:assessmentPolicyInput.termTotal,responsibleUsers:assessmentPolicyInput.responsibilities};
 if(active==='calendar'){db.v12.schoolCalendar=calendarDraft448.calendar;db.lessonPeriods=calendarDraft448.periods;}
 const genderKeys520=['classes','gradeLevels292','academicStages292','subjects','classSubjects','classCurricula','staffYears'];
 const genderBefore520=active==='profile'?{definitions:Object.fromEntries(genderKeys520.map(k=>[k,db[k]])),audit:db.v12.academicStructureAudit292,ledger:db.v12.operationLedger}:null;
 let genderPrepared520=null;
 const ledgerBefore=Array.isArray(db.v12.operationLedger)?db.v12.operationLedger.length:0;
 try{
 if(active==='calendar')w.SchoolAcademicStructure292Core.saveTermPair(db,U(),{yearId:currentYear.id,firstStart:changes.term1Start,firstEnd:changes.term1End,secondStart:changes.term2Start,secondEnd:changes.term2End});
 if(active==='profile')genderPrepared520=w.SchoolAcademicStructure292Core.prepareGenderSections520(db,U());
 recordSettingsChange(db,active,previousSettings,previousProfile,changes,profile,previousYearPolicies.find(x=>x.year===currentYear)?.policy,currentYear?.gradePolicy);
  if(applyCapacity403)w.SchoolAcademicStructure292Core.applySchoolCapacity403(db,U(),changes.classCapacity);
  const previousCalendarWrite764=calendarWrite764;
  calendarWrite764=active==='calendar'?db:null;
  try{
    if(typeof w.saveDb!=='function'||w.saveDb('حفظ إعدادات المدرسة — '+active)===false)throw Error('تعذر حفظ الإعدادات على الجهاز. تحقق من مساحة التخزين ثم حاول مجدداً.');
  }finally{calendarWrite764=previousCalendarWrite764;}
 }catch(error){
  const rejectedCalendarAudits448=new Set(active==='calendar'?(db.v12.academicStructureAudit292||[]).slice(previousAcademicAuditLength).map(row=>String(row.id)):[]),rejectedCalendarLedgers448=new Set(active==='calendar'?(db.v12.operationLedger||[]).slice(ledgerBefore).map(row=>String(row.id)):[]);
  Object.keys(s).forEach(key=>delete s[key]);Object.assign(s,previousSettings);
  for(const [key,value] of active==='profile'?[['schoolProfile',previousV12Profile]]:active==='grades'?[['gradeConfig',previousGrade]]:active==='calendar'?[['schoolCalendar',previousCalendar]]:[]){if(value===undefined)delete db.v12[key];else db.v12[key]=value;}
  if(active==='calendar'){if(previousLessonPeriods===undefined)delete db.lessonPeriods;else db.lessonPeriods=previousLessonPeriods;if(currentYear){if(previousTermIds448===undefined)delete currentYear.termIds;else currentYear.termIds=previousTermIds448;}}
  for(const old of previousYearPolicies){if(old.had)old.year.gradePolicy=old.policy;else delete old.year.gradePolicy;}
  if(previousTerms){db.terms=previousTerms;db.termStates=previousTermStates;if(Array.isArray(db.v12.academicStructureAudit292))db.v12.academicStructureAudit292.splice(previousAcademicAuditLength);}
  db.v12.operationLedger?.splice(ledgerBefore);
  if(genderBefore520){for(const key of genderKeys520){if(genderBefore520.definitions[key]===undefined)delete db[key];else db[key]=genderBefore520.definitions[key];}if(genderBefore520.audit===undefined)delete db.v12.academicStructureAudit292;else db.v12.academicStructureAudit292=genderBefore520.audit;if(genderBefore520.ledger===undefined)delete db.v12.operationLedger;else db.v12.operationLedger=genderBefore520.ledger;}
  if(capacityBefore403){capacityBefore403.ledger?.splice(ledgerBefore);for(const key of ['classes','gradeLevels292','academicStages292']){if(capacityBefore403[key]===undefined)delete db[key];else db[key]=capacityBefore403[key];}if(capacityBefore403.audit===undefined)delete db.v12.academicStructureAudit292;else db.v12.academicStructureAudit292=capacityBefore403.audit;if(capacityBefore403.ledger===undefined)delete db.v12.operationLedger;else db.v12.operationLedger=capacityBefore403.ledger;}
  // A failed native save can replace db; undo only this transaction in its
  // original school/year, preserving other fields on the restored root.
  if(active==='calendar'&&D()&&D()!==db&&calendarScope448(D())===previousCalendarScope448){
   const current=D(),currentSettings=current.settings||(current.settings={}),restore=(target,key,before)=>{if(Object.prototype.hasOwnProperty.call(before,key))target[key]=before[key];else delete target[key];};
   for(const key of Object.keys(changes))restore(currentSettings,key,previousSettings);
   current.v12=current.v12||{};
   if(previousLessonPeriods===undefined)delete current.lessonPeriods;else current.lessonPeriods=previousLessonPeriods;
   const calendar=current.v12.schoolCalendar||(current.v12.schoolCalendar={});
   for(const key of ['weekDays','dayStart','lessonsPerDay','lessonMinutes','breakAfter','breakMinutes'])restore(calendar,key,previousCalendar||{});
   if(previousCalendar===undefined&&!Object.keys(calendar).length)delete current.v12.schoolCalendar;
   const inYear=row=>String(row.yearId||row.academicYearId||'')===String(currentYear?.id);
   const undoRows=(key,before)=>{const prior=new Map((before||[]).filter(inYear).map(row=>[String(row.id),row]));current[key]=(current[key]||[]).filter(row=>!inYear(row)||prior.has(String(row.id))).map(row=>{if(!inYear(row))return row;const old=prior.get(String(row.id));prior.delete(String(row.id));return old;}).concat([...prior.values()]);};
   undoRows('terms',previousTerms);undoRows('termStates',previousTermStates);
   if(Array.isArray(current.v12.academicStructureAudit292))current.v12.academicStructureAudit292=current.v12.academicStructureAudit292.filter(row=>!rejectedCalendarAudits448.has(String(row.id)));
   if(Array.isArray(current.v12.operationLedger))current.v12.operationLedger=current.v12.operationLedger.filter(row=>!rejectedCalendarLedgers448.has(String(row.id)));
   const year=(current.years||[]).find(row=>String(row.id)===String(currentYear?.id));
   if(year){if(previousTermIds448===undefined)delete year.termIds;else year.termIds=previousTermIds448;}
  }
  if(remoteLoginChange?.changed){assertSettingsContext456(saveContext456);try{await w.v1392SyncRequest('security_settings',{loginOtpEnabled:remoteLoginChange.before});assertSettingsContext456(saveContext456);}catch(_){throw Error('فشل الحفظ المحلي وفشل التراجع عن تغيير سياسة الدخول على الخادم. راجع إعداد الخادم قبل متابعة تسجيل الدخول.');}}
  throw error;
 }
 await confirmSettingsSaved(saveContext456);
 if(remoteLoginChange?.changed){const status=$('cfg_loginOtpRemoteStatus');if(status)status.textContent=changes.loginOtpEnabled?'تم تفعيل التحقق عند أول دخول.':'تم إيقاف التحقق؛ الحسابات العادية ستُربط بأول جهاز.';}
 if(active==='profile'){d.documentElement?.setAttribute?.('lang',changes.defaultLanguage);d.documentElement?.setAttribute?.('data-date-format',changes.dateFormat);}
 if(active==='profile'&&form){
  const draft=profileDrafts.get(form);
  if(draft){
   draft.settings={...db.settings};draft.profile={...draft.settings.schoolProfile,...db.v12?.schoolProfile};
   draft.controls=profileControls(form);draft.genderPolicy=JSON.stringify(readGenderPolicy404());
  }
 }
 w.refreshHeader?.();w.SchoolLogin?.refresh();w.SchoolPortal.notify(genderPrepared520?.addedClasses?'تم حفظ التغييرات وتجهيز '+genderPrepared520.addedClasses+' شعبة للبنين والبنات.':'تم حفظ التغييرات.');finishSaved(active);
}
d.addEventListener('change',e=>{if(['cfg_educationGender','cfg_educationLayout306'].includes(e.target?.id)&&$('cfg_educationGender')?.value==='mixed'&&$('cfg_educationLayout306')?.value==='classes'){const box=$('cfg_autoCreateSections404');if(box)box.checked=true;}});
d.addEventListener('click',e=>{const b=e.target.closest('[data-cfg]');if(b){e.preventDefault();show(b.dataset.cfg);}});
function mount(host,key){if(key==='terms')key='calendar';right();if(!host||!settingsSections.some(x=>x[0]===key))throw Error('قسم الإعدادات غير متاح.');let panel=d.querySelector('[data-cfg-section="'+key+'"]');if(!panel){panel=d.createElement('details');panel.className='settings-fold cfg-inline373';panel.dataset.cfgSection=key;panel.innerHTML='<summary><span>'+settingsSections.find(x=>x[0]===key)[1]+'</span></summary><div class="settings-fold-body" data-cfg-body></div>';}host.append(panel);panel.open=true;renderSection(panel);return panel;}
w.SchoolSettings={show,mount,writingCalendar764,admissionError,admissionClass403,applyAdmission404,handles:r=>r==='schoolSettings'&&w.SchoolWorkspaceCore.admin(U())};
})(window,document);
