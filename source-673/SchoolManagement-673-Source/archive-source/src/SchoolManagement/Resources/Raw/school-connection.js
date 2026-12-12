/* Optional public first-link setup; ordinary login keeps account credentials and a short school code. */
(function(w,d){'use strict';const C=w.SchoolConnectionCore;const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let pairing=false,unconfirmed=false,rejectedFirst508=null;
function cfg(){const s=w.db?.settings||{},v=s.syncV6||{},t=w.db?.v12?.tenant||{};return{endpoint:s.syncUrl||s.syncApiUrl||v.endpoint||t.endpoint||'',schoolId:(t.registered?(s.schoolCode||t.schoolId):'')||(s.workspaceOfficialAuthenticated?s.schoolCode:'')||s.schoolConnectionSchoolId||''};}
async function prepareUsername(value){
 const info=C.parse(value);if(!info)return value;
 const data=w.db,epoch=w.__workspaceEpoch,generation=w.__schoolUiGeneration313,schoolInput=d.getElementById('spLoginSchoolCode'),usernameInput=d.getElementById('spLoginUsername'),selected=schoolInput?.value,entered=usernameInput?.value;
 const session490=()=>w.db===data&&!w.currentUser&&w.__workspaceEpoch===epoch&&w.__schoolUiGeneration313===generation&&!w.SchoolEntryIsolation?.demo;
 const current490=(schoolValue=selected)=>{if(!session490()||schoolInput!==d.getElementById('spLoginSchoolCode')||usernameInput!==d.getElementById('spLoginUsername')||schoolInput?.value!==schoolValue||usernameInput?.value!==entered)throw Error('تغيّرت المدرسة أو بيانات الدخول أثناء اعتماد البطاقة؛ أعد المحاولة.');};
 if((info.h||info.hp===1)&&w.__schoolNativeHost){if(!info.u)throw Error('بطاقة الاتصال لا تتضمن اسم المستخدم؛ استخدم حقول اسم المستخدم وكلمة المرور ورمز المدرسة المختصر.');await prepareSchoolCode(value);current490(info.s);if(usernameInput)usernameInput.value=info.u;return info.u;}
 if(w.SchoolEntryIsolation?.demo)throw Error('ارجع للدخول الرسمي قبل استخدام بيانات مدرستك.');if(w.currentUser)throw Error('سجّل الخروج قبل تهيئة حساب آخر.');if(!data)throw Error('مساحة الجهاز غير جاهزة.');
 const s=data.settings||{},current=cfg(),locked=!!w.SchoolEntryIsolation?.locked(),records=['students','staff','invoices','financialVouchers','payments'].some(k=>(data[k]||[]).some(x=>x&&!x.demo&&!x.sample&&!x.seed));C.assertCompatible(info,current,locked,records);
 if(current.endpoint!==info.e||current.schoolId!==info.s){if(!w.confirm('تهيئة الدخول إلى '+(info.n||'المدرسة')+'؟\nالخدمة: '+new URL(info.e).host+'\nاسم المستخدم: '+info.u+'\nاستخدم فقط رمزاً استلمته من إدارة مدرستك. لم تُرسل كلمة المرور بعد.'))throw Error('أُلغيت تهيئة الاتصال. لم تُرسل بيانات الدخول.');}
 if(info.h){if(!w.SchoolHybrid435?.pairDescriptor)throw Error('حدّث التطبيق لدعم شبكة المدرسة.');await w.SchoolHybrid435.pairDescriptor(info);}
 current490();
 const oldSettings=data.settings,oldV12=data.v12;data.settings={...s,syncUrl:info.e,syncApiUrl:info.e,schoolConnectionSchoolId:info.s,schoolConnectionName:info.n,syncV6:{...(s.syncV6||{}),endpoint:info.e}};data.v12={...(data.v12||{}),tenant:{...(data.v12?.tenant||{}),endpoint:info.e}};
 try{if(typeof w.saveDb!=='function'||w.saveDb('حفظ عنوان مدرسة المستخدم قبل التحقق من الحساب')===false)throw Error('تعذر حفظ الاتصال على هذا الجهاز.');}catch(e){data.settings=oldSettings;data.v12=oldV12;throw e;}
 if(w.__schoolNativeHost){unconfirmed=true;if(!w.SchoolOfflineData?.committed)throw Error('تأكيد حفظ الاتصال غير جاهز؛ أعد اعتماد البطاقة قبل الدخول.');if(await w.SchoolOfflineData.committed()===false)throw Error('لم يتأكد حفظ اتصال المدرسة على الجهاز؛ أعد المحاولة قبل الدخول.');if(!session490())throw Error('تغيرت الجلسة أثناء حفظ اتصال المدرسة.');unconfirmed=false;}
 current490();if(schoolInput)schoolInput.value=info.s;if(usernameInput)usernameInput.value=info.u;const endpoint=d.getElementById('spDesktopEndpoint');if(endpoint)endpoint.value=info.e;return info.u;
}

async function prepareHostedSchool489(info,text){
 if(pairing||w.currentUser||w.SchoolEntryIsolation?.demo)throw Error('سجّل الخروج وانتظر اكتمال اتصال المدرسة.');
 if(w.__schoolNativeHosted489!==true||!w.SchoolHosted489?.acceptCard)throw Error('حدّث التطبيق لدعم المدرسة على استضافتها المستقلة.');
 const data=w.db,epoch=w.__workspaceEpoch,generation=w.__schoolUiGeneration313,field=d.getElementById('spLoginSchoolCode'),selected=field?.value;
 pairing=true;try{const verified=await w.SchoolHosted489.acceptCard(text);if(w.db!==data||w.__workspaceEpoch!==epoch||w.__schoolUiGeneration313!==generation||w.currentUser||field!==d.getElementById('spLoginSchoolCode')||field?.value!==selected)throw Error('تغيّرت المدرسة أثناء اعتماد البطاقة.');if(verified.schoolId!==info.s||verified.endpoint!==info.e)throw Error('نتيجة الاستضافة لا تطابق البطاقة.');if(field)field.value=info.s;return info.s;}finally{pairing=false;}
}

async function prepareSchoolCode(value){
 const text=String(value||'').trim(),info=C.parse(text);if(!info)return w.SchoolSyncProfileCore.schoolCode(text);
 if(info.hp===1)return prepareHostedSchool489(info,text);
 if(!info.h){
  const username=d.getElementById('spLoginUsername'),entered=username?.value;
  await prepareUsername(text);
  if(username===d.getElementById('spLoginUsername')&&username)username.value=entered;
  return info.s;
 }
 if(w.__schoolNativeHost!==true)throw Error('رمز شبكة المدرسة يحتاج تطبيق Windows أو Android؛ لم تُرسل كلمة المرور.');
 if(pairing)throw Error('يجري تجهيز اتصال المدرسة؛ انتظر اكتماله.');
 if(w.SchoolEntryIsolation?.demo||w.currentUser)throw Error('سجّل الخروج من مساحة التجربة أو الحساب الحالي قبل استخدام رمز المدرسة.');
 const data=w.db,actor=w.currentUser,epoch=w.__workspaceEpoch,generation=w.__schoolUiGeneration313,schoolField=d.getElementById('spLoginSchoolCode'),selected=schoolField?.value,current=cfg();
 if(!data)throw Error('مساحة الجهاز غير جاهزة.');
 const state=data.settings||{},pending=!!state.setupRegistration323||!!state.setupRegistrationReceipt||!!data._localSyncAck317?.operations?.some(o=>!['Acknowledged','Skipped'].includes(o.status))||!!data._localSyncAck317?.groups?.some(g=>!g.completed);
 const records=['students','staff','invoices','financialVouchers','payments','grades','monthlyAssessments'].some(k=>(data[k]||[]).some(x=>x&&!x.demo&&!x.sample&&!x.seed));
 const bound=!!data.v12?.tenant?.registered||!!state.workspaceOfficialAuthenticated||!!state.offlineAccount?.username;
 const isolatedSchool489=w.__schoolNativeMultiSchool489===true&&!!current.schoolId&&current.schoolId!==info.s&&typeof w.SchoolWorkspaceEntry?.loginSchool489==='function';
 const isolatedParent488=isolatedSchool489||!w.__schoolDesktopHost&&!!current.schoolId&&current.schoolId!==info.s&&typeof w.SchoolWorkspaceEntry?.loginParentSchool==='function';
 // Only target trust is prepared here. Its parent account and isolated cache are verified at login.
 if(!isolatedParent488)C.assertCompatible(info,current,!!w.SchoolEntryIsolation?.locked()||bound||pending,records);
 const same=()=>data===w.db&&actor===w.currentUser&&epoch===w.__workspaceEpoch&&!w.SchoolEntryIsolation?.demo;
 const writes=[];let queued=false,changed=false;
 const set=(parent,key,value,container=false)=>{if(parent[key]===value)return;writes.push({parent,key,had:Object.prototype.hasOwnProperty.call(parent,key),before:parent[key],after:value,container});parent[key]=value;changed=true;};
 const object=(parent,key)=>{if(!parent[key]||typeof parent[key]!=='object'||Array.isArray(parent[key]))set(parent,key,{},true);return parent[key];};
 const undo=()=>{for(const item of writes.slice().reverse()){if(item.parent[item.key]!==item.after||item.container&&Object.keys(item.after).length)continue;if(item.had)item.parent[item.key]=item.before;else delete item.parent[item.key];}};
 pairing=true;
 try{
  if(!w.SchoolHybrid435?.acceptLoginCard462)throw Error('خدمة التحقق من رمز المدرسة غير جاهزة؛ حدّث التطبيق.');
  const verified=await w.SchoolHybrid435.acceptLoginCard462(text,{isolatedParent:!isolatedSchool489&&isolatedParent488,isolatedSchool489});
  if(!same()||w.__schoolUiGeneration313!==generation||schoolField!==d.getElementById('spLoginSchoolCode')||schoolField?.value!==selected)throw Error('تغيّرت المدرسة أو بيانات الدخول أثناء فحص الرمز؛ أعد المحاولة.');
  if(verified?.schoolId!==info.s||verified?.endpoint!==info.e)throw Error('الرمز المتحقق لا يطابق المدرسة المطلوبة.');
  if(isolatedParent488){if(schoolField)schoolField.value=info.s;return info.s;}
  const settings=object(data,'settings'),v12=object(data,'v12'),sync=object(settings,'syncV6'),tenant=object(v12,'tenant');
  set(settings,'syncUrl',info.e);set(settings,'syncApiUrl',info.e);set(settings,'schoolConnectionSchoolId',info.s);set(settings,'schoolConnectionName',info.n);set(sync,'endpoint',info.e);set(tenant,'endpoint',info.e);
  if(changed){if(typeof w.saveDb!=='function'||w.saveDb('حفظ رمز اتصال المدرسة المتحقق قبل الدخول')===false)throw Error('تعذر حفظ اتصال المدرسة محليًا.');queued=true;unconfirmed=true;if(!w.SchoolOfflineData?.committed)throw Error('خدمة تأكيد الحفظ غير جاهزة.');if(await w.SchoolOfflineData.committed()===false)throw Error('لم يتأكد حفظ اتصال المدرسة على الجهاز؛ أعد المحاولة قبل الدخول.');}
  if(!same()||w.__schoolUiGeneration313!==generation||schoolField!==d.getElementById('spLoginSchoolCode')||schoolField?.value!==selected)throw Error('تغيّرت جلسة الجهاز أثناء حفظ اتصال المدرسة.');
  unconfirmed=false;if(schoolField)schoolField.value=info.s;const endpoint=d.getElementById('spDesktopEndpoint');if(endpoint)endpoint.value=info.e;return info.s;
 }catch(error){
  const failure=error&&typeof error==='object'?error:Error(String(error));
  if(changed&&same()){
   undo();
   if(queued){try{if(typeof w.saveDb!=='function'||w.saveDb('إرجاع حقول الاتصال بعد تعذر حفظ رمز المدرسة')===false)throw Error('تعذر حفظ الرجوع');if(!w.SchoolOfflineData?.committed)throw Error('خدمة الحفظ غير جاهزة');if(await w.SchoolOfflineData.committed()===false)throw Error('لم يتأكد حفظ اتصال المدرسة على الجهاز؛ أعد المحاولة قبل الدخول.');unconfirmed=false;}
    catch(rollback){unconfirmed=true;failure.message=(failure.message||'تعذر حفظ اتصال المدرسة')+' لم يتأكد حفظ الرجوع؛ أغلق التطبيق وافتحه قبل محاولة الدخول.';failure.rollbackFailed462=true;}}
  }else if(!queued)unconfirmed=false;
  throw failure;
 }finally{pairing=false;}
}
function schoolCode462(){const c=cfg(),s=w.db?.settings||{},tenant=w.db?.v12?.tenant?.schoolId,id=String(c.schoolId||s.schoolCode||tenant||'').trim();if(!/^[A-Za-z0-9_-]{1,100}$/.test(id)||[s.schoolCode,tenant].filter(Boolean).some(value=>String(value).trim()!==id))throw Error('رمز المدرسة المختصر لا يطابق مساحة المدرسة الحالية. راجع إعدادات الربط.');return id;}

function forAccount(account){
 w.SchoolSchoolSetup?.requirePublishedAccount(account);
 const c=cfg(),school=schoolCode462(),settings=w.db?.settings||{};
 if(!String(account?.username||'').trim()||account.active===false||account.deletedAt||
    ['disabled','deleted','blocked'].includes(String(account.accountStatus||'').trim().toLowerCase())||
    Date.parse(String(account.blockedUntil||''))>Date.now())throw Error('الحساب موقوف أو غير متاح لمشاركة بيانات الدخول.');
 if(account.schoolId&&String(account.schoolId).trim()!==school)throw Error('الحساب غير متاح أو يخص مدرسة أخرى.');
 const hybrid=w.SchoolHybrid435?.profile(school),hosted=w.SchoolHosted489?.profile(school);
 if(hosted&&(hosted.schoolId!==school||hosted.endpoint!==c.endpoint))throw Error('اتصال الاستضافة لا يطابق المدرسة الحالية؛ راجع إعدادات الربط.');
 return C.create({endpoint:c.endpoint,schoolId:school,schoolName:settings.schoolName,username:account.username,hybrid,hostedPrimary489:!hybrid&&!!hosted});
}
function message(account,password){
 const connectionCode=forAccount(account),school=schoolCode462();if(account?.schoolId&&String(account.schoolId).trim()!==school)throw Error('الحساب يخص مدرسة أخرى؛ افتحه من مدرسته الصحيحة.');if(account?.active===false||account?.deletedAt)throw Error('الحساب موقوف أو محذوف.');
 return (w.db.settings.schoolName||'إدارة المدرسة')+'\nالاسم: '+(account.name||account.fullName||account.username)+'\nمعرّف المدرسة: '+school+'\nاسم المستخدم: '+account.username+'\nرمز اتصال المدرسة الكامل (SCH1): '+connectionCode+'\nكلمة المرور المؤقتة: '+password+'\n\nفي الدخول الأول الصق رمز SCH1 الكامل في حقل رمز المدرسة؛ سيتحقق التطبيق من اتصال الاستضافة، ثم استخدم اسم المستخدم وكلمة المرور. تنبيه أول مرة: غيّر كلمة المرور المؤقتة عندما يطلب التطبيق ذلك. بيانات الدخول شخصية؛ سلّمها لصاحب الحساب فقط.';
}
function card(account){w.SchoolSchoolSetup?.requirePublishedAccount(account);const connectionCode=forAccount(account);d.getElementById('schoolConnectionCard')?.remove();const box=d.createElement('div');box.id='schoolConnectionCard';box.className='rs-mask';box.dir='rtl';box.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="scTitle"><header><h2 id="scTitle">بيانات الدخول إلى المدرسة</h2><button type="button" data-sc-close>إغلاق</button></header><div class="rs-body"><p>المدرسة: '+esc(w.db.settings.schoolName)+'</p><p>اسم المستخدم: <b dir="ltr">'+esc(account.username)+'</b></p><p>معرّف المدرسة: <b dir="ltr">'+esc(schoolCode462())+'</b></p><label for="scSchool490">رمز اتصال المدرسة الكامل (SCH1)</label><textarea id="scSchool490" dir="ltr" readonly rows="5" style="width:100%;overflow-wrap:anywhere">'+esc(connectionCode)+'</textarea><button type="button" data-sc-copy-school490>نسخ رمز اتصال المدرسة الكامل</button><p>أول مرة: الصق رمز SCH1 الكامل في حقل رمز المدرسة، ثم أدخل اسم المستخدم وكلمة المرور. يُتحقق من هوية الاستضافة قبل إرسال كلمة المرور.</p><p id="scCopyStatus" role="status">تُجهّز كلمة المرور من إدارة الحسابات. لا تشارك كلمة المرور.</p></div></section>';d.body.appendChild(box);box.querySelector('[data-sc-close]').focus();}
function selectedSchool508(){return w.SchoolSyncProfileCore?.schoolCode(d.getElementById('spLoginSchoolCode')?.value||'')||'';}
function knownRoute508(school){
 const c=cfg();if(c.endpoint&&(!school||c.schoolId===school))return true;
 if(!school)return false;
 try{return !!(w.SchoolHosted489?.profile?.(school)||w.SchoolHybrid435?.profile?.(school));}catch{return false;}
}
function firstLinkContext508(){return{box:d.getElementById('schoolFirstLink440'),school:selectedSchool508(),data:w.db,epoch:w.__workspaceEpoch,generation:w.__schoolUiGeneration313};}
function firstLinkCurrent508(context){return !!context&&context.box===d.getElementById('schoolFirstLink440')&&context.school===selectedSchool508()&&context.data===w.db&&context.epoch===w.__workspaceEpoch&&context.generation===w.__schoolUiGeneration313&&!w.currentUser&&!w.SchoolEntryIsolation?.demo&&w.__schoolNativeHost===true;}
function retainFirstLinkError508(context,proofReceived){if(proofReceived&&context.box&&firstLinkCurrent508(context)&&knownRoute508(context.school))rejectedFirst508=context;}
let advancedConnection509=null;
function sameAdvanced509(){return !!advancedConnection509&&advancedConnection509.school===selectedSchool508()&&advancedConnection509.data===w.db&&advancedConnection509.epoch===w.__workspaceEpoch&&advancedConnection509.generation===w.__schoolUiGeneration313;}
function openConnectionSetup509(){
 if(pairing||w.currentUser||w.SchoolEntryIsolation?.demo||w.__schoolNativeHost!==true||w.SchoolLogin?.isBusy?.())return false;
 advancedConnection509={school:selectedSchool508(),data:w.db,epoch:w.__workspaceEpoch,generation:w.__schoolUiGeneration313};
 showPairing();const box=d.getElementById('schoolFirstLink440');if(box){box.open=true;box.querySelector('#schoolHostedEndpoint490')?.focus();return true;}return false;
}
function closeConnectionSetup509(){if(pairing)return false;advancedConnection509=null;rejectedFirst508=null;d.getElementById('schoolFirstLink440')?.remove();showPairing();d.querySelector?.('[data-school-connection-setup509]')?.focus();return true;}
function showPairing(){
 let previous=d.getElementById('schoolFirstLink440');const school=selectedSchool508();
 if(pairing)return !!previous;
 if(advancedConnection509&&!sameAdvanced509()){advancedConnection509=null;previous?.remove();previous=null;}
 if(rejectedFirst508&&!firstLinkCurrent508(rejectedFirst508)){if(previous===rejectedFirst508.box){previous.remove();previous=null;}rejectedFirst508=null;}
 if(w.currentUser||w.SchoolEntryIsolation?.demo||w.__schoolNativeHost!==true){previous?.remove();d.getElementById('schoolConnectionHelp509')?.remove();advancedConnection509=null;return false;}
 // A completed native proof can retain its original public route before the
 // outer input guard rejects an edit. Keep that same-session error visible.
 if(knownRoute508(school)){d.getElementById('schoolConnectionHelp509')?.remove();if(previous?.dataset.linked508===school||firstLinkCurrent508(rejectedFirst508))return true;previous?.remove();return false;}
 const form=d.getElementById('spLoginForm');if(!form)return false;
 let help=d.getElementById('schoolConnectionHelp509');if(!help){help=d.createElement('aside');help.id='schoolConnectionHelp509';help.className='school-connection-help509';help.dir='rtl';help.innerHTML='<p>الدخول المعتاد باسم المستخدم وكلمة المرور ورمز المدرسة فقط. إذا لم يجد الجهاز المدرسة في الدليل، يمكن ربط استضافتها مرة واحدة بعد التحقق من رمزها، أو تطلب من الإدارة نشر عنوانها في دليل المدارس المعتمد.</p><button type="button" class="btn outline" data-school-connection-setup509>ربط استضافة المدرسة على هذا الجهاز مرة واحدة</button>';(d.getElementById('spLoginHelp687')||form.parentNode||form).appendChild(help);}
 // The regular form contains the three account fields only. Public route
 // recovery is a separate, explicit administration action on this device.
 if(!sameAdvanced509())return true;
 if(previous){if(previous.dataset.linked508){previous.remove();}else return true;}
 const box=d.createElement('details');box.id='schoolFirstLink440';box.className='school-first-link508';box.dir='rtl';
 box.innerHTML='<summary>إعداد عنوان خدمة المدرسة على هذا الجهاز</summary><p>هذه الخطوة للعنوان فقط، ولا تستبدل رمز المدرسة SCH-… ولا بيانات حسابك. تُحفظ مرة واحدة إذا لم يكتشف الجهاز المدرسة عبر الشبكة أو الاتصال المعتمد.</p><label for="schoolHostedEndpoint490">عنوان HTTPS الذي جهزته إدارة المدرسة<input id="schoolHostedEndpoint490" dir="ltr" type="url" inputmode="url" autocomplete="off" spellcheck="false" maxlength="1024" placeholder="https://school.example/api/sync"></label><button type="button" data-school-hosted-link490>التحقق من العنوان وحفظه</button><p>لخادم الكمبيوتر: اتصل بشبكة المدرسة أو VPN المعتمد قبل تسجيل الدخول. يبقى رمز المدرسة في حقل الدخول كما هو.</p><p id="schoolFirstLinkStatus440" role="status" aria-live="polite">تحقق من اسم المدرسة وعنوانها عند التأكيد. تُستخدم بيانات الحساب عند تسجيل الدخول.</p><button type="button" data-school-connection-close509>العودة إلى تسجيل الدخول</button>';
 (form.parentNode||form).appendChild(box);return true;
}
function linkedFirst508(){rejectedFirst508=null;const box=d.getElementById('schoolFirstLink440');if(!box)return;box.dataset.linked508=selectedSchool508();const summary=box.querySelector('summary');if(summary)summary.textContent='تم حفظ اتصال المدرسة على هذا الجهاز';for(const field of box.querySelectorAll('input,textarea,button:not([data-school-connection-close509])'))field.disabled=true;}
async function pairLoginCard(){
 if(pairing||w.SchoolLogin?.isBusy?.())return false;
 const input=d.getElementById('schoolFirstCard440'),status=d.getElementById('schoolFirstLinkStatus440'),username=d.getElementById('spLoginUsername'),entered=username?.value,context508=firstLinkContext508();let ownsGate=false,proofReceived508=false;rejectedFirst508=null;
 try{
  if(!input)throw Error('حقل بطاقة المدرسة غير جاهز.');const original=input.value,text=String(original||'').trim(),info=C.parse(text);if(!info)throw Error('الصق بطاقة SCH1 كاملة كما أرسلتها الإدارة.');
  const selected=w.SchoolSyncProfileCore.schoolCode(d.getElementById('spLoginSchoolCode')?.value||'');if(selected&&selected!==info.s)throw Error('البطاقة تخص مدرسة مختلفة عن الرمز المكتوب؛ راجع بطاقة مدرستك.');
  if(status)status.textContent='جارٍ التحقق من اتصال المدرسة وحفظه…';
  if((info.h||info.hp===1)&&w.__schoolNativeHost){
   await prepareSchoolCode(text);proofReceived508=true;
   if(input!==d.getElementById('schoolFirstCard440')||input.value!==original||username!==d.getElementById('spLoginUsername')||username?.value!==entered)throw Error('تغيّرت بطاقة المدرسة أو اسم المستخدم أثناء التحقق؛ راجع الحقول قبل الدخول.');
   if(info.u&&username)username.value=info.u;
  }else{pairing=true;ownsGate=true;await prepareUsername(text);if(input!==d.getElementById('schoolFirstCard440')||input.value!==original)throw Error('تغيّرت بطاقة المدرسة أثناء التحقق؛ راجع الحقول قبل الدخول.');}
  if(status)status.textContent='تم حفظ اتصال المدرسة. استخدم الرمز المختصر مع اسم المستخدم وكلمة المرور لتسجيل الدخول.';input.value='';linkedFirst508();return true;
 }catch(error){retainFirstLinkError508(context508,proofReceived508);if(status)status.textContent=error.message;return false;}finally{if(ownsGate)pairing=false;}
}
async function pairHostedExisting490(){
 if(pairing||w.SchoolLogin?.isBusy?.())return false;
 const input=d.getElementById('schoolHostedEndpoint490'),field=d.getElementById('spLoginSchoolCode'),status=d.getElementById('schoolFirstLinkStatus440'),data=w.db,epoch=w.__workspaceEpoch,generation=w.__schoolUiGeneration313;
 const selected=field?.value||'',address=input?.value||'',context508=firstLinkContext508();let proofReceived508=false;pairing=true;rejectedFirst508=null;
 try{
  if(w.currentUser||w.SchoolEntryIsolation?.demo)throw Error('ارجع إلى شاشة الدخول الرسمية قبل تجهيز الاتصال.');
  const code=w.SchoolSyncProfileCore.schoolCode(selected);if(!w.SchoolSyncProfileCore.schoolValid(code))throw Error('أدخل رمز المدرسة المختصر في حقل رمز المدرسة أعلاه.');
  if(!w.SchoolHosted489?.connectExisting490)throw Error('حدّث التطبيق لدعم المدرسة على استضافتها المستقلة.');
  if(status)status.textContent='جارٍ التحقق من عنوان المدرسة ورمزها دون إرسال كلمة المرور…';
  const verified=await w.SchoolHosted489.connectExisting490(address,code);proofReceived508=true;
  if(w.db!==data||w.__workspaceEpoch!==epoch||w.__schoolUiGeneration313!==generation||w.currentUser||w.SchoolEntryIsolation?.demo||field!==d.getElementById('spLoginSchoolCode')||input!==d.getElementById('schoolHostedEndpoint490')||field?.value!==selected||input?.value!==address)throw Error('تغيّرت المدرسة أو عنوانها أثناء التحقق؛ أعد المحاولة.');
  if(verified?.schoolId!==code)throw Error('الاتصال المتحقق يخص مدرسة أخرى.');
  field.value=code;input.value='';if(status)status.textContent='تم حفظ الاتصال. أدخل اسم المستخدم وكلمة المرور والرمز المختصر لتسجيل الدخول.';linkedFirst508();return true;
 }catch(error){retainFirstLinkError508(context508,proofReceived508);if(status)status.textContent=String(error.message||error);return false;}finally{pairing=false;}
}
async function copyConnectionValue490(id,label){
 const field=d.getElementById(id),status=d.getElementById('scCopyStatus');if(!field)return false;
 try{if(typeof w.navigator?.clipboard?.writeText!=='function')throw Error('Clipboard unavailable');await w.navigator.clipboard.writeText(field.value);if(status)status.textContent='تم نسخ '+label+'.';return true;}
 catch(error){field.focus();field.select();if(status)status.textContent='تعذر النسخ التلقائي. تم تحديد '+label+'؛ استخدم أمر نسخ على جهازك.';return false;}
}
function copySchoolCode490(){return copyConnectionValue490('scSchool490','رمز اتصال المدرسة الكامل');}
function firstLoginRequired523(error){
 const code=String(error?.code||error?.details?.code||'');
 if(!['SCHOOL_CONNECTION_REQUIRED','SCHOOL_CODE_NOT_PAIRED','SCHOOL_ROUTE_NOT_FOUND','SCHOOL_DIRECTORY_UNAVAILABLE'].includes(code)||knownRoute508(selectedSchool508()))return false;
 // Keep the three-field login visible. First-use routing is an explicit action,
 // and a temporary discovery error must not redirect an existing account.
 showPairing();const status=d.getElementById('spLoginError');
 if(status)status.textContent=String(error?.message||'تعذر الوصول إلى خدمة المدرسة. تحقق من الإنترنت ومن نشر المدرسة في دليل المدارس.');
 return true;
}
let hostingScope508='',hostingChoice508='',networkChoice508='lan',qrLoading508=null;
function manager508(){return !!w.SchoolSetupCore?.manager(w.currentUser)&&!w.SchoolEntryIsolation?.demo;}
function hostingContext508(){if(!manager508())throw Error('إعداد الاستضافة ومراجعة النقل متاحان لمدير المدرسة فقط.');const data=w.db,user=w.currentUser,epoch=w.__workspaceEpoch,school=schoolCode462();return()=>{if(w.db!==data||w.currentUser!==user||w.__workspaceEpoch!==epoch||!manager508()||schoolCode462()!==school)throw Error('تغيّرت جلسة المدرسة؛ أعد فتح إعدادات الاتصال.');};}
function hostingStatus508(text){const field=d.getElementById('schoolHostingStatus508');if(field)field.textContent=text;}
function networkHelp508(kind){
 const help={
  lan:'داخل المدرسة: جهّز خدمة الكمبيوتر باستخدام SchoolSetup، ثم صِل الأجهزة بالشبكة نفسها واعتمد بطاقة الاتصال العامة. يظل الكمبيوتر والخادم يعملان أثناء المزامنة؛ لا يلزم إنترنت للمسار المحلي.',
  vpn:'خارج المدرسة عبر VPN: جهّز الشبكة الخاصة على الكمبيوتر والهواتف، ثم حدّث عنوان الشبكة الخاصة في SchoolSetup ووزّع بطاقة الاتصال الناتجة. اختبر المسار من الهاتف وهو خارج شبكة المدرسة. يبقى الكمبيوتر مصدر البيانات.',
  tunnel:'النفق أو الترحيل: هذا الإصدار يقبل قناة الترحيل المقترنة التي يدعمها SchoolSetup ويحافظ على هوية الكمبيوتر. رابط نفق HTTPS عادي لا يُحوّل إلى ملف استضافة مستقلة ولا يكفي لاستبدال المسار المحلي. جهّز قناة متوافقة ثم اعتمد بطاقتها واختبرها؛ تشغيل خدمة نفق خارجية يتم على الخادم.',
  ddns:'النطاق المتغير مثل DuckDNS يحدّث اسم DNS عند تغيّر عنوان الإنترنت فقط؛ لا ينشئ نفقًا ولا يتجاوز CGNAT. جهّز وصولًا فعليًا متوافقًا عبر VPN أو الترحيل، وشهادة HTTPS، ثم اعتمد ملف الاتصال الناتج من SchoolSetup.'
 };
 return '<p>'+esc(help[kind]||help.lan)+'</p><div class="sc-actions508"><button type="button" data-school-hosting508="local-profile">فتح حقل بطاقة الكمبيوتر</button><button type="button" data-school-hosting508="probe">فحص المسار المقترن</button><button type="button" data-school-hosting508="network">فتح شبكة المدرسة</button></div>';
}
function hostingHelp508(kind){
 if(kind==='local')return '<h4>الكمبيوتر مصدر بيانات المدرسة</h4><p>جهّز خدمة SchoolSetup على Windows واحتفظ بنسخة قاعدة البيانات والملفات على الكمبيوتر. الهواتف تزامن نسخها معه.</p><label for="schoolNetworkChoice508">الوصول إلى الكمبيوتر<select id="schoolNetworkChoice508">'+[['lan','شبكة المدرسة المحلية'],['vpn','شبكة خاصة VPN'],['tunnel','نفق أو ترحيل متوافق'],['ddns','نطاق متغير DDNS / DuckDNS']].map(([value,label])=>'<option value="'+value+'" '+(networkChoice508===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><div id="schoolNetworkHelp508">'+networkHelp508(networkChoice508)+'</div><button type="button" data-school-hosting508="local">تجهيز العمل المحلي أو مراجعة اتصاله</button>';
 if(kind==='vps'||kind==='host')return '<h4>'+(kind==='vps'?'خادم VPS تحت إدارتك':'استضافة تدعم خدمة المدرسة')+'</h4><p>'+(kind==='vps'?'انشر حزمة خادم المدرسة على VPS وشغّل خدمة ASP.NET وقاعدة PostgreSQL، مع تخزين دائم للبيانات والملفات وHTTPS.':'يجب أن تسمح الاستضافة بتشغيل ASP.NET وPostgreSQL وخدمة مستمرة وتخزين دائم وHTTPS. استضافة PHP فقط لا تشغّل حزمة هذا الخادم.')+'</p><ol><li>جهّز الخدمة وخذ رابطها الكامل المنتهي بـ /api/sync.</li><li>افتح إعدادات الربط أدناه، واحفظ الرابط ثم اختبره.</li><li>للمدرسة الجديدة فقط: احصل على دعوة تهيئة مؤقتة من مسؤول الخادم وأدخلها في قسم إنشاء الاستضافة، ثم أنشئ المساحة بالرمز وحساب المدير الحاليين وأكّد مزامنة الحسابات.</li><li>وزّع رمز المدرسة وبطاقة اتصالها العامة على الأجهزة الجديدة.</li></ol><p>المدرسة القائمة تحتاج مراجعة نقل بياناتها قبل تغيير موضع الخادم.</p><button type="button" data-school-hosting508="endpoint">فتح إعداد رابط الخدمة</button>';
 return '<p>اختر مكان خدمة المدرسة. اختيارك يعرض خطوات الإعداد؛ تنفيذ كل خطوة يتم بزرها ويخضع لفحوص المدرسة الحالية.</p>';
}
function hostingPanel508(){
 if(!manager508())return '';
 const data=w.db,s=data?.settings||{},t=data?.v12?.tenant||{},scope=JSON.stringify([s.schoolCode||t.schoolId,w.currentUser?.id]);if(scope!==hostingScope508){hostingScope508=scope;hostingChoice508='';networkChoice508='lan';}
 return '<details class="ssc-panel sc-hosting508" id="schoolHostingGuide508" '+(t.registered?'':'open')+'><summary>اختيار الاستضافة وربط الأجهزة ونقل المدرسة</summary><p>رمز المدرسة وحساباتها يبقيان مرتبطين ببياناتها الحالية.</p><label for="schoolHostingChoice508">مكان تشغيل خدمة المدرسة<select id="schoolHostingChoice508"><option value="">اختر طريقة الإعداد</option>'+[['local','كمبيوتر المدرسة المحلي'],['vps','خادم VPS'],['host','استضافة متوافقة']].map(([value,label])=>'<option value="'+value+'" '+(hostingChoice508===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><div id="schoolHostingHelp508">'+hostingHelp508(hostingChoice508)+'</div><div class="sc-actions508"><button type="button" data-school-hosting508="public-card">بطاقة الاتصال العامة وQR</button><button type="button" data-school-hosting508="migration">فحص جاهزية نقل المدرسة</button></div><p id="schoolHostingStatus508" role="status" aria-live="polite">اسم المستخدم وكلمة المرور ورمز المدرسة تكفي للدخول بعد معرفة الجهاز لاتصالها. عند غياب الاتصال، تُستخدم البطاقة العامة أو الرابط مرة واحدة.</p><div id="schoolMigrationPreflight508" hidden></div></details>';
}
function migrationReview508(){
 hostingContext508()();const panel=d.getElementById('schoolMigrationPreflight508');if(!panel)throw Error('افتح إعدادات المزامنة أولًا.');
 const state=C.migrationPreflight508(w.db,w.SchoolAutoSync?.state?.().running===true);
 const rows=[['رمز المدرسة',state.schoolId||'غير مهيأ'],['اتفاق هوية المدرسة',state.identityConsistent?'مطابق':'يحتاج مراجعة'],['عمليات لم يقرّها الخادم',state.pendingOperations],['عمليات مستثناة محليًا — ليست إقرارًا',state.skippedOperations],['مجموعات غير مكتملة',state.incompleteGroups],['طلبات الحسابات المنتظرة',state.portalQueue],['أوامر الأجهزة المنتظرة',state.pendingDeviceCommands],['تسجيل أو استعادة أو تغيير مسار معلق',state.registrationPending||state.restorePending||state.routePending?'نعم':'لا'],['مزامنة جارية الآن',state.syncRunning?'نعم':'لا']];
 panel.innerHTML='<h4>فحص محلي قبل النقل</h4><table><tbody>'+rows.map(([name,value])=>'<tr><th scope="row">'+esc(name)+'</th><td>'+esc(value)+'</td></tr>').join('')+'</tbody></table><p role="status">'+(state.localBlockers?'توجد معلّقات أو استثناءات محلية تحتاج إقرارًا أو مراجعة قبل النقل.':'لم يظهر مانع محلي في هذه الفحوص.')+' هذا الفحص لا يثبت اكتمال النسخة الاحتياطية أو تطابق الخادم الجديد.</p><ol><li>أكمل مزامنة التعديلات وإقراراتها من جميع الأجهزة.</li><li>أنشئ نسخة كاملة مشفرة تشمل قواعد البيانات والملفات، وتحقق من استعادتها في مساحة منفصلة.</li><li>جهّز الخادم الجديد وراجع نقل الهوية والحسابات والصلاحيات ومراجعات البيانات والملفات.</li><li>يلزم إجراء نقل متحقق بين الخادمين وتأكيد التحويل مع خطة رجوع. تغيير الرابط وحده لا ينقل البيانات.</li></ol><p>التحويل التلقائي غير متاح في هذا المسار. فحص الجاهزية وفتح النسخ الاحتياطية لا يغيران عنوان المدرسة أو خادمها.</p><div class="sc-actions508"><button type="button" data-school-hosting508="migration">تحديث الفحص المحلي</button>'+(state.registered?'<button type="button" data-school-hosting508="sync">مزامنة المعلّقات الآن</button>':'')+(w.__schoolNativeHost?'<button type="button" data-school-hosting508="backup">فتح النسخة الكاملة والاسترداد</button>':'')+'</div>';
 panel.hidden=false;panel.scrollIntoView?.({block:'nearest'});return state;
}
function publicCard508(){
 hostingContext508()();const c=cfg(),school=schoolCode462(),s=w.db.settings||{},hybrid=w.SchoolHybrid435?.profile?.(school),hosted=w.SchoolHosted489?.profile?.(school);
 if(!hybrid&&!hosted)throw Error('لم يتوفر ملف اتصال عام متحقق لهذه المدرسة. اعتمد بطاقة الكمبيوتر أو الاستضافة أولًا؛ يمكن مشاركة بطاقة الحساب من شاشة المستخدمين.');
 const endpoint=hybrid?.localEndpoint||hosted.endpoint;if(c.endpoint!==endpoint||c.schoolId!==school)throw Error('ملف الاتصال لا يطابق إعداد المدرسة الحالي؛ راجع الربط قبل المشاركة.');
 const value=C.create({endpoint,schoolId:school,schoolName:s.schoolName,hybrid,hostedPrimary489:!hybrid&&!!hosted});
 d.getElementById('schoolConnectionCard')?.remove();const box=d.createElement('div');box.id='schoolConnectionCard';box.className='rs-mask';box.dir='rtl';
 box.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="scTitle"><header><h2 id="scTitle">بطاقة اتصال المدرسة العامة</h2><button type="button" data-sc-close>إغلاق</button></header><div class="rs-body"><p>'+esc(s.schoolName||'المدرسة')+'</p><label for="scSchool490">رمز المدرسة المختصر</label><input id="scSchool490" dir="ltr" readonly value="'+esc(school)+'"><button type="button" data-sc-copy-school490>نسخ رمز المدرسة</button><label for="scCode">بطاقة الربط لأول مرة</label><textarea id="scCode" dir="ltr" rows="3" readonly>'+esc(value)+'</textarea><div class="sc-actions508"><button type="button" data-sc-copy>نسخ البطاقة العامة</button><button type="button" data-sc-qr508>عرض QR للبطاقة</button></div><div id="scQr508" class="sc-qr508"></div><p>هذه البطاقة تحتوي عنوان الخدمة وهوية اتصالها العامة. لا تحتوي كلمة مرور أو رمز أمان أو بيانات طلاب. يمسح المستخدم QR بقارئ خارجي أو ينسخ SCH1 ويلصقها في «ربط المدرسة لأول مرة»؛ ثم يدخل بحسابه.</p><p id="scCopyStatus" role="status" aria-live="polite"></p></div></section>';
 d.body.appendChild(box);box.querySelector('[data-sc-close]').focus();return value;
}
async function qrGenerator508(){
 if(typeof w.qrcode==='function')return w.qrcode;
 if(!qrLoading508)qrLoading508=new Promise((resolve,reject)=>{const script=d.createElement('script');script.src='certificates/qrcode.js';script.onload=()=>typeof w.qrcode==='function'?resolve(w.qrcode):reject(Error('تعذر تجهيز QR من ملف التطبيق.'));script.onerror=()=>reject(Error('تعذر تحميل QR. يمكنك نسخ البطاقة النصية.'));d.head.appendChild(script);}).catch(error=>{qrLoading508=null;throw error;});
 return qrLoading508;
}
async function showQr508(){
 const guard=hostingContext508(),box=d.getElementById('schoolConnectionCard'),field=d.getElementById('scCode'),target=d.getElementById('scQr508');if(!box||!field||!target)return false;const value=field.value,info=C.parse(value);if(!info)throw Error('بطاقة الاتصال غير جاهزة.');
 const qr=await qrGenerator508();guard();if(box!==d.getElementById('schoolConnectionCard')||field!==d.getElementById('scCode')||field.value!==value)return false;
 const code=qr(0,'M');code.addData(value,'Byte');code.make();target.innerHTML=code.createSvgTag({cellSize:2,margin:4,scalable:true});target.setAttribute('role','img');target.setAttribute('aria-label','رمز QR لبطاقة اتصال المدرسة العامة');return true;
}
async function hostingAction508(kind){
 const guard=hostingContext508();guard();if(w.SchoolSyncCenter?.isBusy?.())throw Error('انتظر اكتمال عملية المزامنة الحالية.');
 if(kind==='public-card')return publicCard508();if(kind==='migration')return migrationReview508();
 if(kind==='backup')return w.SchoolSyncCenter?.run('native-recovery387');if(kind==='sync')return w.SchoolSyncCenter?.run('sync');
 if(kind==='network'){d.getElementById('syncNetworkTab497')?.click();return true;}
 if(kind==='probe')return w.SchoolHybrid435?.run('probe');
 if(kind==='local-profile'){const field=d.getElementById('hybridProfile435');if(!field)throw Error('لوحة الكمبيوتر متاحة في تطبيق Windows أو Android المحدث.');const fold=field.closest('details');if(fold)fold.open=true;field.focus();field.scrollIntoView?.({block:'center'});return true;}
 const data=w.db,s=data.settings||{},linked=data.v12?.tenant?.registered===true||!!s.workspaceOfficialAuthenticated,local=!!(s.hybridLink435||w.SchoolHybrid435?.profile?.(schoolCode462())),hosted=!!(s.hostedPrimary489||w.SchoolHosted489?.profile?.(schoolCode462()));
 if(kind==='local'){
  if(local)return hostingAction508('local-profile');
  if(linked||hosted){hostingStatus508('المدرسة قائمة بالفعل. راجع نقل البيانات قبل تغيير مكان خادمها.');return migrationReview508();}
  if(typeof w.SchoolHybrid435?.run!=='function')throw Error('أداة تجهيز الكمبيوتر غير متاحة.');return w.SchoolHybrid435.run('local');
 }
 if(kind==='endpoint'){
  if(local||linked){hostingStatus508('راجع جاهزية نقل المدرسة قبل تغيير الخادم. يبقى الرابط الحالي محفوظًا.');return migrationReview508();}
  const form=d.getElementById('schoolSetupForm');if(!form?.elements?.endpoint)throw Error('نموذج الربط غير جاهز.');const fold=form.closest('details');if(fold)fold.open=true;
  if(form.elements.connectionType)form.elements.connectionType.value='api';form.elements.endpoint.focus();form.elements.endpoint.scrollIntoView?.({block:'center'});hostingStatus508('أدخل رابط خدمتك في إعدادات الربط، ثم احفظه واختبره. استخدم إنشاء المساحة مرة واحدة بالرمز الحالي للمدرسة.');return true;
 }
 throw Error('إجراء إعداد الاتصال غير معروف.');
}
d.addEventListener('change',event=>{try{if(event.target.id==='schoolHostingChoice508'){hostingContext508()();hostingChoice508=event.target.value;const box=d.getElementById('schoolHostingHelp508');if(box)box.innerHTML=hostingHelp508(hostingChoice508);}if(event.target.id==='schoolNetworkChoice508'){hostingContext508()();networkChoice508=event.target.value;const box=d.getElementById('schoolNetworkHelp508');if(box)box.innerHTML=networkHelp508(networkChoice508);}}catch(error){hostingStatus508(error.message);}});
d.addEventListener('click',event=>{const button=event.target.closest?.('[data-school-hosting508]');if(button){event.preventDefault();void hostingAction508(button.dataset.schoolHosting508).catch(error=>hostingStatus508(error.message));}if(event.target.closest?.('[data-sc-qr508]')){event.preventDefault();void showQr508().catch(error=>{const status=d.getElementById('scCopyStatus');if(status)status.textContent=error.message;});}});
d.addEventListener('click',event=>{if(event.target.closest?.('[data-sc-copy-school490]')){event.preventDefault();void copySchoolCode490();}if(event.target.closest?.('[data-school-hosted-link490]')){event.preventDefault();void pairHostedExisting490();}});
d.addEventListener('click',event=>{if(event.target.closest('[data-sc-close]'))d.getElementById('schoolConnectionCard')?.remove();if(event.target.closest('[data-sc-copy]')){event.preventDefault();void copyConnectionValue490('scCode','بطاقة الاتصال الاختيارية');}});
d.addEventListener('keydown',event=>{if(event.key==='Escape')d.getElementById('schoolConnectionCard')?.remove();});
d.addEventListener('click',event=>{if(event.target.closest?.('[data-school-first-link440]')){event.preventDefault();void pairLoginCard();}});
d.addEventListener('click',event=>{if(event.target.closest?.('[data-school-connection-setup509]')){event.preventDefault();openConnectionSetup509();}if(event.target.closest?.('[data-school-connection-close509]')){event.preventDefault();closeConnectionSetup509();}});
// Rendering only offers an explicit first-link action. It never sends credentials,
// discovers a guessed endpoint, or reinitializes a school as a side effect.
w.SchoolConnection={prepareUsername,prepareSchoolCode,schoolCode462,forAccount,message,card,config:cfg,showPairing,openConnectionSetup509,closeConnectionSetup509,pairLoginCard,pairHostedExisting490,copySchoolCode490,hostingPanel508,hostingAction508,migrationReview508,publicCard508,showQr508,firstLoginRequired523,pairingPending:()=>pairing||unconfirmed};
function install508(){showPairing();d.addEventListener('input',event=>{if(event.target.id==='spLoginSchoolCode')showPairing();});for(const name of ['school:session','school:data-saved','school-sync-applied'])d.addEventListener(name,showPairing);if(typeof w.MutationObserver==='function'){const observer=new w.MutationObserver(showPairing),login=d.getElementById('loginView');if(login)observer.observe(login,{childList:true,subtree:true});if(d.documentElement)observer.observe(d.documentElement,{attributes:true,attributeFilter:['class']});}}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install508,{once:true});else install508();
})(window,document);
