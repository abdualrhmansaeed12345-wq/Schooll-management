using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Npgsql;

namespace SchoolManagement.SyncApi.Infrastructure;

// Invitations are issued by the hosting operator's local CLI, never by a public
// HTTP route. Only their SHA-256 hashes and redemption receipts enter PostgreSQL.
internal static class HostedSchoolInvitations489
{
    internal static string CanonicalEndpoint(string value)
    {
        if (value.Length is < 12 or > 2048 || value.Any(char.IsWhiteSpace) || value.Contains('\\') ||
            !Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps ||
            uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0 ||
            !Regex.IsMatch(uri.AbsolutePath, "^/(?:[A-Za-z0-9_-]+/)*api/sync/?$"))
            throw new ApiProblemException(400, "HOSTED_ENDPOINT_INVALID", "أدخل رابط HTTPS لخدمة المدرسة ينتهي بالمسار /api/sync دون بيانات دخول أو معاملات.");
        return uri.GetLeftPart(UriPartial.Authority).ToLowerInvariant() + uri.AbsolutePath.TrimEnd('/');
    }

    internal static string ConfiguredEndpoint(IConfiguration configuration, bool required)
    {
        var configured = configuration["NativeApi:HostedPublicEndpoint489"] ?? "";
        if (configured.Length == 0 && !required) return "";
        try { return CanonicalEndpoint(configured); }
        catch (ApiProblemException)
        {
            if (!required) return "";
            throw new ApiProblemException(503, "HOSTED_ENDPOINT_NOT_CONFIGURED", "لم يضبط مسؤول الاستضافة رابط HTTPS العام المعتمد.");
        }
    }

    internal static bool ValidInvitation(string invitation)
    {
        if (!Regex.IsMatch(invitation, "^[A-Za-z0-9_-]{43}$")) return false;
        try
        {
            var bytes = Convert.FromBase64String(invitation.Replace('-', '+').Replace('_', '/') + "=");
            return bytes.Length == 32 && Encode(bytes) == invitation;
        }
        catch (FormatException) { return false; }
    }

    private static string Encode(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    internal static async Task<bool> SchemaWritableAsync(NpgsqlConnection db, CancellationToken ct)
    {
        await using var exists = db.CreateCommand();
        exists.CommandText = "SELECT to_regclass('native_hosted_invites489') IS NOT NULL";
        if (await exists.ExecuteScalarAsync(ct) is not true) return false;
        await using var writable = db.CreateCommand();
        writable.CommandText = "SELECT NOT pg_is_in_recovery() AND current_setting('transaction_read_only')='off' AND has_table_privilege(current_user,'native_hosted_invites489','SELECT') AND has_table_privilege(current_user,'native_hosted_invites489','UPDATE')";
        return await writable.ExecuteScalarAsync(ct) is true;
    }

    internal static async Task IssueAsync(Database database, IConfiguration configuration, CancellationToken ct)
    {
        if (!configuration.GetValue("NativeApi:Enabled", false) || !configuration.GetValue("NativeApi:HostedRegistration489Enabled", false))
            throw new InvalidOperationException("Hosted registration must be explicitly enabled before issuing an invitation.");
        var endpoint = ConfiguredEndpoint(configuration, true);
        var minutes = configuration.GetValue("HostedInvitation489:TtlMinutes", 60);
        if (minutes is < 15 or > 1440) throw new InvalidOperationException("Invitation TTL must be between 15 and 1440 minutes.");
        await using var db = await database.OpenAsync(ct);
        if (!await SchemaWritableAsync(db, ct)) throw new InvalidOperationException("Apply SQL migration 008_hosted_invites489.sql and grant required permissions first.");
        var invitation = Encode(RandomNumberGenerator.GetBytes(32));
        await using var command = db.CreateCommand();
        command.CommandText = "INSERT INTO native_hosted_invites489(invite_hash,expires_at) VALUES(@hash,clock_timestamp()+make_interval(mins => @minutes)) RETURNING expires_at";
        command.Parameters.AddWithValue("hash", Hashing.Sha256Hex(invitation));
        command.Parameters.AddWithValue("minutes", minutes);
        var expiresAt = await command.ExecuteScalarAsync(ct);
        // Deliberately printed once to the operator, not application request logs.
        Console.WriteLine(JsonSerializer.Serialize(new { hostedPrimary489Version = 1, endpoint, registrationInvite489 = invitation, expiresAt }));
    }
}
