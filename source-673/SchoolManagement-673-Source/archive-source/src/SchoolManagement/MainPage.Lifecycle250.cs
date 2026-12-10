using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.Controls;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Storage;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    private CancellationTokenSource? _startupWatch250;
    private NativeRecoveryView387? _nativeRecovery387;
    private readonly AppRecoveryPolicy387 _recoveryPolicy387 = new();
    private readonly StartupProgress723 _startupProgress723 = new();
    private string _startupFailedGeneration723 = "";
    private void HandleStartupFailure723(string generation, string code)
    {
        if (!_documentReadiness313.IsCurrent(generation) || _pageReady) return;
        _startupFailedGeneration723 = generation;
        _startupWatch250?.Cancel();
        var reason = code switch
        {
            "POLICY_UNAVAILABLE" => "تعذر تحميل فحص سلامة مساحة المدرسة.",
            "MANIFEST_INVALID" => "تعذر التحقق من وصف مساحة المدرسة لهذه الشاشة.",
            "SNAPSHOT_MISSING" => "لم تصل بيانات مساحة المدرسة المحفوظة إلى الواجهة.",
            "SNAPSHOT_UNEXPECTED" => "وصلت بيانات لا تطابق وصف مساحة المدرسة المفتوحة.",
            "READ_FAILED" => "تعذرت قراءة بيانات البداية من التخزين الأصلي.",
            "TRANSFER_FAILED" => "لم يكتمل نقل بيانات البداية إلى عارض الواجهة.",
            "JSON_INVALID" => "تعذر تحليل بيانات المدرسة؛ قد تكون القراءة ناقصة أو ذاكرة العارض غير كافية.",
            "SHAPE_INVALID" => "صيغة بيانات المدرسة غير صالحة لفتحها.",
            "SCHOOL_MISMATCH" => "هوية بيانات البداية لا تطابق مساحة المدرسة المفتوحة.",
            "DEMO_MISMATCH" => "نوع بيانات البداية لا يطابق مساحة المدرسة المفتوحة.",
            _ => "تعذر تجهيز بيانات المدرسة داخل العارض."
        };
        RecordStartupPhase327("startup-integrity-failed723", generation: generation);
        ShowNativeRecovery387(reason + " أُوقفت الكتابة لحماية البيانات الأصلية؛ أعد المحاولة أو صدّر نسخة إنقاذ دون مسح التطبيق.", generation);
    }
    private void ShowNativeRecovery387(string reason, string? generation = null)
    {
        generation ??= _documentReadiness313.Generation;
        MainThread.BeginInvokeOnMainThread(() =>
        {
            if (!_documentReadiness313.IsCurrent(generation)) return;
            _webView.LazyBlobs723.Clear();
            _webView.Opacity = 0; _webView.InputTransparent = true; _loading.IsVisible = false;
            if (_nativeRecovery387 == null)
            {
                _nativeRecovery387 = new NativeRecoveryView387(ReturnToLogin326Async, reason) { ZIndex = 50 };
                _root.Children.Add(_nativeRecovery387);
            }
            else _nativeRecovery387.SetReason(reason);
            RecordStartupPhase327("native-recovery-shown");
        });
    }
    private void BeginStartupWatch250()
    {
        _startupWatch250?.Cancel();_startupWatch250?.Dispose();
        _startupWatch250=new CancellationTokenSource();var token=_startupWatch250.Token;
        _ = WatchStartup250Async(token, _documentReadiness313.Generation);
    }
    private async Task WatchStartup250Async(CancellationToken token, string generation)
    {
        try
        {
            while (!token.IsCancellationRequested)
            {
                await Task.Delay(TimeSpan.FromSeconds(5),token);
                if(_pageReady || !_documentReadiness313.IsCurrent(generation))return;
                if (_startupFailedGeneration723 == generation) return;
                if (_webView.StartupChunks403.Progress723(generation) is { } transfer &&
                    _webView.StartupSeed724.Progress723(generation) is { } seed)
                {
                    var read = (long)transfer.Read + seed.Read;
                    var length = (long)transfer.Length + seed.Length;
                    var complete = transfer.Complete && seed.Complete;
                    if (read > 0 || complete && _loadLock.CurrentCount > 0)
                        _startupProgress723.Transfer(generation, read, length, complete, Environment.TickCount64);
                }
                var progress = _startupProgress723.Read(generation, Environment.TickCount64);
                if (progress is { } current) _loading.Text = current.Description;
                await MarkLocalDocumentLoadedAsync();
                if(_pageReady)return;
                if (_startupProgress723.Read(generation, Environment.TickCount64) is not { Expired: false }) break;
            }
            if(!token.IsCancellationRequested)ShowStartupRecovery250(generation);
        }
        catch(OperationCanceledException) { }
        catch { if(!token.IsCancellationRequested)ShowStartupRecovery250(generation); }
    }
    private void ShowStartupRecovery250(string? generation = null)
    {
        generation ??= _documentReadiness313.Generation;
        MainThread.BeginInvokeOnMainThread(()=>
        {
            if(_pageReady || !_documentReadiness313.IsCurrent(generation))return;
            var reason = _startupProgress723.Read(generation, Environment.TickCount64)?.FailureReason ??
                "تأخر تجهيز الواجهة. تستطيع إعادة فتحها أو استخراج نسخة إنقاذ دون مسح بيانات التطبيق.";
            ShowNativeRecovery387(reason, generation);
        });
    }
    private void ClearStartupRecovery250()
    {
        _startupWatch250?.Cancel();
        if (_nativeRecovery387 != null && !_nativeRecovery387.Busy) { _root.Children.Remove(_nativeRecovery387); _nativeRecovery387 = null; }
        _loading.ZIndex=0;
    }
    private async Task RememberView250Async()
    {
        try { await _webView.EvaluateJavaScriptAsync("window.SchoolSession250?.capture();").WaitAsync(TimeSpan.FromSeconds(3)); }
        catch { /* The last valid view and committed DB remain untouched. */ }
    }

#if ANDROID
    private bool _openingNotification292;
#endif
    private async Task OpenPendingNativeNotification250Async()
    {
#if ANDROID
        if (!_pageReady || _openingNotification292 || !Preferences.Default.Get(MainActivity.PendingNotificationOpenKey, false)) return;
        _openingNotification292=true;
        var pending=new { id=Preferences.Default.Get(MainActivity.PendingNotificationIdKey, ""), schoolId=Preferences.Default.Get(MainActivity.NotificationSchoolExtra, ""), userId=Preferences.Default.Get(MainActivity.NotificationUserExtra, "") };
        try
        {
            await SchoolNotificationService.DeliverCachedAsync();
            await _webView.EvaluateJavaScriptAsync(
                "window.__schoolPendingNotification292=" + System.Text.Json.JsonSerializer.Serialize(pending) + ";window.__schoolPendingNotificationOpen=true;" +
                "if(window.SchoolNativeServices?.openPendingNotification)window.SchoolNativeServices.openPendingNotification();");
            // Keep the tap until the authenticated JS view acknowledges it; workspace reloads may precede login.
        }
        catch
        {
            try { await _webView.EvaluateJavaScriptAsync("if(window.toast)toast('تم فتح النظام، وتعذر فتح الإشعار مباشرة. افتح الإشعارات من القائمة.');"); }
            catch { }
        }
        finally { _openingNotification292=false; }
#endif
    }
}

