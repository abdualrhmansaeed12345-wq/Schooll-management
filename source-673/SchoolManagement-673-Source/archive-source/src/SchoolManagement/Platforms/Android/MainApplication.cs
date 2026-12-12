using System;
using Android.App;
using Android.Runtime;
using Microsoft.Maui;
using Microsoft.Maui.Hosting;

namespace SchoolManagement.Mobile;

[Application]
public sealed class MainApplication : MauiApplication
{
    public MainApplication(IntPtr handle, JniHandleOwnership ownership)
        : base(handle, ownership)
    {
    }

    public override void OnCreate()
    {
        if (CacheDir?.AbsolutePath is string cache) BackupCache.RemoveInterruptedFiles(cache);
        base.OnCreate();
        // Also reclaim a terminated session when this launch stops at sign-in.
        _ = System.Threading.Tasks.Task.Run(UiLazyBlobSession723.SweepInterruptedIndexes769);
    }

    protected override MauiApp CreateMauiApp() => MauiProgram.CreateMauiApp();
}
