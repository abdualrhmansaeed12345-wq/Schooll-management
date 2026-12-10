using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using Android.App;
using Android.Content;
using Microsoft.Maui.ApplicationModel;

namespace SchoolManagement.Mobile;

internal static class AndroidBackupPicker
{
    private const int RequestCode = 7315;
    private static TaskCompletionSource<Android.Net.Uri?>? pending;

    internal static async Task<BackupSource?> PickAsync()
    {
        var completion = new TaskCompletionSource<Android.Net.Uri?>(TaskCreationOptions.RunContinuationsAsynchronously);
        if (Interlocked.CompareExchange(ref pending, completion, null) != null)
            throw new InvalidOperationException("نافذة اختيار النسخة مفتوحة بالفعل.");
        try
        {
            await MainThread.InvokeOnMainThreadAsync(() =>
            {
                var activity = Platform.CurrentActivity ?? throw new InvalidOperationException("نافذة التطبيق غير متاحة.");
                using var intent = new Intent(Intent.ActionOpenDocument);
                intent.AddCategory(Intent.CategoryOpenable);
                intent.SetType("*/*");
                intent.AddFlags(ActivityFlags.GrantReadUriPermission);
                activity.StartActivityForResult(intent, RequestCode);
            });
            var uri = await completion.Task;
            if (uri is null) return null;
            // Each pass reopens the provider, including streams without seek support.
            return new BackupSource(() => Task.Run(() =>
                Android.App.Application.Context.ContentResolver!.OpenInputStream(uri)
                ?? throw new IOException("تعذر فتح ملف النسخة المختار.")));
        }
        finally { Interlocked.CompareExchange(ref pending, null, completion); }
    }

    internal static bool HandleResult(int requestCode, Result result, Intent? data)
    {
        if (requestCode != RequestCode) return false;
        pending?.TrySetResult(result == Result.Ok ? data?.Data : null);
        return true;
    }
}
