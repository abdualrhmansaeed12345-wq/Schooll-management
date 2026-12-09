using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// Shared by the client and SchoolSetup. Public routing proof only: never account
// authentication, a private key, or a replacement for the school's pinned TLS.
internal static class SchoolRouteAttestation449
{
    internal const string KeyId = "school-routing-449";
    internal const string PublisherPublicKeyBase64 = SchoolDirectoryAuthority449.PublicKeySpkiBase64;
    internal const int MaximumAttestationCharacters = 12288;
    internal sealed record VerifiedRoute(string SchoolId, long Revision, long IssuedAtUnix,
        long ExpiresAtUnix, string ProfileJson, string ProfileHash);

    internal static VerifiedRoute Verify(string attestation, string expectedSchool, DateTimeOffset? clock = null) =>
        VerifyWithKey(attestation, expectedSchool, PublisherPublicKeyBase64, clock);

    // The production call sites always use Verify above. Supplying a key is useful
    // for isolated cryptographic tests and does not accept any JS/network key.
    internal static VerifiedRoute VerifyWithKey(string attestation, string expectedSchool,
        string publicSpkiBase64, DateTimeOffset? clock = null)
    {
        School(expectedSchool);
        if (attestation is null || attestation.Length is < 20 or > MaximumAttestationCharacters)
            throw Invalid("حجم إثبات اتصال المدرسة غير صالح.");
        var parts = attestation.Split('.');
        if (parts.Length != 3 || parts[0] != "SCHR1") throw Invalid("صيغة إثبات اتصال المدرسة غير مدعومة.");
        var payload = Decode(parts[1], 8192);
        var signature = Decode(parts[2], 64);
        if (signature.Length != 64) throw Invalid("توقيع إثبات المدرسة غير صالح.");
        var prefix = Encoding.UTF8.GetBytes("SchoolRoute449\n");
        var signed = new byte[prefix.Length + payload.Length];
        prefix.CopyTo(signed, 0); payload.CopyTo(signed, prefix.Length);
        try
        {
            using var verifier = ECDsa.Create();
            var spki = Convert.FromBase64String(publicSpkiBase64);
            verifier.ImportSubjectPublicKeyInfo(spki, out var consumed);
            if (consumed != spki.Length || verifier.KeySize != 256 ||
                verifier.ExportParameters(false).Curve.Oid.Value != "1.2.840.10045.3.1.7" ||
                !verifier.VerifyData(signed, signature, HashAlgorithmName.SHA256,
                    DSASignatureFormat.IeeeP1363FixedFieldConcatenation))
                throw Invalid("لم يثبت توقيع ناشر النظام على اتصال المدرسة؛ لم تُرسل كلمة المرور.");
        }
        catch (Exception error) when (error is CryptographicException or FormatException or ArgumentException)
        { throw Invalid("تعذر التحقق من توقيع اتصال المدرسة؛ لم تُرسل كلمة المرور.", error); }
        try
        {
            using var document = JsonDocument.Parse(payload, new JsonDocumentOptions { MaxDepth = 8 });
            var root = document.RootElement;
            Exact(root, "protocol", "purpose", "keyId", "schoolId", "revision", "issuedAtUnix", "expiresAtUnix", "profile");
            if (Integer(root, "protocol") != 1 || Text(root, "purpose", 32) != "school-route" ||
                Text(root, "keyId", 64) != KeyId || Text(root, "schoolId", 40) != expectedSchool)
                throw Invalid("إثبات الاتصال لا يطابق رمز المدرسة أو بروتوكولها.");
            var revision = Integer(root, "revision");
            var issued = Integer(root, "issuedAtUnix");
            var expires = Integer(root, "expiresAtUnix");
            var now = (clock ?? DateTimeOffset.UtcNow).ToUnixTimeSeconds();
            if (revision is < 1 or > 9007199254740991L || issued < 0 || expires <= issued ||
                expires - issued > 31L * 86400 || issued > now + 300 || expires <= now)
                throw Invalid("إثبات اتصال المدرسة منتهي أو غير صالح زمنيًا؛ يلزم تحديث بيانات الاتصال من خدمة الإعداد.");
            var profile = CanonicalDirectoryProfileJson(root.GetProperty("profile"));
            using var profileDocument = JsonDocument.Parse(profile);
            if (profileDocument.RootElement.GetProperty("schoolId").GetString() != expectedSchool)
                throw Invalid("هوية ملف الاتصال لا تطابق إثبات المدرسة.");
            return new VerifiedRoute(expectedSchool, revision, issued, expires, profile, HashCanonical(profile));
        }
        catch (Exception error) when (error is JsonException or KeyNotFoundException or InvalidOperationException or DecoderFallbackException)
        { throw Invalid("بيانات إثبات اتصال المدرسة غير صالحة.", error); }
    }

