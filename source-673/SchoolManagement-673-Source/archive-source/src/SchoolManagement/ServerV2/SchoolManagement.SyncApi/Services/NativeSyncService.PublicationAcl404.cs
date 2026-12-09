using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Publication recipients must be derived from current authoritative accounts,
    // not the potentially stale users mirror inside the school document.
    // This scope is used only in rule validation and is never persisted or returned.
    private static async Task<JsonArray> ReadPublicationAccounts404Async(
        NpgsqlConnection db, NpgsqlTransaction tx, string schoolId, CancellationToken ct)
    {
        var accounts = new JsonArray();
        await using var command = Command(db, tx,
            "SELECT user_id,payload::text,role,branch_id,is_full_admin,active FROM school_accounts WHERE school_id=@school",
            ("school", schoolId));
        await using var reader = await command.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            var payload = JsonNode.Parse(reader.GetString(1)) as JsonObject ?? new JsonObject();
            payload["id"] = reader.GetString(0);
            payload["role"] = reader.GetString(2);
            payload["branchId"] = reader.IsDBNull(3) ? null : reader.GetString(3);
            payload["isFullAdmin"] = reader.GetBoolean(4);
            payload["active"] = reader.GetBoolean(5);
            // Only these two modules are consulted by publication recipients.
            // Preserve alias presence/null/scalar precedence and exact values;
            // never substitute role defaults for an explicit denial.
            foreach(var alias in new[]{"permissions","v12Permissions","permissionsV1393T"})
                if(payload[alias] is JsonObject permissions)
                    foreach(var field in permissions.Select(p=>p.Key).Where(k=>k is not ("grades" or "notifications")).ToArray())permissions.Remove(field);
            accounts.Add(payload);
        }
        return accounts;
    }
}
