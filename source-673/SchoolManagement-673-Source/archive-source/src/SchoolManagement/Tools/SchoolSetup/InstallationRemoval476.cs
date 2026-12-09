using System.Security.Cryptography;
using System.Text.Json;

namespace SchoolSetup;

internal sealed record RemovalService476(string Name, string Command);
internal sealed record RemovalPlan476(string Root, string ManifestSha256, IReadOnlyList<RemovalService476> Services, long FileCount, long Bytes);

internal interface IRemovalHost476
{
    IReadOnlyList<RemovalService476> ReadServices();
    void EnsureClientClosed(string root);
    void StopAndRemoveServices(IReadOnlyList<RemovalService476> services, Action<string>? progress);
    void EnsureNoOwnedProcesses(string root);
    void RemoveIntegration(string root);
}

// The removal boundary is the user's explicitly selected installation, never a drive,
// a parent folder, a link target, an unverified service, or another school's installation.
internal static class InstallationRemoval476
{
    internal static bool Within(string path, string root) => path.Equals(root, StringComparison.OrdinalIgnoreCase) || path.StartsWith(root.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase);

    internal static string ValidateRoot(string requested)
    {
        var root = InstallationLocation453.ValidateTarget(requested);
        if (!InstallationLocation453.LooksInstalled(root)) throw new IOException("اختر مجلد تثبيت معروفًا يحمل SchoolSetup وبيان الحزمة؛ لم يُحذف أي ملف.");
        var protectedRoots = new[] {
            Environment.GetFolderPath(Environment.SpecialFolder.Windows),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
            Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
            Path.GetTempPath().TrimEnd('\\')
        };
        if (protectedRoots.Any(p => p.Length > 0 && Within(Path.GetFullPath(p).TrimEnd('\\'), root)))
            throw new IOException("لا يمكن إزالة مجلد Windows أو المستخدم أو البرامج أو مجلد أب يحتويها.");
        if (File.Exists(Path.Combine(root, "AGENTS.md")) || Directory.Exists(Path.Combine(root, ".git")) || Directory.EnumerateFiles(root, "*.csproj").Any())
            throw new IOException("هذا مجلد مصدر مشروع؛ الإزالة مخصصة لنسخة البرنامج المثبتة فقط.");
        return root;
    }

    internal static IReadOnlyList<RemovalService476> OwnedServices(string root, IEnumerable<RemovalService476> services)
    {
        var owned = new List<RemovalService476>();
        var executable = Path.Combine(root, "SchoolSetup.exe");
        foreach (var service in services)
        {
            var candidate = InstallationLocation453.RootFromServiceCommand(service.Command);
            if (candidate == null)
            {
                if (service.Command.Contains('"' + executable + '"', StringComparison.OrdinalIgnoreCase))
                    throw new IOException("تعذر التحقق من أمر خدمة مرتبطة بهذا المجلد؛ لم تُوقف أي خدمة: " + service.Name);
                continue;
            }
            if (!candidate.Equals(root, StringComparison.OrdinalIgnoreCase)) continue;
            var prefix = "IntegratedSchool-";
            var school = service.Name.StartsWith(prefix, StringComparison.Ordinal) ? service.Name[prefix.Length..] : "";
            if (!SetupInput.ValidSchool(school) || !service.Command.Equals('"' + executable + "\" --service " + school, StringComparison.OrdinalIgnoreCase))
                throw new IOException("اسم الخدمة لا يطابق هوية ومسار هذا التثبيت؛ لم تُوقف: " + service.Name);
            owned.Add(service);
        }
        return owned.OrderBy(s => s.Name, StringComparer.Ordinal).ToArray();
    }

    internal static RemovalPlan476 Inspect(string requested, IRemovalHost476 host)
    {
        var root = ValidateRoot(requested);
        host.EnsureClientClosed(root);
        var manifestFile = Path.Combine(root, "payload-manifest.json");
        var manifestBytes = File.ReadAllBytes(manifestFile);
        var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(manifestBytes) ?? throw new IOException("بيان الحزمة غير صالح.");
        foreach (var entry in manifest.Keys)
        {
            if (string.IsNullOrWhiteSpace(entry) || Path.IsPathRooted(entry) || entry.Contains(':')) throw new IOException("بيان الحزمة يحتوي مسارًا غير آمن.");
            var item = Path.GetFullPath(Path.Combine(root, entry.Replace('/', '\\')));
            if (!Within(item, root) || item.Equals(root, StringComparison.OrdinalIgnoreCase)) throw new IOException("بيان الحزمة يشير خارج مجلد التثبيت.");
        }
        long count = 0, bytes = 0;
        var folders = new Stack<string>(); folders.Push(root);
        while (folders.Count > 0)
        {
            var directory = folders.Pop(); RejectLink(directory);
            foreach (var item in Directory.EnumerateFileSystemEntries(directory))
            {
                var attributes = File.GetAttributes(item); RejectLink(item, attributes);
                if ((attributes & FileAttributes.Directory) != 0) folders.Push(item);
                else { count++; bytes = checked(bytes + new FileInfo(item).Length); }
            }
        }
        return new(root, Convert.ToHexString(SHA256.HashData(manifestBytes)), OwnedServices(root, host.ReadServices()), count, bytes);
    }

    internal static void Execute(RemovalPlan476 confirmed, IRemovalHost476 host, Action<string>? progress = null)
    {
        // Revalidate after the confirmation dialog; do not act on a stale folder or service command.
        var current = Inspect(confirmed.Root, host);
        if (current.ManifestSha256 != confirmed.ManifestSha256 || !current.Services.SequenceEqual(confirmed.Services))
            throw new IOException("تغير التثبيت أو تسجيل خدمته بعد المراجعة. أعد فتح الإزالة للتحقق من المسار والخدمات مجددًا.");
        host.StopAndRemoveServices(current.Services, progress);
        host.EnsureNoOwnedProcesses(current.Root);
        progress?.Invoke("إزالة ملفات البرنامج وبيانات المدرسة من المجلد المحدد…");
        DeleteTree(current.Root, true);
        if (Directory.Exists(current.Root)) throw new IOException("لم تكتمل إزالة المجلد. احتُفظ بسجل النتيجة للمراجعة.");
        host.RemoveIntegration(current.Root);
        progress?.Invoke("اكتملت إزالة مجلد البرنامج وخدماته المرتبطة بهذا المسار.");
    }

    internal static void RejectLink(string path, FileAttributes? attributes = null)
    {
        if (((attributes ?? File.GetAttributes(path)) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("توقفت الإزالة لأن المجلد يحتوي رابطًا أو نقطة تحويل: " + path);
    }

    private static void DeleteTree(string directory, bool top)
    {
        RejectLink(directory);
        // Keep the installation evidence and wizard until all ordinary files are removed,
        // so an interrupted deletion is still recognizable and can be retried.
        var entries = Directory.EnumerateFileSystemEntries(directory).OrderBy(p => top && Path.GetFileName(p).Equals("payload-manifest.json", StringComparison.OrdinalIgnoreCase) ? 2 : top && Path.GetFileName(p).Equals("SchoolSetup.exe", StringComparison.OrdinalIgnoreCase) ? 1 : 0).ToArray();
        foreach (var path in entries)
        {
            var attributes = File.GetAttributes(path); RejectLink(path, attributes);
            if ((attributes & FileAttributes.Directory) != 0) DeleteTree(path, false);
            else
            {
                if ((attributes & FileAttributes.ReadOnly) != 0) File.SetAttributes(path, attributes & ~FileAttributes.ReadOnly);
                File.Delete(path);
            }
        }
        Directory.Delete(directory, false);
    }
}
