using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;
using Microsoft.Maui.Controls;
using Microsoft.Maui;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    // Account-level recovery can export only the selected school. The native
    // startup rescue screen remains available if the application cannot load.
    private async Task ShowSchoolRecovery489Async()
    {
        var view = _webView; var epoch = _workspaceEpoch; var file = WorkspaceFileName;
        var document = _documentReadiness313.Generation; var directory = SchoolStorage.AppDataDirectory;
        bool Current() => view == _webView && epoch == _workspaceEpoch && file == WorkspaceFileName &&
            directory == SchoolStorage.AppDataDirectory && _documentReadiness313.IsCurrent(document);
        if (!Current() || !await IsManagementSessionAsync())
            throw new InvalidOperationException("إدارة نسخ المدرسة متاحة لمدير المساحة المفتوحة فقط.");
        const string export = "تصدير نسخة المدرسة الحالية";
        const string restore = "استعادة نسخة المدرسة الحالية";
        const string independent = "استعادة بعد الفرمتة أو تغيير الاستضافة";
        const string original = "الرجوع إلى مساحة البيانات الأصلية";
        var action = await LocalizedActions742("نسخ المدرسة واستعادتها", "إلغاء", null, export, restore, independent, original);
        if (!Current() || !await IsManagementSessionAsync())
            throw new InvalidOperationException("تغيّر حساب المدرسة أثناء اختيار النسخة.");
        if (action == export) await ExportPasswordFreeBackupAsync("School_Backup.smedb");
        else if (action == restore) await RestorePasswordFreeBackupAsync();
        else if (action == independent) await RestoreIndependent574Async(true);
        else if (action == original)
        {
            if (!SchoolStorage.RecoveredWorkspace387)
            {
                await ShowJsToastAsync("مساحة البيانات الأصلية مفتوحة حاليًا.");
                return;
            }
            await _webView.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();document.activeElement?.blur();");
            await FlushDatabaseAsync(); if (_saveTask is not null) await _saveTask;
            if (!Current()) throw new InvalidOperationException("تغيّرت مساحة المدرسة أثناء الحفظ.");
            AutomaticBackupService.Stop();
            _workspaceEpoch = Guid.NewGuid().ToString("N"); _pageReady = false;
            SchoolStorage.UseOriginalDirectory387();
            _schoolWorkspace = ""; _accountWorkspace495 = ""; _schoolWorkspaceReady = false; _demoWorkspace = false; _demoRole = ""; _officialCache = false;
            _verifiedOfficialUser = ""; _verifiedOfficialSchool = ""; _verifiedOfficialManager495=false; _parentLogin290 = "null";
            Microsoft.Maui.Storage.Preferences.Default.Remove("school.workspace.selected-school.v289");
            Microsoft.Maui.Storage.Preferences.Default.Remove("school.workspace.selected-account.v495");
            Microsoft.Maui.Storage.SecureStorage.Default.Remove(NativeSessionCredentialKey);
            await ReturnToLogin326Async();
        }
    }
    private sealed class RecoveryCredentialPage576 : ContentPage
    {
        internal readonly TaskCompletionSource<RecoveryCredentials576.Input?> Result = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly Entry _username = new() { Placeholder="اسم مستخدم مدير النظام", Keyboard=Keyboard.Email };
        private readonly Entry _password = new() { Placeholder="كلمة مرور المدير الأصلية", IsPassword=true };
        private readonly Entry _security = new() { Placeholder="رمز أمان المدرسة الأصلي", IsPassword=true };
        public RecoveryCredentialPage576()
        {
            Title="التحقق من استعادة المدرسة"; FlowDirection=FlowDirection.RightToLeft;
            var confirm=new Button {Text="التحقق وفتح النسخة"};
            var cancel=new Button {Text="إلغاء"};
            confirm.Clicked+=(_,_)=>{
                if(string.IsNullOrWhiteSpace(_username.Text)||string.IsNullOrEmpty(_password.Text)||string.IsNullOrWhiteSpace(_security.Text))return;
                var supplied=new RecoveryCredentials576.Input(_username.Text,_password.Text,_security.Text);
                _password.Text="";_security.Text="";Result.TrySetResult(supplied);
            };
            cancel.Clicked+=(_,_)=>Result.TrySetResult(null);
            Content=new ScrollView { Content=new VerticalStackLayout {Padding=new Thickness(20),Spacing=14,Children={
                new Label{Text="أدخل بيانات مدير النظام كما كانت وقت أخذ النسخة. رمز الدعوة لا يثبت ملكية المدرسة."},
                _username,_password,_security,confirm,cancel
            }}};
        }
        protected override void OnDisappearing(){_password.Text="";_security.Text="";Result.TrySetResult(null);base.OnDisappearing();}
    }
    private async Task<RecoveryCredentials576.Input?> AskRecoveryCredentials576Async()
    {
        var page=new RecoveryCredentialPage576();
        await Navigation.PushModalAsync(page);
        try{return await page.Result.Task;}
        finally{if(Navigation.ModalStack.Count>0&&ReferenceEquals(Navigation.ModalStack[Navigation.ModalStack.Count-1],page))await Navigation.PopModalAsync();}
    }
    private bool _independentRestoreBusy574;
    private async Task RestoreIndependent574Async(bool management)
    {
        if (_independentRestoreBusy574 || _manualRestoreBusy406) return;
        _independentRestoreBusy574 = true;
        var view = _webView; var epoch = _workspaceEpoch; var document = _documentReadiness313.Generation;
        var directory = SchoolStorage.AppDataDirectory; var fileName = WorkspaceFileName;
        RestoreProgress747? progress = null; bool paused = false, switched = false;
        string? selectedRecovery=null;
        bool Current() => _pageReady && view == _webView && epoch == _workspaceEpoch && fileName == WorkspaceFileName &&
            directory == SchoolStorage.AppDataDirectory && _documentReadiness313.IsCurrent(document) && !_demoWorkspace;
        async Task<bool> Allowed() => Current() && (management ? await IsManagementSessionAsync() :
            NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("String(!window.currentUser && !window.SchoolLogin?.isBusy?.())")) == "true");
        try
        {
            if (!await Allowed()) throw new InvalidOperationException("افتح استعادة النسخة من شاشة الدخول أو حساب مدير المدرسة.");
            var selected = await BackupSource.PickAsync("اختر النسخة المحلية الكاملة .smedb");
            if (selected is null) return;
            if (!await Allowed()) throw new InvalidOperationException("تغيرت جلسة الاسترداد؛ لم تتغير البيانات.");
            if (!management)
            {
                var destination = await LocalizedActions742("أين تريد استعادة المدرسة؟", "إلغاء", null,
                    "على هذا الجهاز", "على استضافتي عبر الإنترنت", "على خادم الكمبيوتر عبر LAN أو VPN");
                if (destination == "على خادم الكمبيوتر عبر LAN أو VPN")
                {
                    await LocalizedAlert742("استعادة على خادم المدرسة","انقل ملف .smedb إلى كمبيوتر الخادم. افتح SchoolSetup واختر خادم المدرسة ومدرسة قائمة برمزها الحالي. بعد اعتماد الجهاز اختر ربط المستخدمين ثم استعادة نسخة على خادم الكمبيوتر قبل إنشاء مساحة. بعد نجاح النقل استخدم بطاقة الربط الجديدة للدخول.","إغلاق");
                    return;
                }
                if (destination == "على استضافتي عبر الإنترنت")
                {
                    var credentials = await AskRecoveryCredentials576Async();
                    if (credentials is null || !await Allowed()) return;
                    progress=BeginRestoreProgress747(Current);
                    progress.Report("التحقق من هوية المدرسة وسلامة السجلات");
                    using var source = await selected.OpenReadAsync();
                    var verified = await Task.Run(() => RecoveryCredentials576.AssertArchive676Async(source, BackupCodec.HostedMaximumBytes726, credentials));
                    progress.Dispose();progress=null;
                    if (await Allowed()) await RestoreHostedFromApp577Async(selected, verified, credentials);
                    return;
                }
                if (destination != "على هذا الجهاز" || !await Allowed()) return;
            }
            var credentials576=await AskRecoveryCredentials576Async();
            if(credentials576 is null)return;
            if(!await Allowed())throw new InvalidOperationException("تغيرت جلسة الاسترداد قبل التحقق؛ لم تتغير البيانات.");
            progress=BeginRestoreProgress747(Current);
            RecoveryArchive387.Result restored;
            await using(var input=await selected.OpenReadAsync())
            {
                var spaces=Path.Combine(SchoolStorage.BaseDataDirectory,"RecoverySpaces387");
                restored=await Task.Run(()=>LegacyRecovery387.RestoreFromStream747(input,spaces,MaxNativeMappedImportBytes723,
                    allowDemo:false,credentials576:credentials576,progress:progress.Report));
            }
            progress.Report("تجهيز المدرسة المستعادة لإعادة الربط");
            var school = await Task.Run(() => LegacyRecovery387.PrepareForReconnect574(restored.Path, MaxNativeMappedImportBytes723));
            if (!await Allowed()) throw new InvalidOperationException("تغيرت جلسة الاسترداد؛ بقيت البيانات الأصلية.");
            var confirmed = await LocalizedAlert742("استعادة المدرسة من النسخة المحلية",
                "رمز المدرسة في النسخة: " + school + "\nستفتح هذه المدرسة في مساحة منفصلة. لن يُستبدل الأصل أو تُغير هوية النسخة. المزامنة متوقفة حتى تأكيد الربط، وقد يلزم اعتماد الجهاز أو الترخيص مجددًا. لا يُنقل أي إقرار إلى خادم آخر تلقائيًا.",
                "فتح النسخة المستعادة", "إلغاء");
            if (!confirmed) return;
            if (!await Allowed()) throw new InvalidOperationException("تغيرت جلسة الاسترداد قبل التأكيد.");
            await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();document.activeElement?.blur();");
            progress.Report("فتح المدرسة المستعادة");
            paused = true;
            await FlushDatabaseAsync(); if (_saveTask is not null) await _saveTask;
            if (!await Allowed()) throw new InvalidOperationException("تغيرت مساحة المدرسة أثناء حفظ الأصل.");
#if WINDOWS
            await Task.Run(() => SchoolDataBinding476.BindVerifiedArchive693(restored.Path, school));
            if (!await Allowed()) throw new InvalidOperationException("تغيرت جلسة الاستعادة قبل فتح المدرسة.");
#endif
            // No device grant or license is inherited from a different school.
            // Standard admission checks run at startup on the recovered directory.
            SchoolStorage.UseRecoveredDirectory387(restored.Path); switched = true; selectedRecovery=restored.Path;
            _workspaceEpoch = Guid.NewGuid().ToString("N"); _pageReady = false;
            AutomaticBackupService.Stop();
            _schoolWorkspace = ""; _accountWorkspace495 = ""; _schoolWorkspaceReady = false; _demoWorkspace = false; _demoRole = ""; _officialCache = false;
            _verifiedOfficialUser = ""; _verifiedOfficialSchool = ""; _verifiedOfficialManager495 = false; _parentLogin290 = "null";
            Preferences.Default.Remove("school.workspace.selected-school.v289");
            Preferences.Default.Remove("school.workspace.selected-account.v495");
            SecureStorage.Default.Remove(NativeSessionCredentialKey);
            _workspaceRecovery290 = "استعيدت المدرسة برمزها الأصلي في مساحة منفصلة. ادخل بحسابها السابق، ثم راجع إعدادات المزامنة واختبر رابط الخادم. لا تُحذف العمليات القديمة أو يُرفع شيء تلقائيًا.";
            await ReturnToLogin326Async();
        }
        catch (Exception error)
        {
            progress?.Dispose();
            if(switched&&selectedRecovery==SchoolStorage.AppDataDirectory&&view==_webView)
                ShowNativeRecovery387("تعذر فتح النسخة المستعادة. "+error.Message);
            else if (Current()) await LocalizedAlert742("تعذر فتح النسخة المستعادة",error.Message,"إغلاق");
            else System.Diagnostics.Debug.WriteLine("Independent recovery: " + error.GetType().Name);
        }
        finally
        {
            if (paused && !switched && Current()) try { await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.resumePolling();"); } catch { }
            progress?.Dispose();
            _independentRestoreBusy574 = false;
        }
    }

}

