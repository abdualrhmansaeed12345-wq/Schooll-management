using System;
using System.IO;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;

namespace SchoolManagement.Mobile;

// A user-reviewed server download has its own retained, encrypted undo copy.
// Automatic backup rotation never owns these files. Restoration only extracts
// a separate workspace; it cannot replace the active school's newer files.
internal static class ApprovedSnapshotBackup489
{
    internal sealed record Receipt(int Version, string BackupId, string SchoolId, string UserId,
        DateTimeOffset CreatedUtc, long ReviewedRevision, int Files, long SourceBytes, long ArchiveBytes, string Sha256,
        string? Endpoint512 = null, string? WorkspaceSha512 = null, string? OutboxSha512 = null, int NativeOperations512 = 0);

    private static readonly Regex BackupName = new("^Approved489-[0-9]{8}-[0-9]{6}-[a-f0-9]{32}$", RegexOptions.CultureInvariant);

    private static string DirectoryFor(string data, bool create)
    {
        var root = Path.GetFullPath(data);
        if (!Directory.Exists(root)) throw new DirectoryNotFoundException("مساحة المدرسة الأصلية غير متاحة.");
        if ((File.GetAttributes(root) & FileAttributes.ReparsePoint) != 0) throw new IOException("مساحة المدرسة رابط غير مسموح.");
        var directory = Path.Combine(root, "RecoveryBackups387");
        if (create) Directory.CreateDirectory(directory);
        if (!Directory.Exists(directory)) throw new DirectoryNotFoundException("نسخة ما قبل التنزيل غير متاحة.");
        if ((File.GetAttributes(directory) & FileAttributes.ReparsePoint) != 0) throw new IOException("مجلد نسخة الرجوع رابط غير مسموح.");
        return directory;
    }

