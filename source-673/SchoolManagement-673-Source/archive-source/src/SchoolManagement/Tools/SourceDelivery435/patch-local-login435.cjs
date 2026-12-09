'use strict';
// Narrow LAN login fix. No database writes, no server changes, no secret exports.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),backup=path.join(root,'artifacts/Maintenance435/LocalLogin4351/Before');
const changes=[];
function edit(name,fn){const file=path.join(root,name),before=fs.readFileSync(file,'utf8');const text=before.replace(/\r\n/g,'\n');const result=fn(text);assert.notEqual(result,text,'No change: '+name);const save=path.join(backup,name);fs.mkdirSync(path.dirname(save),{recursive:true});assert(!fs.existsSync(save),'Backup exists: '+name);fs.writeFileSync(save,before);const after=before.includes('\r\n')?result.replace(/\n/g,'\r\n'):result;fs.writeFileSync(file,after);changes.push({path:name,before:crypto.createHash('sha256').update(before).digest('hex'),after:crypto.createHash('sha256').update(after).digest('hex')});}
function once(s,a,b){assert.equal(s.split(a).length,2,'Unexpected source block: '+a.slice(0,100));return s.replace(a,b);}
edit('SchoolManagement.Mobile.csproj',s=>once(s,'  <ItemGroup>\n    <MauiIcon',`  <!-- Optional PUBLIC per-school routing; never package the private host configuration. -->
  <PropertyGroup>
    <SchoolLocalProfile435 Condition="'$(SchoolLocalProfile435)' == '' and Exists('$(MSBuildProjectDirectory)\\school-connection.public.json')">$(MSBuildProjectDirectory)\\school-connection.public.json</SchoolLocalProfile435>
  </PropertyGroup>
  <ItemGroup Condition="'$(SchoolLocalProfile435)' != ''">
    <EmbeddedResource Include="$(SchoolLocalProfile435)" LogicalName="SchoolPackaged/school-connection.public.json" />
  </ItemGroup>
  <ItemGroup>
    <MauiIcon`));
