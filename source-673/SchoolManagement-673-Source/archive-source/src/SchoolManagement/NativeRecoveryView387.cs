using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Maui.Controls;
using Microsoft.Maui.Graphics;
using Microsoft.Maui.Storage;
using Microsoft.Maui.ApplicationModel.DataTransfer;

namespace SchoolManagement.Mobile;

internal sealed class NativeRecoveryView387 : ContentView
{
    private readonly Label _status;
    private readonly ActivityIndicator _working=new() { IsVisible=false };
    private readonly Entry _password;
    private readonly Entry _manager576 = new() { Placeholder="اسم مدير النظام للنسخة القديمة" };
    private readonly Entry _managerPassword576 = new() { Placeholder="كلمة مرور المدير الأصلية", IsPassword=true };
    private readonly Entry _security576 = new() { Placeholder="رمز أمان المدرسة الأصلي", IsPassword=true };
    private readonly VerticalStackLayout _actions;
    private readonly Func<Task> _retry;
    internal bool Busy { get; private set; }
    internal NativeRecoveryView387(Func<Task> retry, string reason)
    {
        _retry = retry; FlowDirection = SchoolUiLanguage742.Language == "en" ? Microsoft.Maui.FlowDirection.LeftToRight : Microsoft.Maui.FlowDirection.RightToLeft;
        BackgroundColor = Color.FromArgb("#F2F8FC");
        _status = new Label { Text = reason, TextColor = Color.FromArgb("#083B64"), FontSize = 15 };
        _password = new Entry { IsPassword = true, Placeholder = SchoolUiLanguage742.Text("كلمة مرور نسخة الإنقاذ —12 حرفًا على الأقل"), AutomationId = "recoveryPassword387" };
        _actions = new VerticalStackLayout { Spacing = 9 };
        Add("إعادة محاولة تشغيل الواجهة", async () => await _retry());
        Add("إنشاء وتصدير نسخة إنقاذ مشفرة", ExportAsync);
        Add("استعادة نسخة محفوظة في مساحة منفصلة", RestoreAsync);
        Add("استعادة أحدث نسخة حماية محلية", RestoreLocalAsync);
        Add("الرجوع إلى مساحة البيانات الأصلية", async () => { SchoolStorage.UseOriginalDirectory387(); await _retry(); });
        Content = new ScrollView { Content = new VerticalStackLayout { Padding = new Microsoft.Maui.Thickness(22), Spacing = 14, Children = {
            new Label { Text = SchoolUiLanguage742.Text("استرداد النظام وحماية البيانات"), FontSize = 23, FontAttributes = FontAttributes.Bold, TextColor = Color.FromArgb("#083B64") },
            new Label { Text = SchoolUiLanguage742.Text("هذه شاشة أصلية تعمل دون صفحة HTML. لا تمسح بيانات التطبيق. النسخة تحفظ ما ثبت على القرص؛ المدخلات التي لم يقر الجهاز حفظها ليست مضمونة."), FontSize = 14 }, _status, _working, _password, _manager576, _managerPassword576, _security576, _actions,
            new Label { Text = SchoolUiLanguage742.Text("الاستعادة تفتح نسخة منفصلة وتحفظ المساحة الأصلية كما هي. احتفظ بكلمة مرور النسخة؛ لا تُرفع النسخة إلى الخادم تلقائيًا."), FontSize = 13 } } } };
    }
    private async Task RestoreLocalAsync()
    {
        var data = SchoolStorage.AppDataDirectory;
        var directory = Path.Combine(data, "RecoveryBackups387");
        var latest = Directory.Exists(directory) ? System.Linq.Enumerable.FirstOrDefault(System.Linq.Enumerable.OrderByDescending(Directory.EnumerateFiles(directory, "Committed387-*.smrec"), File.GetLastWriteTimeUtc)) : null;
        if (latest == null) { _status.Text = SchoolUiLanguage742.Text("لا توجد نسخة حماية محلية مكتملة. يمكنك تصدير الأصل أو استعادة نسخة محفوظة."); return; }
        // Explicit recovery never merges a snapshot into a newer workspace. The
        // complete original remains selectable, with its queue and revisions.
        _status.Text=SchoolUiLanguage742.Text("التحقق من هوية المدرسة وسلامة السجلات");
        var key = await NativeRecoveryBackup387.KeyAsync();
        var spaces = Path.Combine(SchoolStorage.BaseDataDirectory, "RecoverySpaces387");
        var restored = await Task.Run(() => RecoveryArchive387.RestoreSeparate(latest, spaces, key));
        SchoolStorage.UseRecoveredDirectory387(restored.Path);
        _status.Text = SchoolUiLanguage742.Text("فُتحت نسخة الحماية في مساحة منفصلة. بقيت البيانات الأحدث والأصل في المساحة السابقة.");
        await _retry();
    }
    internal void SetReason(string reason) { if (!Busy) _status.Text = reason; }
    private void Add(string label, Func<Task> action)
    {
        var button = new Button { Text = label, BackgroundColor = Color.FromArgb("#0A4776"), TextColor = Colors.White };
        button.Clicked += async (_, _) =>
        {
            if (Busy) return; Busy = true; _actions.IsEnabled = false; _working.IsVisible = _working.IsRunning = true;
            try { await action(); }
            catch (Exception ex)
            {
                _status.Text = SchoolUiLanguage742.Text("تعذر إكمال الاسترداد. الملفات الأصلية محفوظة. ") + ex.GetType().Name;
                try { NativeStartupDiagnostics327.Record(SchoolStorage.BaseDataDirectory, "", "native-recovery-failed", 0, error: ex); }
                catch (Exception logError) { System.Diagnostics.Trace.WriteLine("Recovery diagnostics unavailable: " + logError.GetType().Name); }
            }
            finally { Busy = false; _actions.IsEnabled = true; _working.IsVisible = _working.IsRunning = false; }
        };
        _actions.Children.Add(button);
    }
    private async Task ExportAsync()
    {
        if (_password.Text?.Length < 12 || string.IsNullOrEmpty(_password.Text)) { _status.Text = SchoolUiLanguage742.Text("اختر كلمة مرور12 حرفًا على الأقل لحماية النسخة."); return; }
        var password = _password.Text; var data = SchoolStorage.AppDataDirectory;
        var cache = FileSystem.Current.CacheDirectory; var destination = Path.Combine(cache, "School-Recovery-" + DateTime.UtcNow.ToString("yyyyMMdd-HHmmss") + "-" + Guid.NewGuid().ToString("N")[..8] + ".smrec");
        _status.Text = SchoolUiLanguage742.Text("جاري أخذ لقطة SQLite متسقة وتجهيز الملفات دون استخدام الواجهة…");
        var result = await Task.Run(() => RecoveryArchive387.Create(data, cache, destination, password));
        _password.Text = "";
        _status.Text = SchoolUiLanguage742.Text("جُهزت نسخة إنقاذ مشفرة تضم") + result.Files + SchoolUiLanguage742.Text(" ملفًا. اختر حفظها أو مشاركتها في النافذة التالية.");
        await Share.Default.RequestAsync(new ShareFileRequest { Title = "حفظ نسخة إنقاذ المدرسة المشفرة", File = new ShareFile(result.Path, "application/octet-stream") });
    }
    private async Task RestoreAsync()
    {
        var selected = await BackupSource.PickAsync("اختر نسخة smrec أو smedb قديمة");
        if (selected == null) return;
        _status.Text=SchoolUiLanguage742.Text("قراءة النسخة وفك تشفيرها");
        string? temporary=null;
        try
        {
            var spaces=Path.Combine(SchoolStorage.BaseDataDirectory,"RecoverySpaces387");
            RecoveryArchive387.Result restored;
            await using(var input=await selected.OpenReadAsync())
            {
                var prefix=new byte[8];
                await input.ReadExactlyAsync(prefix);
                using var full=new RecoveryCredentials576.ArchivePrefixStream576(input,prefix);
                if(BackupCodec.Recognizes(prefix))
                {
                    if(string.IsNullOrWhiteSpace(_manager576.Text)||string.IsNullOrWhiteSpace(_managerPassword576.Text)||string.IsNullOrWhiteSpace(_security576.Text)){_status.Text=SchoolUiLanguage742.Text("أدخل بيانات المدير ورمز الأمان الأصلي قبل استعادة النسخة القديمة.");return;}
                    var credentials=new RecoveryCredentials576.Input(_manager576.Text,_managerPassword576.Text,_security576.Text);
                    _managerPassword576.Text="";_security576.Text="";
                    restored=await Task.Run(()=>LegacyRecovery387.RestoreFromStream747(full,spaces,512L*1024*1024,false,credentials576:credentials));
                }
                else
                {
                    var password=_password.Text;
                    if(string.IsNullOrEmpty(password)||password.Length<12){_status.Text=SchoolUiLanguage742.Text("اكتب كلمة مرور نسخة الإنقاذ ثم اخترها مجددًا.");return;}
                    temporary=Path.Combine(FileSystem.Current.CacheDirectory,"RecoveryInput387-"+Guid.NewGuid().ToString("N")+".smrec");
                    await using(var output=new FileStream(temporary,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                    {
                        await output.WriteAsync(prefix);
                        await input.CopyToAsync(output);
                    }
                    _status.Text=SchoolUiLanguage742.Text("جاري التحقق وفك النسخة في مساحة منفصلة؛ لن تستبدل البيانات الحالية…");
                    restored=await Task.Run(()=>RecoveryArchive387.RestoreSeparate(temporary,spaces,password));
                }
            }
            SchoolStorage.UseRecoveredDirectory387(restored.Path); _password.Text = "";
            _status.Text = SchoolUiLanguage742.Text("النسخة سليمة ومحفوظة في مساحة منفصلة. جاري فتحها؛ تستطيع الرجوع إلى الأصل من شاشة الاسترداد.");
            await _retry();
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}
