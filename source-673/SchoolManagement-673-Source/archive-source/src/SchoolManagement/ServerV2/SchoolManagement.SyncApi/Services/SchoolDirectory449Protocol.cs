using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using SchoolManagement.Mobile;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

// Publisher enrollment contains public routing metadata only. Business accounts
// and passwords never enter this protocol or its independent registry.
internal static class SchoolDirectory449Protocol
{
    internal const int EnvelopeLimit = 16384;
    internal const int PayloadLimit = 12288;
    internal const long SafeInteger = 9007199254740991;
    internal static readonly byte[] OwnerDomain = Encoding.UTF8.GetBytes("SchoolDirectory449\n");
    internal static readonly UTF8Encoding StrictUtf8 = new(false, true);

    internal sealed record Envelope(byte[] Payload, byte[] Signature, string RequestHash, JsonDocument Document) : IDisposable
    {
        public void Dispose() => Document.Dispose();
        internal JsonElement Root => Document.RootElement;
    }
    internal sealed record Reserve(Envelope Envelope, Guid RequestId, byte[] OwnerSpki, string Fingerprint) : IDisposable
    { public void Dispose() => Envelope.Dispose(); }
    internal sealed record Publish(Envelope Envelope, Guid RequestId, string SchoolId, long ExpectedRevision,
        string ProfileJson, string ProfileHash, byte[]? OwnerSpki503 = null, string? HostAttestation503 = null) : IDisposable
    { public void Dispose() => Envelope.Dispose(); }