    private static string FileFor(string directory, string id, string extension)
    {
        if (!BackupName.IsMatch(id)) throw new InvalidDataException("معرّف نسخة الرجوع غير صالح.");
        var path = Path.Combine(directory, id + extension);
        if (File.Exists(path) && (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("ملف نسخة الرجوع رابط غير مسموح.");
        return path;
    }

    internal static Receipt Create(string data, string work, string key, byte[] committedPortable, string schoolId, string userId,
        string endpoint, long reviewedRevision, CancellationToken token = default, long? availableBytes = null, byte[]? nativeOutbox512 = null)
    {
        if (string.IsNullOrWhiteSpace(schoolId) || schoolId.Length > 200 || string.IsNullOrWhiteSpace(userId)
            || userId.Length > 200 || reviewedRevision < 0 || reviewedRevision > 9007199254740991L)
            throw new InvalidDataException("هوية نسخة الرجوع أو مراجعتها غير صالحة.");
        var directory = DirectoryFor(data, true);
        // One device can contain several isolated schools. The caller reads the
        // active SQLite workspace and only its referenced portable blobs; never
        // archive the shared AppData root or another school's cached database.
        using (var json = JsonDocument.Parse(committedPortable))
        {
            _ = PortableRestoreIdentity461.Validate(json.RootElement, schoolId, endpoint);
            if (WorkspacePolicy.Demo(json.RootElement) || !json.RootElement.TryGetProperty("users", out var users)
                || users.ValueKind != JsonValueKind.Array || users.GetArrayLength() == 0)
                throw new InvalidDataException("نسخة الرجوع لا تحتوي مساحة المدرسة وحساباتها.");
        }
        string? workspaceSha512 = null, outboxSha512 = null; int nativeOperations512 = 0;
        if (nativeOutbox512 is not null)
        {
            using var captured = JsonDocument.Parse(nativeOutbox512); var capture = captured.RootElement;
            if (capture.GetProperty("format").GetInt32() != 512 || capture.GetProperty("schoolId").GetString() != schoolId
                || capture.GetProperty("endpoint").GetString() != endpoint)
                throw new InvalidDataException("نسخة طابور SQLite لا تطابق المدرسة أو الخادم.");
            workspaceSha512 = capture.GetProperty("workspaceSha512").GetString();
            if (!Regex.IsMatch(workspaceSha512 ?? "", "^[a-f0-9]{64}$", RegexOptions.CultureInvariant))
                throw new InvalidDataException("بصمة لقطة الطابور غير صالحة.");
            outboxSha512 = Convert.ToHexString(SchoolSqliteWorkspaceStore.ComputeDigest720(nativeOutbox512)).ToLowerInvariant();
            nativeOperations512 = capture.GetProperty("SyncAckOutbox317").GetArrayLength() + capture.GetProperty("SyncOutbox").GetArrayLength();
        }
        long size = checked(committedPortable.LongLength + (nativeOutbox512?.LongLength ?? 0));
        var free = availableBytes ?? Math.Min(new DriveInfo(Path.GetPathRoot(Path.GetFullPath(work))!).AvailableFreeSpace,
            new DriveInfo(Path.GetPathRoot(Path.GetFullPath(data))!).AvailableFreeSpace);
        if (free < checked(size * 3 + 64L * 1024 * 1024))
            throw new IOException("لا تكفي المساحة لإنشاء نسخة رجوع كاملة. لم تُستبدل بيانات المدرسة.");
        var now = DateTimeOffset.UtcNow;
        var id = "Approved489-" + now.UtcDateTime.ToString("yyyyMMdd-HHmmss") + "-" + Guid.NewGuid().ToString("N");
        var archive = FileFor(directory, id, ".smrec");
        var sourceParent = Path.Combine(Path.GetFullPath(work), "RecoveryWork387");
        Directory.CreateDirectory(sourceParent);
        if ((File.GetAttributes(sourceParent) & FileAttributes.ReparsePoint) != 0) throw new IOException("مساحة تجهيز النسخة رابط غير مسموح.");
        var source = Path.Combine(sourceParent, "Approved489-source-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(source);
        RecoveryArchive387.Result result;
        try
        {
            // Keep the validated portable snapshot as the only school-sized
            // buffer. The existing authenticated frame writer needs two MiB
            // of working buffers instead of a second complete encrypted copy.
            using (var portableInput730 = new MemoryStream(committedPortable, writable: false))
            using (var output = new FileStream(Path.Combine(source, "SchoolWorkspace.smedb"), FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                BackupCodec.EncodeTo723(portableInput730, output, committedPortable.LongLength, committedPortable.LongLength, token);
                output.Flush(true);
            }
            if (nativeOutbox512 is not null)
            {
                using var outbox = new FileStream(Path.Combine(source, "SyncOutbox512.json"), FileMode.CreateNew, FileAccess.Write, FileShare.None);
                outbox.Write(nativeOutbox512); outbox.Flush(true);
            }
            result = RecoveryArchive387.Create(source, work, archive, key, token, allowCorruptRescue: false);
        }
        finally { Directory.Delete(source, true); }
        token.ThrowIfCancellationRequested();
        using var input = File.OpenRead(archive);
        var receipt = new Receipt(1, id, schoolId, userId, now, reviewedRevision, result.Files, size,
            input.Length, Convert.ToHexString(SHA256.HashData(input)).ToLowerInvariant(),
            nativeOutbox512 is null ? null : endpoint, workspaceSha512, outboxSha512, nativeOperations512);
        // Publish the index only after the complete archive is flushed. A failed
        // index leaves a recoverable archive, never a successful UI receipt.
        using (var output = new FileStream(FileFor(directory, id, ".json"), FileMode.CreateNew, FileAccess.Write, FileShare.None))
        { JsonSerializer.Serialize(output, receipt); output.Flush(true); }
        return receipt;
    }

    internal static Receipt Read(string data, string id, string schoolId)
    {
        var directory = DirectoryFor(data, false);
        var metadata = FileFor(directory, id, ".json");
        if (!File.Exists(metadata) || new FileInfo(metadata).Length > 16384) throw new InvalidDataException("فهرس نسخة الرجوع غير متاح أو غير صالح.");
        var receipt = JsonSerializer.Deserialize<Receipt>(File.ReadAllBytes(metadata));
        if (receipt is null || receipt.Version != 1 || receipt.BackupId != id || receipt.SchoolId != schoolId
            || receipt.ArchiveBytes <= 0 || receipt.SourceBytes <= 0 || receipt.Files < 1 || receipt.ReviewedRevision < 0)
            throw new InvalidDataException("نسخة الرجوع لا تخص المدرسة الحالية.");
        using var archive = File.OpenRead(FileFor(directory, id, ".smrec"));
        if (archive.Length != receipt.ArchiveBytes || !string.Equals(Convert.ToHexString(SHA256.HashData(archive)), receipt.Sha256, StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("لم تطابق بصمة نسخة الرجوع؛ بقيت البيانات الحالية كما هي.");
        return receipt;
    }

    internal static RecoveryArchive387.Result RestoreSeparate(string data, string work, string spaces, string key, string id,
        string schoolId, string endpoint, long maximum, CancellationToken token = default)
    {
        var receipt = Read(data, id, schoolId);
        var directory = DirectoryFor(data, false);
        var sourceParent = Path.Combine(Path.GetFullPath(work), "RecoveryWork387");
        var restored = RecoveryArchive387.RestoreSeparate(FileFor(directory, id, ".smrec"), sourceParent, key, token);
        try
        {
            token.ThrowIfCancellationRequested();
            var result = LegacyRecovery387.RestoreSeparate(Path.Combine(restored.Path, "SchoolWorkspace.smedb"), spaces, maximum,
                allowDemo: false, expectedSchool: schoolId, expectedEndpoint: endpoint);
            if (receipt.OutboxSha512 is not null)
            {
                // A quarantined pre-restore queue is inspectable in a separate
                // workspace. Merely opening it must never replay its originals.
                var captured = File.ReadAllBytes(Path.Combine(restored.Path, "SyncOutbox512.json"));
                try
                {
                    if (Convert.ToHexString(SchoolSqliteWorkspaceStore.ComputeDigest720(captured)).ToLowerInvariant() != receipt.OutboxSha512)
                        throw new InvalidDataException("لم تطابق نسخة الطابور المحفوظة بصمتها.");
                    var path = SchoolSqliteWorkspaceStore.DatabasePath(result.Path, WorkspacePolicy.OfficialFile);
                    var bytes = SchoolSqliteWorkspaceStore.TryRead(path, maximum) ?? throw new InvalidDataException("تعذرت قراءة مساحة مراجعة الطابور.");
                    try
                    {
                        var value = System.Text.Json.Nodes.JsonNode.Parse(bytes)!.AsObject();
                        var local = value["_localSyncV2"] as System.Text.Json.Nodes.JsonObject ?? new();
                        value["_localSyncV2"] = local; local["quarantineReviewOnly512"] = true; local["quarantineBackupId512"] = id;
                        var settings = value["settings"]!.AsObject(); settings["autoSync"] = false; settings["syncEnabled"] = false;
                        settings["localRestoreAwaitingSyncSetup"] = true;
                        var updated = System.Text.Encoding.UTF8.GetBytes(value.ToJsonString());
                        try { SchoolSqliteWorkspaceStore.Save(path, updated, schoolId, false, "quarantine-review512"); }
                        finally { CryptographicOperations.ZeroMemory(updated); }
                        using var retained = new FileStream(Path.Combine(result.Path, "QuarantinedOutbox512.json"), FileMode.CreateNew, FileAccess.Write, FileShare.None);
                        retained.Write(captured); retained.Flush(true);
                    }
                    finally { CryptographicOperations.ZeroMemory(bytes); }
                }
                finally { CryptographicOperations.ZeroMemory(captured); }
            }
            return result;
        }
        finally { Directory.Delete(restored.Path, true); }
    }
}
