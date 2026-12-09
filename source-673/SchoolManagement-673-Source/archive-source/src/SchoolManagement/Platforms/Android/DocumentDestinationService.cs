using System;
using System.IO;
using System.Threading.Tasks;
using Android.App;
using Android.Content;
using Android.Provider;
using Microsoft.Maui.ApplicationModel;

namespace SchoolManagement.Mobile;

internal static class DocumentDestinationService
{
    private const int RequestCode = 7314;
    private static TaskCompletionSource<Android.Net.Uri?>? _pending;

    public static async Task<Android.Net.Uri?> ChooseAsync(string name, string mime, bool folder = false)
    {
        if (_pending != null) throw new InvalidOperationException("نافذة اختيار الملف مفتوحة بالفعل.");
        var completion = new TaskCompletionSource<Android.Net.Uri?>(TaskCreationOptions.RunContinuationsAsynchronously);
        _pending = completion;
        try
        {
            await MainThread.InvokeOnMainThreadAsync(() =>
            {
                var activity = Platform.CurrentActivity ?? throw new InvalidOperationException("نافذة التطبيق غير متاحة.");
                var intent = new Intent(folder ? Intent.ActionOpenDocumentTree : Intent.ActionCreateDocument);
                intent.AddFlags(ActivityFlags.GrantReadUriPermission | ActivityFlags.GrantWriteUriPermission | ActivityFlags.GrantPersistableUriPermission);
                if (!folder) { intent.AddCategory(Intent.CategoryOpenable); intent.SetType(mime); intent.PutExtra(Intent.ExtraTitle, Path.GetFileName(name)); }
                activity.StartActivityForResult(intent, RequestCode);
            });
            return await completion.Task;
        }
        finally { _pending = null; }
    }

    public static bool HandleResult(int requestCode, Result result, Intent? data)
    {
        if (requestCode != RequestCode) return false;
        var uri = result == Result.Ok ? data?.Data : null;
        if (uri != null)
        {
            try
            {
                var flags = data!.Flags & (ActivityFlags.GrantReadUriPermission | ActivityFlags.GrantWriteUriPermission);
                Android.App.Application.Context.ContentResolver!.TakePersistableUriPermission(uri, flags);
            }
            catch (Exception ex) { _pending?.TrySetException(new IOException("مكان الحفظ لا يمنح وصولاً دائماً: " + ex.Message)); return true; }
        }
        _pending?.TrySetResult(uri);
        return true;
    }

    public static Task WriteAsync(Android.Net.Uri uri, byte[] bytes, Func<bool>? current = null) => Task.Run(async () =>
    {
        var resolver = Android.App.Application.Context.ContentResolver!;
        await VerifiedDocumentWrite461.WriteProviderAsync(
            () => resolver.OpenOutputStream(uri,"wt") ?? throw new IOException("تعذر فتح الملف للكتابة."),
            () => resolver.OpenInputStream(uri) ?? throw new IOException("تعذر فتح النسخة للتحقق بعد الحفظ."),
            bytes,current);
    });

    public static Task WriteFileAsync(Android.Net.Uri uri, string source, Func<bool>? current = null) => Task.Run(async () =>
    {
        var resolver = Android.App.Application.Context.ContentResolver!;
        await VerifiedDocumentWrite461.WriteProviderFile723Async(
            () => resolver.OpenOutputStream(uri,"wt") ?? throw new IOException("تعذر فتح الملف للكتابة."),
            () => resolver.OpenInputStream(uri) ?? throw new IOException("تعذر فتح النسخة للتحقق بعد الحفظ."),
            source,current);
    });

    public static Android.Net.Uri FileInFolder(Android.Net.Uri tree, string name)
    {
        var resolver = Android.App.Application.Context.ContentResolver!;
        var id = DocumentsContract.GetTreeDocumentId(tree)!;
        var children = DocumentsContract.BuildChildDocumentsUriUsingTree(tree, id)!;
        using var cursor = resolver.Query(children, new[] { "document_id", "_display_name" }, null, null, null);
        while (cursor != null && cursor.MoveToNext())
            if (cursor.GetString(1) == name) return DocumentsContract.BuildDocumentUriUsingTree(tree, cursor.GetString(0))!;
        var parent = DocumentsContract.BuildDocumentUriUsingTree(tree, id)!;
        return DocumentsContract.CreateDocument(resolver, parent, "application/octet-stream", name) ?? throw new IOException("تعذر إنشاء ملف النسخة في المجلد المختار.");
    }
}
