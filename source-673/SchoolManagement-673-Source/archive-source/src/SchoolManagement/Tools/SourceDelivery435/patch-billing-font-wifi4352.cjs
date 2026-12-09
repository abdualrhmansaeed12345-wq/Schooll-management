'use strict';
const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'../..');
function edit(name,fn){const file=path.join(root,name),s=fs.readFileSync(file,'utf8'),out=fn(s);if(out===s)throw Error('No change: '+name);fs.writeFileSync(file,out);}
function rep(s,a,b){if(!s.includes(a))throw Error('Expected source not found: '+a.slice(0,100));return s.replace(a,b);}
edit('Resources/Raw/billing-ui.js',s=>{
 const start=s.indexOf("rows('schoolBooks').filter(b=>C().active(b)&&C().same(b.classId,cid)).map"),end=s.indexOf(".join('')",start)+9;if(start<0||end<start)throw Error('Batch books markup not found');s=s.slice(0,start)+'bookLines435(cid)'+s.slice(end);
 s=rep(s,' function renderDefinitions(){',` function bookLines435(cid){
  const books=rows('schoolBooks').filter(b=>C().active(b)&&C().same(b.classId,cid));C().invalidateStock();
  const stocks=new Map(C().bookStockRows435(D(),books.map(b=>b.id),selectedWarehouse).map(x=>[x.bookId,x]));
  return books.map(b=>{const stock=stocks.get(String(b.id)),price=C().bookPrice(D(),b);return '<label class="bi-line"><input type="checkbox" data-bi-item="book" value="'+esc(b.id)+'" '+(isSelected('book',b.id)?'checked':'')+'><span>'+esc(b.name)+'<small>سعر البيع: <b>'+(price>0?price+' '+esc(C().currencyLabel(D())):D().settings.allowZeroPriceBookSale===true?'مجاني حسب السياسة':'غير محدد — عيّن السعر')+'</b></small><small data-batch-book-stock435="'+esc(b.id)+'">'+(selectedWarehouse?'فعلي: '+stock.physical+' · محجوز: '+stock.reserved+' · متاح: '+stock.available:'اختر المخزن لعرض الكمية')+'</small></span></label>';}).join('');
 }
 function renderDefinitions(){`);
 s=rep(s," d.querySelectorAll('[data-bi-definition]').forEach", " if($('biWarehouse'))$('biWarehouse').onchange=()=>{captureDefinitions();renderDefinitions();};\n d.querySelectorAll('[data-bi-definition]').forEach");return s;
});
edit('Resources/Raw/hybrid-school435.js',s=>{
 s=rep(s,'let busy=false;','let busy=false;const wifiStates435=new Map();');
 const before='function panel(){';
 const addition=`// Only public network status is retained in JS. The password stays in the
// native encrypted store, not in database settings, sync packets or localStorage.
function wifiState435(){return wifiStates435.get(C.currentSchool(w.db))||null;}
function rememberWifi435(state){
 const school=String(state?.schoolId||'');if(!school)return;
 wifiStates435.set(school,{schoolId:school,ssid:String(state.ssid||''),running:state.running===true,status:String(state.status||''),hasSavedPassword:state.hasSavedPassword===true,settingsSaved:state.settingsSaved===true,message:String(state.message||''),addresses:Array.isArray(state.addresses)?state.addresses.map(String):[]});
}
function paintWifi435(){
 const box=d.getElementById('hybridWifiPane435'),state=wifiState435();if(!box||!state||box.dataset.school!==state.schoolId)return;
 const name=d.getElementById('hybridSsid435');if(name&&!name.dataset.wifiDirty435&&state.ssid)name.value=state.ssid;
 const password=d.getElementById('hybridWifiPassword435');if(password)password.placeholder=state.hasSavedPassword?'محفوظة على الكمبيوتر — اتركها فارغة لاستخدامها':'12–63 محرفًا إنجليزيًا دون فراغات';
 const status=d.getElementById('hybridWifiStatus435');if(status){status.textContent=(state.running?'● الشبكة تعمل':'○ الشبكة متوقفة')+' — '+(state.hasSavedPassword?'الإعدادات محفوظة مشفرة. ':'')+state.message;status.dataset.running=String(state.running);}
}
async function hydrateWifi435(school){
 const box=d.getElementById('hybridWifiPane435');if(!box||box.dataset.school!==school||box.dataset.wifiRead435||!C.manager(w.currentUser))return;
 box.dataset.wifiRead435='pending';
 try{const out=await native('wifi-status');if(C.currentSchool(w.db)!==school||!C.manager(w.currentUser))return;if(out.wifi)rememberWifi435(out.wifi);if(box===d.getElementById('hybridWifiPane435')){box.dataset.wifiRead435='done';paintWifi435();}}
 catch(e){if(box===d.getElementById('hybridWifiPane435')){delete box.dataset.wifiRead435;const status=d.getElementById('hybridWifiStatus435');if(status)status.textContent=e.message;}}
}
function wifiPanel435(){
 const school=C.currentSchool(w.db),state=wifiState435();setTimeout(()=>{void hydrateWifi435(school);},0);
 return '<details id="hybridWifiPane435" data-school="'+esc(school)+'" open><summary>شبكة الكمبيوتر — إعدادات محفوظة</summary><p>تبقى الشبكة تعمل أثناء التنقل بين التبويبات. إغلاق البرنامج أو سكون الكمبيوتر يوقف الاتصال. لا تشغل Mobile Hotspot بالتزامن مع بث البرنامج.</p><div class="hy435-grid"><label>اسم الشبكة<input id="hybridSsid435" value="'+esc(state?.ssid||'DIRECT-School')+'" maxlength="32" dir="ltr"></label><label>كلمة مرور الشبكة<input id="hybridWifiPassword435" type="password" autocomplete="new-password" maxlength="63" dir="ltr" placeholder="'+(state?.hasSavedPassword?'محفوظة — اتركها فارغة لاستخدامها':'12–63 محرفًا إنجليزيًا دون فراغات')+'"></label></div><div class="hy435-wifi-actions"><button type="button" data-hybrid435="wifi-save">حفظ الإعدادات</button><button type="button" data-hybrid435="wifi-start">تشغيل الشبكة</button><button type="button" data-hybrid435="wifi-status">تحديث الحالة والعناوين</button><button type="button" data-hybrid435="wifi-stop">إيقاف الشبكة</button></div><p id="hybridWifiStatus435" role="status">جارٍ قراءة الحالة الفعلية وإعدادات الشبكة المحفوظة…</p><small>تُحفظ كلمة الشبكة مشفرة لهذا مستخدم Windows فقط. لا تظهر في ملف الاتصال العام ولا تُرسل بالمزامنة. خدمة المدرسة تعمل بصورة منفصلة عن بث الشبكة.</small></details>';
}
`;
 s=rep(s,before,addition+before);
 const start=s.indexOf("${w.__schoolDesktopHost?'<details><summary>بث شبكة"),end=s.indexOf(":''}",start)+4;if(start<0||end<start)throw Error('Wi-Fi panel region not found');s=s.slice(0,start)+"${w.__schoolDesktopHost?wifiPanel435():''}"+s.slice(end);
 s=rep(s,"const values=action==='wifi-start'?", "const values=['wifi-start','wifi-save'].includes(action)?");
 s=rep(s,"if(action==='wifi-start'&&d.getElementById('hybridWifiPassword435'))d.getElementById('hybridWifiPassword435').value='';", "if(out.wifi){rememberWifi435(out.wifi);if(out.wifi.settingsSaved&&d.getElementById('hybridWifiPassword435'))d.getElementById('hybridWifiPassword435').value='';paintWifi435();}");
 s=rep(s,"d.addEventListener('click',e=>{", "d.addEventListener('input',e=>{if(e.target?.id==='hybridSsid435')e.target.dataset.wifiDirty435='1';});\nd.addEventListener('click',e=>{");
 s=rep(s,'panel,run,localWorkspace};','panel,run,localWorkspace,wifiState:wifiState435};');return s;
});
edit('Resources/Raw/ui-density308.css',s=>{
 s=rep(s,'--app-font-family:SchoolTajawal,Tahoma,Arial,sans-serif;--app-font-weight:600','--app-font-family:"Segoe UI",Tahoma,"Noto Sans Arabic",SchoolTajawal,Arial,sans-serif;--app-font-weight:400');
 s=rep(s,'body.school-themed{color:#111}', 'body.school-themed{color:#172b3a;font-size:15px;line-height:1.65;text-rendering:optimizeLegibility}');
 s += `\n/* StockWifi4352: readable Arabic on installed system fonts; no network/font files. */
@media screen{
 body :is(#erpDialog,#sfDialog,.hy435-panel,#spLoginForm){font-family:var(--app-font-family)!important;line-height:1.65}
 body.school-themed :is(#content label,#content input,#content select,#content textarea,#erpDialog label,#erpDialog input,#erpDialog select,#erpDialog textarea,.hy435-panel input){font-size:14px;line-height:1.6}
 body.school-themed :is(h1,h2,h3,h4){font-weight:700;line-height:1.5}
 body.school-themed :is(.erp-compact-tabs,.im292-tabs,.sw-tabs,.hy435-wifi-actions) button{font-size:14px!important;font-weight:600;min-height:42px;white-space:normal}
 .bi-line>span{min-width:0;flex:1}.bi-line small{display:block;font-size:13px;line-height:1.65;margin-block:3px}
 [data-book-stock435],[data-batch-book-stock435]{display:block;font-size:13px;font-weight:600;white-space:normal;line-height:1.7}
 [data-book-price435]{font-weight:600}
 .hy435-wifi-actions{display:flex;gap:8px;flex-wrap:wrap;margin-block:12px}
 #hybridWifiStatus435{padding:10px 12px;border:1px solid #b9cbd6;border-radius:8px;background:#f5f8fa}
 #hybridWifiStatus435[data-running="true"]{border-color:#268469;background:#edf8f3;color:#14533e}
 @media(max-width:760px){body.school-themed :is(#erpDialog input,#erpDialog select,#erpDialog textarea,.hy435-panel input,#spLoginForm input){font-size:16px!important;min-height:44px}.bi-line small{font-size:14px}}
}
`;return s;
});
console.log(JSON.stringify({batchBookPriceAndQuantitySeparate:true,deviceWifiStatusRestored:true,passwordOnlyInNativeEncryptedStore:true,readableSystemFonts:true}));
