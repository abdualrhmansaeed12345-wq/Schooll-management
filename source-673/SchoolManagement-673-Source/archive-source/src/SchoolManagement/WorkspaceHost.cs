using System;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    private bool _demoWorkspace;
    private bool _workspaceSwitchBusy;
    private bool _officialCache;
    private string _demoRole = "";
    private string _workspaceEpoch = Guid.NewGuid().ToString("N");
    private string _verifiedOfficialUser = "";
    private string _verifiedOfficialSchool = "";
    private bool _verifiedOfficialManager495;
    private string WorkspaceLockFile => Path.Combine(SchoolStorage.AppDataDirectory,"school-official-workspace.lock");
    private bool OfficialWorkspaceLocked => WorkspacePolicy.Locked427(OperatingSystem.IsWindows(), _officialCache, Preferences.Default.Get(WorkspacePolicy.LockKey,false), File.Exists(WorkspaceLockFile));
    private string _schoolWorkspace = SelectedSchool720();
    private string _accountWorkspace495 = WorkspacePolicy.SelectedAccount495(SchoolStorage.AppDataDirectory, Preferences.Default.Get("school.workspace.selected-school.v289", ""), Preferences.Default.Get("school.workspace.selected-account.v495", ""));
    private bool _schoolWorkspaceReady;
    private string _parentLogin290="null";
    private string WorkspaceFileName => _demoWorkspace ? WorkspacePolicy.DemoFile : _accountWorkspace495.Length > 0 ? WorkspacePolicy.AccountFile495(_schoolWorkspace, _accountWorkspace495) : string.IsNullOrEmpty(_schoolWorkspace) ? WorkspacePolicy.OfficialFile : SelectedManagerFile720(_schoolWorkspace) is { Length: > 0 } managerFile ? managerFile : WorkspacePolicy.SchoolFile(_schoolWorkspace);
    private async Task WorkspaceReply(string id, bool ok, string message="")
    {
        await _webView.EvaluateJavaScriptAsync("window.SchoolWorkspaceEntry?.receive("+JsonSerializer.Serialize(id)+","+JsonSerializer.Serialize(new {ok,message})+");");
    }
    private async Task HandleWorkspaceCommandAsync(string url)
    {
        var id=GetQueryValue(url,"id");
        try
        {
            if(GetQueryValue(url,"epoch")!=_workspaceEpoch)throw new InvalidOperationException("انتهت صلاحية هذه الشاشة. أعد المحاولة.");
            if(url.StartsWith("schoolapp://workspace-school-read489?",StringComparison.OrdinalIgnoreCase)||url.StartsWith("schoolapp://workspace-school-login489?",StringComparison.OrdinalIgnoreCase)){await HandleSchoolWorkspace489Async(url);return;}
            if(url.StartsWith("schoolapp://workspace-school?",StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("أدخل حساب ولي الأمر وكلمة المرور ورمز المدرسة؛ لا تتغير المساحة قبل التحقق من الحساب.");
            if(url.StartsWith("schoolapp://workspace-parent-read?",StringComparison.OrdinalIgnoreCase))
            {
#if WINDOWS
                throw new InvalidOperationException("تبديل المدارس متاح لولي الأمر في تطبيق الجوال فقط.");
#else
                var code=GetQueryValue(url,"schoolId").Trim().ToUpperInvariant();var username=GetQueryValue(url,"username");
                if(!WorkspacePolicy.ValidSchool(code)||_demoWorkspace)throw new InvalidOperationException("رمز المدرسة غير صالح.");
                var workspaceFile=WorkspacePolicy.SchoolFile(code);
                object result=new{ok=true};
                var bytes=ReadWorkspaceBytes292(workspaceFile);
                if(bytes is { Length: > 0 } && bytes.LongLength<=MaxNativeDatabaseBytes){
                    using var data=JsonDocument.Parse(bytes);
                    if(WorkspacePolicy.School(data.RootElement)!=code)throw new InvalidDataException("هوية نسخة المدرسة المحفوظة لا تطابق ملفها؛ لم تُستبدل البيانات.");
                    result=new{ok=true,cacheHash=WorkspaceHash292(bytes)};
                    if(WorkspacePolicy.ParentAccount(data.RootElement,username))result=new{ok=true,database=data.RootElement.Clone(),cacheHash=WorkspaceHash292(bytes)};
                }
                await _webView.EvaluateJavaScriptAsync("window.SchoolWorkspaceEntry?.receive("+JsonSerializer.Serialize(id)+","+JsonSerializer.Serialize(result)+");");return;
#endif
            }
            if(url.StartsWith("schoolapp://workspace-parent-login?",StringComparison.OrdinalIgnoreCase))
            {
#if WINDOWS
                throw new InvalidOperationException("تبديل المدارس متاح لولي الأمر في تطبيق الجوال فقط.");
#else
                if(_workspaceSwitchBusy||_loadLock.CurrentCount==0||_demoWorkspace)throw new InvalidOperationException("انتظر اكتمال الشاشة.");
                if(NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!window.currentUser)"))=="true")throw new InvalidOperationException("سجّل الخروج قبل الدخول إلى مدرسة أخرى.");
                var parentEpoch487=_workspaceEpoch;var parentFile487=WorkspaceFileName;
                var text=await ReadUtf8JavaScriptAsync("JSON.stringify(window.__workspaceParentLogin290)");using var transfer=JsonDocument.Parse(text);var t=transfer.RootElement;
                if(parentEpoch487!=_workspaceEpoch||parentFile487!=WorkspaceFileName||_workspaceSwitchBusy)throw new InvalidOperationException("تغيرت مساحة المدرسة أثناء الدخول؛ أعد المحاولة.");
                var school=WorkspacePolicy.Text(t,"schoolId").ToUpperInvariant();var username=WorkspacePolicy.Text(t,"username");var password=WorkspacePolicy.Text(t,"password");var incoming=t.GetProperty("database");
                if(!WorkspacePolicy.ValidSchool(school)||password.Length==0||password.Length>128||WorkspacePolicy.School(incoming)!=school||!WorkspacePolicy.ParentAccount(incoming,username))throw new InvalidOperationException("لا يوجد حساب ولي أمر صالح لهذه المدرسة.");
                var workspaceFile=WorkspacePolicy.SchoolFile(school);byte[] bytes;
                var hash=WorkspacePolicy.Text(t,"cacheHash");
                if(hash.Length>0){
                    bytes=ReadWorkspaceBytes292(workspaceFile)??throw new InvalidOperationException("لا توجد نسخة محلية لهذه المدرسة. أعد تنزيلها ثم حاول.");
                    if(WorkspaceHash292(bytes)!=hash)throw new InvalidOperationException("تغيرت نسخة المدرسة المحلية؛ أعد المحاولة.");
                }else{
                    if(!string.Equals(username,_verifiedOfficialUser,StringComparison.OrdinalIgnoreCase)||school!=_verifiedOfficialSchool)throw new InvalidOperationException("لم يؤكد خادم المدرسة حساب ولي الأمر.");
                    bytes=Encoding.UTF8.GetBytes(incoming.GetRawText());
                }
                _workspaceSwitchBusy=true;
                try{
                    await _webView.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();document.activeElement?.blur();");
                    await FlushDatabaseAsync();if(_saveTask!=null)await _saveTask;
                    if(string.IsNullOrEmpty(_schoolWorkspace)){
                        var priorBytes=ReadWorkspaceBytes292(WorkspacePolicy.OfficialFile);
                        if(priorBytes is { Length: > 0 }){
                            using var old=JsonDocument.Parse(priorBytes);var oldSchool=WorkspacePolicy.School(old.RootElement);
                            var oldUser=old.RootElement.TryGetProperty("settings",out var oldSettings)&&oldSettings.TryGetProperty("offlineAccount",out var oldAccount)?WorkspacePolicy.Text(oldAccount,"username"):"";
                            if(WorkspacePolicy.ValidSchool(oldSchool)&&oldSchool!=school&&WorkspacePolicy.ParentAccount(old.RootElement,oldUser))
                                SaveWorkspaceBytes292(WorkspacePolicy.SchoolFile(oldSchool),priorBytes,oldSchool,false,"workspace-archive");
                        }
                    }
                    if(parentEpoch487!=_workspaceEpoch||parentFile487!=WorkspaceFileName)throw new InvalidOperationException("تغيرت مساحة المدرسة أثناء الحفظ؛ أعد المحاولة.");
                    if(hash.Length==0){
                        var existing487=ReadWorkspaceBytes292(workspaceFile);var expected487=WorkspacePolicy.Text(t,"expectedCacheHash");
                        var actual487=existing487 is {Length:>0}?WorkspaceHash292(existing487):"";
                        if(actual487!=expected487)throw new InvalidOperationException("تغيرت نسخة المدرسة المطلوبة أثناء الدخول؛ احتُفظ بالبيانات، أعد المحاولة.");
                        if(existing487 is {Length:>0}){using var prior487=JsonDocument.Parse(existing487);WorkspacePolicy.AssertParentReplacement487(prior487.RootElement,incoming,username);}
                        SaveWorkspaceBytes292(workspaceFile,bytes,school,false,"parent-login-download");
                    }
                    await SecureStorage.Default.SetAsync(NativeSessionCredentialKey,JsonSerializer.Serialize(new{username,password,schoolId=school}));
                    _parentLogin290=JsonSerializer.Serialize(new{username,password,schoolId=school});
                    Preferences.Default.Remove(ManagerSelection720);_schoolWorkspace=school;_accountWorkspace495="";Preferences.Default.Remove("school.workspace.selected-account.v495");_schoolWorkspaceReady=true;Preferences.Default.Set("school.workspace.selected-school.v289",school);
                    _pageReady=false;_workspaceEpoch=Guid.NewGuid().ToString("N");_verifiedOfficialUser="";_verifiedOfficialSchool="";_verifiedOfficialManager495=false;
                    await LoadApplicationHtmlAsync();
                }finally{_workspaceSwitchBusy=false;}
                return;
#endif
            }
            if(url.StartsWith("schoolapp://workspace-logout?",StringComparison.OrdinalIgnoreCase))
            {
                if(_workspaceSwitchBusy || _loadLock.CurrentCount==0)throw new InvalidOperationException("انتظر اكتمال الشاشة ثم أعد تسجيل الخروج.");
                _workspaceSwitchBusy=true;
                try
                {
                    await _webView.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();document.activeElement?.blur();");
                    await FlushDatabaseAsync();if(_saveTask!=null)await _saveTask;
                    SecureStorage.Default.Remove(NativeSessionCredentialKey);
#if ANDROID || WINDOWS
                    if(!_demoWorkspace)await SchoolNotificationService.ClearAsync();
#endif
                    var leavingDemo=_demoWorkspace;
                    _demoWorkspace=false;_demoRole="";_parentLogin290="null";
                    _workspaceEpoch=Guid.NewGuid().ToString("N");_verifiedOfficialUser="";_verifiedOfficialSchool="";_verifiedOfficialManager495=false;
                    // Never remove the permanent official lock or either data file.
                    if(leavingDemo){_pageReady=false;await LoadApplicationHtmlAsync();}
                    else
                    {
                        // The flushed official workspace remains mounted. Reloading
                        // its full HTML/snapshot on every logout exhausted WebView memory.
                        await _webView.EvaluateJavaScriptAsync("window.__workspaceEpoch="+JsonSerializer.Serialize(_workspaceEpoch)+";");
                        await WorkspaceReply(id,true);
                    }
                }
                finally{_workspaceSwitchBusy=false;}
                return;
            }
            if(url.StartsWith("schoolapp://workspace-commit",StringComparison.OrdinalIgnoreCase))
            {
                if(_demoWorkspace)throw new InvalidOperationException("الحساب التجريبي لا يفعّل حساب المدرسة.");
                var identity=await ReadUtf8JavaScriptAsync("JSON.stringify({username:window.currentUser?.username||'',schoolId:window.db?.settings?.schoolCode||window.db?.v12?.tenant?.schoolId||'',demo:window.db?.settings?.demoOffline===true,active:window.currentUser?.active!==false})");
                using var doc=JsonDocument.Parse(identity);var u=doc.RootElement;var username=WorkspacePolicy.Text(u,"username");var school=WorkspacePolicy.Text(u,"schoolId");
                if(username.Length==0||school.Length==0||u.GetProperty("demo").GetBoolean()||!u.GetProperty("active").GetBoolean())throw new InvalidOperationException("لا توجد جلسة مدرسة صالحة.");
                if((!OfficialWorkspaceLocked || !string.IsNullOrEmpty(_schoolWorkspace)&&!_schoolWorkspaceReady) && (!string.Equals(username,_verifiedOfficialUser,StringComparison.OrdinalIgnoreCase)||school!=_verifiedOfficialSchool))throw new InvalidOperationException("لم يؤكد خادم المدرسة صحة هذا الحساب.");
                await FlushDatabaseAsync(); if(_saveTask!=null)await _saveTask;
                Directory.CreateDirectory(SchoolStorage.AppDataDirectory);
                bool sameSchoolLock = false;
                if (File.Exists(WorkspaceLockFile))
                {
                    try
                    {
                        using var previous = JsonDocument.Parse(await File.ReadAllTextAsync(WorkspaceLockFile));
                        var marker = previous.RootElement;
                        sameSchoolLock = marker.ValueKind == JsonValueKind.Object &&
                            marker.TryGetProperty("schoolId", out var owner) && owner.ValueKind == JsonValueKind.String &&
                            owner.GetString() == school && marker.TryGetProperty("lockedAt", out var since) &&
                            since.ValueKind == JsonValueKind.String && since.TryGetDateTimeOffset(out _);
                    }
                    catch (JsonException) { /* Rewrite the invalid marker after the normal session checks. */ }
                }
                if (!sameSchoolLock)
                {
                    var temp=WorkspaceLockFile+".tmp";
                    await File.WriteAllTextAsync(temp,JsonSerializer.Serialize(new{schoolId=school,lockedAt=DateTimeOffset.UtcNow}),new UTF8Encoding(false));
                    File.Move(temp,WorkspaceLockFile,true);
                }
                Preferences.Default.Set(WorkspacePolicy.LockKey,true);_officialCache=true;_schoolWorkspaceReady=true;
                await WorkspaceReply(id,true);return;
            }
            if(!url.StartsWith("schoolapp://workspace-switch",StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("طلب مساحة عمل غير معروف.");
            if(_workspaceSwitchBusy || _loadLock.CurrentCount==0)throw new InvalidOperationException("انتظر اكتمال تحميل الشاشة.");
            var target=GetQueryValue(url,"mode");var demo=target=="demo";if(target!="demo"&&target!="official")throw new InvalidOperationException("نوع الدخول غير صالح.");
            if(demo && OfficialWorkspaceLocked)throw new InvalidOperationException("تم اعتماد حساب المدرسة على هذا الجهاز؛ التجربة غير متاحة.");
            if(!_demoWorkspace && NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!window.currentUser)"))=="true")throw new InvalidOperationException("سجّل الخروج قبل تغيير مساحة العمل.");
            var role=GetQueryValue(url,"role");if(demo && role!="admin"&&role!="teacher"&&role!="parent"&&role!="student")throw new InvalidOperationException("الدور التجريبي غير معروف.");
            _workspaceSwitchBusy=true;
            try
            {
                await _webView.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();");
                await FlushDatabaseAsync();if(_saveTask!=null)await _saveTask;
                _pageReady=false;_demoWorkspace=demo;_demoRole=demo?role:"";_workspaceEpoch=Guid.NewGuid().ToString("N");
                _verifiedOfficialUser="";_verifiedOfficialSchool="";_verifiedOfficialManager495=false;
                await LoadApplicationHtmlAsync();
            }
            finally{_workspaceSwitchBusy=false;}
        }
        catch(SchoolDeviceApprovalRequired476 approval){await ShowDeviceApproval476Async(approval);await WorkspaceReply(id,false,"يلزم اعتماد الجهاز لهذه المدرسة؛ أعد الدخول بعد التصريح. بقيت المدارس السابقة محفوظة.");}
        catch(Exception ex){await WorkspaceReply(id,false,ex.Message);}
    }
    private bool AllowWorkspaceCommand(string url)
    {
        if(!_demoWorkspace)return true;
        // The demo can save only its own file and print fictional documents. It
        // never sends sync requests, saves real credentials, or imports school data.
        var host=new Uri(url).Host.ToLowerInvariant();
        return host=="db-save"||host=="reload"||host=="exit"||host=="print"||host=="document-export"||host=="save-request"||host=="download"||host=="download-xlsx"||host=="asset"||host=="asset-save"||host=="share-text";
    }
}
