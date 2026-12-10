using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

// Only external platform/issuer boundaries are replaced. The linked production
// binding uses real Windows CurrentUser DPAPI and its actual admission files.
namespace Microsoft.Maui.Storage
{
    internal static class SecureStorage { internal static Store Default { get; } = new(); }
    internal sealed class Store
    { internal Task<string?> GetAsync(string key) => throw new Exception("Production credentials are forbidden"); }
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage
    {
        internal static string AppDataDirectory => AdmissionFixture496.Data;
        internal static string BaseDataDirectory => AdmissionFixture496.Root;
    }
    internal sealed class SchoolHostOwnershipException476(string message) : Exception(message) { }
    internal static class SchoolInstallationProof476
    {
        internal static string ReadOwnedSchool(string path) => "";
        internal static string? FindManagedRoot(string path) => null;
    }
    // A fresh ephemeral issuer and a test-only prefix. No production owner key,
    // authorization tool, protected production store, service or HTTP is linked.
    internal static class SchoolDeviceGrant476
    {
        internal sealed record Request(string SchoolId, string DeviceFingerprint, string DataDigest, string Scope = "school-data-device");
        private static readonly RSA Key = RSA.Create(3072);
        internal static bool ValidSchool(string school) => System.Text.RegularExpressions.Regex.IsMatch(school, "^SCH-[A-Z2-9]{6,24}$");
        internal static string CreateRequest(string school, string fingerprint, string digest, string scope = "school-data-device")
            => JsonSerializer.Serialize(new Request(school, fingerprint, digest, scope));
        internal static Request ParseRequest(string text) => JsonSerializer.Deserialize<Request>(text)!;
        internal static string IssueFixture(string request)
        {
            var bytes = Encoding.UTF8.GetBytes(request);
            return "TEST496." + Convert.ToBase64String(bytes) + "." + Convert.ToBase64String(Key.SignData(bytes, HashAlgorithmName.SHA256, RSASignaturePadding.Pss));
        }
        internal static void Verify(string code, Request expected)
        {
            var parts = code.Split('.');
            if (parts.Length != 3 || parts[0] != "TEST496") throw new CryptographicException("Synthetic grant rejected");
            var bytes = Convert.FromBase64String(parts[1]);
            if (!Key.VerifyData(bytes, Convert.FromBase64String(parts[2]), HashAlgorithmName.SHA256, RSASignaturePadding.Pss) || ParseRequest(Encoding.UTF8.GetString(bytes)) != expected)
                throw new CryptographicException("Synthetic signature or school/device binding mismatch");
        }
    }
}
