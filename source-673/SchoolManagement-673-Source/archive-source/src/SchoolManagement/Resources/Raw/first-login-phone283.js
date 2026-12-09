(function(w,d){'use strict';
const prior=w.SchoolFirstLoginOtp?.handleError;
if(!prior)return;
const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function installation(){if(w.__schoolNativeInstallationId)return String(w.__schoolNativeInstallationId);try{return String(w.localStorage?.getItem('school.v1393.installation.id')||'')}catch(_){return ''}}
function policies(data){
 const rows=Array.isArray(data)?data.filter(x=>x&&x.active!==false&&/^\+?\d{1,4}$/.test(String(x.dial||''))):[];
 return rows.length?rows:[{country:'YE',dial:'967',digits:9},{country:'SA',dial:'966',digits:9}];
}
function open(creds,details){
 d.getElementById('schoolFirstPhone283')?.remove();
 const rows=policies(details.phonePolicies),box=d.createElement('div');
 box.id='schoolFirstPhone283';
 box.innerHTML='<section role="dialog" aria-modal="true"><button type="button" class="close" aria-label="إغلاق">×</button><h3>أول دخول: رقم الجوال وكلمة المرور</h3><p>أدخل رقمك الحقيقي، ثم غيّر كلمة المرور المؤقتة قبل فتح التطبيق.</p><form><label>مفتاح الدولة<select name="dial">'+rows.map((x,i)=>'<option value="'+i+'">'+html(x.country||x.name||'الدولة')+' +'+html(String(x.dial).replace(/\D/g,''))+'</option>').join('')+'</select></label><label>رقم الجوال بدون مفتاح الدولة<input name="phone" type="tel" inputmode="tel" autocomplete="tel-national" required></label><label>كلمة مرور جديدة<input name="password" type="password" autocomplete="new-password" minlength="7" maxlength="128" required></label><label>تأكيد كلمة المرور<input name="confirm" type="password" autocomplete="new-password" required></label><p class="error" role="alert"></p><button type="submit" class="save">حفظ ومتابعة</button></form></section>';
 const style=d.createElement('style');
 style.textContent='#schoolFirstPhone283{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#062039aa;padding:16px;direction:rtl}#schoolFirstPhone283 section{position:relative;width:min(430px,100%);max-height:95vh;overflow:auto;background:#fff;border-radius:18px;padding:20px;box-shadow:0 20px 60px #0005}#schoolFirstPhone283 h3{margin:0 0 8px;color:#123b5a}#schoolFirstPhone283 p{line-height:1.7}#schoolFirstPhone283 label{display:block;margin:10px 0;font-weight:700}#schoolFirstPhone283 input,#schoolFirstPhone283 select{display:block;width:100%;min-height:44px;margin-top:5px;padding:8px;border:1px solid #aebdca;border-radius:9px;box-sizing:border-box}#schoolFirstPhone283 button{min-height:44px;border:0;border-radius:9px;cursor:pointer}#schoolFirstPhone283 .close{position:absolute;left:12px;top:10px;background:#dc3d3d;color:#fff;width:40px;font-size:27px}#schoolFirstPhone283 .save{width:100%;background:#0c6f50;color:#fff;font-weight:800}#schoolFirstPhone283 .error{color:#a62020;min-height:20px}';
 box.appendChild(style);d.body.appendChild(box);
 box.querySelector('.close').onclick=()=>box.remove();
 let saved=false;
 box.querySelector('form').onsubmit=async e=>{
  e.preventDefault();const f=e.currentTarget,err=f.querySelector('.error'),btn=f.querySelector('.save');
  if(btn.disabled)return;
  const fields=f.elements,rule=rows[Number(fields.dial.value)],local=String(fields.phone.value||'').replace(/[^0-9]/g,''),count=Number(rule.digits||0),next=fields.password.value;
  if(count>0&&local.length!==count){err.textContent='رقم الجوال يجب أن يتكون من '+count+' أرقام بعد مفتاح الدولة.';return}
  if(!/\p{L}/u.test(next)||!/\p{Nd}/u.test(next)||[...next].length<7||[...next].length>128||/^\s|\s$/.test(next)){err.textContent='كلمة المرور تحتاج 7 خانات على الأقل وتحتوي حروفاً وأرقاماً.';return}
  if(next!==fields.confirm.value){err.textContent='تأكيد كلمة المرور غير مطابق.';return}
  const phone='+'+String(rule.dial).replace(/\D/g,'')+local;
  btn.disabled=true;err.textContent='جارٍ حفظ الرقم وكلمة المرور...';
  try{
   const cfg=w.SchoolServer.config({...w.db?.settings?.syncV6,...(details.endpoint?{endpoint:details.endpoint,schoolId:details.schoolId}:{})}),id=installation();
   if(!saved){await w.SchoolServer.requestOtp({action:'change_password',schoolId:details.schoolId||w.SchoolConnection?.config().schoolId||'',username:creds.username,password:creds.password,newPassword:next,firstLoginPhone:phone,installationId:id,deviceId:id},cfg);saved=true;fields.password.readOnly=true;fields.confirm.readOnly=true;fields.phone.readOnly=true;fields.dial.disabled=true;}
   err.textContent='حُفظ الرقم وكلمة المرور؛ جارٍ فتح الحساب…';
   const ok=await w.v1393Login?.({...creds,password:next,schoolId:details.schoolId||creds.schoolId,endpoint:details.endpoint||creds.endpoint});
   if(!ok||!w.currentUser)throw Error('حُفظت كلمة المرور الجديدة، لكن لم يكتمل فتح الحساب. '+(d.getElementById('spLoginError')?.textContent||d.getElementById('loginError')?.textContent||'اضغط متابعة لإعادة الدخول بالجديدة.'));
   await w.SchoolLogin?.completeFirstLogin?.(creds.username,next);box.remove();
  }catch(x){err.textContent=x.message||'تعذر الحفظ على الخادم.';btn.disabled=false;if(saved)btn.textContent='متابعة بكلمة المرور الجديدة';}
 };
 box.querySelector('input[name="phone"]').focus();
}
w.SchoolFirstLoginOtp.handleError=async function(error,creds){
 if(String(error?.code||'')==='FIRST_LOGIN_PHONE_REQUIRED'){open(creds,error.details||{});return true}
 return prior(error,creds);
};
})(window,document);
