using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Older clients probe this capability before retrying a denied login.
    private static bool CredentialFirstLogin508Enabled(string school) => false;

    private static bool DeviceMatchesRecorded508(Actor actor, string primary, JsonObject binding, string installation)
    {
        if (Yes(binding,"resetPending360") || binding.ContainsKey("active") && !Yes(binding,"active")) return false;
        var hash = Hashing.Sha256Hex(installation);
        var matches = (binding["additionalDevices"] as JsonArray ?? []).OfType<JsonObject>()
            .Where(device => Text(device,"deviceHash")==hash).ToArray();
        if (matches.Length>1 || matches.Any(device=>device.ContainsKey("active") && !Yes(device,"active"))) return false;
        return DeviceMatchesRole471(actor.User,primary,binding,installation);
    }

    private async Task<object> DevicePolicy508Async(JsonObject request, CancellationToken ct)
    {
        await using var db = await database.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        var actor = await AuthenticateAsync(db, tx, request, false, ct);
        RequireAdmin(actor);
        var enabled = CredentialFirstLogin508Enabled(actor.SchoolId);
        var bindings = new JsonArray();
        await using (var command = Command(db, tx, "SELECT a.user_id,a.display_name,a.username,a.payload::text,d.binding_payload::text FROM school_accounts a LEFT JOIN native_devices d ON d.school_id=a.school_id AND d.user_id=a.user_id WHERE a.school_id=@school AND COALESCE(a.payload->>'deletedAt','')='' ORDER BY a.username_normalized,a.user_id", ("school", actor.SchoolId)))
        await using (var reader = await command.ExecuteReaderAsync(ct))
        {
            while (await reader.ReadAsync(ct))
            {
                var account = JsonNode.Parse(reader.GetString(3))!.AsObject();
                var binding = reader.IsDBNull(4) ? new JsonObject() : JsonNode.Parse(reader.GetString(4))!.AsObject();
                var active = (!binding.ContainsKey("active") || Yes(binding, "active")) && !Yes(binding, "resetPending360");
                var bound = active && Text(binding, "deviceHash").Length > 0;
                bindings.Add(new JsonObject {
                    ["userId"] = reader.GetString(0), ["name"] = reader.GetString(1), ["username"] = reader.GetString(2),
                    ["limited"] = ApprovalBoundAccount502(account),
                    ["bound"] = bound, ["boundAt"] = Text(binding, "boundAt"), ["lastLoginAt"] = Text(binding, "lastLoginAt"),
                    ["activeDevices"] = !enabled && ApprovalBoundAccount502(account)?FamilyActiveCount509(binding):ActiveDeviceCount509(binding),
                    ["bindingRevision509"] = DeviceRevision509(binding),
                    ["devices509"] = IsAdmin(account)?new JsonArray():DeviceList509(actor.SchoolId,reader.GetString(0),binding,"",true),
                    ["canResetCredentialDevice508"] = enabled && !IsAdmin(account) && bound,
                    ["requiresDeviceApproval"] = ApprovalBoundAccount502(account),
                    ["credentialFirstLogin508Enabled"] = enabled
                });
            }
        }
        await tx.CommitAsync(ct);
        return new { ok = true, linkedDevices509Version=1, schoolId = actor.SchoolId, deviceBindingEnabled = true,
            requiresDeviceApproval = !enabled, credentialFirstLogin508Version = 1,
            credentialFirstLogin508Enabled = enabled, bindings };
    }
}
