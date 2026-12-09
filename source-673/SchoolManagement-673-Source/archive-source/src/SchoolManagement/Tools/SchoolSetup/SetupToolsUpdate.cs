using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;

namespace SchoolSetup;

internal static partial class Package
{
    // This is an installer repair, not a client/server upgrade or a school migration.
    private static readonly HashSet<string> SetupFiles = new(StringComparer.Ordinal)
    { "SchoolSetup.exe", "Tools/SchoolSetup/Runtime.ps1", "Tools/SchoolSetup/README_AR.txt" };

    internal static void UpdateSetupTools(string root, Action<string>? progress = null)
    {
        using var mutex = new Mutex(false, @"Global\IntegratedSchoolSetup");
        bool locked;
        try { locked = mutex.WaitOne(0); } catch (AbandonedMutexException) { locked = true; }
        if (!locked) throw new IOException("توجد تهيئة أخرى قيد التشغيل؛ انتظر انتهاء المعالج الآخر.");
        try { UpdateSetupToolsLocked(root, progress); }
        finally { mutex.ReleaseMutex(); }
    }

    private static void UpdateSetupToolsLocked(string root, Action<string>? progress)
    {
        var marker = SafePath(root, "setup-tools-update.pending");
        if (File.Exists(marker)) throw new IOException("تحديث أدوات إعداد سابق لم يكتمل. مسار النسخة الاحتياطية محفوظ في: " + marker);
        if (File.Exists(SafePath(root, UpdateMarker)))
            throw new IOException("تحديث البرنامج السابق لم يكتمل. استخدم «استرداد تحديث متوقف» من المثبت القائم قبل تحديث أدوات الإعداد. حُفظ سجل الاسترداد وملفاته ولم يبدأ استبدال المثبت.");
        if (File.Exists(SafePath(root, "installation.incomplete"))) throw new IOException("فك الحزمة السابقة غير مكتمل؛ لم تُستبدل ملفاتها.");
        Verify(root);
        using var source = OpenPayload() ?? throw new IOException("لتحديث المعالج افتح ملف التثبيت الكامل الجديد.");
        using var zip = new ZipArchive(source, ZipArchiveMode.Read);
        if (SetupRepairOnly) VerifySetupRepair722(zip);
        using var manifestInput = (zip.GetEntry("payload-manifest.json") ?? throw new IOException("بيان الحزمة مفقود")).Open();
        var incoming = JsonSerializer.Deserialize<Dictionary<string, string>>(manifestInput) ?? throw new IOException("بيان الحزمة غير صالح");
        var manifestPath = SafePath(root, "payload-manifest.json");
        var current = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(manifestPath))!;
        if (current.Count != incoming.Count || current.Keys.Any(k => !incoming.ContainsKey(k)))
            throw new IOException("ملفات الحزمة تختلف عن التثبيت القائم. هذا الإصلاح مخصص لأدوات الإعداد فقط.");
        foreach (var pair in current.Where(p => !SetupFiles.Contains(p.Key)))
            if (!pair.Value.Equals(incoming[pair.Key], StringComparison.OrdinalIgnoreCase))
                throw new IOException("إصدار البرنامج أو الخادم مختلف؛ لم يُستبدل التثبيت القائم: " + pair.Key);
        var changes = SetupFiles.Where(k => !current[k].Equals(incoming[k], StringComparison.OrdinalIgnoreCase)).ToArray();
        if (changes.Length == 0) { progress?.Invoke("أدوات الإعداد الحالية محدثة؛ جرى التحقق من سلامة ملفات التثبيت."); return; }

        var replacements = new Dictionary<string, byte[]>();
        foreach (var relative in changes)
        {
            var entry = zip.GetEntry(relative) ?? throw new IOException("ملف إصلاح مفقود: " + relative);
            if (entry.Length > 100L * 1024 * 1024) throw new IOException("حجم ملف الإصلاح غير متوقع.");
            using var input = entry.Open(); using var buffer = new MemoryStream(); input.CopyTo(buffer);
            var bytes = buffer.ToArray();
            if (!Convert.ToHexString(SHA256.HashData(bytes)).Equals(incoming[relative], StringComparison.OrdinalIgnoreCase)) throw new IOException("ملف الإصلاح تالف: " + relative);
            replacements.Add(relative, bytes);
        }
        replacements.Add("payload-manifest.json", JsonSerializer.SerializeToUtf8Bytes(incoming, new JsonSerializerOptions { WriteIndented = true }));
        // Check all targets before the first write, including a running installed wizard/service.
        foreach (var relative in replacements.Keys)
        {
            try { using var probe = new FileStream(SafePath(root, relative), FileMode.Open, FileAccess.ReadWrite, FileShare.None); }
            catch (IOException e) { throw new IOException("أغلق معالج الإعداد القديم ثم أعد المحاولة. إذا كانت خدمة المدرسة قيد التشغيل، يلزم إيقافها قبل تحديث المعالج. لم يبدأ استبدال الملفات.", e); }
        }
        var backup = SafePath(root, "SetupBackups/" + DateTime.UtcNow.ToString("yyyyMMdd-HHmmss") + "-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(backup);
        foreach (var relative in replacements.Keys)
        {
            var copy = SafePath(backup, relative); Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
            File.Copy(SafePath(root, relative), copy, false);
        }
        File.WriteAllText(marker, backup);
        var changed = new List<string>();
        try
        {
            foreach (var pair in replacements)
            {
                var target = SafePath(root, pair.Key);
                var temporary = SafePath(root, pair.Key + ".setup-" + Guid.NewGuid().ToString("N"));
                try { File.WriteAllBytes(temporary, pair.Value); File.Move(temporary, target, true); changed.Add(pair.Key); }
                finally { if (File.Exists(temporary)) File.Delete(temporary); }
            }
            Verify(root);
            File.Delete(marker);
        }
        catch (Exception failure)
        {
            try
            {
                foreach (var relative in changed.AsEnumerable().Reverse()) File.Copy(SafePath(backup, relative), SafePath(root, relative), true);
                Verify(root); File.Delete(marker);
            }
            catch (Exception recovery) { throw new IOException("تعذر استكمال تحديث أدوات الإعداد والرجوع التلقائي. ملفات الرجوع محفوظة في: " + backup, new AggregateException(failure, recovery)); }
            throw new IOException("تعذر تحديث المعالج؛ أُعيدت أدوات الإعداد السابقة. السبب: " + failure.Message, failure);
        }
        progress?.Invoke("تم تحديث أدوات الإعداد فقط. احتُفظ بالبرنامج والخادم وبيانات المدرسة وشهادتها. نسخة الرجوع: " + backup);
    }
}

