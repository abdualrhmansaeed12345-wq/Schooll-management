using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Maui.Controls;
using Windows.Storage.Pickers;
namespace SchoolManagement.Mobile;
internal static class DownloadService
{
    internal readonly record struct Result(bool Success, string Message, string Location);
    internal static nint WindowHandle => WinRT.Interop.WindowNative.GetWindowHandle(Application.Current!.Windows[0].Handler!.PlatformView);
    public static async Task<Result> SaveAsync(string fileName, string mimeType, byte[] bytes)
    {
        try
        {
            var picker = new FileSavePicker { SuggestedFileName = Path.GetFileName(fileName) };
            var ext = Path.GetExtension(fileName); if (string.IsNullOrEmpty(ext)) ext = ".dat";
            picker.FileTypeChoices.Add("ملف " + ext, new List<string> { ext });
            WinRT.Interop.InitializeWithWindow.Initialize(picker, WindowHandle);
            var file = await picker.PickSaveFileAsync();
            if (file == null) return new(false, "تم إلغاء الحفظ.", "");
            await File.WriteAllBytesAsync(file.Path, bytes);
            return new(true, "تم حفظ الملف: " + file.Path, file.Path);
        }
        catch (Exception e) { return new(false, "تعذر الحفظ: " + e.Message, ""); }
    }
}
