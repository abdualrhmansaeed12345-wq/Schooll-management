using System;
using System.IO;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private async Task<(byte[] Bytes, long Count)> ReadPortableBackup406Async(string path, string school, Func<bool> current)
    {
        if (!current() || !await MainThread.InvokeOnMainThreadAsync(IsManagementSessionAsync)) throw new InvalidOperationException("تغيرت مساحة النسخ الاحتياطي أو حساب الإدارة.");
        var snapshot = await Task.Run(() => SchoolSqliteWorkspaceStore.ReadCommittedBackup403(path, school, MaxNativeDatabaseBytes));
        try
        {
            var bytes = await Task.Run(() => PortableProofBackup406.PrepareAsync(snapshot.Bytes, MaxNativeDatabaseBytes,
                key => MainThread.InvokeOnMainThreadAsync(() => ReadBackupProof406Async(key, current))));
            if (!current() || !await MainThread.InvokeOnMainThreadAsync(IsManagementSessionAsync)) { if (!ReferenceEquals(bytes, snapshot.Bytes)) CryptographicOperations.ZeroMemory(bytes); throw new InvalidOperationException("تغيرت مساحة النسخ الاحتياطي أو حساب الإدارة."); }
            if (!ReferenceEquals(bytes, snapshot.Bytes)) CryptographicOperations.ZeroMemory(snapshot.Bytes);
            return (bytes, snapshot.Count);
        }
        catch { CryptographicOperations.ZeroMemory(snapshot.Bytes); throw; }
    }

    private async Task<(BackupCodec.StagedEncoded723 File, long Count)> StagePortableBackupAsync(string path, string school, Func<bool> current)
    {
        if (!current() || !await MainThread.InvokeOnMainThreadAsync(IsManagementSessionAsync))
            throw new InvalidOperationException("تغير حساب الإدارة قبل تجهيز النسخة.");
        var snapshot = await Task.Run(() => SchoolSqliteWorkspaceStore.StagePortableBackupAsync(path, school,
            Microsoft.Maui.Storage.FileSystem.Current.CacheDirectory, MaxNativeMappedImportBytes723,
            key => MainThread.InvokeOnMainThreadAsync(() => ReadBackupProof406Async(key, current))));
        try
        {
            if (!current() || !await MainThread.InvokeOnMainThreadAsync(IsManagementSessionAsync))
                throw new InvalidOperationException("تغير حساب الإدارة أثناء تجهيز النسخة.");
            return snapshot;
        }
        catch { snapshot.File.Dispose(); throw; }
    }

    private async Task<string> ReadBackupProof406Async(string key, Func<bool> current)
    {
        var view = _webView;
        if (!current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغير حساب النسخ الاحتياطي.");
        var token = JsonSerializer.Serialize("BACKUP-" + Guid.NewGuid().ToString("N"));
        var service = "window.SchoolPortalProofStore276";
        try
        {
            await view.EvaluateJavaScriptAsync(service + ".beginBackupRead406(" + token + "," + JsonSerializer.Serialize(key) + ");").WaitAsync(TimeSpan.FromSeconds(10));
            for (var attempt = 0; attempt < 200; attempt++)
            {
                if (!current()) throw new InvalidOperationException("تغيرت مساحة النسخ الاحتياطي.");
                using var state = JsonDocument.Parse(await ReadUtf8JavaScriptAsync(service + ".backupState406(" + token + ")"));
                var status = state.RootElement.GetProperty("status").GetString();
                if (status == "error") throw new InvalidDataException(state.RootElement.GetProperty("error").GetString());
                if (status == "ready")
                {
                    var data = await ReadJavaScriptStringInChunksAsync(service + ".backupData406(" + token + ")", currentDocument: current);
                    if (!current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغير حساب النسخ الاحتياطي.");
                    return data;
                }
                await Task.Delay(50);
            }
            throw new TimeoutException("انتهت مهلة قراءة مرفق النسخة؛ أعد المحاولة.");
        }
        finally
        {
            try { await view.EvaluateJavaScriptAsync(service + "?.endBackupRead406(" + token + ");").WaitAsync(TimeSpan.FromSeconds(3)); }
            catch (Exception error) { System.Diagnostics.Debug.WriteLine("Backup proof buffer cleanup deferred: " + error.GetType().Name); }
        }
    }
}
