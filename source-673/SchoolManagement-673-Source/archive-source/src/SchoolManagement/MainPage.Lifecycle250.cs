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
        OfferStartupOptions768(reason + " أُوقفت الكتابة لحماية البيانات الأصلية؛ أعد المحاولة أو صدّر نسخة إنقاذ دون مسح التطبيق.", generation);
    }
    private void ShowNativeRecovery387(string reason, string? generation = null)
    {
        generation ??= _documentReadiness313.Generation;
        MainThread.BeginInvokeOnMainThread(() =>
        {
            if (!_documentReadiness313.IsCurrent(generation)) return;
            _startupWatch250?.Cancel();
            RemoveStartupOptions768();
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
            bool offered = false;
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
                // A busy renderer is not evidence of corrupt storage. Keep accepting
                // its current generation even if it completes after the idle deadline.
                if (_loadLock.CurrentCount > 0) await MarkLocalDocumentLoadedAsync();
                if (token.IsCancellationRequested || _pageReady || !_documentReadiness313.IsCurrent(generation)) return;
                if (!offered && _startupProgress723.Read(generation, Environment.TickCount64) is { Expired: true })
                {
                    offered = true;
                    RecordStartupPhase327("slow-document", generation: generation);
                    ShowStartupRecovery250(generation);
                }
            }
        }
        catch(OperationCanceledException) { }
        catch { if(!token.IsCancellationRequested)ShowStartupRecovery250(generation); }
    }
    private VerticalStackLayout? _startupOptions768;
    private void RemoveStartupOptions768()
    {
        if (_startupOptions768 is { } panel) _root.Children.Remove(panel);
        _startupOptions768 = null;
    }
    private void ShowStartupRecovery250(string? generation = null) =>
        OfferStartupOptions768("يستغرق فتح المدرسة وقتًا أطول. يمكنك الانتظار أو إعادة المحاولة.", generation, true);

    private void OfferStartupOptions768(string message, string? generation = null, bool slow = false)
    {
        var id = generation ?? _documentReadiness313.Generation;
        MainThread.BeginInvokeOnMainThread(() =>
        {
            bool Current() => !_pageReady && _nativeRecovery387 == null && _documentReadiness313.IsCurrent(id);
            if (!Current() || (slow && (_startupFailedGeneration723 == id || _startupOptions768 != null))) return;
            if (!slow)
            {
                _startupFailedGeneration723 = id;
                _startupWatch250?.Cancel();
                _webView.LazyBlobs723.Clear();
                _webView.InputTransparent = true;
            }
            RemoveStartupOptions768();
            _loading.Text = string.Empty;
            _loading.IsVisible = true;
            _loading.ZIndex = 3;
            var status = new Label { Text = message, HorizontalTextAlignment = Microsoft.Maui.TextAlignment.Center,
                TextColor = Microsoft.Maui.Graphics.Color.FromArgb("#082E55") };
            var retry = new Button { Text = "إعادة المحاولة" };
            var rescue = new Button { Text = "خيارات حماية البيانات" };
            var panel = new VerticalStackLayout { ZIndex = 4, VerticalOptions = LayoutOptions.Center,
                HorizontalOptions = LayoutOptions.Center, MaximumWidthRequest = 420, Padding = 20, Spacing = 12,
                Children = { status, retry, rescue } };
            bool ActionAllowed()
            {
                if (!Current() || _startupOptions768 != panel) return false;
                if (_loadLock.CurrentCount > 0 || _rendererRecoveryBusy)
                {
                    status.Text = "ما زالت القراءة المحلية جارية. انتظر انتهاء القراءة قبل إعادة المحاولة.";
                    return false;
                }
                return true;
            }
            retry.Clicked += async (_, _) =>
            {
                if (!ActionAllowed()) return;
                if (slow) await MarkLocalDocumentLoadedAsync();
                if (ActionAllowed()) await ReturnToLogin326Async();
            };
            rescue.Clicked += (_, _) => { if (ActionAllowed()) ShowNativeRecovery387(message, id); };
            _startupOptions768 = panel;
            _root.Children.Add(panel);
        });
    }
    private void ClearStartupRecovery250()
    {
        RemoveStartupOptions768();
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

