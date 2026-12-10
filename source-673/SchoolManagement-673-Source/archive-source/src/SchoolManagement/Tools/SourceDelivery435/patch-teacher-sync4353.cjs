'use strict';
const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'../..'),updates=new Map();
function change(file,fn){const before=fs.readFileSync(path.join(root,file),'utf8'),after=fn(before);if(before===after)throw Error('No change '+file);updates.set(file,{before,after});}
function one(s,a,b){const at=s.indexOf(a);if(at<0||s.indexOf(a,at+a.length)>=0)throw Error('Expected unique source: '+a.slice(0,90));return s.slice(0,at)+b+s.slice(at+a.length);}
change('Resources/Raw/sync-profile-core.js',s=>{
 s=one(s,"const str=x=>String(x??'').trim(),schoolValid=x=>/^SCH-[A-Z2-9]{6,24}$/i.test(str(x)),tokenValid",`// Normalize presentation-only school-code characters, never account passwords.
function schoolCode(value){return String(value??'').normalize('NFKC').replace(/[\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2069\\ufeff]/g,'').trim().replace(/[\\u2010-\\u2015\\u2212\\ufe63\\uff0d]/g,'-').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).toUpperCase();}
const str=x=>String(x??'').trim(),schoolValid=x=>/^SCH-[A-Z2-9]{6,24}$/.test(schoolCode(x)),tokenValid`);
 s=one(s,'schoolId:str(input.schoolId).toUpperCase()','schoolId:schoolCode(input.schoolId)');
 return one(s,'return{connectionType352,','return{schoolCode,connectionType352,');
});
change('Resources/Raw/portal-login.js',s=>one(s,"var schoolCode = String(byId('spLoginSchoolCode')?.value || '').trim().toUpperCase();","var schoolCode = window.SchoolSyncProfileCore.schoolCode(byId('spLoginSchoolCode')?.value || '');\n  if(byId('spLoginSchoolCode'))byId('spLoginSchoolCode').value=schoolCode;"));
change('Resources/Raw/index.html',s=>{
 const a="async function loginOneDevice(credentials){if(state.loginBusy)return false;state.loginBusy=true;";
 s=one(s,a,a+"if(credentials?.schoolId)credentials={...credentials,schoolId:window.SchoolSyncProfileCore.schoolCode(credentials.schoolId)};");
 const old="setLoginError(message);return false}finally{state.loginBusy=false;if(f.button)f.button.disabled=false}}\nAPI.login=loginOneDevice;";
 return one(s,old,"if(window.SchoolHybrid435?.loginFailure)message=window.SchoolHybrid435.loginFailure(error,credentials?.schoolId||cfgSchoolForError436());setLoginError(message);return false}finally{state.loginBusy=false;if(f.button)f.button.disabled=false}}\nfunction cfgSchoolForError436(){return window.SchoolServer?.config?.(syncConfig())?.schoolId||'';}\nAPI.login=loginOneDevice;");
});
change('Resources/Raw/school-server.js',s=>{
 s=one(s,"login: async function (username, password, config, installationId) {","login: async function (username, password, config, installationId) {\n    config={...config,schoolId:window.SchoolSyncProfileCore.schoolCode(config?.schoolId||'')};");
 return one(s,"schoolId: String(existing.schoolId || existing.schoolCode || packaged.schoolId || '').trim(),","schoolId: window.SchoolSyncProfileCore.schoolCode(existing.schoolId || existing.schoolCode || packaged.schoolId || ''),");
});
change('Resources/Raw/hybrid-school435.js',s=>{
 s=one(s,"out?.ok===true?q.resolve(out):q.reject(Error(out?.message||'لم يتأكد تنفيذ إجراء الشبكة المحلية.'));","out?.ok===true?q.resolve(out):q.reject(Object.assign(Error(out?.message||'لم يتأكد تنفيذ إجراء الشبكة المحلية.'),{code:out?.code||'HYBRID_REQUEST_FAILED'}));");
 s=one(s,"const id=String(schoolId||'').trim().toUpperCase();","const id=w.SchoolSyncProfileCore?.schoolCode?.(schoolId)||String(schoolId||'').trim().toUpperCase();");
 const marker='w.SchoolHybrid435={profile,canUseLocal,blocked,receive,prepareLogin,pairDescriptor,panel,run,localWorkspace,wifiState:wifiState435};';
 const additions=`
let loginCheckBusy436=false,networkTimer436=0;
function loginFailure(error,schoolId){
 const code=String(error?.code||error?.details?.code||''),p=profile(w.SchoolSyncProfileCore?.schoolCode?.(schoolId)||schoolId);
 // Do not disclose whether an unauthenticated username exists. Never change credentials.
 if(code==='LOGIN_FAILED'&&p)return 'وصل الطلب إلى خادم المدرسة، لكن لم يُقبل الحساب. راجع اسم المستخدم وكلمة مروره كما جهزتهما الإدارة. لا تُنشئ مدرسة أخرى ولا تغيّر رمزها. [LOGIN_FAILED]';
 if(code==='SCHOOL_CODE_NOT_PAIRED')return String(error.message);
 if(p&&['AUTH_TIMEOUT','HYBRID_LOCAL_UNAVAILABLE','HYBRID_BACKEND_NOT_READY'].includes(code))return 'تعذر الوصول إلى خدمة المدرسة. اتصل بشبكة الكمبيوتر وأبق الخادم يعمل؛ الإنترنت ليس مطلوبًا داخل المدرسة. استخدم «فحص اتصال المدرسة» لمعرفة المسار. ['+code+']';
 return String(error?.message||error||'تعذر الدخول');
}
async function checkLoginConnection436(){
 if(loginCheckBusy436)return;loginCheckBusy436=true;const box=d.getElementById('schoolLoginConnection436'),input=d.getElementById('spLoginSchoolCode');
 try{const code=w.SchoolSyncProfileCore.schoolCode(input?.value||'');if(!w.SchoolSyncProfileCore.schoolValid(code))throw Error('أدخل رمز المدرسة الظاهر في كمبيوتر المدير أولًا.');if(input)input.value=code;if(box)box.textContent='جارٍ فحص هوية خدمة المدرسة دون إرسال اسم المستخدم أو كلمة المرور…';
  const out=await native('login-check',{schoolId:code});if(box)box.textContent=out.ready?(out.route==='local'?'خادم المدرسة المحلي جاهز — لا تحتاج إلى الإنترنت.':'خادم المدرسة جاهز عبر قناة الإنترنت المقترنة.'):(out.message||'لم تُجهز وجهة موثوقة لهذه المدرسة على الجهاز.');
 }catch(e){if(box)box.textContent=String(e.message)+' ['+String(e.code||'CONNECTION_CHECK')+']';}finally{loginCheckBusy436=false;}
}
function installLoginCheck436(){const form=d.getElementById('spLoginForm');if(!form||d.getElementById('schoolLoginConnection436')||w.__schoolNativeHost!==true)return;const section=d.createElement('section');section.className='hy436-login-check';const button=d.createElement('button');button.type='button';button.textContent='فحص اتصال المدرسة';button.dataset.schoolConnectionCheck436='1';const status=d.createElement('p');status.id='schoolLoginConnection436';status.setAttribute('role','status');status.textContent='تحديث الاتصال 436 — داخل شبكة المدرسة لا يلزم إنترنت.';section.appendChild(button);section.appendChild(status);form.appendChild(section);}
function networkChanged436(){clearTimeout(networkTimer436);networkTimer436=setTimeout(()=>{if(!w.currentUser||w.SchoolEntryIsolation?.demo||d.hidden)return;d.dispatchEvent(new CustomEvent('school-network-changed436',{detail:{source:'native-network'}}));},350);}
d.addEventListener('click',e=>{if(e.target.closest?.('[data-school-connection-check436]')){e.preventDefault();void checkLoginConnection436();}});
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',installLoginCheck436,{once:true});else installLoginCheck436();
w.SchoolHybrid435={profile,canUseLocal,blocked,receive,prepareLogin,pairDescriptor,panel,run,localWorkspace,wifiState:wifiState435,loginFailure,checkLoginConnection:checkLoginConnection436,networkChanged436,patch:'TeacherSync436'};`;
 return one(s,marker,additions);
});
change('Resources/Raw/hybrid-school435.css',s=>s+'\n.hy436-login-check{margin-block:10px;border-top:1px solid #d7e2ec;padding-block-start:8px;direction:rtl;text-align:start}.hy436-login-check button{font:inherit;min-height:42px;padding:8px 12px}.hy436-login-check p{font-size:13px;line-height:1.7;overflow-wrap:anywhere}\n');
change('HybridProfile435.cs',s=>one(s,'    internal static bool PrivateV4(string host)',`    internal static string NormalizeSchoolCode(string value)
    {
        var clean = Regex.Replace((value ?? "").Normalize(NormalizationForm.FormKC), "[\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2069\\ufeff]", "").Trim();
        clean = Regex.Replace(clean, "[\\u2010-\\u2015\\u2212\\ufe63\\uff0d]", "-");
        clean = Regex.Replace(clean, "[٠-٩]", m => ((int)m.Value[0] - 1632).ToString(System.Globalization.CultureInfo.InvariantCulture));
        clean = Regex.Replace(clean, "[۰-۹]", m => ((int)m.Value[0] - 1776).ToString(System.Globalization.CultureInfo.InvariantCulture));
        return clean.ToUpperInvariant();
    }
    internal static bool PrivateV4(string host)`));
