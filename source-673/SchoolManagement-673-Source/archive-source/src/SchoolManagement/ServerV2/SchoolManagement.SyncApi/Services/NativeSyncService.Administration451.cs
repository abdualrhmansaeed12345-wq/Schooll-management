using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Permission projections used by money replay intentionally omit other
    // accounts' legacy trees. Book notices instead receive this separate,
    // authoritative audience view. It never becomes a school-data delta.
    private static async Task<JsonArray> ReadBookNotificationAccounts451Async(
        NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, JsonObject before,
        JsonObject after, JsonArray changes, CancellationToken ct)
    {
        var selected = changes.OfType<JsonObject>()
            .Where(c => c["path"]?[0]?.ToString() == "bookDistributions" && !EmptyInitialization(c))
            .Select(c => c["path"] is JsonArray { Count: > 1 } p ? Text(p[1], "id") : "").ToHashSet(StringComparer.Ordinal);
        var students = Rows(before, "bookDistributions").Concat(Rows(after, "bookDistributions"))
            .Where(r => selected.Contains("") || selected.Contains(Text(r, "id")))
            .Select(r => Text(r, "studentId")).Where(id => id.Length > 0).ToHashSet(StringComparer.Ordinal);
        var guardians = Rows(before, "students").Concat(Rows(after, "students"))
            .Where(s => students.Contains(Text(s, "id"))).Select(s => Text(s, "guardianId"))
            .Concat(new[] { "studentGuardians292", "guardianLinks" }.SelectMany(key =>
                Rows(before, key).Concat(Rows(after, key)).Where(l => students.Contains(Text(l, "studentId")))
                    .Select(l => Text(l, "guardianId"))))
            .Where(id => id.Length > 0).Distinct(StringComparer.Ordinal).ToArray();
        if (students.Count == 0) return new JsonArray();
        // Preserve missing/null/scalar aliases and their precedence. Only the
        // notifications leaf is consulted by the notice capability, not grades,
        // account settings, financial balances or unrelated permission bodies.
        var aliases = new[] { "permissions", "v12Permissions", "permissionsV1393T" };
        var projection = "(payload - ARRAY['permissions','v12Permissions','permissionsV1393T'])";
        foreach (var alias in aliases)
            projection += " || CASE WHEN payload ? '" + alias + "' THEN jsonb_build_object('" + alias +
                "',CASE WHEN jsonb_typeof(payload->'" + alias + "')='object' THEN COALESCE((SELECT jsonb_object_agg(key,value) FROM jsonb_each(payload->'" +
                alias + "') WHERE key='notifications'),'{}'::jsonb) ELSE payload->'" + alias + "' END) ELSE '{}'::jsonb END";
        // Unknown legacy numeric/object binding coercions remain conservative
        // witnesses. The JS family/year/branch checks still decide recipients.
        const string candidates = "payload->>'studentId'=ANY(@students) OR payload->>'guardianId'=ANY(@guardians) OR " +
            "COALESCE(jsonb_typeof(payload->'studentId'),'null') NOT IN ('string','null') OR " +
            "COALESCE(jsonb_typeof(payload->'guardianId'),'null') NOT IN ('string','null')";
        await using var cmd = Command(db, tx,
            "SELECT user_id,(" + projection + ")::text,role,branch_id,is_full_admin,active FROM school_accounts WHERE school_id=@school AND (" + candidates + ") ORDER BY user_id",
            ("school", actor.SchoolId), ("students", students.ToArray()), ("guardians", guardians));
        var result = new JsonArray(); long bytes = 0;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            var text = reader.GetString(1); bytes += System.Text.Encoding.UTF8.GetByteCount(text);
            if (bytes > 16L * 1024 * 1024)
                throw new ApiProblemException(413, "NOTIFICATION_SCOPE_TOO_LARGE", "حسابات إشعار تسليم الكتب تجاوزت نطاق القراءة الآمن؛ بقيت العملية محفوظة.");
            var row = JsonNode.Parse(text)!.AsObject();
            row["id"] = reader.GetString(0); row["role"] = reader.GetString(2);
            row["branchId"] = reader.IsDBNull(3) ? null : reader.GetString(3);
            row["isFullAdmin"] = reader.GetBoolean(4); row["active"] = reader.GetBoolean(5);
            result.Add(row);
        }
        return result;
    }
}
