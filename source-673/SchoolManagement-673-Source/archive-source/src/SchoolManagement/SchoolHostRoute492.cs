using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// Public delegation: the fixed publisher approves a school/host key with SCHD476;
// that SAME host key signs its current public routes. Neither a discovered key nor
// a self-signed school name is a trust anchor. No private or account material is included.
internal static class SchoolHostRoute492
{
    internal const string Prefix = "SCHH492";
    internal const string Purpose = "school-host-route";
    internal const long MaximumLifetimeSeconds = 86400;
    internal const long RefreshBeforeExpirySeconds = 21600;
    private const string HostScope = "school-host-device";
    private static readonly byte[] Domain = Encoding.ASCII.GetBytes("SchoolHostRoute492\n");
    internal sealed record Details(SchoolRouteAttestation449.VerifiedRoute Route, string OwnerFingerprint);
    private delegate DateTimeOffset GrantVerifier(string certificate, SchoolDeviceGrant476.Request expected, DateTimeOffset? clock);

    internal static bool IsHostProof(string? value) => value?.StartsWith(Prefix + ".", StringComparison.Ordinal) == true;

    internal static SchoolRouteAttestation449.VerifiedRoute VerifyAny(string proof, string school, DateTimeOffset? clock = null) =>
        IsHostProof(proof) ? Verify(proof, school, clock) : SchoolRouteAttestation449.Verify(proof, school, clock);

    internal static SchoolRouteAttestation449.VerifiedRoute Verify(string proof, string school, DateTimeOffset? clock = null) =>
        VerifyDetails(proof, school, clock).Route;

    internal static Details VerifyDetails(string proof, string school, DateTimeOffset? clock = null) =>
        VerifyCore(proof, school, clock, SchoolDeviceGrant476.VerifyIssuedAt);

    // The production entry points above always use the compiled publisher root.
    // These explicit internal seams exercise the identical parser with a fresh,
    // synthetic issuer. No JS, network field or configuration selects this key.
    internal static Details VerifyWithKeyForTests(string proof, string school, RSA issuer, DateTimeOffset? clock = null) =>
        VerifyCore(proof, school, clock, (code, expected, time) => SchoolDeviceGrant476.VerifyIssuedAtWithKey(code, expected, issuer, time));

    internal static string Create(string profileJson, long revision, RSA host, string hostCertificate, DateTimeOffset? clock = null) =>
        CreateCore(profileJson, revision, host, hostCertificate, clock, SchoolDeviceGrant476.VerifyIssuedAt);

    internal static string CreateWithKeyForTests(string profileJson, long revision, RSA host, string hostCertificate, RSA issuer, DateTimeOffset? clock = null) =>
        CreateCore(profileJson, revision, host, hostCertificate, clock, (code, expected, time) => SchoolDeviceGrant476.VerifyIssuedAtWithKey(code, expected, issuer, time));