change('PackagedSchoolConnection435.cs',s=>one(s,'    internal static HybridProfile435? ForSchool(string schoolId)','    internal static string SchoolId => Profile.Value?.SchoolId ?? "";\n    internal static HybridProfile435? ForSchool(string schoolId)'));
change('MainPage.Hybrid435.cs',s=>{
 s=one(s,'"pair" or "login-profile" or "read"','"pair" or "login-profile" or "login-check" or "read"');
 s=one(s,'if (action == "login-profile")','if (action is "login-profile" or "login-check")');
 s=one(s,'var requested = WorkspacePolicy.Text(q, "schoolId").Trim().ToUpperInvariant();','var requested = HybridProfile435.NormalizeSchoolCode(WorkspacePolicy.Text(q, "schoolId"));');
 s=one(s,'if (profile is null) result = new { ok = true, schoolId = requested, profile = (object?)null };',`if (profile is null)
                {
                    if (PackagedSchoolConnection435.SchoolId.Length > 0)
                        throw new HybridConnectionProblem436("SCHOOL_CODE_NOT_PAIRED", "رمز المدرسة لا يطابق المدرسة المهيأة في هذا التطبيق. انسخ رمز المدرسة من كمبيوتر المدير، أو استخدم بطاقة ربط المدرسة الصحيحة؛ لم تُرسل كلمة المرور إلى موقع آخر.");
                    result = new { ok = true, ready = false, schoolId = requested, profile = (object?)null, message = "هذه النسخة لا تحتوي اتصالًا مقترنًا لهذه المدرسة. استخدم بطاقة SCH1 العامة من الإدارة لأول ربط فقط." };
                }`);
 s=one(s,'                        if (profile.CloudEndpoint.Length > 0) await HybridHttpTransport435.VerifyCloudAsync(profile, deadline.Token);','                        // A successful local first login must not depend on Internet relay availability.');
 s=one(s,'result = new { ok = true, profile, schoolId = requested, route = saved is null ? "local" : "remembered", cloudReplicaReady = false };',`if (action == "login-check")
                    {
                        deadline.CancelAfter(TimeSpan.FromSeconds(12));
                        var checkedRoute = await HybridHttpTransport435.VerifyAsync(profile, deadline.Token);
                        result = new { ok = true, ready = true, profile, schoolId = requested, route = checkedRoute, remoteConfigured = profile.CloudEndpoint.Length > 0, cloudReplicaReady = false };
                    }
                    else result = new { ok = true, profile, schoolId = requested, route = saved is null ? "local" : "remembered", cloudReplicaReady = false };`);
 const a='            var message = e is InvalidOperationException or InvalidDataException ? e.Message : "تعذر اعتماد الشبكة المحلية. افحص بث Wi-Fi وخدمة الكمبيوتر وبصمة الشهادة. لم يُحذف سجل أو إقرار.";';
 const b=`            var failure = HybridConnectionProblem436.Describe(e);
            var message = e is InvalidOperationException or InvalidDataException ? e.Message : failure.Message;`;
 s=one(s,a,b);return one(s,'JsonSerializer.Serialize(new { ok = false, message })','JsonSerializer.Serialize(new { ok = false, code = failure.Code, message })');
});
change('HybridHttpTransport435.cs',s=>one(s,'    internal static string LastRoute { get; private set; } = "";','    internal static string LastRoute { get; private set; } = "";\n    internal static void InvalidateRoutes436()\n    {\n        foreach (var pair in Pool.Values) Interlocked.Exchange(ref pair.LocalVerifiedUntil, 0);\n        LastRoute = ""; // Never dispose in-flight requests or resend writes on a new route.\n    }'));
change('Resources/Raw/admin-auto-sync.js',s=>one(s,"window.addEventListener('online',resume);","window.addEventListener('online',resume);\ndocument.addEventListener('school-network-changed436',()=>{if(paused||document.hidden||!admin())return;nextAttempt=0;schedule(150);});"));
change('Resources/Raw/office-sync.js',s=>one(s,"w.addEventListener('online',()=>{if(!paused403){next=0;schedule403(100);}});","w.addEventListener('online',()=>{if(!paused403){next=0;schedule403(100);}});\nd.addEventListener('school-network-changed436',()=>{if(!paused403&&eligible(w.currentUser)&&!d.hidden){next=0;schedule403(150);}});"));
change('Tests/StockWifi4352/Native/Program.cs',s=>one(s,'        if(!memory.ToArray().SequenceEqual(await File.ReadAllBytesAsync(sourceFile)))','        var actualResource = memory.ToArray();\n        var expectedResource = await File.ReadAllBytesAsync(sourceFile);\n        if(!actualResource.SequenceEqual(expectedResource))'));
// Validate all transformations before writing any of them; no blind partial patch.
for(const [n,x] of updates)if(fs.readFileSync(path.join(root,n),'utf8')!==x.before)throw Error('Source changed during patch: '+n);
for(const [n,x] of updates)fs.writeFileSync(path.join(root,n),x.after);
console.log(JSON.stringify({modified:[...updates.keys()],passwordNormalization:false,accountDataChanged:false,cloudDeployment:false}));
