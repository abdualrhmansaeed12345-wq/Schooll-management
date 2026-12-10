using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// Public, explicitly paired connection information; never a DB key, password or VPS secret.
internal sealed record HybridProfile435
{
    [JsonPropertyName("version")] public int Version { get; init; } = 1;
    [JsonPropertyName("schoolId")] public string SchoolId { get; init; } = "";
    [JsonPropertyName("authorityId")] public string AuthorityId { get; init; } = "";
    [JsonPropertyName("localEndpoint")] public string LocalEndpoint { get; init; } = "";
    [JsonPropertyName("cloudEndpoint")] public string CloudEndpoint { get; init; } = "";
    [JsonPropertyName("privateEndpoint"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] public string? PrivateEndpoint { get; init; }
    [JsonPropertyName("certificateSha256")] public string CertificateSha256 { get; init; } = "";
    [JsonPropertyName("mode")] public string Mode { get; init; } = "local-relay";

    internal static string NormalizeSchoolCode(string value)
    {
        var clean = Regex.Replace((value ?? "").Normalize(NormalizationForm.FormKC), "[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]", "").Trim();
        clean = Regex.Replace(clean, "[\u2010-\u2015\u2212\ufe63\uff0d]", "-");
        clean = Regex.Replace(clean, "[٠-٩]", m => ((int)m.Value[0] - 1632).ToString(System.Globalization.CultureInfo.InvariantCulture));
        clean = Regex.Replace(clean, "[۰-۹]", m => ((int)m.Value[0] - 1776).ToString(System.Globalization.CultureInfo.InvariantCulture));
        return clean.ToUpperInvariant();
    }
    internal static bool PrivateV4(string host)
    {
        if (!IPAddress.TryParse(host, out var ip) || ip.AddressFamily != System.Net.Sockets.AddressFamily.InterNetwork) return false;
        var b = ip.GetAddressBytes();
        return b[0] == 10 || b[0] == 172 && b[1] is >= 16 and <= 31 || b[0] == 192 && b[1] == 168;
    }
    internal static bool OverlayV4(string host)
    {
        if (PrivateV4(host)) return true;
        if (!IPAddress.TryParse(host, out var ip) || ip.AddressFamily != System.Net.Sockets.AddressFamily.InterNetwork) return false;
        var b = ip.GetAddressBytes();
        return b[0] == 100 && b[1] is >= 64 and <= 127;
    }
    internal bool IsPrivateEndpoint(string endpoint) =>
        !string.IsNullOrEmpty(PrivateEndpoint) && string.Equals(endpoint, PrivateEndpoint, StringComparison.Ordinal);

    internal HybridProfile435 Validate()
    {
        if (Version != 1 || Mode != "local-relay" || !Regex.IsMatch(SchoolId, "^SCH-[A-Z2-9]{6,24}$") ||
            !Regex.IsMatch(AuthorityId, "^LAN435-[a-f0-9]{32}$") || !Regex.IsMatch(CertificateSha256, "^[a-f0-9]{64}$"))
            throw new InvalidDataException("هوية المدرسة المحلية أو بصمة شهادتها غير صالحة.");
        var local = StrictUri(LocalEndpoint);
        if (!PrivateV4(local.Host) || local.IsDefaultPort || local.AbsolutePath != "/api/sync")
            throw new InvalidDataException("استخدم عنوان IPv4 خاصًا ومنفذًا مخصصًا ومسار /api/sync للكمبيوتر.");
        if (!string.IsNullOrEmpty(PrivateEndpoint))
        {
            var remote = StrictUri(PrivateEndpoint);
            if (!OverlayV4(remote.Host) || remote.Port < 1024 || remote.AbsolutePath != "/api/sync" || remote == local)
                throw new InvalidDataException("قناة الشبكة الخاصة تحتاج عنوان IPv4 خاصًا أو عنوان VPN ومنفذًا مخصصًا إلى الكمبيوتر نفسه.");
        }
        if (CloudEndpoint.Length > 0)
        {
            var cloud = StrictUri(CloudEndpoint);
            if (cloud.HostNameType != UriHostNameType.Dns || !cloud.Host.Contains('.') || cloud.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase) ||
                cloud.AbsolutePath != "/hybrid435/" + SchoolId + "/api/sync")
                throw new InvalidDataException("رابط VPS يجب أن يكون بوابة المدرسة المقترنة، لا قاعدة بيانات مستقلة.");
        }
        return this;
    }
    private static Uri StrictUri(string value)
    {
        if (value.Length > 1024 || Regex.IsMatch(value, "[\\s\u200b-\u200f\u202a-\u202e\u2066-\u2069]") ||
            !Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.Scheme != "https" || uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0)
            throw new InvalidDataException("عنوان اتصال المدرسة يجب أن يكون HTTPS دون معاملات أو بيانات دخول.");
        return uri;
    }
    internal static HybridProfile435 Parse(string json)
    {
        if (json.Length > 6000) throw new InvalidDataException("ملف اتصال أكبر من الحد الآمن.");
        using var doc = JsonDocument.Parse(json);
        var allowed = new[] { "version", "schoolId", "authorityId", "localEndpoint", "cloudEndpoint", "privateEndpoint", "certificateSha256", "mode" };
        if (doc.RootElement.ValueKind != JsonValueKind.Object || doc.RootElement.EnumerateObject().Any(p => !allowed.Contains(p.Name, StringComparer.Ordinal)))
            throw new InvalidDataException("المطلوب ملف school-connection.public.json؛ لا تُدخل إعداد الخادم السري.");
        return (JsonSerializer.Deserialize<HybridProfile435>(json) ?? throw new InvalidDataException("ملف اتصال فارغ.")).Validate();
    }
}

