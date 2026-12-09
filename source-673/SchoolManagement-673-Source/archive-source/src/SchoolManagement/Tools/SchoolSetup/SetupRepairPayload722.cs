using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;

namespace SchoolSetup;

internal static partial class Package
{
    // A separate envelope for three installer files. It cannot be extracted as
    // a new school installation and is accepted only against the exact complete
    // current manifest by UpdateSetupTools. Full packages keep their full gates.
    private static void VerifySetupRepair722(ZipArchive zip)
    {
        var allowed = new HashSet<string>(SetupFiles, StringComparer.Ordinal) { "payload-manifest.json" };
        if (zip.Entries.Count != allowed.Count || zip.Entries.Any(e => e.Name.Length == 0 || !allowed.Remove(e.FullName)) || allowed.Count != 0)
            throw new IOException("حزمة تحديث المثبت تحتوي ملفات مفقودة أو مكررة أو غير مسموحة.");
        var manifestEntry = zip.GetEntry("payload-manifest.json")!;
        if (manifestEntry.Length is <= 0 or > 4 * 1024 * 1024) throw new IOException("حجم بيان تحديث المثبت غير صالح.");
        using var input = manifestEntry.Open();
        var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(input) ?? throw new IOException("بيان تحديث المثبت غير صالح.");
        if (manifest.Count < 100 || !manifest.ContainsKey("Client/SchoolManagement.Mobile.dll") ||
            SetupFiles.Any(key => !manifest.ContainsKey(key)) ||
            manifest.Any(pair => string.IsNullOrWhiteSpace(pair.Key) || pair.Key.Contains(':') || pair.Key.StartsWith('/') || pair.Key.Contains('\\') ||
                pair.Key.Split('/').Any(segment => segment is "" or "." or "..") || pair.Value == null || pair.Value.Length != 64 || !pair.Value.All(Uri.IsHexDigit)))
            throw new IOException("بيان تحديث المثبت لا يحدد حزمة أصلية كاملة وسليمة.");
        foreach (var relative in SetupFiles)
        {
            var entry = zip.GetEntry(relative)!;
            if (entry.Length is <= 0 or > 100L * 1024 * 1024) throw new IOException("حجم ملف تحديث المثبت غير صالح: " + relative);
            using var stream = entry.Open();
            if (!Convert.ToHexString(SHA256.HashData(stream)).Equals(manifest[relative], StringComparison.OrdinalIgnoreCase))
                throw new IOException("بصمة ملف تحديث المثبت غير مطابقة: " + relative);
        }
    }
}
