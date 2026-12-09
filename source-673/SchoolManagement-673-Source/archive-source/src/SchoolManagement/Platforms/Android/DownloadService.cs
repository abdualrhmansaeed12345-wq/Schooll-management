#if ANDROID
using System;
using System.IO;
using System.Threading.Tasks;
using Android.Content;
using Android.OS;
using Android.Provider;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

internal static class DownloadService
{
    internal readonly record struct Result(bool Success, string Message, string Location);

    public static async Task<Result> SaveAsync(string fileName, string mimeType, byte[] bytes)
    {
        fileName = Path.GetFileName(string.IsNullOrWhiteSpace(fileName) ? "school-export.dat" : fileName);
        mimeType = string.IsNullOrWhiteSpace(mimeType) ? "application/octet-stream" : mimeType;
        try
        {
            var uri = await DocumentDestinationService.ChooseAsync(fileName, mimeType);
            if (uri == null) return new Result(false, "تم إلغاء حفظ الملف.", string.Empty);
            await DocumentDestinationService.WriteAsync(uri, bytes);
            return new Result(true, "تم حفظ الملف في المكان المختار: " + fileName, uri.ToString() ?? string.Empty);
        }
        catch (Exception ex)
        {
            return new Result(false, "تعذر حفظ الملف: " + ex.Message, string.Empty);
        }
    }
}
#else
using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;
namespace SchoolManagement.Mobile;
internal static class DownloadService
{
    internal readonly record struct Result(bool Success, string Message, string Location);
    public static async Task<Result> SaveAsync(string fileName, string mimeType, byte[] bytes)
    {
        try
        {
            var target = Path.Combine(FileSystem.Current.AppDataDirectory, Path.GetFileName(fileName));
            await File.WriteAllBytesAsync(target, bytes);
            return new Result(true, "تم حفظ الملف: " + target, target);
        }
        catch (Exception ex) { return new Result(false, "تعذر حفظ الملف: " + ex.Message, string.Empty); }
    }
}
#endif