internal static class HybridProfileStore435
{
    private static string DirectoryPath => Path.Combine(SchoolStorage.AppDataDirectory, "Hybrid435");
    private static string FileName(string school) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(school))).ToLowerInvariant() + ".json";
    internal static HybridProfile435? Read(string school)
    {
        var path = Path.Combine(DirectoryPath, FileName(school));
        return File.Exists(path) ? HybridProfile435.Parse(File.ReadAllText(path, Encoding.UTF8)) : null;
    }
    internal static HybridProfile435? Find(Uri logicalEndpoint)
    {
        if (!HybridProfile435.OverlayV4(logicalEndpoint.Host) || !Directory.Exists(DirectoryPath)) return null;
        HybridProfile435? found = null;
        // Bounded registry, not a scan of SchoolData or the school's records.
        var files = Directory.GetFiles(DirectoryPath, "*.json");
        if (files.Length > 32) throw new InvalidDataException("راجع عدد اتصالات المدارس المحفوظة.");
        foreach (var file in files)
        {
            var p = HybridProfile435.Parse(File.ReadAllText(file, Encoding.UTF8));
            if (new Uri(p.LocalEndpoint) != logicalEndpoint && !p.IsPrivateEndpoint(logicalEndpoint.AbsoluteUri)) continue;
            if (found != null && found.SchoolId != p.SchoolId)
                throw new InvalidDataException("العنوان المحلي محفوظ لأكثر من مدرسة. راجع الربط؛ لم تُرسل بيانات دخول.");
            found = p;
        }
        return found;
    }
    internal static void Save(HybridProfile435 profile)
    {
        profile.Validate(); Directory.CreateDirectory(DirectoryPath);
        var previous = Read(profile.SchoolId);
        if (previous != null && (previous.AuthorityId != profile.AuthorityId || previous.LocalEndpoint != profile.LocalEndpoint))
            throw new InvalidOperationException("تغيير سلطة المدرسة أو عنوانها الأساسي يحتاج إجراء نقل متحقق.");
        var target = Path.Combine(DirectoryPath, FileName(profile.SchoolId));
        var temporary = target + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var file = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough))
            {
                var bytes = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(profile)); file.Write(bytes); file.Flush(true);
            }
            File.Move(temporary, target, true);
            if (Read(profile.SchoolId) != profile) throw new IOException("لم يتأكد حفظ الاتصال المحلي.");
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}

// A separately confirmed VPN alias is public trust metadata, never school data.
// Keep it below a subdirectory: the legacy profile registry scans top-level JSON.
internal static class SchoolApprovedAlias459
{
    private static string DirectoryPath => Path.Combine(SchoolStorage.AppDataDirectory, "Hybrid435", "ApprovedAliases459");
    private static string PathFor(HybridProfile435 p) => Path.Combine(DirectoryPath, Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(p.SchoolId))).ToLowerInvariant() + ".json");
    internal static bool Matches(HybridProfile435 p)
    {
        if (string.IsNullOrEmpty(p.PrivateEndpoint)) return false;
        var path = PathFor(p);
        if (!File.Exists(path)) return false;
        if (new FileInfo(path).Length > 6000) throw new InvalidDataException("بيانات اعتماد مسار المدرسة تتجاوز الحد.");
        return HybridProfile435.Parse(File.ReadAllText(path, Encoding.UTF8)) == p;
    }
    internal static void Confirm(HybridProfile435 p)
    {
        p.Validate(); if (string.IsNullOrEmpty(p.PrivateEndpoint)) return;
        Directory.CreateDirectory(DirectoryPath);
        if (!File.Exists(PathFor(p)) && Directory.GetFiles(DirectoryPath, "*.json").Length >= 32) throw new InvalidDataException("عدد اتصالات المدارس المحفوظة يتجاوز الحد.");
        var temp = PathFor(p) + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var file = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough))
            { file.Write(JsonSerializer.SerializeToUtf8Bytes(p)); file.Flush(true); }
            File.Move(temp, PathFor(p), true);
            if (!Matches(p)) throw new IOException("لم يتأكد حفظ اعتماد مسار الشبكة الخاصة.");
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
}
