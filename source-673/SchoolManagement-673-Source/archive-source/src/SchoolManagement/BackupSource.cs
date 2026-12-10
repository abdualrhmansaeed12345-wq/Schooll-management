using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

internal sealed record BackupSource(Func<Task<Stream>> OpenReadAsync)
{
    internal static async Task<BackupSource?> PickAsync(string title)
    {
#if ANDROID && !RESTORE_ANDROID_QA
        return await AndroidBackupPicker.PickAsync();
#else
        var file = await FilePicker.Default.PickAsync(new PickOptions { PickerTitle = title });
        return file == null ? null : new BackupSource(file.OpenReadAsync);
#endif
    }
}
