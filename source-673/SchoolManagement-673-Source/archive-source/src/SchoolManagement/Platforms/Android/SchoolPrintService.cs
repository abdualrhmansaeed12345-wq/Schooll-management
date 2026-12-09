using System;
using System.Threading.Tasks;
using Android.Content;
using Android.Print;
using Android.Webkit;
using Microsoft.Maui.ApplicationModel;

namespace SchoolManagement.Mobile;

internal static class SchoolPrintService
{
    private static WebView? _document;
    private static PrintJob? _job;
    private static bool _preparing;

    public static async Task PrintAsync(string html, string title, bool systemDialog, Func<Task<bool>>? authorized = null)
    {
        SchoolPrintLayout.Validate(html);
        if (!MainThread.IsMainThread)
        {
            await MainThread.InvokeOnMainThreadAsync(() => PrintAsync(html, title, systemDialog, authorized));
            return;
        }
        if (_preparing || _job is not null && !_job.IsCompleted && !_job.IsCancelled && !_job.IsFailed)
            throw new InvalidOperationException("أكمل مهمة الطباعة السابقة أولاً.");
        _preparing = true;
        WebView? view = null;
        var phase = "activity";
        try
        {
            _document?.Destroy(); _document = null; _job = null;
            var activity = Platform.CurrentActivity ?? throw new InvalidOperationException("نافذة الطباعة غير متاحة.");
            if (activity.IsFinishing || activity.IsDestroyed) throw new InvalidOperationException("أعد فتح التطبيق قبل الطباعة.");
            if (authorized is not null && !await authorized()) throw new OperationCanceledException("انتهت جلسة المستند.");
            var manager = activity.GetSystemService(Context.PrintService) as PrintManager
                ?? throw new InvalidOperationException("خدمة الطباعة غير متاحة في Android.");
            phase = "webview";
            view = new WebView(activity);
            view.Settings.JavaScriptEnabled = false;
            view.Settings.AllowFileAccess = false;
            view.Settings.AllowContentAccess = false;
            view.Settings.BlockNetworkLoads = true;
            var ready = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            view.SetWebViewClient(new PrintClient(ready));
            view.LoadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
            await ready.Task.WaitAsync(TimeSpan.FromSeconds(45));
            if (Platform.CurrentActivity != activity || activity.IsFinishing || activity.IsDestroyed || authorized is not null && !await authorized())
                throw new OperationCanceledException("تغيرت جلسة الطباعة؛ افتح المستند مجددًا.");
            phase = "print-dialog";
            var media = SchoolPrintLayout.Paper(html).Width < 6 ? PrintAttributes.MediaSize.IsoA5 : PrintAttributes.MediaSize.IsoA4;
            if (media is null) throw new InvalidOperationException("مقاس الورق غير متاح.");
            var size = SchoolPrintLayout.Landscape(html) ? media.AsLandscape() : media.AsPortrait();
            var attributes = new PrintAttributes.Builder().SetMediaSize(size).SetMinMargins(PrintAttributes.Margins.NoMargins).Build();
            var adapter = view.CreatePrintDocumentAdapter(SchoolPrintLayout.SafeTitle(title))
                ?? throw new InvalidOperationException("تعذر إنشاء مستند الطباعة.");
            _job = manager.Print(SchoolPrintLayout.SafeTitle(title), adapter, attributes)
                ?? throw new InvalidOperationException("لم تبدأ مهمة الطباعة.");
            _document = view;
            view = null; // The OS owns the adapter until the job reaches a terminal state.
            _ = ReleaseCompletedAsync(_job, _document);
        }
        catch (OperationCanceledException) { throw; }
        catch (Exception e)
        {
            SchoolPrintLayout.RecordFailure("Android", phase, e);
            throw new InvalidOperationException("تعذر تجهيز الطباعة. تحقق من خدمة الطباعة أو اختر حفظ PDF من نافذة Android. رمز التشخيص: " + e.HResult.ToString("X8"), e);
        }
        finally
        {
            try { view?.Destroy(); } finally { _preparing = false; }
        }
    }

    private static async Task ReleaseCompletedAsync(PrintJob job, WebView document)
    {
        try
        {
            while (ReferenceEquals(_job, job) && !job.IsCompleted && !job.IsCancelled && !job.IsFailed)
                await Task.Delay(1000);
            if (!ReferenceEquals(_job, job)) return;
            _job = null; _document = null;
            document.Destroy();
        }
        catch (Exception error) { SchoolPrintLayout.RecordFailure("Android", "job-cleanup", error); }
    }

    private sealed class PrintClient(TaskCompletionSource<bool> ready) : WebViewClient
    {
        public override void OnPageFinished(WebView? view, string? url)
        {
            if (view is not null) ready.TrySetResult(true);
        }
    }
}
