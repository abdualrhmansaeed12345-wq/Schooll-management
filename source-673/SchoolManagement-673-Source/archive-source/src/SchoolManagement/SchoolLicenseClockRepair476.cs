using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// The nonce and high-water mark share one SecureStorage record. A signed repair
// therefore changes its own challenge atomically and cannot be replayed later.
internal static class SchoolLicenseClockRepair476
{
    internal const string Scope = "school-license-clock";
    internal sealed record State(string? ObservedUtc, string RepairNonce);
    private static string Nonce() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
    private static string Digest(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
    internal static State Read(string? raw)
    {
        if (string.IsNullOrEmpty(raw)) return new(null, Nonce());
        if (!raw.TrimStart().StartsWith('{')) return new(raw.Length <= 128 ? raw : "invalid-state:" + Digest(raw), Nonce());
        try
        {
            using var document = JsonDocument.Parse(raw, new JsonDocumentOptions { MaxDepth = 3 });
            var value = document.RootElement;
            var fields = value.EnumerateObject().ToArray();
            if (fields.Length != 3 || fields.Select(x => x.Name).Distinct(StringComparer.Ordinal).Count() != 3 || value.GetProperty("version").GetInt32() != 1)
                throw new InvalidDataException("سجل وقت التفعيل غير صالح.");
            var observed = value.GetProperty("observedUtc");
            var state = new State(observed.ValueKind == JsonValueKind.Null ? null : observed.GetString(), value.GetProperty("repairNonce").GetString() ?? "");
            _ = Serialize(state); return state;
        }
        catch (Exception error) when (error is JsonException or InvalidOperationException or InvalidDataException or ArgumentException or System.Collections.Generic.KeyNotFoundException or FormatException or OverflowException)
        {
            // Keep an invalid watermark invalid, but let the owner repair it.
            return new("invalid-state:" + Digest(raw), Nonce());
        }
    }
    internal static string Serialize(State state)
    {
        if (state.ObservedUtc?.Length > 128 || !Regex.IsMatch(state.RepairNonce ?? "", @"\A[a-f0-9]{64}\z")) throw new InvalidDataException("سجل وقت التفعيل غير صالح.");
        return JsonSerializer.Serialize(new { version = 1, observedUtc = state.ObservedUtc, repairNonce = state.RepairNonce });
    }
    internal static State Observe(State state, DateTimeOffset clock) => state with { ObservedUtc = clock.ToUniversalTime().ToString("O", CultureInfo.InvariantCulture) };
    internal static string DeviceFingerprint(string secret)
    {
        if (secret.Length != 44) throw new InvalidDataException("تعذر قراءة هوية جهاز التفعيل المحمية.");
        var bytes = Convert.FromBase64String(secret);
        try
        {
            if (bytes.Length != 32) throw new InvalidDataException("هوية جهاز التفعيل غير صالحة.");
            return Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
        }
        finally { CryptographicOperations.ZeroMemory(bytes); }
    }
    internal static SchoolDeviceGrant476.Request Expected(State state, string school, string fingerprint)
        => new(school, fingerprint, Digest("SchoolLicenseClock476\n" + JsonSerializer.Serialize(new { schoolId = school, observedUtc = state.ObservedUtc, repairNonce = state.RepairNonce })), Scope);
    internal static string Request(State state, string school, string fingerprint)
    {
        var expected = Expected(state, school, fingerprint);
        return SchoolDeviceGrant476.CreateRequest(school, fingerprint, expected.DataDigest, Scope);
    }
    internal static State Repair(string code, State state, string school, string fingerprint, DateTimeOffset now)
    {
        var issued = SchoolDeviceGrant476.VerifyIssuedAt(code, Expected(state, school, fingerprint), now);
        if (Math.Abs((now - issued).TotalMinutes) > 5)
            throw new InvalidOperationException("اضبط الوقت الصحيح للجهاز ثم اطلب تصريح تصحيح وقت جديدًا من الإدارة واستخدمه خلال خمس دقائق؛ لم يتغير الاشتراك.");
        return new(issued.ToString("O", CultureInfo.InvariantCulture), Nonce());
    }
}
