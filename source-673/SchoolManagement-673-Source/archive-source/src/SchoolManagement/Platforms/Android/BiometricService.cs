#if ANDROID
using System;
using System.Threading.Tasks;
using Android.App;
using Android.Content;
using Android.Hardware.Biometrics;
using Android.Hardware.Fingerprints;
using Android.OS;
using Microsoft.Maui.ApplicationModel;

namespace SchoolManagement.Mobile;

// Android 6–8 use FingerprintManager; Android 9+ use the system biometric prompt.
// Authentication never substitutes for school-account/password validation.
internal static class BiometricService
{
    internal readonly record struct Result(bool Success, string Message);
    private static TaskCompletionSource<Result>? _request;
    private static CancellationSignal? _signal;
    private static BiometricPrompt? _prompt;
    private static ModernCallback? _modernCallback;
    private static LegacyCallback? _legacyCallback;
    private static CancelListener? _cancelListener;
    private static AlertDialog? _legacyDialog;

    public static bool IsAvailable()
    {
        try
        {
            if (!OperatingSystem.IsAndroidVersionAtLeast(23)) return false;
            var activity = Platform.CurrentActivity;
            if (activity is null) return false;
            if (OperatingSystem.IsAndroidVersionAtLeast(29))
            {
                var manager = activity.GetSystemService(Context.BiometricService) as BiometricManager;
#pragma warning disable CA1422
                if (manager?.CanAuthenticate() == BiometricCode.Success) return true;
#pragma warning restore CA1422
            }
#pragma warning disable CS0618, CA1422
            var fingerprint = activity.GetSystemService(Context.FingerprintService) as FingerprintManager;
            return fingerprint?.IsHardwareDetected == true && fingerprint.HasEnrolledFingerprints;
#pragma warning restore CS0618, CA1422
        }
        catch { return false; }
    }

    public static Task<Result> AuthenticateAsync()
    {
        if (_request is not null) return Task.FromResult(new Result(false, "يوجد طلب تحقق بالبصمة قيد التنفيذ."));
        if (!IsAvailable()) return Task.FromResult(new Result(false, "البصمة غير متاحة أو غير مسجلة. سجل بصمة من إعدادات الجهاز، أو ادخل بكلمة المرور."));
        var tcs = new TaskCompletionSource<Result>(TaskCreationOptions.RunContinuationsAsynchronously);
        _request = tcs;
        try
        {
            var activity = Platform.CurrentActivity ?? throw new InvalidOperationException("تعذر الوصول إلى شاشة التطبيق.");
            _signal = new CancellationSignal();
            if (OperatingSystem.IsAndroidVersionAtLeast(28))
            {
                var executor = activity.MainExecutor ?? throw new InvalidOperationException("تعذر تشغيل خدمة البصمة.");
                _cancelListener = new CancelListener(tcs);
                _modernCallback = new ModernCallback(tcs);
                _prompt = new BiometricPrompt.Builder(activity)
                    .SetTitle("الدخول بالبصمة")
                    .SetSubtitle("نظام المدارس")
                    .SetDescription("تحقق ببصمة مسجلة على هذا الجهاز.")
                    .SetNegativeButton("استخدام كلمة المرور", executor, _cancelListener)
                    .Build();
                _prompt.Authenticate(_signal, executor, _modernCallback);
            }
            else
            {
#pragma warning disable CS0618
                var fingerprint = activity.GetSystemService(Context.FingerprintService) as FingerprintManager
                    ?? throw new InvalidOperationException("مستشعر البصمة غير متاح.");
                var builder = new AlertDialog.Builder(activity);
                builder.SetTitle("الدخول بالبصمة");
                builder.SetMessage("ضع إصبعك على مستشعر البصمة في الهاتف.");
                builder.SetCancelable(false);
                builder.SetNegativeButton("استخدام كلمة المرور", (_, _) => Finish(tcs, false, "يمكنك الدخول بكلمة المرور."));
                _legacyDialog = builder.Create();
                _legacyDialog?.Show();
                _legacyCallback = new LegacyCallback(tcs);
                fingerprint.Authenticate(null, _signal, 0, _legacyCallback, new Handler(Looper.MainLooper!));
#pragma warning restore CS0618
            }
            _ = ExpireAsync(tcs);
        }
        catch (Exception ex) { Finish(tcs, false, "تعذر تشغيل البصمة: " + ex.Message); }
        return tcs.Task;
    }

    private static async Task ExpireAsync(TaskCompletionSource<Result> request)
    {
        await Task.Delay(TimeSpan.FromSeconds(60));
        MainThread.BeginInvokeOnMainThread(() => Finish(request, false, "انتهت مهلة التحقق. حاول مجدداً أو استخدم كلمة المرور."));
    }

    private static void Finish(TaskCompletionSource<Result> request, bool success, string message)
    {
        if (!ReferenceEquals(_request, request)) return;
        _request = null;
        request.TrySetResult(new Result(success, message));
        try { _signal?.Cancel(); } catch { }
        try { _legacyDialog?.Dismiss(); } catch { }
        _legacyDialog = null;
        _signal = null;
        _prompt = null;
    }

    private sealed class CancelListener : Java.Lang.Object, IDialogInterfaceOnClickListener
    {
        private readonly TaskCompletionSource<Result> _tcs;
        public CancelListener(TaskCompletionSource<Result> tcs) => _tcs = tcs;
        public void OnClick(IDialogInterface? dialog, int which) => Finish(_tcs, false, "تم إلغاء التحقق. يمكنك استخدام كلمة المرور.");
    }

    private sealed class ModernCallback : BiometricPrompt.AuthenticationCallback
    {
        private readonly TaskCompletionSource<Result> _tcs;
        public ModernCallback(TaskCompletionSource<Result> tcs) => _tcs = tcs;
        public override void OnAuthenticationSucceeded(BiometricPrompt.AuthenticationResult? result) =>
            Finish(_tcs, true, "تم التحقق من البصمة.");
        public override void OnAuthenticationFailed() { }
        public override void OnAuthenticationError(BiometricErrorCode errorCode, Java.Lang.ICharSequence? errString) =>
            Finish(_tcs, false, errString?.ToString() ?? "تعذر التحقق من البصمة.");
    }

#pragma warning disable CS0618
    private sealed class LegacyCallback : FingerprintManager.AuthenticationCallback
    {
        private readonly TaskCompletionSource<Result> _tcs;
        public LegacyCallback(TaskCompletionSource<Result> tcs) => _tcs = tcs;
        public override void OnAuthenticationSucceeded(FingerprintManager.AuthenticationResult? result) =>
            Finish(_tcs, true, "تم التحقق من البصمة.");
        public override void OnAuthenticationFailed() =>
            _legacyDialog?.SetMessage("لم تتطابق البصمة. أعد وضع إصبعك على المستشعر.");
        public override void OnAuthenticationError(FingerprintState errorCode, Java.Lang.ICharSequence? errString) =>
            Finish(_tcs, false, errString?.ToString() ?? "تعذر التحقق من البصمة.");
        public override void OnAuthenticationHelp(FingerprintState helpCode, Java.Lang.ICharSequence? helpString) =>
            _legacyDialog?.SetMessage(helpString?.ToString() ?? "ضع إصبعك على مستشعر البصمة.");
    }
#pragma warning restore CS0618
}
#endif
