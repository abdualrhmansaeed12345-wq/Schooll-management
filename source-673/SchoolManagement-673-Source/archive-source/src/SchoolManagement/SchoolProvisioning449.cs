using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// Runtime metadata written by SchoolSetup beside its installed generic client.
// This is never a profile supplied by a web page, a login field, or UDP.
internal static class SchoolProvisioning449
{
    internal sealed record Prepared(string SchoolId, string OwnerKeyFingerprint, HybridProfile435 Profile);

    internal static Prepared? ReadForCurrentInstallation()
    {
#if WINDOWS
        return ReadInstallation(AppContext.BaseDirectory);
#else
        return null;
#endif
    }

    internal static Prepared? ReadInstallation(string clientDirectory)
    {
        var client = Path.GetFullPath(clientDirectory).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        if (!string.Equals(Path.GetFileName(client), "Client", StringComparison.OrdinalIgnoreCase)) return null;
        var root = Directory.GetParent(client)?.FullName;
        if (root is null) return null;
        var publicDirectory = Path.Combine(root, "Public");
        var seedPath = Path.Combine(publicDirectory, "school-provisioning449.public.json");
        if (!File.Exists(seedPath)) return null;

        // A random public JSON next to a development build is not an installer.
        foreach (var receipt in new[] { "SchoolSetup.exe", "payload-manifest.json", "school-release.json" })
            if (!File.Exists(Path.Combine(root, receipt)))
                throw new InvalidDataException("تهيئة المدرسة غير مكتملة؛ أكمل الإعداد من SchoolSetup دون حذف بياناتك.");
        foreach (var directory in new[] { client, publicDirectory, Path.Combine(root, "artifacts"), Path.Combine(root, "artifacts", "LocalHost435") })
            RejectLink(directory);

        using var seed = ReadJson(seedPath, 16384);
        Exact(seed.RootElement, "protocol", "schoolId", "ownerKeyFingerprint", "reserved", "profile");
        var d = seed.RootElement;
        if (d.GetProperty("protocol").ValueKind != JsonValueKind.Number || !d.GetProperty("protocol").TryGetInt32(out var version) || version != 1 || d.GetProperty("reserved").ValueKind != JsonValueKind.True)
            throw new InvalidDataException("إصدار تهيئة المدرسة غير مدعوم.");
        var school = RequiredText(d, "schoolId");
        var fingerprint = RequiredText(d, "ownerKeyFingerprint");
        if (!Regex.IsMatch(school, @"\ASCH-[A-Z2-9]{6,24}\z") || !Regex.IsMatch(fingerprint, @"\A[a-f0-9]{64}\z"))
            throw new InvalidDataException("هوية حجز المدرسة غير صالحة.");
        var seedProfile = ReadProfile(d.GetProperty("profile"));
        if (seedProfile.SchoolId != school) throw new InvalidDataException("رمز المدرسة لا يطابق تهيئة اتصالها.");

        using var selected = ReadJson(Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json"), 4096);
        Exact(selected.RootElement, "schoolId");
        if (RequiredText(selected.RootElement, "schoolId") != school)
            throw new InvalidDataException("المدرسة المختارة في المثبّت مختلفة؛ لم تُغيّر هوية التطبيق.");
        using var installed = ReadJson(Path.Combine(publicDirectory, "school-connection.public.json"), 8192);
        var current = ReadProfile(installed.RootElement);
        if (current.SchoolId != school || current.AuthorityId != seedProfile.AuthorityId ||
            current.CertificateSha256 != seedProfile.CertificateSha256 || current.LocalEndpoint != seedProfile.LocalEndpoint)
            throw new InvalidDataException("اتصال المدرسة المثبّت لا يطابق الحجز الأصلي؛ لم تُبدّل الثقة أو هوية المدرسة.");
        // The installer may subsequently add a VPN route to the same pinned primary.
        return new Prepared(school, fingerprint, current);
    }

    internal static bool MaySeed(bool nativePristine, bool demo, bool officialLocked, bool recovered, string recoveryMessage,
        string selectedSchool, bool selectedReady, string preparedSchool) =>
        nativePristine && !demo && !officialLocked && !recovered && string.IsNullOrEmpty(recoveryMessage) && !selectedReady &&
        (string.IsNullOrEmpty(selectedSchool) || string.Equals(selectedSchool, preparedSchool, StringComparison.Ordinal));

    private static JsonDocument ReadJson(string file, int limit)
    {
        RejectLink(file);
        using var stream = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read);
        if (stream.Length is < 2 || stream.Length > limit) throw new InvalidDataException("ملف تهيئة المدرسة مفقود أو يتجاوز الحد المسموح.");
        var bytes = new byte[(int)stream.Length];
        stream.ReadExactly(bytes);
        if (stream.ReadByte() != -1) throw new InvalidDataException("تغيّر ملف تهيئة المدرسة أثناء قراءته.");
        var text = new UTF8Encoding(false, true).GetString(bytes);
        if (text.Length > 0 && text[0] == '\ufeff') text = text[1..];
        return JsonDocument.Parse(text, new JsonDocumentOptions { MaxDepth = 8 });
    }

    private static void RejectLink(string path)
    {
        if (!File.Exists(path) && !Directory.Exists(path)) throw new InvalidDataException("مسار تهيئة المدرسة غير مكتمل.");
        if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) throw new InvalidDataException("مسار تهيئة المدرسة لا يجوز أن يكون رابطًا إلى موقع آخر.");
    }

    private static void Exact(JsonElement value, params string[] names)
    {
        if (value.ValueKind != JsonValueKind.Object) throw new InvalidDataException("ملف تهيئة المدرسة ليس كائنًا صالحًا.");
        var fields = value.EnumerateObject().ToArray();
        if (fields.Length != names.Length || fields.Select(x => x.Name).Distinct(StringComparer.Ordinal).Count() != fields.Length ||
            fields.Any(x => !names.Contains(x.Name, StringComparer.Ordinal))) throw new InvalidDataException("حقول تهيئة المدرسة غير صالحة أو مكررة.");
    }

    private static string RequiredText(JsonElement value, string name)
    {
        var field = value.GetProperty(name);
        if (field.ValueKind != JsonValueKind.String || string.IsNullOrEmpty(field.GetString())) throw new InvalidDataException("هوية تهيئة المدرسة ناقصة.");
        return field.GetString()!;
    }

    private static HybridProfile435 ReadProfile(JsonElement value)
    {
        if (value.ValueKind != JsonValueKind.Object) throw new InvalidDataException("ملف الاتصال العام غير صالح.");
        var fields = value.EnumerateObject().ToArray();
        if (fields.Select(x => x.Name).Distinct(StringComparer.Ordinal).Count() != fields.Length)
            throw new InvalidDataException("ملف الاتصال يحتوي حقولًا مكررة.");
        foreach (var field in new[] { "schoolId", "authorityId", "localEndpoint", "cloudEndpoint", "certificateSha256", "mode" })
            if (!value.TryGetProperty(field, out var text) || text.ValueKind != JsonValueKind.String)
                throw new InvalidDataException("ملف الاتصال العام ناقص.");
        if (!value.TryGetProperty("version", out var version) || version.ValueKind != JsonValueKind.Number || !version.TryGetInt32(out var number) || number != 1)
            throw new InvalidDataException("إصدار ملف الاتصال العام غير صالح.");
        return HybridProfile435.Parse(value.GetRawText());
    }
}