    internal static ApiProblemException Invalid() => new(400, "INVALID_REQUEST", "طلب دليل المدارس غير صالح أو يحتوي حقولًا غير مسموحة.");
    internal static ApiProblemException Proof() => new(403, "INVALID_OWNER_PROOF", "لم يثبت توقيع مالك إعداد المدرسة؛ لم يتغير تسجيلها.");
    internal static string Hex(ReadOnlySpan<byte> bytes) => Convert.ToHexString(bytes).ToLowerInvariant();
    internal static string B64(ReadOnlySpan<byte> bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    internal static byte[] Decode(string value, int maximum)
    {
        if (value.Length < 1 || value.Length > (maximum * 4 + 2) / 3 || !Regex.IsMatch(value, "\\A[A-Za-z0-9_-]+\\z")) throw Invalid();
        try
        {
            var bytes = Convert.FromBase64String(value.Replace('-', '+').Replace('_', '/') + new string('=', (4 - value.Length % 4) % 4));
            if (bytes.Length > maximum || B64(bytes) != value) throw Invalid();
            return bytes;
        }
        catch (FormatException) { throw Invalid(); }
    }
    internal static void Fields(JsonElement value, params string[] names)
    {
        if (value.ValueKind != JsonValueKind.Object) throw Invalid();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var field in value.EnumerateObject())
            if (!seen.Add(field.Name) || !names.Contains(field.Name, StringComparer.Ordinal)) throw Invalid();
        if (seen.Count != names.Length) throw Invalid();
    }
    internal static void NoDuplicates(JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.Object)
        {
            var names = new HashSet<string>(StringComparer.Ordinal);
            foreach (var field in value.EnumerateObject())
            { if (!names.Add(field.Name)) throw Invalid(); NoDuplicates(field.Value); }
        }
        else if (value.ValueKind == JsonValueKind.Array) throw Invalid();
    }
    internal static string Text(JsonElement value, string name, int maximum = 16384)
    {
        if (!value.TryGetProperty(name, out var field) || field.ValueKind != JsonValueKind.String) throw Invalid();
        var text = field.GetString()!;
        if (text.Length > maximum) throw Invalid();
        return text;
    }
    internal static long Integer(JsonElement value, string name, long minimum, long maximum)
    {
        if (!value.TryGetProperty(name, out var field) || field.ValueKind != JsonValueKind.Number ||
            !field.TryGetInt64(out var result) || result < minimum || result > maximum) throw Invalid();
        return result;
    }
    internal static string School(JsonElement value, string name = "schoolId")
    {
        var school = Text(value, name, 28);
        if (!Regex.IsMatch(school, "\\ASCH-[A-Z2-9]{6,24}\\z")) throw Invalid();
        return school;
    }
    private static Guid RequestId(JsonElement value)
    {
        var text = Text(value, "requestId", 36);
        if (!Guid.TryParseExact(text, "D", out var id) || id == Guid.Empty || id.ToString("D") != text) throw Invalid();
        return id;
    }
    private static Envelope ParseEnvelope(byte[] bytes)
    {
        if (bytes.Length is < 1 or > EnvelopeLimit) throw Invalid();
        try
        {
            using var outer = JsonDocument.Parse(StrictUtf8.GetString(bytes), new JsonDocumentOptions { MaxDepth = 3 });
            Fields(outer.RootElement, "payload", "signature");
            var payload = Decode(Text(outer.RootElement, "payload"), PayloadLimit);
            var signature = Decode(Text(outer.RootElement, "signature", 512), 384);
            if (signature.Length != 384) throw Proof();
            var document = JsonDocument.Parse(StrictUtf8.GetString(payload), new JsonDocumentOptions { MaxDepth = 6 });
            try
            {
                NoDuplicates(document.RootElement);
                // Receipts bind the exact signed payload, not RSA-PSS's randomized
                // signature representation or insignificant envelope whitespace.
                return new(payload, signature, Hex(SHA256.HashData(payload)), document);
            }
            catch { document.Dispose(); throw; }
        }
        catch (Exception e) when (e is JsonException or DecoderFallbackException or FormatException) { throw Invalid(); }
    }
    internal static Reserve ReadReserve(byte[] bytes)
    {
        var envelope = ParseEnvelope(bytes);
        try
        {
            var root = envelope.Root;
            Fields(root, "protocol", "purpose", "requestId", "ownerPublicKey");
            if (Integer(root, "protocol", 1, 1) != 1 || Text(root, "purpose", 16) != "reserve") throw Invalid();
            var request = RequestId(root);
            var spki = Decode(Text(root, "ownerPublicKey", 1024), 768);
            Verify(envelope, spki);
            return new(envelope, request, spki, Hex(SHA256.HashData(spki)));
        }
        catch { envelope.Dispose(); throw; }
    }
    internal static Publish ReadPublish(byte[] bytes)
    {
        var envelope = ParseEnvelope(bytes);
        try
        {
            var root = envelope.Root;
            var existingSchool = root.TryGetProperty("hostAttestation503", out _);
            if (existingSchool) Fields(root, "protocol", "purpose", "requestId", "schoolId", "expectedRevision", "profile", "ownerPublicKey", "hostAttestation503");
            else Fields(root, "protocol", "purpose", "requestId", "schoolId", "expectedRevision", "profile");
            if (Integer(root, "protocol", 1, 1) != 1 || Text(root, "purpose", 16) != "publish") throw Invalid();
            var school = School(root);
            var profile = SchoolRouteAttestation449.ParseDirectoryProfile(root.GetProperty("profile"), school);
            byte[]? owner = existingSchool ? Decode(Text(root, "ownerPublicKey", 1024), 768) : null;
            if (owner is not null) Verify(envelope, owner);
            var proof = existingSchool ? Text(root, "hostAttestation503", SchoolRouteAttestation449.MaximumAttestationCharacters) : null;
            return new(envelope, RequestId(root), school, Integer(root, "expectedRevision", 0, SafeInteger), profile.CanonicalJson, profile.ProfileHash, owner, proof);
        }
        catch (Exception e) when (e is InvalidDataException or JsonException or FormatException)
        { envelope.Dispose(); throw Invalid(); }
        catch { envelope.Dispose(); throw; }
    }

    // Publication may refresh a route, but it is not an authority-transfer API.
    // In particular, a hosted endpoint cannot replace a LAN primary (or another
    // hosted endpoint), even when the request is signed by the current owner.
    internal static bool SamePrimary507(JsonElement previous, JsonElement next)
    {
        var mode = Text(previous, "mode", 20);
        if (mode != Text(next, "mode", 20)) return false;
        var immutable = mode switch
        {
            "local-relay" => new[] { "schoolId", "authorityId", "localEndpoint", "certificateSha256" },
            "hosted-primary489" => new[] { "schoolId", "endpoint" },
            _ => throw Invalid()
        };
        return immutable.All(field => Text(previous, field) == Text(next, field));
    }

    internal static string ReadResolve(byte[] bytes)
    {
        if (bytes.Length is < 1 or > 256) throw Invalid();
        try
        {
            using var document = JsonDocument.Parse(StrictUtf8.GetString(bytes), new JsonDocumentOptions { MaxDepth = 2 });
            Fields(document.RootElement, "schoolId");
            return School(document.RootElement);
        }
        catch (Exception e) when (e is JsonException or DecoderFallbackException) { throw Invalid(); }
    }
    internal static void Verify(Envelope envelope, byte[] spki)
    {
        try
        {
            using var key = RSA.Create();
            key.ImportSubjectPublicKeyInfo(spki, out var consumed);
            if (consumed != spki.Length || key.KeySize != 3072 || !key.ExportSubjectPublicKeyInfo().AsSpan().SequenceEqual(spki)) throw Proof();
            var message = new byte[OwnerDomain.Length + envelope.Payload.Length];
            OwnerDomain.CopyTo(message, 0); envelope.Payload.CopyTo(message, OwnerDomain.Length);
            if (!key.VerifyData(message, envelope.Signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) throw Proof();
        }
        catch (CryptographicException) { throw Proof(); }
    }
}
