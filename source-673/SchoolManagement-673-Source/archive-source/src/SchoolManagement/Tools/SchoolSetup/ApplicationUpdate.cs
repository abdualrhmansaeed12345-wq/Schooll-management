using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;

namespace SchoolSetup;

internal enum UpdateScope { All, Client, Sync }
internal sealed record ComponentRelease(long Number, string Version);
internal sealed record SchoolRelease(int Format, int Compatibility, Dictionary<string, ComponentRelease> Components)
{
    // Packages through 710 shipped exclusively for x64.
    public string Architecture { get; init; } = "x64";
}
internal interface IUpdateLifecycle
{
    bool WasRunning { get; }
    string? OriginalServiceStartMode => null;
    void Check();
    void Stop();
    void StartAndCheck();
    void RestoreAndCheck() => StartAndCheck();
}

internal static partial class Package
{
    internal const string ReleaseFile = "school-release.json";
    internal const string UpdateMarker = "application-update.pending";
    private static readonly JsonSerializerOptions JsonOptions = new() { WriteIndented = true };

    internal static string Component(string file)
    {
        if (file.Contains('\\') || file.Split('/').Any(p => p is "" or "." or "..") ||
            file.Split('/').Any(p => p.Equals("SchoolData", StringComparison.OrdinalIgnoreCase)) ||
            System.Text.RegularExpressions.Regex.IsMatch(file, @"(?i)\.(private|pem|pfx|key|db3?|sqlite3?|log)$|school-connection.*\.json$"))
            throw new IOException("ملف بيانات أو مسار غير مسموح داخل حزمة التحديث: " + file);
        if (file.StartsWith("Client/", StringComparison.Ordinal)) return "Client";
        if (file.StartsWith("artifacts/Build435/Runtime/Backend/", StringComparison.Ordinal) ||
            file.StartsWith("ServerV2/SchoolManagement.SyncApi/Sql/", StringComparison.Ordinal) ||
            file is "DistributionTools/school-bridge-windows-x64.exe" or "DistributionTools/school-bridge-windows-x86.exe") return "Sync";
        if (file == "SchoolSetup.exe" || file.StartsWith("Tools/SchoolSetup/", StringComparison.Ordinal) ||
            file.StartsWith("Tools/SourceDelivery435/", StringComparison.Ordinal) ||
            file == "Deployment/Hybrid435/Initialize-LocalSchool435.ps1") return "Setup";
        if (file.StartsWith("Dependencies/", StringComparison.Ordinal)) return "Prerequisites";
        if (file == ReleaseFile) return "Metadata";
        throw new IOException("ملف خارج مكونات التحديث المعتمدة: " + file);
    }
    private static bool Schema(string path) => path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase);
    private static string Digest(string file) { using var stream = File.OpenRead(file); return Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant(); }
    private static string StageAndHash(Stream input, string path)
    {
        using var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer = System.Buffers.ArrayPool<byte>.Shared.Rent(128 * 1024);
        try
        {
            int count;
            while ((count = input.Read(buffer, 0, buffer.Length)) != 0)
            {
                output.Write(buffer, 0, count);
                hash.AppendData(buffer, 0, count);
            }
            return Convert.ToHexString(hash.GetHashAndReset());
        }
        finally { System.Buffers.ArrayPool<byte>.Shared.Return(buffer); }
    }
    internal static SchoolRelease ReadRelease(Stream stream, bool allowLegacy = false)
    {
        var value = JsonSerializer.Deserialize<SchoolRelease>(stream) ?? throw new IOException("وصف الإصدار مفقود.");
        if (value.Format != 1 || value.Compatibility != 1 || value.Architecture is not ("x64" or "x86") || value.Components?.Count != 3 ||
            new[] { "Client", "Sync", "Setup" }.Any(k => !value.Components.TryGetValue(k, out var c) || c.Number < (allowLegacy ? 0 : 1) || string.IsNullOrWhiteSpace(c.Version)))
            throw new IOException("تنسيق الإصدار أو توافقه غير مدعوم؛ لم تتغير المدرسة.");
        return value;
    }
    internal static void UpdateApplication(string root, UpdateScope scope, Action<string>? progress = null,
        IUpdateLifecycle? testLifecycle = null, Stream? testPayload = null, bool requireCompleteRuntime = false)
    {
        using var mutex = new Mutex(false, @"Global\IntegratedSchoolSetup");
        bool locked; try { locked = mutex.WaitOne(0); } catch (AbandonedMutexException) { locked = true; }
        if (!locked) throw new IOException("يوجد تثبيت أو تحديث آخر قيد التشغيل.");
        try { UpdateApplicationLocked(root, scope, progress, testLifecycle, testPayload, requireCompleteRuntime); }
        finally { mutex.ReleaseMutex(); }
    }
    private static void UpdateApplicationLocked(string root, UpdateScope scope, Action<string>? progress,
        IUpdateLifecycle? testLifecycle, Stream? testPayload, bool requireCompleteRuntime)
    {
        var marker = SafePath(root, UpdateMarker);
        foreach (var pending in new[] { UpdateMarker, "setup-tools-update.pending", "installation.incomplete" })
            if (File.Exists(SafePath(root, pending))) throw new IOException("عملية سابقة لم تكتمل. احتفظ بنسخة الرجوع وراجع السجل: " + SafePath(root, pending));
        progress?.Invoke("جارٍ التحقق من التثبيت والحزمة قبل تغيير الملفات...");
        Verify(root);
        using var source = testPayload ?? OpenPayload() ?? throw new IOException("افتح ملف SchoolSetup.exe الكامل للإصدار الجديد لتحديث النظام.");
        using var zip = new ZipArchive(source, ZipArchiveMode.Read);
        using var input = (zip.GetEntry("payload-manifest.json") ?? throw new IOException("بيان التحديث مفقود")).Open();
        var incoming = JsonSerializer.Deserialize<Dictionary<string, string>>(input) ?? throw new IOException("بيان التحديث غير صالح");
        var current = JsonSerializer.Deserialize<Dictionary<string, string>>(RetryLockedFile(() => File.ReadAllText(SafePath(root, "payload-manifest.json"))))!;
        if (incoming.Count < 100 || incoming.Keys.Distinct(StringComparer.OrdinalIgnoreCase).Count() != incoming.Count ||
            zip.Entries.Select(e => e.FullName).Distinct(StringComparer.OrdinalIgnoreCase).Count() != zip.Entries.Count)
            throw new IOException("ملفات ناقصة أو مكررة في حزمة التحديث.");
        foreach (var key in current.Keys.Concat(incoming.Keys)) { SafePath(root, key); Component(key); }
        foreach (var entry in zip.Entries)
            if (entry.FullName != "payload-manifest.json" && (!incoming.ContainsKey(entry.FullName) || entry.Name.Length == 0))
                throw new IOException("الحزمة تحمل ملفًا غير موثق: " + entry.FullName);
        if (requireCompleteRuntime)
        {
            VerifyIncomingRuntimeArchive(zip);
            if (scope == UpdateScope.Client) VerifyExistingRuntimeForClientOnly(root);
        }
        var incomingReleaseEntry = zip.GetEntry(ReleaseFile) ?? throw new IOException("الحزمة لا تحمل رقم إصدار للتحديث.");
        byte[] releaseBytes; using (var s = incomingReleaseEntry.Open()) { using var buffer = new MemoryStream(); s.CopyTo(buffer); releaseBytes = buffer.ToArray(); }
        if (!incoming.TryGetValue(ReleaseFile, out var releaseHash) || !Convert.ToHexString(SHA256.HashData(releaseBytes)).Equals(releaseHash, StringComparison.OrdinalIgnoreCase)) throw new IOException("وصف الإصدار تالف.");
        using var releaseInput = new MemoryStream(releaseBytes); var release = ReadRelease(releaseInput);
        SchoolRelease? installed = null;
        if (current.ContainsKey(ReleaseFile)) { using var s = File.OpenRead(SafePath(root, ReleaseFile)); installed = ReadRelease(s, true); }
        if (release.Architecture != (installed?.Architecture ?? "x64") ||
            (requireCompleteRuntime && release.Architecture != BackendRuntimeRequirements464.WindowsArchitecture))
            throw new IOException("معمارية التحديث لا تطابق تثبيت المدرسة القائم. استخدم مثبت المعمارية نفسها.");
        var selected = new HashSet<string> { "Setup" };
        if (scope is UpdateScope.All or UpdateScope.Client) selected.Add("Client");
        if (scope is UpdateScope.All or UpdateScope.Sync) selected.Add("Sync");
        foreach (var group in selected)
        {
            if (installed != null && release.Components[group].Number < installed.Components[group].Number) throw new IOException("رُفض الرجوع لإصدار أقدم للمكون: " + group);
            var keys = current.Keys.Concat(incoming.Keys).Distinct().Where(k => Component(k) == group).ToArray();
            var different = keys.Any(k => !current.TryGetValue(k, out var a) || !incoming.TryGetValue(k, out var b) || !a.Equals(b, StringComparison.OrdinalIgnoreCase));
            if (installed != null && release.Components[group].Number == installed.Components[group].Number && different)
                throw new IOException("ملفات مختلفة تحمل رقم الإصدار نفسه. اطلب حزمة برقم إصدار جديد: " + group);
        }
        // Schema and database runtime upgrades require an explicit migration release, never file replacement.
        foreach (var key in current.Keys.Concat(incoming.Keys).Distinct().Where(k => Schema(k) || Component(k) == "Prerequisites"))
            if (!current.TryGetValue(key, out var a) || !incoming.TryGetValue(key, out var b) || !a.Equals(b, StringComparison.OrdinalIgnoreCase))
                throw new IOException("هذه الحزمة تغير متطلبات التشغيل أو مخطط قاعدة البيانات وتحتاج مسار ترقية مخصصًا: " + key);
        var desired = new Dictionary<string, string>(current);
        var changes = new List<string>();
        foreach (var key in current.Keys.Concat(incoming.Keys).Distinct().Where(k => selected.Contains(Component(k))))
        {
            current.TryGetValue(key, out var old); incoming.TryGetValue(key, out var next);
            if (string.Equals(old, next, StringComparison.OrdinalIgnoreCase)) continue;
            if (old == null && File.Exists(SafePath(root, key))) throw new IOException("ملف قائم غير تابع للمثبت؛ لم يُستبدل: " + key);
            changes.Add(key); if (next == null) desired.Remove(key); else desired[key] = next;
        }
        var merged = new Dictionary<string, ComponentRelease>(installed?.Components ?? new());
        foreach (var group in new[] { "Client", "Sync", "Setup" })
            if (selected.Contains(group)) merged[group] = release.Components[group];
            else if (!merged.ContainsKey(group)) merged[group] = new ComponentRelease(0, "legacy");
        // Legacy component 0 is recorded only locally; all distributed components start at 1.
        var mergedBytes = JsonSerializer.SerializeToUtf8Bytes(new SchoolRelease(1, 1, merged) { Architecture = release.Architecture }, JsonOptions);
        var mergedHash = Convert.ToHexString(SHA256.HashData(mergedBytes)).ToLowerInvariant();
        if (!current.TryGetValue(ReleaseFile, out var existingHash) || !existingHash.Equals(mergedHash, StringComparison.OrdinalIgnoreCase)) { changes.Add(ReleaseFile); desired[ReleaseFile] = mergedHash; }
        if (changes.Count == 0) { if (requireCompleteRuntime) VerifyRuntimeFiles(root); progress?.Invoke("المكونات المختارة محدثة بالفعل. لم تتغير أي ملفات."); return; }
        var syncImpact = changes.Any(k => Component(k) == "Sync" || k == "SchoolSetup.exe");
        var lifecycle = testLifecycle ?? new WindowsUpdateLifecycle(root, syncImpact, progress);
        lifecycle.Check();
        long required = changes.Where(incoming.ContainsKey).Sum(k => zip.GetEntry(k)?.Length ?? throw new IOException("ملف تحديث مفقود: " + k));
        required += changes.Where(current.ContainsKey).Sum(k => new FileInfo(SafePath(root, k)).Length);
        if (new DriveInfo(Path.GetPathRoot(Path.GetFullPath(root))!).AvailableFreeSpace < required + 512L * 1024 * 1024) throw new IOException("المساحة لا تكفي لملفات التحديث ونسخة الرجوع.");
        var transaction = SafePath(root, "UpdateBackups/" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(transaction);
        var originals = SafePath(transaction, "original"); var staged = SafePath(transaction, "new"); Directory.CreateDirectory(originals); Directory.CreateDirectory(staged);
        foreach (var key in changes)
        {
            if (!desired.ContainsKey(key)) continue;
            var file = SafePath(staged, key); Directory.CreateDirectory(Path.GetDirectoryName(file)!);
            using var stagedInput = key == ReleaseFile ? new MemoryStream(mergedBytes) :
                (zip.GetEntry(key) ?? throw new IOException("ملف مفقود: " + key)).Open();
            if (!StageAndHash(stagedInput, file).Equals(desired[key], StringComparison.OrdinalIgnoreCase)) throw new IOException("ملف تحديث تالف؛ لم يبدأ استبدال التثبيت: " + key);
        }
        var manifest = "payload-manifest.json"; changes.Add(manifest);
        File.WriteAllBytes(SafePath(staged, manifest), JsonSerializer.SerializeToUtf8Bytes(desired, JsonOptions));
        var newlyAdded = changes.Where(k => k != manifest && !current.ContainsKey(k)).ToArray();
        foreach (var key in changes.Except(newlyAdded)) { var file = SafePath(originals, key); Directory.CreateDirectory(Path.GetDirectoryName(file)!); RetryLockedFile(() => { File.Copy(SafePath(root, key), file); return true; }); }
        File.WriteAllText(SafePath(transaction, "transaction.json"), JsonSerializer.Serialize(new { scope = scope.ToString(), changed = changes, added = newlyAdded, restartService = lifecycle.WasRunning, originalServiceStartMode = lifecycle.OriginalServiceStartMode }, JsonOptions));
        File.WriteAllText(marker, transaction);
        var written = new List<string>(); bool stopAttempted = false;
        try
        {
            stopAttempted = true; lifecycle.Stop();
            // Probe every existing target after stopping only the service owned by this installation.
            foreach (var key in changes.Except(newlyAdded)) { using var probe = RetryLockedFile(() => new FileStream(SafePath(root, key), FileMode.Open, FileAccess.ReadWrite, FileShare.None)); }
            foreach (var key in changes)
            {
                var target = SafePath(root, key); Directory.CreateDirectory(Path.GetDirectoryName(target)!);
                written.Add(key); // Include an interrupted replacement in rollback recovery.
                if (key == manifest || desired.ContainsKey(key)) RetryLockedFile(() => { File.Copy(SafePath(staged, key), target, true); return true; }); else File.Delete(target);
            }
            if (requireCompleteRuntime) VerifyCompletePackage(root); else Verify(root);
            lifecycle.StartAndCheck();
            File.Delete(marker);
            File.WriteAllText(SafePath(transaction, "result.txt"), "COMPLETED");
            progress?.Invoke("اكتمل التحديث وفحصه. بيانات المدرسة وهويتها وشهادتها محفوظة. نسخة الرجوع: " + transaction);
        }
        catch (Exception failure)
        {
            try
            {
                if (stopAttempted) lifecycle.Stop();
                foreach (var key in written.AsEnumerable().Reverse())
                    if (newlyAdded.Contains(key)) File.Delete(SafePath(root, key)); else RetryLockedFile(() => { File.Copy(SafePath(originals, key), SafePath(root, key), true); return true; });
                Verify(root); if (stopAttempted) lifecycle.RestoreAndCheck();
                File.Delete(marker); File.WriteAllText(SafePath(transaction, "result.txt"), "ROLLED BACK: " + failure.Message);
            }
            catch (Exception recovery) { throw new IOException("التحديث يحتاج استردادًا من نسخة الرجوع: " + transaction, new AggregateException(failure, recovery)); }
            throw new IOException("لم ينجح التحديث؛ أُعيدت ملفات الإصدار السابق. السبب: " + failure.Message, failure);
        }
    }
}
