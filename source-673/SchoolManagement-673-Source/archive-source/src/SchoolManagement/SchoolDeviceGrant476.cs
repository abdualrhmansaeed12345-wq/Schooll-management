using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
namespace SchoolManagement.Mobile;

// Separate admission purpose: a school-wide SCHL1 subscription cannot authorize a copied data directory.
internal static class SchoolDeviceGrant476
{
    internal const string AppId = "INTEGRATED-SCHOOL-MANAGEMENT", KeyId = "SCH-OWNER-RSA-2026-10-413";
    internal const string OwnerFingerprint = "9f8fde7b88cab09167ab88d39582c4e612e765647834764cb3d1124977766bbb";
    private const string Modulus = "qzaCWNYtydZPGVQOG8oRhoOn_fwM7c2Osc-lr2984BA9_3TTuo9daRiCzxo7AmqdHRjgQyrsNwZbTL5CzVNL7kNA-9av6WcPpYgu-F0K-t4FJ_1VN_nOcsKsfub03uIsYxQQidVM9ddoStO-zFLzboC3DDfAYpKMhbNXicjgsQuttgNHofVkO0Ssoqo6lsCNUNGMrmRN_H0ZIYKnDIiM4tlYMJOI5mAaW7r7V19rlX6aUPqP9BdB6mYW0yy7wILQ5Ttcp9MWKV5PTIwuaIQw77Bfpk291_uXG2r0AVt3grZeBhi0kmIzQMlxI5EnTDswKkqsVnVlLyIIqQgMY6YyBlUA0E4h_JWW3LMCU6XNp3BWmwGR9lKtyKvATAxXZKngJMmPh6t0ZS4037y_7wcf-dBiu-m5y43GSQ5bFNGvwyyRttbAUVhscLyaJJWljHpzPnqTmGp8Q_noZ9nQPJO4OvQ8cGfJGfrgrW_0ZZVLBQDLANZWRbyhvreFsi5uD5ph";
    internal sealed record Request(string SchoolId, string DeviceFingerprint, string DataDigest, string Scope = "school-data-device");
    internal static bool ValidSchool(string? school) => !string.IsNullOrEmpty(school) && Regex.IsMatch(school, @"\ASCH-[A-Z2-9]{6,24}\z");
    private static bool Hash(string? value) => !string.IsNullOrEmpty(value) && Regex.IsMatch(value, @"\A[a-f0-9]{64}\z");
    private static string Encode(byte[] value) => Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    private static byte[] Decode(string value)
    {
        if (value.Length > 24000 || !Regex.IsMatch(value, @"\A[A-Za-z0-9_-]+\z")) throw new InvalidDataException("ترميز طلب الجهاز غير صالح.");
        var text = value.Replace('-', '+').Replace('_', '/');
        return Convert.FromBase64String(text + new string('=', (4 - text.Length % 4) % 4));
    }
    private static string Text(JsonElement value, string name) => value.GetProperty(name).ValueKind == JsonValueKind.String ? value.GetProperty(name).GetString()! : throw new InvalidDataException("حقل تصريح الجهاز غير صالح.");
    private static void Exact(JsonElement value, params string[] names)
    {
        if (value.ValueKind != JsonValueKind.Object) throw new InvalidDataException("تصريح الجهاز غير صالح.");
        var fields = value.EnumerateObject().ToArray();
        if (fields.Length != names.Length || fields.Select(x => x.Name).Distinct(StringComparer.Ordinal).Count() != fields.Length || fields.Any(x => !names.Contains(x.Name, StringComparer.Ordinal)))
            throw new InvalidDataException("حقول تصريح الجهاز غير مكتملة أو مكررة.");
    }
    private static void Validate(Request request)
    {
        if (request is null || !ValidSchool(request.SchoolId) || !Hash(request.DeviceFingerprint) || !Hash(request.DataDigest) || request.Scope is not ("school-data-device" or "school-host-device" or "school-license-clock")) throw new InvalidDataException("هوية المدرسة أو بصمة الجهاز والبيانات غير صالحة.");
    }
    internal static string CreateRequest(string school, string fingerprint, string digest, string targetScope = "school-data-device")
    {
        var request = new Request(school.Trim().ToUpperInvariant(), fingerprint, digest, targetScope); Validate(request);
        return "SDEV476." + Encode(JsonSerializer.SerializeToUtf8Bytes(new { version = 1, appId = AppId, purpose = request.Scope, scope = request.Scope, schoolId = request.SchoolId, deviceFingerprint = fingerprint, dataDigest = digest }));
    }
    internal static Request ParseRequest(string text)
    {
        text = text.Trim(); var parts = text.Split('.');
        if (parts.Length != 2 || parts[0] != "SDEV476") throw new InvalidDataException("ألصق طلب ربط الجهاز الذي يبدأ SDEV476.");
        using var document = JsonDocument.Parse(new UTF8Encoding(false, true).GetString(Decode(parts[1])), new JsonDocumentOptions { MaxDepth = 4 });
        var p = document.RootElement; Exact(p, "version", "appId", "purpose", "scope", "schoolId", "deviceFingerprint", "dataDigest");
        if (!p.GetProperty("version").TryGetInt32(out var version) || version != 1 || Text(p, "appId") != AppId || Text(p, "purpose") != Text(p, "scope")) throw new InvalidDataException("غرض طلب الجهاز غير معتمد.");
        var request = new Request(Text(p, "schoolId"), Text(p, "deviceFingerprint"), Text(p, "dataDigest"), Text(p, "scope")); Validate(request); return request;
    }
    internal static string Issue(string requestText, RSA owner, DateTimeOffset? clock = null)
    {
        var request = ParseRequest(requestText);
        if (owner.KeySize != 3072 || Convert.ToHexString(SHA256.HashData(owner.ExportSubjectPublicKeyInfo())).ToLowerInvariant() != OwnerFingerprint)
            throw new CryptographicException("المفتاح لا يطابق مفتاح إدارة النظام الأصلي؛ لم يُنشأ مفتاح بديل.");
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { version = 1, appId = AppId, purpose = request.Scope, scope = request.Scope, keyId = KeyId, schoolId = request.SchoolId, deviceFingerprint = request.DeviceFingerprint, dataDigest = request.DataDigest, authorizationId = "AUTH476-" + Guid.NewGuid().ToString("N"), issuedAt = (clock ?? DateTimeOffset.UtcNow).ToString("O", CultureInfo.InvariantCulture) });
        return "SCHD476." + Encode(payload) + "." + Encode(owner.SignData(payload, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1));
    }
    internal static void Verify(string code, Request expected, DateTimeOffset? clock = null)
        => _ = VerifyIssuedAt(code, expected, clock);
    internal static DateTimeOffset VerifyIssuedAt(string code, Request expected, DateTimeOffset? clock = null)
    {
        using var rsa = RSA.Create(); rsa.ImportParameters(new RSAParameters { Modulus = Decode(Modulus), Exponent = Decode("AQAB") });
        return VerifyIssuedAtWithKey(code, expected, rsa, clock);
    }
    // Internal cryptographic fixture seam. Production Verify/VerifyIssuedAt always
    // construct the fixed publisher key above; no caller input can replace it.
    internal static DateTimeOffset VerifyIssuedAtWithKey(string code, Request expected, RSA rsa, DateTimeOffset? clock = null)
    {
        Validate(expected); if (code.Length > 30000) throw new InvalidDataException("تصريح الجهاز أكبر من الحد المسموح.");
        var parts = Regex.Replace(code, @"\s+", "").Split('.');
        if (parts.Length != 3 || parts[0] != "SCHD476") throw new InvalidDataException("يلزم تصريح الجهاز SCHD476؛ كود اشتراك المدرسة العام لا ينقل ترخيص الجهاز.");
        var payload = Decode(parts[1]); var signature = Decode(parts[2]);
        if (payload.Length > 8192 || signature.Length != 384) throw new InvalidDataException("حجم تصريح الجهاز غير صالح.");
        if (rsa.KeySize != 3072 || !rsa.VerifyData(payload, signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1)) throw new CryptographicException("توقيع إدارة النظام غير صحيح.");
        using var document = JsonDocument.Parse(new UTF8Encoding(false, true).GetString(payload), new JsonDocumentOptions { MaxDepth = 4 }); var p = document.RootElement;
        Exact(p, "version", "appId", "purpose", "scope", "keyId", "schoolId", "deviceFingerprint", "dataDigest", "authorizationId", "issuedAt");
        if (!p.GetProperty("version").TryGetInt32(out var version) || version != 1 || Text(p, "appId") != AppId || Text(p, "keyId") != KeyId)
            throw new InvalidDataException("إصدار تصريح الإدارة أو معرّف البرنامج غير متوافق. راجع إصدار أداة إصدار التصاريح.");
        if (Text(p, "scope") != expected.Scope || Text(p, "purpose") != expected.Scope)
            throw new InvalidDataException("نوع التصريح لا يطابق الطلب. اعتمد الطلب الموحّد نفسه من أداة الإدارة.");
        if (Text(p, "schoolId") != expected.SchoolId)
            throw new InvalidDataException("رمز المدرسة في التصريح لا يطابق المدرسة المعروضة. أرسل الطلب المعروض لهذه المدرسة.");
        if (Text(p, "deviceFingerprint") != expected.DeviceFingerprint)
            throw new InvalidDataException("التصريح صادر لمفتاح جهاز آخر. انسخ الطلب المعروض من نفس الكمبيوتر وحساب Windows.");
        if (Text(p, "dataDigest") != expected.DataDigest)
            throw new InvalidDataException("التصريح مرتبط ببصمة طلب مختلفة. أرسل نص الطلب المعروض كاملًا للإدارة واستعمل الرد الخاص به.");
        if (!Regex.IsMatch(Text(p, "authorizationId"), @"\AAUTH476-[a-f0-9]{32}\z"))
            throw new InvalidDataException("تنسيق رقم تصريح الإدارة غير متوافق. أعد إصداره بأداة الإدارة المطابقة.");
        if (!DateTimeOffset.TryParse(Text(p, "issuedAt"), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var issued))
            throw new InvalidDataException("تاريخ الإصدار داخل التصريح غير صالح. راجع أداة إصدار التصاريح.");
        var now = clock ?? DateTimeOffset.UtcNow;
        if (issued > now.AddDays(1))
            throw new InvalidDataException($"وقت إصدار التصريح {issued.UtcDateTime:yyyy-MM-dd HH:mm} UTC يتقدم على وقت هذا الجهاز {now.UtcDateTime:yyyy-MM-dd HH:mm} UTC بأكثر من يوم. صحح التاريخ والوقت على الجهاز الذي ساعته خاطئة ثم أعد المحاولة.");
        return issued.ToUniversalTime();
    }
}
