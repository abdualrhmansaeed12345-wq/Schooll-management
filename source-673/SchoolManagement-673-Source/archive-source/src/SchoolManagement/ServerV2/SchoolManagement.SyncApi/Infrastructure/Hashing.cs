using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace SchoolManagement.SyncApi.Infrastructure;

internal static class Hashing
{
    private static readonly byte[] CredentialCacheKey387 = RandomNumberGenerator.GetBytes(32);
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, DateTimeOffset> Verified387 = new();
    internal static string PasswordHash(string salt, string password) => "PBKDF2-SHA256$600000$" + Convert.ToHexString(
        Rfc2898DeriveBytes.Pbkdf2(password, Encoding.UTF8.GetBytes(salt), 600000, HashAlgorithmName.SHA256, 32)).ToLowerInvariant();
    internal static bool PasswordMatches(string salt, string expected, string password)
    {
        if (string.IsNullOrEmpty(expected) || password.Length is < 1 or > 1024) return false;
        if (expected.StartsWith("PBKDF2-", StringComparison.Ordinal))
        {
            var parts = expected.Split('$');
            if (parts.Length != 3 || parts[0] != "PBKDF2-SHA256" || !int.TryParse(parts[1], out var rounds)
                || rounds is < 100000 or > 1000000 || salt.Length is < 16 or > 128 || parts[2].Length != 64) return false;
            // Every caller still reads the active account and current credential
            // from PostgreSQL. Only the costly derivation is cached, keyed by a
            // process-private HMAC of the CURRENT hash/salt/password. Password or
            // permissions changes cannot authorize through a previous cache key.
            var material = JsonSerializer.Serialize(new[] { salt, expected, password });
            var cache = Convert.ToHexString(HMACSHA256.HashData(CredentialCacheKey387, Encoding.UTF8.GetBytes(material)));
            var now = DateTimeOffset.UtcNow;
            if (Verified387.TryGetValue(cache, out var expiry) && now < expiry) return true;
            var candidate = Convert.ToHexString(Rfc2898DeriveBytes.Pbkdf2(password, Encoding.UTF8.GetBytes(salt), rounds, HashAlgorithmName.SHA256, 32));
            if (!FixedEqualsHex(parts[2], candidate)) return false;
            if (Verified387.Count >= 256) Verified387.Clear();
            Verified387[cache] = now.AddSeconds(30); return true;
        }
        return new[] { salt + "|" + password, salt + "|" + password + "|SCHOOL-V11" }.Any(s => FixedEqualsText(expected, Sha256Base64Url(s)) || FixedEqualsHex(expected, Sha256Hex(s)));
    }
    internal static string Sha256Hex(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
    internal static string Sha256Hex(ReadOnlySpan<byte> value) => Convert.ToHexString(SHA256.HashData(value)).ToLowerInvariant();
    internal static string Sha256Base64Url(string value) => Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(value))).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    internal static string JsonHash(JsonElement value) => Sha256Hex(Encoding.UTF8.GetBytes(value.GetRawText()));

    internal static bool FixedEqualsText(string left, string right)
    {
        var a = Encoding.UTF8.GetBytes(left ?? string.Empty);
        var b = Encoding.UTF8.GetBytes(right ?? string.Empty);
        return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
    }

    internal static bool FixedEqualsHex(string left, string right)
    {
        try
        {
            var a = Convert.FromHexString(left);
            var b = Convert.FromHexString(right);
            return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
        }
        catch { return false; }
    }
}