edit('MainPage.Hybrid435.cs',s=>{
 s=once(s,'("pair" or "read" or "probe" or "wifi-start" or "wifi-stop" or "wifi-status")','("pair" or "login-profile" or "read" or "probe" or "wifi-start" or "wifi-stop" or "wifi-status")');
 s=once(s,'            if (action == "pair")',`            if (action == "login-profile")
            {
                // This lookup receives only a school code, never login credentials.
                foreach (var property in q.EnumerateObject())
                    if (property.Name is not ("action" or "schoolId")) throw new InvalidDataException("طلب اتصال المدرسة يحتوي حقولاً غير مسموحة.");
                var requested = WorkspacePolicy.Text(q, "schoolId").Trim().ToUpperInvariant();
                if (!System.Text.RegularExpressions.Regex.IsMatch(requested, "^SCH-[A-Z2-9]{6,24}$")) throw new InvalidDataException("أدخل رمز المدرسة الصحيح.");
                var saved = HybridProfileStore435.Read(requested);
                var profile = saved ?? PackagedSchoolConnection435.ForSchool(requested);
                if (profile is null) result = new { ok = true, schoolId = requested, profile = (object?)null };
                else
                {
                    if (Flag("logged")) throw new InvalidOperationException("سجّل الخروج قبل تغيير اتصال الدخول.");
                    if ((Flag("locked") || Flag("records") || Flag("linked")) && requested != school)
                        throw new InvalidOperationException("الجهاز يحتوي مدرسة أخرى؛ لم تتغير بياناته أو وجهته.");
                    var currentEndpoint = WorkspacePolicy.Text(s, "endpoint");
                    if (Flag("linked") && currentEndpoint != profile.LocalEndpoint)
                        throw new InvalidOperationException("هذه المدرسة مرتبطة بخادم مختلف؛ لم يُحوّل اتصالها تلقائيًا.");
                    if (saved is null)
                    {
                        // The profile came from the installed package. Verify its exact
                        // TLS pin and school authority before saving trust or sending passwords.
                        deadline.CancelAfter(TimeSpan.FromSeconds(20));
                        await HybridHttpTransport435.VerifyLocalAsync(profile, deadline.Token);
                        if (profile.CloudEndpoint.Length > 0) await HybridHttpTransport435.VerifyCloudAsync(profile, deadline.Token);
                        if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                            throw new InvalidOperationException("تغيّرت جلسة المدرسة أثناء تجهيز الاتصال؛ أعد الدخول.");
                        HybridProfileStore435.Save(profile);
                    }
                    // A remembered connection needs no internet probe to reopen cached data.
                    result = new { ok = true, profile, schoolId = requested, route = saved is null ? "local" : "remembered", cloudReplicaReady = false };
                }
            }
            else if (action == "pair")`);
 return s;
});
edit('Resources/Raw/hybrid-school435.js',s=>{
 const insert=`// Resolve only native-paired or build-time public school identity. No discovery scan,
// no directory request, no password, and no administrator key in this call.
async function prepareLogin(schoolId,endpoint=''){
 const id=String(schoolId||'').trim().toUpperCase();
 if(w.__schoolNativeHost!==true||w.SchoolEntryIsolation?.demo||!/^SCH-[A-Z2-9]{6,24}$/.test(id))return null;
 const data=w.db,actor=w.currentUser,epoch=w.__workspaceEpoch;
 const out=await native('login-profile',{schoolId:id});
 if(data!==w.db||actor!==w.currentUser||epoch!==w.__workspaceEpoch)throw Error('تغيرت جلسة الجهاز أثناء تجهيز دخول المدرسة.');
 if(!out.profile)return null;
 const p=C.profile(out.profile);if(p.schoolId!==id||out.schoolId!==id)throw Error('ملف الدخول لا يطابق رمز المدرسة؛ لم تُرسل كلمة المرور.');
 const selected=String(endpoint||'').trim();
 if(selected&&selected!==p.localEndpoint&&selected!==w.SchoolServer?.defaultEndpoint)throw Error('وجهة الدخول المحددة لا تطابق المدرسة المحلية؛ لم يتغير الربط.');
 remember(p);return {endpoint:p.localEndpoint,schoolId:id};
}
`;
 s=once(s,'async function pairDescriptor(info)',insert+'async function pairDescriptor(info)');
 s=once(s,'w.SchoolHybrid435={profile,canUseLocal,blocked,receive,pairDescriptor,panel,run,localWorkspace};','w.SchoolHybrid435={profile,canUseLocal,blocked,receive,prepareLogin,pairDescriptor,panel,run,localWorkspace};');
 return s;
});
edit('Resources/Raw/index.html',s=>{
 const start=s.indexOf('async function loginOneDevice(credentials)'),end=s.indexOf('\nAPI.login=loginOneDevice;',start);assert(start>0&&end>start);let part=s.slice(start,end);
 const anchor='cfg=window.SchoolServer.config(syncConfig()); if(credentials?.connectAccount===true';
 const replacement=`cfg=window.SchoolServer.config(syncConfig());
 // Bind the requested school before checking Internet availability. A LAN is a
 // reachable school service even when Android reports no public Internet.
 if(credentials?.connectAccount===true&&window.SchoolHybrid435?.prepareLogin){
  const requested=String(credentials.schoolId||'').trim().toUpperCase();
  const selected=String(credentials.endpoint||cfg.endpoint||'');
  const lan=await window.SchoolHybrid435.prepareLogin(requested,selected);
  if(lan){credentials={...credentials,endpoint:lan.endpoint};if(String(cfg.schoolId||'').toUpperCase()===requested)cfg.endpoint=lan.endpoint;}
 }
 if(credentials?.connectAccount===true`;
 part=once(part,anchor,replacement);
 part=part.replaceAll('window.SchoolHybrid435?.canUseLocal?.()','window.SchoolHybrid435?.canUseLocal?.(credentials?.schoolId||cfg.schoolId)');
 part=part.replaceAll('اتصل بالإنترنت لربط حساب المدرسة أول مرة.','اتصل بشبكة كمبيوتر المدرسة أو بالإنترنت للوصول إلى خدمتها. حدّث نسخة الدخول المحلي إذا لم يتعرف الهاتف على الشبكة.');
 part=part.replaceAll('اتصل بالإنترنت لأول دخول فقط.','اتصل بخادم المدرسة عبر شبكتها المحلية، أو بالإنترنت إذا كانت المدرسة مرتبطة بموقع.');
 return s.slice(0,start)+part+s.slice(end);
});
edit('Resources/Raw/school-server.js',s=>once(s," const endpoint=config?.endpoint||packaged.endpoint;\n const directory417=window.SchoolAccountDirectory;",` const endpoint=config?.endpoint||packaged.endpoint;
 const local435=await window.SchoolHybrid435?.prepareLogin?.(body.schoolId||config?.schoolId||'',endpoint);
 if(local435)return local435.endpoint;
 const directory417=window.SchoolAccountDirectory;`));
// Multi-school parents keep their isolation rules. The existing native pairing
// guard rejects a foreign workspace; do not widen that authorization here.
fs.mkdirSync(path.join(root,'artifacts/LocalLogin435'),{recursive:true});
fs.writeFileSync(path.join(root,'artifacts/LocalLogin435/SOURCE_CHANGES.json'),JSON.stringify({changes,backup,databasesModified:false,serverModified:false,productionIdentityChanged:false},null,2));
console.log(JSON.stringify({modified:changes.length,backup,publicProfileOnly:true,administrativeAuthorizationUnchanged:true}));
