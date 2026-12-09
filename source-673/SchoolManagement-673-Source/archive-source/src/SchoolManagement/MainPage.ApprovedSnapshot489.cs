using System;
using System.IO;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private int _approvedSnapshotBusy489;

    private async Task HandleApprovedSnapshot489Async(string url)
    {
        var id = GetQueryValue(url, "id");
        if (id.Length is < 1 or > 100) return;
        var view = _webView; var epoch = _workspaceEpoch; var generation = _documentReadiness313.Generation;
        var directory = SchoolStorage.AppDataDirectory; var workspaceFile = WorkspaceFileName;
        bool Current() => view == _webView && epoch == _workspaceEpoch && directory == SchoolStorage.AppDataDirectory
            && workspaceFile == WorkspaceFileName && _documentReadiness313.IsCurrent(generation) && !_demoWorkspace;
        async Task Reply(object value)
        {
            if (Current()) await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.completeSnapshotNative489("
                + JsonSerializer.Serialize(id) + "," + JsonSerializer.Serialize(value) + ");");
        }
        async Task Progress(string phase)
        {
            if (Current()) await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.progressSnapshotNative730?.("
                + JsonSerializer.Serialize(id) + "," + JsonSerializer.Serialize(phase) + ");");
        }
        if (Interlocked.CompareExchange(ref _approvedSnapshotBusy489, 1, 0) != 0)
        { await Reply(new { ok = false, code = "SNAPSHOT_BACKUP_BUSY", message = "توجد نسخة رجوع قيد التجهيز؛ انتظر اكتمالها." }); return; }
        try
        {
            if (!_pageReady || !Current() || !await IsManagementSessionAsync())
                throw new InvalidOperationException("نسخة الرجوع متاحة لإدارة المدرسة المفتوحة فقط.");
            var expression = "JSON.stringify(window.SchoolAutoSync?.snapshotNativeRequest489(" + JsonSerializer.Serialize(id) + ")||null)";
            var json = await ReadUtf8JavaScriptAsync(expression);
            if (json.Length > 8192) throw new InvalidDataException("طلب نسخة الرجوع خارج الحدود المسموحة.");
            using var request = JsonDocument.Parse(json);
            var root = request.RootElement;
            if (root.ValueKind != JsonValueKind.Object) throw new InvalidOperationException("انتهت مراجعة النسخة أو تغيرت بياناتها.");
            var school = root.GetProperty("schoolId").GetString() ?? "";
            var user = root.GetProperty("userId").GetString() ?? "";
            var endpoint = root.GetProperty("endpoint").GetString() ?? "";
            var kind = root.GetProperty("kind").GetString() ?? "";
            var revision = root.GetProperty("revision").GetInt64();
            if (!WorkspacePolicy.ValidSchool(school) || user.Length is < 1 or > 200 || endpoint.Length is < 1 or > 4096
                || kind is not ("backup" or "backup-server512" or "restore") || revision < 0 || revision > 9007199254740991L)
                throw new InvalidDataException("هوية طلب نسخة الرجوع غير صالحة.");
            SchoolDataBinding476.RequireCurrentSchool(school);
            async Task RequireCurrent()
            {
                if (!Current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغيرت المدرسة أو جلسة إدارة النسخة.");
                var live = await ReadUtf8JavaScriptAsync(expression);
                if (live != json) throw new InvalidOperationException("تغيرت بيانات المدرسة أو العملية أثناء تجهيز النسخة؛ أعد المراجعة.");
            }
            await Progress("flush");
            await FlushDatabaseAsync();
            await RequireCurrent();
            var key = await NativeRecoveryBackup387.KeyAsync();
            await RequireCurrent();
            var work = FileSystem.Current.CacheDirectory;
            if (kind is "backup" or "backup-server512")
            {
                var databasePath = SchoolSqliteWorkspaceStore.DatabasePath(directory, workspaceFile);
                await Progress("outbox");
                var captured = kind == "backup-server512" ? await Task.Run(() => SchoolSqliteWorkspaceStore.CaptureRestoreOutbox512(databasePath, school, endpoint, MaxNativeDatabaseBytes)) : null;
                (byte[] Bytes, long Count) snapshot;
                try { await Progress("snapshot"); snapshot = await ReadPortableBackup406Async(databasePath, school, Current); }
                catch { if (captured is not null) CryptographicOperations.ZeroMemory(captured); throw; }
                ApprovedSnapshotBackup489.Receipt receipt;
                try
                {
                    await RequireCurrent();
                    if (captured is not null)
                    {
                        var currentOutbox = await Task.Run(() => SchoolSqliteWorkspaceStore.CaptureRestoreOutbox512(databasePath, school, endpoint, MaxNativeDatabaseBytes));
                        try { if (!captured.AsSpan().SequenceEqual(currentOutbox)) throw new InvalidOperationException("تغيرت اللقطة أو إقرارات الطابور أثناء نسخها؛ أعد المعاينة."); }
                        finally { CryptographicOperations.ZeroMemory(currentOutbox); }
                    }
                    long? free = null;
#if ANDROID
                    using (var workSpace = new Android.OS.StatFs(work))
                    using (var dataSpace = new Android.OS.StatFs(directory)) free = Math.Min(workSpace.AvailableBytes, dataSpace.AvailableBytes);
#endif
                    await Progress("archive");
                    receipt = await Task.Run(() => ApprovedSnapshotBackup489.Create(directory, work, key, snapshot.Bytes,
                        school, user, endpoint, revision, availableBytes: free, nativeOutbox512: captured));
                }
                finally { CryptographicOperations.ZeroMemory(snapshot.Bytes); if (captured is not null) CryptographicOperations.ZeroMemory(captured); }
                await Progress("verify");
                await RequireCurrent();
                await Reply(new { ok = true, backupId = receipt.BackupId, schoolId = school, userId = user,
                    createdAt = receipt.CreatedUtc, reviewedRevision = receipt.ReviewedRevision,
                    bytes = receipt.ArchiveBytes, sha256 = receipt.Sha256, separateRestore = true,
                    outboxComplete512 = receipt.OutboxSha512 is not null, workspaceSha512 = receipt.WorkspaceSha512,
                    outboxSha512 = receipt.OutboxSha512, nativeOperations512 = receipt.NativeOperations512 });
                return;
            }
            var backupId = root.GetProperty("backupId").GetString() ?? "";
            var spaces = Path.Combine(SchoolStorage.BaseDataDirectory, "RecoverySpaces387");
            var restored = await Task.Run(() => ApprovedSnapshotBackup489.RestoreSeparate(directory, work, spaces, key,
                backupId, school, endpoint, MaxNativeDatabaseBytes));
            await RequireCurrent();
            await Task.Run(() => HybridRestoreTrust461.PrepareAsync(directory, restored.Path, school, MaxNativeDatabaseBytes, Current));
            await RequireCurrent();
            await Task.Run(() => HostedRestoreTrust489.PrepareAsync(directory, restored.Path, school, MaxNativeDatabaseBytes, Current));
            await RequireCurrent();
            SchoolDataBinding476.AuthorizeVerifiedRecovery(directory, restored.Path, school);
            await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();");
            await Reply(new { ok = true, restoring = true, backupId, schoolId = school });
            AutomaticBackupService.Stop();
            // Switch only after verification. The active database, its newer
            // edits and every original queue remain in the original directory.
            _workspaceEpoch = Guid.NewGuid().ToString("N"); _pageReady = false;
            SchoolStorage.UseRecoveredDirectory387(restored.Path);
            _schoolWorkspace = ""; _accountWorkspace495 = ""; _schoolWorkspaceReady = false; _demoWorkspace = false; _demoRole = ""; _officialCache = false;
            _verifiedOfficialUser = ""; _verifiedOfficialSchool = ""; _verifiedOfficialManager495=false; _parentLogin290 = "null";
            Preferences.Default.Remove("school.workspace.selected-school.v289");
            Preferences.Default.Remove("school.workspace.selected-account.v495");
            _workspaceRecovery290 = "فُتحت نسخة ما قبل التنزيل في مساحة منفصلة. بقيت البيانات الأحدث والعمليات الأصلية محفوظة في المساحة السابقة؛ يمكنك الرجوع إليها من شاشة الاسترداد.";
            await ReturnToLogin326Async();
        }
        catch (Exception error)
        {
            if (Current()) await Reply(new { ok = false, code = "SNAPSHOT_BACKUP_FAILED", message = error.Message });
            else System.Diagnostics.Debug.WriteLine("Approved snapshot request departed: " + error.GetType().Name);
        }
        finally { Interlocked.Exchange(ref _approvedSnapshotBusy489, 0); }
    }
}