    internal static string HostDigest(string school, string fingerprint) =>
        Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new
        { version = 1, purpose = HostScope, schoolId = school, ownerKeyFingerprint = fingerprint }))).ToLowerInvariant();

    private static Details VerifyCore(string proof, string school, DateTimeOffset? clock, GrantVerifier verifyGrant)
    {
        if (!SchoolDeviceGrant476.ValidSchool(school)) throw Invalid("رمز المدرسة في إثبات الاتصال غير صالح.");
        var (payload, signature) = Split(proof);
        try
        {
            using var document = JsonDocument.Parse(payload, new JsonDocumentOptions { MaxDepth = 8 });
            var value = document.RootElement;
            SchoolRouteAttestation449.Exact(value, "protocol", "purpose", "keyId", "schoolId", "revision",
                "issuedAtUnix", "expiresAtUnix", "ownerPublicKey", "hostCertificate", "profile");
            if (SchoolRouteAttestation449.Integer(value, "protocol") != 1 ||
                SchoolRouteAttestation449.Text(value, "purpose", 32) != Purpose ||
                SchoolRouteAttestation449.Text(value, "keyId", 32) != Prefix ||
                SchoolRouteAttestation449.Text(value, "schoolId", 40) != school)
                throw Invalid("إثبات اتصال الخادم لا يطابق المدرسة أو غرض التفويض.");
            var revision = SchoolRouteAttestation449.Integer(value, "revision");
            var issued = SchoolRouteAttestation449.Integer(value, "issuedAtUnix");
            var expires = SchoolRouteAttestation449.Integer(value, "expiresAtUnix");
            var now = (clock ?? DateTimeOffset.UtcNow).ToUnixTimeSeconds();
            ValidateTime(revision, issued, expires, now);
            var publicKey = Decode(SchoolRouteAttestation449.Text(value, "ownerPublicKey", 1400), 1024);
            using var host = RSA.Create();
            host.ImportSubjectPublicKeyInfo(publicKey, out var consumed);
            if (consumed != publicKey.Length || host.KeySize != 3072 ||
                !host.ExportSubjectPublicKeyInfo().AsSpan().SequenceEqual(publicKey))
                throw Invalid("مفتاح خادم المدرسة في الإثبات غير صالح.");
            var fingerprint = Convert.ToHexString(SHA256.HashData(publicKey)).ToLowerInvariant();
            var certificate = value.GetProperty("hostCertificate");
            SchoolRouteAttestation449.Exact(certificate, "payload", "signature");
            var grantPayload = SchoolRouteAttestation449.Text(certificate, "payload", 11000);
            var grantSignature = SchoolRouteAttestation449.Text(certificate, "signature", 512);
            _ = Decode(grantPayload, 8192);
            if (Decode(grantSignature, 384).Length != 384) throw Invalid("توقيع شهادة خادم المدرسة غير صالح.");
            var grant = "SCHD476." + grantPayload + "." + grantSignature;
            var approvedAt = verifyGrant(grant, new(school, fingerprint, HostDigest(school, fingerprint), HostScope), clock);
            if (approvedAt.ToUnixTimeSeconds() > issued + 300)
                throw Invalid("إثبات الاتصال يسبق تصريح جهاز الخادم.");
            if (!host.VerifyData(Signed(payload), signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pss))
                throw Invalid("توقيع خادم المدرسة على مسارات الاتصال غير صحيح.");
            var profile = SchoolRouteAttestation449.ParseDirectoryProfile(value.GetProperty("profile"), school);
            return new(new(school, revision, issued, expires, profile.CanonicalJson, profile.ProfileHash), fingerprint);
        }
        catch (Exception error) when (error is JsonException or KeyNotFoundException or InvalidOperationException or
            CryptographicException or FormatException or ArgumentException or DecoderFallbackException)
        { throw Invalid("تعذر التحقق من تفويض اتصال خادم المدرسة؛ لم تُرسل كلمة المرور.", error); }
    }

    private static string CreateCore(string profileJson, long revision, RSA host, string hostCertificate, DateTimeOffset? clock, GrantVerifier verifyGrant)
    {
        var canonical = SchoolRouteAttestation449.CanonicalDirectoryProfileJson(profileJson);
        using var profile = JsonDocument.Parse(canonical);
        var school = SchoolRouteAttestation449.Text(profile.RootElement, "schoolId", 40);
        if (host.KeySize != 3072) throw Invalid("نوع مفتاح مالك الخادم غير صالح.");
        var publicKey = host.ExportSubjectPublicKeyInfo();
        var fingerprint = Convert.ToHexString(SHA256.HashData(publicKey)).ToLowerInvariant();
        var time = clock ?? DateTimeOffset.UtcNow;
        var approvedAt = verifyGrant(hostCertificate, new(school, fingerprint, HostDigest(school, fingerprint), HostScope), time);
        if (approvedAt > time.AddSeconds(300)) throw Invalid("لم يحن وقت تصريح جهاز الخادم.");
        var parts = Regex.Replace(hostCertificate, @"\s+", "").Split('.');
        if (parts.Length != 3 || parts[0] != "SCHD476") throw Invalid("شهادة جهاز الخادم غير صالحة.");
        _ = Decode(parts[1], 8192);
        if (Decode(parts[2], 384).Length != 384) throw Invalid("توقيع شهادة الجهاز غير صالح.");
        var issued = time.ToUnixTimeSeconds();
        var expires = checked(issued + MaximumLifetimeSeconds);
        ValidateTime(revision, issued, expires, issued);
        using var memory = new MemoryStream();
        using (var writer = new Utf8JsonWriter(memory))
        {
            writer.WriteStartObject();
            writer.WriteNumber("protocol", 1); writer.WriteString("purpose", Purpose); writer.WriteString("keyId", Prefix);
            writer.WriteString("schoolId", school); writer.WriteNumber("revision", revision);
            writer.WriteNumber("issuedAtUnix", issued); writer.WriteNumber("expiresAtUnix", expires);
            writer.WriteString("ownerPublicKey", Encode(publicKey));
            writer.WriteStartObject("hostCertificate");
            writer.WriteString("payload", parts[1]); writer.WriteString("signature", parts[2]); writer.WriteEndObject();
            writer.WritePropertyName("profile"); profile.RootElement.WriteTo(writer);
            writer.WriteEndObject();
        }
        var payload = memory.ToArray();
        if (payload.Length > 8192) throw Invalid("إثبات اتصال الخادم يتجاوز الحد المسموح.");
        var signature = host.SignData(Signed(payload), HashAlgorithmName.SHA256, RSASignaturePadding.Pss);
        var proof = Prefix + "." + Encode(payload) + "." + Encode(signature);
        _ = VerifyCore(proof, school, time, verifyGrant);
        return proof;
    }

    // Used only to advance an already signed publication revision after expiry.
    // It does not admit an expired route for discovery or login.
    internal static Details VerifyHistorical(string proof, string school, DateTimeOffset? clock = null)
    {
        var (payload, _) = Split(proof);
        using var document = JsonDocument.Parse(payload, new JsonDocumentOptions { MaxDepth = 8 });
        var issued = SchoolRouteAttestation449.Integer(document.RootElement, "issuedAtUnix");
        var now = clock ?? DateTimeOffset.UtcNow;
        if (issued < 0 || issued > now.ToUnixTimeSeconds() + 300) throw Invalid("وقت إثبات الخادم السابق غير صالح.");
        return VerifyDetails(proof, school, DateTimeOffset.FromUnixTimeSeconds(issued));
    }

    private static void ValidateTime(long revision, long issued, long expires, long now)
    {
        if (revision is < 1 or > 9007199254740991L || issued < 0 || expires <= issued ||
            expires - issued > MaximumLifetimeSeconds || issued > now + 300 || expires <= now)
            throw Invalid("إثبات اتصال المدرسة منتهي أو غير صالح زمنيًا؛ يلزم تحديث خدمة المدرسة.");
    }
    private static (byte[] Payload, byte[] Signature) Split(string proof)
    {
        if (proof is null || proof.Length is < 20 or > SchoolRouteAttestation449.MaximumAttestationCharacters)
            throw Invalid("حجم إثبات خادم المدرسة غير صالح.");
        var parts = proof.Split('.');
        if (parts.Length != 3 || parts[0] != Prefix) throw Invalid("صيغة إثبات خادم المدرسة غير مدعومة.");
        var payload = Decode(parts[1], 8192); var signature = Decode(parts[2], 384);
        if (signature.Length != 384) throw Invalid("حجم توقيع خادم المدرسة غير صالح.");
        return (payload, signature);
    }
    private static byte[] Signed(byte[] payload)
    {
        var bytes = new byte[Domain.Length + payload.Length];
        Domain.CopyTo(bytes, 0); payload.CopyTo(bytes, Domain.Length); return bytes;
    }
    private static string Encode(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    private static byte[] Decode(string value, int maximum)
    {
        if (value.Length == 0 || value.Length > ((maximum + 2) / 3) * 4 ||
            !Regex.IsMatch(value, @"\A[A-Za-z0-9_-]+\z") || value.Length % 4 == 1)
            throw Invalid("ترميز إثبات خادم المدرسة غير صالح.");
        try
        {
            var bytes = Convert.FromBase64String(value.Replace('-', '+').Replace('_', '/') + new string('=', (4 - value.Length % 4) % 4));
            if (bytes.Length > maximum || Encode(bytes) != value) throw Invalid("ترميز إثبات الخادم غير قياسي.");
            return bytes;
        }
        catch (FormatException error) { throw Invalid("ترميز إثبات الخادم غير صالح.", error); }
    }
    private static InvalidDataException Invalid(string message, Exception? error = null) => new(message, error);
}
