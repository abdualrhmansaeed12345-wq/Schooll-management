using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;

namespace SchoolManagement.SyncApi.Infrastructure;

// Cryptographic primitive only. No endpoint, account mutation or authentication bypass.
// The caller must persist challenge state, attempt limits and consume it atomically.
internal static class RecoveryCode621
{
    internal const int MaxAttempts = 5;
    internal static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);
    internal static string NewChallengeId() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
    internal static string NewCode() => RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6", CultureInfo.InvariantCulture);

    internal static byte[] Digest(byte[] key, string challengeId, string schoolId, string userId,
        string purpose, string verifiedEmailVersion, string credentialVersion, string code)
    {
        ArgumentNullException.ThrowIfNull(key);
        if (key.Length < 32) throw new ArgumentException("Recovery HMAC key must contain at least 32 random bytes.", nameof(key));
        if (!IsHexId(challengeId) || !IsCode(code) ||
            !Valid(schoolId) || !Valid(userId) || !Valid(purpose) ||
            !Valid(verifiedEmailVersion) || !Valid(credentialVersion))
            throw new ArgumentException("Invalid recovery challenge binding.");
        var material = JsonSerializer.SerializeToUtf8Bytes(new[] {
            "school-recovery-621/v1", challengeId, schoolId, userId, purpose,
            verifiedEmailVersion, credentialVersion, code
        });
        try { return HMACSHA256.HashData(key, material); }
        finally { CryptographicOperations.ZeroMemory(material); }
    }

    internal static bool Matches(byte[] key, string challengeId, string schoolId, string userId,
        string purpose, string verifiedEmailVersion, string credentialVersion, string code,
        byte[] expectedDigest, DateTimeOffset issuedAt, DateTimeOffset now, int attempts, bool consumed)
    {
        if (consumed || attempts < 0 || attempts >= MaxAttempts ||
            now < issuedAt || now - issuedAt >= Lifetime ||
            expectedDigest is null || expectedDigest.Length != 32 || !IsCode(code)) return false;
        var digest = Digest(key, challengeId, schoolId, userId, purpose, verifiedEmailVersion, credentialVersion, code);
        try { return CryptographicOperations.FixedTimeEquals(digest, expectedDigest); }
        finally { CryptographicOperations.ZeroMemory(digest); }
    }

    private static bool Valid(string value) => !string.IsNullOrWhiteSpace(value) && value.Length <= 512;
    private static bool IsCode(string value) => value is { Length: 6 } && value.All(c => c is >= '0' and <= '9');
    private static bool IsHexId(string value) => value is { Length: 64 } && value.All(Uri.IsHexDigit);
}
