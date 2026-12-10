using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using Windows.Storage.Pickers;
namespace SchoolManagement.Mobile;
internal static class DocumentDestinationService
{
    public static async Task<Uri?> ChooseAsync(string name, string mime, bool folder = false)
    {
        if (folder)
        {
            var picker = new FolderPicker(); picker.FileTypeFilter.Add("*");
            WinRT.Interop.InitializeWithWindow.Initialize(picker, DownloadService.WindowHandle);
            var chosen = await picker.PickSingleFolderAsync(); return chosen == null ? null : new Uri(chosen.Path + Path.DirectorySeparatorChar);
        }
        var save = new FileSavePicker { SuggestedFileName = Path.GetFileName(name) };
        save.FileTypeChoices.Add("نسخة المدرسة", new List<string> { Path.GetExtension(name) });
        WinRT.Interop.InitializeWithWindow.Initialize(save, DownloadService.WindowHandle);
        var file = await save.PickSaveFileAsync(); return file == null ? null : new Uri(file.Path);
    }
    public static Uri FileInFolder(Uri folder, string name) => new(Path.Combine(folder.LocalPath, Path.GetFileName(name)));
    public static Task WriteAsync(Uri destination, byte[] bytes, Func<bool>? current = null)
    {
        if (!destination.IsFile) throw new IOException("اختر مجلداً محلياً صالحاً.");
        return VerifiedDocumentWrite461.WriteAtomicAsync(destination.LocalPath,bytes,current);
    }
    public static Task WriteFileAsync(Uri destination, string source, Func<bool>? current = null)
    {
        if (!destination.IsFile) throw new IOException("اختر مجلداً محلياً صالحاً.");
        return VerifiedDocumentWrite461.WriteAtomicFile723Async(destination.LocalPath,source,current);
    }
}