    internal static string CanonicalProfileJson(string json)
    {
        if (json is null || Encoding.UTF8.GetByteCount(json) > 6000) throw Invalid("ملف اتصال المدرسة يتجاوز الحد المسموح.");
        try
        {
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 4 });
            return CanonicalProfileJson(document.RootElement);
        }
        catch (JsonException error) { throw Invalid("ملف اتصال المدرسة غير صالح.", error); }
    }

    internal static string ProfileHash(string json) => HashCanonical(CanonicalProfileJson(json));

    internal sealed record PublicProfile(string SchoolId, string CanonicalJson, string ProfileHash);
    internal static PublicProfile ParseProfile(JsonElement profile, string expectedSchool)
    {
        School(expectedSchool);
        var json = CanonicalProfileJson(profile);
        if (Text(profile, "schoolId", 40) != expectedSchool) throw Invalid("ملف الاتصال يخص مدرسة أخرى.");
        return new PublicProfile(expectedSchool, json, HashCanonical(json));
    }

    // Signed directory metadata has two distinct authority modes. Keep the
    // existing local-only parser/hash above unchanged for LAN, gateway reloads,
    // SchoolSetup and saved hybrid profiles; a hosted primary is never a relay.
    internal static PublicProfile ParseDirectoryProfile(JsonElement profile, string expectedSchool)
    {
        School(expectedSchool);
        var json = CanonicalDirectoryProfileJson(profile);
        if (Text(profile, "schoolId", 40) != expectedSchool) throw Invalid("ملف الاتصال يخص مدرسة أخرى.");
        return new PublicProfile(expectedSchool, json, HashCanonical(json));
    }

    internal static string DirectoryProfileHash(string json) => HashCanonical(CanonicalDirectoryProfileJson(json));

    internal static string CanonicalDirectoryProfileJson(string json)
    {
        if (json is null || Encoding.UTF8.GetByteCount(json) > 6000) throw Invalid("ملف اتصال المدرسة يتجاوز الحد المسموح.");
        try
        {
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 4 });
            return CanonicalDirectoryProfileJson(document.RootElement);
        }
        catch (JsonException error) { throw Invalid("ملف اتصال المدرسة غير صالح.", error); }
    }

    internal static string CanonicalDirectoryProfileJson(JsonElement profile)
    {
        if (Encoding.UTF8.GetByteCount(profile.GetRawText()) > 6000) throw Invalid("ملف اتصال المدرسة يتجاوز الحد المسموح.");
        Object(profile);
        var mode = Text(profile, "mode", 20);
        if (mode == "local-relay") return CanonicalProfileJson(profile);
        if (mode != "hosted-primary489") throw Invalid("إصدار ملف الاتصال غير مدعوم.");
        Exact(profile, "version", "schoolId", "endpoint", "mode");
        if (Integer(profile, "version") != 1) throw Invalid("إصدار ملف الاتصال غير مدعوم.");
        var school = Text(profile, "schoolId", 40); School(school);
        var endpointText = Text(profile, "endpoint", 1024);
        var endpoint = Endpoint(endpointText);
        // Match the existing hosted profile's canonical HTTPS/DNS/path contract
        // without linking its workspace/storage dependencies into the publisher.
        if (endpoint.HostNameType != UriHostNameType.Dns || !endpoint.Host.Contains('.') ||
            endpoint.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase) ||
            endpoint.Host.EndsWith(".localhost", StringComparison.OrdinalIgnoreCase) ||
            !Regex.IsMatch(endpoint.AbsolutePath, @"\A/(?:[A-Za-z0-9_-]+/)*api/sync/?\z") ||
            endpoint.AbsoluteUri.TrimEnd('/') != endpointText)
            throw Invalid("رابط الاستضافة العام لا يطابق عنوان HTTPS المعتمد للمدرسة.");
        using var memory = new MemoryStream();
        using (var writer = new Utf8JsonWriter(memory))
        {
            writer.WriteStartObject();
            writer.WriteNumber("version", 1); writer.WriteString("schoolId", school);
            writer.WriteString("endpoint", endpointText); writer.WriteString("mode", "hosted-primary489");
            writer.WriteEndObject();
        }
        return Encoding.UTF8.GetString(memory.ToArray());
    }

    internal static string CanonicalProfileJson(JsonElement profile)
    {
        if (Encoding.UTF8.GetByteCount(profile.GetRawText()) > 6000) throw Invalid("ملف اتصال المدرسة يتجاوز الحد المسموح.");
        Object(profile);
        var required = new[] { "version", "schoolId", "authorityId", "localEndpoint", "cloudEndpoint", "certificateSha256", "mode" };
        if (profile.EnumerateObject().Any(p => !required.Contains(p.Name, StringComparer.Ordinal) && p.Name != "privateEndpoint") ||
            required.Any(p => !profile.TryGetProperty(p, out _))) throw Invalid("ملف الاتصال ناقص أو يحتوي حقولًا غير عامة.");
        if (Integer(profile, "version") != 1 || Text(profile, "mode", 20) != "local-relay") throw Invalid("إصدار ملف الاتصال غير مدعوم.");
        var school = Text(profile, "schoolId", 40); School(school);
        var authority = Text(profile, "authorityId", 64);
        var pin = Text(profile, "certificateSha256", 64);
        if (!Regex.IsMatch(authority, @"\ALAN435-[a-f0-9]{32}\z") || !Regex.IsMatch(pin, @"\A[a-f0-9]{64}\z"))
            throw Invalid("سلطة المدرسة أو بصمة شهادتها غير صالحة.");
        var localText = Text(profile, "localEndpoint", 1024);
        var local = Endpoint(localText);
        if (!PrivateV4(local.Host) || local.IsDefaultPort || local.Port < 1024 || local.AbsolutePath != "/api/sync")
            throw Invalid("عنوان خادم المدرسة المحلي غير صالح.");
        var cloudText = Text(profile, "cloudEndpoint", 1024, true);
        if (cloudText.Length > 0)
        {
            var cloud = Endpoint(cloudText);
            if (cloud.HostNameType != UriHostNameType.Dns || !cloud.Host.Contains('.') ||
                cloud.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase) ||
                cloud.AbsolutePath != "/hybrid435/" + school + "/api/sync")
                throw Invalid("عنوان وسيط المدرسة غير صالح.");
        }
        var privateText = "";
        if (profile.TryGetProperty("privateEndpoint", out var privateValue))
        {
            if (privateValue.ValueKind == JsonValueKind.String) privateText = Text(profile, "privateEndpoint", 1024, true);
            else if (privateValue.ValueKind != JsonValueKind.Null) throw Invalid("عنوان الشبكة الخاصة غير صالح.");
        }
        if (privateText.Length > 0)
        {
            var remote = Endpoint(privateText);
            if (!OverlayV4(remote.Host) || remote.Port < 1024 || remote.AbsolutePath != "/api/sync" || remote == local)
                throw Invalid("قناة الشبكة الخاصة لا تطابق صيغة اتصال المدرسة.");
        }
        using var memory = new MemoryStream();
        using (var writer = new Utf8JsonWriter(memory))
        {
            writer.WriteStartObject();
            writer.WriteNumber("version", 1); writer.WriteString("schoolId", school);
            writer.WriteString("authorityId", authority); writer.WriteString("localEndpoint", localText);
            writer.WriteString("cloudEndpoint", cloudText); writer.WriteString("certificateSha256", pin);
            writer.WriteString("mode", "local-relay");
            if (privateText.Length > 0) writer.WriteString("privateEndpoint", privateText);
            writer.WriteEndObject();
        }
        return Encoding.UTF8.GetString(memory.ToArray());
    }

    private static Uri Endpoint(string value)
    {
        if (value.Length == 0 || value.Any(c => c <= 32 || c > 126 || c == '\\') ||
            !Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.Scheme != "https" ||
            uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0)
            throw Invalid("عنوان اتصال المدرسة يجب أن يكون HTTPS دون بيانات دخول أو معاملات.");
        return uri;
    }
    private static bool PrivateV4(string host)
    {
        if (!IPAddress.TryParse(host, out var address) || address.AddressFamily != System.Net.Sockets.AddressFamily.InterNetwork) return false;
        var b = address.GetAddressBytes();
        return b[0] == 10 || b[0] == 172 && b[1] is >= 16 and <= 31 || b[0] == 192 && b[1] == 168;
    }
    private static bool OverlayV4(string host)
    {
        if (PrivateV4(host)) return true;
        if (!IPAddress.TryParse(host, out var address) || address.AddressFamily != System.Net.Sockets.AddressFamily.InterNetwork) return false;
        var b = address.GetAddressBytes(); return b[0] == 100 && b[1] is >= 64 and <= 127;
    }
    private static string HashCanonical(string json) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json))).ToLowerInvariant();
    private static void School(string value)
    { if (value is null || !Regex.IsMatch(value, @"\ASCH-[A-Z2-9]{6,24}\z")) throw Invalid("رمز المدرسة غير صالح."); }
    internal static void Object(JsonElement value)
    {
        if (value.ValueKind != JsonValueKind.Object || value.EnumerateObject().Select(p => p.Name).Distinct(StringComparer.Ordinal).Count() != value.EnumerateObject().Count())
            throw Invalid("الاستجابة تحتوي حقولًا مكررة أو غير صالحة.");
    }
    internal static void Exact(JsonElement value, params string[] fields)
    {
        Object(value);
        if (value.EnumerateObject().Count() != fields.Length || value.EnumerateObject().Any(p => !fields.Contains(p.Name, StringComparer.Ordinal)))
            throw Invalid("حقول الاستجابة لا تطابق بروتوكول اتصال المدرسة.");
    }
    internal static long Integer(JsonElement value, string field)
    {
        if (!value.TryGetProperty(field, out var item) || item.ValueKind != JsonValueKind.Number || !item.TryGetInt64(out var number))
            throw Invalid("حقل رقمي في إثبات المدرسة غير صالح.");
        return number;
    }
    internal static string Text(JsonElement value, string field, int maximum, bool allowEmpty = false)
    {
        if (!value.TryGetProperty(field, out var item) || item.ValueKind != JsonValueKind.String) throw Invalid("حقل نصي في إثبات المدرسة غير صالح.");
        var text = item.GetString() ?? "";
        if (text.Length > maximum || !allowEmpty && text.Length == 0 || text.Any(c => c < 32 || c > 126)) throw Invalid("حقل نصي في إثبات المدرسة يتجاوز الصيغة المسموحة.");
        return text;
    }
    private static byte[] Decode(string value, int maximum)
    {
        if (value.Length == 0 || value.Length > ((maximum + 2) / 3) * 4 ||
            !Regex.IsMatch(value, @"\A[A-Za-z0-9_-]+\z") || value.Length % 4 == 1) throw Invalid("ترميز إثبات المدرسة غير صالح.");
        try
        {
            var bytes = Convert.FromBase64String(value.Replace('-', '+').Replace('_', '/') + new string('=', (4 - value.Length % 4) % 4));
            var encoded = Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
            if (bytes.Length > maximum || encoded != value) throw Invalid("ترميز إثبات المدرسة غير قياسي.");
            return bytes;
        }
        catch (FormatException error) { throw Invalid("ترميز إثبات المدرسة غير صالح.", error); }
    }
    private static InvalidDataException Invalid(string message, Exception? inner = null) => new(message, inner);
}
