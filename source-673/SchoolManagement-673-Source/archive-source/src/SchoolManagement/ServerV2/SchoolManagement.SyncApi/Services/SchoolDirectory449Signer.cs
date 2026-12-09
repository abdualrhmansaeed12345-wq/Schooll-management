using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed class SchoolDirectory449Signer(IConfiguration configuration) : IDisposable
{
    private readonly object gate = new();
    private ECDsa? key;
    private static readonly byte[] Domain = Encoding.UTF8.GetBytes("SchoolRoute449\n");
    internal static ApiProblemException NotConfigured() => new(503, "SCHOOL_DIRECTORY_NOT_CONFIGURED", "دليل المدارس لم يكتمل إعداده لدى الناشر؛ لم تتغير بيانات المدرسة.");

    // This key is a separate publisher routing authority. Never create a key on
    // startup, infer it from an app upload key, or include it in customer packages.
    internal void EnsureReady()
    {
        lock (gate)
        {
            if (key is not null) return;
            var path = configuration["SchoolDirectory:SigningKeyFile"];
            var expected = configuration["SchoolDirectory:SigningPublicKeySha256"];
            if (string.IsNullOrEmpty(path) || !Path.IsPathRooted(path) ||
                !Regex.IsMatch(expected ?? "", "\\A[a-f0-9]{64}\\z")) throw NotConfigured();
            ECDsa? candidate = null;
            try
            {
                if (new FileInfo(path).Length is < 1 or > 4096) throw NotConfigured();
                var pem = File.ReadAllText(path, Encoding.ASCII);
                if (!pem.StartsWith("-----BEGIN PRIVATE KEY-----", StringComparison.Ordinal)) throw NotConfigured();
                candidate = ECDsa.Create(); candidate.ImportFromPem(pem);
                if (candidate.KeySize != 256 || candidate.ExportParameters(false).Curve.Oid.Value != "1.2.840.10045.3.1.7" ||
                    SchoolDirectory449Protocol.Hex(SHA256.HashData(candidate.ExportSubjectPublicKeyInfo())) != expected) throw NotConfigured();
                // Prove that the configured file actually includes the private key.
                var proof = candidate.SignData(Domain, HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation);
                if (proof.Length != 64 || !candidate.VerifyData(Domain, proof, HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation)) throw NotConfigured();
                key = candidate; candidate = null;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or CryptographicException or ArgumentException)
            { throw NotConfigured(); }
            finally { candidate?.Dispose(); }
        }
    }
    internal string Sign(string schoolId, long revision, string profileJson)
    {
        EnsureReady();
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        using var buffer = new MemoryStream();
        using (var json = new Utf8JsonWriter(buffer))
        {
            json.WriteStartObject(); json.WriteNumber("protocol", 1); json.WriteString("purpose", "school-route");
            json.WriteString("keyId", "school-routing-449"); json.WriteString("schoolId", schoolId);
            json.WriteNumber("revision", revision); json.WriteNumber("issuedAtUnix", now);
            json.WriteNumber("expiresAtUnix", checked(now + 30L * 86400));
            json.WritePropertyName("profile"); json.WriteRawValue(profileJson, skipInputValidation: false); json.WriteEndObject();
        }
        var payload = buffer.ToArray();
        var message = new byte[Domain.Length + payload.Length]; Domain.CopyTo(message, 0); payload.CopyTo(message, Domain.Length);
        byte[] signature;
        lock (gate) signature = key!.SignData(message, HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation);
        return "SCHR1." + SchoolDirectory449Protocol.B64(payload) + "." + SchoolDirectory449Protocol.B64(signature);
    }
    public void Dispose() { lock (gate) { key?.Dispose(); key = null; } }
}
