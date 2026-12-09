using System.Text.Json;

namespace SchoolSetup;

internal static partial class Package
{
    internal static SchoolRelease? InstalledReleaseForDisplay(string root)
    {
        // A power loss can truncate metadata; recovery must remain accessible before it is read.
        foreach (var pending in new[] { UpdateMarker, "setup-tools-update.pending", "installation.incomplete" })
            if (File.Exists(SafePath(root, pending))) return null;
        var path = SafePath(root, ReleaseFile);
        if (!File.Exists(path)) return null;
        using var input = File.OpenRead(path);
        return ReadRelease(input, true);
    }
    internal static void RecoverApplication(string root, Action<string>? progress = null, IUpdateLifecycle? testLifecycle = null)
    {
        using var mutex = new Mutex(false, @"Global\IntegratedSchoolSetup");
        bool locked; try { locked = mutex.WaitOne(0); } catch (AbandonedMutexException) { locked = true; }
        if (!locked) throw new IOException("تحديث آخر قيد التشغيل؛ انتظر انتهاءه.");
        try
        {
            var marker = SafePath(root, UpdateMarker);
            if (!File.Exists(marker)) { progress?.Invoke("لا يوجد تحديث متوقف يحتاج استردادًا."); return; }
            var transaction = Path.GetFullPath(File.ReadAllText(marker).Trim());
            if (!transaction.StartsWith(SafePath(root, "UpdateBackups") + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) throw new IOException("مسار استرداد غير صالح.");
            SafePath(root, Path.GetRelativePath(root, transaction));
            using var json = JsonDocument.Parse(File.ReadAllText(SafePath(transaction, "transaction.json")));
            var changed = json.RootElement.GetProperty("changed").Deserialize<string[]>() ?? throw new IOException("سجل الاسترداد ناقص.");
            var added = json.RootElement.GetProperty("added").Deserialize<string[]>() ?? throw new IOException("سجل الاسترداد ناقص.");
            var originals = SafePath(transaction, "original");
            var originalManifest = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(SafePath(originals, "payload-manifest.json")))!;
            foreach (var key in changed)
            {
                SafePath(root, key); if (key != "payload-manifest.json") Component(key);
                if (added.Contains(key)) { if (originalManifest.ContainsKey(key)) throw new IOException("سجل استرداد غير متسق."); continue; }
                if (key != "payload-manifest.json" && (!originalManifest.TryGetValue(key, out var hash) || !Digest(SafePath(originals, key)).Equals(hash, StringComparison.OrdinalIgnoreCase))) throw new IOException("نسخة الرجوع تالفة: " + key);
            }
            string? previousStartMode = null;
            if (json.RootElement.TryGetProperty("originalServiceStartMode", out var savedMode))
            {
                if (savedMode.ValueKind is not (JsonValueKind.Null or JsonValueKind.String)) throw new IOException("طريقة بدء الخدمة في سجل الاسترداد غير صالحة.");
                previousStartMode = WindowsUpdateLifecycle.ValidateStartMode(savedMode.ValueKind == JsonValueKind.Null ? null : savedMode.GetString());
            }
            var lifecycle = testLifecycle ?? new WindowsUpdateLifecycle(root, true, progress, json.RootElement.GetProperty("restartService").GetBoolean(), previousStartMode);
            lifecycle.Check(); lifecycle.Stop();
            foreach (var key in changed.Reverse())
            {
                if (added.Contains(key)) { if (File.Exists(SafePath(root, key))) File.Delete(SafePath(root, key)); }
                else File.Copy(SafePath(originals, key), SafePath(root, key), true);
            }
            Verify(root); lifecycle.RestoreAndCheck(); File.Delete(marker);
            File.WriteAllText(SafePath(transaction, "result.txt"), "RECOVERED");
            progress?.Invoke("استُعيد الإصدار السابق. ملفات المدرسة وهويتها باقية.");
        }
        finally { mutex.ReleaseMutex(); }
    }
}
