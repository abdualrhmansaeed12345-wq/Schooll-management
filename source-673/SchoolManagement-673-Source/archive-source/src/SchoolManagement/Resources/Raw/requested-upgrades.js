(function(w,d){
'use strict';
const $=(selector,root=d)=>root.querySelector(selector), $$=(selector,root=d)=>Array.from(root.querySelectorAll(selector));
const text=v=>String(v==null?'':v), same=(a,b)=>a!=null&&b!=null&&text(a)===text(b), rows=(key)=>Array.isArray(w.db?.[key])?w.db[key]:[];
const role=u=>w.SchoolWorkspaceCore?.role?.(u)||text(u?.role).replace(/[\s_-]/g,'').toLowerCase();
const management=()=>!!w.currentUser&&(w.SchoolWorkspaceCore?.admin?.(w.currentUser)||['admin','manager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role(w.currentUser)));
function native(path){if(w.__schoolNativeHost&&typeof w.schoolAppNavigate==='function')w.schoolAppNavigate('schoolapp://'+path);}

/* Fold parent and teacher home sections by default; each render starts clean. */
function accordionIcon(){return w.SchoolPortal?.icon?.('arrow')||'<span aria-hidden="true">⌄</span>';}
function makeAccordion(card){
  if(!card||card.classList.contains('sp-collapsible'))return;
  const head=$(':scope > .sp-card-head',card);if(!head)return;
  const content=d.createElement('div');content.className='sp-card-content';
  while(head.nextSibling)content.appendChild(head.nextSibling);
  const title=$('h2',head)?.textContent?.trim()||'القسم';
  const toggle=d.createElement('button');toggle.type='button';toggle.className='sp-card-toggle';toggle.setAttribute('aria-label','فتح '+title);toggle.setAttribute('aria-expanded','false');toggle.innerHTML=accordionIcon();
  head.appendChild(toggle);card.appendChild(content);card.classList.add('sp-collapsible','is-collapsed');
  const flip=()=>{const collapsed=card.classList.toggle('is-collapsed');toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-label',(collapsed?'فتح ':'طي ')+title);};
  toggle.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();flip()});
  head.addEventListener('click',e=>{if(e.target.closest('button,a,input,select,textarea'))return;flip()});
}
function enhancePortal(page){
  const root=$('#schoolPortal');if(!root||page!=='home')return;
  const r=root.dataset.role;
  let cards=[];
  if(r==='parent')cards=$$('.sp-grid > .sp-card',root);
  else if(r==='teacher')cards=$$('.sp-main > .sp-card,.sp-main > .sp-grid > .sp-card',root).filter(x=>!x.classList.contains('sp-sync-rejections'));
  cards.forEach(makeAccordion);
  if(!management())$$('[data-sp="sync"],button[data-sn-route="syncTenantV12"]',root).forEach(x=>x.remove());
}
function installPortalEnhancer(){
  const design=w.SchoolDesign;if(!design||design.enhancePortal?.requestedUpgrade)return false;
  const base=typeof design.enhancePortal==='function'?design.enhancePortal.bind(design):()=>{};
  const wrapper=function(page){const out=base(page);enhancePortal(page);return out;};wrapper.requestedUpgrade=true;design.enhancePortal=wrapper;return true;
}

/* Secure native session: restored only until the user explicitly logs out. */
function restoreSession(){
  // Session continuity owns native credential verification and explicit logout.
  // A recreated renderer must not destroy the credential before that controller
  // can restore the authenticated workspace.
  if(w.__schoolNativeSession&&!w.currentUser)void w.SchoolSession250?.restore();
}

/* Grade notices are created only by the explicit grade-save transaction.
   Loading a database or saving an unrelated operation must never impersonate a grade edit. */
function captureGrades(){}
function wrapGradePersistence(){}
/* Fix re-entrant invoice editor clicks that left the modal observer busy. */
let invoiceEditBusy=false;
d.addEventListener('click',function(e){
  const b=e.target.closest?.('[data-erp="invoice-edit"]');if(!b||!w.SchoolErp?.invoiceForm)return;
  e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();if(invoiceEditBusy)return;
  const invoiceId=String(b.dataset.id||'').trim();if(!invoiceId){w.toast?.('تعذر تحديد الفاتورة المراد تعديلها. أعد فتح قائمة الفواتير.');return;}
  invoiceEditBusy=true;b.disabled=true;$('#erpDialog')?.remove();
  const open=()=>{try{w.SchoolErp.invoiceForm(invoiceId);}catch(x){w.toast?.(x.message||x);}finally{invoiceEditBusy=false;b.disabled=false;}};
  w.requestAnimationFrame?w.requestAnimationFrame(()=>w.setTimeout(open,0)):w.setTimeout(open,0);
},true);

/* Optional WhatsApp/SMS phone verification for new or changed numbers. */
const phoneChallenges=new WeakMap();
function verificationSettings(){const s=w.db?.settings||{};return{enabled:s.phoneVerificationEnabled===true,method:s.phoneVerificationMethod||'whatsapp',dial:text(s.countryDialCode||s.whatsappDialCode||'967').replace(/\D/g,'')}}
function normalizePhone(value,dial){let n=text(value).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/\D/g,'');if(n.startsWith('00'))n=n.slice(2);if(n.startsWith('0'))n=dial+n.slice(1);else if(n.length<=10&&!n.startsWith(dial))n=dial+n;return n;}
function sendPhoneCode(input,channel,status){
  const cfg=verificationSettings(),phone=normalizePhone(input.value,cfg.dial);if(phone.length<8){status.textContent='أدخل رقم هاتف صحيحاً أولاً.';return;}
  const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0'),school=text(w.db?.settings?.schoolName||'المدرسة'),message='رمز التحقق من رقم الهاتف في '+school+': '+code+'\nلا تشارك الرمز مع أي شخص.';
  phoneChallenges.set(input,{phone,code,expires:Date.now()+10*60*1000});status.textContent='أُنشئ الرمز. أكمل الإرسال ثم أدخله خلال 10 دقائق.';
  if(channel==='sms')location.href='sms:+'+phone+'?body='+encodeURIComponent(message);else location.href='https://wa.me/'+phone+'?text='+encodeURIComponent(message);
}
function verifyPhoneCode(input,codeInput,status){
  const item=phoneChallenges.get(input),cfg=verificationSettings(),phone=normalizePhone(input.value,cfg.dial);
  if(!item||item.expires<Date.now()||item.phone!==phone||text(codeInput.value).trim()!==item.code){status.textContent='الرمز غير صحيح أو انتهت صلاحيته.';status.classList.remove('ok');return;}
  input.dataset.phoneVerified=phone;status.textContent='تم التحقق من الرقم بنجاح.';status.classList.add('ok');phoneChallenges.delete(input);
  const dbase=w.db||{};dbase.v12=dbase.v12||{};dbase.v12.phoneVerifications=dbase.v12.phoneVerifications||[];dbase.v12.phoneVerifications.unshift({id:'PHONE-'+Date.now(),phone,method:cfg.method,verifiedAt:new Date().toISOString(),verifiedBy:w.currentUser?.id||''});
  try{w.saveDb?.('توثيق رقم الهاتف')}catch(_){}
}
function shouldDecoratePhone(input){const id=(input.id+' '+input.name).toLowerCase();return input.type==='tel'&&!input.dataset.phoneVerifyBound&&!/cfg_phone|schoolphone|supplier|splogin|countrydial|whatsappdial|dialcode/i.test(id);}
function decoratePhone(input){
  if(!verificationSettings().enabled||!shouldDecoratePhone(input))return;input.dataset.phoneVerifyBound='1';input.dataset.originalPhone=normalizePhone(input.value,verificationSettings().dial);
  const box=d.createElement('div');box.className='sv-phone-verify';const cfg=verificationSettings();
  const sendButtons=(cfg.method==='sms'?[['sms','إرسال الرمز برسالة SMS']]:cfg.method==='both'||cfg.method==='either'?[['whatsapp','إرسال عبر واتساب'],['sms','إرسال برسالة SMS']]:[['whatsapp','إرسال عبر واتساب']]).map(([m,l])=>'<button type="button" data-phone-send="'+m+'">'+l+'</button>').join('');
  box.innerHTML=sendButtons+'<input inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="رمز التحقق" aria-label="رمز التحقق"><button type="button" data-phone-check>تحقق</button><span class="sv-phone-status">التحقق مطلوب عند إضافة الرقم أو تغييره.</span>';
  input.insertAdjacentElement('afterend',box);const codeInput=$('input',box),status=$('.sv-phone-status',box);
  $$('[data-phone-send]',box).forEach(b=>b.addEventListener('click',()=>sendPhoneCode(input,b.dataset.phoneSend,status)));$('[data-phone-check]',box).addEventListener('click',()=>verifyPhoneCode(input,codeInput,status));
}
function scanPhones(root=d){if(!verificationSettings().enabled)return;$$('input[type="tel"]',root).forEach(decoratePhone)}
d.addEventListener('submit',function(e){
  const cfg=verificationSettings();if(!cfg.enabled)return;const inputs=$$('input[type="tel"][data-phone-verify-bound="1"]',e.target);for(const input of inputs){const phone=normalizePhone(input.value,cfg.dial),changed=phone&&phone!==input.dataset.originalPhone;if(changed&&input.dataset.phoneVerified!==phone){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();const status=input.nextElementSibling?.querySelector?.('.sv-phone-status');if(status)status.textContent='تحقق من الرقم قبل الحفظ.';input.focus();return;}}
},true);

function init(){
  installPortalEnhancer();captureGrades();wrapGradePersistence('saveDb');wrapGradePersistence('schoolV8Persist');scanPhones();restoreSession();
  new MutationObserver(m=>{for(const x of m)for(const n of x.addedNodes)if(n.nodeType===1){scanPhones(n);if(n.id==='schoolPortal'||n.querySelector?.('#schoolPortal'))installPortalEnhancer();}}).observe(d.getElementById('content')||d.body,{childList:true});
  [50,250,900,2200,4200].forEach(ms=>w.setTimeout(()=>{installPortalEnhancer();wrapGradePersistence('saveDb');wrapGradePersistence('schoolV8Persist');restoreSession();scanPhones()},ms));
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
w.SchoolRequestedUpgrades={enhancePortal,restoreSession,captureGrades};
})(window,document);
