using System;
using System.Linq;
using Android.App;
using Android.Content;
using Android.Content.PM;
using Android.OS;
using Android.Views;
using Microsoft.Maui;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

[Activity(
    Theme = "@style/Maui.SplashTheme",
    MainLauncher = true,
    Exported = true,
    LaunchMode = LaunchMode.SingleTop,
    WindowSoftInputMode = SoftInput.AdjustResize,
    ConfigurationChanges = ConfigChanges.ScreenSize
                           | ConfigChanges.Orientation
                           | ConfigChanges.UiMode
                           | ConfigChanges.ScreenLayout
                           | ConfigChanges.SmallestScreenSize
                           | ConfigChanges.Density)]
public sealed class MainActivity : MauiAppCompatActivity
{
    internal const string NotificationOpenExtra = "school.notification.open";
    internal const string NotificationIdExtra = "school.notification.id";
    internal const string NotificationSchoolExtra = "school.notification.school";
    internal const string NotificationUserExtra = "school.notification.user";
    internal static event Action? NotificationOpened292;
    internal const string PendingNotificationOpenKey = "school.notification.open.pending";
    internal const string PendingNotificationIdKey = "school.notification.open.id";

    protected override void OnCreate(Bundle? savedInstanceState)
    {
        base.OnCreate(savedInstanceState);
#if DESKTOP_QA
        if (SchoolQaIsolation326.IsAndroidPackage(PackageName ?? ""))
            Android.Webkit.WebView.SetWebContentsDebuggingEnabled(true);
#endif
        CaptureNotificationIntent(Intent);
        CaptureRestore689(Intent);
#if DESKTOP_QA
        DispatchRecoveryQa387(Intent);
#endif
    }

    protected override void OnResume()
    {
        base.OnResume();
        // Best-effort wake after Android throttles/suspends the WebView.
        if (Microsoft.Maui.Controls.Application.Current?.Windows.Count > 0 &&
            Microsoft.Maui.Controls.Application.Current.Windows[0].Page is MainPage { MainPageInitialized666: true } page)
            _ = page.NotifyAppResumed603Async();
    }

    protected override void OnNewIntent(Intent? intent)
    {
        base.OnNewIntent(intent);
        CaptureRestore689(intent);
        if (intent != null)
            CaptureNotificationIntent(intent);
#if DESKTOP_QA
        DispatchRecoveryQa387(intent);
#endif
    }

#if DESKTOP_QA
    private static void DispatchRecoveryQa387(Intent? intent)
    {
        var test = intent?.GetStringExtra("school.qa387.case");
        if (string.IsNullOrEmpty(test) || !SchoolQaIsolation326.IsAndroidPackage(Android.App.Application.Context.PackageName ?? "")) return;
        intent!.RemoveExtra("school.qa387.case");
        Microsoft.Maui.ApplicationModel.MainThread.BeginInvokeOnMainThread(async () =>
        {
            for (var n=0;n<180;n++)
            {
                if (Microsoft.Maui.Controls.Application.Current?.Windows.Count > 0 && Microsoft.Maui.Controls.Application.Current.Windows[0].Page is MainPage { MainPageInitialized666: true } page)
                { await page.RunRecoveryQa387Async(test); return; }
                await System.Threading.Tasks.Task.Delay(500);
            }
        });
    }
#endif

    private static void CaptureRestore689(Intent? intent)
    {
        if(intent?.GetBooleanExtra("school.restore.status689",false)!=true)return;
        intent.RemoveExtra("school.restore.status689");
        if(Microsoft.Maui.Controls.Application.Current?.Windows.FirstOrDefault()?.Page is MainPage page)
            _=page.ShowRecoveryStatus689Async();
    }

    private static void CaptureNotificationIntent(Intent? intent)
    {
        if (intent?.GetBooleanExtra(NotificationOpenExtra, false) != true) return;
        Preferences.Default.Set(PendingNotificationOpenKey, true);
        Preferences.Default.Set(PendingNotificationIdKey, intent.GetStringExtra(NotificationIdExtra) ?? string.Empty);
        Preferences.Default.Set(NotificationSchoolExtra, intent.GetStringExtra(NotificationSchoolExtra) ?? string.Empty);
        Preferences.Default.Set(NotificationUserExtra, intent.GetStringExtra(NotificationUserExtra) ?? string.Empty);
        intent.RemoveExtra(NotificationOpenExtra);
        Microsoft.Maui.ApplicationModel.MainThread.BeginInvokeOnMainThread(() => NotificationOpened292?.Invoke());
    }

    protected override void OnActivityResult(int requestCode, Result resultCode, Intent? data)
    {
        if (!AndroidBackupPicker.HandleResult(requestCode, resultCode, data) && !DocumentDestinationService.HandleResult(requestCode, resultCode, data))
            base.OnActivityResult(requestCode, resultCode, data);
    }
}
